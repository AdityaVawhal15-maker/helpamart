import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'

// Resolve the server's emitted .js paths directly to TypeScript sources under Node.
registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.includes('/api/') && specifier.startsWith('.') && specifier.endsWith('.js')) {
      return next(specifier.slice(0, -3) + '.ts', context)
    }
    return next(specifier, context)
  },
})

const {
  buildGoogleCalendarUrl,
  buildIcsContent,
  formatMentorStartingPrice,
  formatSessionCountdown,
  formatTimezoneLabel,
  isRealMeetUrl,
} = await import('../src/lib/calendar.ts')
const {
  bookingCalendarEventId,
  cancelBookingCalendarEvent,
  updateBookingCalendarEvent,
  upsertBookingCalendarEvent,
} = await import('../api/_googleCalendar.ts')

test('isRealMeetUrl accepts only genuine Google Meet room URLs', () => {
  assert.equal(isRealMeetUrl('https://meet.google.com/abc-defg-hij'), true)
  assert.equal(isRealMeetUrl('https://meet.google.com/new'), false)
  assert.equal(isRealMeetUrl('https://evil.example/abc-defg-hij'), false)
  assert.equal(isRealMeetUrl(null), false)
  assert.equal(isRealMeetUrl(''), false)
})

test('formatMentorStartingPrice formats single vs multiple services without hardcoded 99', () => {
  assert.equal(formatMentorStartingPrice(49900, 1, 'INR'), '₹499')
  assert.equal(formatMentorStartingPrice(19900, 4, 'INR'), 'From ₹199')
  assert.equal(formatMentorStartingPrice(1500, 2, 'USD'), 'From $15')
  assert.equal(formatMentorStartingPrice(0, 1, 'INR'), null)
  assert.equal(formatMentorStartingPrice(null, 1, 'INR'), null)
})

test('formatTimezoneLabel maps both Asia/Kolkata and Asia/Calcutta to IST label', () => {
  assert.equal(formatTimezoneLabel('Asia/Kolkata'), 'IST (UTC+05:30)')
  assert.equal(formatTimezoneLabel('Asia/Calcutta'), 'IST (UTC+05:30)')
  assert.equal(formatTimezoneLabel('UTC'), 'UTC')
  assert.equal(formatTimezoneLabel(undefined), 'IST (UTC+05:30)')
})

test('formatSessionCountdown formats future durations and returns null for past', () => {
  const now = Date.parse('2026-12-24T10:00:00Z')
  assert.equal(formatSessionCountdown('2026-12-27T10:00:00Z', now), 'Starts in 3 days')
  assert.equal(formatSessionCountdown('2026-12-25T12:00:00Z', now), 'Starts in 1 day, 2h')
  assert.equal(formatSessionCountdown('2026-12-24T12:30:00Z', now), 'Starts in 2h 30m')
  assert.equal(formatSessionCountdown('2026-12-24T10:15:00Z', now), 'Starts in 15m')
  assert.equal(formatSessionCountdown('2026-12-24T09:00:00Z', now), null)
})

test('buildIcsContent escapes text and includes Meet link only when genuine', () => {
  const withMeet = buildIcsContent({
    id: 'bk-123',
    title: 'Career Strategy; Q1, 2027',
    description: 'Line 1\nLine 2',
    startAt: '2026-12-25T10:00:00.000Z',
    endAt: '2026-12-25T10:45:00.000Z',
    meetUrl: 'https://meet.google.com/abc-defg-hij',
  })
  assert.match(withMeet, /BEGIN:VCALENDAR/)
  assert.match(withMeet, /SUMMARY:Career Strategy\\; Q1\\, 2027/)
  assert.match(withMeet, /DESCRIPTION:Line 1\\nLine 2/)
  assert.match(withMeet, /LOCATION:https:\/\/meet\.google\.com\/abc-defg-hij/)
  assert.match(withMeet, /END:VCALENDAR/)

  const withoutMeet = buildIcsContent({
    id: 'bk-456',
    title: 'Portfolio Review',
    startAt: '2026-12-25T10:00:00.000Z',
    endAt: '2026-12-25T10:45:00.000Z',
    meetUrl: 'https://meet.google.com/fake',
  })
  assert.doesNotMatch(withoutMeet, /LOCATION:/)
})

test('buildGoogleCalendarUrl creates a valid calendar link without fake Meet URLs', () => {
  const url = buildGoogleCalendarUrl({
    title: '1:1 Mentorship',
    startAt: '2026-12-25T10:00:00.000Z',
    endAt: '2026-12-25T10:45:00.000Z',
    meetUrl: 'https://meet.google.com/xyz-abcd-efg',
    timezone: 'Asia/Kolkata',
  })
  assert.match(url, /^https:\/\/calendar\.google\.com\/calendar\/render\?/)
  assert.match(url, /dates=20261225T100000Z%2F20261225T104500Z/)
  assert.match(url, /ctz=Asia%2FKolkata/)
  assert.match(url, /location=https%3A%2F%2Fmeet\.google\.com%2Fxyz-abcd-efg/)
})

test('bookingCalendarEventId emits valid deterministic Google base32hex ID', () => {
  const id = bookingCalendarEventId('00531810-3f91-4a93-9973-58c12351e110')
  assert.equal(id, 'ab005318103f914a93997358c12351e110')
  assert.match(id, /^[a-v0-9]{34}$/)
  assert.throws(() => bookingCalendarEventId('not-a-uuid'))
})

