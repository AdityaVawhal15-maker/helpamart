import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'

const pwPath = existsSync('/tmp/pw-runner/node_modules/playwright/index.mjs')
  ? '/tmp/pw-runner/node_modules/playwright/index.mjs'
  : 'playwright'
const { chromium } = await import(pwPath)

const origin = 'http://127.0.0.1:5198'
const fixture = spawn('node', ['tests/browser-fixture.mjs'], {
  stdio: ['ignore', 'pipe', 'pipe'],
})

await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('Fixture server timeout')), 15000)
  fixture.stdout.on('data', chunk => {
    if (String(chunk).includes('5198')) {
      clearTimeout(timer)
      resolve()
    }
  })
  fixture.stderr.on('data', chunk => process.stderr.write(chunk))
})

const chromeExec = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const browser = await chromium.launch({
  ...(existsSync(chromeExec) ? { executablePath: chromeExec } : {}),
  headless: true,
})

try {
  for (const width of [1280, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 840 } })
    const page = await context.newPage()
    const writes = []
    let failFirstWrite = true

    await page.route('**/rest/v1/hm_mentors*', async route => {
      const req = route.request()
      if (['POST', 'PATCH'].includes(req.method())) {
        if (failFirstWrite) {
          failFirstWrite = false
          return route.fulfill({ status: 503, json: { message: 'Fixture unavailable' } })
        }
        writes.push(JSON.parse(req.postData() || '{}'))
      }
      return route.continue()
    })

    const click = name => page.getByRole('button', { name, exact: true }).click()

    await page.goto(`${origin}/signup?next=/become-a-mentor`, { waitUntil: 'networkidle' })
    await page.getByPlaceholder('Aarav Kulkarni').fill('Test Applicant')
    await page.getByPlaceholder('you@example.com').fill('fixture@example.invalid')
    await click('Continue')
    for (let d = 1; d <= 6; d++) {
      await page.getByLabel(`Verification code digit ${d}`).fill(String(d))
    }

    const apply = page.locator('#apply')
    const role = apply.getByPlaceholder(/Senior Backend Engineer/i)
    await role.waitFor()
    await role.fill(`Example reviewer ${width}`)

    // First write intentionally returns 503 — must keep inputs & draft on Step 01
    await apply.getByRole('button', { name: 'Save & Continue' }).click()
    assert.equal(await role.inputValue(), `Example reviewer ${width}`)

    // Retry succeeds cleanly and advances to Step 02
    await apply.getByRole('button', { name: 'Save & Continue' }).click()
    const intro = apply.getByLabel('One clear sentence explaining how you help')
    await intro.waitFor()

    // Reload preserves persisted draft and returns Step 01 value
    await page.reload({ waitUntil: 'networkidle' })
    await apply.getByText(/Your draft is still here/).first().waitFor()
    assert.equal(await apply.getByPlaceholder(/Senior Backend Engineer/i).inputValue(), `Example reviewer ${width}`)
    await apply.getByRole('button', { name: 'Save & Continue' }).click()

    // Step 02: Category + Proficiency + Intro
    await apply.getByRole('button', { name: 'Technology', exact: true }).click()
    await apply.getByRole('button', { name: /Customize proficiency/i }).click()
    await apply.getByLabel('Proficiency in English').selectOption('professional')
    await apply.getByLabel('One clear sentence explaining how you help').fill(
      'I help students prepare for their first engineering interview.',
    )
    await apply.getByRole('button', { name: 'Save & Continue' }).click()

    // Step 03: Quick Hours + Price (INR)
    await apply.getByRole('button', { name: /Customize day hours/i }).click()
    await apply.getByLabel('Monday start time').first().waitFor()
    await apply.getByLabel('Price (INR)').first().fill('157')
    await apply.getByRole('button', { name: 'Save & Continue' }).click()

    // Step 04: Accept Revenue Agreement + Guidelines & Submit
    await apply.getByText('Your mentor profile is taking shape.').waitFor()
    const checkboxes = apply.locator('input[type="checkbox"]')
    const cbCount = await checkboxes.count()
    for (let i = 0; i < cbCount; i++) {
      if (!(await checkboxes.nth(i).isChecked())) await checkboxes.nth(i).check()
    }
    await apply.getByRole('button', { name: 'Submit for review' }).click()
    await apply.getByText('Profile Submitted', { exact: true }).waitFor()

    const last = writes.at(-1)
    assert.equal(last.language_details[0].proficiency, 'professional')
    assert.equal(last.services[0].priceCents, 15700)
    assert.ok(last.review_requested_at && last.availability.length && last.services.length)
    assert.ok(writes.every(w => !('is_verified' in w || 'status' in w)))
    assert.ok((await page.locator('body').boundingBox()).width <= width + 1)
    await context.close()
  }

  // Verify recovery link flow + post-submission lock
  const login = await browser.newPage()
  await login.goto(`${origin}/recover`, { waitUntil: 'networkidle' })
  await login.getByRole('textbox').fill('fixture@example.invalid')
  await login.getByRole('button', { name: 'Send recovery link' }).click()
  await login.getByText(/check your inbox/).waitFor()

  await login.goto(`${origin}/login?next=/become-a-mentor`, { waitUntil: 'networkidle' })
  await login.getByPlaceholder('name@example.com').fill('fixture@example.invalid')
  await login.getByRole('button', { name: 'Send verification code' }).click()
  for (let d = 1; d <= 6; d++) await login.getByLabel(`Verification code digit ${d}`).fill(String(d))
  await login.getByText(/Your application is submitted/).waitFor()
  console.log('ALL_ONBOARDING_E2E_CHECKS_PASSED')
} finally {
  await browser.close()
  fixture.kill('SIGTERM')
}
