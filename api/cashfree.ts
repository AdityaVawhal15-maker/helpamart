import type { VercelRequest, VercelResponse } from '@vercel/node'
import { authorize } from './_auth.js'
import { sandboxPaymentsAllowed, minorUnits, cashfree, validOrderId, paymentConfiguration, RejectedOrder } from './_cashfree.js'
import { reserve } from './_reservation.js'
import { getGoogleAccessToken, resolveCentralMeetCredentials } from './_googleMeet.js'
import verify from './cashfree-verify-payment.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).end()
  if (!sandboxPaymentsAllowed()) {
    res.setHeader('Cache-Control', 'no-store')
    return res.status(503).json({ error: 'Payment configuration unavailable. Contact support.' })
  }
  const body = req.body ?? {}
  if (body.action === 'verify-payment') return verify(req, res)
  const auth = await authorize(req, res)
  if (!auth) return
  const { db, user } = auth
  const requestId = crypto.randomUUID()
  let pendingId: string | undefined
  try {
    const { env } = paymentConfiguration()
    let existing = db.from('hm_bookings').select('id,cashfree_order_id,payment_status,price_cents,currency,start_at,service_price_cents,service_id,expires_at')
      .eq('mentee_id', user.id).eq('payment_provider', 'cashfree').in('status', ['reserved','pending','payment_pending','paid_pending_meeting','confirmed'])
    if (body.action === 'create-order' && typeof body.bookingId === 'string') {
      existing = existing.eq('id', body.bookingId)
    } else if (body.action === 'init-paid-booking' && typeof body.mentorSlug === 'string' && Number.isFinite(Date.parse(body.startAt))) {
      const mentor = await db.from('hm_mentors').select('id').eq('slug', body.mentorSlug).eq('status','published').eq('verification_state','approved').is('archived_at', null).single()
      if (mentor.error) return res.status(404).json({ error: 'Mentor unavailable.' })
      existing = existing.eq('mentor_id', mentor.data.id).eq('start_at', new Date(body.startAt).toISOString())
    } else return res.status(400).json({ error: 'Invalid payment request.' })
    const { data: row, error } = await existing.maybeSingle()
    if (error) throw error
    if (row) {
      const id = row.cashfree_order_id
      if (!validOrderId(id)) throw Error()
      const order = await cashfree('/orders/' + id)
      const amount = row.service_price_cents ?? row.price_cents
      if (body.action==='init-paid-booking' && (body.expectedPriceCents!==amount || body.serviceId!==row.service_id)) return res.status(409).json({error:'Refresh the service price.'})
      if (order.order_id !== id || order.order_currency !== row.currency || minorUnits(order.order_amount) !== amount) throw Error()
      if (row.payment_status === 'completed' || order.order_status === 'PAID') return res.json({ resume: true, order_id: id })
      if (['EXPIRED','TERMINATED'].includes(order.order_status)) {
        const release = await db.from('hm_bookings').update({ status: 'expired', payment_status: 'failed' })
          .eq('id', row.id).in('status', ['reserved','payment_pending','pending']).eq('payment_status', 'pending')
        if (release.error) throw release.error
        return res.status(409).json({ error: 'Order expired. Please refresh availability.' })
      }
      if (!row.expires_at || Date.parse(row.expires_at)<=Date.now() || Date.parse(row.start_at) <= Date.now() || order.order_status !== 'ACTIVE' || !order.payment_session_id) throw Error()
      return res.json({ booking_id: row.id, order_id: id, payment_session_id: order.payment_session_id, amount_cents: minorUnits(order.order_amount), cashfree_environment: env })
    }
    if (body.action !== 'init-paid-booking') return res.status(404).end()
    const phone=String(user.phone || body.phone || '').replace(/^\+91/,'')
    const key=req.headers['x-idempotency-key']
    if(!/^[0-9]{10}$/.test(phone) || typeof key!=='string' || !/^[a-zA-Z0-9_-]{8,100}$/.test(key))
      return res.status(400).json({error:'Enter your 10-digit phone number before payment.'})
    const result = await resolveCentralMeetCredentials(db, { requestId })
    if (result.ok === false) return res.status(503).json({ error: result.userMessage, requestId })
    await getGoogleAccessToken(result.credentials, db, { requestId })
    const saved = await reserve(db, user.id, body, key)
    if (!saved.orderId) return res.status(409).json(saved)
    const app = process.env.APP_URL || (process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'https://helpamart.com')
    pendingId = saved.id
    const id = saved.orderId
    const amountCents = saved.price_cents ?? 0
    const order = await cashfree('/orders', {
      order_id: id, order_amount: amountCents / 100, order_currency: 'INR',
      customer_details: { customer_id: user.id, customer_email: saved.student.email,
        customer_name: saved.student.full_name || 'Student', customer_phone: phone },
      order_meta: { return_url: app + '/booking-payment-result?order_id=' + id, notify_url: app + '/api/cashfree-webhook' },
    })
    if (order.order_id !== id || order.order_currency !== 'INR' || minorUnits(order.order_amount)!==amountCents || !order.payment_session_id) throw Error()
    // Transition booking from reserved to payment_pending after order creation
    const changed = await db.from('hm_bookings').update({ status: 'payment_pending', updated_at: new Date().toISOString() })
      .eq('id', saved.id).eq('status', 'reserved').eq('payment_status', 'pending').select('id').single()
    if(changed.error) throw changed.error
    return res.json({ booking_id: saved.id, order_id: id, payment_session_id: order.payment_session_id, amount_cents: minorUnits(order.order_amount), cashfree_environment: env })
  } catch (error) {
    if (error instanceof RejectedOrder && pendingId) {
      const release = await db.from('hm_bookings').update({ status: 'expired', payment_status: 'failed' })
        .eq('id', pendingId).eq('status', 'reserved').eq('payment_status', 'pending')
      if (release.error) console.error('[CASHFREE] reservation recovery required', { requestId })
    }
    console.error('[CASHFREE] checkout unavailable', { requestId })
    return res.status(503).json({ error: 'Checkout unavailable. Check My Bookings before retrying.', requestId })
  }
}
