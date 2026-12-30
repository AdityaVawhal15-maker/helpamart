import type { SupabaseClient } from '@supabase/supabase-js'
import { isSafeEmailAddress, sendEmailSafe, sanitizeHeaderValue } from './_emailService.js'

export type ConciergeEmailTemplateKey =
  | 'mentor_claim_invite'
  | 'weekly_availability_check'
  | 'concierge_booking_mentor'
  | 'concierge_booking_learner'
  | 'concierge_booking_rescheduled'
  | 'concierge_booking_cancelled'
  | 'concierge_reminder_24h'
  | 'concierge_reminder_1h'

export interface ConciergeEmailPreviewContext {
  mentorName: string
  mentorRole?: string
  mentorCompany?: string
  mentorPhoto?: string | null
  mentorSlug?: string
  menteeName?: string
  serviceTitle?: string
  discussionTopic?: string | null
  sessionLanguage?: string | null
  notes?: string | null
  dateLabel?: string
  timeLabel?: string
  previousDateLabel?: string
  previousTimeLabel?: string
  weekRangeLabel?: string
  defaultScheduleLabel?: string
  meetUrl?: string | null
  calendarUrl?: string | null
  bookingRef?: string
  claimUrl?: string
  previewUrl?: string | null
  reason?: string | null
}

