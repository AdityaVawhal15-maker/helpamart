import nodemailer from 'nodemailer'
import type { SupabaseClient } from '@supabase/supabase-js'

export type EmailErrorClass =
  | 'config_missing'
  | 'circuit_open'
  | 'rate_limited'
  | 'invalid_recipient'
  | 'payload_too_large'
  | 'auth_failed'
  | 'account_suspended'
  | 'recipient_rejected'
  | 'timeout'
  | 'connection'
  | 'temporary_smtp'
  | 'unknown'

export interface SmtpConfig {
  host: string
  port: number
  user: string
  pass: string
  from: string
  secure: boolean
  requireTLS: boolean
  connectionTimeout: number
  greetingTimeout: number
  socketTimeout: number
}

export interface SmtpTransportLike {
  sendMail(message: {
    from: string
    to: string
    replyTo?: string
    subject: string
    html?: string
    text?: string
    messageId?: string
  }): Promise<{
    accepted?: unknown[]
    rejected?: unknown[]
    response?: string
    messageId?: string
  }>
  verify?: () => Promise<unknown>
}

export interface SendEmailInput {
  referenceId: string
  kind: string
  to: string
  from?: string
  fromLabel?: string
  replyTo?: string
  subject: string
  html?: string
  text?: string
  messageId?: string
  maxRetries?: number
  db?: SupabaseClient | null
  env?: Record<string, string | undefined>
  transport?: SmtpTransportLike | null
}

export interface SendEmailResult {
  sent: boolean
  attempts: number
  errorClass?: EmailErrorClass
  errorCode?: string
  errorSummary?: string
  acceptedCount: number
  rejectedCount: number
  circuitOpened?: boolean
}

export interface ClassifiedSmtpError {
  errorClass: EmailErrorClass
  code: string
  summary: string
  retryable: boolean
  tripCircuit: boolean
}

export const DEFAULT_DAILY_EMAIL_LIMIT = 500
export const MAX_MESSAGE_BYTES = 30 * 1024 * 1024 // Conservative cap below Hostinger's 35 MB limit
export const MAX_TRANSIENT_RETRIES = 2
export const DEFAULT_QUEUE_BATCH_SIZE = 5
export const MAX_QUEUE_BATCH_SIZE = 10

export const CONTACT_IP_LIMIT = 3
export const CONTACT_IP_WINDOW_SECONDS = 15 * 60
export const CONTACT_EMAIL_LIMIT = 3
export const CONTACT_EMAIL_WINDOW_SECONDS = 60 * 60

// Per-instance fallback limiter used ONLY when the persistent DB table is unavailable.
const fallbackRateBuckets = new Map<string, { startedAt: number; hits: number }>()

export function sanitizeHeaderValue(value: string, maxLen = 180): string {
  return String(value ?? '')
    .replace(/[\r\n\0]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen)
}

export function isSafeEmailAddress(email: string): boolean {
  const clean = String(email ?? '').trim()
  if (clean.length < 5 || clean.length > 160) return false
  if (/[\r\n\0,;<>]/.test(clean)) return false
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)
}

export function maskRecipient(address: string): string {
  const clean = String(address ?? '').trim()
  const at = clean.lastIndexOf('@')
  if (at <= 0) return clean ? '***' : ''
  const local = clean.slice(0, at)
  const domain = clean.slice(at + 1)
  return `${local.slice(0, 1)}${'*'.repeat(Math.max(local.length - 1, 1))}@${domain}`
}

export function sanitizeLogText(value: unknown, maxLen = 160): string {
  return String(value ?? '')
    .replace(/[\r\n\0]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/(password|pass|secret|token|apikey|authorization)\s*[:=]\s*\S+/gi, '$1=[REDACTED]')
    .trim()
    .slice(0, maxLen)
}

