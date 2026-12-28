import assert from 'node:assert/strict'
import { execSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'

const pwPath = existsSync('/tmp/pw-runner/node_modules/playwright/index.mjs')
  ? '/tmp/pw-runner/node_modules/playwright/index.mjs'
  : 'playwright'
const { chromium } = await import(pwPath)

const BASE = 'http://127.0.0.1:5198'
const OUT_DIR =
  '/Users/theaditronik/.gemini/antigravity/brain/c495ee5d-1509-49a9-b696-fbfa3f5f6cba/mentor-studio-v6/pass2'
mkdirSync(OUT_DIR, { recursive: true })

const serverProc = spawn('node', ['tests/v6-local-server.mjs'], {
  stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, V6_PORT: '5198' },
})

await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('QA server timed out')), 20000)
  serverProc.stdout.on('data', chunk => {
    if (String(chunk).includes('V6_QA_SERVER_READY')) {
      clearTimeout(timer)
      resolve()
    }
  })
  serverProc.stderr.on('data', chunk => process.stderr.write(chunk))
})

const chromeExec = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const browser = await chromium.launch({
  ...(existsSync(chromeExec) ? { executablePath: chromeExec } : {}),
  headless: true,
})
const errors = []

async function signInViaOtp(page, persona, resetDraft = false) {
  await fetch(`${BASE}/__set_persona?p=${persona}${resetDraft ? '&resetDraft=1' : ''}`)
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' })
  // Sign in cleanly via Email OTP stub
  await page.evaluate(async () => {
    const res = await fetch('/auth/v1/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'email', email: 'qa@example.invalid', token: '123456' }),
    })
    const sess = await res.json()
    localStorage.setItem(
      'sb-127-auth-token',
      JSON.stringify({
        access_token: sess.access_token,
        refresh_token: sess.refresh_token,
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        token_type: 'bearer',
        user: sess.user,
      }),
    )
  })
}

async function assertNoOverflow(page, label) {
  const over = await page.evaluate(() => {
    const hdr = document.querySelector('header')
    const hdrRight = hdr ? hdr.getBoundingClientRect().right : 0
    return {
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
      hdrRight,
    }
  })
  assert.ok(over.scrollW <= over.innerW + 1, `${label}: horizontal overflow ${over.scrollW} > ${over.innerW}`)
  assert.ok(over.hdrRight <= over.innerW + 2, `${label}: header right edge ${over.hdrRight} > ${over.innerW}`)
}

