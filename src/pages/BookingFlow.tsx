import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/components/ui/Toast'
import { useI18n } from '@/i18n'
import { CashfreeCheckout } from '@/components/ui/CashfreeCheckout'
import BookingSuccessDisplay from '@/components/BookingSuccessDisplay'
import type { MentorService } from '@/types'

type State = {
  service: MentorService
  startAt: string
  timezone: string
}

type BookingResult = {
  id: string
  meetUrl?: string
  meetLink: string
  status: string
  priceCents: number
  currency: string
  isFirstSession: boolean
  startAt: string
  endAt: string
  mentorName: string
  sessionLanguage?: string
}

type Step = 'confirm' | 'payment' | 'processing' | 'done'

// Format ₹ or Free
function formatPrice(priceCents: number, currency = 'INR') {
  if (priceCents === 0) return 'Free'
  const amount = Math.round(priceCents / 100)
  if (currency === 'INR') return `₹${amount}`
  if (currency === 'USD') return `$${amount}`
  return `${currency} ${amount}`
}

// Canonical API base — in production this is the same origin (Vercel serverless).
// In local dev the Vite proxy forwards /api → Express on :8787.
const API_BASE = ''

export default function BookingFlow() {
  const { slug } = useParams<{ slug: string }>()
  const { state } = useLocation() as { state: State }
  const navigate = useNavigate()
  const { user } = useAuth()
  const { toast } = useToast()
  const { t } = useI18n()

  const [step, setStep] = useState<Step>('confirm')
  const [booking, setBooking] = useState<BookingResult | null>(null)
  const [isFirstSession, setIsFirstSession] = useState<boolean | null>(null)
  const [checkingPrice, setCheckingPrice] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  const [mentorLanguages, setMentorLanguages] = useState<string[]>([])
  const [sessionLanguage, setSessionLanguage] = useState<string>('English')

  useEffect(() => {
    if (!slug) return
    supabase
      .from('mentors')
      .select('languages')
      .eq('slug', slug)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.languages && Array.isArray(data.languages) && data.languages.length > 0) {
          setMentorLanguages(data.languages)
          const studentPref = user?.preferredMentorshipLanguages?.[0]
          if (studentPref && data.languages.some((l: string) => l.toLowerCase() === studentPref.toLowerCase())) {
            setSessionLanguage(studentPref)
          } else {
            setSessionLanguage(data.languages[0])
          }
        }
      })
  }, [slug, user])

  if (!state?.service || !state?.startAt) {
    navigate(`/mentor/${slug}`, { replace: true })
    return null
  }

  const { service, startAt, timezone } = state
  const start = new Date(startAt)
  const end = new Date(start.getTime() + service.durationMinutes * 60 * 1000)

  function formatDate(d: Date) {
    return d.toLocaleDateString('en-IN', {
      weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
      timeZone: timezone,
    })
  }
  function formatTime(d: Date) {
    return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: timezone })
  }

  // Determine first-session-free status from server (authoritative per-mentor tracking)
  useEffect(() => {
    let cancelled = false

    async function checkSessionCount() {
      try {
        if (!slug) {
          if (!cancelled) setCheckingPrice(false)
          return
        }
        const res = await fetch(`${API_BASE}/api/book?mentorSlug=${encodeURIComponent(slug)}`)
        if (res.ok) {
          const data = await res.json()
          if (!cancelled) {
            const isFirst = Boolean(data.isFirstSession)
            setIsFirstSession(isFirst)
            console.log('[BOOKING] Mentor authoritative first session check: isFirst=', isFirst)
          }
          return
        }
        if (!cancelled) setIsFirstSession(false)
      } catch (err) {
        console.error('[BOOKING] Session count error:', err)
        if (!cancelled) setIsFirstSession(false)
      } finally {
        if (!cancelled) setCheckingPrice(false)
      }
    }

    checkSessionCount()
    return () => { cancelled = true }
  }, [slug])

  const displayPriceCents = isFirstSession === true ? 0 : (service.priceCents ?? 9900)
  const displayCurrency = service.currency || 'INR'

  async function confirmBooking() {
    if (submitting) return
    if (!user) { navigate(`/login?next=/mentor/${slug}`); return }

    setSubmitting(true)
    setStep('processing')

    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData?.session?.access_token
      if (!token) throw new Error('Session expired. Please sign in again.')

      // FLOW A: FREE FIRST SESSION
      if (displayPriceCents === 0) {
        console.log('[BOOKING] Free session flow - calling /api/book directly')
        
        const res = await fetch(`${API_BASE}/api/book`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            'X-Idempotency-Key': idempotencyKey,
          },
          body: JSON.stringify({
            mentorSlug: slug,
            serviceId: service.id,
            startAt,
            timezone,
            sessionLanguage,
          }),
        })

        const json = await res.json().catch(() => ({}))

        if (!res.ok) {
          const errData = json as { error?: string; code?: string }
          if (errData?.code === 'FREE_SESSION_ALREADY_CLAIMED') {
            setIsFirstSession(false)
            setStep('confirm')
            setSubmitting(false)
            toast('The first free session for this mentor has been claimed. Every subsequent session with this mentor is ₹99.', 'error')
            return
          }
          throw new Error(errData.error || 'Failed to create free booking. Please try again.')
        }

        const result = json as { booking: BookingResult }
        const meetUrl = result?.booking?.meetUrl || result?.booking?.meetLink
        if (!result?.booking?.id || !meetUrl) {
          throw new Error('Google Meet room could not be created. Please try again.')
        }

        if (result?.booking?.id && sessionLanguage) {
          try {
            await supabase
              .from('bookings')
              .update({ session_language: sessionLanguage })
              .eq('id', result.booking.id)
          } catch (e) {
            console.warn('[BOOKING] session_language update note:', e)
          }
        }

        console.log('[BOOKING] Free booking created successfully:', result.booking.id)
        setBooking({ ...result.booking, meetLink: meetUrl, meetUrl, sessionLanguage })
        setStep('done')
        return
      }

      // FLOW B: PAID SESSION (CASHFREE)
      console.log('[BOOKING] Paid session flow - calling /api/cashfree to init order')
      
      const res = await fetch(`${API_BASE}/api/cashfree`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: 'init-paid-booking',
          mentorSlug: slug,
          serviceId: service.id,
          startAt,
          timezone,
          sessionLanguage,
        }),
      })

      const json = await res.json().catch(() => ({}))

      if (!res.ok) {
        const errData = json as { error?: string; code?: string }
        if (errData?.code === 'FIRST_SESSION_FREE') {
          setIsFirstSession(true)
          setStep('confirm')
          setSubmitting(false)
          toast('Your first session with this mentor is free. You can confirm your booking without payment.', 'success')
          return
        }
        throw new Error(errData.error || 'Failed to initiate payment. Please try again.')
      }

      const { booking_id, payment_session_id, order_id, cashfree_environment } = json as {
        booking_id: string
        payment_session_id: string
        order_id: string
        cashfree_environment?: string
      }

      console.log('[BOOKING] Cashfree order initialized:', order_id)

      // Store for Cashfree component
      sessionStorage.setItem('pendingBookingId', booking_id)
      sessionStorage.setItem('cashfreeOrderId', order_id)
      sessionStorage.setItem('cashfreePaymentSessionId', payment_session_id)
      if (cashfree_environment) {
        sessionStorage.setItem('cashfreeEnvironment', cashfree_environment)
      }

      setStep('payment')
    } catch (err: unknown) {
      const msg = (err as Error).message || 'Booking failed. Please try again.'
      toast(msg, 'error')
      setStep('confirm')
    } finally {
      setSubmitting(false)
    }
  }


  if (step === 'payment') {
    const bookingId = sessionStorage.getItem('pendingBookingId')

    if (!bookingId) {
      return (
        <div className="min-h-screen bg-ivory flex items-center justify-center p-6">
          <div className="max-w-md w-full text-center">
            <p className="text-red-600">Error: Payment initialization failed.</p>
            <button
              onClick={() => {
                setStep('confirm')
                sessionStorage.removeItem('pendingBookingId')
                sessionStorage.removeItem('cashfreeOrderId')
                sessionStorage.removeItem('cashfreePaymentSessionId')
                sessionStorage.removeItem('cashfreeEnvironment')
              }}
              className="mt-4 text-blue-600 hover:underline"
            >
              Go Back
            </button>
          </div>
        </div>
      )
    }

    return (
      <div className="min-h-screen bg-ivory flex items-center justify-center p-6">
        <div className="max-w-md w-full">
          <button
            onClick={() => {
              setStep('confirm')
              sessionStorage.removeItem('pendingBookingId')
              sessionStorage.removeItem('cashfreeOrderId')
              sessionStorage.removeItem('cashfreePaymentSessionId')
              sessionStorage.removeItem('cashfreeEnvironment')
            }}
            className="flex items-center gap-2 text-sm text-grey hover:text-navy transition-colors mb-8 group"
          >
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
            Back
          </button>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white rounded-3xl shadow-soft p-8"
          >
            <h1 className="text-display-md font-display text-navy mb-1">Complete payment</h1>
            <p className="text-grey text-sm mb-8">Secure payment via Cashfree</p>

            <CashfreeCheckout
              bookingId={bookingId}
              orderId={sessionStorage.getItem('cashfreeOrderId') || ''}
              paymentSessionId={sessionStorage.getItem('cashfreePaymentSessionId') || ''}
              amount={displayPriceCents}
              currency={displayCurrency}
              environment={(sessionStorage.getItem('cashfreeEnvironment') as 'sandbox' | 'production') || 'sandbox'}
              onSuccess={async () => {
                const paidOrderId = sessionStorage.getItem('cashfreeOrderId') || ''
                // Clear transient session storage markers once payment verified
                sessionStorage.removeItem('pendingBookingId')
                sessionStorage.removeItem('cashfreeOrderId')
                sessionStorage.removeItem('cashfreePaymentSessionId')
                sessionStorage.removeItem('cashfreeEnvironment')
                
                // Finalize paid booking (generates Google Meet room idempotently)
                try {
                  const { data: sessionData } = await supabase.auth.getSession()
                  const token = sessionData?.session?.access_token
                  if (!token) throw new Error('Session expired')

                  const res = await fetch(`${API_BASE}/api/book-finalize`, {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      'Authorization': `Bearer ${token}`,
                    },
                    body: JSON.stringify({ bookingId }),
                  })

                  const json = await res.json().catch(() => ({}))
                  if (!res.ok) throw new Error(json.error || 'Failed to finalize booking')

                  const result = json as { booking: BookingResult }
                  setBooking(result.booking)
                  setStep('done')
                } catch (err) {
                  toast((err as Error).message || 'Failed to finalize booking', 'error')
                  if (paidOrderId) {
                    navigate(`/booking-payment-result?order_id=${encodeURIComponent(paidOrderId)}`)
                    return
                  }
                  setStep('confirm')
                }
              }}
              onError={(error: string) => {
                toast(error, 'error')
              }}
              onCancel={() => {
                setStep('confirm')
                sessionStorage.removeItem('pendingBookingId')
                sessionStorage.removeItem('cashfreeOrderId')
                sessionStorage.removeItem('cashfreePaymentSessionId')
              }}
              onRetry={() => {
                setStep('confirm')
                sessionStorage.removeItem('pendingBookingId')
                sessionStorage.removeItem('cashfreeOrderId')
                sessionStorage.removeItem('cashfreePaymentSessionId')
              }}
            />

            <div className="bg-lavender/35 border border-lavender-deep/20 rounded-2xl p-4 mt-6">
              <p className="text-xs text-ink/80 leading-relaxed">
                Your booking will be confirmed after successful payment.
                A Google Meet link will be generated and sent to both you and your mentor.
              </p>
            </div>
          </motion.div>
        </div>
      </div>
    )
  }

  // ── Success screen ────────────────────────────────────────────────────────
  if (step === 'done' && booking) {
    const meetUrl = booking.meetUrl || booking.meetLink

    return (
      <div className="min-h-screen bg-ivory flex items-center justify-center p-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-md w-full bg-white rounded-3xl shadow-[0_20px_60px_rgba(7,26,53,0.12)] p-8 text-center relative overflow-hidden"
        >
          {/* Premium confetti burst — soft gold particles (FREE only) */}
          {booking.isFirstSession && <ConfettiBurst />}

          <div className="relative z-10">
            <BookingSuccessDisplay
              mentorName={booking.mentorName}
              startAt={booking.startAt}
              endAt={booking.endAt}
              timezone={timezone}
              meetUrl={meetUrl}
              priceCents={booking.priceCents}
              currency={booking.currency}
              isFirstSession={booking.isFirstSession}
            />
          </div>
        </motion.div>
      </div>
    )
  }

  // ── Confirm screen ────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-ivory flex items-center justify-center p-6">
      <div className="max-w-md w-full">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-sm text-grey hover:text-navy transition-colors mb-8 group cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
          {t('booking.back')}
        </button>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="bg-white rounded-3xl shadow-soft p-8"
        >
          <h1 className="text-display-md font-display text-navy mb-1">{t('booking.title')}</h1>
          <p className="text-grey text-sm mb-8">{t('booking.subtitle')}</p>

          <div className="bg-ivory-light rounded-2xl p-5 space-y-4 mb-8">
            <div>
              <p className="text-xs text-grey font-medium uppercase tracking-wider mb-1">{t('booking.session')}</p>
              <p className="font-semibold text-navy">{service.title}</p>
              <p className="text-sm text-grey mt-0.5">{service.durationMinutes} min · {service.format}</p>
            </div>
            <div className="h-px bg-grey-soft" />
            <div>
              <p className="text-xs text-grey font-medium uppercase tracking-wider mb-1">{t('booking.dateTime')}</p>
              <p className="font-semibold text-navy">{formatDate(start)}</p>
              <p className="text-sm text-grey mt-0.5">{formatTime(start)} – {formatTime(end)} · {timezone}</p>
            </div>
            <div className="h-px bg-grey-soft" />
            <div>
              <label htmlFor="session-language-select" className="text-xs text-grey font-medium uppercase tracking-wider block mb-1">
                {t('booking.sessionLanguage')}
              </label>
              {mentorLanguages.length > 0 ? (
                <select
                  id="session-language-select"
                  value={sessionLanguage}
                  onChange={e => setSessionLanguage(e.target.value)}
                  className="field-input py-2 text-sm cursor-pointer"
                >
                  {mentorLanguages.map(l => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="text-sm font-semibold text-navy">English</p>
              )}
              <p className="text-[0.6875rem] text-grey mt-1">
                {t('booking.sessionLanguageHint')}
              </p>
            </div>
            <div className="h-px bg-grey-soft" />
            <div className="flex justify-between items-center">
              <div>
                <p className="text-xs text-secondary font-medium uppercase tracking-wider">{t('booking.total')}</p>
                {isFirstSession === true ? (
                  <p className="text-[0.6875rem] font-semibold text-lavender-deep mt-0.5">{t('booking.firstFreeNote')}</p>
                ) : (
                  <p className="text-[0.6875rem] text-secondary mt-0.5">{t('booking.subsequentNote')}</p>
                )}
              </div>
              {checkingPrice ? (
                <div className="flex items-center gap-1.5 text-secondary text-sm">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {t('booking.calculating')}
                </div>
              ) : (
                <p className="text-lg font-bold text-ink">
                  {formatPrice(displayPriceCents, displayCurrency)}
                </p>
              )}
            </div>
          </div>

          <div className="bg-lavender/35 border border-lavender-deep/20 rounded-2xl p-4 mb-6">
            <p className="text-xs text-ink/80 leading-relaxed">
              {t('booking.googleMeetNote')}
            </p>
          </div>

          <button
            onClick={confirmBooking}
            disabled={step === 'processing' || submitting || checkingPrice}
            className="btn-ink w-full disabled:opacity-60"
          >
            {step === 'processing' ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t('booking.confirming')}
              </>
            ) : (
              t('booking.confirmBtn')
            )}
          </button>
        </motion.div>
      </div>
    </div>
  )
}

