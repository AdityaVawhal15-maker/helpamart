import type { SupabaseClient } from '@supabase/supabase-js'
import { successfulPayment } from './_cashfree.js'
import { sendUdaanEnrollmentNotification } from './_udaanEmail.js'

// Only transition a pending order. A webhook and the browser can arrive in either order.
export async function settleBooking(db: SupabaseClient, orderId: string, owner?: string) {
  const read = () => {
    let query = db.from('bookings').select('id,mentee_id,status,payment_status,price_cents,currency,meet_link,service_title,start_at,end_at,timezone,mentor_id,cashfree_order_id')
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
    const update = await db.from('bookings').update({ payment_status: 'completed', paid_at: now, updated_at: now })
      .eq('id', booking.id).eq('cashfree_order_id', orderId).in('payment_status', ['pending', 'failed'])
    if (update.error) throw update.error
    const latest = await read()
    if (latest.error || latest.data?.payment_status !== 'completed') throw Error('Payment reconciliation required')
    return latest.data
  }
  return booking
}

export async function settleUdaan(db: SupabaseClient, orderId: string) {
  const { data, error } = await db.from('udaan_enrollments').select('*').eq('cashfree_order_id', orderId).maybeSingle()
  if (error) throw error
  if (!data || !['pending','failed'].includes(data.payment_status)) return data
  const payment = await successfulPayment(orderId, data.amount_cents, data.currency)
  if (!payment) return data
  const now = new Date()
  const { data: activated, error: updateError } = await db.from('udaan_enrollments').update({
    payment_status: 'completed', enrollment_status: 'active', paid_at: now.toISOString(),
    starts_at: now.toISOString(), ends_at: new Date(now.getTime() + 30 * 86400000).toISOString(),
    cashfree_payment_id: String(payment.cf_payment_id),
  }).eq('id', data.id).eq('cashfree_order_id', orderId).in('payment_status', ['pending','failed'])
    .eq('enrollment_status','pending').select('*').maybeSingle()
  if (updateError) throw updateError
  if (!activated) {
    const latest = await db.from('udaan_enrollments').select('*').eq('id', data.id).single()
    if (latest.error) throw latest.error
    return latest.data
  }
  if (activated.user_id) {
    const result = await db.from('notifications').insert({
      user_id: activated.user_id, title: 'Udaan 30 confirmed',
      message: 'Your 30-day mentorship is confirmed. Our team will reach out soon.',
    })
    if (result.error) console.warn('[UDAAN] notification failed')
  }
  await sendUdaanEnrollmentNotification(activated, db)
  return activated
}
