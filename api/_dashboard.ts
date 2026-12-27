import type { SupabaseClient } from '@supabase/supabase-js'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import {
  isCircuitOpen,
  isHostingerSmtpEnabled,
  isMissingTableError,
  resetResendCircuitBreaker,
  resolveEmailProvider,
} from './_emailService.js'
import { resolvePaymentsMode } from './_cashfree.js'
import { settleBooking } from './_settle.js'
import { finalize } from './_finalize.js'

const views: Record<string, [string, string, string, boolean?]> = {
  users: ['hm_profiles', 'id,full_name,email,updated_at', 'updated_at'],
  mentors: ['hm_mentors', 'id,name,role,company,slug,status,verification_state,is_verified,archived_at,language_details,services,updated_at', 'updated_at'],
  bookings: ['hm_bookings', 'id,service_title,status,start_at,end_at,timezone,price_cents,currency,payment_status,cashfree_order_id,cashfree_payment_id,paid_at,meet_link,calendar_event_id,calendar_status,notes,mentor_id,mentee_id,created_at,updated_at', 'start_at'],
  payments: ['hm_bookings', 'id,service_title,price_cents,currency,payment_status,paid_at,cashfree_order_id,cashfree_payment_id,status,created_at,updated_at', 'created_at'],
  payment_orders: ['hm_payment_orders', 'id,booking_id,merchant_order_id,provider_order_id,amount_cents,currency,order_status,order_expires_at,created_at', 'created_at'],
  meet_calendar: ['hm_bookings', 'id,service_title,status,payment_status,start_at,end_at,timezone,meet_link,calendar_event_id,calendar_status,updated_at', 'start_at'],
  email_monitoring: ['hm_email_queue', 'id,reference_id,kind,recipient_email,status,attempts,max_attempts,last_error_code,last_error,next_retry_at,sent_at,created_at', 'created_at'],
  payouts: ['hm_payouts', 'id,mentor_id,amount_cents,currency,status,created_at,paid_at', 'created_at'],
  refunds: ['hm_bookings', 'id,price_cents,currency,payment_status,status,cashfree_order_id', 'updated_at'],
  community: ['hm_moderation', 'id,reason,state,created_at,post:hm_community_posts(title,body),reply:hm_community_replies(body)', 'created_at', true],
  udaan: ['hm_udaan_enrollments', 'id,full_name,journey,custom_goal,experience_level,communication_preference,availability_preference,payment_status,amount_cents,enrollment_status,mentor_id,ends_at', 'created_at'],
  enquiries: ['hm_contact_enquiries', 'id,reference_id,name,email,topic,message,owner_email_status,customer_email_status,created_at', 'created_at'],
  notifications: ['hm_email_queue', 'id,reference_id,kind,recipient_email,status,attempts,max_attempts,last_error_code,last_error,next_retry_at,sent_at,created_at', 'created_at'],
  audit: ['hm_review_history', 'id,mentor_id,actor_id,action,previous_state,next_state,note,created_at', 'created_at'],
  operations: ['hm_events', 'id,kind,actor_id,subject_id,details,created_at', 'created_at', true],
  courses: ['hm_courses', 'id,slug,title,course_date,price_cents,currency,level,status,instructor_name,delivery_mode,capacity,created_at', 'created_at'],
  course_registrations: ['hm_course_registrations', 'id,reference_id,course_slug,course_title,amount_cents,full_name,email,phone,current_status,institution,ai_level,coding_experience,learning_objective,preferred_language,enrollment_status,payment_status,created_at', 'created_at'],
}

async function safeCount(db: SupabaseClient, table: string, configure?: (q: any) => any): Promise<number> {
  try {
    let q: any = db.from(table).select('id', { count: 'exact', head: true })
    if (configure) q = configure(q)
    const { count, error } = await q
    if (error) return 0
    return count || 0
  } catch {
    return 0
  }
}

