// Local HTTP fixture only. No real accounts, emails, payments or uploaded documents.
import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core')
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const base = 'http://127.0.0.1:5198'
try {
  for (const width of [1366, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    page.setDefaultTimeout(8000)
    const writes = []
    let fail = true
    await page.route('**/*', async route => {
      const request = route.request()
      if (new URL(request.url()).origin !== base) return route.abort()
      if (request.url().includes('/rest/v1/hm_mentors') && ['POST', 'PATCH'].includes(request.method())) {
        writes.push(request.postDataJSON())
      }
      if (request.url().includes('/rest/v1/hm_mentors') && request.method() === 'POST' && fail) {
        fail = false
        return route.fulfill({ status: 503, json: { message: 'Fixture unavailable' } })
      }
      return route.continue()
    })
    const click = name => page.getByRole('button', { name, exact: true }).click()
    await page.goto(base + '/admin')
    await page.waitForURL('**/login?next=*')
    await page.goto(base + '/signup?next=/become-a-mentor')
    await page.getByPlaceholder('Aarav Kulkarni').fill('Test Applicant')
    await page.getByPlaceholder('you@example.com').fill('fixture@example.invalid')
    await click('Continue')
    for (let d = 1; d <= 6; d++) await page.getByLabel('Verification code digit ' + d).fill(String(d))
    await page.waitForURL('**/become-a-mentor')

    const role = page.getByPlaceholder(/Principal Product Designer/)
    await role.fill('Example reviewer ' + width)
    const topic = page.getByRole('button', { name: /Technology/ }).first()
    if ((await topic.getAttribute('aria-pressed')) !== 'true') await topic.click()

    await click('Continue')
    await page.getByText(/Your draft is still here/).first().waitFor()
    assert.equal(await role.inputValue(), 'Example reviewer ' + width)
    await click('Continue')

    const intro = page.getByPlaceholder(/One clear sentence/)
    await intro.waitFor()
    await page.reload()
    await role.waitFor()
    assert.equal(await role.inputValue(), 'Example reviewer ' + width)
    await click('Continue')

    await page.getByRole('button', { name: /1:1 Mentorship Conversation/i }).click()
    await page.getByLabel(/^Fee \(INR/i).first().fill('157')
    await intro.fill('I help students prepare for their first interview.')
    await page.getByLabel('Proficiency in English').selectOption('professional')
    await page.getByRole('button', { name: /Weekday evenings/i }).click()
    await page.getByLabel('Monday start time').first().waitFor()

    await click('Review & continue')
    await page.getByText('Confirm your mentor profile.', { exact: true }).waitFor()
    await page.getByRole('checkbox', { name: /70%|Helpamart|agree/i }).check()
    await click('Submit for review')
    await page.getByText('Your mentor application is in.', { exact: true }).waitFor()

    const last = writes.at(-1)
    assert.equal(last.language_details[0].proficiency, 'professional')
    assert.equal(last.services[0].priceCents, 15700)
    assert.ok(last.review_requested_at && last.availability.length && last.services.length)
    assert.ok(writes.every(w => !('is_verified' in w || 'status' in w)))
    assert.ok((await page.locator('body').boundingBox()).width <= width)
    console.log(width, 'protected redirect, fixture signup and OTP, reload, express stages, language and submission passed')
    await page.close()

    const login = await browser.newPage({ viewport: { width, height: 900 } })
    login.setDefaultTimeout(10000)
    await login.route('**/*', route => (new URL(route.request().url()).origin === base ? route.continue() : route.abort()))
    await login.goto(base + '/recover')
    await login.getByRole('textbox').fill('fixture@example.invalid')
    await login.getByRole('button', { name: 'Send recovery link' }).click()
    await login.getByText(/check your inbox/).waitFor()
    await login.goto(base + '/login?next=/become-a-mentor')
    await login.getByPlaceholder('name@example.com').fill('fixture@example.invalid')
    await login.getByRole('button', { name: 'Send verification code' }).click()
    for (let d = 1; d <= 6; d++) await login.getByLabel('Verification code digit ' + d).fill(String(d))
    await login.getByText(/Your application is currently in review/i).waitFor()
    await login.close()
    console.log(width, 'fixture recovery request and fresh login submission status passed')
  }
} finally {
  await browser.close()
}
