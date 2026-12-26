import {createHmac} from 'node:crypto'
/**
 * HELPAMART — POST /api/udaan
 *
 * Handles Udaan 30 enrollment and Cashfree payment for ₹399.
 *
 * ENDPOINTS:
 *   POST /api/udaan { action: 'init-order', fullName, email, phone, journey, customGoal, experienceLevel, communicationPreference, availabilityPreference }
 *     → Creates pending enrollment record, creates Cashfree order, returns payment_session_id
 *
 *   POST /api/udaan { action: 'verify-payment', orderId }
 *     → Verifies payment status with Cashfree server-side, confirms enrollment, sets 30-day window
 *
 *   POST /api/udaan { action: 'get-enrollment', orderId }
 *     → Returns public sanitized enrollment details for display
 *
 * SECURITY:
 *   - Price is strictly fixed on server: ₹399 (39900 paise) — client amount is never accepted
 *   - Cashfree API keys and secrets stay securely on server
 *   - Service role key used for privileged database updates
 *   - Idempotent payment verification and duplicate prevention
 */

import type { VercelRequest, VercelResponse } from '@vercel/node'
import { serverDb as adminSupabase } from './_auth.js'
import { paymentsEnabled, RESERVATION_WINDOW_MS, cashfree, validOrderId, paymentConfiguration } from './_cashfree.js'
import { settleUdaan } from './_settle.js'

// ─── Fixed Constants ──────────────────────────────────────────────────────────
const UDAAN_PRICE_RUPEES = 399
const UDAAN_PRICE_CENTS = 39900
const UDAAN_CURRENCY = 'INR'


// ─── Supabase admin client (service-role — server only) ──────────────────────


// ─── Optional Supabase JWT verification ───────────────────────────────────────
async function extractUserId(authHeader: string | undefined): Promise<string | null> {
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null
  if (!token) return null

  const { data, error } = await adminSupabase().auth.getUser(token)
  if (error || !data.user?.id) throw Error('Invalid session')
  return data.user.id
}

