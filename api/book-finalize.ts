/**
 * HELPAMART — POST /api/book-finalize
 *
 * Vercel serverless function (Node.js runtime).
 * Finalizes a provisional booking after payment is verified.
 *
 * Called AFTER successful Cashfree payment.
 * Generates Google Meet link and sends confirmation emails.
 *
 * Input:
 *   - bookingId: Provisional booking ID (from Cashfree flow)
 *   - Authorization: Bearer token (Supabase JWT)
 *
 * Output:
 *   - meetUrl: Real Google Meet URL
 *   - status: 'confirmed'
 */

import type { VercelRequest, VercelResponse } from '@vercel/node'
import { createClient } from '@supabase/supabase-js'
import nodemailer from 'nodemailer'
import {
  applyCorsHeaders,
  createGoogleMeetRoomWithRecovery,
  GoogleMeetError,
  isValidMeetUrl,
  resolveCentralMeetCredentials,
} from './_googleMeet.js'

// ─── Supabase admin client ────────────────────────────────────────────────────
function adminSupabase() {
  const url = process.env.SUPABASE_URL!
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!
  if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.')
  return createClient(url, key, { auth: { persistSession: false } })
}

// ─── Authoritative Supabase JWT verification ─────────────────────────────────
async function verifyJwt(
  authHeader: string | undefined,
  db: ReturnType<typeof adminSupabase>,
): Promise<string> {
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null
  if (!token) {
    console.error('[BOOK-FINALIZE] Missing authorization header')
    throw new Error('Not authenticated.')
  }

  const { data, error } = await db.auth.getUser(token)
  if (!error && data?.user?.id) {
    return data.user.id
  }

  const url = process.env.SUPABASE_URL!
  const anonKey =
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ''
  if (anonKey) {
    const res = await fetch(`${url}/auth/v1/user`, {
      headers: { Authorization: `Bearer ${token}`, apikey: anonKey },
    })
    if (res.ok) {
      const user = (await res.json()) as { id?: string }
      if (user?.id) return user.id
    }
  }

  console.error('[BOOK-FINALIZE] Session token verification failed:', error?.message || 'unauthorized')
  throw new Error('Session expired. Please sign in again.')
}