export function resolveFromAddress(
  label?: string,
  env: Record<string, string | undefined> = process.env,
): string {
  const configured = env.SMTP_FROM?.trim()
  let addr = 'hello@helpamart.com'
  let display = label ? sanitizeHeaderValue(label, 60) : 'HELPAMART'

  if (configured) {
    const angleMatch = configured.match(/^(.*?)<([^>]+)>$/)
    if (angleMatch) {
      const candidateAddr = angleMatch[2].trim()
      const candidateLabel = sanitizeHeaderValue(angleMatch[1].replace(/^["']|["']$/g, ''), 60)
      if (isSafeEmailAddress(candidateAddr)) {
        addr = candidateAddr
        if (!label && candidateLabel) display = candidateLabel
      }
    } else if (isSafeEmailAddress(configured)) {
      addr = configured
    }
  }

  return `${display} <${addr}>`
}

/**
 * Reads SMTP configuration without transforming SMTP_PASS.
 * Never trims, strips, or re-encodes the password value.
 */
export function resolveSmtpConfig(env: Record<string, string | undefined> = process.env): SmtpConfig | null {
  const host = env.SMTP_HOST?.trim() || ''
  const user = env.SMTP_USER?.trim() || ''
  const pass = env.SMTP_PASS ?? ''
  if (!host || !user || pass.length === 0) return null

  const rawPort = env.SMTP_PORT?.trim() || '587'
  const port = Number(rawPort)
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null

  const secure = port === 465
  return {
    host,
    port,
    user,
    pass,
    from: resolveFromAddress(undefined, env),
    secure,
    requireTLS: !secure,
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 8000,
  }
}

export function createSmtpTransport(
  env: Record<string, string | undefined> = process.env,
): SmtpTransportLike | null {
  const config = resolveSmtpConfig(env)
  if (!config) return null
  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    requireTLS: config.requireTLS,
    connectionTimeout: config.connectionTimeout,
    greetingTimeout: config.greetingTimeout,
    socketTimeout: config.socketTimeout,
    auth: {
      user: config.user,
      pass: config.pass,
    },
  })
}

export function classifySmtpError(error: unknown): ClassifiedSmtpError {
  const err = (error ?? {}) as {
    code?: string
    responseCode?: number
    response?: string
    message?: string
  }
  const code = String(err.code || '').toUpperCase()
  const responseCode = Number(err.responseCode || 0)
  const rawMessage = sanitizeLogText(err.response || err.message || 'SMTP delivery error', 180)
  const lower = rawMessage.toLowerCase()

  if (
    code === 'EAUTH' ||
    responseCode === 535 ||
    responseCode === 534 ||
    /\b535\b|5\.7\.8|authentication failed|invalid login/.test(lower)
  ) {
    return {
      errorClass: 'auth_failed',
      code: code || 'EAUTH',
      summary: rawMessage,
      retryable: false,
      tripCircuit: true,
    }
  }

  if (
    /\bsuspend|blocked|disabled|sending limit|quota exceeded|rate limit|policy violation|spam|blacklisted|relay access denied|account restricted/.test(
      lower,
    ) ||
    (responseCode === 554 && /reject|block|suspend|limit|policy/.test(lower))
  ) {
    return {
      errorClass: 'account_suspended',
      code: code || (responseCode ? String(responseCode) : 'SUSPENDED'),
      summary: rawMessage,
      retryable: false,
      tripCircuit: true,
    }
  }

  if (code === 'EENVELOPE' || responseCode === 550 || responseCode === 551 || responseCode === 553) {
    return {
      errorClass: 'recipient_rejected',
      code: code || String(responseCode || 'EENVELOPE'),
      summary: rawMessage,
      retryable: false,
      tripCircuit: false,
    }
  }

  if (code === 'ETIMEDOUT' || /timeout|timed out/.test(lower)) {
    return {
      errorClass: 'timeout',
      code: code || 'ETIMEDOUT',
      summary: rawMessage,
      retryable: true,
      tripCircuit: false,
    }
  }

  if (['ECONNECTION', 'ESOCKET', 'EDNS', 'ECONNRESET', 'EHOSTUNREACH', 'ENOTFOUND'].includes(code)) {
    return {
      errorClass: 'connection',
      code,
      summary: rawMessage,
      retryable: true,
      tripCircuit: false,
    }
  }

  if (responseCode >= 400 && responseCode < 500) {
    return {
      errorClass: 'temporary_smtp',
      code: code || String(responseCode),
      summary: rawMessage,
      retryable: true,
      tripCircuit: false,
    }
  }

  return {
    errorClass: 'unknown',
    code: code || (responseCode ? String(responseCode) : 'UNKNOWN'),
    summary: rawMessage,
    retryable: false,
    tripCircuit: false,
  }
}

export function isMissingTableError(error: unknown): boolean {
  const err = (error ?? {}) as { code?: string; message?: string }
  const code = String(err.code || '')
  const msg = String(err.message || '').toLowerCase()
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    code === 'PGRST202' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist')
  )
}

