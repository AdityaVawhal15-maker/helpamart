/**
 * HELPAMART — Durable Resend Booking Reminder Scheduler
 *
 * Underscore-prefixed so Vercel does NOT deploy an extra serverless function
 * (preserves the Hobby 12-function cap).
 *
 * Uses hm_email_queue (existing durable queue) with deterministic idempotency keys
 * keyed by (bookingId, start_at epoch, window, role) so reschedules replace reminders
 * cleanly, duplicate scheduler ticks never double-send, overdue join reminders are
 * skipped, and paused historical contact emails are never released.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import { isMissingTableError, isSafeEmailAddress } from './_emailService.js'

export type ReminderWindow = '24h' | '1h' | '10m' | 'after'

export interface ReminderBookingInput {
  bookingId: string
  mentorName: string
  mentorEmail: string | null
  menteeName: string
  menteeEmail: string | null
  serviceTitle: string
  startAt: string
  endAt: string
  timezone: string
  meetUrl: string | null
}

function escapeHtml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

function formatInTz(iso: string, tz: string, opts: Intl.DateTimeFormatOptions) {
  const zone = tz === 'UTC' ? 'Asia/Kolkata' : tz || 'Asia/Kolkata'
  try {
    return new Intl.DateTimeFormat('en-IN', { timeZone: zone, ...opts }).format(new Date(iso))
  } catch {
    return iso.slice(0, 16)
  }
}

function tzLabel(tz: string) {
  const zone = tz === 'UTC' ? 'Asia/Kolkata' : tz || 'Asia/Kolkata'
  return zone === 'Asia/Kolkata' || zone === 'Asia/Calcutta' ? 'IST (UTC+05:30)' : zone
}

export function reminderSubject(window: ReminderWindow, role: 'student' | 'mentor'): string {
  if (window === '24h') {
    return role === 'student'
      ? 'Your mentorship session is tomorrow'
      : 'Reminder: You have a mentorship session tomorrow'
  }
  if (window === '1h') {
    return role === 'student'
      ? 'Your Helpamart session starts in 1 hour'
      : 'Your mentorship session begins in 1 hour'
  }
  if (window === '10m') {
    return 'Your Helpamart session starts in 10 minutes'
  }
  return role === 'student'
    ? 'How was your mentorship experience?'
    : 'Your mentorship session has ended'
}

export function reminderDueAt(startIso: string, endIso: string, window: ReminderWindow): Date {
  const startMs = Date.parse(startIso)
  const endMs = Date.parse(endIso)
  if (window === '24h') return new Date(startMs - 24 * 60 * 60_000)
  if (window === '1h') return new Date(startMs - 60 * 60_000)
  if (window === '10m') return new Date(startMs - 10 * 60_000)
  return new Date((Number.isFinite(endMs) ? endMs : startMs + 30 * 60_000) + 10 * 60_000)
}

/**
 * Prevents spamming overdue joining reminders when a booking is made close to start
 * or after a scheduler outage. Returns true only inside the valid send window.
 */
export function isReminderEligible(
  startIso: string,
  endIso: string,
  window: ReminderWindow,
  nowMs = Date.now(),
): boolean {
  const startMs = Date.parse(startIso)
  const endMs = Date.parse(endIso)
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return false
  if (window === '24h') return startMs - nowMs > 20 * 60 * 60_000
  if (window === '1h') return startMs - nowMs > 30 * 60_000
  if (window === '10m') return startMs - nowMs > 0 && endMs > nowMs
  return nowMs <= endMs + 24 * 60 * 60_000
}

