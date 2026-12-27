import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'

import { publicPages } from '../src/lib/publicPages.ts'

test('1. Required consolidated routes and components exist in App.tsx and Home.tsx', () => {
  const app = readFileSync('src/App.tsx', 'utf8')
  const home = readFileSync('src/pages/Home.tsx', 'utf8')

  for (const route of [
    '/find-mentor',
    '/become-a-mentor',
    '/udaan-30',
    '/careers',
    '/courses',
    '/courses/ai-development',
    '/courses/ai-development/register',
    '/direction-finder',
    '/human-library',
    '/my-growth',
    '/admin/courses',
    '/admin/careers',
    '/admin/meet',
    '/contact',
    '/about',
  ]) {
    assert.ok(app.includes(`"${route}"`), `Missing route ${route} in src/App.tsx`)
  }

  // Homepage must render MentorEffectSection (not superseded GuidanceJourney, PowerOfGuidanceSection, or HumanPossibilityEngine)
  assert.match(home, /<MentorEffectSection\s*\/>/)
  assert.match(home, /<KnowledgeInMotion\s*\/>/)
  assert.match(home, /Explore all mentors/)
  assert.match(home, /hm_mentor_services/)
  assert.doesNotMatch(home, /<GuidanceJourney/)
  assert.doesNotMatch(home, /<PowerOfGuidanceSection/)
  assert.doesNotMatch(home, /<HumanPossibilityEngine/)
  assert.doesNotMatch(home, /₹99/)
})

test('2. Pricing, Udaan 30 ₹399, Admin archive/delete, Booking retry, and Careers stay intact', () => {
  const pricing = readFileSync('src/pages/Pricing.tsx', 'utf8')
  const udaan = readFileSync('src/pages/Udaan30.tsx', 'utf8')
  const udaanApi = readFileSync('api/udaan.ts', 'utf8')
  const adminUi = readFileSync('src/pages/admin/MentorReview.tsx', 'utf8')
  const booking = readFileSync('src/pages/BookingFlow.tsx', 'utf8')
  const footer = readFileSync('src/components/Footer.tsx', 'utf8')

  assert.doesNotMatch(pricing, /₹99\+/)
  assert.match(udaan, /UdaanJourneyExperience/)
  assert.match(udaanApi, /UDAAN_PRICE_CENTS = 39900/)
  assert.match(adminUi, /Delete mentor profile/)
  assert.match(adminUi, /Retry Meeting Provisioning/)
  assert.match(adminUi, /Learning Studio/)
  assert.match(booking, /Your Next Chapter/)
  assert.match(footer, /instagram\.com\/helpamart/)
  assert.match(footer, /linkedin\.com\/company\/145319912/)
  assert.match(footer, /x\.com\/HelpaMart_India/)
})

test('3. Resend primary email, webhook rewrite, Courses API rewrite, and 12-function cap preserved', () => {
  const emailSvc = readFileSync('api/_emailService.ts', 'utf8')
  const health = readFileSync('api/health.ts', 'utf8')
  const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'))

  assert.match(emailSvc, /from 'resend'/)
  assert.match(emailSvc, /RESEND_CIRCUIT_SCOPE/)
  assert.match(health, /emailProvider/)
  assert.match(health, /route==='courses'/)
  assert.match(health, /route==='resend-webhook'/)

  const rewriteSources = new Set(vercel.rewrites.map(r => r.source))
  assert.ok(rewriteSources.has('/api/courses'))
  assert.ok(rewriteSources.has('/api/resend-webhook'))
  assert.ok(rewriteSources.has('/api/contact'))
  assert.ok(rewriteSources.has('/api/careers'))
  assert.ok(publicPages.has('/courses'), '/courses must be present in publicPages / sitemap')

  const topLevelFunctions = readdirSync('api').filter(f => f.endsWith('.ts') && !f.startsWith('_'))
  assert.ok(topLevelFunctions.length <= 12, `Expected <= 12 Vercel functions, got ${topLevelFunctions.length}`)
})

test('4. AGENTS.md exists with production branch safety rules', () => {
  const agents = readFileSync('AGENTS.md', 'utf8')
  assert.match(agents, /main/)
  assert.match(agents, /never force-push/i)
  assert.match(agents, /Resend/i)
})

test('5. Unified release safeguards: chunk recovery, release identity, cache headers, Udaan mode, and admin readiness', () => {
  const app = readFileSync('src/App.tsx', 'utf8')
  const main = readFileSync('src/main.tsx', 'utf8')
  const boundary = readFileSync('src/components/ErrorBoundary.tsx', 'utf8')
  const viteCfg = readFileSync('vite.config.ts', 'utf8')
  const buildPages = readFileSync('scripts/build-pages.mjs', 'utf8')
  const health = readFileSync('api/health.ts', 'utf8')
  const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'))
  const udaanApi = readFileSync('api/udaan.ts', 'utf8')
  const udaanPage = readFileSync('src/pages/Udaan30.tsx', 'utf8')
  const dashboardApi = readFileSync('api/_dashboard.ts', 'utf8')

  assert.match(app, /lazyWithRetry/)
  assert.doesNotMatch(app, /\blazy\(\(\) => import/)
  assert.match(main, /vite:preloadError/)
  assert.match(boundary, /isChunkLoadError/)
  assert.match(viteCfg, /HELPAMART_RELEASE_SHA/)
  assert.match(buildPages, /name="hm-release"/)
  assert.match(health, /releaseSha/)

  const assetHeader = vercel.headers.find(h => h.source === '/assets/(.*)')
  assert.ok(assetHeader, 'Missing immutable /assets/ cache header rule')
  assert.ok(
    assetHeader.headers.some(h => h.key === 'Cache-Control' && h.value === 'public, max-age=31536000, immutable'),
  )
  const htmlHeader = vercel.headers.find(h => h.source === '/:path(.*\\.html)')
  assert.ok(htmlHeader, 'Missing HTML must-revalidate cache header rule')
  assert.ok(
    htmlHeader.headers.some(h => h.key === 'Cache-Control' && h.value === 'public, max-age=0, must-revalidate'),
  )

  assert.match(udaanApi, /paymentsEnabled\(\)/)
  assert.doesNotMatch(udaanApi, /sandboxPaymentsAllowed/)
  assert.match(udaanApi, /order_expiry_time/)
  assert.match(udaanPage, /HELPAMART_PAYMENTS_MODE/)
  assert.match(dashboardApi, /webhookSecretSet/)
  assert.match(dashboardApi, /googleMeetScopeHint/)
  assert.match(dashboardApi, /cashfreeCredentialsConfigured/)
  assert.match(dashboardApi, /reminderSchedulerActive/)
  assert.match(dashboardApi, /booking\.recheck_payment/)
  assert.match(dashboardApi, /email\.retry_failed/)
  const cashfreeApi = readFileSync('api/cashfree.ts', 'utf8')
  assert.match(cashfreeApi, /google_meet_warning/)
  const ops = readFileSync('api/_operations.ts', 'utf8')
  assert.match(ops, /sweepUpcomingBookingReminders/)
  const webhook = readFileSync('api/cashfree-webhook.ts', 'utf8')
  assert.match(webhook, /PAYMENT_USER_DROPPED_WEBHOOK/)
  assert.match(webhook, /REFUND_STATUS_WEBHOOK/)
})
