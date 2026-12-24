import test from 'node:test'
import assert from 'node:assert/strict'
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
  classifySmtpError,
  enqueueEmailJob,
  maskRecipient,
  processEmailQueue,
  resetFallbackRateLimitsForTests,
  resolveFromAddress,
  resolveSmtpConfig,
  sanitizeLogText,
  sendEmailSafe,
  takeRateLimit,
} = await import('../api/_emailService.ts')

const { dispatchContactEnquiryEmail } = await import('../api/_careersEmail.ts')

function makeMockDb(handlers = {}) {
  const state = {
    enquiries: [],
    queue: [],
    circuit: { id: 'default', state: 'closed', reason: null, last_error_code: null, last_error: null },
    sendLog: [],
    rateLimits: new Map(),
  }

  return {
    state,
    from(table) {
      if (handlers.missingTables?.includes(table)) {
        const missing = { code: 'PGRST205', message: `Could not find the table 'public.${table}' in the schema cache` }
        return {
          insert: () => Object.assign(Promise.resolve({ data: null, error: missing }), {
            select: () => ({ single: async () => ({ data: null, error: missing }) }),
          }),
          select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: missing }) }) }),
          upsert: async () => ({ error: missing }),
          update: () => ({ eq: async () => ({ error: missing }) }),
        }
      }

      if (table === 'hm_contact_enquiries') {
        return {
          insert(row) {
            const stored = { id: `enq-${state.enquiries.length + 1}`, ...row }
            state.enquiries.push(stored)
            return {
              select: () => ({
                single: async () => ({ data: { id: stored.id }, error: null }),
              }),
            }
          },
          update(patch) {
            return {
              eq: async (_col, val) => {
                const found = state.enquiries.find(r => r.id === val)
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
              return { error: { code: '23505', message: 'duplicate key value' } }
            }
            state.queue.push({ id: `job-${state.queue.length + 1}`, ...row })
            return { error: null }
          },
          update(patch) {
            return {
              eq: async (_col, val) => {
                const found = state.queue.find(q => q.id === val)
                if (found) Object.assign(found, patch)
                return { error: null }
              },
            }
          },
        }
      }

      if (table === 'hm_email_circuit_breaker') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { ...state.circuit }, error: null }),
            }),
          }),
          async upsert(row) {
            state.circuit = { ...state.circuit, ...row }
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

      return {
        insert: async () => ({ error: null }),
        update: () => ({ eq: async () => ({ error: null }) }),
      }
    },
    async rpc(fn, args) {
      if (handlers.missingRpcs?.includes(fn)) {
        return { data: null, error: { code: 'PGRST202', message: `Could not find the function public.${fn}` } }
      }
      if (fn === 'hm_email_budget_available') {
        const sent = state.sendLog.filter(l => l.status === 'sent').length
        const ceiling = handlers.dailySentOverride ?? sent
        return { data: ceiling < args.p_daily_limit, error: null }
      }
      if (fn === 'hm_claim_email_jobs') {
        const due = state.queue.filter(q => q.status === 'queued' && q.attempts < q.max_attempts).slice(0, args.p_limit)
        for (const job of due) {
          job.status = 'sending'
          job.attempts += 1
        }
        return { data: due.map(j => ({ ...j })), error: null }
      }
      if (fn === 'hm_take_window_limit') {
        const count = (state.rateLimits.get(args.p_scope) || 0) + 1
        state.rateLimits.set(args.p_scope, count)
        return { data: count <= args.p_ceiling, error: null }
      }
      return { data: null, error: null }
    },
  }
}