// ─── Main handler ─────────────────────────────────────────────────────────────
export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', process.env.APP_URL || (process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'https://helpamart.com'))
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' })
  if (!paymentsEnabled()) {
    res.setHeader('Cache-Control', 'no-store')
    return res.status(503).json({ error: 'Payments are unavailable. If you already paid, contact support before retrying.' })
  }

  res.setHeader('Cache-Control', 'no-store')
  const { action } = (req.body || {}) as { action?: string }

  // ────────────────────────────────────────────────────────────────────────
  // ACTION: init-order
  // ────────────────────────────────────────────────────────────────────────
  if (action === 'init-order') {
    try {
      const {
        fullName,
        email,
        phone,
        journey,
        customGoal,
        experienceLevel,
        communicationPreference,
        availabilityPreference,
      } = req.body || {}

      if (!fullName || typeof fullName !== 'string' || fullName.trim().length < 2) {
        return res.status(400).json({ error: 'Please enter your full name.' })
      }
      if (typeof email !== 'string' || email.length > 120 || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email.trim())) {
        return res.status(400).json({ error: 'Please enter a valid email address.' })
      }
      if (typeof journey !== 'string' || journey.trim().length<2 ||
          [phone,customGoal,experienceLevel,communicationPreference,availabilityPreference].some(v=>v!=null && typeof v!=='string') ||
          (phone && !/^[+0-9 ()-]{7,20}$/.test(phone))) {
        return res.status(400).json({ error: 'Please select a mentorship journey.' })
      }

      if(typeof phone!=='string' || !/^(?:91)?[0-9]{10}$/.test(phone.replace(/\D/g,'')))
        return res.status(400).json({error:'A valid phone number is required for payment.'})
      const { env: cashfreeEnvironment } = paymentConfiguration()
      if(process.env.HELPAMART_OPERATIONS==='enabled') {
        const secret=process.env.ADMIN_SECRET
        if(!secret) throw Error()
        const bucket='udaan:'+createHmac('sha256',secret).update(email.trim().toLowerCase()).digest('hex')
        const limit=await adminSupabase().rpc('hm_take_request',{bucket,ceiling:4})
        if(limit.error) throw limit.error
        if(!limit.data) return res.status(429).json({error:'Please wait before retrying.'})
      }
      const trimmedName = fullName.trim().slice(0, 100)
      const trimmedEmail = email.trim().toLowerCase().slice(0, 120)
      const trimmedPhone = phone ? phone.trim().slice(0, 20) : null
      const trimmedJourney = journey.trim().slice(0, 100)
      const trimmedGoal = customGoal ? customGoal.trim().slice(0, 1000) : null
      const trimmedLevel = experienceLevel ? experienceLevel.trim().slice(0, 100) : null
      const trimmedComm = communicationPreference ? communicationPreference.trim().slice(0, 100) : null
      const trimmedAvail = availabilityPreference ? availabilityPreference.trim().slice(0, 100) : null

      const userId = await extractUserId(req.headers.authorization)
      const db = adminSupabase()

      // Check for active enrollment within 30 days
      const { data: existingActive, error: lookupError } = await db
        .from('hm_udaan_enrollments')
        .select('id, journey, ends_at, payment_status, enrollment_status')
        .eq('email', trimmedEmail)
        .eq('payment_status', 'completed')
        .eq('enrollment_status', 'active')
        .gt('ends_at', new Date().toISOString())
        .maybeSingle()

      if (lookupError) throw lookupError
      if (existingActive) {
        return res.status(400).json({
          error: 'Please contact support to check an existing enrollment.',
        })
      }

      const orderId = 'UDAAN-' + crypto.randomUUID()
      // Store the association before talking to the gateway.
      const { data: enrollment, error: insertErr } = await db
        .from('hm_udaan_enrollments')
        .insert({
          user_id: userId,
          full_name: trimmedName,
          email: trimmedEmail,
          phone: trimmedPhone,
          journey: trimmedJourney,
          custom_goal: trimmedGoal,
          experience_level: trimmedLevel,
          communication_preference: trimmedComm,
          availability_preference: trimmedAvail,
          amount_cents: UDAAN_PRICE_CENTS,
          currency: UDAAN_CURRENCY,
          payment_status: 'pending',
          enrollment_status: 'pending',
          payment_provider: 'cashfree',
          cashfree_order_id: orderId,
        })
        .select()
        .single()

      if (insertErr || !enrollment) {
          return res.status(500).json({ error: 'Could not create enrollment record. Please try again.' })
      }

      // Create Cashfree Order
      const appUrl = process.env.APP_URL || (process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'https://helpamart.com')
      const sanitizedPhone = phone.replace(/\D/g, '').slice(-10)

      const orderBody = {
        order_id: orderId,
        order_amount: UDAAN_PRICE_RUPEES,
        order_currency: UDAAN_CURRENCY,
        order_expiry_time: new Date(Date.now() + RESERVATION_WINDOW_MS).toISOString(),
        customer_details: {
          customer_id: userId || `udaan_${enrollment.id.slice(0, 12)}`,
          customer_email: trimmedEmail,
          customer_phone: sanitizedPhone,
          customer_name: trimmedName,
        },
        order_meta: {
          return_url: `${appUrl}/udaan-payment-result?order_id=${orderId}`,
          notify_url: `${appUrl}/api/cashfree-webhook`,
        },
        order_tags: {
          product: 'udaan_30',
          journey: trimmedJourney,
          enrollment_id: enrollment.id,
        },
      }

      const orderResponse = await cashfree('/orders', orderBody)

      if (orderResponse.order_id !== orderId || !orderResponse.payment_session_id) {
          return res.status(500).json({ error: 'Payment gateway did not provide a payment session.' })
      }

      return res.status(200).json({
        enrollment_id: enrollment.id,
        order_id: orderId,
        payment_session_id: orderResponse.payment_session_id,
        cashfree_environment: cashfreeEnvironment,
        amount: UDAAN_PRICE_RUPEES,
        currency: UDAAN_CURRENCY,
      })
    } catch {
      return res.status(500).json({ error: 'Failed to start payment. Please retry.' })
    }
  }

  // ────────────────────────────────────────────────────────────────────────
  if (action === 'verify-payment' || action === 'get-enrollment') {
    const orderId = req.body?.orderId
    if (!validOrderId(orderId) || !orderId.startsWith('UDAAN-')) return res.status(400).end()
    try {
      const db = adminSupabase()
      const owner = await extractUserId(req.headers.authorization)
      const { data, error } = await db.from('hm_udaan_enrollments').select('user_id')
        .eq('cashfree_order_id', orderId).maybeSingle()
      if (error) throw error
      if (!data || (data.user_id && data.user_id !== owner)) return res.status(404).json({ error: 'Sign in to the original account to view this enrollment.' })
      const row = action === 'verify-payment' ? await settleUdaan(db, orderId)
        : (await db.from('hm_udaan_enrollments').select('*').eq('cashfree_order_id', orderId).single()).data
      if (!row) throw Error()
      // Guest checkouts return only a receipt. Never disclose personal details by order reference.
      return res.json({ verified: row.payment_status === 'completed', payment_status: row.payment_status,
        enrollment: { orderId, startsAt: row.starts_at, endsAt: row.ends_at,
          ...(owner && owner === row.user_id ? { journey: row.journey, email: row.email, fullName: row.full_name } : {}) } })
    } catch {
      return res.status(503).json({ error: 'Please retry verification. Do not pay again.' })
    }
  }
  return res.status(400).end()
}
