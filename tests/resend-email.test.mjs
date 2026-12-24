import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { registerHooks } from 'node:module'

registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.includes('/api/') && specifier.startsWith('.') && specifier.endsWith('.js')) {
      return next(specifier.slice(0, -3) + '.ts', context)
    }
    return next(specifier, context)
  },
})

const {
  classifyResendError,
  isCircuitOpen,
  isHostingerSmtpEnabled,
  resetFallbackRateLimitsForTests,
  resolveEmailProvider,
  resolveFromAddress,
  sanitizeLogText,
  sendEmailSafe,
} = await import('../api/_emailService.ts')

const { dispatchContactEnquiryEmail } = await import('../api/_careersEmail.ts')
const { verifyResendWebhookSignature } = await import('../api/_resendWebhook.ts')

function makeDb(initialCircuitState = 'open') {
  const state = {
    circuit: { id: 'default', state: initialCircuitState, reason: 'manual_pause_awaiting_smtp_pass' },
    rateLimits: new Map(),
    enquiries: [],
    queue: [],
    sendLog: [],
    events: [],
  }
  return {
    state,
    from(table) {
      if (table === 'hm_email_circuit_breaker') {
        return {
          select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { ...state.circuit }, error: null }) }) }),
          async upsert(row) {
            state.circuit = { ...state.circuit, ...row }
            return { error: null }
          },
        }
      }
      if (table === 'hm_email_rate_limits') {
        return {
          select: () => ({
            eq: (_col, key) => ({
              maybeSingle: async () => ({ data: state.rateLimits.get(key) || null, error: null }),
            }),
          }),
          async upsert(row) {
            state.rateLimits.set(row.scope, row)
            return { error: null }
          },
          delete: () => ({
            eq: async (_col, key) => {
              state.rateLimits.delete(key)
              return { error: null }
            },
          }),
        }
      }
      if (table === 'hm_contact_enquiries') {
        return {
          insert(row) {
            const stored = { id: `enq-${state.enquiries.length + 1}`, ...row }
            state.enquiries.push(stored)
            return { select: () => ({ single: async () => ({ data: { id: stored.id }, error: null }) }) }
          },
          update(patch) {
            return {
              eq: async (_c, v) => {
                const found = state.enquiries.find(e => e.id === v)
                if (found) Object.assign(found, patch)
                return { error: null }
              },
            }
          },
        }
      }
      if (table === 'hm_email_queue') {
        return {
          async insert(row) {
            if (state.queue.some(q => q.idempotency_key === row.idempotency_key)) {
              return { error: { code: '23505', message: 'dup' } }
            }
            state.queue.push({ id: `job-${state.queue.length + 1}`, ...row })
            return { error: null }
          },
        }
      }
      if (table === 'hm_email_send_log') {
        return {
          async insert(row) {
            state.sendLog.push(row)
            return { error: null }
          },
        }
      }
      if (table === 'hm_events') {
        return {
          async insert(row) {
            state.events.push(row)
            return { error: null }
          },
        }
      }
      return {
        insert: async () => ({ error: null }),
        update: () => ({ eq: async () => ({ error: null }) }),
      }
    },
    async rpc(fn, args) {
      if (fn === 'hm_email_budget_available') {
        const sent = state.sendLog.filter(l => l.status === 'sent').length
        return { data: sent < args.p_daily_limit, error: null }
      }
      return { data: null, error: null }
    },
  }
}

test('1. Provider selection prefers Resend in Production and keeps Hostinger disabled by default', () => {
  assert.equal(resolveEmailProvider({ VERCEL_ENV: 'production' }), 'resend')
  assert.equal(resolveEmailProvider({ RESEND_API_KEY: 're_test_123456' }), 'resend')
  assert.equal(resolveEmailProvider({ EMAIL_PROVIDER: 'resend' }), 'resend')
  assert.equal(resolveEmailProvider({ EMAIL_PROVIDER: 'smtp' }), 'smtp')
  assert.equal(isHostingerSmtpEnabled({}), false)
  assert.equal(isHostingerSmtpEnabled({ HOSTINGER_SMTP_ENABLED: 'true' }), true)
  assert.equal(
    resolveFromAddress('Helpamart', { SMTP_FROM: 'HELPAMART <hello@helpamart.com>' }),
    'Helpamart <hello@helpamart.com>',
  )
})

test('2. Open Hostinger circuit breaker does NOT block Resend sends', async () => {
  resetFallbackRateLimitsForTests()
  const db = makeDb('open')
  const calls = []
  const mockResend = {
    emails: {
      async send(payload, options) {
        calls.push({ payload, options })
        return { data: { id: 'msg_resend_001' }, error: null }
      },
    },
  }

  assert.equal((await isCircuitOpen(db, 'smtp')).open, true)
  assert.equal((await isCircuitOpen(db, 'resend')).open, false)

  const res = await sendEmailSafe({
    referenceId: 'HM-MSG-2026-RESEND1',
    kind: 'contact_owner',
    idempotencyKey: 'contact_owner:HM-MSG-2026-RESEND1',
    to: 'owner@example.invalid',
    replyTo: 'student@example.invalid',
    subject: 'New Helpamart Enquiry',
    text: 'Hello owner',
    db,
    resendClient: mockResend,
  })

  assert.equal(res.sent, true)
  assert.equal(res.provider, 'resend')
  assert.equal(res.providerMessageId, 'msg_resend_001')
  assert.equal(res.deliveryState, 'accepted')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].payload.from, 'Helpamart <hello@helpamart.com>')
  assert.equal(calls[0].payload.replyTo, 'student@example.invalid')
  assert.equal(calls[0].options.idempotencyKey, 'contact_owner:HM-MSG-2026-RESEND1')
  assert.equal(db.state.circuit.state, 'open', 'Hostinger circuit row must stay untouched')
  assert.equal(db.state.events.length, 1)
  assert.equal(db.state.events[0].details.providerMessageId, 'msg_resend_001')
})

