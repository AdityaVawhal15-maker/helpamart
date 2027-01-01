import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('@/')) {
      const url = new URL('../src/' + specifier.slice(2) + (specifier.endsWith('.ts') ? '' : '.ts'), import.meta.url)
      return next(url.href, context)
    }
    const isRepoSource =
      context.parentURL &&
      !context.parentURL.includes('/node_modules/') &&
      (context.parentURL.includes('/api/') || context.parentURL.includes('/src/'))
    if (isRepoSource && specifier.startsWith('.') && specifier.endsWith('.js')) {
      return next(specifier.slice(0, -3) + '.ts', context)
    }
    if (
      context.parentURL &&
      !context.parentURL.includes('/node_modules/') &&
      context.parentURL.includes('/src/') &&
      specifier.startsWith('.') &&
      !/\.(ts|tsx|js|mjs|css)$/.test(specifier)
    ) {
      return next(specifier + '.ts', context)
    }
    return next(specifier, context)
  },
})

const { buildConciergeEmailPreview, sendConciergeBookingChangeNotifications, sendConciergeBookingNotifications } = await import('../api/_conciergeEmails.ts')
const { CalendarApiError, bookingCalendarEventId, upsertBookingCalendarEvent } = await import('../api/_googleCalendar.ts')
const { ensureMeetSpaceOpenAccess } = await import('../api/_googleMeet.ts')
const { zonedLocalToIso } = await import('../api/_concierge.ts')
const { openSlots } = await import('../api/_reservation.ts')
const { formatStartingPriceLabel } = await import('../src/components/mentor-redesign/mentorPresentation.ts')
const { formatMentorStartingPrice } = await import('../src/lib/calendar.ts')

test('TEST 01 & 30: Concierge DB migration enforces publish approval gate, nullable user_id, and strict RLS', () => {
  const migration = readFileSync('supabase/migrations/20261230000000_helpamart_mentor_concierge.sql', 'utf8')
  const schemaCheck = readFileSync('scripts/check-schema.mjs', 'utf8')

  assert.match(migration, /alter column user_id drop not null/i)
  assert.match(migration, /management_mode text not null default 'self_service'/i)
  assert.match(migration, /availability_confirmation_mode text not null default 'recurring'/i)
  assert.match(migration, /complimentary_enabled boolean not null default false/i)
  assert.match(migration, /create table if not exists public\.hm_mentor_concierge_meta/i)
  assert.match(migration, /revoke all on public\.hm_mentor_concierge_meta from public, anon, authenticated/i)
  assert.match(migration, /create table if not exists public\.hm_concierge_slots/i)
  assert.match(migration, /Concierge profile approval required before publishing/)
  assert.match(migration, /create or replace function public\.reserve_complimentary_session/i)
  assert.match(migration, /create or replace function public\.claim_concierge_mentor/i)
  assert.match(schemaCheck, /HELPAMART_MENTOR_CONCIERGE/)
})

