import { CashfreeCheckout } from '@/components/ui/CashfreeCheckout'
/**
 * HELPAMART — /booking-payment-result
 *
 * Post-payment return page for Cashfree Live/Production payments.
 * Cashfree redirects here after payment attempt with order_id in query string.
 *
 * This component:
 * 1. Extracts order_id from URL
 * 2. Calls backend to verify payment with Cashfree
 * 3. Shows appropriate success/failure/pending state
 * 4. Triggers booking finalization if payment successful
 * 5. Displays session details and Google Meet link
 */

import { useEffect, useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { X, Clock } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import BookingSuccessDisplay from '@/components/BookingSuccessDisplay'

type PaymentState = 'loading' | 'verifying' | 'success' | 'failed' | 'pending' | 'error'

interface BookingDetails {
  id: string
  mentorName: string
  mentorPhoto?: string | null
  serviceTitle: string
  startAt: string
  endAt: string
  timezone: string
  meetUrl: string
  calendarStatus?: string | null
  sessionLanguage?: string | null
  amount: number
  currency: string
}

type StageKey = 'payment' | 'secured' | 'meet' | 'calendar' | 'email'
const PROGRESS_STAGES: Array<{ key: StageKey; label: string }> = [
  { key: 'payment', label: 'Payment verified' },
  { key: 'secured', label: 'Session secured' },
  { key: 'meet', label: 'Google Meet generated' },
  { key: 'calendar', label: 'Calendar invitations sent' },
  { key: 'email', label: 'Confirmation emails processed' },
]

export default function BookingPaymentResult() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user, loading: authLoading } = useAuth()
  const [state, setState] = useState<PaymentState>('loading')
  const [doneStages, setDoneStages] = useState<Record<StageKey, boolean>>({
    payment: false,
    secured: false,
    meet: false,
    calendar: false,
    email: false,
  })
  const [booking, setBooking] = useState<BookingDetails | null>(null)
  const [resumeId, setResumeId] = useState('')
  const [checkout, setCheckout] = useState<{booking_id:string; amount_cents:number; order_id:string; payment_session_id:string; cashfree_environment:'sandbox' | 'production'} | null>(null)
  const [errorMsg, setErrorMsg] = useState('')

  const orderId = searchParams.get('order_id')

  useEffect(() => {
    setCheckout(null)
    setResumeId('')
    setBooking(null)
    if (!orderId) {
      setState('error')
      setErrorMsg('Missing order ID')
      return
    }

    // Wait for auth context to load
    if (authLoading) {
      setState('loading')
      return
    }

    // If user is not authenticated, prompt them to sign in
    if (!user) {
      setState('error')
      setErrorMsg('Your session has expired. Please sign in to continue.')
      return
    }

    let active = true
    const verifyAndFinalize = async () => {
      setState('verifying')

      try {
        // Get fresh session token
        const { data: { session } } = await supabase.auth.getSession()
        if (!active) return
        if (!session?.access_token) {
          setState('error')
          setErrorMsg('Your session has expired. Please sign in again.')
          return
        }

        // Step 1: Call backend to verify payment with Cashfree
        const verifyRes = await fetch('/api/cashfree-verify-payment', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ orderId }),
        })

        if (!active) return
        if (!verifyRes.ok) {
          const errorData = await verifyRes.json().catch(() => ({}))
          const msg = (errorData as any).error || 'Failed to verify payment'

          // If 401, session might have expired, show retry option
          if (verifyRes.status === 401) {
            setState('error')
            setErrorMsg('Session expired. Please refresh the page to try again.')
            return
          }

          setState('error')
          setErrorMsg(msg)
          return
        }

        const verifyData = await verifyRes.json()
        if (!active) return
        setResumeId(verifyData.canResume ? verifyData.bookingId : '')

        if (verifyData.paymentStatus === 'completed') {
          setDoneStages(prev => ({ ...prev, payment: true, secured: true }))
          // If booking already has a Meet link (e.g. from prior finalization or recovery), display success immediately
          if (verifyData.meetLink) {
            setDoneStages({
              payment: true,
              secured: true,
              meet: true,
              calendar: verifyData.calendarStatus === 'created',
              email: true,
            })
            setBooking({
              id: verifyData.bookingId,
              mentorName: verifyData.mentorName,
              mentorPhoto: verifyData.mentorPhoto || null,
              serviceTitle: verifyData.serviceTitle,
              startAt: verifyData.startAt,
              endAt: verifyData.endAt,
              timezone: verifyData.timezone,
              meetUrl: verifyData.meetLink,
              calendarStatus: verifyData.calendarStatus || null,
              sessionLanguage: verifyData.sessionLanguage || null,
              amount: verifyData.amount,
              currency: verifyData.currency,
            })
            setState('success')
            return
          }

          // Step 2: Call book-finalize to complete the flow
          const finalizeRes = await fetch('/api/book-finalize', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({ bookingId: verifyData.bookingId }),
          })

          if (!active) return
          if (!finalizeRes.ok) {
            // Payment IS verified — do NOT alarm the user or ask them to pay again.
            setBooking({
              id: verifyData.bookingId,
              mentorName: verifyData.mentorName,
              mentorPhoto: verifyData.mentorPhoto || null,
              serviceTitle: verifyData.serviceTitle,
              startAt: verifyData.startAt,
              endAt: verifyData.endAt,
              timezone: verifyData.timezone,
              meetUrl: '',
              calendarStatus: verifyData.calendarStatus || null,
              sessionLanguage: verifyData.sessionLanguage || null,
              amount: verifyData.amount,
              currency: verifyData.currency,
            })
            setState('success')
            return
          }

          const finalizeData = await finalizeRes.json()
          if (!active) return
          setDoneStages({
            payment: true,
            secured: true,
            meet: Boolean(finalizeData.booking.meetUrl),
            calendar: finalizeData.booking.calendarStatus === 'created',
            email: true,
          })

          // Display success with booking details
          setBooking({
            id: finalizeData.booking.id,
            mentorName: verifyData.mentorName,
            mentorPhoto: verifyData.mentorPhoto || null,
            serviceTitle: verifyData.serviceTitle,
            startAt: verifyData.startAt,
            endAt: verifyData.endAt,
            timezone: verifyData.timezone,
            meetUrl: finalizeData.booking.meetUrl,
            calendarStatus: finalizeData.booking.calendarStatus || null,
            sessionLanguage: finalizeData.booking.sessionLanguage || verifyData.sessionLanguage || null,
            amount: verifyData.amount,
            currency: verifyData.currency,
          })

          setState('success')
        } else if (verifyData.paymentStatus === 'failed') {
          setState('failed')
          setErrorMsg("Your payment wasn't completed. You can try again.")
        } else if (verifyData.paymentStatus === 'pending') {
          setState('pending')
          setErrorMsg(
            "We're checking your payment with Cashfree. Please don't pay again — check My Bookings in a few moments.",
          )
        }
      } catch (err: any) {
        if (!active) return
        const msg = err?.message || 'An unexpected error occurred'
        setState('error')
        setErrorMsg(msg)
      }
    }

    void verifyAndFinalize()
    return () => { active = false }
  }, [orderId, user?.id, authLoading])

  // Auto-poll when payment succeeded but Google Meet link is still being generated
  useEffect(() => {
    if (state !== 'success' || !booking || booking.meetUrl || !orderId || !user) return
    let cancelled = false
    let polls = 0
    const timer = window.setInterval(async () => {
      polls += 1
      if (cancelled || polls > 12) {
        window.clearInterval(timer)
        return
      }
      try {
        const { data: { session } } = await supabase.auth.getSession()
        if (!session?.access_token || cancelled) return
        const res = await fetch('/api/cashfree-verify-payment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
          body: JSON.stringify({ orderId }),
        })
        if (!res.ok) return
        const data = await res.json()
        if (!cancelled && data.meetLink) {
          setBooking(prev => prev ? { ...prev, meetUrl: data.meetLink, calendarStatus: data.calendarStatus || prev.calendarStatus } : prev)
          window.clearInterval(timer)
        }
      } catch {
        // silent retry
      }
    }, 5000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [state, booking?.id, booking?.meetUrl, orderId, user?.id])

  async function resume() {
    if (!resumeId) return
    setState('verifying')
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) throw Error()
      const response = await fetch('/api/cashfree', {
        method:'POST', headers:{'Content-Type':'application/json', Authorization:'Bearer '+session.access_token},
        body: JSON.stringify({action:'create-order',bookingId:resumeId}),
      })
      const result = await response.json()
      if (!response.ok || result.order_id !== orderId) throw Error()
      if (result.resume) return window.location.reload()
      if (!result.payment_session_id) throw Error()
      setCheckout(result)
    } catch {
      setState('error')
      setErrorMsg('Could not resume this order. Check payment status before trying again.')
    }
  }

  if (checkout && user) return <main className="max-w-md mx-auto py-32">
    <CashfreeCheckout bookingId={checkout.booking_id} orderId={checkout.order_id}
      paymentSessionId={checkout.payment_session_id} environment={checkout.cashfree_environment}
      amount={checkout.amount_cents} currency="INR" onSuccess={() => window.location.reload()}
      onCancel={() => window.location.reload()} />
  </main>

  return (
    <div className="min-h-screen bg-ivory flex items-center justify-center p-6 py-24">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="max-w-md w-full"
      >
        {state === 'loading' || state === 'verifying' ? (
          <div className="bg-white border border-warm-grey rounded-3xl p-8 text-center space-y-5">
            <div className="w-12 h-12 rounded-full border-3 border-ink border-t-transparent animate-spin mx-auto" />
            <div>
              <h1 className="text-display-md font-display text-ink mb-2">
                {state === 'loading' ? 'Loading order…' : 'Finalizing your session…'}
              </h1>
              <p className="text-secondary text-sm">
                Please keep this window open — you won&apos;t be charged twice.
              </p>
            </div>
            <ol className="text-left max-w-xs mx-auto space-y-3 text-xs pt-3 border-t border-warm-grey">
              {PROGRESS_STAGES.map((stage, idx) => {
                const done = doneStages[stage.key]
                const active = !done && (idx === 0 || doneStages[PROGRESS_STAGES[idx - 1].key])
                return (
                  <li key={stage.key} className={`flex items-center gap-2.5 ${done || active ? 'font-semibold text-ink' : 'text-secondary'}`}>
                    <span
                      className={`h-5 w-5 rounded-full flex items-center justify-center text-[10px] shrink-0 border transition-colors ${
                        done
                          ? 'bg-[#C8EF83] border-[#263D31]/30 text-[#191B18]'
                          : active
                            ? 'bg-[#EAE7F8] border-[#191B18]/25 text-[#191B18] animate-pulse'
                            : 'bg-[#F8F7F2] border-[#191B18]/10 text-[#60665F]'
                      }`}
                      aria-hidden="true"
                    >
                      {done ? '✓' : idx + 1}
                    </span>
                    <span>{stage.label}</span>
                  </li>
                )
              })}
            </ol>
          </div>
        ) : state === 'success' && booking ? (
          <div className="bg-white border border-warm-grey rounded-3xl shadow-[var(--shadow-card)] p-8 text-center relative overflow-hidden">
            <BookingSuccessDisplay
              bookingId={booking.id}
              mentorName={booking.mentorName}
              mentorPhoto={booking.mentorPhoto}
              serviceTitle={booking.serviceTitle}
              studentName={user?.name}
              startAt={booking.startAt}
              endAt={booking.endAt}
              timezone={booking.timezone}
              meetUrl={booking.meetUrl}
              calendarStatus={booking.calendarStatus}
              sessionLanguage={booking.sessionLanguage}
              mentorVerified
              priceCents={booking.amount}
              currency={booking.currency}
              isFirstSession={false}
            />
          </div>
        ) : state === 'failed' ? (
          <div>
            <div className="bg-coral/15 border border-coral rounded-3xl p-8 mb-8 text-center">
              <div className="w-12 h-12 rounded-full bg-coral/25 flex items-center justify-center mx-auto mb-4">
                <X className="w-6 h-6 text-coral-deep" />
              </div>
              <h1 className="text-display-md font-display text-ink mb-2">Payment Failed</h1>
              <p className="text-ink/80 text-sm">{errorMsg}</p>
            </div>

            <div className="flex flex-col gap-3">
              <Button
                onClick={() => navigate(-1)}
                variant="primary"
                className="w-full"
              >
                Try Again
              </Button>
              <Button
                onClick={() => navigate('/')}
                variant="secondary"
                className="w-full"
              >
                Go Home
              </Button>
            </div>
          </div>
        ) : state === 'pending' ? (
          <div>
            <div className="bg-lavender/45 border border-lavender-deep/25 rounded-3xl p-8 mb-8 text-center">
              <div className="w-12 h-12 rounded-full bg-lavender flex items-center justify-center mx-auto mb-4">
                <Clock className="w-6 h-6 text-ink" />
              </div>
              <h1 className="text-display-md font-display text-ink mb-2">Payment Pending</h1>
              <p className="text-ink/80 text-sm">{errorMsg}</p>
            </div>

            <div className="flex flex-col gap-3">
              <Button
                onClick={() => window.location.reload()}
                variant="primary"
                className="w-full"
              >
                Check Status Again
              </Button>
              {resumeId && <Button variant="secondary" onClick={resume} className="w-full">Resume existing checkout</Button>}
              <Button
                onClick={() => navigate('/')}
                variant="secondary"
                className="w-full"
              >
                Go Home
              </Button>
            </div>
          </div>
        ) : (
          <div>
            <div className="bg-coral/15 border border-coral rounded-3xl p-8 mb-8 text-center">
              <div className="w-12 h-12 rounded-full bg-coral/25 flex items-center justify-center mx-auto mb-4">
                <X className="w-6 h-6 text-coral-deep" />
              </div>
              <h1 className="text-display-md font-display text-ink mb-2">Error</h1>
              <p className="text-ink/80 text-sm">{errorMsg || 'Something went wrong'}</p>
            </div>

            <div className="flex flex-col gap-3">
              <Button
                onClick={() => window.location.reload()}
                variant="primary"
                className="w-full"
              >
                Refresh & Try Again
              </Button>
              <Button
                onClick={() => navigate('/dashboard/bookings')}
                variant="outline-gold"
                className="w-full"
              >
                View Your Bookings
              </Button>
              <Button
                onClick={() => navigate('/')}
                variant="outline-gold"
                className="w-full"
              >
                Go Home
              </Button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  )
}