export function getDailyEmailLimit(env: Record<string, string | undefined> = process.env): number {
  const parsed = Number(env.EMAIL_DAILY_LIMIT || DEFAULT_DAILY_EMAIL_LIMIT)
  if (!Number.isFinite(parsed) || parsed < 1) return DEFAULT_DAILY_EMAIL_LIMIT
  return Math.min(Math.floor(parsed), 900)
}

export async function isCircuitOpen(db?: SupabaseClient | null): Promise<{ open: boolean; reason?: string }> {
  if (!db) return { open: false }
  try {
    const { data, error } = await db
      .from('hm_email_circuit_breaker')
      .select('state, reason')
      .eq('id', 'default')
      .maybeSingle()
    if (error) {
      if (isMissingTableError(error)) return { open: false }
      return { open: false }
    }
    if (data?.state === 'open') {
      return { open: true, reason: sanitizeLogText(data.reason || 'circuit_open', 120) }
    }
    return { open: false }
  } catch {
    return { open: false }
  }
}

export async function tripCircuitBreaker(
  db: SupabaseClient | null | undefined,
  classified: ClassifiedSmtpError,
  referenceId: string,
): Promise<boolean> {
  // Non-SMTP structured alert log so external log monitors / Vercel alerts trigger immediately.
  console.error(
    `[EMAIL_ALERT] circuit_breaker=OPEN ref=${referenceId} class=${classified.errorClass} code=${classified.code} reason="${classified.summary}"`,
  )
  if (!db) return false
  try {
    const now = new Date().toISOString()
    const { error } = await db.from('hm_email_circuit_breaker').upsert(
      {
        id: 'default',
        state: 'open',
        reason: classified.errorClass,
        last_error_code: classified.code,
        last_error: classified.summary,
        opened_at: now,
        updated_at: now,
      },
      { onConflict: 'id' },
    )
    if (error && !isMissingTableError(error)) {
      console.error(`[EMAIL_ALERT] failed to persist circuit breaker state: ${sanitizeLogText(error.message)}`)
      return false
    }
    return !error
  } catch {
    return false
  }
}

export async function checkDailyEmailBudget(
  db: SupabaseClient | null | undefined,
  env: Record<string, string | undefined> = process.env,
): Promise<{ allowed: boolean; limit: number }> {
  const limit = getDailyEmailLimit(env)
  if (!db) return { allowed: true, limit }
  try {
    const { data, error } = await db.rpc('hm_email_budget_available', { p_daily_limit: limit })
    if (error) {
      if (isMissingTableError(error)) return { allowed: true, limit }
      return { allowed: true, limit }
    }
    return { allowed: data === true, limit }
  } catch {
    return { allowed: true, limit }
  }
}

async function recordEmailSendLog(
  db: SupabaseClient | null | undefined,
  entry: { referenceId: string; kind: string; status: string },
): Promise<void> {
  if (!db) return
  try {
    await db.from('hm_email_send_log').insert({
      reference_id: entry.referenceId,
      kind: entry.kind,
      status: entry.status,
    })
  } catch {
    // Non-fatal: logging must never block a legitimate send outcome.
  }
}

