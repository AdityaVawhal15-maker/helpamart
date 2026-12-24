import { createHmac, timingSafeEqual } from 'node:crypto'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { serverDb } from './_auth.js'
import { maskRecipient, sanitizeLogText } from './_emailService.js'

const SUPPORTED_EVENTS = new Set([
  'email.sent',
  'email.delivered',
  'email.delivery_delayed',
  'email.bounced',
  'email.complained',
])

const MAX_CLOCK_SKEW_SECONDS = 300
const SYSTEM_SUBJECT_ID = '00000000-0000-0000-0000-000000000000'

/**
 * Verifies Resend's Svix webhook signature (v1 HMAC-SHA256).
 * Fails closed if the secret, headers, timestamp, or signature are missing/invalid.
 */
export function verifyResendWebhookSignature(opts: {
  rawBody: string
  svixId: string | null
  svixTimestamp: string | null
  svixSignature: string | null
  secret: string | undefined
  nowMs?: number
}): boolean {
  const { rawBody, svixId, svixTimestamp, svixSignature, secret } = opts
  if (!secret || !svixId || !svixTimestamp || !svixSignature) return false
  if (!/^\d{10,13}$/.test(svixTimestamp)) return false

  const tsSeconds = Number(svixTimestamp)
  const nowSeconds = Math.floor((opts.nowMs ?? Date.now()) / 1000)
  if (!Number.isFinite(tsSeconds) || Math.abs(nowSeconds - tsSeconds) > MAX_CLOCK_SKEW_SECONDS) {
    return false
  }

  const cleanSecret = secret.startsWith('whsec_') ? secret.slice('whsec_'.length) : secret
  let secretBytes: Buffer
  try {
    secretBytes = Buffer.from(cleanSecret, 'base64')
    if (secretBytes.length < 8) return false
  } catch {
    return false
  }

  const signedContent = `${svixId}.${svixTimestamp}.${rawBody}`
  const expected = createHmac('sha256', secretBytes).update(signedContent).digest('base64')
  const expectedBuf = Buffer.from(expected)

  const candidates = svixSignature
    .split(/\s+/)
    .map(part => part.trim())
    .filter(part => part.startsWith('v1,'))
    .map(part => part.slice(3))

  for (const sig of candidates) {
    const actualBuf = Buffer.from(sig)
    if (actualBuf.length === expectedBuf.length && timingSafeEqual(actualBuf, expectedBuf)) {
      return true
    }
  }
  return false
}

export async function handleResendWebhook(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).end()

  const secret = process.env.RESEND_WEBHOOK_SECRET?.trim()
  if (!secret) {
    return res.status(503).json({ error: 'Webhook verification not configured.' })
  }

  const rawBody =
    typeof req.body === 'string'
      ? req.body
      : Buffer.isBuffer(req.body)
        ? req.body.toString('utf8')
        : JSON.stringify(req.body ?? {})

  const svixId = typeof req.headers['svix-id'] === 'string' ? req.headers['svix-id'] : null
  const svixTimestamp = typeof req.headers['svix-timestamp'] === 'string' ? req.headers['svix-timestamp'] : null
  const svixSignature = typeof req.headers['svix-signature'] === 'string' ? req.headers['svix-signature'] : null

  if (
    !verifyResendWebhookSignature({
      rawBody,
      svixId,
      svixTimestamp,
      svixSignature,
      secret,
    })
  ) {
    return res.status(403).json({ error: 'Invalid webhook signature.' })
  }

  let event: {
    type?: string
    created_at?: string
    data?: {
      email_id?: string
      to?: string[]
      subject?: string
      tags?: Record<string, string>
    }
  }
  try {
    event = JSON.parse(rawBody)
  } catch {
    return res.status(400).json({ error: 'Invalid JSON payload.' })
  }

  const eventType = String(event?.type || '')
  if (!SUPPORTED_EVENTS.has(eventType)) {
    return res.json({ received: true, ignored: true })
  }

  const providerMessageId = sanitizeLogText(event?.data?.email_id || '', 120)
  const recipientMasked = Array.isArray(event?.data?.to)
    ? event.data.to.slice(0, 3).map(addr => maskRecipient(String(addr)))
    : []
  const referenceId = sanitizeLogText(event?.data?.tags?.reference_id || '', 80) || null
  const kind = sanitizeLogText(event?.data?.tags?.kind || '', 60) || null

  try {
    const db = serverDb()
    const { error } = await db.from('hm_events').insert({
      subject_id: SYSTEM_SUBJECT_ID,
      kind: `email.webhook.${eventType.replace('email.', '')}`,
      dedupe: `resend_wh:${svixId}`,
      details: {
        provider: 'resend',
        eventType,
        providerMessageId,
        referenceId,
        kind,
        toMasked: recipientMasked,
        occurredAt: event?.created_at || new Date().toISOString(),
      },
    })
    if (error && error.code !== '23505') {
      console.error('[RESEND_WEBHOOK] event insert failed', { eventType, code: error.code })
      return res.status(503).json({ error: 'Could not persist webhook event.' })
    }
    return res.json({ received: true })
  } catch {
    return res.status(503).json({ error: 'Webhook processing unavailable.' })
  }
}
