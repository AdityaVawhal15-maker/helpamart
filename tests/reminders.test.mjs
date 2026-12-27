import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'

registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.includes('/api/') && specifier.startsWith('.') && specifier.endsWith('.js')) {
      return next(specifier.slice(0, -3) + '.ts', context)
    }
    return next(specifier, context)
  },
})

const {
  enqueueBookingReminders,
  isReminderEligible,
  reminderDueAt,
  reminderSubject,
} = await import('../api/_reminders.ts')

test('1. Exact required reminder subjects match student and mentor roles across all 4 windows', () => {
  assert.equal(reminderSubject('24h', 'student'), 'Your mentorship session is tomorrow')
  assert.equal(reminderSubject('24h', 'mentor'), 'Reminder: You have a mentorship session tomorrow')
  assert.equal(reminderSubject('1h', 'student'), 'Your Helpamart session starts in 1 hour')
  assert.equal(reminderSubject('1h', 'mentor'), 'Your mentorship session begins in 1 hour')
  assert.equal(reminderSubject('10m', 'student'), 'Your Helpamart session starts in 10 minutes')
  assert.equal(reminderSubject('10m', 'mentor'), 'Your Helpamart session starts in 10 minutes')
  assert.equal(reminderSubject('after', 'student'), 'How was your mentorship experience?')
  assert.equal(reminderSubject('after', 'mentor'), 'Your mentorship session has ended')
})

test('2. Reminder scheduling computes exact timestamps and skips overdue joining reminders', () => {
  const start = '2027-01-20T10:00:00.000Z'
  const end = '2027-01-20T10:45:00.000Z'
  const startMs = Date.parse(start)
  const endMs = Date.parse(end)

  assert.equal(reminderDueAt(start, end, '24h').getTime(), startMs - 24 * 60 * 60_000)
  assert.equal(reminderDueAt(start, end, '1h').getTime(), startMs - 60 * 60_000)
  assert.equal(reminderDueAt(start, end, '10m').getTime(), startMs - 10 * 60_000)
  assert.equal(reminderDueAt(start, end, 'after').getTime(), endMs + 10 * 60_000)

  // 48h out: all 4 eligible
  const earlyNow = startMs - 48 * 60 * 60_000
  assert.equal(isReminderEligible(start, end, '24h', earlyNow), true)
  assert.equal(isReminderEligible(start, end, '1h', earlyNow), true)
  assert.equal(isReminderEligible(start, end, '10m', earlyNow), true)
  assert.equal(isReminderEligible(start, end, 'after', earlyNow), true)

  // 20 minutes before start: skip 24h & 1h, keep 10m & after
  const lateNow = startMs - 20 * 60_000
  assert.equal(isReminderEligible(start, end, '24h', lateNow), false)
  assert.equal(isReminderEligible(start, end, '1h', lateNow), false)
  assert.equal(isReminderEligible(start, end, '10m', lateNow), true)
  assert.equal(isReminderEligible(start, end, 'after', lateNow), true)

  // 2h after end: skip joining reminders, allow post-session
  const postNow = endMs + 2 * 60 * 60_000
  assert.equal(isReminderEligible(start, end, '24h', postNow), false)
  assert.equal(isReminderEligible(start, end, '1h', postNow), false)
  assert.equal(isReminderEligible(start, end, '10m', postNow), false)
  assert.equal(isReminderEligible(start, end, 'after', postNow), true)

  // 48h after end: skip even post-session
  assert.equal(isReminderEligible(start, end, 'after', endMs + 48 * 60 * 60_000), false)
})

test('3. enqueueBookingReminders persists idempotent jobs for both participants and ignores duplicates', async () => {
  const rows = []
  const seenKeys = new Set()
  const mockDb = {
    from(table) {
      assert.equal(table, 'hm_email_queue')
      return {
        async insert(payload) {
          if (seenKeys.has(payload.idempotency_key)) {
            return { error: { code: '23505', message: 'duplicate key' } }
          }
          seenKeys.add(payload.idempotency_key)
          rows.push(payload)
          return { error: null }
        },
      }
    },
  }

  const start = '2027-01-20T10:00:00.000Z'
  const end = '2027-01-20T10:45:00.000Z'
  const nowMs = Date.parse(start) - 48 * 60 * 60_000

  const input = {
    bookingId: '11111111-2222-3333-4444-555555555555',
    mentorName: 'Baibhav Kumar',
    mentorEmail: 'mentor@example.invalid',
    menteeName: 'Aarav Mehta',
    menteeEmail: 'student@example.invalid',
    serviceTitle: 'Quick Clarity Call',
    startAt: start,
    endAt: end,
    timezone: 'UTC',
    meetUrl: 'https://meet.google.com/abc-defg-hij',
  }

  const first = await enqueueBookingReminders(mockDb, input, nowMs)
  assert.equal(first.queued, 8)
  assert.equal(rows.length, 8)
  assert.ok(rows.some(r => r.kind === 'booking_reminder_1h' && r.recipient_email === 'student@example.invalid' && r.html_body.includes('https://meet.google.com/abc-defg-hij')))
  assert.ok(rows.some(r => r.kind === 'booking_reminder_10m' && r.subject === 'Your Helpamart session starts in 10 minutes'))

  // Second run on identical booking must insert 0 duplicates
  const second = await enqueueBookingReminders(mockDb, input, nowMs)
  assert.equal(second.queued, 0)
  assert.equal(second.skipped, 8)
  assert.equal(rows.length, 8)
})

test('4. Worker reconciles legacy hm_reminders() out of email delivery and guards stale/duplicate rows', () => {
  const ops = readFileSync('api/_operations.ts', 'utf8')
  const health = readFileSync('api/health.ts', 'utf8')
  assert.doesNotMatch(ops, /db\.rpc\('hm_reminders'\)/)
  assert.match(ops, /sweepUpcomingBookingReminders\(db\)/)
  assert.match(ops, /event\.data\.kind === 'booking\.reminder'/)
  assert.match(ops, /24 \* 60 \* 60_000/)
  assert.match(ops, /hm_email_queue_24h_1h_10m_after/)
  assert.match(health, /CRON_SECRET\?\.trim\(\)/)
  assert.match(health, /timingSafeEqual/)
})