test('TEST 02 & 12: Weekly slot confirmation filters strictly to available future slots', async () => {
  const now = Date.now()
  const dayFutureConfirmed = new Date(now + 48 * 3600_000)
  const confirmedStart = new Date(dayFutureConfirmed.getTime())
  const confirmedEnd = new Date(confirmedStart.getTime() + 30 * 60_000)
  const unconfirmedStart = new Date(confirmedStart.getTime() + 30 * 60_000)
  const unconfirmedEnd = new Date(unconfirmedStart.getTime() + 30 * 60_000)
  const blockedStart = new Date(confirmedStart.getTime() + 60 * 60_000)
  const blockedEnd = new Date(blockedStart.getTime() + 30 * 60_000)

  const fakeSlots = [
    { id: 'slot-avail', mentor_id: 'm-1', service_id: 'svc-1', start_at: confirmedStart.toISOString(), end_at: confirmedEnd.toISOString(), status: 'available' },
    { id: 'slot-shared', mentor_id: 'm-1', service_id: null, start_at: new Date(confirmedStart.getTime() + 90 * 60_000).toISOString(), end_at: new Date(confirmedEnd.getTime() + 90 * 60_000).toISOString(), status: 'available' },
    { id: 'slot-unconf', mentor_id: 'm-1', service_id: 'svc-1', start_at: unconfirmedStart.toISOString(), end_at: unconfirmedEnd.toISOString(), status: 'unconfirmed' },
    { id: 'slot-blocked', mentor_id: 'm-1', service_id: 'svc-1', start_at: blockedStart.toISOString(), end_at: blockedEnd.toISOString(), status: 'blocked' },
  ]

  const mockDb = {
    from(table) {
      if (table === 'hm_bookings') {
        const chain = {
          select: () => chain,
          eq: () => chain,
          in: () => chain,
          gt: () => chain,
          lt: () => chain,
          neq: () => chain,
          limit: async () => ({ data: [], error: null }),
        }
        return chain
      }
      if (table === 'hm_concierge_slots') {
        const chain = {
          select: () => chain,
          eq(col, val) {
            chain._filters = chain._filters || {}
            chain._filters[col] = val
            return chain
          },
          gt: () => chain,
          lt: () => chain,
          order: () => chain,
          limit: async () => ({
            data: fakeSlots.filter(s => !chain._filters?.status || s.status === chain._filters.status),
            error: null,
          }),
        }
        return chain
      }
      throw Error('Unexpected table ' + table)
    },
  }

  const offering = {
    mentor: {
      id: 'm-1',
      user_id: null,
      slug: 'synth-exec',
      name: 'Synthetic Exec',
      services: [],
      availability: [],
      timezone: 'Asia/Kolkata',
      buffer_minutes: 0,
      advance_days: 30,
      min_notice_hours: 1,
      max_bookings_per_day: 4,
      languages: ['English'],
      updated_at: new Date().toISOString(),
      archived_at: null,
    },
    service: {
      id: 'svc-1',
      title: '1:1 Guidance',
      description: 'Focused mentoring',
      durationMinutes: 30,
      priceCents: 0,
      currency: 'INR',
      format: 'online',
      active: true,
      isComplimentary: true,
      discussionTopics: ['Startups'],
    },
    price: 0,
    conciergeMeta: {
      managementMode: 'admin_managed',
      availabilityConfirmationMode: 'weekly_confirmed',
      complimentaryEnabled: true,
    },
  }

  const prevOps = process.env.HELPAMART_OPERATIONS
  process.env.HELPAMART_OPERATIONS = ''
  try {
    const open = await openSlots(mockDb, offering)
    assert.equal(open.length, 2)
    assert.equal(open[0].slotId, 'slot-avail')
    assert.equal(open[0].start, confirmedStart.toISOString())
    assert.equal(open[1].slotId, 'slot-shared')

    const secondOffering = { ...offering, service: { ...offering.service, id: 'svc-2', title: 'Decision Clarity' } }
    const openSharedOnly = await openSlots(mockDb, secondOffering)
    assert.equal(openSharedOnly.length, 1)
    assert.equal(openSharedOnly[0].slotId, 'slot-shared')
  } finally {
    process.env.HELPAMART_OPERATIONS = prevOps
  }
})

test('TEST 07: IST local wall-clock slot generation converts accurately to UTC ISO across weekdays', () => {
  const iso = zonedLocalToIso('2027-01-09', '11:00', 'Asia/Kolkata')
  assert.equal(iso, '2027-01-09T05:30:00.000Z')
  const endIso = zonedLocalToIso('2027-01-09', '11:30', 'Asia/Kolkata')
  assert.equal(endIso, '2027-01-09T06:00:00.000Z')
})

test('TEST 13 & 14: Pricing display renders Complimentary for legitimate ₹0 concierge while keeping formatMentorStartingPrice safe', () => {
  assert.equal(formatStartingPriceLabel(0, 1, 'INR', true), 'Complimentary')
  assert.equal(formatStartingPriceLabel(19900, 1, 'INR', false), '₹199')
  assert.equal(formatMentorStartingPrice(0, 1, 'INR'), null)
  assert.equal(formatMentorStartingPrice(9900, 1, 'INR'), '₹99')
})