test('1. SMTP config preserves raw SMTP_PASS without trimming or mutating it', () => {
  const rawPass = '  p@ss#word!  '
  const cfg = resolveSmtpConfig({
    SMTP_HOST: 'smtp.hostinger.com',
    SMTP_PORT: '465',
    SMTP_USER: 'hello@helpamart.com',
    SMTP_PASS: rawPass,
    SMTP_FROM: 'HELPAMART <hello@helpamart.com>',
  })
  assert.ok(cfg)
  assert.equal(cfg.pass, rawPass, 'SMTP_PASS must never be trimmed or altered')
  assert.equal(cfg.port, 465)
  assert.equal(cfg.secure, true)
  assert.equal(cfg.requireTLS, false)
  assert.equal(resolveSmtpConfig({ SMTP_HOST: 'smtp.hostinger.com', SMTP_USER: 'hello@helpamart.com' }), null)
  assert.equal(resolveSmtpConfig({ SMTP_HOST: 'smtp.hostinger.com', SMTP_USER: 'hello@helpamart.com', SMTP_PORT: 'abc', SMTP_PASS: 'x' }), null)
  assert.equal(resolveFromAddress(undefined, { SMTP_FROM: 'HELPAMART <hello@helpamart.com>' }), 'HELPAMART <hello@helpamart.com>')
})

test('2. Error classification stops retries and trips circuit breaker on EAUTH/535 and suspension', () => {
  const auth = classifySmtpError({ code: 'EAUTH', responseCode: 535, response: '535 5.7.8 Authentication failed.' })
  assert.equal(auth.errorClass, 'auth_failed')
  assert.equal(auth.retryable, false)
  assert.equal(auth.tripCircuit, true)

  const suspended = classifySmtpError({ responseCode: 554, response: '554 Outgoing sending suspended due to spam policy' })
  assert.equal(suspended.errorClass, 'account_suspended')
  assert.equal(suspended.retryable, false)
  assert.equal(suspended.tripCircuit, true)

  const timeout = classifySmtpError({ code: 'ETIMEDOUT', message: 'Connection timeout' })
  assert.equal(timeout.errorClass, 'timeout')
  assert.equal(timeout.retryable, true)
  assert.equal(timeout.tripCircuit, false)

  const temp = classifySmtpError({ responseCode: 450, response: '450 Try again later' })
  assert.equal(temp.errorClass, 'temporary_smtp')
  assert.equal(temp.retryable, true)
  assert.equal(temp.tripCircuit, false)

  const rejected = classifySmtpError({ code: 'EENVELOPE', responseCode: 550, response: '550 User unknown' })
  assert.equal(rejected.errorClass, 'recipient_rejected')
  assert.equal(rejected.retryable, false)
  assert.equal(rejected.tripCircuit, false)
})

test('3. sendEmailSafe executes zero retries on EAUTH and opens persistent circuit breaker', async () => {
  const db = makeMockDb()
  let calls = 0
  const transport = {
    async sendMail() {
      calls += 1
      const err = new Error('Invalid login: 535 5.7.8 Authentication failed.')
      err.code = 'EAUTH'
      err.responseCode = 535
      throw err
    },
  }

  const first = await sendEmailSafe({
    referenceId: 'HM-TEST-AUTH',
    kind: 'contact_owner',
    to: 'owner@example.invalid',
    subject: 'Test',
    text: 'Hello world',
    maxRetries: 2,
    db,
    transport,
  })

  assert.equal(first.sent, false)
  assert.equal(first.attempts, 1, 'Must never retry EAUTH')
  assert.equal(first.errorClass, 'auth_failed')
  assert.equal(db.state.circuit.state, 'open')
  assert.equal(calls, 1)

  const second = await sendEmailSafe({
    referenceId: 'HM-TEST-AUTH-2',
    kind: 'contact_owner',
    to: 'owner@example.invalid',
    subject: 'Test 2',
    text: 'Hello again',
    db,
    transport,
  })

  assert.equal(second.sent, false)
  assert.equal(second.errorClass, 'circuit_open')
  assert.equal(calls, 1, 'Open circuit breaker must block further SMTP attempts')
})