try {
  // Context 1: Desktop (1440x900) + Screencast MP4 Walkthrough
  const framesDir = `${OUT_DIR}/_frames`
  rmSync(framesDir, { recursive: true, force: true })
  mkdirSync(framesDir, { recursive: true })
  const ctxDesktop = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  })
  const page = await ctxDesktop.newPage()
  const cdp = await ctxDesktop.newCDPSession(page)
  let frameIdx = 0
  cdp.on('Page.screencastFrame', async ev => {
    const file = `${framesDir}/frame_${String(frameIdx++).padStart(5, '0')}.jpg`
    writeFileSync(file, Buffer.from(ev.data, 'base64'))
    await cdp.send('Page.screencastFrameAck', { sessionId: ev.sessionId }).catch(() => null)
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 82, maxWidth: 1280, maxHeight: 720, everyNthFrame: 1 })
  page.on('pageerror', err => errors.push(`desktop pageerror: ${err.message}`))

  // 1. Public Become a Mentor Hero + Interactive Category Pills + 9-Format Showcase
  await fetch(`${BASE}/__set_persona?p=visitor`)
  await page.goto(`${BASE}/become-a-mentor`, { waitUntil: 'networkidle' })
  await page.getByRole('tab', { name: 'Entrepreneurship' }).click()
  await page.waitForTimeout(200)
  await assertNoOverflow(page, 'become-a-mentor desktop hero')
  await page.screenshot({ path: `${OUT_DIR}/01-become-a-mentor-hero-1440.png` })

  await page.getByRole('heading', { name: 'How would you like to help?' }).scrollIntoViewIfNeeded()
  await page.getByRole('tab', { name: /Mock Interview/i }).click()
  await page.waitForTimeout(200)
  await page.screenshot({ path: `${OUT_DIR}/02-how-to-help-showcase-1440.png` })

  // Test Assisted Onboarding Dialog
  await page.getByRole('button', { name: /Help me set up my profile/i }).click()
  await page.waitForSelector('dialog[open]')
  await page.fill('dialog[open] input[type="text"]', 'Dr. Kavita Iyer')
  await page.fill('dialog[open] input[type="email"]', 'kavita@example.invalid')
  await page.screenshot({ path: `${OUT_DIR}/04-assisted-onboarding-dialog-1440.png` })
  await page.keyboard.press('Escape')

  // 2. Invite Claim Preview (?invite=demo_token_1234567890)
  await signInViaOtp(page, 'mentor_approved')
  await page.goto(`${BASE}/become-a-mentor?invite=demo_invite_token_12345678`, { waitUntil: 'networkidle' })
  await page.getByText('Your HELPamart profile is ready to review.').waitFor()
  await page.screenshot({ path: `${OUT_DIR}/05-invite-claim-review-1440.png` })

  // 3. Timed 4-Step Express Onboarding Measurement (applicant)
  await signInViaOtp(page, 'applicant', true)
  const onboardingStart = Date.now()
  await page.goto(`${BASE}/become-a-mentor#apply`, { waitUntil: 'networkidle' })
  const apply = page.locator('#apply')
  await apply.getByPlaceholder('e.g. Aditya Vawhal').fill('Rohan Deshmukh')
  await apply.getByPlaceholder(/Senior Backend Engineer/i).fill('Principal Systems Architect · Cloud & APIs')
  await page.screenshot({ path: `${OUT_DIR}/03a-express-step1-1440.png` })
  await apply.getByRole('button', { name: 'Save & Continue' }).click()

  await apply.getByRole('button', { name: 'Technology', exact: true }).click()
  await apply.getByRole('button', { name: 'Practical & direct' }).click()
  await page.screenshot({ path: `${OUT_DIR}/03b-express-step2-1440.png` })
  await apply.getByRole('button', { name: 'Save & Continue' }).click()

  await apply.getByRole('button', { name: /Weekend mornings/i }).click()
  await apply.getByRole('button', { name: '₹299', exact: true }).click()
  await page.screenshot({ path: `${OUT_DIR}/03c-express-step3-1440.png` })
  await apply.getByRole('button', { name: 'Save & Continue' }).click()

  // Step 4 Review & Submit
  await apply.getByText('Your mentor profile is taking shape.').waitFor()
  const checkboxes = apply.locator('input[type="checkbox"]')
  const cbCount = await checkboxes.count()
  for (let i = 0; i < cbCount; i++) {
    if (!(await checkboxes.nth(i).isChecked())) await checkboxes.nth(i).check()
  }
  await page.screenshot({ path: `${OUT_DIR}/03d-express-step4-review-1440.png` })
  await apply.getByRole('button', { name: 'Submit for review' }).click()
  await apply.getByText('Your application is with our team.').waitFor()
  const onboardingMs = Date.now() - onboardingStart
  console.log(`TIMED_EXPRESS_ONBOARDING_MS=${onboardingMs}`)

  // 4. Mentor Studio State A (Submitted Applicant waiting verification)
  await page.goto(`${BASE}/mentor-dashboard`, { waitUntil: 'networkidle' })
  await assertNoOverflow(page, 'mentor-dashboard applicant')
  await page.screenshot({ path: `${OUT_DIR}/06-mentor-studio-overview-applicant-1440.png` })

  // 5. Mentor Studio State C (Approved Active Mentor)
  await signInViaOtp(page, 'mentor_approved')
  await page.goto(`${BASE}/mentor-dashboard`, { waitUntil: 'networkidle' })
  await assertNoOverflow(page, 'mentor-dashboard active')
  await page.screenshot({ path: `${OUT_DIR}/07-mentor-studio-overview-active-1440.png` })

  // Profile Studio Desktop + Mobile Preview Toggle
  await page.goto(`${BASE}/mentor-dashboard/profile`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: `${OUT_DIR}/08-mentor-studio-profile-desktop-preview-1440.png` })
  await page.getByRole('button', { name: 'Mobile' }).click()
  await page.screenshot({ path: `${OUT_DIR}/09-mentor-studio-profile-mobile-preview-1440.png` })

  // Services, Availability, Analytics, Earnings, Share & Content Studio
  await page.goto(`${BASE}/mentor-dashboard/services`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: `${OUT_DIR}/10-mentor-studio-services-1440.png` })
  await page.goto(`${BASE}/mentor-dashboard/availability`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: `${OUT_DIR}/11-mentor-studio-availability-1440.png` })
  await page.goto(`${BASE}/mentor-dashboard/analytics`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: `${OUT_DIR}/12-mentor-studio-analytics-1440.png` })
  await page.goto(`${BASE}/mentor-dashboard/earnings`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: `${OUT_DIR}/12b-mentor-studio-earnings-1440.png` })
  await page.goto(`${BASE}/mentor-dashboard/share`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: `${OUT_DIR}/13a-mentor-studio-share-1440.png` })
  await page.goto(`${BASE}/mentor-dashboard/content`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: `${OUT_DIR}/13b-mentor-studio-content-1440.png` })

  // Public Profile with Theme + Announcement + Bookmark + Verified Reviews
  await page.goto(`${BASE}/mentor/meera-krishnan-studio`, { waitUntil: 'networkidle' })
  await page.getByText('August Portfolio Critique Slots Open').waitFor()
  await page.screenshot({ path: `${OUT_DIR}/14-public-mentor-profile-themed-1440.png` })

  // 6. Student Dashboard: First-time Goal Selector vs Returning State
  await signInViaOtp(page, 'student_new')
  await page.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' })
  await page.getByText('What would you like to work on?').waitFor()
  await page.screenshot({ path: `${OUT_DIR}/15-student-dashboard-first-time-1440.png` })

  // Guided Tour check
  await page.getByRole('button', { name: 'Dashboard guide' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await page.screenshot({ path: `${OUT_DIR}/15b-student-guided-tour-1440.png` })
  await page.keyboard.press('Escape')

  await signInViaOtp(page, 'student_returning')
  await page.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: `${OUT_DIR}/16-student-dashboard-returning-1440.png` })
  await page.goto(`${BASE}/dashboard/saved`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: `${OUT_DIR}/16b-student-saved-mentors-1440.png` })
  await page.goto(`${BASE}/dashboard/goals`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: `${OUT_DIR}/16c-student-goals-1440.png` })
  await page.goto(`${BASE}/dashboard/reviews`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: `${OUT_DIR}/17-student-reviews-1440.png` })
  await page.goto(`${BASE}/explore/design`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: `${OUT_DIR}/18-explore-goal-discovery-1440.png` })

  await cdp.send('Page.stopScreencast').catch(() => null)
  await ctxDesktop.close()

  if (frameIdx > 2) {
    execSync(
      `ffmpeg -y -framerate 6 -i "${framesDir}/frame_%05d.jpg" -vf "pad=ceil(iw/2)*2:ceil(ih/2)*2" -c:v libx264 -pix_fmt yuv420p -movflags +faststart "${OUT_DIR}/helpamart-mentor-studio-v6-walkthrough.mp4"`,
      { stdio: 'ignore' },
    )
  }
  rmSync(framesDir, { recursive: true, force: true })

  // Context 2: Mobile 390x844 + Drawer + Viewport Width Sweep (320 -> 1920)
  const ctxMobile = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const mPage = await ctxMobile.newPage()
  mPage.on('pageerror', err => errors.push(`mobile pageerror: ${err.message}`))

  await fetch(`${BASE}/__set_persona?p=visitor`)
  await mPage.goto(`${BASE}/become-a-mentor`, { waitUntil: 'networkidle' })
  await assertNoOverflow(mPage, 'become-a-mentor mobile 390')
  await mPage.screenshot({ path: `${OUT_DIR}/19-become-a-mentor-mobile-390.png` })

  await signInViaOtp(mPage, 'mentor_approved')
  await mPage.goto(`${BASE}/mentor-dashboard`, { waitUntil: 'networkidle' })
  await assertNoOverflow(mPage, 'mentor-dashboard mobile 390')
  await mPage.screenshot({ path: `${OUT_DIR}/20-mentor-studio-mobile-390.png` })

  await mPage.getByRole('button', { name: 'Open Mentor Studio navigation' }).click()
  await mPage.screenshot({ path: `${OUT_DIR}/20b-mentor-studio-mobile-drawer-390.png` })
  await mPage.getByRole('button', { name: 'Close Studio menu' }).click()

  await signInViaOtp(mPage, 'student_new')
  await mPage.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' })
  await assertNoOverflow(mPage, 'student-dashboard mobile 390')
  await mPage.screenshot({ path: `${OUT_DIR}/21-student-dashboard-mobile-390.png` })

  // 11-viewport horizontal overflow sweep on Become a Mentor & Mentor Studio
  const widths = [320, 360, 375, 390, 412, 768, 1024, 1280, 1440, 1680, 1920]
  await signInViaOtp(mPage, 'mentor_approved')
  for (const w of widths) {
    await mPage.setViewportSize({ width: w, height: 840 })
    await mPage.goto(`${BASE}/become-a-mentor`, { waitUntil: 'domcontentloaded' })
    await assertNoOverflow(mPage, `become-a-mentor@${w}`)
    await mPage.goto(`${BASE}/mentor-dashboard`, { waitUntil: 'domcontentloaded' })
    await assertNoOverflow(mPage, `mentor-dashboard@${w}`)
  }
  await mPage.setViewportSize({ width: 320, height: 640 })
  await mPage.goto(`${BASE}/become-a-mentor`, { waitUntil: 'networkidle' })
  await mPage.screenshot({ path: `${OUT_DIR}/22-minimum-width-320-overflow-check.png` })
  await ctxMobile.close()

  assert.deepEqual(errors, [], `Uncaught browser errors: ${errors.join('; ')}`)
  console.log('ALL_V6_VISUAL_QA_CHECKS_PASSED')
} finally {
  await browser.close()
  serverProc.kill('SIGTERM')
}
