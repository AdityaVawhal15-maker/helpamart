import { successfulPayment } from './_cashfree.js'
import type { SupabaseClient } from '@supabase/supabase-js'
import nodemailer from 'nodemailer'
import { GoogleMeetError, createGoogleMeetRoomWithRecovery, isValidMeetUrl, resolveCentralMeetCredentials } from './_googleMeet.js'

function escapeText(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

function getTransporter() {
  const host = process.env.SMTP_HOST
  const user = process.env.SMTP_USER
  const pass = process.env.SMTP_PASS
  if (!host || !user || !pass) return null
  return nodemailer.createTransport({
    host, connectionTimeout: 5000, socketTimeout: 8000,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user, pass },
  })
}

function fmt(iso: string, tz: string, opts: Intl.DateTimeFormatOptions) {
  try {
    return new Intl.DateTimeFormat('en-IN', { timeZone: tz, ...opts }).format(new Date(iso))
  } catch {
    return iso.slice(0, 16)
  }
}

// ─── Helper to send MENTOR booking email (awaitable, returns result) ─────────
async function sendMentorBookingEmail(opts: {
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

  const transport = getTransporter()
  if (!transport) {
    console.error('[FINALIZE] mentor_email=FAILED (SMTP not configured)')
    return { success: false, error: 'smtp_not_configured' }
  }

  const from = process.env.SMTP_FROM || 'HELPAMART <hello@helpamart.com>'

  // Validate Meet URL
  if (!opts.meetUrl || !opts.meetUrl.startsWith('https://meet.google.com/')) {
    console.error('[FINALIZE] mentor_email=FAILED (invalid meet URL)')
    return { success: false, error: 'invalid_meet_url' }
  }

  const dateStr = fmt(opts.startAt, opts.timezone, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
  const startTime = fmt(opts.startAt, opts.timezone, { hour: '2-digit', minute: '2-digit', hour12: true })
  const priceDisplay = opts.priceCents === 0
    ? 'Free (first session with this mentor)'
    : `₹${Math.round(opts.priceCents / 100)}`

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

  try {
    await transport.sendMail({
      from,
      to: opts.mentorEmail,
      subject: `New HELPAMART session scheduled — ${opts.serviceTitle}`,
      html,
    })
    console.log('[FINALIZE] mentor_email=SENT')
    return { success: true }
  } catch (e: any) {
    console.error('[FINALIZE] mentor_email=FAILED')
    return { success: false, error: e?.message }
  }
}

// ─── Helper to send MENTEE booking email (awaitable, returns result) ─────────
async function sendMenteeBookingEmail(opts: {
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

  const transport = getTransporter()
  if (!transport) {
    console.error('[FINALIZE] mentee_email=FAILED (SMTP not configured)')
    return { success: false, error: 'smtp_not_configured' }
  }

  const from = process.env.SMTP_FROM || 'HELPAMART <hello@helpamart.com>'

  // Validate Meet URL
  if (!opts.meetUrl || !opts.meetUrl.startsWith('https://meet.google.com/')) {
    console.error('[FINALIZE] mentee_email=FAILED (invalid meet URL)')
    return { success: false, error: 'invalid_meet_url' }
  }

  const dateStr = fmt(opts.startAt, opts.timezone, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
  const startTime = fmt(opts.startAt, opts.timezone, { hour: '2-digit', minute: '2-digit', hour12: true })
  const priceDisplay = opts.priceCents === 0
    ? 'Free (first session with this mentor)'
    : `₹${Math.round(opts.priceCents / 100)}`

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

  try {
    await transport.sendMail({
      from,
      to: opts.menteeEmail,
      subject: `HELPAMART session confirmed — ${opts.serviceTitle} with ${opts.mentorName}`,
      html,
    })
    console.log('[FINALIZE] mentee_email=SENT')
    return { success: true }
  } catch (e: any) {
    console.error('[FINALIZE] mentee_email=FAILED')
    return { success: false, error: e?.message }
  }
}

// ─── Main handler ─────────────────────────────────────────────────────────────
export async function finalize(db: SupabaseClient, userId: string, bookingId: string, requestId: string) {
  const { data: booking, error } = await db.from('hm_bookings')
    .select('id,mentor_id,mentor_email,student_email,service_title,start_at,end_at,timezone,price_cents,payment_status,status,meet_link,session_language,cashfree_order_id,payment_provider,currency')
    .eq('id', bookingId).eq('mentee_id', userId).maybeSingle()
  if (error) throw error
  if (!booking || !['confirmed','pending'].includes(booking.status)) throw Error('Unavailable')
  const free = booking.price_cents === 0
  if (booking.payment_status !== (free ? 'not_required' : 'completed')) throw Error('Unverified')
  const { data: mentor, error: mentorError } = await db.from('hm_mentors').select('name,user_id').eq('id', booking.mentor_id).maybeSingle()
  if (mentorError || !mentor) throw Error('Mentor lookup failed')
  const mentorName = mentor?.name || 'Mentor'
  const result = (meetUrl: string) => ({ booking: {
    id: bookingId, mentorName, startAt: booking.start_at, endAt: booking.end_at,
    meetUrl, meetLink: meetUrl, priceCents: booking.price_cents, currency: 'INR',
    status: 'confirmed', isFirstSession: free, sessionLanguage: booking.session_language,
  } })
  if (isValidMeetUrl(booking.meet_link) && booking.status === 'confirmed') return result(booking.meet_link)
  if (Date.parse(booking.start_at) <= Date.now()) throw Error('Past booking')
  // Recheck unfinalized historical orders, including records written before grants were narrowed.
  if (!free && (booking.payment_provider !== 'cashfree' || !booking.cashfree_order_id ||
      !await successfulPayment(booking.cashfree_order_id, booking.price_cents, booking.currency))) {
    throw Error('Payment verification required')
  }
  const claim = crypto.randomUUID()
  const { data: winner, error: lockError } = await db.from('hm_bookings')
    .update({ meet_claim: claim, meet_claimed_at: new Date().toISOString() })
    .eq('id', bookingId).eq('payment_status', booking.payment_status).eq('status', booking.status)
    .is('meet_link', null).is('meet_claim', null).select('id').maybeSingle()
  if (lockError || !winner) throw Error('Already processing')
  let meetUrl: string
  let created = false
  try {
    const credentials = await resolveCentralMeetCredentials(db, { requestId })
    if (credentials.ok === false) throw Error(credentials.code)
    const room = await createGoogleMeetRoomWithRecovery(credentials.credentials, db, { requestId })
    created = true
    meetUrl = room.meetingUri
    const { error: saveError } = await db.from('hm_bookings').update({
      meet_link: meetUrl, meet_space_name: room.spaceName || null, status: 'confirmed',
      meet_claim: null, meet_claimed_at: null, updated_at: new Date().toISOString(),
    }).eq('id', bookingId).eq('meet_claim', claim).eq('status', booking.status)
      .eq('payment_status', booking.payment_status).is('meet_link', null).select('id').single()
    if (saveError) throw saveError
  } catch (failure) {
    if (created || (failure instanceof GoogleMeetError && failure.uncertainCreation)) {
      // Keep the claim if the database write outcome is unknown. Never create another room on retry.
      console.error('[FINALIZE] space persistence requires reconciliation', { requestId })
      throw failure
    }
    // Never undo a committed confirmation or discard a captured payment.
    const { error: releaseError } = await db.from('hm_bookings').update({
      ...(free ? { status: 'cancelled' } : {}), meet_claim: null, meet_claimed_at: null,
      updated_at: new Date().toISOString(),
    }).eq('id', bookingId).eq('meet_claim', claim).is('meet_link', null)
    if (releaseError) console.error('[FINALIZE] claim recovery required', { requestId })
    throw failure
  }
  // When transactional messaging is enabled the confirmation trigger has already queued both participants.
  if(process.env.HELPAMART_OPERATIONS==='enabled') return result(meetUrl)
  try {
    const { data: student } = await db.from('hm_profiles').select('full_name').eq('id', userId).maybeSingle()
    const menteeName = student?.full_name || 'Student'
    const mentorEmail = booking.mentor_email
    const menteeEmail = booking.student_email
    const priceCents = booking.price_cents

    await Promise.allSettled([
      sendMentorBookingEmail({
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
      sendMenteeBookingEmail({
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

    // Create in-app notifications with real Meet URL
    try {
      const now = new Date().toISOString()
      const dateStr = fmt(booking.start_at, booking.timezone, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
      const startTime = fmt(booking.start_at, booking.timezone, { hour: '2-digit', minute: '2-digit', hour12: true })
      const amountDisplay = priceCents === 0
        ? 'Complimentary (first session with this mentor)'
        : `₹${Math.round(priceCents / 100)}`

      const menteeNotificationMessage = `Your session with ${mentorName} is confirmed for ${dateStr} at ${startTime}. Service: ${booking.service_title || 'Mentorship Session'}. Amount: ${amountDisplay}. Click to join the Google Meet.`
      const mentorNotificationMessage = `New session booked with ${menteeName}. ${dateStr} at ${startTime}. Service: ${booking.service_title || 'Mentorship Session'}. Amount: ${amountDisplay}. Click to join the Google Meet.`

      const notifications = [
        {
          user_id: userId,
          title: 'Session Confirmed',
          message: menteeNotificationMessage,
          link: meetUrl,
          read: false,
          created_at: now,
          updated_at: now,
        },
      ]
      if (mentor?.user_id) {
        notifications.push({
          user_id: mentor.user_id,
          title: 'New Session Booked',
          message: mentorNotificationMessage,
          link: meetUrl,
          read: false,
          created_at: now,
          updated_at: now,
        })
      }
      const { error } = await db.from('hm_notifications').insert(notifications)
      if (error) throw error
      console.log('[FINALIZE] Notifications created with Meet URL')
    } catch {
      console.warn('[FINALIZE] Notification creation failed', { requestId })
    }
  } catch {
    console.error('[FINALIZE] delivery failed', { requestId })
  }
  return result(meetUrl)
}
