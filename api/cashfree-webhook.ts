import { serverDb } from './_auth.js'
import { validOrderId, validWebhook } from './_cashfree.js'
import { reconcileRefund, settleBooking, settleUdaan } from './_settle.js'
import { finalize } from './_finalize.js'

// Web Request handler preserves the exact signed bytes, including decimal formatting.
export async function POST(request: Request) {
  const raw = new Uint8Array(await request.arrayBuffer())
  if (!validWebhook(raw, request.headers.get('x-webhook-timestamp'), request.headers.get('x-webhook-signature'))) {
    return new Response(null, { status: 403 })
  }
  const requestId = crypto.randomUUID()
  try {
    const event = JSON.parse(new TextDecoder().decode(raw))
    const refund = event.data?.refund
    if (refund?.refund_status==='SUCCESS' && validOrderId(refund.order_id)) {
      await reconcileRefund(serverDb(),refund.order_id)
      return Response.json({received:true})
    }
    const orderId = event.data?.order?.order_id
    if (!validOrderId(orderId)) return new Response(null, { status: 400 })
    // One failed attempt does not invalidate an order. Recheck success with the provider.
    if (event.type !== 'PAYMENT_SUCCESS_WEBHOOK' || event.data?.payment?.payment_status !== 'SUCCESS') {
      return Response.json({ received: true })
    }
    const db = serverDb()
    if (orderId.startsWith('UDAAN-')) {
      const enrollment = await settleUdaan(db, orderId)
      if (enrollment && enrollment.payment_status === 'pending') throw Error()
    } else {
      const booking = await settleBooking(db, orderId)
      if (booking && booking.payment_status !== 'completed') throw Error()
      if (booking && booking.status === 'pending' && !booking.meet_link) {
        try {
          await finalize(db, booking.mentee_id, booking.id, requestId)
        } catch {
          // Payment is durable. Browser or My Bookings can resume without another order.
          console.warn('[CASHFREE] session awaiting finalization', { requestId })
        }
      }
    }
    return Response.json({ received: true })
  } catch {
    console.error('[CASHFREE] webhook reconciliation failed', { requestId })
    return new Response(null, { status: 503 })
  }
}
