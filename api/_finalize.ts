import { successfulPayment } from './_cashfree.js'
import type { SupabaseClient } from '@supabase/supabase-js'
import { isSafeEmailAddress, resolveFromAddress, sendEmailSafe } from './_emailService.js'
import { calculateRevenueSplit, formatInr } from '../src/lib/revenue.js'
import {
  GoogleMeetError,
  MEET_CALENDAR_SCOPE,
  createGoogleMeetRoomWithRecovery,
  ensureMeetSpaceOpenAccess,
  getGoogleAccessToken,
  isValidMeetUrl,
  resolveCentralMeetCredentials,
} from './_googleMeet.js'
import { CalendarApiError, upsertBookingCalendarEvent } from './_googleCalendar.js'
import { enqueueBookingReminders } from './_reminders.js'
import { sendConciergeBookingNotifications } from './_conciergeEmails.js'

function escapeText(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

function fmt(iso: string, tz: string, opts: Intl.DateTimeFormatOptions) {
  try {
    return new Intl.DateTimeFormat('en-IN', { timeZone: tz, ...opts }).format(new Date(iso))
  } catch {
    return iso.slice(0, 16)
  }
}

function displayTzLabel(tz: string) {
  return tz === 'Asia/Kolkata' || tz === 'Asia/Calcutta' ? 'IST (UTC+05:30)' : tz
}

function toGoogleCalendarLink(opts: {
  title: string
  startAt: string
  endAt: string
  timezone: string
  meetUrl: string
}) {
  const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: opts.title,
    dates: `${stamp(opts.startAt)}/${stamp(opts.endAt)}`,
    details: `Join Google Meet: ${opts.meetUrl}\nHelpamart mentorship session — https://helpamart.com/dashboard/bookings`,
    location: opts.meetUrl,
    ctz: opts.timezone || 'Asia/Kolkata',
  })
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

function safeHttpsPhoto(url: string | null | undefined) {
  if (typeof url !== 'string') return null
  const trimmed = url.trim()
  return trimmed.startsWith('https://') ? trimmed : null
}