export async function takeRateLimit(opts: {
  db?: SupabaseClient | null
  scope: string
  windowSeconds: number
  ceiling: number
}): Promise<{ allowed: boolean; persistent: boolean }> {
  if (opts.db) {
    try {
      const { data, error } = await opts.db.rpc('hm_take_window_limit', {
        p_scope: opts.scope.slice(0, 128),
        p_window_seconds: opts.windowSeconds,
        p_ceiling: opts.ceiling,
      })
      if (!error && typeof data === 'boolean') {
        return { allowed: data, persistent: true }
      }
      if (error && !isMissingTableError(error)) {
        console.warn(`[EMAIL_LIMIT] fallback limiter engaged: ${sanitizeLogText(error.message)}`)
      }
    } catch {
      // Fall through to bounded in-memory limiter if persistent RPC unavailable.
    }
  }

  const now = Date.now()
  const windowMs = opts.windowSeconds * 1000
  const current = fallbackRateBuckets.get(opts.scope)
  if (!current || now - current.startedAt >= windowMs) {
    fallbackRateBuckets.set(opts.scope, { startedAt: now, hits: 1 })
    return { allowed: true, persistent: false }
  }
  current.hits += 1
  fallbackRateBuckets.set(opts.scope, current)
  return { allowed: current.hits <= opts.ceiling, persistent: false }
}

export function resetFallbackRateLimitsForTests(): void {
  fallbackRateBuckets.clear()
}

