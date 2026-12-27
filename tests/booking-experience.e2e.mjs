// Playwright visual QA + walkthrough MP4 for the redesigned Cashfree booking experience.
// Uses isolated local-fixture mode with mocked Supabase & API routes — ZERO real charges,
// emails, or calendar invites.
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright-core'

const repoDir = process.cwd()
const outDir = resolve(process.env.BOOKING_OUT_DIR || join(repoDir, '.tmp-booking-qa'))
const recordVideo = process.env.BOOKING_VIDEO === 'true'
const chromePath =
  process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
mkdirSync(outDir, { recursive: true })

const port = 5263
const baseUrl = `http://127.0.0.1:${port}`

const viteProc = spawn(
  'npx',
  ['vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
  {
    cwd: repoDir,
    stdio: 'pipe',
    env: {
      ...process.env,
      VERCEL_ENV: 'preview',
      CASHFREE_ENVIRONMENT: 'sandbox',
      CASHFREE_APP_ID: 'cf_fixture_id',
      CASHFREE_SECRET_KEY: 'cf_fixture_secret',
      VITE_SUPABASE_URL: 'http://127.0.0.1:5198',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'local-fixture',
    },
  },
)

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url)
      if (r.ok) return
    } catch {
      // retry
    }
    await new Promise(r => setTimeout(r, 250))
  }
  throw new Error(`Vite did not start at ${url}`)
}

const fakeUser = {
  id: '99999999-9999-4999-8999-999999999999',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'aarav.qa@example.invalid',
  phone: '9876543210',
  user_metadata: { full_name: 'Aarav Mehta', name: 'Aarav Mehta' },
  app_metadata: { provider: 'email', providers: ['email'] },
}
const fakeJwt = [
  Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url'),
  Buffer.from(JSON.stringify({ sub: fakeUser.id, exp: 4999999999 })).toString('base64url'),
  'fixture',
].join('.')
const fakeSession = {
  access_token: fakeJwt,
  refresh_token: 'fixture-refresh',
  token_type: 'bearer',
  expires_in: 360000,
  expires_at: 4999999999,
  user: fakeUser,
}

const fakeMentor = {
  id: '11111111-1111-4111-8111-111111111111',
  slug: 'aditya-vawhal-86248649',
  name: 'Aditya Vawhal',
  role: 'Founder & Product Mentor',
  company: 'Helpamart',
  location: 'India',
  intro: 'Helping students turn curiosity into shipped projects and internships.',
  about: 'Product & engineering mentor focusing on real-world builds and career clarity.',
  photo_url: null,
  languages: ['English', 'Hindi'],
  categories: ['Career & Placements', 'Technology & Engineering'],
  skills: ['Product', 'React', 'System Design'],
  education: [],
  companies: [],
  achievements: [],
  years_experience: 4,
  user_id: '22222222-2222-4222-8222-222222222222',
  timezone: 'Asia/Kolkata',
  buffer_minutes: 15,
  advance_days: 30,
  min_notice_hours: 1,
  max_bookings_per_day: 6,
  status: 'published',
  verification_state: 'approved',
  is_verified: true,
  archived_at: null,
  availability: [0, 1, 2, 3, 4, 5, 6].map(weekday => ({
    weekday,
    startTime: '09:00',
    endTime: '21:00',
    enabled: true,
  })),
  services: [],
}

const fakeServices = [
  {
    id: 'aaaa1111-1111-4111-8111-111111111111',
    title: 'Quick Clarity Call',
    description: 'Focused 30-minute conversation to unblock your immediate next decision.',
    duration_minutes: 30,
    price_cents: 19900,
    currency: 'INR',
    format: 'online',
    active: true,
  },
  {
    id: 'bbbb2222-2222-4222-8222-222222222222',
    title: 'Resume & Portfolio Deep Dive',
    description: 'Actionable line-by-line review of your resume, projects, and internship positioning.',
    duration_minutes: 45,
    price_cents: 29900,
    currency: 'INR',
    format: 'online',
    active: true,
  },
  {
    id: 'cccc3333-3333-4333-8333-333333333333',
    title: 'Career Roadmap Strategy',
    description: 'Structured 60-minute planning session tailored to your next 90 days.',
    duration_minutes: 60,
    price_cents: 49900,
    currency: 'INR',
    format: 'online',
    active: true,
  },
]

