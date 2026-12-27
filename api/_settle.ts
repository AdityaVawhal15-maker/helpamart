import { minorUnits } from './_cashfree.js'
import type { SupabaseClient } from '@supabase/supabase-js'
import { cashfree, validOrderId, successfulPayment } from './_cashfree.js'
import { sendUdaanEnrollmentNotification } from './_udaanEmail.js'

// Only transition a pending order. A webhook and the browser can arrive in either order.
export async function settleBooking(db: SupabaseClient, orderId: string, owner?: string) {
  const read = () => {
    let query = db.from('hm_bookings').select('id,mentee_id,status,payment_status,price_cents,currency,meet_link,calendar_status,service_title,start_at,end_at,timezone,mentor_id,cashfree_order_id,session_language')
      .eq('cashfree_order_id', orderId).eq('payment_provider', 'cashfree')
    if (owner) query = query.eq('mentee_id', owner)
    return query.maybeSingle()
  }
  const { data: booking, error } = await read()
  if (error) throw error
  if (!booking || booking.payment_status === 'refunded') return null
  if (booking.payment_status === 'completed') return booking
  const payment = await successfulPayment(orderId, booking.price_cents, booking.currency)
  if (payment) {
    const now = new Date().toISOString()
    const update = await db.from('hm_bookings').update({ payment_status: 'completed', status: 'paid_pending_meeting', cashfree_payment_id: String(payment.cf_payment_id), paid_at: now, updated_at: now })
      .eq('id', booking.id).in('status',['pending','reserved','payment_pending']).eq('cashfree_order_id', orderId).in('payment_status', ['pending', 'failed'])
    if (update.error) throw update.error
    const poUpdate = await db.from('hm_payment_orders').update({ order_status: 'paid', updated_at: now }).eq('merchant_order_id', orderId)
    if (poUpdate.error && poUpdate.error.code !== '42P01' && poUpdate.error.code !== 'PGRST205') {
      console.warn('[SETTLE] hm_payment_orders update skipped')
    }
    const latest = await read()
    if (latest.error || latest.data?.payment_status !== 'completed') throw Error('Payment reconciliation required')
    return latest.data
  }
  return booking
}

export async function settleUdaan(db: SupabaseClient, orderId: string) {
  const { data, error } = await db.from('hm_udaan_enrollments').select('*').eq('cashfree_order_id', orderId).maybeSingle()
  if (error) throw error
  if (!data || !['pending','failed'].includes(data.payment_status)) return data
  const payment = await successfulPayment(orderId, data.amount_cents, data.currency)
  if (!payment) return data
  const now = new Date()
  const { data: activated, error: updateError } = await db.from('hm_udaan_enrollments').update({
    payment_status: 'completed', enrollment_status: 'active', paid_at: now.toISOString(),
    starts_at: now.toISOString(), ends_at: new Date(now.getTime() + 30 * 86400000).toISOString(),
    cashfree_payment_id: String(payment.cf_payment_id),
  }).eq('id', data.id).eq('cashfree_order_id', orderId).in('payment_status', ['pending','failed'])
    .eq('enrollment_status','pending').select('*').maybeSingle()
  if (updateError) throw updateError
  if (!activated) {
    const latest = await db.from('hm_udaan_enrollments').select('*').eq('id', data.id).single()
    if (latest.error) throw latest.error
    return latest.data
  }
  if (activated.user_id) {
    const result = await db.from('hm_notifications').insert({
      user_id: activated.user_id, title: 'Udaan 30 confirmed',
      message: 'Your 30-day mentorship is confirmed. Our team will reach out soon.',
    })
    if (result.error) console.warn('[UDAAN] notification failed')
  }
  await sendUdaanEnrollmentNotification(activated, db)
  return activated
}

// Reconcile provider-issued refunds. No call to create or initiate a refund.
export function refundedCents(rows: unknown, order: string, payment: string) {
  if(!Array.isArray(rows)) throw Error('Invalid refund response')
  const seen = new Map<string,number>()
  let total = 0
  for(const row of rows){
    if(row.refund_status!=='SUCCESS') continue
    const id = String(row.cf_refund_id || '')
    if(!id || row.order_id!==order || String(row.cf_payment_id)!==payment ||
        row.refund_currency!=='INR' || !/^\d+(\.\d{1,2})?$/.test(String(row.refund_amount))) {
      throw Error('Refund mismatch')
    }
    const cents=minorUnits(row.refund_amount)
    if(!cents)throw Error('Invalid refund amount')
    if(!seen.has(id))total+=cents
    else if(seen.get(id)!==cents) throw Error('Conflicting refund')
    seen.set(id,cents)
  }
  return total
}

export async function reconcileRefund(db: SupabaseClient, orderId: string) {
  if(!validOrderId(orderId)) throw Error('Invalid order')
  const udaan = orderId.startsWith('UDAAN-')
  const table = udaan?'hm_udaan_enrollments':'hm_bookings'
  const {data,error}=await db.from(table)
    .select('id,payment_status,cashfree_payment_id,currency,'+(udaan?'amount_cents,enrollment_status':'price_cents,status'))
    .eq('cashfree_order_id',orderId).maybeSingle()
  if(error) throw error
  if(!data) return
  const row = data as unknown as {id:string;payment_status:string;cashfree_payment_id:string;currency:string;amount_cents:number;price_cents:number;status:string;enrollment_status:string}
  if(row.payment_status==='refunded') return
  if(row.currency!=='INR' || row.payment_status!=='completed' || !row.cashfree_payment_id) throw Error('Unsettled order')
  const total=refundedCents(await cashfree('/orders/'+orderId+'/refunds'),orderId,row.cashfree_payment_id)
  if(total!==(udaan?row.amount_cents:row.price_cents)) throw Error('Partial or unverified refund requires reconciliation')
  const state = udaan?'enrollment_status':'status'
  const updated = await db.from(table).update({payment_status:'refunded',updated_at:new Date().toISOString(),
    ...(row[state]==='completed'?{}:{[state]:'cancelled'})})
    .eq('id',row.id).eq('payment_status','completed').eq(state,row[state]).select('id').single()
  if(updated.error) throw updated.error
}