function renderBookingEmailShell(opts: {
  eyebrow: string
  heading: string
  greeting: string
  mentorName: string
  mentorPhoto?: string | null
  shortRef: string
  rows: [string, string][]
  meetUrl: string
  calendarUrl: string
  agendaNotes?: string | null
  ctaLabel: string
  ctaUrl: string
}) {
  const photo = safeHttpsPhoto(opts.mentorPhoto)
  const avatar = photo
    ? `<img src="${escapeText(photo)}" alt="${escapeText(opts.mentorName)}" width="48" height="48" style="width:48px;height:48px;border-radius:12px;object-fit:cover;object-position:top;display:block;border:1px solid #E5E2D9;" />`
    : `<div style="width:48px;height:48px;border-radius:12px;background:#EAE7F8;color:#151515;font-weight:700;font-size:18px;line-height:48px;text-align:center;">${escapeText(opts.mentorName.slice(0, 1) || 'M')}</div>`
  const rowsHtml = opts.rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:8px 0;color:#60665F;font-size:13px;width:132px;border-bottom:1px solid #EFECE4;">${escapeText(label)}</td><td style="padding:8px 0;color:#151515;font-size:13px;font-weight:600;border-bottom:1px solid #EFECE4;">${escapeText(value)}</td></tr>`,
    )
    .join('')
  const notesBlock = opts.agendaNotes?.trim()
    ? `<div style="margin:18px 0;padding:16px;background:#FAF7F0;border:1px solid #E5E2D9;border-radius:12px;">
        <p style="margin:0 0 6px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.12em;color:#60665F;">Learner&apos;s Session Agenda</p>
        <p style="margin:0;font-size:13px;color:#151515;white-space:pre-line;">${escapeText(opts.agendaNotes.trim())}</p>
      </div>`
    : ''

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
  <body style="margin:0;padding:24px;background:#FAF7F0;color:#151515;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,sans-serif;line-height:1.6;">
    <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E5E2D9;border-radius:20px;padding:32px;">
      <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #E5E2D9;padding-bottom:18px;margin-bottom:24px;">
        <div>
          <span style="display:inline-block;background:#151515;color:#C9EE8B;font-weight:800;font-size:11px;letter-spacing:.08em;padding:4px 8px;border-radius:7px;margin-right:8px;">HM</span>
          <strong style="font-size:16px;letter-spacing:-.01em;color:#151515;">HELPAMART</strong>
        </div>
        <span style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;color:#263D31;background:#FAF7F0;border:1px solid #E5E2D9;padding:4px 10px;border-radius:999px;">${escapeText(opts.shortRef)}</span>
      </div>
      <p style="margin:0 0 6px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.14em;color:#263D31;">${escapeText(opts.eyebrow)}</p>
      <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;letter-spacing:-.02em;color:#151515;">${escapeText(opts.heading)}</h1>
      <p style="margin:0 0 20px;font-size:14px;color:#4C514B;">${opts.greeting}</p>
      <table style="width:100%;border-collapse:collapse;margin:0 0 20px;background:#FAF7F0;border:1px solid #E5E2D9;border-radius:14px;">
        <tr>
          <td style="padding:14px 16px;width:48px;vertical-align:middle;">${avatar}</td>
          <td style="padding:14px 16px 14px 0;vertical-align:middle;">
            <p style="margin:0;font-size:15px;font-weight:700;color:#151515;">${escapeText(opts.mentorName)}</p>
            <p style="margin:2px 0 0;font-size:12px;color:#60665F;">1:1 Mentorship on Helpamart</p>
          </td>
        </tr>
      </table>
      <table style="width:100%;border-collapse:collapse;margin:0 0 20px;">${rowsHtml}</table>
      ${notesBlock}
      <div style="margin:22px 0;padding:20px;background:#151515;border-radius:16px;color:#FFFFFF;">
        <p style="margin:0 0 6px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.14em;color:#C9EE8B;">Google Meet Session Room</p>
        <p style="margin:0 0 16px;font-size:13px;color:#E5E5DF;">Join directly at your scheduled time using the verified meeting link below.</p>
        <a href="${escapeText(opts.meetUrl)}" style="display:inline-block;padding:12px 22px;background:#C9EE8B;color:#151515;text-decoration:none;border-radius:999px;font-weight:700;font-size:13px;">Join Google Meet</a>
        <a href="${escapeText(opts.calendarUrl)}" style="display:inline-block;padding:11px 18px;margin-left:8px;border:1px solid rgba(255,255,255,0.28);color:#FFFFFF;text-decoration:none;border-radius:999px;font-weight:600;font-size:12px;">Add to Calendar</a>
        <p style="margin:14px 0 0;font-size:11px;color:#D4D4CC;word-break:break-all;">Direct link: <a href="${escapeText(opts.meetUrl)}" style="color:#C9EE8B;">${escapeText(opts.meetUrl)}</a></p>
      </div>
      <p style="margin:20px 0 0;font-size:13px;"><a href="${escapeText(opts.ctaUrl)}" style="color:#151515;font-weight:700;text-decoration:underline;">${escapeText(opts.ctaLabel)}</a></p>
      <div style="margin-top:28px;padding-top:16px;border-top:1px solid #E5E2D9;font-size:12px;color:#60665F;">
        Need help? Reply to this email or write to <a href="mailto:hello@helpamart.com" style="color:#151515;font-weight:600;text-decoration:none;">hello@helpamart.com</a>.<br/>
        Helpamart · Learn. Grow. Belong. · <a href="https://helpamart.com" style="color:#60665F;text-decoration:none;">helpamart.com</a>
      </div>
    </div>
  </body></html>`
}

// ─── Helper to send MENTOR booking email (awaitable, returns result) ─────────
async function sendMentorBookingEmail(db: SupabaseClient, opts: {
  bookingId: string
  mentorName: string
  mentorPhoto?: string | null
  mentorEmail: string | null
  menteeName: string
  menteeEmail: string | null
  serviceTitle: string
  startAt: string
  endAt: string
  timezone: string
  priceCents: number
  meetUrl: string
  notes?: string | null
  calendarStatus?: string | null
}): Promise<{ success: boolean; error?: string }> {
  if (!opts.mentorEmail) {
    console.log('[FINALIZE] mentor_email=SKIPPED (no email)')
    return { success: false, error: 'no_email' }
  }

  // Validate Meet URL
  if (!opts.meetUrl || !opts.meetUrl.startsWith('https://meet.google.com/')) {
    console.error('[FINALIZE] mentor_email=FAILED (invalid meet URL)')
    return { success: false, error: 'invalid_meet_url' }
  }

  const displayTz = opts.timezone === 'UTC' ? 'Asia/Kolkata' : (opts.timezone || 'Asia/Kolkata')
  const tzLabel = displayTzLabel(displayTz)
  const dateStr = fmt(opts.startAt, displayTz, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
  const startTime = fmt(opts.startAt, displayTz, { hour: '2-digit', minute: '2-digit', hour12: true })
  const endTime = fmt(opts.endAt, displayTz, { hour: '2-digit', minute: '2-digit', hour12: true })
  const priceDisplay = formatInr(opts.priceCents)
  const shortRef = `HM-${opts.bookingId.slice(0, 8).toUpperCase()}`
  const split = opts.priceCents > 0 ? calculateRevenueSplit(opts.priceCents) : null
  const calendarUrl = toGoogleCalendarLink({
    title: `Helpamart | 1:1 Mentorship with ${opts.menteeName}`,
    startAt: opts.startAt,
    endAt: opts.endAt,
    timezone: displayTz,
    meetUrl: opts.meetUrl,
  })

  const html = renderBookingEmailShell({
    eyebrow: 'New Mentorship Session',
    heading: 'You have a new mentorship session',
    greeting: `Hello <strong>${escapeText(opts.mentorName)}</strong>, <strong>${escapeText(opts.menteeName)}</strong> has confirmed a paid session with you.`,
    mentorName: opts.mentorName,
    mentorPhoto: opts.mentorPhoto,
    shortRef,
    rows: [
      ['Session', opts.serviceTitle],
      ['Learner', opts.menteeName],
      ['Date', dateStr],
      ['Time', `${startTime} – ${endTime} (${tzLabel})`],
      ['Gross Fee', priceDisplay],
      ...(split ? [['Your 70% Share', `${formatInr(split.mentorShareCents)} (pending payout)`] as [string, string]] : []),
    ],
    meetUrl: opts.meetUrl,
    calendarUrl,
    agendaNotes: opts.notes,
    ctaLabel: 'Open Mentor Dashboard →',
    ctaUrl: 'https://helpamart.com/mentor-dashboard/bookings',
  })

  const ownerEmail =
    process.env.CONTACT_NOTIFICATION_EMAIL ||
    process.env.ADMIN_NOTIFICATION_EMAIL ||
    'ourhelpatrust10@gmail.com'
  const text = [
    `Hello ${opts.mentorName},`,
    '',
    `You have a new mentorship session confirmed on Helpamart: ${opts.serviceTitle}`,
    `Learner: ${opts.menteeName}`,
    `Date: ${dateStr}`,
    `Time: ${startTime} – ${endTime} (${tzLabel})`,
    `Gross Amount: ${priceDisplay}`,
    ...(split ? [`Your 70% share (pending): ${formatInr(split.mentorShareCents)}`] : []),
    ...(opts.notes?.trim() ? [`Learner agenda: ${opts.notes.trim()}`] : []),
    `Booking Reference: ${shortRef}`,
    `Google Meet: ${opts.meetUrl}`,
    `Add to Calendar: ${calendarUrl}`,
    'Dashboard: https://helpamart.com/mentor-dashboard/bookings',
    'Support: hello@helpamart.com',
  ].join('\n')

  const result = await sendEmailSafe({
    referenceId: opts.bookingId,
    kind: 'booking_mentor',
    idempotencyKey: `booking_mentor:${opts.bookingId}`,
    from: resolveFromAddress('Helpamart'),
    replyTo: 'hello@helpamart.com',
    to: opts.mentorEmail,
    subject: 'You have a new mentorship booking — Helpamart',
    html,
    text,
    maxRetries: 1,
    db,
  })
  if (isSafeEmailAddress(ownerEmail)) {
    const ownerSubject = `Booking confirmed ${shortRef} — ${priceDisplay}`
    const ownerText = [
      `Booking Reference: ${shortRef}`,
      `Internal ID: ${opts.bookingId}`,
      `Mentor: ${opts.mentorName}`,
      `Learner: ${opts.menteeName}`,
      `Session: ${opts.serviceTitle}`,
      `Date: ${dateStr} · ${startTime} – ${endTime} (${tzLabel})`,
      `Verified Payment: ${priceDisplay}`,
      ...(split
        ? [
            `Mentor Allocation (70%): ${formatInr(split.mentorShareCents)}`,
            `Helpamart Gross Share (30%): ${formatInr(split.platformShareCents)}`,
          ]
        : []),
      `Meeting Status: Ready (${opts.meetUrl})`,
      `Calendar Status: ${opts.calendarStatus || 'unknown'}`,
      `Mentor Email Status: ${result.sent ? 'sent' : (result.errorClass || 'queued_or_failed')}`,
      `Owner Inbox: ${ownerEmail}`,
    ].join('\n')
    await sendEmailSafe({
      referenceId: opts.bookingId,
      kind: 'booking_owner',
      idempotencyKey: `booking_owner:${opts.bookingId}`,
      from: resolveFromAddress('Helpamart'),
      replyTo: 'hello@helpamart.com',
      to: ownerEmail,
      subject: ownerSubject,
      text: ownerText,
      maxRetries: 1,
      db,
    }).catch(() => undefined)
  }
  if (result.sent) {
    console.log('[FINALIZE] mentor_email=SENT')
    return { success: true }
  }
  console.error(`[FINALIZE] mentor_email=FAILED (${result.errorClass || 'error'})`)
  return { success: false, error: result.errorClass || 'delivery_failed' }
}

// ─── Helper to send MENTEE booking email (awaitable, returns result) ─────────
async function sendMenteeBookingEmail(db: SupabaseClient, opts: {
  bookingId: string
  mentorName: string
  mentorPhoto?: string | null
  menteeName: string
  menteeEmail: string | null
  serviceTitle: string
  startAt: string
  endAt: string
  timezone: string
  priceCents: number
  meetUrl: string
}): Promise<{ success: boolean; error?: string }> {
  if (!opts.menteeEmail) {
    console.log('[FINALIZE] mentee_email=SKIPPED (no email)')
    return { success: false, error: 'no_email' }
  }

  // Validate Meet URL
  if (!opts.meetUrl || !opts.meetUrl.startsWith('https://meet.google.com/')) {
    console.error('[FINALIZE] mentee_email=FAILED (invalid meet URL)')
    return { success: false, error: 'invalid_meet_url' }
  }

  const displayTz = opts.timezone === 'UTC' ? 'Asia/Kolkata' : (opts.timezone || 'Asia/Kolkata')
  const tzLabel = displayTzLabel(displayTz)
  const dateStr = fmt(opts.startAt, displayTz, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
  const startTime = fmt(opts.startAt, displayTz, { hour: '2-digit', minute: '2-digit', hour12: true })
  const endTime = fmt(opts.endAt, displayTz, { hour: '2-digit', minute: '2-digit', hour12: true })
  const priceDisplay = formatInr(opts.priceCents)
  const shortRef = `HM-${opts.bookingId.slice(0, 8).toUpperCase()}`
  const firstName = opts.menteeName.trim().split(/\s+/)[0] || opts.menteeName
  const calendarUrl = toGoogleCalendarLink({
    title: `Helpamart | 1:1 Mentorship with ${opts.mentorName}`,
    startAt: opts.startAt,
    endAt: opts.endAt,
    timezone: displayTz,
    meetUrl: opts.meetUrl,
  })

  const html = renderBookingEmailShell({
    eyebrow: 'Session Confirmed',
    heading: `You're booked, ${firstName}`,
    greeting: `Your 1:1 mentorship conversation with <strong>${escapeText(opts.mentorName)}</strong> is confirmed and ready.`,
    mentorName: opts.mentorName,
    mentorPhoto: opts.mentorPhoto,
    shortRef,
    rows: [
      ['Session', opts.serviceTitle],
      ['Mentor', opts.mentorName],
      ['Date', dateStr],
      ['Time', `${startTime} – ${endTime} (${tzLabel})`],
      ['Amount Paid', priceDisplay],
    ],
    meetUrl: opts.meetUrl,
    calendarUrl,
    ctaLabel: 'View My Bookings →',
    ctaUrl: 'https://helpamart.com/dashboard/bookings',
  })

  const text = [
    `Hi ${firstName},`,
    '',
    `Your mentorship session with ${opts.mentorName} is confirmed.`,
    `Session: ${opts.serviceTitle}`,
    `Date: ${dateStr}`,
    `Time: ${startTime} – ${endTime} (${tzLabel})`,
    `Amount Paid: ${priceDisplay}`,
    `Booking Reference: ${shortRef}`,
    `Google Meet: ${opts.meetUrl}`,
    `Add to Calendar: ${calendarUrl}`,
    'Manage booking: https://helpamart.com/dashboard/bookings',
    'Support: hello@helpamart.com',
  ].join('\n')

  const result = await sendEmailSafe({
    referenceId: opts.bookingId,
    kind: 'booking_mentee',
    idempotencyKey: `booking_mentee:${opts.bookingId}`,
    from: resolveFromAddress('Helpamart'),
    replyTo: 'hello@helpamart.com',
    to: opts.menteeEmail,
    subject: "You're booked! Your Helpamart mentorship is confirmed",
    html,
    text,
    maxRetries: 1,
    db,
  })
  if (result.sent) {
    console.log('[FINALIZE] mentee_email=SENT')
    return { success: true }
  }
  console.error(`[FINALIZE] mentee_email=FAILED (${result.errorClass || 'error'})`)
  return { success: false, error: result.errorClass || 'delivery_failed' }
}