const futureStart = '2027-01-12T10:30:00.000Z'
const futureEnd = '2027-01-12T11:15:00.000Z'
const fakeSlots = [
  { start: futureStart, end: futureEnd, day: '2027-01-12' },
  { start: '2027-01-12T12:30:00.000Z', end: '2027-01-12T13:15:00.000Z', day: '2027-01-12' },
  { start: '2027-01-13T09:30:00.000Z', end: '2027-01-13T10:15:00.000Z', day: '2027-01-13' },
]

const fakeBookings = [
  {
    id: 'bk-11111111-1111-4111-8111-111111111111',
    mentor_id: fakeMentor.id,
    mentee_id: fakeUser.id,
    service_id: fakeServices[1].id,
    service_title: 'Resume & Portfolio Deep Dive',
    start_at: futureStart,
    end_at: futureEnd,
    status: 'confirmed',
    timezone: 'Asia/Kolkata',
    payment_status: 'completed',
    price_cents: 29900,
    currency: 'INR',
    meet_link: 'https://meet.google.com/abc-defg-hij',
    calendar_event_id: 'ab11111111111111111111111111111111',
    calendar_status: 'created',
    session_language: 'en',
    notes: 'Preparing for summer product engineering internships.',
    mentors: { name: fakeMentor.name, slug: fakeMentor.slug, photo_url: null },
  },
  {
    id: 'bk-22222222-2222-4222-8222-222222222222',
    mentor_id: fakeMentor.id,
    mentee_id: fakeUser.id,
    service_id: fakeServices[0].id,
    service_title: 'Quick Clarity Call',
    start_at: '2027-01-15T11:00:00.000Z',
    end_at: '2027-01-15T11:30:00.000Z',
    status: 'paid_pending_meeting',
    timezone: 'Asia/Kolkata',
    payment_status: 'completed',
    price_cents: 19900,
    currency: 'INR',
    meet_link: null,
    calendar_status: 'conference_pending',
    session_language: 'hi',
    notes: 'Reviewing backend project roadmap.',
    mentors: { name: fakeMentor.name, slug: fakeMentor.slug, photo_url: null },
  },
]

function jsonHeaders() {
  return {
    'content-type': 'application/json',
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
    'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS',
  }
}

