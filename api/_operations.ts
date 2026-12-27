import type { SupabaseClient } from '@supabase/supabase-js'
import { cashfree, minorUnits, validOrderId } from './_cashfree.js'
import { sendEmailSafe } from './_emailService.js'
import { sweepUpcomingBookingReminders } from './_reminders.js'

const subjects:Record<string,string>={
  'mentor.submitted':'Mentor application submitted',
  'mentor.under_review':'Your application is being reviewed',
  'mentor.changes_requested':'Changes requested on your application',
  'mentor.approved':'Mentor application approved',
  'mentor.rejected':'Mentor application decision',
  'mentor.suspended':'Your mentor profile has been suspended',
  'booking.confirmed':'Booking confirmed and Google Meet link ready',
  'booking.cancelled':'Session cancelled',
  'booking.rescheduled':'Session rescheduled',
  'booking.expired':'Your unpaid reservation has expired',
  'booking.refund_pending':'Booking cancellation awaiting refund review',
  'booking.payment_pending':'Booking payment pending',
  'booking.completed':'Session completed',
  'booking.reminder':'Your mentorship session starts soon',
  'payment.completed':'Payment confirmed',
  'payment.refunded':'Refund confirmed',
  'meet.disconnected':'Reconnect Google Meet',
}

export function nextDelivery(attempt:number,knownFailure:boolean){
  if(!knownFailure) return 'uncertain'
  return attempt>=5?'dead':'queued'
}

// One atomic claim per invocation. Never replay an ambiguous SMTP acceptance.
async function deliver(db:SupabaseClient) {
  const claim=await db.rpc('hm_claim_delivery').maybeSingle()
  if(claim.error) throw claim.error
  const job=claim.data as {id:string; event_id:string;recipient?:string;attempts:number;audience:string}|null
  if(!job) return false
  let state='sent', acceptedUnknown=false
  try {
    const event=await db.from('hm_events').select('kind,subject_id,created_at').eq('id',job.event_id).single()
    if(event.error || !subjects[event.data.kind]) throw Error()
    // Reconciled reminder engine: booking reminders (24h/1h/10m/after) are sent ONLY through
    // hm_email_queue via sweepUpcomingBookingReminders(). Skip legacy booking.reminder rows and
    // stale pre-activation deliveries older than 24h so no duplicate or historical emails fire.
    const eventAgeMs = Date.now() - Date.parse(event.data.created_at)
    if (event.data.kind === 'booking.reminder' || (Number.isFinite(eventAgeMs) && eventAgeMs > 24 * 60 * 60_000)) {
      const skipped = await db.from('hm_deliveries').update({ state: 'dead', updated_at: new Date().toISOString() })
        .eq('id', job.id).eq('state', 'sending').select('id').single()
      if (skipped.error) throw skipped.error
      return true
    }
    const admin=job.audience==='admin'
    const email=admin ? process.env.ADMIN_NOTIFICATION_EMAIL :
      (await db.from('hm_profiles').select('email').eq('id',job.recipient!).single()).data?.email
    const {APP_URL:origin}=process.env
    if(!email || !/^[^\s,;<>@]+@[^\s,;<>@]+$/.test(email) ||
       (process.env.VERCEL_ENV==='production' && origin!=='https://helpamart.com') ||
       !origin || !origin.startsWith('https://') || (process.env.VERCEL_ENV==='preview' &&
         (origin!=='https://'+process.env.VERCEL_BRANCH_URL || email!==process.env.TEST_RECIPIENT))) throw Error()
    const path=admin?'/admin':event.data.kind.startsWith('mentor.')?'/mentor-dashboard':'/dashboard'
    const subject=admin && event.data.kind==='mentor.submitted'?'Mentor review required':subjects[event.data.kind]
    acceptedUnknown=true
    const result=await sendEmailSafe({
      referenceId:job.id,
      kind:event.data.kind,
      idempotencyKey:`ops:${job.id}`,
      replyTo:'hello@helpamart.com',
      to:email,
      subject,
      messageId:'<'+job.id+'@helpamart.com>',
      text:subject+'. Sign in to view the details. '+origin+path,
      maxRetries:0,
      db,
    })
    if(!result.sent){
      const retryable=['timeout','connection','temporary_smtp','rate_limited'].includes(result.errorClass||'')
      state=nextDelivery(job.attempts,retryable||['auth_failed','account_suspended','recipient_rejected','circuit_open','config_missing'].includes(result.errorClass||''))
      if(['auth_failed','account_suspended','circuit_open'].includes(result.errorClass||'')) state='dead'
      acceptedUnknown=false
    }
  } catch {
    state=nextDelivery(job.attempts,!acceptedUnknown)
  }
  const saved=await db.from('hm_deliveries').update({state,updated_at:new Date().toISOString(),
    due_at:new Date(Date.now()+60000*2**job.attempts).toISOString()}).eq('id',job.id).eq('state','sending').select('id').single()
  if(saved.error) throw saved.error
  return true
}

export async function processJobs(db:SupabaseClient) {
  const now=new Date().toISOString()
  // Expire unpaid reservations (reserved/payment_pending) — never paid bookings.
  const due=await db.from('hm_bookings').select('id,cashfree_order_id,price_cents,payment_status,status')
    .in('status', ['reserved','payment_pending']).lt('expires_at',now).is('meet_claim',null).order('expires_at').limit(3)
  if(due.error) throw due.error
  let held=0
  for(const row of due.data) {
    // Never auto-expire paid bookings
    if(row.payment_status==='completed') continue
    if(!validOrderId(row.cashfree_order_id)){held++;continue}
    try{
      const order=await cashfree('/orders/'+row.cashfree_order_id)
      if(order.order_id!==row.cashfree_order_id || minorUnits(order.order_amount)!==row.price_cents ||
         order.order_currency!=='INR' || !['EXPIRED','TERMINATED'].includes(order.order_status)){held++;continue}
    } catch {held++;continue}
    const result=await db.from('hm_bookings').update({status:'expired',payment_status:'failed'})
      .eq('id',row.id).eq('payment_status',row.payment_status).in('status', ['reserved','payment_pending']).is('meet_claim',null).lt('expires_at',now)
    if(result.error) throw result.error
  }
  // Legacy hm_reminders() (:60/:30 generic email) is superseded by sweepUpcomingBookingReminders()
  // (24h, 1h, 10m, post-session branded Resend templates in hm_email_queue with per-window idempotency).
  const scheduledReminders=await sweepUpcomingBookingReminders(db)
  let processed=0
  while(processed<4 && await deliver(db)) processed++
  return {processed,held,scheduledReminders,reminderEngine:'hm_email_queue_24h_1h_10m_after'}
}