function renderReminderHtml(opts: {
  role: 'student' | 'mentor'
  window: ReminderWindow
  recipientName: string
  otherPartyName: string
  serviceTitle: string
  startAt: string
  endAt: string
  timezone: string
  meetUrl: string | null
  bookingId: string
}): string {
  const shortRef = `HM-${opts.bookingId.slice(0, 8).toUpperCase()}`
  const dateStr = formatInTz(opts.startAt, opts.timezone, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const timeStr = `${formatInTz(opts.startAt, opts.timezone, { hour: '2-digit', minute: '2-digit', hour12: true })} – ${formatInTz(opts.endAt, opts.timezone, { hour: '2-digit', minute: '2-digit', hour12: true })} (${tzLabel(opts.timezone)})`
  const hasMeet = typeof opts.meetUrl === 'string' && opts.meetUrl.startsWith('https://meet.google.com/')
  const dashboardUrl =
    opts.role === 'student'
      ? 'https://helpamart.com/dashboard/bookings'
      : 'https://helpamart.com/mentor-dashboard/bookings'

  const ctaBlock =
    opts.window === 'after'
      ? opts.role === 'student'
        ? `<p style="margin:18px 0 0;"><a href="${dashboardUrl}" style="display:inline-block;padding:12px 22px;background:#151515;color:#C9EE8B;text-decoration:none;border-radius:999px;font-weight:700;font-size:13px;">Share feedback &amp; rate session →</a> <a href="https://helpamart.com/find-mentor" style="display:inline-block;padding:11px 18px;margin-left:8px;border:1px solid #151515;color:#151515;text-decoration:none;border-radius:999px;font-weight:600;font-size:12px;">Book another session</a></p>`
        : `<p style="margin:18px 0 0;"><a href="${dashboardUrl}" style="display:inline-block;padding:12px 22px;background:#151515;color:#C9EE8B;text-decoration:none;border-radius:999px;font-weight:700;font-size:13px;">Open Mentor Dashboard →</a></p>`
      : hasMeet
        ? `<div style="margin:20px 0;padding:18px;background:#151515;border-radius:16px;color:#FFFFFF;">
            <p style="margin:0 0 12px;font-size:13px;color:#E5E5DF;">Your Google Meet room is ready.</p>
            <a href="${escapeHtml(opts.meetUrl!)}" style="display:inline-block;padding:12px 22px;background:#C9EE8B;color:#151515;text-decoration:none;border-radius:999px;font-weight:700;font-size:13px;">Join Google Meet →</a>
            <p style="margin:12px 0 0;font-size:11px;color:#D4D4CC;word-break:break-all;">${escapeHtml(opts.meetUrl!)}</p>
          </div>`
        : `<p style="margin:16px 0;font-size:13px;color:#60665F;">We are preparing your Google Meet link. Check your dashboard for updates.</p>`

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
  <body style="margin:0;padding:24px;background:#FAF7F0;color:#151515;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,sans-serif;line-height:1.6;">
    <div style="max-width:540px;margin:0 auto;background:#FFFFFF;border:1px solid #E5E2D9;border-radius:20px;padding:28px;">
      <p style="margin:0 0 12px;font-size:12px;font-weight:700;letter-spacing:.08em;color:#263D31;">HELPAMART · ${escapeHtml(shortRef)}</p>
      <h1 style="margin:0 0 10px;font-size:21px;color:#151515;">${escapeHtml(reminderSubject(opts.window, opts.role))}</h1>
      <p style="margin:0 0 16px;font-size:14px;color:#4C514B;">Hi ${escapeHtml(opts.recipientName)}, ${opts.window === 'after' ? 'thank you for connecting with' : 'your upcoming session with'} <strong>${escapeHtml(opts.otherPartyName)}</strong> ${opts.window === 'after' ? 'has ended.' : 'is coming up.'}</p>
      <div style="background:#FAF7F0;border:1px solid #E5E2D9;border-radius:12px;padding:14px;font-size:13px;">
        <p style="margin:0 0 4px;"><strong>${escapeHtml(opts.serviceTitle)}</strong></p>
        <p style="margin:0;color:#60665F;">${escapeHtml(dateStr)} · ${escapeHtml(timeStr)}</p>
      </div>
      ${ctaBlock}
      <p style="margin:24px 0 0;padding-top:14px;border-top:1px solid #E5E2D9;font-size:11px;color:#60665F;">Support: hello@helpamart.com · <a href="${dashboardUrl}" style="color:#151515;">View booking</a></p>
    </div>
  </body></html>`
}

export async function enqueueBookingReminders(
  db: SupabaseClient,
  input: ReminderBookingInput,
  nowMs = Date.now(),
): Promise<{ queued: number; skipped: number }> {
  const startEpoch = Math.floor(Date.parse(input.startAt) / 1000)
  if (!Number.isFinite(startEpoch)) return { queued: 0, skipped: 0 }

  const windows: ReminderWindow[] = ['24h', '1h', '10m', 'after']
  const participants: Array<{ role: 'student' | 'mentor'; email: string | null; name: string; other: string }> = [
    { role: 'student', email: input.menteeEmail, name: input.menteeName || 'Learner', other: input.mentorName },
    { role: 'mentor', email: input.mentorEmail, name: input.mentorName || 'Mentor', other: input.menteeName || 'Learner' },
  ]

  let queued = 0
  let skipped = 0
  for (const window of windows) {
    if (!isReminderEligible(input.startAt, input.endAt, window, nowMs)) {
      skipped += participants.length
      continue
    }
    const due = reminderDueAt(input.startAt, input.endAt, window)
    const runAt = due.getTime() < nowMs ? new Date(nowMs) : due
    for (const p of participants) {
      if (!p.email || !isSafeEmailAddress(p.email)) {
        skipped += 1
        continue
      }
      const subject = reminderSubject(window, p.role)
      const idempotencyKey = `booking_reminder_${window}:${input.bookingId}:${startEpoch}:${p.role}`
      const text = [
        `Hi ${p.name},`,
        '',
        `${subject} — ${input.serviceTitle} with ${p.other}`,
        `When: ${formatInTz(input.startAt, input.timezone, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · ${formatInTz(input.startAt, input.timezone, { hour: '2-digit', minute: '2-digit', hour12: true })} (${tzLabel(input.timezone)})`,
        ...(input.meetUrl && window !== 'after' ? [`Google Meet: ${input.meetUrl}`] : []),
        `Dashboard: https://helpamart.com/${p.role === 'student' ? 'dashboard/bookings' : 'mentor-dashboard/bookings'}`,
        'Support: hello@helpamart.com',
      ].join('\n')

      const { error } = await db.from('hm_email_queue').insert({
        reference_id: input.bookingId,
        kind: `booking_reminder_${window}`,
        idempotency_key: idempotencyKey.slice(0, 180),
        recipient_email: p.email.trim().toLowerCase(),
        reply_to: 'hello@helpamart.com',
        subject,
        html_body: renderReminderHtml({
          role: p.role,
          window,
          recipientName: p.name,
          otherPartyName: p.other,
          serviceTitle: input.serviceTitle,
          startAt: input.startAt,
          endAt: input.endAt,
          timezone: input.timezone,
          meetUrl: input.meetUrl,
          bookingId: input.bookingId,
        }),
        text_body: text,
        status: 'queued',
        attempts: 0,
        max_attempts: 2,
        next_retry_at: runAt.toISOString(),
      })
      if (error) {
        if (error.code === '23505') {
          skipped += 1
        } else if (isMissingTableError(error)) {
          return { queued, skipped: skipped + 1 }
        } else {
          skipped += 1
        }
      } else {
        queued += 1
      }
    }
  }
  return { queued, skipped }
}

