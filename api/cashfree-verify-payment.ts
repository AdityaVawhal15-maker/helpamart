import type { VercelRequest, VercelResponse } from '@vercel/node'
import { authorize } from './_auth.js'
import { cashfree, minorUnits, paymentsEnabled, validOrderId } from './_cashfree.js'
import { settleBooking } from './_settle.js'
import { isValidMeetUrl } from './_googleMeet.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).end()
  res.setHeader('Cache-Control', 'no-store')
  if (!paymentsEnabled()) {
    return res.status(503).json({
      error: 'Online payments are currently unavailable. If you already paid, contact support before retrying.',
    })
  }
  const auth = await authorize(req, res)
  if (!auth) return
  const { orderId, bookingId } = req.body ?? {}
  if (!validOrderId(orderId)) return res.status(400).json({ error: 'Invalid order reference.' })
  try {
    const booking = await settleBooking(auth.db, orderId, auth.user.id)
    if (!booking || (bookingId && bookingId !== booking.id)) {
      return res.status(404).json({ error: 'Order unavailable.' })
    }
    if (booking.status === 'cancelled') {
      return res.status(409).json({ error: 'Booking cancelled. Contact support if you paid.' })
    }
    let canResume = false
    if (['pending', 'reserved', 'payment_pending'].includes(booking.status) && booking.payment_status !== 'completed') {
      const order = await cashfree('/orders/' + orderId)
      if (order.order_id !== orderId || order.order_currency !== booking.currency || minorUnits(order.order_amount) !== booking.price_cents) {
        throw Error()
      }
      if (['EXPIRED', 'TERMINATED'].includes(order.order_status)) {
        const release = await auth.db
          .from('hm_bookings')
          .update({ status: 'expired', payment_status: 'failed', updated_at: new Date().toISOString() })
          .eq('id', booking.id)
          .eq('status', booking.status)
          .eq('payment_status', booking.payment_status)
          .select('id')
          .single()
        if (release.error) throw release.error
        return res.status(409).json({
          code: 'ORDER_EXPIRED',
          error: 'This reservation expired. Please choose another available slot.',
        })
      }
      canResume = order.order_status === 'ACTIVE' && Date.parse(booking.start_at) > Date.now()
    }
    const { data: mentor } = await auth.db
      .from('hm_mentors')
      .select('name,photo_url')
      .eq('id', booking.mentor_id)
      .maybeSingle()
    return res.json({
      canResume,
      orderId,
      bookingId: booking.id,
      bookingStatus: booking.status,
      paymentStatus: booking.payment_status,
      payment_status: booking.payment_status,
      mentorName: mentor?.name || 'Mentor',
      mentorPhoto: mentor?.photo_url || null,
      serviceTitle: booking.service_title,
      startAt: booking.start_at,
      endAt: booking.end_at,
      timezone: booking.timezone,
      meetLink: booking.status === 'confirmed' && isValidMeetUrl(booking.meet_link) ? booking.meet_link : null,
      calendarStatus: (booking as { calendar_status?: string | null }).calendar_status ?? null,
      sessionLanguage: (booking as { session_language?: string | null }).session_language ?? null,
      amount: booking.price_cents,
      currency: booking.currency,
    })
  } catch {
    const requestId = crypto.randomUUID()
    console.error('[CASHFREE] verification failed', { requestId })
    return res.status(503).json({
      requestId,
      error: "We're checking your payment with Cashfree. Please don't pay again — retry verification shortly.",
    })
  }
}