export async function sendEmailSafe(input: SendEmailInput): Promise<SendEmailResult> {
  const env = input.env ?? process.env
  const ref = sanitizeHeaderValue(input.referenceId, 64)
  const to = String(input.to ?? '').trim()

  if (!isSafeEmailAddress(to)) {
    return {
      sent: false,
      attempts: 0,
      errorClass: 'invalid_recipient',
      errorCode: 'INVALID_RECIPIENT',
      errorSummary: 'Recipient email address failed validation.',
      acceptedCount: 0,
      rejectedCount: 0,
    }
  }

  const safeReplyTo =
    input.replyTo && isSafeEmailAddress(input.replyTo) ? sanitizeHeaderValue(input.replyTo, 160) : undefined
  const safeSubject = sanitizeHeaderValue(input.subject, 200)
  const payloadBytes = Buffer.byteLength(input.html || '', 'utf8') + Buffer.byteLength(input.text || '', 'utf8')
  if (payloadBytes > MAX_MESSAGE_BYTES) {
    return {
      sent: false,
      attempts: 0,
      errorClass: 'payload_too_large',
      errorCode: 'PAYLOAD_TOO_LARGE',
      errorSummary: 'Message exceeds maximum permitted size.',
      acceptedCount: 0,
      rejectedCount: 0,
    }
  }

  const circuit = await isCircuitOpen(input.db)
  if (circuit.open) {
    console.warn(`[email:${ref}] kind=${input.kind} skipped circuit_open reason=${circuit.reason}`)
    return {
      sent: false,
      attempts: 0,
      errorClass: 'circuit_open',
      errorCode: 'CIRCUIT_OPEN',
      errorSummary: `SMTP sending paused (${circuit.reason}).`,
      acceptedCount: 0,
      rejectedCount: 0,
    }
  }

  const budget = await checkDailyEmailBudget(input.db, env)
  if (!budget.allowed) {
    console.error(`[EMAIL_ALERT] daily_budget_exceeded ref=${ref} limit=${budget.limit}`)
    return {
      sent: false,
      attempts: 0,
      errorClass: 'rate_limited',
      errorCode: 'DAILY_LIMIT',
      errorSummary: 'Daily outgoing email budget reached.',
      acceptedCount: 0,
      rejectedCount: 0,
    }
  }

  const transport = input.transport !== undefined ? input.transport : createSmtpTransport(env)
  if (!transport) {
    console.error(`[email:${ref}] kind=${input.kind} SMTP configuration missing (check SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS)`)
    return {
      sent: false,
      attempts: 0,
      errorClass: 'config_missing',
      errorCode: 'SMTP_NOT_CONFIGURED',
      errorSummary: 'SMTP transport is not configured.',
      acceptedCount: 0,
      rejectedCount: 0,
    }
  }

  const from = input.from || resolveFromAddress(input.fromLabel, env)
  const maxRetries = Math.min(Math.max(input.maxRetries ?? MAX_TRANSIENT_RETRIES, 0), MAX_TRANSIENT_RETRIES)
  const maxAttempts = 1 + maxRetries

  let lastClassified: ClassifiedSmtpError | null = null
  let attempts = 0

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    attempts = attempt
    try {
      const info = await transport.sendMail({
        from,
        to,
        ...(safeReplyTo ? { replyTo: safeReplyTo } : {}),
        subject: safeSubject,
        ...(input.html ? { html: input.html } : {}),
        ...(input.text ? { text: input.text } : {}),
        ...(input.messageId ? { messageId: input.messageId } : {}),
      })
      const accepted = Array.isArray(info.accepted) ? info.accepted.map(String) : []
      const rejected = Array.isArray(info.rejected) ? info.rejected.map(String) : []
      const response = sanitizeLogText(info.response || '', 160)

      console.info(
        `[email:${ref}] kind=${input.kind} attempt=${attempt} to=${maskRecipient(to)} accepted=[${accepted
          .map(maskRecipient)
          .join(',')}] rejected=[${rejected.map(maskRecipient).join(',')}] response="${response}"`,
      )

      if (accepted.length > 0 && rejected.length === 0) {
        await recordEmailSendLog(input.db, { referenceId: ref, kind: input.kind, status: 'sent' })
        return {
          sent: true,
          attempts,
          acceptedCount: accepted.length,
          rejectedCount: 0,
        }
      }

      lastClassified = {
        errorClass: 'recipient_rejected',
        code: 'RECIPIENT_REJECTED',
        summary: `Recipient not accepted (accepted=${accepted.length}, rejected=${rejected.length})`,
        retryable: false,
        tripCircuit: false,
      }
      await recordEmailSendLog(input.db, { referenceId: ref, kind: input.kind, status: 'rejected' })
      return {
        sent: false,
        attempts,
        errorClass: lastClassified.errorClass,
        errorCode: lastClassified.code,
        errorSummary: lastClassified.summary,
        acceptedCount: accepted.length,
        rejectedCount: rejected.length,
      }
    } catch (error) {
      const classified = classifySmtpError(error)
      lastClassified = classified
      console.error(
        `[email:${ref}] kind=${input.kind} attempt=${attempt} failed class=${classified.errorClass} code=${classified.code} retryable=${classified.retryable} message="${classified.summary}"`,
      )
      await recordEmailSendLog(input.db, { referenceId: ref, kind: input.kind, status: classified.errorClass })

      if (classified.tripCircuit) {
        const opened = await tripCircuitBreaker(input.db, classified, ref)
        return {
          sent: false,
          attempts,
          errorClass: classified.errorClass,
          errorCode: classified.code,
          errorSummary: classified.summary,
          acceptedCount: 0,
          rejectedCount: 0,
          circuitOpened: opened || true,
        }
      }

      if (!classified.retryable || attempt >= maxAttempts) {
        return {
          sent: false,
          attempts,
          errorClass: classified.errorClass,
          errorCode: classified.code,
          errorSummary: classified.summary,
          acceptedCount: 0,
          rejectedCount: 0,
        }
      }

      await new Promise(resolve => setTimeout(resolve, 400 * attempt))
    }
  }

  return {
    sent: false,
    attempts,
    errorClass: lastClassified?.errorClass || 'unknown',
    errorCode: lastClassified?.code || 'UNKNOWN',
    errorSummary: lastClassified?.summary || 'Email delivery failed.',
    acceptedCount: 0,
    rejectedCount: 0,
  }
}

