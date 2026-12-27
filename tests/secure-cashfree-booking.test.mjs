import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { registerHooks } from 'node:module'
import test from 'node:test'

registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.includes('/api/') && specifier.startsWith('.') && specifier.endsWith('.js')) {
      return next(specifier.slice(0, -3) + '.ts', context)
    }
    if (context.parentURL?.includes('/api/') && specifier.startsWith('../src/') && specifier.endsWith('.js')) {
      return next(specifier.slice(0, -3) + '.ts', context)
    }
    return next(specifier, context)
  },
})

const {
  cashfreeBaseUrl,
  matchesPayment,
  minorUnits,
  paymentConfiguration,
  paymentsEnabled,
  resolvePaymentsMode,
  sandboxPaymentsAllowed,
  validOrderId,
  validWebhook,
} = await import('../api/_cashfree.ts')
const { bookingCalendarEventId } = await import('../api/_googleCalendar.ts')
const { calculateRevenueSplit, validateSessionPriceCents } = await import('../src/lib/revenue.ts')

test('1. Deterministic 70/30 integer-paise revenue splits match exact examples', () => {
  const cases = [
    [9900, 6930, 2970],
    [29900, 20930, 8970],
    [49900, 34930, 14970],
    [99900, 69930, 29970],
    [15000, 10500, 4500],
  ]
  for (const [gross, mentor, platform] of cases) {
    const split = calculateRevenueSplit(gross)
    assert.equal(split.mentorShareCents, mentor)
    assert.equal(split.platformShareCents, platform)
    assert.equal(split.mentorShareCents + split.platformShareCents, gross)
  }
  assert.equal(validateSessionPriceCents(0).ok, false)
  assert.equal(validateSessionPriceCents(-100).ok, false)
  assert.equal(validateSessionPriceCents(9900).ok, true)
  assert.equal(validateSessionPriceCents(49900).ok, true)
  assert.equal(validateSessionPriceCents(99900).ok, true)
})

test('2. Environment-aware Cashfree activation isolates Sandbox, Disabled Prod, and Explicit Live Prod', () => {
  const baseCreds = { CASHFREE_APP_ID: 'cf_app_fixture', CASHFREE_SECRET_KEY: 'cf_secret_fixture' }

  // Preview & Dev: sandbox ONLY (live strictly forbidden even if flag set)
  assert.equal(resolvePaymentsMode({ ...baseCreds, VERCEL_ENV: 'preview', CASHFREE_ENVIRONMENT: 'sandbox' }), 'sandbox')
  assert.equal(resolvePaymentsMode({ ...baseCreds, VERCEL_ENV: 'preview', CASHFREE_ENVIRONMENT: 'production', CASHFREE_LIVE_ENABLED: 'true' }), 'disabled')
  assert.equal(sandboxPaymentsAllowed({ ...baseCreds, VERCEL_ENV: 'preview', CASHFREE_ENVIRONMENT: 'sandbox' }), true)
  assert.equal(cashfreeBaseUrl('sandbox'), 'https://sandbox.cashfree.com/pg')

  // Production default: disabled without CASHFREE_LIVE_ENABLED=true
  assert.equal(resolvePaymentsMode({ ...baseCreds, VERCEL_ENV: 'production', CASHFREE_ENVIRONMENT: 'sandbox' }), 'disabled')
  assert.equal(resolvePaymentsMode({ ...baseCreds, VERCEL_ENV: 'production', CASHFREE_ENVIRONMENT: 'production' }), 'disabled')
  assert.equal(paymentsEnabled({ ...baseCreds, VERCEL_ENV: 'production', CASHFREE_ENVIRONMENT: 'production' }), false)
  assert.equal(sandboxPaymentsAllowed({ ...baseCreds, VERCEL_ENV: 'production', CASHFREE_ENVIRONMENT: 'production', CASHFREE_LIVE_ENABLED: 'true' }), false)

  // Production explicit activation: live ONLY with BOTH CASHFREE_LIVE_ENABLED=true AND CASHFREE_ENVIRONMENT=production
  const liveEnv = { ...baseCreds, VERCEL_ENV: 'production', CASHFREE_ENVIRONMENT: 'production', CASHFREE_LIVE_ENABLED: 'true' }
  assert.equal(resolvePaymentsMode(liveEnv), 'live')
  assert.equal(paymentsEnabled(liveEnv), true)
  assert.equal(paymentConfiguration(liveEnv).baseUrl, 'https://api.cashfree.com/pg')
  assert.equal(paymentConfiguration(liveEnv).env, 'production')
})

test('3. Cashfree webhook HMAC-SHA256 verifies exact bytes and rejects tampering or stale replay', () => {
  const secret = 'test-webhook-secret'
  const raw = new TextEncoder().encode('{"type":"PAYMENT_SUCCESS_WEBHOOK","data":{"order":{"order_id":"BOOK-abc123"}}}')
  const nowSec = String(Math.floor(Date.now() / 1000))
  const sig = createHmac('sha256', secret).update(nowSec).update(raw).digest('base64')
  assert.equal(validWebhook(raw, nowSec, sig, secret, { maxAgeSeconds: 300 }), true)

  // Tampered body
  const tampered = new TextEncoder().encode('{"type":"PAYMENT_SUCCESS_WEBHOOK","data":{"order":{"order_id":"BOOK-evil"}}}')
  assert.equal(validWebhook(tampered, nowSec, sig, secret), false)

  // Stale timestamp rejected when replay window enabled
  const oldSec = String(Math.floor(Date.now() / 1000) - 900)
  const oldSig = createHmac('sha256', secret).update(oldSec).update(raw).digest('base64')
  assert.equal(validWebhook(raw, oldSec, oldSig, secret, { maxAgeSeconds: 300 }), false)
})

