import { useEffect, useState } from 'react'
import { LANGUAGE_BY_CODE } from '@/i18n/catalogue'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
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
  startAt: string
  endAt: string
  mentorName: string
  sessionLanguage?: string
}

type Step = 'confirm' | 'payment' | 'processing' | 'done'

// Format ₹ (always paid, never free)
function formatPrice(priceCents: number, currency = 'INR') {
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
  const { t, language } = useI18n()

  const [step, setStep] = useState<Step>('confirm')
  const [booking, _setBooking] = useState<BookingResult | null>(null)
  const [checkingPrice, setCheckingPrice] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [phone,setPhone]=useState('')
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  const [mentorLanguages, setMentorLanguages] = useState<string[]>([])
  const [sessionLanguage, setSessionLanguage] = useState<string>('English')

  useEffect(() => {
    if (!slug) return
    supabase
      .from('hm_mentors')
      .select('languages')
      .eq('slug', slug).is('archived_at', null)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.languages && Array.isArray(data.languages) && data.languages.length > 0) {
          setMentorLanguages(data.languages)
          const studentPref = user?.preferredMentorshipLanguages?.[0]
          const preferredName = studentPref && (LANGUAGE_BY_CODE[studentPref]?.english ?? studentPref)
          if (preferredName && data.languages.includes(preferredName)) {
            setSessionLanguage(preferredName!)
          } else {
            setSessionLanguage(data.languages[0])
          }
        }
      })
  }, [slug, user])

  useEffect(() => {
    let cancelled = false
    async function checkSessionCount() {
      try {
        if (!slug || !state?.service?.id) {
          if (!cancelled) setCheckingPrice(false)
          return
        }
        const res = await fetch(`${API_BASE}/api/book?mentorSlug=${encodeURIComponent(slug)}&serviceId=${encodeURIComponent(state.service.id)}`)
        if (res.ok) {
          await res.json()
          if (!cancelled) setCheckingPrice(false)
          return
        }
        if (!cancelled) setCheckingPrice(false)
      } catch {
        if (!cancelled) setCheckingPrice(false)
      } finally {
        if (!cancelled) setCheckingPrice(false)
      }
    }
    checkSessionCount()
    return () => { cancelled = true }
  }, [slug])

  if (!state?.service || !state?.startAt) {
    return <Navigate to={`/mentor/${slug}`} replace />
  }

  const { service, startAt, timezone } = state
  const start = new Date(startAt)
  const end = new Date(start.getTime() + service.durationMinutes * 60 * 1000)

  function formatDate(d: Date) {
    return d.toLocaleDateString(language + '-IN', {
      weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
      timeZone: timezone,
    })
  }
  function formatTime(d: Date) {
    return d.toLocaleTimeString(language + '-IN', { hour: '2-digit', minute: '2-digit', timeZone: timezone })
  }

  const displayPriceCents = service.priceCents
  const displayCurrency = service.currency || 'INR'

  async function confirmBooking() {
    if (submitting || !import.meta.env.HELPAMART_SANDBOX) return
    if (!user) { navigate(`/login?next=/mentor/${slug}`); return }

    setSubmitting(true)
    setStep('processing')

    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData?.session?.access_token
      if (!token) throw new Error('Session expired. Please sign in again.')

      // Every session is paid — Cashfree flow only
      const res = await fetch(`${API_BASE}/api/cashfree`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'X-Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({
          action: 'init-paid-booking', phone, expectedPriceCents: displayPriceCents,
          mentorSlug: slug,
          serviceId: service.id || service.title,
          startAt,
          timezone,
          sessionLanguage,
        }),
      })

      const json = await res.json().catch(() => ({}))

      if (!res.ok) {
        const errData = json as { error?: string; code?: string }
        throw new Error(errData.error || 'Failed to initiate payment. Please try again.')
      }

      const { booking_id, payment_session_id, order_id, cashfree_environment } = json as {
        booking_id: string
        payment_session_id: string
        order_id: string
        cashfree_environment?: string
      }

      if (json.resume) {
        navigate('/booking-payment-result?order_id=' + encodeURIComponent(order_id))
        return
      }
      if (cashfree_environment !== 'sandbox' || json.amount_cents !== displayPriceCents) throw Error('Payments are unavailable.')
      sessionStorage.setItem('pendingBookingId', booking_id)
      sessionStorage.setItem('cashfreeOrderId', order_id)
      sessionStorage.setItem('cashfreePaymentSessionId', payment_session_id)
      sessionStorage.setItem('cashfreeEnvironment', cashfree_environment)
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
              environment={(sessionStorage.getItem('cashfreeEnvironment') || 'sandbox') as 'sandbox' | 'production'}
              onSuccess={({ orderId }) => {
                sessionStorage.removeItem('pendingBookingId')
                sessionStorage.removeItem('cashfreeOrderId')
                sessionStorage.removeItem('cashfreePaymentSessionId')
                sessionStorage.removeItem('cashfreeEnvironment')
                navigate('/booking-payment-result?order_id=' + encodeURIComponent(orderId))
              }}
              onError={(error: string) => {
                toast(error, 'error')
              }}
              onCancel={() => {
                setStep('confirm')
                sessionStorage.removeItem('pendingBookingId')
                sessionStorage.removeItem('cashfreeOrderId')
                sessionStorage.removeItem('cashfreePaymentSessionId')
                sessionStorage.removeItem('cashfreeEnvironment')
              }}
              onRetry={() => {
                setStep('confirm')
                sessionStorage.removeItem('pendingBookingId')
                sessionStorage.removeItem('cashfreeOrderId')
                sessionStorage.removeItem('cashfreePaymentSessionId')
                sessionStorage.removeItem('cashfreeEnvironment')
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
          <div className="relative z-10">
            <BookingSuccessDisplay
              mentorName={booking.mentorName}
              startAt={booking.startAt}
              endAt={booking.endAt}
              timezone={timezone}
              meetUrl={meetUrl}
              priceCents={booking.priceCents}
              currency={booking.currency}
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
          <h1 className="text-display-md font-display text-navy mb-1">{t('booking.confirmTitle')}</h1>
          <p className="text-grey text-sm mb-8">{t('booking.confirmSub')}</p>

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
                <p className="text-lg font-bold text-ink">
                  {formatPrice(displayPriceCents, displayCurrency)}
                </p>
              </div>
              {checkingPrice ? (
                <div className="flex items-center gap-1.5 text-secondary text-sm">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {t('booking.calculating')}
                </div>
              ) : null}
            </div>
          </div>

          <div className="bg-lavender/35 border border-lavender-deep/20 rounded-2xl p-4 mb-6">
            <p className="text-xs text-ink/80 leading-relaxed">
              {t('booking.googleMeetNote')}
            </p>
          </div>

          {!import.meta.env.HELPAMART_SANDBOX ? <p role="status">Payments are temporarily unavailable.</p> : <label className="field-label mb-4">Payment phone number
            <input className="field-input" type="tel" autoComplete="tel-national" maxLength={10} placeholder="10 digits" value={phone}
              onChange={e=>setPhone(e.target.value.replace(/\D/g,''))}/>
          </label>}
          <button
            onClick={confirmBooking}
            disabled={!import.meta.env.HELPAMART_SANDBOX || step === 'processing' || submitting || checkingPrice || phone.length!==10}
            className="btn-ink w-full disabled:opacity-60"
          >
            {step === 'processing' ? t('booking.confirming') : t('booking.confirmBtn')}
          </button>
        </motion.div>
      </div>
    </div>
    )
  }