test('3. Hostinger SMTP sending stays blocked when disabled and never auto-falls back', async () => {
  resetFallbackRateLimitsForTests()
  const db = makeDb('closed')
  const res = await sendEmailSafe({
    referenceId: 'HM-SMTP-DISABLED',
    kind: 'contact_owner',
    to: 'owner@example.invalid',
    subject: 'Blocked SMTP',
    text: 'Should not hit Hostinger',
    db,
    env: { EMAIL_PROVIDER: 'smtp', SMTP_HOST: 'smtp.hostinger.com', SMTP_USER: 'hello@helpamart.com', SMTP_PASS: 'x' },
  })
  assert.equal(res.sent, false)
  assert.equal(res.errorCode, 'HOSTINGER_DISABLED')
})

test('4. Resend 401 opens ONLY Resend circuit breaker with zero retries and redacts API keys in logs', async () => {
  resetFallbackRateLimitsForTests()
  const db = makeDb('closed')
  let attempts = 0
  const mockResend = {
    emails: {
      async send() {
        attempts += 1
        return { data: null, error: { statusCode: 401, name: 'invalid_api_key', message: 'API key re_supersecret123456 is invalid' } }
      },
    },
  }

  const res = await sendEmailSafe({
    referenceId: 'HM-RESEND-401',
    kind: 'contact_owner',
    to: 'owner@example.invalid',
    subject: 'Auth fail test',
    text: 'Body',
    maxRetries: 2,
    db,
    resendClient: mockResend,
  })

  assert.equal(attempts, 1)
  assert.equal(res.sent, false)
  assert.equal(res.errorClass, 'auth_failed')
  assert.equal((await isCircuitOpen(db, 'resend')).open, true)
  assert.equal(db.state.circuit.state, 'closed', 'Resend error must not alter Hostinger circuit row')
  assert.doesNotMatch(sanitizeLogText('key re_supersecret123456 invalid'), /re_supersecret/)
  assert.equal(classifyResendError({ statusCode: 429, message: 'Too many requests' }).retryable, true)
})

test('5. Contact workflow via Resend sends owner + customer emails with same reference ID and replyTo', async () => {
  resetFallbackRateLimitsForTests()
  const db = makeDb('open')
  const sent = []
  let idx = 0
  const mockResend = {
    emails: {
      async send(payload, options) {
        idx += 1
        sent.push({ payload, options })
        return { data: { id: `msg_${idx}` }, error: null }
      },
    },
  }

  const res = await dispatchContactEnquiryEmail({
    db,
    env: { CONTACT_NOTIFICATION_EMAIL: 'owner@example.invalid', EMAIL_PROVIDER: 'resend' },
    resendClient: mockResend,
    data: {
      referenceId: 'HM-MSG-2026-R001',
      name: 'Riya Sharma',
      email: 'riya@example.invalid',
      topic: 'Finding a mentor',
      message: 'Need advice on switching into product engineering.',
      submittedAt: '2026-12-24T12:15:00.000Z',
    },
  })

  assert.equal(res.saved, true)
  assert.equal(res.sent, true)
  assert.equal(res.acknowledged, true)
  assert.equal(res.deliveryState, 'accepted')
  assert.equal(res.ownerMessageId, 'msg_1')
  assert.equal(res.customerMessageId, 'msg_2')
  assert.equal(sent.length, 2)
  assert.equal(sent[0].payload.from, 'Helpamart <hello@helpamart.com>')
  assert.equal(sent[0].payload.replyTo, 'riya@example.invalid')
  assert.equal(sent[1].payload.from, 'Helpamart <hello@helpamart.com>')
  assert.equal(sent[1].payload.replyTo, 'hello@helpamart.com')
  assert.match(sent[0].payload.text, /HM-MSG-2026-R001/)
  assert.match(sent[1].payload.text, /HM-MSG-2026-R001/)
  assert.equal(db.state.enquiries[0].owner_email_status, 'sent')
  assert.equal(db.state.enquiries[0].customer_email_status, 'sent')
})

test('6. Resend Svix webhook signature verification accepts valid payloads and rejects tampering', () => {
  const secretBytes = Buffer.from('test-resend-webhook-secret-key')
  const secret = 'whsec_' + secretBytes.toString('base64')
  const nowSec = Math.floor(Date.now() / 1000)
  const rawBody = JSON.stringify({ type: 'email.delivered', data: { email_id: 'msg_1' } })
  const svixId = 'msg_svix_123'
  const sig = createHmac('sha256', secretBytes).update(`${svixId}.${nowSec}.${rawBody}`).digest('base64')

  assert.equal(
    verifyResendWebhookSignature({
      rawBody,
      svixId,
      svixTimestamp: String(nowSec),
      svixSignature: `v1,${sig}`,
      secret,
      nowMs: nowSec * 1000,
    }),
    true,
  )

  assert.equal(
    verifyResendWebhookSignature({
      rawBody: rawBody + ' ',
      svixId,
      svixTimestamp: String(nowSec),
      svixSignature: `v1,${sig}`,
      secret,
      nowMs: nowSec * 1000,
    }),
    false,
  )

  assert.equal(
    verifyResendWebhookSignature({
      rawBody,
      svixId,
      svixTimestamp: String(nowSec - 600),
      svixSignature: `v1,${sig}`,
      secret,
      nowMs: nowSec * 1000,
    }),
    false,
  )
})