function esc(value: string | null | undefined): string {
  if (!value) return ''
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function safeHttps(url?: string | null): string | null {
  if (typeof url !== 'string') return null
  const clean = url.trim()
  return clean.startsWith('https://') ? clean : null
}

function conciergeEmailShell(opts: {
  eyebrow: string
  heading: string
  greeting: string
  refLabel?: string
  bodyHtml: string
  ctaLabel?: string
  ctaUrl?: string
  secondaryLabel?: string
  secondaryUrl?: string
}): string {
  const ctaHtml =
    opts.ctaLabel && opts.ctaUrl
      ? `<div style="margin:24px 0 8px;">
          <a href="${esc(opts.ctaUrl)}" style="display:inline-block;padding:13px 24px;background:#501C2B;color:#FAF7F2;text-decoration:none;border-radius:9999px;font-size:13px;font-weight:700;letter-spacing:0.01em;">${esc(opts.ctaLabel)} →</a>
          ${
            opts.secondaryLabel && opts.secondaryUrl
              ? `<a href="${esc(opts.secondaryUrl)}" style="display:inline-block;padding:12px 20px;margin-left:8px;border:1px solid #C8B4A0;color:#30121C;background:#FAF7F2;text-decoration:none;border-radius:9999px;font-size:12.5px;font-weight:600;">${esc(opts.secondaryLabel)}</a>`
              : ''
          }
        </div>`
      : ''

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:28px 16px;background:#FAF7F2;color:#201E20;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Roboto,sans-serif;line-height:1.65;">
  <div style="max-width:580px;margin:0 auto;background:#FFFFFF;border:1px solid #E6DFDA;border-radius:20px;overflow:hidden;box-shadow:0 8px 30px rgba(48,18,28,0.06);">
    <div style="background:linear-gradient(135deg,#30121C 0%,#501C2B 100%);padding:28px 32px;color:#FAF7F2;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
        <span style="font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#E9D5BE;">HELPAMART CONCIERGE · ${esc(opts.eyebrow)}</span>
        ${opts.refLabel ? `<span style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;color:#FAF7F2;background:rgba(255,255,255,0.12);padding:3px 10px;border-radius:999px;">${esc(opts.refLabel)}</span>` : ''}
      </div>
      <h1 style="margin:12px 0 0;font-size:23px;font-weight:600;line-height:1.25;letter-spacing:-0.02em;color:#FAF7F2;">${esc(opts.heading)}</h1>
    </div>
    <div style="padding:30px 32px;">
      <p style="margin:0 0 18px;font-size:15px;color:#201E20;">${opts.greeting}</p>
      ${opts.bodyHtml}
      ${ctaHtml}
      <div style="margin-top:28px;padding-top:18px;border-top:1px solid #E6DFDA;font-size:12.5px;color:#615D60;">
        <p style="margin:0;">Need Concierge assistance? Reply directly to this email or contact <a href="mailto:hello@helpamart.com" style="color:#501C2B;font-weight:600;text-decoration:underline;">hello@helpamart.com</a>.</p>
        <p style="margin:6px 0 0;">Helpamart · Learn. Grow. Belong. · <a href="https://helpamart.com" style="color:#615D60;text-decoration:none;">helpamart.com</a></p>
      </div>
    </div>
  </div>
</body>
</html>`
}

function detailRowsTable(rows: Array<[string, string]>): string {
  return `<table style="width:100%;border-collapse:collapse;margin:16px 0;background:#FAF7F2;border:1px solid #E6DFDA;border-radius:14px;">
    ${rows
      .map(
        ([k, v]) =>
          `<tr><td style="padding:10px 16px;font-size:12.5px;color:#615D60;width:144px;border-bottom:1px solid #EBE3DC;">${esc(k)}</td><td style="padding:10px 16px;font-size:13.5px;font-weight:600;color:#201E20;border-bottom:1px solid #EBE3DC;">${esc(v)}</td></tr>`,
      )
      .join('')}
  </table>`
}

export function buildConciergeEmailPreview(
  kind: ConciergeEmailTemplateKey,
  ctx: ConciergeEmailPreviewContext,
): { subject: string; html: string; text: string } {
  const mentorName = sanitizeHeaderValue(ctx.mentorName || 'Mentor', 90)
  const menteeName = sanitizeHeaderValue(ctx.menteeName || 'Learner', 90)
  const serviceTitle = sanitizeHeaderValue(ctx.serviceTitle || '1:1 Mentorship Session', 140)
  const dateLabel = sanitizeHeaderValue(ctx.dateLabel || 'Saturday, upcoming session', 100)
  const timeLabel = sanitizeHeaderValue(ctx.timeLabel || '11:00 AM – 11:30 AM IST', 100)
  const refLabel = ctx.bookingRef ? sanitizeHeaderValue(ctx.bookingRef, 30) : 'HM-CONCIERGE'
  const meetUrl = safeHttps(ctx.meetUrl)
  const calUrl = safeHttps(ctx.calendarUrl)
  const claimUrl = safeHttps(ctx.claimUrl) || 'https://helpamart.com/login?next=/mentor-dashboard'
  const previewUrl = safeHttps(ctx.previewUrl)

  if (kind === 'mentor_claim_invite') {
    const subject = sanitizeHeaderValue('Your Helpamart mentor profile is ready — review & claim access', 160)
    const bodyHtml = `
      <p style="margin:0 0 14px;font-size:14.5px;color:#453E42;">Our Helpamart Concierge team has prepared your executive mentor workspace so your guidance reaches ambitious learners seamlessly.</p>
      ${detailRowsTable([
        ['Mentor profile', `${mentorName}${ctx.mentorRole ? ` · ${ctx.mentorRole}` : ''}`],
        ['Session format', `${serviceTitle} · Complimentary (₹0)`],
        ['Scheduling style', ctx.defaultScheduleLabel || 'Weekends (confirmed weekly)'],
      ])}
      <div style="margin:18px 0;padding:16px 18px;border-radius:14px;background:#F3EDE6;border:1px solid #E2D5C8;">
        <p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#501C2B;">What signing in unlocks</p>
        <ul style="margin:0;padding-left:18px;font-size:13.5px;color:#30121C;">
          <li>Inspect upcoming sessions and learner preparation notes</li>
          <li>Confirm or pause weekend availability directly anytime</li>
          <li>Connect Google Calendar for instant automatic invitations</li>
        </ul>
      </div>
      ${previewUrl ? `<p style="margin:12px 0 0;font-size:13.5px;color:#615D60;">Private profile preview link: <a href="${esc(previewUrl)}" style="color:#501C2B;font-weight:600;">Open private preview</a></p>` : ''}
    `
    const text = [
      `Hello ${mentorName},`,
      '',
      'Your Helpamart mentor profile is ready for review.',
      `Sign in with this email address to claim direct access to your Mentor Studio: ${claimUrl}`,
      ...(previewUrl ? [`Private profile preview: ${previewUrl}`] : []),
      '',
      'Need anything updated before publishing? Reply directly to this email.',
      'Helpamart Concierge · hello@helpamart.com',
    ].join('\n')
    return {
      subject,
      text,
      html: conciergeEmailShell({
        eyebrow: 'PROFILE INVITATION',
        heading: 'Your mentor workspace is ready.',
        greeting: `Hello <strong>${esc(mentorName)}</strong>,`,
        bodyHtml,
        ctaLabel: 'Claim & Open Mentor Studio',
        ctaUrl: claimUrl,
        ...(previewUrl ? { secondaryLabel: 'Review Private Preview', secondaryUrl: previewUrl } : {}),
      }),
    }
  }

  if (kind === 'weekly_availability_check') {
    const weekRange = sanitizeHeaderValue(ctx.weekRangeLabel || 'this upcoming weekend', 80)
    const subject = sanitizeHeaderValue(`Quick check — your mentorship hours for ${weekRange}`, 160)
    const schedule = ctx.defaultScheduleLabel || 'Saturday & Sunday · 11:00 AM – 1:00 PM IST (30-min 1:1 sessions)'
    const bodyHtml = `
      <p style="margin:0 0 14px;font-size:14.5px;color:#453E42;">We open only the exact dates you confirm each week so learners never book into unexpected travel or executive commitments.</p>
      ${detailRowsTable([
        ['Window under review', weekRange],
        ['Usual preference', schedule],
        ['Session mode', 'Complimentary (₹0) · 30 min Google Meet'],
      ])}
      <p style="margin:14px 0 0;font-size:14px;color:#453E42;">Simply reply to this message with <strong>“Confirmed as usual”</strong>, specific open windows (e.g. <em>“Saturday 11 AM–12 PM only”</em>), or <strong>“Pause this week”</strong>—we will handle everything cleanly.</p>
    `
    const text = [
      `Hello ${mentorName},`,
      '',
      `Quick weekly check for ${weekRange}.`,
      `Default preference: ${schedule}.`,
      'Reply to let us know whether to open the usual slots, adjust timing, or pause this week.',
      'Helpamart Concierge · hello@helpamart.com',
    ].join('\n')
    return {
      subject,
      text,
      html: conciergeEmailShell({
        eyebrow: 'WEEKLY CONFIRMATION',
        heading: `Confirm hours for ${weekRange}`,
        greeting: `Hello <strong>${esc(mentorName)}</strong>,`,
        bodyHtml,
        ctaLabel: 'Open Mentor Studio',
        ctaUrl: 'https://helpamart.com/mentor-dashboard/availability',
      }),
    }
  }

  if (kind === 'concierge_booking_mentor') {
    const subject = sanitizeHeaderValue(`Confirmed 1:1 session: ${menteeName} · ${dateLabel}`, 160)
    const rows: Array<[string, string]> = [
      ['Learner', menteeName],
      ['Session', serviceTitle],
      ['Date', dateLabel],
      ['Time', timeLabel],
      ['Fee', 'Complimentary (₹0)'],
      ...(ctx.sessionLanguage ? [['Language', ctx.sessionLanguage] as [string, string]] : []),
      ...(ctx.discussionTopic ? [['Topic focus', ctx.discussionTopic] as [string, string]] : []),
    ]
    const notesBlock = ctx.notes?.trim()
      ? `<div style="margin:16px 0;padding:16px;border-radius:14px;background:#F3EDE6;border:1px solid #E2D5C8;">
          <p style="margin:0 0 6px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.12em;color:#501C2B;">Learner Preparation Context</p>
          <p style="margin:0;font-size:13.5px;color:#201E20;white-space:pre-line;">${esc(ctx.notes.trim())}</p>
        </div>`
      : ''
    const meetBlock = meetUrl
      ? `<div style="margin:20px 0;padding:18px 20px;background:#30121C;border-radius:16px;color:#FAF7F2;">
          <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#E9D5BE;">Google Meet Room Ready</p>
          <p style="margin:0 0 14px;font-size:13px;color:#EAD8DC;">Both you and ${esc(menteeName)} can join using this direct meeting link.</p>
          <a href="${esc(meetUrl)}" style="display:inline-block;padding:11px 20px;background:#E9D5BE;color:#30121C;text-decoration:none;border-radius:9999px;font-weight:700;font-size:13px;">Join Google Meet</a>
          ${calUrl ? `<a href="${esc(calUrl)}" style="display:inline-block;padding:10px 18px;margin-left:8px;border:1px solid rgba(250,247,242,0.35);color:#FAF7F2;text-decoration:none;border-radius:9999px;font-size:12px;font-weight:600;">Add to Calendar</a>` : ''}
          <p style="margin:12px 0 0;font-size:11px;color:#E9D5BE;word-break:break-all;">${esc(meetUrl)}</p>
        </div>`
      : ''

    const text = [
      `Hello ${mentorName},`,
      '',
      `Confirmed 1:1 session with ${menteeName}.`,
      `Session: ${serviceTitle} (Complimentary ₹0)`,
      `When: ${dateLabel} · ${timeLabel}`,
      ...(ctx.discussionTopic ? [`Topic: ${ctx.discussionTopic}`] : []),
      ...(ctx.notes?.trim() ? [`Learner question: ${ctx.notes.trim()}`] : []),
      ...(meetUrl ? [`Google Meet: ${meetUrl}`] : []),
      'Manage on Helpamart: https://helpamart.com/mentor-dashboard/bookings',
    ].join('\n')

    return {
      subject,
      text,
      html: conciergeEmailShell({
        eyebrow: 'CONFIRMED SESSION',
        heading: `1:1 Mentorship with ${menteeName}`,
        greeting: `Hello <strong>${esc(mentorName)}</strong>, your session has been booked and confirmed.`,
        refLabel,
        bodyHtml: `${detailRowsTable(rows)}${notesBlock}${meetBlock}`,
      }),
    }
  }

  if (kind === 'concierge_booking_learner') {
    const subject = sanitizeHeaderValue(`Your session with ${mentorName} is confirmed`, 160)
    const rows: Array<[string, string]> = [
      ['Mentor', `${mentorName}${ctx.mentorRole ? ` · ${ctx.mentorRole}` : ''}`],
      ['Session', serviceTitle],
      ['Date', dateLabel],
      ['Time', timeLabel],
      ['Session Fee', 'Complimentary (₹0)'],
      ...(ctx.discussionTopic ? [['Topic', ctx.discussionTopic] as [string, string]] : []),
      ...(ctx.sessionLanguage ? [['Language', ctx.sessionLanguage] as [string, string]] : []),
    ]
    const meetBlock = meetUrl
      ? `<div style="margin:20px 0;padding:18px 20px;background:#30121C;border-radius:16px;color:#FAF7F2;">
          <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#E9D5BE;">Google Meet Invitation</p>
          <p style="margin:0 0 14px;font-size:13px;color:#EAD8DC;">Please join 2 minutes early with a focused question ready.</p>
          <a href="${esc(meetUrl)}" style="display:inline-block;padding:11px 20px;background:#E9D5BE;color:#30121C;text-decoration:none;border-radius:9999px;font-weight:700;font-size:13px;">Join Google Meet</a>
          ${calUrl ? `<a href="${esc(calUrl)}" style="display:inline-block;padding:10px 18px;margin-left:8px;border:1px solid rgba(250,247,242,0.35);color:#FAF7F2;text-decoration:none;border-radius:9999px;font-size:12px;font-weight:600;">Add to Calendar</a>` : ''}
          <p style="margin:12px 0 0;font-size:11px;color:#E9D5BE;word-break:break-all;">${esc(meetUrl)}</p>
        </div>`
      : ''
    const text = [
      `Hi ${menteeName},`,
      '',
      `Your complimentary mentorship session with ${mentorName} is confirmed.`,
      `When: ${dateLabel} · ${timeLabel}`,
      ...(meetUrl ? [`Google Meet: ${meetUrl}`] : []),
      'View details: https://helpamart.com/dashboard/bookings',
    ].join('\n')
    return {
      subject,
      text,
      html: conciergeEmailShell({
        eyebrow: 'SESSION CONFIRMED',
        heading: `You’re booked with ${mentorName}`,
        greeting: `Hi <strong>${esc(menteeName)}</strong>, your session details are locked in below.`,
        refLabel,
        bodyHtml: `${detailRowsTable(rows)}${meetBlock}`,
        ctaLabel: 'Open My Bookings',
        ctaUrl: 'https://helpamart.com/dashboard/bookings',
      }),
    }
  }

  if (kind === 'concierge_booking_rescheduled') {
    const subject = sanitizeHeaderValue(`Updated time: Mentorship session (${dateLabel})`, 160)
    const rows: Array<[string, string]> = [
      ['Session', serviceTitle],
      ...(ctx.previousDateLabel ? [['Previous schedule', `${ctx.previousDateLabel} · ${ctx.previousTimeLabel || ''}`] as [string, string]] : []),
      ['New date', dateLabel],
      ['New time', timeLabel],
      ...(ctx.reason ? [['Note', ctx.reason] as [string, string]] : []),
    ]
    const text = [
      `Hello,`,
      '',
      `Your Helpamart mentorship session (${serviceTitle}) has moved to ${dateLabel} · ${timeLabel}.`,
      ...(meetUrl ? [`Google Meet: ${meetUrl}`] : []),
      'Helpamart · https://helpamart.com/dashboard/bookings',
    ].join('\n')
    return {
      subject,
      text,
      html: conciergeEmailShell({
        eyebrow: 'RESCHEDULED',
        heading: 'Your session timing was updated',
        greeting: `Hello, please note the updated date and time for your 1:1 session.`,
        refLabel,
        bodyHtml: `${detailRowsTable(rows)}${meetUrl ? `<p style="font-size:13.5px;"><strong>Google Meet:</strong> <a href="${esc(meetUrl)}" style="color:#501C2B;">${esc(meetUrl)}</a></p>` : ''}`,
        ctaLabel: 'View Updated Booking',
        ctaUrl: 'https://helpamart.com/dashboard/bookings',
      }),
    }
  }

  if (kind === 'concierge_booking_cancelled') {
    const subject = sanitizeHeaderValue(`Cancelled: ${serviceTitle} (${dateLabel})`, 160)
    const text = [
      'Hello,',
      '',
      `The scheduled Helpamart session (${serviceTitle} on ${dateLabel} · ${timeLabel}) has been cancelled.`,
      ...(ctx.reason ? [`Reason: ${ctx.reason}`] : []),
      'Browse upcoming availability: https://helpamart.com/find-mentor',
    ].join('\n')
    return {
      subject,
      text,
      html: conciergeEmailShell({
        eyebrow: 'CANCELLED',
        heading: 'Session cancelled',
        greeting: `Hello, this scheduled mentorship session has been cancelled and removed from the calendar.`,
        refLabel,
        bodyHtml: detailRowsTable([
          ['Session', serviceTitle],
          ['Original date', dateLabel],
          ['Original time', timeLabel],
          ...(ctx.reason ? [['Note', ctx.reason] as [string, string]] : []),
        ]),
        ctaLabel: 'Explore Mentors',
        ctaUrl: 'https://helpamart.com/find-mentor',
      }),
    }
  }

  // concierge_reminder_24h or concierge_reminder_1h preview
  const isOneHour = kind === 'concierge_reminder_1h'
  const subject = isOneHour
    ? 'Reminder: Your Helpamart session begins in 1 hour'
    : 'Reminder: Your mentorship session is tomorrow'
  const text = `${subject}\n${serviceTitle} with ${mentorName}\n${dateLabel} · ${timeLabel}${meetUrl ? `\nGoogle Meet: ${meetUrl}` : ''}`
  return {
    subject,
    text,
    html: conciergeEmailShell({
      eyebrow: isOneHour ? '1-HOUR REMINDER' : '24-HOUR REMINDER',
      heading: isOneHour ? 'Starting in 1 hour' : 'Your session is tomorrow',
      greeting: `Hi <strong>${esc(menteeName)}</strong>, your session with <strong>${esc(mentorName)}</strong> is coming up.`,
      refLabel,
      bodyHtml: detailRowsTable([
        ['Session', serviceTitle],
        ['Date', dateLabel],
        ['Time', timeLabel],
        ['Fee', 'Complimentary (₹0)'],
      ]),
      ...(meetUrl ? { ctaLabel: 'Join Google Meet', ctaUrl: meetUrl } : {}),
    }),
  }
}

function fmtTzDate(iso: string, tz: string) {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: tz || 'Asia/Kolkata',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(iso))
  } catch {
    return iso.slice(0, 10)
  }
}

function fmtTzTime(isoStart: string, isoEnd: string, tz: string) {
  const zone = tz === 'Asia/Calcutta' ? 'Asia/Kolkata' : tz || 'Asia/Kolkata'
  const opts: Intl.DateTimeFormatOptions = {
    timeZone: zone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }
  try {
    const start = new Intl.DateTimeFormat('en-IN', opts).format(new Date(isoStart))
    const end = new Intl.DateTimeFormat('en-IN', opts).format(new Date(isoEnd))
    return `${start} – ${end} ${zone === 'Asia/Kolkata' ? 'IST' : zone}`
  } catch {
    return `${isoStart.slice(11, 16)} – ${isoEnd.slice(11, 16)}`
  }
}

function calendarAddUrl(opts: {
  title: string
  startAt: string
  endAt: string
  timezone: string
  meetUrl?: string | null
}): string | null {
  if (!safeHttps(opts.meetUrl)) return null
  const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: opts.title,
    dates: `${stamp(opts.startAt)}/${stamp(opts.endAt)}`,
    details: `Join Google Meet: ${opts.meetUrl}\nHelpamart Mentorship`,
    location: opts.meetUrl!,
    ctz: opts.timezone || 'Asia/Kolkata',
  })
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

export async function sendConciergeBookingNotifications(
  db: SupabaseClient,
  opts: {
    bookingId: string
    mentorName: string
    mentorRole?: string
    mentorEmail: string | null
    menteeName: string
    menteeEmail: string | null
    serviceTitle: string
    startAt: string
    endAt: string
    timezone: string
    meetUrl: string
    discussionTopic?: string | null
    sessionLanguage?: string | null
    notes?: string | null
  },
): Promise<{ mentorSent: boolean; learnerSent: boolean }> {
  const shortRef = `HM-${opts.bookingId.slice(0, 8).toUpperCase()}`
  const dateLabel = fmtTzDate(opts.startAt, opts.timezone)
  const timeLabel = fmtTzTime(opts.startAt, opts.endAt, opts.timezone)
  const calUrl = calendarAddUrl({
    title: `Helpamart | 1:1 Mentorship with ${opts.mentorName}`,
    startAt: opts.startAt,
    endAt: opts.endAt,
    timezone: opts.timezone,
    meetUrl: opts.meetUrl,
  })

  const tasks: Promise<{ role: 'mentor' | 'learner'; sent: boolean }>[] = []

  if (opts.mentorEmail && isSafeEmailAddress(opts.mentorEmail)) {
    const mail = buildConciergeEmailPreview('concierge_booking_mentor', {
      mentorName: opts.mentorName,
      mentorRole: opts.mentorRole,
      menteeName: opts.menteeName,
      serviceTitle: opts.serviceTitle,
      discussionTopic: opts.discussionTopic,
      sessionLanguage: opts.sessionLanguage,
      notes: opts.notes,
      dateLabel,
      timeLabel,
      meetUrl: opts.meetUrl,
      calendarUrl: calUrl,
      bookingRef: shortRef,
    })
    tasks.push(
      sendEmailSafe({
        referenceId: opts.bookingId,
        kind: 'concierge_booking_mentor',
        idempotencyKey: `concierge_booking_mentor:${opts.bookingId}`,
        to: opts.mentorEmail.trim().toLowerCase(),
        replyTo: 'hello@helpamart.com',
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        db,
      }).then(res => ({ role: 'mentor', sent: res.sent })),
    )
  }

  if (opts.menteeEmail && isSafeEmailAddress(opts.menteeEmail)) {
    const mail = buildConciergeEmailPreview('concierge_booking_learner', {
      mentorName: opts.mentorName,
      mentorRole: opts.mentorRole,
      menteeName: opts.menteeName,
      serviceTitle: opts.serviceTitle,
      discussionTopic: opts.discussionTopic,
      sessionLanguage: opts.sessionLanguage,
      dateLabel,
      timeLabel,
      meetUrl: opts.meetUrl,
      calendarUrl: calUrl,
      bookingRef: shortRef,
    })
    tasks.push(
      sendEmailSafe({
        referenceId: opts.bookingId,
        kind: 'concierge_booking_learner',
        idempotencyKey: `concierge_booking_learner:${opts.bookingId}`,
        to: opts.menteeEmail.trim().toLowerCase(),
        replyTo: 'hello@helpamart.com',
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        db,
      }).then(res => ({ role: 'learner', sent: res.sent })),
    )
  }

  const settled = await Promise.all(tasks)
  return {
    mentorSent: settled.some(s => s.role === 'mentor' && s.sent),
    learnerSent: settled.some(s => s.role === 'learner' && s.sent),
  }
}

export async function sendConciergeBookingChangeNotifications(
  db: SupabaseClient,
  opts: {
    mode: 'rescheduled' | 'cancelled'
    bookingId: string
    mentorName: string
    mentorEmail: string | null
    menteeName: string
    menteeEmail: string | null
    serviceTitle: string
    startAt: string
    endAt: string
    timezone: string
    previousStartAt?: string | null
    previousEndAt?: string | null
    meetUrl?: string | null
    reason?: string | null
  },
): Promise<{ sentCount: number }> {
  const shortRef = `HM-${opts.bookingId.slice(0, 8).toUpperCase()}`
  const template: ConciergeEmailTemplateKey =
    opts.mode === 'rescheduled' ? 'concierge_booking_rescheduled' : 'concierge_booking_cancelled'
  const mail = buildConciergeEmailPreview(template, {
    mentorName: opts.mentorName,
    menteeName: opts.menteeName,
    serviceTitle: opts.serviceTitle,
    dateLabel: fmtTzDate(opts.startAt, opts.timezone),
    timeLabel: fmtTzTime(opts.startAt, opts.endAt, opts.timezone),
    previousDateLabel: opts.previousStartAt ? fmtTzDate(opts.previousStartAt, opts.timezone) : undefined,
    previousTimeLabel:
      opts.previousStartAt && opts.previousEndAt
        ? fmtTzTime(opts.previousStartAt, opts.previousEndAt, opts.timezone)
        : undefined,
    meetUrl: opts.meetUrl,
    reason: opts.reason,
    bookingRef: shortRef,
  })

  const recipients = [opts.menteeEmail, opts.mentorEmail].filter(
    (e): e is string => typeof e === 'string' && isSafeEmailAddress(e),
  )
  const unique = [...new Set(recipients.map(e => e.trim().toLowerCase()))]
  const stamp = Date.now()
  let sentCount = 0
  for (const to of unique) {
    const res = await sendEmailSafe({
      referenceId: opts.bookingId,
      kind: template,
      idempotencyKey: `${template}:${opts.bookingId}:${stamp}:${to}`,
      to,
      replyTo: 'hello@helpamart.com',
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      db,
    })
    if (res.sent) sentCount += 1
  }
  return { sentCount }
}