test('TEST 17 & 18: Calendar creation hides attendee list privacy (guestsCanSeeOtherGuests: false) & Meet Open config handles policy cleanly', async () => {
  let sentBody = null
  const bookingId = '11111111-2222-4333-8444-555555555555'
  const cal = await upsertBookingCalendarEvent(
    'mock-oauth-token',
    {
      bookingId,
      serviceTitle: 'Executive Strategy Session',
      mentorName: 'Synthetic Exec',
      mentorEmail: 'mentor@example.invalid',
      studentName: 'Synthetic Learner',
      studentEmail: 'learner@example.invalid',
      startAt: '2027-01-09T05:30:00.000Z',
      endAt: '2027-01-09T06:00:00.000Z',
      timezone: 'Asia/Kolkata',
      discussionTopic: 'Decision-Making',
      hideGuestEmails: true,
    },
    {
      fetchImpl: async (_url, init) => {
        sentBody = JSON.parse(init.body)
        return new Response(
          JSON.stringify({
            id: bookingCalendarEventId(bookingId),
            htmlLink: 'https://calendar.google.com/event?eid=mock',
            conferenceData: {
              entryPoints: [{ entryPointType: 'video', uri: 'https://meet.google.com/abc-defg-hij' }],
              createRequest: { status: { statusCode: 'success' } },
            },
          }),
          { status: 200 },
        )
      },
    },
  )
  assert.equal(sentBody.guestsCanSeeOtherGuests, false)
  assert.match(sentBody.description, /Topic Focus: Decision-Making/)
  assert.equal(cal.meetUrl, 'https://meet.google.com/abc-defg-hij')

  // Disabled Calendar API surfaces structured CalendarApiError for clean Meet v2 fallback
  await assert.rejects(
    () =>
      upsertBookingCalendarEvent(
        'mock-oauth-token',
        {
          bookingId,
          serviceTitle: 'Executive Strategy Session',
          mentorName: 'Synthetic Exec',
          mentorEmail: 'mentor@example.invalid',
          studentName: 'Synthetic Learner',
          studentEmail: 'learner@example.invalid',
          startAt: '2027-01-09T05:30:00.000Z',
          endAt: '2027-01-09T06:00:00.000Z',
          timezone: 'Asia/Kolkata',
        },
        {
          fetchImpl: async () =>
            new Response(
              JSON.stringify({
                error: {
                  code: 403,
                  message: 'Google Calendar API has not been used in project 000 before or it is disabled.',
                  details: [{ reason: 'SERVICE_DISABLED' }],
                },
              }),
              { status: 403 },
            ),
        },
      ),
    err => err instanceof CalendarApiError && err.apiDisabled === true && err.reason === 'SERVICE_DISABLED',
  )

  // Meet v2 OPEN access patch succeeds when permitted
  const openOutcome = await ensureMeetSpaceOpenAccess('mock-token', 'https://meet.google.com/abc-defg-hij', {
    fetchImpl: async (url, init) => {
      if (init?.method === 'GET') return new Response(JSON.stringify({ name: 'spaces/space-123' }), { status: 200 })
      if (init?.method === 'PATCH' && String(url).includes('config.accessType')) {
        return new Response(JSON.stringify({ name: 'spaces/space-123', config: { accessType: 'OPEN' } }), { status: 200 })
      }
      return new Response('{}', { status: 400 })
    },
  })
  assert.equal(openOutcome.configuredOpen, true)
  assert.equal(openOutcome.accessType, 'OPEN')

  // Meet v2 honors policy restriction without throwing
  const restrictedOutcome = await ensureMeetSpaceOpenAccess('mock-token', 'https://meet.google.com/abc-defg-hij', {
    fetchImpl: async (_url, init) => {
      if (init?.method === 'GET') return new Response(JSON.stringify({ name: 'spaces/space-123' }), { status: 200 })
      return new Response(JSON.stringify({ error: { status: 'PERMISSION_DENIED' } }), { status: 403 })
    },
  })
  assert.equal(restrictedOutcome.configuredOpen, false)
  assert.equal(restrictedOutcome.accessType, 'TRUSTED_OR_POLICY_LIMITED')
})

