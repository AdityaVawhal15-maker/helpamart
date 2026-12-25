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