test('upsertBookingCalendarEvent creates single event with both attendees and handles 409 idempotently', async () => {
  const bookingId = '11111111-2222-3333-4444-555555555555'
  const calls = []
  const result = await upsertBookingCalendarEvent(
    'mock-token',
    {
      bookingId,
      serviceTitle: 'Strategy Session',
      mentorName: 'Mentor One',
      mentorEmail: 'mentor@example.com',
      studentName: 'Student One',
      studentEmail: 'student@example.com',
      startAt: '2026-12-28T10:00:00Z',
      endAt: '2026-12-28T10:45:00Z',
      timezone: 'Asia/Calcutta',
      notes: 'Focus on system design.',
    },
    {
      fetchImpl: async (url, init) => {
        calls.push({ url: String(url), method: init?.method, body: init?.body })
        if (init?.method === 'POST') {
          return new Response(JSON.stringify({ error: { message: 'Already exists' } }), { status: 409 })
        }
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
  assert.equal(calls.length, 2)
  assert.match(calls[0].url, /conferenceDataVersion=1&sendUpdates=all/)
  const sent = JSON.parse(calls[0].body)
  assert.equal(sent.start.timeZone, 'Asia/Kolkata')
  assert.equal(sent.attendees.length, 2)
  assert.equal(result.alreadyExisted, true)
  assert.equal(result.conferenceStatus, 'ready')
  assert.equal(result.meetUrl, 'https://meet.google.com/abc-defg-hij')
})

test('upsertBookingCalendarEvent reports pending conference without fabricating a Meet URL', async () => {
  const result = await upsertBookingCalendarEvent(
    'mock-token',
    {
      bookingId: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
      serviceTitle: 'Review',
      mentorName: 'M',
      mentorEmail: 'm@example.com',
      studentName: 'S',
      studentEmail: 's@example.com',
      startAt: '2026-12-28T10:00:00Z',
      endAt: '2026-12-28T10:30:00Z',
      timezone: 'Asia/Kolkata',
    },
    {
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            id: bookingCalendarEventId('aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'),
            conferenceData: { createRequest: { status: { statusCode: 'pending' } } },
          }),
          { status: 200 },
        ),
    },
  )
  assert.equal(result.conferenceStatus, 'pending')
  assert.equal(result.meetUrl, null)
})

test('updateBookingCalendarEvent and cancelBookingCalendarEvent use sendUpdates=all', async () => {
  const seen = []
  const okUpdate = await updateBookingCalendarEvent(
    'mock-token',
    'ab1234',
    { startAt: '2026-12-29T10:00:00Z', endAt: '2026-12-29T10:45:00Z', timezone: 'Asia/Calcutta' },
    {
      fetchImpl: async (url, init) => {
        seen.push({ url: String(url), method: init?.method })
        return new Response('{}', { status: 200 })
      },
    },
  )
  const okCancel = await cancelBookingCalendarEvent('mock-token', 'ab1234', {
    fetchImpl: async (url, init) => {
      seen.push({ url: String(url), method: init?.method })
      return new Response(null, { status: 404 })
    },
  })
  assert.equal(okUpdate, true)
  assert.equal(okCancel, true)
  assert.equal(seen[0].method, 'PATCH')
  assert.match(seen[0].url, /sendUpdates=all/)
  assert.equal(seen[1].method, 'DELETE')
  assert.match(seen[1].url, /sendUpdates=all/)
})

test('mentor cards use active hm_mentor_services pricing, full-card Link, and Explore all mentors CTA', () => {
  const home = readFileSync('src/pages/Home.tsx', 'utf8')
  const find = readFileSync('src/pages/FindMentor.tsx', 'utf8')
  const homeGallery = readFileSync('src/components/mentor-redesign/MeetOurMentorsSection.tsx', 'utf8')
  assert.match(home, /hm_mentor_services/)
  assert.match(find, /hm_mentor_services/)
  assert.match(home + homeGallery, /Explore all mentors/)
  assert.match(homeGallery, /People who&apos;ve been where you are and can help you move forward\.|People who’ve been where you are and can help you move forward\./)
  const card = readFileSync('src/components/mentor/MentorDiscoveryCard.tsx', 'utf8')
  assert.match(home, /MentorDiscoveryCard/)
  assert.match(find, /MentorDiscoveryCard/)
  assert.match(card, /formatMentorStartingPrice/)
  assert.doesNotMatch(home, /₹99/)
  assert.doesNotMatch(find, /₹99/)
})

test('BookingFlow, MentorProfile, Reservation, and Admin protect self-booking and persist notes', () => {
  const flow = readFileSync('src/pages/BookingFlow.tsx', 'utf8')
  const profile = readFileSync('src/pages/MentorProfile.tsx', 'utf8')
  const reservation = readFileSync('api/_reservation.ts', 'utf8')
  const adminUi = readFileSync('src/pages/admin/MentorReview.tsx', 'utf8')
  const bell = readFileSync('src/components/ui/NotificationBell.tsx', 'utf8')
  assert.match(flow, /Your Next Chapter/)
  assert.match(flow, /One conversation\. A new direction\./)
  assert.match(flow, /What would make this conversation meaningful for you\?/)
  assert.match(flow, /isSelfBooking/)
  assert.match(profile, /isOwnProfile/)
  assert.match(reservation, /mentor\.user_id === userId/)
  assert.match(reservation, /sanitizeGoalNotes/)
  assert.match(reservation, /patch\.notes = sanitizedNotes/)
  assert.match(adminUi, /Retry Meeting Provisioning/)
  assert.match(bell, /Mark all as read/)
  assert.doesNotMatch(flow, /₹99/)
})