// ─── Email helpers (Hostinger SMTP) ───────────────────────────────────────────
function getTransporter() {
  const host = process.env.SMTP_HOST
  const user = process.env.SMTP_USER
  const pass = process.env.SMTP_PASS
  if (!host || !user || !pass) return null
  return nodemailer.createTransport({
    host,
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
    console.error('[FINALIZE] mentor_email=FAILED (invalid meet URL):', opts.meetUrl)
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
        <td style="padding:6px 0;font-weight:600;color:#071A35;">${v}</td>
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
    `Hello <strong>${opts.mentorName}</strong>, a new mentoring session has been booked with you.`,
    `<div style="background:#FDFBF7;border:1px solid #e8e3d9;border-radius:10px;padding:18px;margin:16px 0;">
      ${table([...detailRows, ['Student', `${opts.menteeName} (${opts.menteeEmail || 'N/A'})`]])}
     </div>
     ${meetBlock}
     <p style="font-size:14px;">View your sessions in your <a href="https://helpamart.com/mentor-dashboard/bookings" style="color:#B77A22;font-weight:600;">Mentor Dashboard →</a></p>`,
  )

  try {
    const info = await transport.sendMail({
      from,
      to: opts.mentorEmail,
      subject: `New HELPAMART session scheduled — ${opts.serviceTitle}`,
      html,
    })
    console.log('[FINALIZE] mentor_email=SENT | to:', opts.mentorEmail.slice(0, 3) + '***', '| messageId:', info.messageId)
    return { success: true }
  } catch (e: any) {
    console.error('[FINALIZE] mentor_email=FAILED | to:', opts.mentorEmail, '| error:', e?.message || e)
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
    console.error('[FINALIZE] mentee_email=FAILED (invalid meet URL):', opts.meetUrl)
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
        <td style="padding:6px 0;font-weight:600;color:#071A35;">${v}</td>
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
    `Hello <strong>${opts.menteeName}</strong>, your mentoring session with <strong>${opts.mentorName}</strong> is confirmed.`,
    `<div style="background:#FDFBF7;border:1px solid #e8e3d9;border-radius:10px;padding:18px;margin:16px 0;">
      ${table([...detailRows, ['Mentor', opts.mentorName]])}
     </div>
     ${meetBlock}
     <p style="font-size:14px;">View your sessions in <a href="https://helpamart.com/dashboard/bookings" style="color:#B77A22;font-weight:600;">My Bookings →</a></p>`,
  )

  try {
    const info = await transport.sendMail({
      from,
      to: opts.menteeEmail,
      subject: `HELPAMART session confirmed — ${opts.serviceTitle} with ${opts.mentorName}`,
      html,
    })
    console.log('[FINALIZE] mentee_email=SENT | to:', opts.menteeEmail.slice(0, 3) + '***', '| messageId:', info.messageId)
    return { success: true }
  } catch (e: any) {
    console.error('[FINALIZE] mentee_email=FAILED | to:', opts.menteeEmail, '| error:', e?.message || e)
    return { success: false, error: e?.message }
  }
}

// ─── Main handler ─────────────────────────────────────────────────────────────
export default async function handler(req: VercelRequest, res: VercelResponse) {
  applyCorsHeaders(req, res, 'POST, OPTIONS', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' })

  const requestId = crypto.randomUUID().slice(0, 8)
  console.log(`[FINALIZE] req=${requestId} Request received`)

  try {
    const db = adminSupabase()
    const userId = await verifyJwt(req.headers.authorization, db)

    const { bookingId } = req.body as { bookingId?: string }

    if (!bookingId) {
      return res.status(400).json({ error: 'bookingId is required.' })
    }

    console.log('[FINALIZE] Finalizing booking:', bookingId)

    // Verify booking exists, belongs to user, and is confirmed after payment
    const { data: booking, error: bookingErr } = await db
      .from('bookings')
      .select(
        'id, mentee_id, mentor_id, service_title, start_at, end_at, timezone, mentor_email, student_email, payment_status, status, meet_link, price_cents',
      )
      .eq('id', bookingId)
      .maybeSingle()

    if (bookingErr || !booking) {
      console.error('[FINALIZE] Booking not found:', bookingErr?.message)
      return res.status(404).json({ error: 'Booking not found.' })
    }

    if (booking.mentee_id !== userId) {
      return res.status(403).json({ error: 'Unauthorized.' })
    }

    // Ensure booking is confirmed (payment should be verified)
    if (booking.status !== 'confirmed' || booking.payment_status !== 'completed') {
      return res.status(400).json({ error: 'Booking payment not verified.' })
    }

    // Get mentee profile for email
    const { data: menteeProfile } = await db.from('profiles').select('full_name, email').eq('id', userId).maybeSingle()

    const menteeName = menteeProfile?.full_name || 'HELPAMART User'
    const menteeEmail = booking.student_email || menteeProfile?.email

    // Get mentor profile
    const { data: mentor } = await db
      .from('mentors')
      .select('name, user_id')
      .eq('id', booking.mentor_id)
      .maybeSingle()

    const mentorName = mentor?.name || 'Mentor'
    
    // Get mentor email from profiles using user_id
    let mentorEmail = booking.mentor_email
    if (!mentorEmail && mentor?.user_id) {
      const { data: mentorProfile } = await db
        .from('profiles')
        .select('email')
        .eq('id', mentor.user_id)
        .maybeSingle()
      mentorEmail = mentorProfile?.email
    }

    // Create (or reuse existing) Google Meet space — idempotent & atomic across retries
    let meetUrl: string
    let shouldSendNotifications = false

    if (isValidMeetUrl(booking.meet_link)) {
      meetUrl = booking.meet_link
      console.log(`[FINALIZE] req=${requestId} Reusing existing Meet link`)
    } else {
      console.log(`[FINALIZE] req=${requestId} Resolving central Google Meet credentials...`)
      const credResolution = await resolveCentralMeetCredentials(db, {
        requestId,
        logPrefix: '[FINALIZE]',
      })
      if (!credResolution.ok) {
        return res.status(503).json({
          error: credResolution.userMessage,
          code: credResolution.code,
          hint: credResolution.detail,
          requestId,
        })
      }

      const meetSpace = await createGoogleMeetRoomWithRecovery(credResolution.credentials, db, {
        requestId,
        logPrefix: '[FINALIZE]',
      })
      const candidateMeetUrl = meetSpace.meetingUri

      // Conditionally persist meet_link only when still NULL so concurrent retries never double-notify
      let { data: updatedRows, error: updateErr } = await db
        .from('bookings')
        .update({
          meet_link: candidateMeetUrl,
          meet_space_name: meetSpace.spaceName || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', bookingId)
        .is('meet_link', null)
        .select('id, meet_link')

      if (updateErr?.code === 'PGRST204' && updateErr.message?.includes('meet_space_name')) {
        const retryUpdate = await db
          .from('bookings')
          .update({ meet_link: candidateMeetUrl, updated_at: new Date().toISOString() })
          .eq('id', bookingId)
          .is('meet_link', null)
          .select('id, meet_link')
        updatedRows = retryUpdate.data
        updateErr = retryUpdate.error
      }

      if (updateErr) {
        console.error(`[FINALIZE] req=${requestId} Booking persistence error:`, updateErr.message)
        return res.status(500).json({
          error: 'Could not save Google Meet link for this booking. Your payment remains confirmed — please retry.',
          code: 'BOOKING_PERSISTENCE_FAILED',
          requestId,
        })
      }

      if (Array.isArray(updatedRows) && updatedRows.length > 0 && isValidMeetUrl(updatedRows[0].meet_link)) {
        meetUrl = updatedRows[0].meet_link
        shouldSendNotifications = true
      } else {
        // Another concurrent request finalized this booking milliseconds earlier
        const { data: latestRow } = await db
          .from('bookings')
          .select('meet_link')
          .eq('id', bookingId)
          .maybeSingle()

        if (!isValidMeetUrl(latestRow?.meet_link)) {
          return res.status(500).json({
            error: 'Could not verify saved Google Meet link. Please retry.',
            code: 'BOOKING_PERSISTENCE_FAILED',
            requestId,
          })
        }
        meetUrl = latestRow.meet_link
      }
    }

    // Send confirmation emails and notifications only once when transition NULL -> meet_link succeeded
    if (shouldSendNotifications) {
      console.log('[FINALIZE] Sending confirmation emails...')
      const priceCents = booking.price_cents ?? 9900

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

      console.log('[FINALIZE] Booking finalized:', bookingId)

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
        await db.from('notifications').insert(notifications)
        console.log('[FINALIZE] Notifications created with Meet URL')
      } catch (notifErr: any) {
        console.warn('[FINALIZE] Notification creation error:', notifErr?.message)
      }
    } else {
      console.log('[FINALIZE] Retry detected — Meet link already existed; skipping email/notification resend')
    }

    return res.status(200).json({
      booking: {
        id: bookingId,
        meetUrl,
        meetLink: meetUrl,
        status: 'confirmed',
      },
    })
  } catch (err: any) {
    console.error(`[FINALIZE] req=${requestId} Error:`, err?.message || err)
    if (err instanceof GoogleMeetError) {
      return res.status(err.httpStatus).json({
        error: err.userMessage,
        code: err.code,
        hint: err.hint,
        requestId,
      })
    }
    const msg = String(err?.message || '')
    const isAuth = msg.toLowerCase().includes('authenticated') || msg.toLowerCase().includes('sign in')
    return res.status(isAuth ? 401 : 500).json({
      error: msg || 'Booking finalization failed.',
      requestId,
    })
  }
}