test('4. sendEmailSafe retries transient timeout up to maxRetries=2 and succeeds on retry', async () => {
  const db = makeMockDb()
  let calls = 0
  const transport = {
    async sendMail(msg) {
      calls += 1
      if (calls < 3) {
        const err = new Error('Connection timed out')
        err.code = 'ETIMEDOUT'
        throw err
      }
      return { accepted: [msg.to], rejected: [], response: '250 OK' }
    },
  }

  const res = await sendEmailSafe({
    referenceId: 'HM-TEST-RETRY',
    kind: 'contact_owner',
    to: 'owner@example.invalid',
    subject: 'Retry test',
    text: 'Hello retry',
    maxRetries: 2,
    db,
    transport,
  })

  assert.equal(res.sent, true)
  assert.equal(res.attempts, 3)
  assert.equal(db.state.circuit.state, 'closed')
})

test('5. Global daily budget blocks sends when cap is reached', async () => {
  const db = makeMockDb({ dailySentOverride: 500 })
  let calls = 0
  const transport = {
    async sendMail(msg) {
      calls += 1
      return { accepted: [msg.to], rejected: [] }
    },
  }

  const res = await sendEmailSafe({
    referenceId: 'HM-TEST-BUDGET',
    kind: 'contact_owner',
    to: 'owner@example.invalid',
    subject: 'Budget test',
    text: 'Should not send',
    db,
    env: { EMAIL_DAILY_LIMIT: '500' },
    transport,
  })

  assert.equal(res.sent, false)
  assert.equal(res.errorClass, 'rate_limited')
  assert.equal(calls, 0)
})

test('6. Contact workflow persists durably, handles EAUTH honestly, and pauses queued jobs', async () => {
  const db = makeMockDb()
  const transport = {
    async sendMail() {
      const err = new Error('Invalid login: 535 5.7.8 Authentication failed.')
      err.code = 'EAUTH'
      err.responseCode = 535
      throw err
    },
  }

  const res = await dispatchContactEnquiryEmail({
    db,
    ipHash: 'abc123',
    env: { CONTACT_NOTIFICATION_EMAIL: 'owner@example.invalid' },
    transport,
    data: {
      referenceId: 'HM-MSG-2026-DURABLE',
      name: 'Aarav',
      email: 'student@example.invalid',
      topic: 'Finding a mentor',
      message: 'Looking for guidance on backend engineering.',
      submittedAt: '2026-12-24T05:14:00.000Z',
    },
  })

  assert.equal(res.saved, true, 'Enquiry must be durably saved even when SMTP fails')
  assert.equal(res.sent, false)
  assert.equal(res.queued, true)
  assert.equal(res.acknowledged, false)
  assert.equal(db.state.enquiries.length, 1)
  assert.equal(db.state.enquiries[0].reference_id, 'HM-MSG-2026-DURABLE')
  assert.equal(db.state.queue.length, 2, 'Both owner and customer notifications queued with same ref')
  assert.ok(db.state.queue.every(q => q.status === 'paused'))
  assert.equal(db.state.circuit.state, 'open')
})

test('7. Contact workflow reports saved=false when both SMTP and DB tables are unavailable', async () => {
  const db = makeMockDb({ missingTables: ['hm_contact_enquiries', 'hm_email_queue', 'hm_email_circuit_breaker'] })
  const transport = {
    async sendMail() {
      const err = new Error('Invalid login: 535 5.7.8 Authentication failed.')
      err.code = 'EAUTH'
      throw err
    },
  }

  const res = await dispatchContactEnquiryEmail({
    db,
    env: { CONTACT_NOTIFICATION_EMAIL: 'owner@example.invalid' },
    transport,
    data: {
      referenceId: 'HM-MSG-2026-MISSING',
      name: 'Aarav',
      email: 'student@example.invalid',
      topic: 'Other',
      message: 'Testing missing DB table honesty.',
      submittedAt: '2026-12-24T05:14:00.000Z',
    },
  })

  assert.equal(res.saved, false, 'Must never fake persistence when tables are missing')
  assert.equal(res.sent, false)
  assert.equal(res.queued, false)
})