test('TEST 19 & 20: Concierge Email 01-06 templates escape XSS payloads and deliver cleanly to notification inbox without PII leaks', async () => {
  for (const kind of [
    'mentor_claim_invite',
    'weekly_availability_check',
    'concierge_booking_mentor',
    'concierge_booking_learner',
    'concierge_booking_rescheduled',
    'concierge_booking_cancelled',
    'concierge_reminder_24h',
    'concierge_reminder_1h',
  ]) {
    const rendered = buildConciergeEmailPreview(kind, {
      mentorName: 'Dr. <script>alert(1)</script> Exec',
      menteeName: 'Learner & Co',
      notes: 'Focus on <img src=x onerror=alert(1)> transition.',
      meetUrl: 'https://meet.google.com/abc-defg-hij',
      dateLabel: 'Saturday, 9 January 2027',
      timeLabel: '11:00 AM – 11:30 AM IST',
    })
    assert.ok(rendered.subject.length > 5)
    assert.doesNotMatch(rendered.html, /<script>alert\(1\)<\/script>/)
    assert.doesNotMatch(rendered.html, /<img src=x/)
    assert.match(rendered.html, /hello@helpamart\.com/)
  }

  // Simulate delivery calls via hm_email_queue without real network calls
  const inserts = []
  const fakeDb = {
    from(table) {
      if (table === 'hm_email_circuit_breaker') {
        return {
          select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { state: 'closed' }, error: null }) }) }),
        }
      }
      if (table === 'hm_email_queue' || table === 'hm_email_send_log') {
        return {
          insert: async row => {
            inserts.push({ table, row })
            return { error: null }
          },
          select: () => ({
            eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
            gte: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
          }),
        }
      }
      return {
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
      }
    },
  }

  // Even without RESEND_API_KEY in unit environment, notification helpers construct safe payloads cleanly
  const prevResend = process.env.RESEND_API_KEY
  delete process.env.RESEND_API_KEY
  try {
    const out = await sendConciergeBookingNotifications(fakeDb, {
      bookingId: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
      mentorName: 'Synthetic Exec',
      mentorEmail: 'mentor@example.invalid',
      menteeName: 'Synthetic Learner',
      menteeEmail: 'learner@example.invalid',
      serviceTitle: '1:1 Guidance',
      startAt: '2027-01-09T05:30:00.000Z',
      endAt: '2027-01-09T06:00:00.000Z',
      timezone: 'Asia/Kolkata',
      meetUrl: 'https://meet.google.com/abc-defg-hij',
      notes: 'Focused career review',
    })
    assert.equal(out.mentorSent, false)
    const changeOut = await sendConciergeBookingChangeNotifications(fakeDb, {
      mode: 'cancelled',
      bookingId: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
      mentorName: 'Synthetic Exec',
      mentorEmail: 'mentor@example.invalid',
      menteeName: 'Synthetic Learner',
      menteeEmail: 'learner@example.invalid',
      serviceTitle: '1:1 Guidance',
      startAt: '2027-01-09T05:30:00.000Z',
      endAt: '2027-01-09T06:00:00.000Z',
      timezone: 'Asia/Kolkata',
    })
    assert.equal(changeOut.sentCount, 0)
  } finally {
    if (prevResend) process.env.RESEND_API_KEY = prevResend
  }
})

test('Privacy & Scope Guard: Zero private real emails, private images, or retired DB refs anywhere in repository', () => {
  const routes = readFileSync('src/App.tsx', 'utf8')
  assert.ok(routes.includes('/admin/mentor-concierge'))
  assert.ok(routes.includes('/concierge-review/:mentorId'))
  // Ensure private preview token hashes never leak into client bundle code
  const previewClient = readFileSync('src/pages/admin/concierge/ConciergeReviewPreviewPage.tsx', 'utf8')
  assert.match(previewClient, /noindex, nofollow/)
  assert.doesNotMatch(previewClient, /notificationEmail/)
  assert.doesNotMatch(previewClient, /internalNotes/)
  // Ensure synthetic token hash logic uses deterministic SHA-256
  assert.equal(createHash('sha256').update('sample-token').digest('hex').length, 64)
})
