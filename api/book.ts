import type { VercelRequest, VercelResponse } from '@vercel/node'
import { authorize, serverDb } from './_auth.js'
import { handlePublicConciergePreview } from './_concierge.js'
import { sendConciergeBookingChangeNotifications } from './_conciergeEmails.js'
import { finalize } from './_finalize.js'
import { GoogleMeetError, MEET_CALENDAR_SCOPE, getGoogleAccessToken, resolveCentralMeetCredentials } from './_googleMeet.js'
import { cancelBookingCalendarEvent, updateBookingCalendarEvent } from './_googleCalendar.js'
import { cancelBookingReminders, enqueueBookingReminders } from './_reminders.js'
import { offer, openSlots, reserveComplimentary } from './_reservation.js'

async function resolveBookingMentorEmail(
  db: ReturnType<typeof serverDb>,
  mentorId: string,
  fallbackBookingEmail?: string | null,
): Promise<string | null> {
  if (fallbackBookingEmail) return fallbackBookingEmail
  const { data: meta } = await db
    .from('hm_mentor_concierge_meta')
    .select('notification_email')
    .eq('mentor_id', mentorId)
    .maybeSingle()
  return meta?.notification_email || null
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const requestId = crypto.randomUUID()
  res.setHeader('Cache-Control', 'no-store')
  try {
    if (req.method === 'GET') {
      if (req.query?.action === 'concierge-preview') {
        const db = serverDb()
        return await handlePublicConciergePreview(db, req, res)
      }
      const { mentorSlug, serviceId } = req.query
      if (typeof mentorSlug !== 'string') return res.status(400).end()
      const db = serverDb()
      const value = await offer(db, mentorSlug, typeof serviceId === 'string' ? serviceId : undefined)
      if (!value) return res.status(404).end()
      return res.json({
        mentorId: value.mentor.id,
        mentorSlug,
        mentorName: value.mentor.name,
        priceCents: value.price,
        isComplimentary: value.service?.isComplimentary === true && value.conciergeMeta.complimentaryEnabled,
        discussionTopics: value.service?.discussionTopics || [],
        preparationInstructions: value.service?.preparationInstructions || null,
        availabilityConfirmationMode: value.conciergeMeta.availabilityConfirmationMode,
        currency: 'INR',
        slots: serviceId ? await openSlots(db, value) : undefined,
      })
    }
    if (req.method !== 'POST') return res.status(405).end()
    const auth = await authorize(req, res)
    if (!auth) return
    const { db, user } = auth

    if (req.body?.action === 'claim-mentor') {
      const { data: claimedRows, error: claimErr } = await db.rpc('claim_concierge_mentor', {
        p_user_id: user.id,
        p_email: user.email || '',
      })
      if (claimErr) {
        if (['42883', 'PGRST202'].includes(String(claimErr.code || ''))) {
          return res.json({ claimed: false, reason: 'migration_pending' })
        }
        throw claimErr
      }
      const row = Array.isArray(claimedRows) ? claimedRows[0] : claimedRows
      return res.json(row || { claimed: false, reason: 'no_matching_concierge_profile' })
    }

    if (req.body?.action === 'book-complimentary') {
      const rawKey = req.headers['x-idempotency-key']
      const idempotencyKey = typeof rawKey === 'string' && rawKey.length >= 8 && rawKey.length <= 120 ? rawKey : undefined
      const reserved = await reserveComplimentary(db, user.id, req.body, idempotencyKey)
      if ('error' in reserved) {
        return res.status(409).json({ error: reserved.error })
      }
      try {
        const finalized = await finalize(db, user.id, reserved.id, requestId)
        return res.json(finalized)
      } catch (err) {
        // Liberate slot immediately if Calendar/Meet failed cleanly before confirmation
        const uncertain = err instanceof GoogleMeetError && err.uncertainCreation
        if (!uncertain) {
          await db
            .from('hm_bookings')
            .update({ status: 'cancelled', updated_at: new Date().toISOString() })
            .eq('id', reserved.id)
            .eq('mentee_id', user.id)
            .eq('status', 'reserved')
            .is('meet_link', null)
        }
        throw err
      }
    }

    if (req.body?.action === 'cancel') {
      const { bookingId, reason } = req.body ?? {}
      if (typeof bookingId !== 'string' || !/^[a-f0-9-]{36}$/.test(bookingId)) return res.status(400).end()
      const { data: booking, error } = await db
        .from('hm_bookings')
        .select('id,mentor_id,service_title,start_at,end_at,timezone,calendar_event_id,mentor_email,student_email,payment_status,status,is_complimentary,mentor:hm_mentors!inner(name,management_mode)')
        .eq('id', bookingId)
        .eq('mentee_id', user.id)
        .eq('status', 'confirmed')
        .gt('start_at', new Date().toISOString())
        .maybeSingle()
      if (error) throw error
      if (!booking) return res.status(404).end()
      if (booking.payment_status !== 'not_required' && !booking.is_complimentary) {
        return res.status(409).json({ error: 'Paid cancellations require support refund handling.' })
      }
      const mentor = Array.isArray(booking.mentor) ? booking.mentor[0] : booking.mentor
      const { error: cancelErr } = await db
        .from('hm_bookings')
        .update({ status: 'cancelled', updated_at: new Date().toISOString() })
        .eq('id', bookingId)
        .eq('mentee_id', user.id)
        .eq('status', 'confirmed')
      if (cancelErr) throw cancelErr

      let calendarSynced = false
      if (booking.calendar_event_id) {
        try {
          const creds = await resolveCentralMeetCredentials(db, { requestId })
          if (creds.ok) {
            const tok = await getGoogleAccessToken(creds.credentials, db, { requestId })
            if (tok.grantedScope?.split(/\s+/).includes(MEET_CALENDAR_SCOPE)) {
              calendarSynced = await cancelBookingCalendarEvent(tok.accessToken, booking.calendar_event_id, { requestId })
            }
          }
        } catch {
          calendarSynced = false
        }
      }

      await cancelBookingReminders(db, bookingId)
      const [{ data: stuProf }, mentorEmail] = await Promise.all([
        db.from('hm_profiles').select('full_name').eq('id', user.id).maybeSingle(),
        resolveBookingMentorEmail(db, booking.mentor_id, booking.mentor_email),
      ])
      if (mentor?.management_mode === 'admin_managed' || booking.is_complimentary) {
        await sendConciergeBookingChangeNotifications(db, {
          mode: 'cancelled',
          bookingId,
          mentorName: mentor?.name || 'Mentor',
          mentorEmail,
          menteeName: stuProf?.full_name || 'Learner',
          menteeEmail: booking.student_email || user.email || null,
          serviceTitle: booking.service_title || '1:1 Mentorship Session',
          startAt: booking.start_at,
          endAt: booking.end_at,
          timezone: booking.timezone,
          reason: typeof reason === 'string' ? reason.slice(0, 240) : 'Cancelled by learner',
        })
      }
      return res.json({ cancelled: true, calendarSynced })
    }

    if (req.body?.action === 'reschedule') {
      const { bookingId, startAt } = req.body
      if (typeof bookingId !== 'string' || !/^[a-f0-9-]{36}$/.test(bookingId)) return res.status(400).end()
      const { data: booking, error } = await db
        .from('hm_bookings')
        .select('mentor_id,service_id,service_title,start_at,end_at,timezone,updated_at,calendar_event_id,mentor_email,student_email,meet_link,mentor:hm_mentors!inner(slug,name,management_mode)')
        .eq('id', bookingId)
        .eq('mentee_id', user.id)
        .eq('status', 'confirmed')
        .gt('start_at', new Date().toISOString())
        .maybeSingle()
      if (error) throw error
      if (!booking) return res.status(404).end()
      const mentor = Array.isArray(booking.mentor) ? booking.mentor[0] : booking.mentor
      const option = await offer(db, mentor.slug, booking.service_id)
      if (!option?.service || option.mentor.timezone !== booking.timezone) return res.status(409).end()
      const duration = Date.parse(booking.end_at) - Date.parse(booking.start_at)
      const slots = (await openSlots(db, option, bookingId)).filter(
        slot => Date.parse(slot.start) !== Date.parse(booking.start_at) && Date.parse(slot.end) - Date.parse(slot.start) === duration,
      )
      if (startAt === undefined) return res.json({ slots })
      const slot = slots.find(item => item.start === startAt)
      if (!slot) return res.status(409).end()
      const prevStart = booking.start_at
      const prevEnd = booking.end_at
      const result = await db.rpc('hm_reschedule', {
        booking: bookingId,
        student: user.id,
        revision: booking.updated_at,
        mentor_revision: option.mentor.updated_at,
        new_start: slot.start,
        new_end: slot.end,
      })
      if (result.error || !result.data) return res.status(409).end()
      // Best-effort sync of the original organizer Google Calendar event when Calendar scope is authorized.
      let calendarSynced = false
      if (booking.calendar_event_id) {
        try {
          const creds = await resolveCentralMeetCredentials(db, { requestId })
          if (creds.ok) {
            const tok = await getGoogleAccessToken(creds.credentials, db, { requestId })
            if (tok.grantedScope?.split(/\s+/).includes(MEET_CALENDAR_SCOPE)) {
              calendarSynced = await updateBookingCalendarEvent(
                tok.accessToken,
                booking.calendar_event_id,
                { startAt: slot.start, endAt: slot.end, timezone: booking.timezone },
                { requestId },
              )
            }
          }
        } catch {
          console.warn('[BOOK] calendar reschedule sync pending', { requestId })
        }
      }
      // Replace scheduled reminder jobs for the rescheduled session window (never affects other bookings).
      await cancelBookingReminders(db, bookingId)
      const [{ data: studentProfile }, mentorEmail] = await Promise.all([
        db.from('hm_profiles').select('full_name').eq('id', user.id).maybeSingle(),
        resolveBookingMentorEmail(db, booking.mentor_id, booking.mentor_email),
      ])
      await enqueueBookingReminders(db, {
        bookingId,
        mentorName: mentor.name || 'Mentor',
        mentorEmail,
        menteeName: studentProfile?.full_name || 'Learner',
        menteeEmail: booking.student_email || null,
        serviceTitle: booking.service_title || '1:1 Mentorship Session',
        startAt: slot.start,
        endAt: slot.end,
        timezone: booking.timezone,
        meetUrl: booking.meet_link || null,
      })
      if (mentor.management_mode === 'admin_managed') {
        await sendConciergeBookingChangeNotifications(db, {
          mode: 'rescheduled',
          bookingId,
          mentorName: mentor.name || 'Mentor',
          mentorEmail,
          menteeName: studentProfile?.full_name || 'Learner',
          menteeEmail: booking.student_email || null,
          serviceTitle: booking.service_title || '1:1 Mentorship Session',
          startAt: slot.start,
          endAt: slot.end,
          previousStartAt: prevStart,
          previousEndAt: prevEnd,
          timezone: booking.timezone,
          meetUrl: booking.meet_link || null,
        })
      }
      return res.json({ ...slot, calendarSynced })
    }
    // Checkout alone can create a paid reservation. Retry only an existing owned booking.
    if (typeof req.body?.bookingId !== 'string') return res.status(409).json({ error: 'Use checkout to reserve a session.' })
    return res.json(await finalize(db, user.id, req.body.bookingId, requestId))
  } catch (error) {
    const code = error instanceof GoogleMeetError ? error.code : 'BOOKING_UNAVAILABLE'
    console.error('[BOOK]', { requestId, code })
    return res.status(503).json({
      requestId,
      code,
      error:
        code === 'TOKEN_REVOKED_OR_EXPIRED'
          ? 'The organizer must reconnect Google Meet. Check your bookings before retrying.'
          : 'Session unavailable. Check My Bookings before retrying.',
    })
  }
}
