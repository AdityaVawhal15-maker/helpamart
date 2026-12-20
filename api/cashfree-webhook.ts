import { serverDb } from './_auth.js'
import { sandboxPaymentsAllowed, validOrderId, validWebhook } from './_cashfree.js'
import { reconcileRefund, settleBooking, settleUdaan } from './_settle.js'
import { finalize } from './_finalize.js'

// Web Request handler preserves the exact signed bytes, including decimal formatting.
export async function POST(request: Request) {
  if (process.env.VERCEL_ENV === 'production') return new Response(null, {status:503})
  const raw = new Uint8Array(await request.arrayBuffer())
  if (!validWebhook(raw, request.headers.get('x-webhook-timestamp'), request.headers.get('x-webhook-signature'))) {
    return new Response(null, { status: 403 })
  }
  if (!sandboxPaymentsAllowed()) return new Response(null, {status:503})
  const requestId = crypto.randomUUID()
  try {
    const event = JSON.parse(new TextDecoder().decode(raw))
    const refund = event.data?.refund
    if (process.env.HELPAMART_OPERATIONS==='enabled') {
      const reference=refund?.order_id || event.data?.order?.order_id
      if(!validOrderId(reference)) return new Response(null,{status:400})
      const db=serverDb()
      const target=reference.startsWith('UDAAN-')?'hm_udaan_enrollments':'hm_bookings'
      const row=await db.from(target).select('id').eq('cashfree_order_id',reference).maybeSingle()
      if(row.error || !row.data) throw Error()
      const provider=String(refund?.cf_refund_id || event.data?.payment?.cf_payment_id || '')
      const state=String(refund?.refund_status || event.data?.payment?.payment_status || '')
      if(provider && state) {
        const eventRow=await db.from('hm_events').insert({subject_id:row.data.id,
          kind:refund?'refund.received':'payment.received',dedupe:[reference,refund?'refund':'charge',provider,state].join('/'),
          details:{provider,state,requestId}})
        if(eventRow.error && eventRow.error.code!=='23505') throw eventRow.error
      }
    }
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