// ─── Premium celebration: soft gold confetti burst ────────────────────────────
// Uses Framer Motion to animate a small number of minimal gold/cream particles
// that burst outward for ~1 second on the booking success screen.
// Deliberately subtle — no childish colors, no full-screen takeover.
function ConfettiBurst() {
  const particles = Array.from({ length: 18 }, (_, i) => ({
    id: i,
    // Alternate between Helpamart lime, lavender, and ink
    color: i % 3 === 0 ? '#C9EE8B' : i % 3 === 1 ? '#DCD6F5' : '#151515',
    angle: (360 / 18) * i,
    distance: 60 + (i % 4) * 20,
    size: i % 3 === 0 ? 6 : 4,
    delay: (i % 5) * 0.04,
    shape: i % 2 === 0 ? 'circle' : 'rect',
  }))

  return (
    <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden">
      <AnimatePresence>
        {particles.map(p => {
          const rad = (p.angle * Math.PI) / 180
          const x = Math.cos(rad) * p.distance
          const y = Math.sin(rad) * p.distance
          return (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, x: 0, y: 0, scale: 0 }}
              animate={{ opacity: [0, 1, 1, 0], x, y, scale: [0, 1, 1, 0.5] }}
              transition={{ duration: 1.1, delay: p.delay, ease: 'easeOut' }}
              style={{
                position: 'absolute',
                width: p.size,
                height: p.shape === 'rect' ? p.size * 2 : p.size,
                borderRadius: p.shape === 'circle' ? '50%' : 2,
                backgroundColor: p.color,
                opacity: 0.7,
              }}
            />
          )
        })}
      </AnimatePresence>
    </div>
  )
}