/**
 * Cancels ONLY unsent reminder jobs belonging to one specific booking.
 * Never affects legacy paused Contact Us emails or already-sent emails.
 */
export async function cancelBookingReminders(db: SupabaseClient, bookingId: string): Promise<void> {
  try {
    await db
      .from('hm_email_queue')
      .update({
        status: 'paused',
        last_error_code: 'BOOKING_UPDATED',
        last_error: 'Reminder superseded by cancellation or reschedule.',
        updated_at: new Date().toISOString(),
      })
      .eq('reference_id', bookingId)
      .like('kind', 'booking_reminder_%')
      .eq('status', 'queued')
  } catch {
    // Best-effort cancellation
  }
}

/**
 * Scans confirmed paid bookings near reminder boundaries so bookings confirmed before
 * this scheduler shipped (or updated out-of-band) still receive accurate 24h/1h/10m/after
 * emails without duplicates. Records a durable heartbeat in hm_events.
 */
export async function sweepUpcomingBookingReminders(
  db: SupabaseClient,
  nowMs = Date.now(),
): Promise<{ checked: number; queued: number }> {
  const fromIso = new Date(nowMs - 2 * 60 * 60_000).toISOString()
  const toIso = new Date(nowMs + 25 * 60 * 60_000).toISOString()
  let queued = 0
  let checked = 0

  try {
    const { data, error } = await db
      .from('hm_bookings')
      .select('id,mentor_id,mentee_id,mentor_email,student_email,service_title,start_at,end_at,timezone,meet_link,status,payment_status')
      .in('status', ['confirmed', 'completed'])
      .in('payment_status', ['completed', 'not_required'])
      .gte('end_at', fromIso)
      .lte('start_at', toIso)
      .limit(50)

    if (!error && Array.isArray(data) && data.length > 0) {
      checked = data.length
      const mentorIds = [...new Set(data.map((r: any) => r.mentor_id).filter(Boolean))]
      const menteeIds = [...new Set(data.map((r: any) => r.mentee_id).filter(Boolean))]
      const [mentorsRes, profilesRes, metaRes] = await Promise.all([
        mentorIds.length ? db.from('hm_mentors').select('id,name').in('id', mentorIds) : Promise.resolve({ data: [] as any[] }),
        menteeIds.length ? db.from('hm_profiles').select('id,full_name').in('id', menteeIds) : Promise.resolve({ data: [] as any[] }),
        mentorIds.length
          ? db.from('hm_mentor_concierge_meta').select('mentor_id,notification_email').in('mentor_id', mentorIds).then(r => r, () => ({ data: [] as any[] }))
          : Promise.resolve({ data: [] as any[] }),
      ])
      const mentorNames = new Map((mentorsRes.data || []).map((m: any) => [m.id, m.name || 'Mentor']))
      const menteeNames = new Map((profilesRes.data || []).map((p: any) => [p.id, p.full_name || 'Learner']))
      const conciergeEmails = new Map(((metaRes as any).data || []).map((c: any) => [c.mentor_id, c.notification_email || null]))
      for (const row of data as any[]) {
        const result = await enqueueBookingReminders(
          db,
          {
            bookingId: row.id,
            mentorName: mentorNames.get(row.mentor_id) || 'Mentor',
            mentorEmail: row.mentor_email || conciergeEmails.get(row.mentor_id) || null,
            menteeName: menteeNames.get(row.mentee_id) || 'Learner',
            menteeEmail: row.student_email || null,
            serviceTitle: row.service_title || '1:1 Mentorship Session',
            startAt: row.start_at,
            endAt: row.end_at,
            timezone: row.timezone || 'Asia/Kolkata',
            meetUrl: row.meet_link || null,
          },
          nowMs,
        )
        queued += result.queued
      }
    }

    // Record durable minute-bucket heartbeat so Admin System Health shows last real execution.
    const minuteBucket = new Date(nowMs).toISOString().slice(0, 16)
    await db
      .from('hm_events')
      .insert({
        subject_id: '00000000-0000-0000-0000-000000000000',
        kind: 'scheduler.heartbeat',
        dedupe: `scheduler.heartbeat:${minuteBucket}`,
        details: { checked, queued, executedAt: new Date(nowMs).toISOString() },
      })
      .then(() => undefined, () => undefined)
  } catch {
    // Non-fatal; caller retains queue status
  }
  return { checked, queued }
}
