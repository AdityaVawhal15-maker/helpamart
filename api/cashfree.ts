import type { VercelRequest, VercelResponse } from '@vercel/node'
import { authorize } from './_auth.js'
import {
  RESERVATION_WINDOW_MS,
  RejectedOrder,
  cashfree,
  minorUnits,
  paymentConfiguration,
  paymentsEnabled,
  validOrderId,
} from './_cashfree.js'
import { reserve } from './_reservation.js'
import { getGoogleAccessToken, resolveCentralMeetCredentials } from './_googleMeet.js'
import verify from './cashfree-verify-payment.js'

function isMissingTable(err: unknown): boolean {
  const code = (err as { code?: string })?.code
  return code === '42P01' || code === 'PGRST205'
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).end()
  res.setHeader('Cache-Control', 'no-store')
  if (!paymentsEnabled()) {
    return res.status(503).json({
      code: 'PAYMENTS_DISABLED',
      error: 'Online payments are currently unavailable. Please try again later or contact Helpamart support.',
    })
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
    let existing = db
      .from('hm_bookings')
      .select('id,cashfree_order_id,payment_status,price_cents,currency,start_at,service_price_cents,service_id,expires_at,status')
      .eq('mentee_id', user.id)
      .eq('payment_provider', 'cashfree')
      .in('status', ['reserved', 'pending', 'payment_pending', 'paid_pending_meeting', 'confirmed'])
    if (body.action === 'create-order' && typeof body.bookingId === 'string') {
      existing = existing.eq('id', body.bookingId)
    } else if (body.action === 'init-paid-booking' && typeof body.mentorSlug === 'string' && Number.isFinite(Date.parse(body.startAt))) {
      const mentor = await db
        .from('hm_mentors')
        .select('id')
        .eq('slug', body.mentorSlug)
        .eq('status', 'published')
        .eq('verification_state', 'approved')
        .is('archived_at', null)
        .single()
      if (mentor.error) return res.status(404).json({ error: 'Mentor unavailable.' })
      existing = existing.eq('mentor_id', mentor.data.id).eq('start_at', new Date(body.startAt).toISOString())
    } else {
      return res.status(400).json({ error: 'Invalid payment request.' })
    }
    const { data: row, error } = await existing.maybeSingle()
    if (error) throw error
    if (row) {
      const id = row.cashfree_order_id
      if (!validOrderId(id)) throw Error()
      const order = await cashfree('/orders/' + id)
      const amount = row.service_price_cents ?? row.price_cents
      if (body.action === 'init-paid-booking' && (body.expectedPriceCents !== amount || body.serviceId !== row.service_id)) {
        return res.status(409).json({
          code: 'PRICE_CHANGED',
          error: 'The mentor updated this session price. Refresh to confirm the new amount before paying.',
        })
      }
      if (order.order_id !== id || order.order_currency !== row.currency || minorUnits(order.order_amount) !== amount) throw Error()
      if (row.payment_status === 'completed' || order.order_status === 'PAID') return res.json({ resume: true, order_id: id })
      if (['EXPIRED', 'TERMINATED'].includes(order.order_status)) {
        const release = await db
          .from('hm_bookings')
          .update({ status: 'expired', payment_status: 'failed', updated_at: new Date().toISOString() })
          .eq('id', row.id)
          .in('status', ['reserved', 'payment_pending', 'pending'])
          .eq('payment_status', 'pending')
        if (release.error) throw release.error
        return res.status(409).json({
          code: 'ORDER_EXPIRED',
          error: 'This reservation expired. Please choose an available slot to continue.',
        })
      }
      if (!row.expires_at || Date.parse(row.expires_at) <= Date.now() || Date.parse(row.start_at) <= Date.now() || order.order_status !== 'ACTIVE' || !order.payment_session_id) {
        return res.status(409).json({
          code: 'RESERVATION_EXPIRED',
          error: 'Your reservation window ended. Please refresh availability and select a slot.',
        })
      }
      return res.json({
        booking_id: row.id,
        order_id: id,
        payment_session_id: order.payment_session_id,
        amount_cents: minorUnits(order.order_amount),
        cashfree_environment: env,
        expires_at: row.expires_at,
      })
    }
    if (body.action !== 'init-paid-booking') return res.status(404).end()
    const phone = String(user.phone || body.phone || '').replace(/^\+91/, '').replace(/\D/g, '')
    const key = req.headers['x-idempotency-key']
    if (!/^[0-9]{10}$/.test(phone) || typeof key !== 'string' || !/^[a-zA-Z0-9_-]{8,100}$/.test(key)) {
      return res.status(400).json({ error: 'Enter your 10-digit phone number before payment.' })
    }
    // Check Google Meet readiness non-blockingly so a transient OAuth/scope refresh never
    // prevents a student from paying for an available mentor slot; finalization & admin retry
    // handle MEETING_PENDING cleanly after verified payment.
    let googleMeetWarning = false
    try {
      const result = await resolveCentralMeetCredentials(db, { requestId })
      if (result.ok === false) {
        googleMeetWarning = true
        console.warn('[CASHFREE] google meet not ready at checkout; will queue post-payment', { requestId, code: result.code })
      } else {
        await getGoogleAccessToken(result.credentials, db, { requestId })
      }
    } catch {
      googleMeetWarning = true
      console.warn('[CASHFREE] google token check deferred; checkout continues', { requestId })
    }

    const saved = await reserve(db, user.id, body, key)
    if (!saved.orderId) return res.status(409).json(saved)
    const app =
      process.env.APP_URL ||
      (process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : 'https://helpamart.com')
    pendingId = saved.id
    const id = saved.orderId
    const amountCents = saved.price_cents ?? 0
    const expiresAtIso = saved.expiresAt || new Date(Date.now() + RESERVATION_WINDOW_MS).toISOString()

    // Align Cashfree order expiry with our 20-minute slot reservation (Cashfree requires >=15m ahead).
    const order = await cashfree('/orders', {
      order_id: id,
      order_amount: amountCents / 100,
      order_currency: 'INR',
      order_expiry_time: expiresAtIso,
      customer_details: {
        customer_id: user.id,
        customer_email: saved.student.email,
        customer_name: saved.student.full_name || 'Student',
        customer_phone: phone,
      },
      order_meta: {
        return_url: app + '/booking-payment-result?order_id=' + id,
        notify_url: app + '/api/cashfree-webhook',
      },
    })
    if (order.order_id !== id || order.order_currency !== 'INR' || minorUnits(order.order_amount) !== amountCents || !order.payment_session_id) {
      throw Error()
    }

    // Record payment order snapshot in hm_payment_orders (non-fatal if table absent on legacy test fixtures).
    const poInsert = await db.from('hm_payment_orders').insert({
      booking_id: saved.id,
      student_id: user.id,
      mentor_id: saved.mentorId,
      service_id: saved.serviceId,
      provider: 'cashfree',
      merchant_order_id: id,
      provider_order_id: typeof order.cf_order_id === 'string' || typeof order.cf_order_id === 'number' ? String(order.cf_order_id) : null,
      currency: 'INR',
      amount_cents: amountCents,
      order_status: 'active',
      order_expires_at: expiresAtIso,
    })
    if (poInsert.error && !isMissingTable(poInsert.error) && poInsert.error.code !== '23505') {
      console.warn('[CASHFREE] hm_payment_orders insert skipped', { requestId, code: poInsert.error.code })
    }

    // Transition booking from reserved to payment_pending after order creation.
    const changed = await db
      .from('hm_bookings')
      .update({ status: 'payment_pending', expires_at: expiresAtIso, updated_at: new Date().toISOString() })
      .eq('id', saved.id)
      .eq('status', 'reserved')
      .eq('payment_status', 'pending')
      .select('id')
      .single()
    if (changed.error) throw changed.error

    return res.json({
      booking_id: saved.id,
      order_id: id,
      payment_session_id: order.payment_session_id,
      amount_cents: minorUnits(order.order_amount),
      cashfree_environment: env,
      expires_at: expiresAtIso,
      google_meet_warning: googleMeetWarning,
    })
  } catch (error) {
    if (error instanceof RejectedOrder && pendingId) {
      const release = await db
        .from('hm_bookings')
        .update({ status: 'expired', payment_status: 'failed', updated_at: new Date().toISOString() })
        .eq('id', pendingId)
        .eq('status', 'reserved')
        .eq('payment_status', 'pending')
      if (release.error) console.error('[CASHFREE] reservation recovery required', { requestId })
    }
    console.error('[CASHFREE] checkout unavailable', { requestId })
    return res.status(503).json({
      error: 'Checkout is temporarily unavailable. Check My Bookings before retrying.',
      requestId,
    })
  }
}