test('4. Payment verification strictly validates order_id, amount, currency INR, and cf_payment_id', () => {
  const oid = 'BOOK-11111111-2222-3333-4444-555555555555'
  assert.equal(validOrderId(oid), true)
  assert.equal(minorUnits('299.00'), 29900)
  assert.equal(minorUnits('69.30'), 6930)
  assert.equal(matchesPayment({ order_id: oid, payment_status: 'SUCCESS', cf_payment_id: 12345, payment_currency: 'INR', payment_amount: '299.00' }, oid, 29900, 'INR'), true)
  assert.equal(matchesPayment({ order_id: oid, payment_status: 'SUCCESS', cf_payment_id: 12345, payment_currency: 'INR', payment_amount: '99.00' }, oid, 29900, 'INR'), false)
  assert.equal(matchesPayment({ order_id: oid, payment_status: 'SUCCESS', cf_payment_id: 12345, payment_currency: 'USD', payment_amount: '299.00' }, oid, 29900, 'INR'), false)
  assert.equal(matchesPayment({ order_id: oid, payment_status: 'FAILED', cf_payment_id: 12345, payment_currency: 'INR', payment_amount: '299.00' }, oid, 29900, 'INR'), false)
})

test('5. Release gate accepts live Cashfree only with explicit activation and rejects Preview live leaks', () => {
  const db = 'https://evprwbxuwrmevnutrfpj.supabase.co'
  const hidden = crypto.randomUUID()
  const base = {
    VERCEL_ENV: 'production', VITE_SUPABASE_URL: db, SUPABASE_URL: db,
    VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_fixture', SUPABASE_SERVICE_ROLE_KEY: hidden,
    APP_URL: 'https://helpamart.com', ADMIN_SECRET: hidden, CRON_SECRET: hidden,
    GOOGLE_CLIENT_ID: 'fixture', GOOGLE_CLIENT_SECRET: hidden,
    GOOGLE_MEET_ORGANIZER_EMAIL: 'owner@example.invalid', ADMIN_NOTIFICATION_EMAIL: 'admin@example.invalid',
    GOOGLE_MEET_REDIRECT_URI: 'https://helpamart.com/api/admin-meet-callback',
    SMTP_HOST: 'example.invalid', SMTP_PORT: '587', SMTP_USER: 'fixture', SMTP_PASS: hidden, SMTP_FROM: 'fixture@example.invalid',
    CASHFREE_APP_ID: 'fixture', CASHFREE_SECRET_KEY: hidden, CASHFREE_ENVIRONMENT: 'production',
    CASHFREE_LIVE_ENABLED: 'true',
  }
  const run = overrides => spawnSync(
    process.execPath,
    ['--input-type=module', '-e', 'globalThis.fetch=async()=>{throw Error("reached_db")};await import("./scripts/check-release.mjs")'],
    { encoding: 'utf8', env: { ...base, ...overrides } },
  )
  assert.match(run({}).stderr, /reached_db/)
  assert.match(run({ CASHFREE_ENVIRONMENT: 'sandbox' }).stderr, /CASHFREE_ENVIRONMENT/)
  assert.match(run({ VERCEL_ENV: 'preview', CASHFREE_ENVIRONMENT: 'sandbox', CASHFREE_LIVE_ENABLED: 'true' }).stderr, /Unsafe preview settings/)
  assert.match(run({ VERCEL_ENV: 'preview', CASHFREE_ENVIRONMENT: 'sandbox', CASHFREE_LIVE_ENABLED: 'false', VITE_CASHFREE_SECRET_KEY: 'oops' }).stderr, /Unsafe preview settings/)
})

test('6. Booking checkout, success pass, Calendar privacy, and Resend booking notifications preserve contracts', () => {
  const uuid = '11111111-2222-3333-4444-555555555555'
  assert.equal(bookingCalendarEventId(uuid), 'ab11111111222233334444555555555555')
  const cal = readFileSync('api/_googleCalendar.ts', 'utf8')
  assert.doesNotMatch(cal, /Student's Session Goal/)
  assert.match(cal, /1:1 Mentorship — \$\{input\.mentorName\} \| Helpamart/)

  const flow = readFileSync('src/pages/BookingFlow.tsx', 'utf8')
  assert.match(flow, /Pay \$\{formatPrice\(displayPriceCents, displayCurrency\)\} & Secure Session/)
  assert.match(flow, /Online payments are currently unavailable/)
  assert.match(flow, /Securing your time slot…/)
  assert.match(flow, /Preparing secure checkout…/)
  assert.match(flow, /Opening Cashfree…/)

  const success = readFileSync('src/components/BookingSuccessDisplay.tsx', 'utf8')
  assert.match(success, /Congratulations, you&apos;re booked!/)
  assert.match(success, /Your next step starts with a conversation\./)
  assert.match(success, /Payment successful! Your session is secured\./)
  assert.match(success, /We&apos;re preparing your Google Meet link\. You won&apos;t need to pay again\./)
  assert.match(success, /Join Google Meet →/)
  assert.match(success, /downloadReceipt/)

  const finalize = readFileSync('api/_finalize.ts', 'utf8')
  assert.match(finalize, /booking_owner/)
  assert.match(finalize, /calculateRevenueSplit/)
  assert.match(finalize, /sendEmailSafe/)
  assert.match(finalize, /enqueueBookingReminders/)
  assert.match(finalize, /You're booked! Your Helpamart mentorship is confirmed/)
  assert.match(finalize, /You have a new mentorship booking — Helpamart/)

  const checkout = readFileSync('src/components/ui/CashfreeCheckout.tsx', 'utf8')
  assert.match(checkout, /mode: environment === 'production' \? 'production' : 'sandbox'/)
})