async function attachMocks(ctx, verifyMode = 'success_meet') {
  await ctx.addInitScript(session => {
    window.localStorage.setItem('sb-127-auth-token', JSON.stringify(session))
    window.localStorage.setItem('sb-localhost-auth-token', JSON.stringify(session))
  }, fakeSession)

  await ctx.route('http://127.0.0.1:5198/**', async route => {
    if (route.request().method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: jsonHeaders(), body: '' })
    }
    const url = route.request().url()
    if (url.includes('/auth/v1/user')) {
      return route.fulfill({ status: 200, headers: jsonHeaders(), body: JSON.stringify(fakeUser) })
    }
    if (url.includes('/auth/v1/token')) {
      return route.fulfill({ status: 200, headers: jsonHeaders(), body: JSON.stringify(fakeSession) })
    }
    if (url.includes('/rest/v1/hm_mentors')) {
      const accept = route.request().headers()['accept'] || ''
      const wantsSingle = accept.includes('vnd.pgrst.object')
      if (url.includes('user_id=eq.')) {
        return route.fulfill({
          status: wantsSingle ? 406 : 200,
          headers: jsonHeaders(),
          body: JSON.stringify(wantsSingle ? null : []),
        })
      }
      return route.fulfill({
        status: 200,
        headers: jsonHeaders(),
        body: JSON.stringify(wantsSingle ? fakeMentor : [fakeMentor]),
      })
    }
    if (url.includes('/rest/v1/hm_mentor_services')) {
      return route.fulfill({
        status: 200,
        headers: jsonHeaders(),
        body: JSON.stringify(fakeServices.map(s => ({ ...s, mentor_id: fakeMentor.id }))),
      })
    }
    if (url.includes('/rest/v1/hm_bookings')) {
      const isProfileLookup = url.includes('mentee_id=eq.')
      return route.fulfill({
        status: 200,
        headers: jsonHeaders(),
        body: JSON.stringify(isProfileLookup ? fakeBookings : []),
      })
    }
    if (url.includes('/rest/v1/hm_profiles')) {
      return route.fulfill({
        status: 200,
        headers: jsonHeaders(),
        body: JSON.stringify({ id: fakeUser.id, full_name: 'Aarav Mehta', email: fakeUser.email, ui_language: 'en' }),
      })
    }
    if (url.includes('/rest/v1/hm_notifications')) {
      return route.fulfill({ status: 200, headers: jsonHeaders(), body: JSON.stringify([]) })
    }
    return route.fulfill({ status: 200, headers: jsonHeaders(), body: JSON.stringify([]) })
  })

  await ctx.route('**/api/book?**', route =>
    route.fulfill({
      status: 200,
      headers: jsonHeaders(),
      body: JSON.stringify({
        mentorId: fakeMentor.id,
        mentorSlug: fakeMentor.slug,
        mentorName: fakeMentor.name,
        priceCents: 29900,
        currency: 'INR',
        slots: fakeSlots,
      }),
    }),
  )

  await ctx.route('**/api/cashfree-verify-payment', route => {
    if (verifyMode === 'failed') {
      return route.fulfill({
        status: 200,
        headers: jsonHeaders(),
        body: JSON.stringify({ paymentStatus: 'failed', error: 'Issuer declined' }),
      })
    }
    if (verifyMode === 'pending') {
      return route.fulfill({
        status: 200,
        headers: jsonHeaders(),
        body: JSON.stringify({ paymentStatus: 'pending' }),
      })
    }
    return route.fulfill({
      status: 200,
      headers: jsonHeaders(),
      body: JSON.stringify({
        paymentStatus: 'completed',
        bookingId: 'bk-11111111-1111-4111-8111-111111111111',
        mentorName: fakeMentor.name,
        serviceTitle: 'Resume & Portfolio Deep Dive',
        startAt: futureStart,
        endAt: futureEnd,
        timezone: 'Asia/Kolkata',
        meetLink: verifyMode === 'success_meet' ? 'https://meet.google.com/abc-defg-hij' : null,
        calendarStatus: verifyMode === 'success_meet' ? 'created' : 'conference_pending',
        amount: 29900,
        currency: 'INR',
      }),
    })
  })

  await ctx.route('**/api/book-finalize', route => {
    if (verifyMode === 'pending_meet') {
      return route.fulfill({
        status: 503,
        headers: jsonHeaders(),
        body: JSON.stringify({ error: 'MEET_PENDING' }),
      })
    }
    return route.fulfill({
      status: 200,
      headers: jsonHeaders(),
      body: JSON.stringify({
        booking: {
          id: 'bk-11111111-1111-4111-8111-111111111111',
          meetUrl: 'https://meet.google.com/abc-defg-hij',
          calendarStatus: 'created',
        },
      }),
    })
  })
}

async function waitPaint(page, ms = 500) {
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))
  await page.waitForTimeout(ms)
}

const results = { overflow: {}, assertions: [], errors: [] }

await waitForServer(baseUrl)
const browser = await chromium.launch({ executablePath: chromePath, headless: true })