export async function persistContactEnquiry(
  db: SupabaseClient | null | undefined,
  enquiry: {
    referenceId: string
    name: string
    email: string
    topic: string
    message: string
    ipHash?: string | null
    ownerEmailStatus?: string
    customerEmailStatus?: string
  },
): Promise<{ ok: boolean; id?: string; missingTable?: boolean; error?: string }> {
  if (!db) return { ok: false, missingTable: false, error: 'db_unavailable' }
  try {
    const { data, error } = await db
      .from('hm_contact_enquiries')
      .insert({
        reference_id: enquiry.referenceId,
        name: enquiry.name,
        email: enquiry.email,
        email_normalized: enquiry.email.trim().toLowerCase(),
        topic: enquiry.topic,
        message: enquiry.message,
        ip_hash: enquiry.ipHash || null,
        owner_email_status: enquiry.ownerEmailStatus || 'pending',
        customer_email_status: enquiry.customerEmailStatus || 'pending',
      })
      .select('id')
      .single()
    if (error) {
      return { ok: false, missingTable: isMissingTableError(error), error: sanitizeLogText(error.message) }
    }
    return { ok: true, id: data?.id }
  } catch (error) {
    return { ok: false, missingTable: isMissingTableError(error), error: sanitizeLogText((error as Error)?.message) }
  }
}

export async function enqueueEmailJob(
  db: SupabaseClient | null | undefined,
  job: {
    referenceId: string
    kind: string
    idempotencyKey: string
    recipientEmail: string
    replyTo?: string
    subject: string
    htmlBody?: string
    textBody?: string
    maxAttempts?: number
    lastErrorCode?: string
    lastError?: string
    status?: 'queued' | 'paused'
    delaySeconds?: number
  },
): Promise<{ ok: boolean; duplicate?: boolean; missingTable?: boolean; error?: string }> {
  if (!db) return { ok: false, missingTable: false, error: 'db_unavailable' }
  if (!isSafeEmailAddress(job.recipientEmail)) {
    return { ok: false, error: 'invalid_recipient' }
  }
  const nextRetry = new Date(Date.now() + (job.delaySeconds ?? 300) * 1000).toISOString()
  try {
    const { error } = await db.from('hm_email_queue').insert({
      reference_id: job.referenceId,
      kind: job.kind,
      idempotency_key: job.idempotencyKey.slice(0, 180),
      recipient_email: job.recipientEmail.trim().toLowerCase(),
      reply_to: job.replyTo && isSafeEmailAddress(job.replyTo) ? job.replyTo.trim().toLowerCase() : null,
      subject: sanitizeHeaderValue(job.subject, 200),
      html_body: job.htmlBody || null,
      text_body: job.textBody || null,
      status: job.status || 'queued',
      attempts: 0,
      max_attempts: Math.min(Math.max(job.maxAttempts ?? MAX_TRANSIENT_RETRIES, 1), MAX_TRANSIENT_RETRIES),
      next_retry_at: nextRetry,
      last_error_code: job.lastErrorCode ? sanitizeLogText(job.lastErrorCode, 40) : null,
      last_error: job.lastError ? sanitizeLogText(job.lastError, 240) : null,
    })
    if (error) {
      if ((error as { code?: string }).code === '23505') return { ok: true, duplicate: true }
      return { ok: false, missingTable: isMissingTableError(error), error: sanitizeLogText(error.message) }
    }
    return { ok: true }
  } catch (error) {
    return { ok: false, missingTable: isMissingTableError(error), error: sanitizeLogText((error as Error)?.message) }
  }
}