export async function dashboard(db: SupabaseClient, userId: string, req: VercelRequest, res: VercelResponse) {
  const enabled = process.env.HELPAMART_OPERATIONS === 'enabled'
  if (req.method === 'POST') {
    const { action, subject, value = '' } = req.body || {}
    if (action === 'booking.retry_meeting' || action === 'booking.retry_calendar') {
      if (typeof subject !== 'string' || !/^[a-f0-9-]{36}$/.test(subject)) {
        return res.status(400).json({ error: 'Valid booking ID required.' })
      }
      try {
        const result = await finalize(db, null, subject, crypto.randomUUID(), { allowAdminRetry: true })
        await db.from('hm_events').insert({
          subject_id: subject,
          actor_id: userId,
          kind: action,
          details: { calendarStatus: result.booking.calendarStatus, ok: true },
        }).then(() => undefined, () => undefined)
        return res.json({ saved: true, result })
      } catch (err) {
        const msg = (err as Error)?.message || 'Meeting provisioning failed.'
        return res.status(409).json({ error: msg === 'MEET_PENDING' ? 'Conference creation is still pending at Google. Retry shortly.' : 'Meeting provisioning unavailable. Verify Google connection and payment status.' })
      }
    }
    if (action === 'booking.recheck_payment' || action === 'booking.reconcile') {
      if (typeof subject !== 'string' || !/^[a-f0-9-]{36}$/.test(subject)) {
        return res.status(400).json({ error: 'Valid booking ID required.' })
      }
      const { data: row } = await db
        .from('hm_bookings')
        .select('id,cashfree_order_id,payment_status,status,meet_link')
        .eq('id', subject)
        .maybeSingle()
      if (!row?.cashfree_order_id) {
        return res.status(404).json({ error: 'Booking has no Cashfree order reference to recheck.' })
      }
      try {
        const settled = await settleBooking(db, row.cashfree_order_id)
        let finalized = false
        if (action === 'booking.reconcile' && settled?.payment_status === 'completed' && !settled.meet_link) {
          try {
            await finalize(db, null, row.id, crypto.randomUUID(), { allowAdminRetry: true })
            finalized = true
          } catch {
            finalized = false
          }
        }
        await db.from('hm_events').insert({
          subject_id: subject,
          actor_id: userId,
          kind: action,
          details: { paymentStatus: settled?.payment_status || row.payment_status, finalized },
        }).then(() => undefined, () => undefined)
        return res.json({ saved: true, paymentStatus: settled?.payment_status || row.payment_status, finalized })
      } catch {
        return res.status(503).json({ error: 'Could not verify payment with Cashfree right now. No status was forced.' })
      }
    }
    if (action === 'email.retry_failed') {
      if (typeof subject !== 'string' || !/^[a-f0-9-]{36}$/.test(subject)) {
        return res.status(400).json({ error: 'Valid email queue ID required.' })
      }
      const { data: updated, error } = await db
        .from('hm_email_queue')
        .update({ status: 'queued', attempts: 0, next_retry_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq('id', subject)
        .in('status', ['dead'])
        .select('id')
        .maybeSingle()
      if (error) return res.status(503).json({ error: 'Could not requeue email job.' })
      if (!updated) return res.status(409).json({ error: 'Only permanently failed (dead) jobs can be individually retried.' })
      await db.from('hm_events').insert({
        subject_id: subject,
        actor_id: userId,
        kind: 'email.retry_failed',
        details: { ok: true },
      }).then(() => undefined, () => undefined)
      return res.json({ saved: true })
    }
    if (action === 'circuit.reset.resend') {
      const ok = await resetResendCircuitBreaker(db)
      if (!ok) return res.status(503).json({ error: 'Could not reset Resend circuit breaker.' })
      return res.json({ saved: true })
    }
    if (action === 'circuit.reset') {
      const { error } = await db
        .from('hm_email_circuit_breaker')
        .upsert({ id: 'default', state: 'closed', reason: null, last_error_code: null, last_error: null, updated_at: new Date().toISOString() })
      if (error) return res.status(503).json({ error: isMissingTableError(error) ? 'Email reliability migration pending.' : 'Could not reset circuit breaker.' })
      return res.json({ saved: true })
    }
    if (
      !enabled ||
      typeof subject !== 'string' ||
      !/^[a-f0-9-]{36}$/.test(subject) ||
      typeof value !== 'string' ||
      value.length > 400 ||
      !['notify', 'udaan.assign', 'udaan.complete', 'booking.cancel', 'delivery.retry', 'hidden', 'dismissed'].includes(action)
    ) {
      return res.status(400).json({ error: 'Action unavailable.' })
    }
    const result = ['hidden', 'dismissed'].includes(action)
      ? await db.rpc('hm_moderate', { report: subject, actor: userId, decision: action })
      : await db.rpc('hm_manage', { subject, actor: userId, action, value })
    if (result.error || !result.data) return res.status(409).json({ error: 'Action declined. Refresh the current record.' })
    return res.json({ saved: true })
  }

  const view = String(req.query.view)
  if (view === 'overview') {
    const [
      profiles,
      mentorsTotal,
      mentorsSubmitted,
      mentorsUnderReview,
      mentorsChanges,
      mentorsApproved,
      mentorsPublished,
      mentorsSuspended,
      bookingsTotal,
      bookingsUpcoming,
      bookingsCompleted,
      bookingsCancelled,
      bookingsVerifiedPayments,
      bookingsPendingPayments,
      bookingsFailedMeeting,
      bookingsRefundPending,
      udaanTotal,
      enquiriesCount,
      failedEmailCount,
    ] = await Promise.all([
      safeCount(db, 'hm_profiles'),
      safeCount(db, 'hm_mentors', q => q.is('archived_at', null)),
      safeCount(db, 'hm_mentors', q => q.eq('verification_state', 'submitted').is('archived_at', null)),
      safeCount(db, 'hm_mentors', q => q.eq('verification_state', 'under_review').is('archived_at', null)),
      safeCount(db, 'hm_mentors', q => q.eq('verification_state', 'changes_requested').is('archived_at', null)),
      safeCount(db, 'hm_mentors', q => q.eq('verification_state', 'approved').is('archived_at', null)),
      safeCount(db, 'hm_mentors', q => q.eq('status', 'published').is('archived_at', null)),
      safeCount(db, 'hm_mentors', q => q.eq('verification_state', 'suspended').is('archived_at', null)),
      safeCount(db, 'hm_bookings'),
      safeCount(db, 'hm_bookings', q => q.eq('status', 'confirmed').gt('start_at', new Date().toISOString())),
      safeCount(db, 'hm_bookings', q => q.eq('status', 'completed')),
      safeCount(db, 'hm_bookings', q => q.eq('status', 'cancelled')),
      safeCount(db, 'hm_bookings', q => q.eq('payment_status', 'completed')),
      safeCount(db, 'hm_bookings', q => q.in('status', ['reserved', 'payment_pending', 'pending'])),
      safeCount(db, 'hm_bookings', q => q.eq('status', 'paid_pending_meeting')),
      safeCount(db, 'hm_bookings', q => q.eq('status', 'refund_pending')),
      safeCount(db, 'hm_udaan_enrollments'),
      safeCount(db, 'hm_contact_enquiries'),
      safeCount(db, 'hm_email_queue', q => q.in('status', ['paused', 'dead'])),
    ])

    let grossRevenueCents = 0
    try {
      const { data: paid } = await db
        .from('hm_bookings')
        .select('price_cents')
        .eq('payment_status', 'completed')
        .gt('price_cents', 0)
        .limit(1000)
      if (Array.isArray(paid)) {
        grossRevenueCents = paid.reduce((sum, r) => sum + (Number(r.price_cents) || 0), 0)
      }
    } catch {
      grossRevenueCents = 0
    }

    const mentorEarningsCents = Math.floor((grossRevenueCents * 7000 + 5000) / 10000)
    const platformCommissionCents = grossRevenueCents - mentorEarningsCents

    let circuitState: { state: string; reason: string | null; available: boolean } = {
      state: 'unknown',
      reason: null,
      available: false,
    }
    try {
      const { data: cb, error: cbErr } = await db
        .from('hm_email_circuit_breaker')
        .select('state, reason')
        .eq('id', 'default')
        .maybeSingle()
      if (!cbErr && cb) {
        circuitState = { state: cb.state, reason: cb.reason, available: true }
      }
    } catch {
      circuitState = { state: 'unknown', reason: null, available: false }
    }

    return res.json({
      counts: {
        profiles,
        mentors: mentorsTotal,
        submitted: mentorsSubmitted,
        under_review: mentorsUnderReview,
        changes_requested: mentorsChanges,
        approved: mentorsApproved,
        published: mentorsPublished,
        suspended: mentorsSuspended,
        bookings: bookingsTotal,
        upcoming_sessions: bookingsUpcoming,
        completed_sessions: bookingsCompleted,
        cancelled_bookings: bookingsCancelled,
        verified_payments: bookingsVerifiedPayments,
        pending_payments: bookingsPendingPayments,
        failed_meeting_provisioning: bookingsFailedMeeting,
        refund_pending: bookingsRefundPending,
        udaan_enrollments: udaanTotal,
        contact_enquiries: enquiriesCount,
        failed_notifications: failedEmailCount,
      },
      revenue: {
        grossRevenueCents,
        mentorEarningsCents,
        platformCommissionCents,
        currency: 'INR',
      },
      circuitState,
      enabled,
    })
  }

  if (view === 'settings') {
    let circuit = { state: 'unknown', reason: null as string | null, last_error_code: null as string | null, available: false }
    try {
      const { data, error } = await db
        .from('hm_email_circuit_breaker')
        .select('state, reason, last_error_code')
        .eq('id', 'default')
        .maybeSingle()
      if (!error && data) circuit = { ...data, available: true }
    } catch {
      // Optional table
    }
    const resendCircuit = await isCircuitOpen(db, 'resend')
    const paymentsMode = resolvePaymentsMode(process.env)
    const cashfreeCredentialsConfigured = Boolean(process.env.CASHFREE_APP_ID?.trim() && process.env.CASHFREE_SECRET_KEY?.trim())
    const cashfreeEnvironment = process.env.CASHFREE_ENVIRONMENT || 'unset'
    const liveCheckoutEnabled = process.env.CASHFREE_LIVE_ENABLED === 'true'
    const webhookSecretSet = Boolean(process.env.CASHFREE_WEBHOOK_SECRET?.trim())
    const merchantConfigurationValid =
      cashfreeCredentialsConfigured &&
      process.env.APP_URL === 'https://helpamart.com' &&
      ((process.env.VERCEL_ENV === 'production' && cashfreeEnvironment === 'production' && liveCheckoutEnabled) ||
        (process.env.VERCEL_ENV !== 'production' && cashfreeEnvironment === 'sandbox'))
    const googleOAuthConfigured = Boolean(
      process.env.GOOGLE_CLIENT_ID?.trim() &&
        process.env.GOOGLE_CLIENT_SECRET?.trim() &&
        process.env.GOOGLE_MEET_REDIRECT_URI?.trim() &&
        process.env.GOOGLE_MEET_ORGANIZER_EMAIL?.trim(),
    )
    let googleMeet: { connected: boolean; status: string; updatedAt: string | null; accountEmail: string | null } = {
      connected: false,
      status: 'unknown',
      updatedAt: null,
      accountEmail: null,
    }
    let paymentDatabaseReady = false
    let bookingReservationReady = false
    let lastSchedulerRunAt: string | null = null
    let failedBackgroundJobs = 0
    try {
      const [gRes, poRes, paRes, peRes, readyRes, hbRes, deadEmailRes] = await Promise.all([
        db.from('hm_google_service_connections').select('key,status,account_email,updated_at').eq('key', 'helpamart_meet').maybeSingle(),
        db.from('hm_payment_orders').select('id').limit(0),
        db.from('hm_payment_attempts').select('id').limit(0),
        db.from('hm_payment_events').select('id').limit(0),
        db.rpc('helpamart_release_ready'),
        db.from('hm_events').select('created_at').eq('kind', 'scheduler.heartbeat').order('created_at', { ascending: false }).limit(1).maybeSingle(),
        db.from('hm_email_queue').select('id', { count: 'exact', head: true }).eq('status', 'dead'),
      ])
      if (!gRes.error && gRes.data) {
        googleMeet = {
          connected: gRes.data.status === 'connected',
          status: String(gRes.data.status || 'unknown'),
          updatedAt: gRes.data.updated_at ? String(gRes.data.updated_at) : null,
          accountEmail: gRes.data.account_email ? String(gRes.data.account_email) : null,
        }
      }
      paymentDatabaseReady = !poRes.error && !paRes.error && !peRes.error
      bookingReservationReady = !readyRes.error && readyRes.data === true
      lastSchedulerRunAt = !hbRes.error && hbRes.data?.created_at ? String(hbRes.data.created_at) : null
      failedBackgroundJobs = deadEmailRes.count || 0
    } catch {
      // Optional diagnostic query
    }
    const cronSecretValid = (process.env.CRON_SECRET || '').trim().length >= 32
    const reminderSchedulerActive = enabled && cronSecretValid
    const primaryProvider = resolveEmailProvider(process.env)
    const resendConfigured = primaryProvider === 'resend' && Boolean(process.env.RESEND_API_KEY?.trim()) && !resendCircuit.open
    return res.json({
      enabled,
      rows: [],
      settings: {
        minSessionPriceCents: 4900,
        maxSessionPriceCents: 5000000,
        mentorShareBps: 7000,
        platformShareBps: 3000,
        dailyEmailLimit: Number(process.env.EMAIL_DAILY_LIMIT || 500),
        primaryProvider,
        resendConfigured,
        hostingerSmtpEnabled: isHostingerSmtpEnabled(process.env),
        smtpSender: 'Helpamart <hello@helpamart.com>',
        circuit,
        resendCircuit,
        payments: {
          mode: paymentsMode,
          cashfreeEnvironment,
          liveEnabledFlag: liveCheckoutEnabled,
          credentialsPresent: cashfreeCredentialsConfigured,
          webhookSecretSet,
          webhookUrl: 'https://helpamart.com/api/cashfree-webhook',
          webhookVersion: '2025-01-01',
          googleMeet,
          googleMeetScopeHint: 'Verify calendar.events scope at /admin/meet before activating live paid bookings.',
        },
        readiness: {
          cashfreeCredentialsConfigured,
          cashfreeEnvironmentConfigured: cashfreeEnvironment,
          liveCheckoutEnabled,
          merchantConfigurationValid,
          paymentDatabaseReady,
          webhookHandlerReady: cashfreeCredentialsConfigured || webhookSecretSet,
          bookingReservationReady,
          googleCalendarConnected: googleMeet.connected,
          googleMeetCapabilityAvailable: googleOAuthConfigured && googleMeet.connected,
          resendConfigured,
          resendWebhookConfigured: Boolean(process.env.RESEND_WEBHOOK_SECRET?.trim()),
          reminderSchedulerActive,
          lastSchedulerRunAt,
          failedBackgroundJobs,
        },
      },
    })
  }

  const offset = Number(req.query.offset || 0)
  if (!Object.hasOwn(views, view) || !Number.isSafeInteger(offset) || offset < 0 || offset > 100000) {
    return res.status(400).end()
  }
  const [table, fields, order, advanced] = views[view]
  if (advanced && !enabled) return res.status(503).json({ error: 'Operations workflows await activation.' })

  let query = db.from(table).select(fields).order(order, { ascending: false }).order('id').range(offset, offset + 19)
  if (view === 'payments') query = query.gt('price_cents', 0)
  if (view === 'refunds') query = query.or('payment_status.eq.refunded,and(status.eq.cancelled,payment_status.eq.completed)')

  const result = await query
  if (result.error) {
    if (isMissingTableError(result.error)) {
      return res.json({ rows: [], enabled, migrationPending: true, table })
    }
    throw result.error
  }
  return res.json({ rows: result.data, enabled })
}
