import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import {
  buildPricingSnapshot,
  calculateRevenueSplit,
  formatInr,
  REVENUE_AGREEMENT_VERSION,
  validateSessionPriceCents,
} from '../src/lib/revenue.ts'

registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.includes('/api/') && specifier.startsWith('.') && specifier.endsWith('.js')) {
      return next(specifier.slice(0, -3) + '.ts', context)
    }
    return next(specifier, context)
  },
})

const { buildMentorEmail, dispatchMentorNotification } = await import('../api/_mentorEmails.ts')
const { isAdmin, hasMfa } = await import('../api/_auth.ts')

test('1. Deterministic 70/30 integer revenue splits match all required examples', () => {
  const cases = [
    [9900, 6930, 2970],
    [29900, 20930, 8970],
    [49900, 34930, 14970],
    [99900, 69930, 29970],
  ]
  for (const [price, expectedMentor, expectedPlatform] of cases) {
    const split = calculateRevenueSplit(price)
    assert.equal(split.mentorShareCents, expectedMentor)
    assert.equal(split.platformShareCents, expectedPlatform)
    assert.equal(split.mentorShareCents + split.platformShareCents, price)
    assert.equal(split.currency, 'INR')
    assert.equal(split.pricingVersion, REVENUE_AGREEMENT_VERSION)
  }

  // Odd paise rounding invariant: sum always equals exact price
  for (let p = 1; p <= 50; p++) {
    const split = calculateRevenueSplit(p)
    assert.equal(split.mentorShareCents + split.platformShareCents, p)
  }
})

test('2. Session price validation rejects zero, negative, non-integer, and out-of-range prices', () => {
  assert.equal(validateSessionPriceCents(0).ok, false)
  assert.equal(validateSessionPriceCents(-100).ok, false)
  assert.equal(validateSessionPriceCents(100.5).ok, false)
  assert.equal(validateSessionPriceCents(1000).ok, false) // below ₹49
  assert.equal(validateSessionPriceCents(9900).ok, true)
  assert.equal(validateSessionPriceCents(6000000).ok, false) // above ₹50,000
  assert.equal(formatInr(6930, { showZeroDecimals: true }), '₹69.30')

  const snap = buildPricingSnapshot(29900, 45)
  assert.equal(snap.servicePriceCents, 29900)
  assert.equal(snap.mentorShareCents, 20930)
  assert.equal(snap.platformShareCents, 8970)
  assert.equal(snap.commissionRateBps, 3000)
  assert.equal(snap.durationMinutes, 45)
})

test('3. Admin authorization requires server-side role AND verified MFA aal2', () => {
  assert.equal(isAdmin({ id: 'u1', app_metadata: { role: 'admin' } }), true)
  assert.equal(isAdmin({ id: 'u2', app_metadata: { role: 'super_admin' } }), true)
  assert.equal(isAdmin({ id: 'u3', app_metadata: {} }), false)
  assert.equal(isAdmin({ id: '', app_metadata: { role: 'admin' } }), false)

  const makeJwt = (payload) => `h.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.s`
  const totpUser = { factors: [{ factor_type: 'totp', status: 'verified' }] }
  assert.equal(hasMfa(makeJwt({ aal: 'aal2' }), totpUser), true)
  assert.equal(hasMfa(makeJwt({ aal: 'aal1' }), totpUser), false)
  assert.equal(hasMfa(makeJwt({ aal: 'aal2' }), { factors: [] }), false)
})

test('4. Mentor approval email template contains exact welcome copy and safe links', () => {
  const email = buildMentorEmail({
    kind: 'mentor_approved',
    mentorId: 'mentor-1234',
    mentorName: 'Aarav Kulkarni',
    mentorSlug: 'aarav-kulkarni',
  })
  assert.equal(email.subject, 'Welcome to Helpamart — Your Mentor Profile Is Approved!')
  assert.ok(email.text.includes('Congratulations, Aarav Kulkarni!'))
  assert.ok(email.text.includes('We are delighted to welcome you to the Helpamart mentor community.'))
  assert.ok(email.text.includes('View My Profile: https://helpamart.com/mentor/aarav-kulkarni'))
  assert.ok(email.text.includes('Mentor Dashboard: https://helpamart.com/mentor-dashboard'))
  assert.ok(!email.html.includes('ourhelpatrust10@gmail.com'))
})

test('5. dispatchMentorNotification pauses queued job on SMTP EAUTH without throwing', async () => {
  const queued = []
  const db = {
    from(table) {
      if (table === 'hm_email_circuit_breaker') {
        return {
          select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { state: 'closed' }, error: null }) }) }),
          upsert: async () => ({ error: null }),
        }
      }
      if (table === 'hm_email_queue') {
        return {
          insert: async (row) => {
            queued.push(row)
            return { error: null }
          },
        }
      }
      return { insert: async () => ({ error: null }) }
    },
    rpc: async () => ({ data: true, error: null }),
  }
  const failingTransport = {
    async sendMail() {
      const err = new Error('535 5.7.8 Authentication failed')
      err.code = 'EAUTH'
      err.responseCode = 535
      throw err
    },
  }
  const res = await dispatchMentorNotification({
    db,
    transport: failingTransport,
    payload: {
      kind: 'mentor_approved',
      mentorId: 'mentor-12345678',
      mentorName: 'Aarav',
      mentorEmail: 'mentor@example.invalid',
      mentorSlug: 'aarav',
    },
  })
  assert.equal(res.status, 'paused')
  assert.equal(res.errorClass, 'auth_failed')
  assert.equal(queued.length, 1)
  assert.equal(queued[0].status, 'paused')
})
