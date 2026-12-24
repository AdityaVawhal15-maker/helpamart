import { successfulPayment } from './_cashfree.js'
import type { SupabaseClient } from '@supabase/supabase-js'
import { isSafeEmailAddress, resolveFromAddress, sendEmailSafe } from './_emailService.js'
import { calculateRevenueSplit, formatInr } from '../src/lib/revenue.js'
import {
  GoogleMeetError,
  MEET_CALENDAR_SCOPE,
  createGoogleMeetRoomWithRecovery,
  getGoogleAccessToken,
  isValidMeetUrl,
  resolveCentralMeetCredentials,
} from './_googleMeet.js'
import { upsertBookingCalendarEvent } from './_googleCalendar.js'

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

// ─── Helper to send MENTOR booking email (awaitable, returns result) ─────────
async function sendMentorBookingEmail(db: SupabaseClient, opts: {
  bookingId: string
  mentorName: string
  mentorEmail: string | null
  menteeName: string
  menteeEmail: string | null
  serviceTitle: string
  startAt: string
  endAt: string
  timezone: string
  priceCents: number
  meetUrl: string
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

  const dateStr = fmt(opts.startAt, opts.timezone, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
  const startTime = fmt(opts.startAt, opts.timezone, { hour: '2-digit', minute: '2-digit', hour12: true })
  const priceDisplay = `₹${Math.round(opts.priceCents / 100)}`

  const meetBlock = `
    <div style="margin:24px 0;padding:20px;background:#f4efe6;border-radius:12px;border-left:4px solid #B77A22;">
      <p style="margin:0 0 8px;font-weight:700;color:#071A35;font-size:16px;">Google Meet Video Call</p>
      <p style="margin:0 0 14px;color:#555;font-size:14px;">Your session will take place via Google Meet. Click below to join at your scheduled time:</p>
      <a href="${opts.meetUrl}" style="display:inline-block;padding:12px 24px;background:#071A35;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;font-size:14px;">Join Google Meet</a>
      <p style="margin:12px 0 0;font-size:13px;color:#666;word-break:break-all;">Direct Link: <a href="${opts.meetUrl}" style="color:#B77A22;">${opts.meetUrl}</a></p>
    </div>`

  const table = (rows: [string, string][]) => `
    <table style="width:100%;border-collapse:collapse;font-size:14px;">
      ${rows.map(([l, v]) => `<tr>
        <td style="padding:6px 0;color:#666;width:130px;">${l}</td>
        <td style="padding:6px 0;font-weight:600;color:#071A35;">${escapeText(v)}</td>
      </tr>`).join('')}
    </table>`

  function wrap(title: string, greeting: string, body: string) {
    return `<!DOCTYPE html><html><head><meta charset="utf-8"></head>
    <body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;line-height:1.6;color:#071A35;background:#FDFBF7;padding:24px;">
    <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;padding:32px;border:1px solid #e8e3d9;">
      <div style="border-bottom:2px solid #B77A22;padding-bottom:14px;margin-bottom:22px;">
        <h2 style="margin:0;color:#071A35;font-size:22px;">HELPAMART</h2>
        <p style="margin:3px 0 0;color:#B77A22;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;">${title}</p>
      </div>
      <p style="font-size:15px;margin-bottom:16px;">${greeting}</p>
      ${body}
      <p style="font-size:13px;color:#888;margin-top:28px;border-top:1px solid #e8e3d9;padding-top:14px;">
        HELPAMART — I am here for you · <a href="https://helpamart.com" style="color:#B77A22;text-decoration:none;">helpamart.com</a>
      </p>
    </div></body></html>`
  }

  const detailRows: [string, string][] = [
    ['Session', opts.serviceTitle],
    ['Date', dateStr],
    ['Time', `${startTime} (${opts.timezone})`],
    ['Amount', priceDisplay],
    ['Booking ID', opts.bookingId],
  ]

  const html = wrap(
    'New Session Booked',
    `Hello <strong>${escapeText(opts.mentorName)}</strong>, a new mentoring session has been booked with you.`,
    `<div style="background:#FDFBF7;border:1px solid #e8e3d9;border-radius:10px;padding:18px;margin:16px 0;">
      ${table([...detailRows, ['Student', `${opts.menteeName} (${opts.menteeEmail || 'N/A'})`]])}
     </div>
     ${meetBlock}
     <p style="font-size:14px;">View your sessions in your <a href="https://helpamart.com/mentor-dashboard/bookings" style="color:#B77A22;font-weight:600;">Mentor Dashboard →</a></p>`,
  )

  const ownerEmail =
    process.env.CONTACT_NOTIFICATION_EMAIL ||
    process.env.ADMIN_NOTIFICATION_EMAIL ||
    'ourhelpatrust10@gmail.com'
  const shortRef = `HM-${opts.bookingId.slice(0, 8).toUpperCase()}`
  const split = opts.priceCents > 0 ? calculateRevenueSplit(opts.priceCents) : null
  const text = [
    `Hello ${opts.mentorName},`,
    '',
    `New mentorship booking confirmed: ${opts.serviceTitle}`,
    `Student: ${opts.menteeName}`,
    `Date: ${dateStr}`,
    `Time: ${startTime} (${opts.timezone})`,
    `Gross Amount: ${priceDisplay}`,
    ...(split ? [`Your 70% share (pending): ${formatInr(split.mentorShareCents)}`] : []),
    `Booking Reference: ${shortRef}`,
    `Google Meet: ${opts.meetUrl}`,
    'Dashboard: https://helpamart.com/mentor-dashboard/bookings',
  ].join('\n')

  const result = await sendEmailSafe({
    referenceId: opts.bookingId,
    kind: 'booking_mentor',
    idempotencyKey: `booking_mentor:${opts.bookingId}`,
    from: resolveFromAddress('Helpamart'),
    replyTo: 'hello@helpamart.com',
    to: opts.mentorEmail,
    subject: `New mentorship booking | ${opts.menteeName}`,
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
      `Verified Payment: ${priceDisplay}`,
      ...(split
        ? [
            `Mentor Allocation (70%): ${formatInr(split.mentorShareCents)}`,
            `Helpamart Gross Share (30%): ${formatInr(split.platformShareCents)}`,
          ]
        : []),
      `Status: Confirmed (Meet ready)`,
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

  const dateStr = fmt(opts.startAt, opts.timezone, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
  const startTime = fmt(opts.startAt, opts.timezone, { hour: '2-digit', minute: '2-digit', hour12: true })
  const priceDisplay = `₹${Math.round(opts.priceCents / 100)}`

  const meetBlock = `
    <div style="margin:24px 0;padding:20px;background:#f4efe6;border-radius:12px;border-left:4px solid #B77A22;">
      <p style="margin:0 0 8px;font-weight:700;color:#071A35;font-size:16px;">Google Meet Video Call</p>
      <p style="margin:0 0 14px;color:#555;font-size:14px;">Your session will take place via Google Meet. Click below to join at your scheduled time:</p>
      <a href="${opts.meetUrl}" style="display:inline-block;padding:12px 24px;background:#071A35;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;font-size:14px;">Join Google Meet</a>
      <p style="margin:12px 0 0;font-size:13px;color:#666;word-break:break-all;">Direct Link: <a href="${opts.meetUrl}" style="color:#B77A22;">${opts.meetUrl}</a></p>
    </div>`

  const table = (rows: [string, string][]) => `
    <table style="width:100%;border-collapse:collapse;font-size:14px;">
      ${rows.map(([l, v]) => `<tr>
        <td style="padding:6px 0;color:#666;width:130px;">${l}</td>
        <td style="padding:6px 0;font-weight:600;color:#071A35;">${escapeText(v)}</td>
      </tr>`).join('')}
    </table>`

  function wrap(title: string, greeting: string, body: string) {
    return `<!DOCTYPE html><html><head><meta charset="utf-8"></head>
    <body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;line-height:1.6;color:#071A35;background:#FDFBF7;padding:24px;">
    <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;padding:32px;border:1px solid #e8e3d9;">
      <div style="border-bottom:2px solid #B77A22;padding-bottom:14px;margin-bottom:22px;">
        <h2 style="margin:0;color:#071A35;font-size:22px;">HELPAMART</h2>
        <p style="margin:3px 0 0;color:#B77A22;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;">${title}</p>
      </div>
      <p style="font-size:15px;margin-bottom:16px;">${greeting}</p>
      ${body}
      <p style="font-size:13px;color:#888;margin-top:28px;border-top:1px solid #e8e3d9;padding-top:14px;">
        HELPAMART — I am here for you · <a href="https://helpamart.com" style="color:#B77A22;text-decoration:none;">helpamart.com</a>
      </p>
    </div></body></html>`
  }

  const detailRows: [string, string][] = [
    ['Session', opts.serviceTitle],
    ['Date', dateStr],
    ['Time', `${startTime} (${opts.timezone})`],
    ['Amount', priceDisplay],
    ['Booking ID', opts.bookingId],
  ]

  const html = wrap(
    'Session Confirmed',
    `Hello <strong>${escapeText(opts.menteeName)}</strong>, your mentoring session with <strong>${escapeText(opts.mentorName)}</strong> is confirmed.`,
    `<div style="background:#FDFBF7;border:1px solid #e8e3d9;border-radius:10px;padding:18px;margin:16px 0;">
      ${table([...detailRows, ['Mentor', opts.mentorName]])}
     </div>
     ${meetBlock}
     <p style="font-size:14px;">View your sessions in <a href="https://helpamart.com/dashboard/bookings" style="color:#B77A22;font-weight:600;">My Bookings →</a></p>`,
  )

  const shortRef = `HM-${opts.bookingId.slice(0, 8).toUpperCase()}`
  const firstName = opts.menteeName.trim().split(/\s+/)[0] || opts.menteeName
  const text = [
    `Hi ${firstName},`,
    '',
    `Your session with ${opts.mentorName} is confirmed.`,
    `Session: ${opts.serviceTitle}`,
    `Date: ${dateStr}`,
    `Time: ${startTime} (${opts.timezone})`,
    `Amount Paid: ${priceDisplay}`,
    `Booking Reference: ${shortRef}`,
    `Google Meet: ${opts.meetUrl}`,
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
    subject: `Your Helpamart session is confirmed | ${shortRef}`,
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
  let bookingQuery = db.from('hm_bookings')
    .select('id,mentee_id,mentor_id,mentor_email,student_email,service_title,start_at,end_at,timezone,price_cents,payment_status,status,meet_link,calendar_event_id,calendar_status,notes,session_language,cashfree_order_id,cashfree_payment_id,payment_provider,currency')
    .eq('id', bookingId)
  if (!opts.allowAdminRetry) {
    if (!userId) throw Error('Unavailable')
    bookingQuery = bookingQuery.eq('mentee_id', userId)
  }
  const { data: booking, error } = await bookingQuery.maybeSingle()
  if (error) throw error
  if (!booking || !['confirmed','pending','paid_pending_meeting'].includes(booking.status)) throw Error('Unavailable')
  const ownerId = booking.mentee_id
  // Every booking must be paid — no free sessions
  if (booking.payment_status !== 'completed') throw Error('Unverified')
  const { data: mentor, error: mentorError } = await db.from('hm_mentors').select('name,user_id').eq('id', booking.mentor_id).maybeSingle()
  if (mentorError || !mentor) throw Error('Mentor lookup failed')
  const mentorName = mentor?.name || 'Mentor'
  const result = (meetUrl: string, calendarStatus: string | null = booking.calendar_status ?? null) => ({ booking: {
    id: bookingId, mentorName, startAt: booking.start_at, endAt: booking.end_at,
    meetUrl, meetLink: meetUrl, priceCents: booking.price_cents, currency: 'INR',
    status: 'confirmed', sessionLanguage: booking.session_language,
    calendarStatus,
  } })
  if (isValidMeetUrl(booking.meet_link) && booking.status === 'confirmed') return result(booking.meet_link)
  if (Date.parse(booking.start_at) <= Date.now()) throw Error('Past booking')
  // Verify payment with Cashfree before finalizing
  if (booking.payment_provider !== 'cashfree' || !booking.cashfree_order_id || !booking.cashfree_payment_id)
    throw Error('Payment verification required')
  const paid = await successfulPayment(booking.cashfree_order_id, booking.price_cents, booking.currency)
  if (!paid || String(paid.cf_payment_id) !== booking.cashfree_payment_id) throw Error('Payment verification required')
  const claim = crypto.randomUUID()
  const { data: winner, error: lockError } = await db.from('hm_bookings')
    .update({ meet_claim: claim, meet_claimed_at: new Date().toISOString() })
    .eq('id', bookingId).eq('payment_status', booking.payment_status).eq('status', booking.status)
    .is('meet_link', null).is('meet_claim', null).select('id').maybeSingle()
  if (lockError || !winner) throw Error('Already processing')
  let meetUrl: string
  let spaceName: string | null = null
  let calendarEventId: string | null = booking.calendar_event_id ?? null
  let calendarStatus: string | null = booking.calendar_status ?? null
  let created = false
  try {
    const credentials = await resolveCentralMeetCredentials(db, { requestId })
    if (credentials.ok === false) throw Error(credentials.code)
    const tokenInfo = await getGoogleAccessToken(credentials.credentials, db, { requestId, forceRefresh: false })
    const scopes = tokenInfo.grantedScope ? tokenInfo.grantedScope.split(/\s+/) : []
    const canUseCalendar = scopes.includes(MEET_CALENDAR_SCOPE) && !!booking.mentor_email && !!booking.student_email
    if (canUseCalendar) {
      const { data: studentProfile } = await db.from('hm_profiles').select('full_name').eq('id', ownerId).maybeSingle()
      const cal = await upsertBookingCalendarEvent(
        tokenInfo.accessToken,
        {
          bookingId,
          serviceTitle: booking.service_title || '1:1 Mentorship Session',
          mentorName,
          mentorEmail: booking.mentor_email!,
          studentName: studentProfile?.full_name || 'Student',
          studentEmail: booking.student_email!,
          startAt: booking.start_at,
          endAt: booking.end_at,
          timezone: booking.timezone,
          notes: booking.notes || null,
          sessionLanguage: booking.session_language || null,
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
    } else {
      const room = await createGoogleMeetRoomWithRecovery(credentials.credentials, db, { requestId })
      created = true
      meetUrl = room.meetingUri
      spaceName = room.spaceName || null
      calendarStatus = 'scope_upgrade_required'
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
        mentorEmail: mentorEmail || booking.mentor_email,
        menteeName,
        menteeEmail,
        serviceTitle: booking.service_title || 'Mentorship Session',
        startAt: booking.start_at,
        endAt: booking.end_at,
        timezone: booking.timezone,
        priceCents,
        meetUrl,
      }),
      sendMenteeBookingEmail(db, {
        bookingId,
        mentorName,
        menteeName,
        menteeEmail,
        serviceTitle: booking.service_title || 'Mentorship Session',
        startAt: booking.start_at,
        endAt: booking.end_at,
        timezone: booking.timezone,
        priceCents,
        meetUrl,
      }),
    ])

    // The booking trigger writes both in-app notices in the confirmation transaction.
  } catch {
    console.error('[FINALIZE] delivery failed', { requestId })
  }
  return result(meetUrl, calendarStatus)
}