// ─── Main handler ─────────────────────────────────────────────────────────────
export async function finalize(
  db: SupabaseClient,
  userId: string | null,
  bookingId: string,
  requestId: string,
  opts: { allowAdminRetry?: boolean } = {},
) {
  let booking: any = null
  const richBooking = db
    .from('hm_bookings')
    .select(
      'id,mentee_id,mentor_id,service_id,mentor_email,student_email,service_title,start_at,end_at,timezone,price_cents,payment_status,status,meet_link,calendar_event_id,calendar_status,notes,session_language,cashfree_order_id,cashfree_payment_id,payment_provider,currency,is_complimentary,discussion_topic',
    )
    .eq('id', bookingId)
  const { data: richRow, error: richErr } = await (opts.allowAdminRetry
    ? richBooking.maybeSingle()
    : richBooking.eq('mentee_id', userId || '').maybeSingle())

  if (richErr && ['42703', 'PGRST204'].includes(String(richErr.code || ''))) {
    const legacyBooking = db
      .from('hm_bookings')
      .select(
        'id,mentee_id,mentor_id,service_id,mentor_email,student_email,service_title,start_at,end_at,timezone,price_cents,payment_status,status,meet_link,calendar_event_id,calendar_status,notes,session_language,cashfree_order_id,cashfree_payment_id,payment_provider,currency',
      )
      .eq('id', bookingId)
    const { data: legacyRow, error: legacyErr } = await (opts.allowAdminRetry
      ? legacyBooking.maybeSingle()
      : legacyBooking.eq('mentee_id', userId || '').maybeSingle())
    if (legacyErr) throw legacyErr
    booking = legacyRow ? { ...legacyRow, is_complimentary: false, discussion_topic: null } : null
  } else {
    if (richErr) throw richErr
    booking = richRow
  }

  if (!booking) throw Error('Unavailable')
  const isComplimentary =
    booking.is_complimentary === true &&
    booking.payment_provider === 'complimentary' &&
    booking.payment_status === 'not_required' &&
    booking.price_cents === 0

  const validStates = isComplimentary
    ? ['reserved', 'confirmed', 'pending', 'paid_pending_meeting']
    : ['confirmed', 'pending', 'paid_pending_meeting']
  if (!validStates.includes(booking.status)) throw Error('Unavailable')
  const ownerId = booking.mentee_id
  if (!isComplimentary && booking.payment_status !== 'completed') throw Error('Unverified')

  let mentor: any = null
  const richMentor = await db
    .from('hm_mentors')
    .select('name,role,user_id,photo_url,management_mode,complimentary_enabled')
    .eq('id', booking.mentor_id)
    .maybeSingle()
  if (richMentor.error && ['42703', 'PGRST204'].includes(String(richMentor.error.code || ''))) {
    const legacyMentor = await db
      .from('hm_mentors')
      .select('name,role,user_id,photo_url')
      .eq('id', booking.mentor_id)
      .maybeSingle()
    if (legacyMentor.error || !legacyMentor.data) throw Error('Mentor lookup failed')
    mentor = { ...legacyMentor.data, management_mode: 'self_service', complimentary_enabled: false }
  } else {
    if (richMentor.error || !richMentor.data) throw Error('Mentor lookup failed')
    mentor = richMentor.data
  }
  const mentorName = mentor?.name || 'Mentor'
  const mentorPhoto = mentor?.photo_url || null
  let effectiveMentorEmail: string | null = booking.mentor_email || null
  if (!effectiveMentorEmail && mentor.management_mode === 'admin_managed') {
    const { data: metaEmail } = await db
      .from('hm_mentor_concierge_meta')
      .select('notification_email')
      .eq('mentor_id', booking.mentor_id)
      .maybeSingle()
    effectiveMentorEmail = metaEmail?.notification_email || null
  }
  const result = (meetUrl: string, calendarStatus: string | null = booking.calendar_status ?? null) => ({ booking: {
    id: bookingId, mentorName, startAt: booking.start_at, endAt: booking.end_at,
    meetUrl, meetLink: meetUrl, priceCents: booking.price_cents, currency: 'INR',
    status: 'confirmed', sessionLanguage: booking.session_language,
    calendarStatus,
  } })
  if (isValidMeetUrl(booking.meet_link) && booking.status === 'confirmed') return result(booking.meet_link)
  if (Date.parse(booking.start_at) <= Date.now()) throw Error('Past booking')

  if (isComplimentary) {
    const { data: svcCheck } = await db
      .from('hm_mentor_services')
      .select('id,is_complimentary,price_cents')
      .eq('id', booking.service_id)
      .eq('mentor_id', booking.mentor_id)
      .eq('active', true)
      .maybeSingle()
    if (!mentor.complimentary_enabled || !svcCheck?.is_complimentary || svcCheck.price_cents !== 0) {
      throw Error('Complimentary verification failed')
    }
  } else {
    // Verify payment with Cashfree before finalizing paid bookings
    if (booking.payment_provider !== 'cashfree' || !booking.cashfree_order_id || !booking.cashfree_payment_id)
      throw Error('Payment verification required')
    const paid = await successfulPayment(booking.cashfree_order_id, booking.price_cents, booking.currency)
    if (!paid || String(paid.cf_payment_id) !== booking.cashfree_payment_id) throw Error('Payment verification required')
  }
  const claim = crypto.randomUUID()
  const { data: winner, error: lockError } = await db.from('hm_bookings')
    .update({ meet_claim: claim, meet_claimed_at: new Date().toISOString() })
    .eq('id', bookingId).eq('payment_status', booking.payment_status).eq('status', booking.status)
    .is('meet_link', null).is('meet_claim', null).select('id').maybeSingle()
  if (lockError || !winner) throw Error('Already processing')
  let meetUrl = ''
  let spaceName: string | null = null
  let calendarEventId: string | null = booking.calendar_event_id ?? null
  let calendarStatus: string | null = booking.calendar_status ?? null
  let created = false
  try {
    const credentials = await resolveCentralMeetCredentials(db, { requestId })
    if (credentials.ok === false) throw Error(credentials.code)
    const tokenInfo = await getGoogleAccessToken(credentials.credentials, db, { requestId, forceRefresh: false })
    const scopes = tokenInfo.grantedScope ? tokenInfo.grantedScope.split(/\s+/) : []
    const canUseCalendar = scopes.includes(MEET_CALENDAR_SCOPE) && !!effectiveMentorEmail && !!booking.student_email
    let fallbackReason: string | null = null
    if (canUseCalendar) {
      try {
        const { data: studentProfile } = await db.from('hm_profiles').select('full_name').eq('id', ownerId).maybeSingle()
        const cal = await upsertBookingCalendarEvent(
          tokenInfo.accessToken,
          {
            bookingId,
            serviceTitle: booking.service_title || '1:1 Mentorship Session',
            mentorName,
            mentorEmail: effectiveMentorEmail!,
            studentName: studentProfile?.full_name || 'Student',
            studentEmail: booking.student_email!,
            startAt: booking.start_at,
            endAt: booking.end_at,
            timezone: booking.timezone,
            notes: booking.notes || null,
            sessionLanguage: booking.session_language || null,
            discussionTopic: booking.discussion_topic || null,
            hideGuestEmails: true,
          },
          { requestId },
        )
        calendarEventId = cal.eventId
        if (cal.conferenceStatus !== 'ready' || !cal.meetUrl) {
          calendarStatus = cal.conferenceStatus === 'pending' ? 'conference_pending' : 'conference_failed'
          await db.from('hm_bookings').update({
            calendar_event_id: calendarEventId,
            calendar_status: calendarStatus,
            meet_claim: null,
            meet_claimed_at: null,
            updated_at: new Date().toISOString(),
          }).eq('id', bookingId).eq('meet_claim', claim)
          throw new Error(calendarStatus === 'conference_pending' ? 'MEET_PENDING' : 'MEET_CONFERENCE_FAILED')
        }
        created = true
        meetUrl = cal.meetUrl
        calendarStatus = 'created'
        const openAccess = await ensureMeetSpaceOpenAccess(tokenInfo.accessToken, meetUrl, { requestId })
        if (openAccess.spaceName) spaceName = openAccess.spaceName
      } catch (calErr) {
        if (calErr instanceof CalendarApiError && (calErr.apiDisabled || calErr.status === 403)) {
          console.warn(
            `[FINALIZE] req=${requestId} Calendar API unavailable (${calErr.reason}); using Meet v2 space creation`,
          )
          fallbackReason = calErr.apiDisabled ? 'calendar_api_disabled' : 'calendar_permission_denied'
        } else {
          throw calErr
        }
      }
    }
    if (!meetUrl) {
      const room = await createGoogleMeetRoomWithRecovery(credentials.credentials, db, { requestId })
      created = true
      meetUrl = room.meetingUri
      spaceName = room.spaceName || null
      calendarStatus = fallbackReason || 'scope_upgrade_required'
    }
    const { error: saveError } = await db.from('hm_bookings').update({
      meet_link: meetUrl,
      meet_space_name: spaceName,
      calendar_event_id: calendarEventId,
      calendar_status: calendarStatus,
      status: 'confirmed',
      meet_claim: null,
      meet_claimed_at: null,
      updated_at: new Date().toISOString(),
    }).eq('id', bookingId).eq('meet_claim', claim).eq('status', booking.status)
      .eq('payment_status', booking.payment_status).is('meet_link', null).select('id').single()
    if (saveError) throw saveError
  } catch (failure) {
    if (created || (failure instanceof GoogleMeetError && failure.uncertainCreation)) {
      console.error('[FINALIZE] space persistence requires reconciliation', { requestId })
      throw failure
    }
    const { error: releaseError } = await db.from('hm_bookings').update({
      meet_claim: null, meet_claimed_at: null,
      updated_at: new Date().toISOString(),
    }).eq('id', bookingId).eq('meet_claim', claim).is('meet_link', null)
    if (releaseError) console.error('[FINALIZE] claim recovery required', { requestId })
    throw failure
  }
  const isConcierge = isComplimentary || mentor.management_mode === 'admin_managed'
  if (isConcierge) {
    try {
      const { data: student } = await db.from('hm_profiles').select('full_name').eq('id', ownerId).maybeSingle()
      const menteeName = student?.full_name || 'Learner'
      await Promise.allSettled([
        sendConciergeBookingNotifications(db, {
          bookingId,
          mentorName,
          mentorRole: mentor.role || undefined,
          mentorEmail: effectiveMentorEmail || booking.mentor_email,
          menteeName,
          menteeEmail: booking.student_email,
          serviceTitle: booking.service_title || '1:1 Mentorship Session',
          startAt: booking.start_at,
          endAt: booking.end_at,
          timezone: booking.timezone,
          meetUrl,
          discussionTopic: booking.discussion_topic || null,
          sessionLanguage: booking.session_language || null,
          notes: booking.notes || null,
        }),
        enqueueBookingReminders(db, {
          bookingId,
          mentorName,
          mentorEmail: effectiveMentorEmail || booking.mentor_email,
          menteeName,
          menteeEmail: booking.student_email,
          serviceTitle: booking.service_title || '1:1 Mentorship Session',
          startAt: booking.start_at,
          endAt: booking.end_at,
          timezone: booking.timezone,
          meetUrl,
        }),
      ])
    } catch {
      console.error('[FINALIZE] concierge delivery failed', { requestId })
    }
    return result(meetUrl, calendarStatus)
  }
  if(process.env.HELPAMART_OPERATIONS==='enabled') return result(meetUrl, calendarStatus)
  try {
    const { data: student } = await db.from('hm_profiles').select('full_name').eq('id', ownerId).maybeSingle()
    const menteeName = student?.full_name || 'Student'
    const mentorEmail = booking.mentor_email
    const menteeEmail = booking.student_email
    const priceCents = booking.price_cents

    await Promise.allSettled([
      sendMentorBookingEmail(db, {
        bookingId,
        mentorName,
        mentorPhoto,
        mentorEmail: mentorEmail || booking.mentor_email,
        menteeName,
        menteeEmail,
        serviceTitle: booking.service_title || 'Mentorship Session',
        startAt: booking.start_at,
        endAt: booking.end_at,
        timezone: booking.timezone,
        priceCents,
        meetUrl,
        notes: booking.notes || null,
        calendarStatus,
      }),
      sendMenteeBookingEmail(db, {
        bookingId,
        mentorName,
        mentorPhoto,
        menteeName,
        menteeEmail,
        serviceTitle: booking.service_title || 'Mentorship Session',
        startAt: booking.start_at,
        endAt: booking.end_at,
        timezone: booking.timezone,
        priceCents,
        meetUrl,
      }),
      enqueueBookingReminders(db, {
        bookingId,
        mentorName,
        mentorEmail: mentorEmail || booking.mentor_email,
        menteeName,
        menteeEmail,
        serviceTitle: booking.service_title || 'Mentorship Session',
        startAt: booking.start_at,
        endAt: booking.end_at,
        timezone: booking.timezone,
        meetUrl,
      }),
    ])

    // The booking trigger writes both in-app notices in the confirmation transaction.
  } catch {
    console.error('[FINALIZE] delivery failed', { requestId })
  }
  return result(meetUrl, calendarStatus)
}