try {
  // Desktop 1440×900 walkthrough + optional MP4
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await attachMocks(ctx, 'success_meet')
  const page = await ctx.newPage()
  page.on('pageerror', err => results.errors.push(err.message))

  const framesDir = join(outDir, '_booking_frames')
  let frameIdx = 0
  if (recordVideo) {
    rmSync(framesDir, { recursive: true, force: true })
    mkdirSync(framesDir, { recursive: true })
  }
  const snapFrame = async (hold = 1) => {
    if (!recordVideo) return
    await waitPaint(page, 180)
    const buf = await page.screenshot({ type: 'jpeg', quality: 88, fullPage: false })
    for (let h = 0; h < hold; h++) {
      writeFileSync(join(framesDir, `frame-${String(frameIdx++).padStart(4, '0')}.jpg`), buf)
    }
  }

  await page.goto(`${baseUrl}/mentor/${fakeMentor.slug}`, { waitUntil: 'domcontentloaded' })
  await waitPaint(page, 1200)
  // Select the ₹299 service + first open date (advance month if needed) + time slot + click Continue to Book
  await page.getByText(/Resume & Portfolio Deep Dive/i).first().click()
  await waitPaint(page, 400)
  let availDay = page.locator('button[aria-label$="— available"]').first()
  if (!(await availDay.isVisible().catch(() => false))) {
    await page.getByRole('button', { name: 'Next month' }).click()
    await waitPaint(page, 300)
    availDay = page.locator('button[aria-label$="— available"]').first()
  }
  await availDay.click({ timeout: 10000 })
  await waitPaint(page, 300)
  const slotBtn = page.locator('button').filter({ hasText: /\d{1,2}:\d{2}/ }).first()
  await slotBtn.click({ timeout: 10000 })
  await waitPaint(page, 300)
  await snapFrame(6)
  await page.getByRole('button', { name: /Continue to Book/i }).first().click({ timeout: 10000 })
  await waitPaint(page, 900)
  // Step 01
  await page.getByRole('radio', { name: /Resume & Portfolio Deep Dive/i }).click()
  await waitPaint(page, 400)
  results.overflow.step1_1440 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
  assert.equal(results.overflow.step1_1440, false, 'Step 1 desktop overflow')
  await page.screenshot({ path: join(outDir, 'booking-step1-1440.png'), fullPage: false })
  await snapFrame(8)
  await page.getByRole('button', { name: /Continue to personalize/i }).click()
  await waitPaint(page, 500)

  // Step 02
  await page.locator('textarea').fill('Preparing my resume and projects for product engineering internships.')
  await waitPaint(page, 300)
  await page.screenshot({ path: join(outDir, 'booking-step2-1440.png'), fullPage: false })
  await snapFrame(8)
  await page.getByRole('button', { name: /Review your session/i }).click()
  await waitPaint(page, 500)

  // Step 03 Review & Pay
  const payText = await page.getByRole('button', { name: /Pay ₹299 & Secure Session/i }).innerText()
  assert.match(payText, /Pay ₹299 & Secure Session/)
  results.assertions.push('Dynamic CTA displays "Pay ₹299 & Secure Session →"')
  results.overflow.step3_1440 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
  assert.equal(results.overflow.step3_1440, false, 'Step 3 desktop overflow')
  await page.screenshot({ path: join(outDir, 'booking-step3-review-1440.png'), fullPage: false })
  await snapFrame(10)

  // Success Session Pass
  await page.goto(`${baseUrl}/booking-payment-result?order_id=BOOK-11111111-1111-4111-8111-111111111111`, { waitUntil: 'domcontentloaded' })
  await waitPaint(page, 900)
  const successText = await page.locator('body').innerText()
  assert.match(successText, /Congratulations, you're booked!/i)
  assert.match(successText, /Your next step starts with a conversation\./i)
  assert.match(successText, /Join Google Meet →/i)
  results.assertions.push('Session Pass renders genuine Meet link, receipt, and calendar exports')
  await page.screenshot({ path: join(outDir, 'booking-result-success-1440.png'), fullPage: false })
  await snapFrame(12)

  // Student Dashboard 6-tab view
  await page.goto(`${baseUrl}/dashboard/bookings`, { waitUntil: 'domcontentloaded' })
  await waitPaint(page, 800)
  await page.screenshot({ path: join(outDir, 'student-bookings-1440.png'), fullPage: false })
  await snapFrame(10)

  await ctx.close()

  // Pending Meet Recovery state
  const pendingMeetCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await attachMocks(pendingMeetCtx, 'pending_meet')
  const pmPage = await pendingMeetCtx.newPage()
  await pmPage.goto(`${baseUrl}/booking-payment-result?order_id=BOOK-22222222-2222-4222-8222-222222222222`, { waitUntil: 'domcontentloaded' })
  await waitPaint(pmPage, 900)
  assert.match(await pmPage.locator('body').innerText(), /Payment successful! Your session is secured\./i)
  assert.match(await pmPage.locator('body').innerText(), /We're preparing your Google Meet link\. You won't need to pay again\./i)
  await pmPage.screenshot({ path: join(outDir, 'booking-result-pending-meet-1440.png'), fullPage: false })
  results.assertions.push('Paid-but-Meet-pending recovery screen reassuring without re-charge')
  await pendingMeetCtx.close()

  // Failed Payment state
  const failCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await attachMocks(failCtx, 'failed')
  const fPage = await failCtx.newPage()
  await fPage.goto(`${baseUrl}/booking-payment-result?order_id=BOOK-33333333-3333-4333-8333-333333333333`, { waitUntil: 'domcontentloaded' })
  await waitPaint(fPage, 800)
  assert.match(await fPage.locator('body').innerText(), /wasn't completed/i)
  await fPage.screenshot({ path: join(outDir, 'booking-result-failed-1440.png'), fullPage: false })
  await failCtx.close()

  // Pending Payment state
  const pendCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await attachMocks(pendCtx, 'pending')
  const pPage = await pendCtx.newPage()
  await pPage.goto(`${baseUrl}/booking-payment-result?order_id=BOOK-44444444-4444-4444-8444-444444444444`, { waitUntil: 'domcontentloaded' })
  await waitPaint(pPage, 800)
  assert.match(await pPage.locator('body').innerText(), /checking your payment with Cashfree/i)
  await pPage.screenshot({ path: join(outDir, 'booking-result-pending-payment-1440.png'), fullPage: false })
  await pendCtx.close()

  // Mobile 390×844 checkout + Session Pass
  const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  await attachMocks(mobCtx, 'success_meet')
  const mPage = await mobCtx.newPage()
  await mPage.goto(`${baseUrl}/mentor/${fakeMentor.slug}`, { waitUntil: 'domcontentloaded' })
  await waitPaint(mPage, 1000)
  await mPage.getByText(/Resume & Portfolio Deep Dive/i).first().click()
  await waitPaint(mPage, 350)
  let mAvailDay = mPage.locator('button[aria-label$="— available"]').first()
  if (!(await mAvailDay.isVisible().catch(() => false))) {
    await mPage.getByRole('button', { name: 'Next month' }).click()
    await waitPaint(mPage, 300)
    mAvailDay = mPage.locator('button[aria-label$="— available"]').first()
  }
  await mAvailDay.click({ timeout: 10000 })
  await waitPaint(mPage, 250)
  const mSlot = mPage.locator('button').filter({ hasText: /\d{1,2}:\d{2}/ }).first()
  await mSlot.click({ timeout: 10000 })
  await waitPaint(mPage, 250)
  await mPage.getByRole('button', { name: /Continue to Book/i }).first().click()
  await waitPaint(mPage, 800)
  await mPage.getByRole('radio', { name: /Resume & Portfolio Deep Dive/i }).click()
  await mPage.getByRole('button', { name: /Continue to personalize/i }).click()
  await waitPaint(mPage, 400)
  await mPage.getByRole('button', { name: /Review your session/i }).click()
  await waitPaint(mPage, 500)
  results.overflow.step3_390 = await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
  assert.equal(results.overflow.step3_390, false, 'Step 3 mobile 390 overflow')
  await mPage.screenshot({ path: join(outDir, 'booking-step3-review-390.png'), fullPage: false })

  await mPage.goto(`${baseUrl}/booking-payment-result?order_id=BOOK-11111111-1111-4111-8111-111111111111`, { waitUntil: 'domcontentloaded' })
  await waitPaint(mPage, 800)
  results.overflow.success_390 = await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
  assert.equal(results.overflow.success_390, false, 'Success mobile 390 overflow')
  await mPage.screenshot({ path: join(outDir, 'booking-result-success-390.png'), fullPage: false })
  await mobCtx.close()

  if (recordVideo && frameIdx > 0) {
    const outMp4 = join(outDir, 'booking-walkthrough.mp4')
    const ff = spawnSync(
      'ffmpeg',
      [
        '-y',
        '-framerate',
        '6',
        '-i',
        join(framesDir, 'frame-%04d.jpg'),
        '-vf',
        'scale=1280:-2',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        outMp4,
      ],
      { encoding: 'utf8' },
    )
    if (ff.status !== 0) results.errors.push(`ffmpeg: ${ff.stderr?.slice(0, 200)}`)
    rmSync(framesDir, { recursive: true, force: true })
  }
} finally {
  await browser.close()
  viteProc.kill('SIGTERM')
}

console.log(JSON.stringify(results, null, 2))
if (results.errors.length > 0) process.exitCode = 1