test('8. Successful mocked Contact delivery sends both owner and customer mail with same ref', async () => {
  const db = makeMockDb()
  const sentMessages = []
  const transport = {
    async sendMail(msg) {
      sentMessages.push(msg)
      return { accepted: [msg.to], rejected: [], response: '250 OK' }
    },
  }

  const res = await dispatchContactEnquiryEmail({
    db,
    env: { CONTACT_NOTIFICATION_EMAIL: 'owner@example.invalid' },
    transport,
    data: {
      referenceId: 'HM-MSG-2026-OK001',
      name: 'Priya',
      email: 'priya@example.invalid',
      topic: 'Udaan 30 program',
      message: 'I would love to learn more about Udaan 30.',
      submittedAt: '2026-12-24T05:14:00.000Z',
    },
  })

  assert.equal(res.saved, true)
  assert.equal(res.sent, true)
  assert.equal(res.acknowledged, true)
  assert.equal(sentMessages.length, 2)
  assert.equal(sentMessages[0].to, 'owner@example.invalid')
  assert.equal(sentMessages[1].to, 'priya@example.invalid')
  assert.ok(sentMessages[0].text.includes('HM-MSG-2026-OK001'))
  assert.ok(sentMessages[1].text.includes('HM-MSG-2026-OK001'))
})

test('9. Queue deduplication and bounded processing work properly', async () => {
  const db = makeMockDb()
  const first = await enqueueEmailJob(db, {
    referenceId: 'HM-Q-1',
    kind: 'contact_owner',
    idempotencyKey: 'contact_owner:HM-Q-1',
    recipientEmail: 'owner@example.invalid',
    subject: 'Queued item',
    textBody: 'Body',
  })
  const dup = await enqueueEmailJob(db, {
    referenceId: 'HM-Q-1',
    kind: 'contact_owner',
    idempotencyKey: 'contact_owner:HM-Q-1',
    recipientEmail: 'owner@example.invalid',
    subject: 'Queued item',
    textBody: 'Body',
  })
  assert.equal(first.ok, true)
  assert.equal(dup.ok, true)
  assert.equal(dup.duplicate, true)
  assert.equal(db.state.queue.length, 1)

  const transport = {
    async sendMail(msg) {
      return { accepted: [msg.to], rejected: [], response: '250 OK' }
    },
  }
  const processed = await processEmailQueue(db, { batchSize: 5, transport })
  assert.equal(processed.processed, 1)
  assert.equal(processed.sent, 1)
  assert.equal(db.state.queue[0].status, 'sent')
  assert.ok(db.state.queue[0].sent_at)
})

test('10. Persistent and fallback rate limiters plus log sanitization work safely', async () => {
  resetFallbackRateLimitsForTests()
  const db = makeMockDb()
  assert.equal((await takeRateLimit({ db, scope: 'ip:1', windowSeconds: 900, ceiling: 3 })).allowed, true)
  assert.equal((await takeRateLimit({ db, scope: 'ip:1', windowSeconds: 900, ceiling: 3 })).allowed, true)
  assert.equal((await takeRateLimit({ db, scope: 'ip:1', windowSeconds: 900, ceiling: 3 })).allowed, true)
  assert.equal((await takeRateLimit({ db, scope: 'ip:1', windowSeconds: 900, ceiling: 3 })).allowed, false)

  const noRpcDb = makeMockDb({ missingRpcs: ['hm_take_window_limit'] })
  assert.equal((await takeRateLimit({ db: noRpcDb, scope: 'fb:1', windowSeconds: 900, ceiling: 2 })).allowed, true)
  assert.equal((await takeRateLimit({ db: noRpcDb, scope: 'fb:1', windowSeconds: 900, ceiling: 2 })).allowed, true)
  assert.equal((await takeRateLimit({ db: noRpcDb, scope: 'fb:1', windowSeconds: 900, ceiling: 2 })).allowed, false)

  assert.equal(maskRecipient('ourhelpatrust10@gmail.com'), 'o**************@gmail.com')
  assert.equal(sanitizeLogText('error password=supersecret token=abc123\r\nnext'), 'error password=[REDACTED] token=[REDACTED] next')
})