export interface EmailQueueRow {
  id: string
  reference_id: string
  kind: string
  recipient_email: string
  reply_to: string | null
  subject: string
  html_body: string | null
  text_body: string | null
  attempts: number
  max_attempts: number
}

export async function processEmailQueue(
  db: SupabaseClient,
  opts?: {
    batchSize?: number
    env?: Record<string, string | undefined>
    transport?: SmtpTransportLike | null
  },
): Promise<{
  processed: number
  sent: number
  retried: number
  dead: number
  paused: number
  skipped?: string
}> {
  const env = opts?.env ?? process.env
  const circuit = await isCircuitOpen(db)
  if (circuit.open) {
    return { processed: 0, sent: 0, retried: 0, dead: 0, paused: 0, skipped: 'circuit_open' }
  }

  const budget = await checkDailyEmailBudget(db, env)
  if (!budget.allowed) {
    return { processed: 0, sent: 0, retried: 0, dead: 0, paused: 0, skipped: 'daily_limit' }
  }

  const batchSize = Math.min(Math.max(opts?.batchSize ?? DEFAULT_QUEUE_BATCH_SIZE, 1), MAX_QUEUE_BATCH_SIZE)
  const { data, error } = await db.rpc('hm_claim_email_jobs', { p_limit: batchSize })
  if (error) {
    if (isMissingTableError(error)) {
      return { processed: 0, sent: 0, retried: 0, dead: 0, paused: 0, skipped: 'queue_missing' }
    }
    throw error
  }

  const jobs = (Array.isArray(data) ? data : []) as EmailQueueRow[]
  let sent = 0
  let retried = 0
  let dead = 0
  let paused = 0

  for (const job of jobs) {
    const result = await sendEmailSafe({
      referenceId: job.reference_id,
      kind: job.kind,
      to: job.recipient_email,
      replyTo: job.reply_to || undefined,
      subject: job.subject,
      html: job.html_body || undefined,
      text: job.text_body || undefined,
      messageId: `<${job.id}@helpamart.com>`,
      maxRetries: 0, // Queue processor controls bounded retry backoff.
      db,
      env,
      transport: opts?.transport,
    })

    const now = new Date().toISOString()
    if (result.sent) {
      sent += 1
      await db
        .from('hm_email_queue')
        .update({
          status: 'sent',
          sent_at: now,
          last_error_code: null,
          last_error: null,
          updated_at: now,
        })
        .eq('id', job.id)
      continue
    }

    if (result.errorClass === 'auth_failed' || result.errorClass === 'account_suspended' || result.errorClass === 'circuit_open') {
      paused += 1
      await db
        .from('hm_email_queue')
        .update({
          status: 'paused',
          last_error_code: result.errorCode || result.errorClass,
          last_error: result.errorSummary || 'Paused due to SMTP restriction',
          updated_at: now,
        })
        .eq('id', job.id)
      // Stop immediately so we never hammer Hostinger with more auth/send attempts.
      break
    }

    const canRetry =
      job.attempts < job.max_attempts &&
      ['timeout', 'connection', 'temporary_smtp', 'rate_limited'].includes(result.errorClass || '')

    if (canRetry) {
      retried += 1
      const backoffMs = 5 * 60 * 1000 * 2 ** Math.max(job.attempts - 1, 0)
      await db
        .from('hm_email_queue')
        .update({
          status: 'queued',
          next_retry_at: new Date(Date.now() + backoffMs).toISOString(),
          last_error_code: result.errorCode || result.errorClass || 'RETRY',
          last_error: result.errorSummary || 'Transient SMTP error',
          updated_at: now,
        })
        .eq('id', job.id)
    } else {
      dead += 1
      await db
        .from('hm_email_queue')
        .update({
          status: 'dead',
          last_error_code: result.errorCode || result.errorClass || 'FAILED',
          last_error: result.errorSummary || 'Permanent delivery failure',
          updated_at: now,
        })
        .eq('id', job.id)
    }
  }

  return { processed: jobs.length, sent, retried, dead, paused }
}
