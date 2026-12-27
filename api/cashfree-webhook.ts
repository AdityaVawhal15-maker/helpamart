import { serverDb } from './_auth.js'
import { minorUnits, paymentsEnabled, validOrderId, validWebhook } from './_cashfree.js'
import { reconcileRefund, settleBooking, settleUdaan } from './_settle.js'
import { finalize } from './_finalize.js'

function isMissingTable(err: unknown): boolean {
  const code = (err as { code?: string })?.code
  return code === '42P01' || code === 'PGRST205'
}

// Web Request handler preserves the exact signed bytes, including decimal formatting.
export async function POST(request: Request) {
  if (process.env.VERCEL_ENV === 'production' && !paymentsEnabled()) return new Response(null, { status: 503 })
  const raw = new Uint8Array(await request.arrayBuffer())
  if (!validWebhook(raw, request.headers.get('x-webhook-timestamp'), request.headers.get('x-webhook-signature'))) {
    return new Response(null, { status: 403 })
  }
  const hasDb = !!process.env.SUPABASE_URL && !!process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!paymentsEnabled() && hasDb) return new Response(null, { status: 503 })
  const requestId = crypto.randomUUID()
  try {
    const event = JSON.parse(new TextDecoder().decode(raw))
    const eventType = String(event.type || 'UNKNOWN')
    const refund = event.data?.refund
    const payment = event.data?.payment
    const orderId = refund?.order_id || event.data?.order?.order_id
    if (!validOrderId(orderId)) return new Response(null, { status: 400 })
    const isSuccessAction =
      refund?.refund_status === 'SUCCESS' ||
      (eventType === 'PAYMENT_SUCCESS_WEBHOOK' && payment?.payment_status === 'SUCCESS')
    if (!paymentsEnabled()) {
      return isSuccessAction ? new Response(null, { status: 503 }) : Response.json({ received: true })
    }
    if (!hasDb) {
      if (!isSuccessAction) return Response.json({ received: true })
      throw Error('Database unavailable')
    }

    const db = serverDb()
    const providerPaymentId = payment?.cf_payment_id ? String(payment.cf_payment_id) : null
    const providerEventId = [
      eventType,
      orderId,
      refund?.cf_refund_id || providerPaymentId || 'none',
      refund?.refund_status || payment?.payment_status || 'none',
    ]
      .join(':')
      .slice(0, 195)

    // Durable webhook deduplication in hm_payment_events (safe no-op if already seen or table absent).
    let alreadyProcessed = false
    const peInsert = await db.from('hm_payment_events').insert({
      provider_event_id: providerEventId,
      provider_payment_id: providerPaymentId,
      event_type: eventType.slice(0, 100),
      signature_verified: true,
      processing_status: 'processing',
      processing_attempts: 1,
      diagnostic_metadata: { requestId, orderId },
    })
    if (peInsert.error) {
      if (peInsert.error.code === '23505') {
        const existingEvt = await db
          .from('hm_payment_events')
          .select('processing_status')
          .eq('provider_event_id', providerEventId)
          .maybeSingle()
        if (existingEvt.data?.processing_status === 'completed') alreadyProcessed = true
      } else if (!isMissingTable(peInsert.error)) {
        throw peInsert.error
      }
    }

    if (process.env.HELPAMART_OPERATIONS === 'enabled') {
      const target = orderId.startsWith('UDAAN-') ? 'hm_udaan_enrollments' : 'hm_bookings'
      const row = await db.from(target).select('id').eq('cashfree_order_id', orderId).maybeSingle()
      if (row.error || !row.data) throw Error()
      const provider = String(refund?.cf_refund_id || payment?.cf_payment_id || '')
      const state = String(refund?.refund_status || payment?.payment_status || '')
      if (provider && state) {
        const eventRow = await db.from('hm_events').insert({
          subject_id: row.data.id,
          kind: refund ? 'refund.received' : 'payment.received',
          dedupe: [orderId, refund ? 'refund' : 'charge', provider, state].join('/'),
          details: { provider, state, requestId },
        })
        if (eventRow.error && eventRow.error.code !== '23505') throw eventRow.error
      }
    }

    // Record individual payment attempt (never overwriting a confirmed payment).
    if (payment?.cf_payment_id && !orderId.startsWith('UDAAN-')) {
      const po = await db
        .from('hm_payment_orders')
        .select('id,amount_cents')
        .eq('merchant_order_id', orderId)
        .maybeSingle()
      if (!po.error && po.data) {
        const attemptCents = minorUnits(payment.payment_amount) ?? po.data.amount_cents
        const attemptStatus =
          payment.payment_status === 'SUCCESS'
            ? 'success'
            : payment.payment_status === 'FAILED'
              ? 'failed'
              : payment.payment_status === 'USER_DROPPED'
                ? 'cancelled'
                : 'pending'
        const att = await db.from('hm_payment_attempts').upsert(
          {
            order_id: po.data.id,
            provider_payment_id: String(payment.cf_payment_id),
            amount_cents: attemptCents,
            currency: payment.payment_currency === 'INR' ? 'INR' : 'INR',
            payment_status: attemptStatus,
            payment_method_category: typeof payment.payment_group === 'string' ? payment.payment_group.slice(0, 60) : null,
            verification_result: { webhookType: eventType, status: payment.payment_status },
            failure_reason:
              attemptStatus === 'failed' && typeof payment.payment_message === 'string'
                ? payment.payment_message.slice(0, 240)
                : null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'provider_payment_id' },
        )
        if (att.error && !isMissingTable(att.error)) {
          console.warn('[CASHFREE] payment attempt log skipped', { requestId, code: att.error.code })
        }
      }
    }

    if (alreadyProcessed) {
      return Response.json({ received: true, duplicate: true })
    }

    if (refund?.refund_status === 'SUCCESS' && validOrderId(refund.order_id)) {
      await reconcileRefund(db, refund.order_id)
    } else if (
      eventType === 'REFUND_STATUS_WEBHOOK' &&
      refund?.refund_status &&
      ['PENDING', 'ONHOLD'].includes(String(refund.refund_status).toUpperCase()) &&
      validOrderId(refund.order_id) &&
      !refund.order_id.startsWith('UDAAN-')
    ) {
      await db
        .from('hm_bookings')
        .update({ payment_status: 'refund_pending', updated_at: new Date().toISOString() })
        .eq('cashfree_order_id', refund.order_id)
        .eq('payment_status', 'completed')
    } else if (eventType === 'PAYMENT_SUCCESS_WEBHOOK' && payment?.payment_status === 'SUCCESS') {
      if (orderId.startsWith('UDAAN-')) {
        const enrollment = await settleUdaan(db, orderId)
        if (enrollment && enrollment.payment_status === 'pending') throw Error()
      } else {
        const booking = await settleBooking(db, orderId)
        if (booking && booking.payment_status !== 'completed') throw Error()
        if (booking && booking.status === 'paid_pending_meeting' && !booking.meet_link) {
          try {
            await finalize(db, booking.mentee_id, booking.id, requestId)
          } catch {
            console.warn('[CASHFREE] session awaiting finalization', { requestId })
          }
        }
      }
    } else if (
      ['PAYMENT_FAILED_WEBHOOK', 'PAYMENT_USER_DROPPED_WEBHOOK'].includes(eventType) &&
      !orderId.startsWith('UDAAN-')
    ) {
      // Safe non-regression: ONLY mark pending/reserved bookings failed; never overwrite paid or confirmed rows.
      await db
        .from('hm_bookings')
        .update({ payment_status: 'failed', updated_at: new Date().toISOString() })
        .eq('cashfree_order_id', orderId)
        .in('status', ['reserved', 'payment_pending', 'pending'])
        .eq('payment_status', 'pending')
    }
    // Non-success events (FAILED / USER_DROPPED / PENDING) are durably logged above
    // and never overwrite a previously completed payment or confirmed booking.

    await db
      .from('hm_payment_events')
      .update({ processing_status: 'completed', processed_at: new Date().toISOString() })
      .eq('provider_event_id', providerEventId)
    return Response.json({ received: true })
  } catch {
    console.error('[CASHFREE] webhook reconciliation failed', { requestId })
    return new Response(null, { status: 503 })
  }
}
