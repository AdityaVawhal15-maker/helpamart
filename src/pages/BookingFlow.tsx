import { useEffect, useState } from 'react'
import { LANGUAGE_BY_CODE } from '@/i18n/catalogue'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Globe,
  Loader2,
  MessageSquareHeart,
  Pencil,
  ShieldCheck,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/components/ui/Toast'
import { useI18n } from '@/i18n'
import { formatTimezoneLabel, preferredDisplayTimezone } from '@/lib/calendar'
import { dayKey } from '@/lib/slots'
import { CashfreeCheckout } from '@/components/ui/CashfreeCheckout'
import BookingSuccessDisplay from '@/components/BookingSuccessDisplay'
import type { MentorService } from '@/types'

type State = {
  service: MentorService
  startAt: string
  timezone: string
}

type SlotOption = { start: string; end: string; day: string }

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
  calendarStatus?: string | null
}

type Step = 'experience' | 'personalize' | 'review' | 'payment' | 'processing' | 'done'

const STEP_META = [
  { key: 'experience', num: '01', label: 'Choose your session' },
  { key: 'personalize', num: '02', label: 'Personalize your session' },
  { key: 'review', num: '03', label: 'Review and pay' },
  { key: 'payment', num: '04', label: "You're booked" },
] as const

function formatPrice(priceCents: number, currency = 'INR') {
  if (priceCents === 0) return 'Complimentary (₹0)'
  const amount = Math.round(priceCents / 100)
  if (currency === 'INR') return `₹${amount}`
  if (currency === 'USD') return `$${amount}`
  if (currency === 'EUR') return `€${amount}`
  if (currency === 'GBP') return `£${amount}`
  return `${currency} ${amount}`
}

const API_BASE = ''

export default function BookingFlow() {
  const { slug } = useParams<{ slug: string }>()
  const { state } = useLocation() as { state: State | null }
  const navigate = useNavigate()
  const { user, mentor: ownMentor } = useAuth()
  const { toast } = useToast()
  const { t, language } = useI18n()
  const reduce = useReducedMotion()

  const [step, setStep] = useState<Step>('experience')
  const [selectedService, setSelectedService] = useState<MentorService | null>(state?.service ?? null)
  const [selectedStartAt, setSelectedStartAt] = useState<string>(state?.startAt ?? '')
  const [selectedDate, setSelectedDate] = useState<string>(
    state?.startAt ? dayKey(state.startAt, state.timezone || 'Asia/Kolkata') : '',
  )
  const [availableSlotsList, setAvailableSlotsList] = useState<SlotOption[]>([])
  const [slotsLoading, setSlotsLoading] = useState(false)

  const [booking, _setBooking] = useState<BookingResult | null>(null)
  const [checkingPrice, setCheckingPrice] = useState(true)
  const [quotedPriceCents, setQuotedPriceCents] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [processingStage, setProcessingStage] = useState('Securing your session…')
  const [phone, setPhone] = useState('')
  const [notes, setNotes] = useState('')
  const [selectedTopic, setSelectedTopic] = useState('')
  const [offerIsComplimentary, setOfferIsComplimentary] = useState(
    Boolean(state?.service?.isComplimentary && state?.service?.priceCents === 0),
  )
  const [offerTopics, setOfferTopics] = useState<string[]>(state?.service?.discussionTopics || [])
  const [offerPrepInstructions, setOfferPrepInstructions] = useState<string | null>(
    state?.service?.preparationInstructions ?? null,
  )
  const [holdExpiresAt, setHoldExpiresAt] = useState<string | null>(null)
  const [holdCountdown, setHoldCountdown] = useState<string | null>(null)
  const [idempotencyKey] = useState(() => crypto.randomUUID())

  const paymentsMode =
    import.meta.env.HELPAMART_PAYMENTS_MODE ||
    (import.meta.env.HELPAMART_SANDBOX ? 'sandbox' : 'disabled')
  const paymentsReady = paymentsMode === 'sandbox' || paymentsMode === 'live'

  useEffect(() => {
    if (!holdExpiresAt) {
      setHoldCountdown(null)
      return
    }
    const tick = () => {
      const ms = Date.parse(holdExpiresAt) - Date.now()
      if (!Number.isFinite(ms) || ms <= 0) {
        setHoldCountdown('Expired')
        return
      }
      const mins = Math.floor(ms / 60000)
      const secs = Math.floor((ms % 60000) / 1000)
      setHoldCountdown(`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`)
    }
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [holdExpiresAt])

  const [mentorInfo, setMentorInfo] = useState<{
    id: string
    name: string
    role: string
    company: string
    photoUrl: string | null
    languages: string[]
    userId: string | null
    timezone: string
    isVerified: boolean
    services: MentorService[]
  }>({
    id: '',
    name: '',
    role: '',
    company: '',
    photoUrl: null,
    languages: [],
    userId: null,
    timezone: state?.timezone || 'Asia/Kolkata',
    isVerified: false,
    services: state?.service ? [state.service] : [],
  })
  const [sessionLanguage, setSessionLanguage] = useState<string>('English')

  useEffect(() => {
    if (!slug) return
    let cancelled = false
    async function loadMentorDetails() {
      const { data } = await supabase
        .from('hm_mentors')
        .select('id,name,role,company,photo_url,languages,user_id,timezone,is_verified')
        .eq('slug', slug)
        .is('archived_at', null)
        .maybeSingle()
      if (!data || cancelled) return

      let svcRows: any[] | null = null
      const richSvcRes = await supabase
        .from('hm_mentor_services')
        .select('id,title,description,duration_minutes,price_cents,currency,format,active,is_complimentary,discussion_topics,preparation_instructions')
        .eq('mentor_id', data.id)
        .eq('active', true)
        .order('sort_order')
      if (richSvcRes.error && ['42703', 'PGRST204'].includes(String(richSvcRes.error.code || ''))) {
        const legacySvcRes = await supabase
          .from('hm_mentor_services')
          .select('id,title,description,duration_minutes,price_cents,currency,format,active,preparation_instructions')
          .eq('mentor_id', data.id)
          .eq('active', true)
          .order('sort_order')
        svcRows = legacySvcRes.data
      } else {
        svcRows = richSvcRes.data
      }
      if (cancelled) return

      const normalizedServices: MentorService[] = Array.isArray(svcRows)
        ? svcRows.map((s: any) => ({
            id: s.id,
            title: s.title,
            description: s.description || '',
            durationMinutes: s.duration_minutes,
            priceCents: s.price_cents,
            currency: s.currency || 'INR',
            format: s.format || 'online',
            active: true,
            isComplimentary: s.is_complimentary === true,
            discussionTopics: Array.isArray(s.discussion_topics) ? s.discussion_topics : [],
            preparationInstructions: s.preparation_instructions ?? null,
          }))
        : []

      const langs = Array.isArray(data.languages) && data.languages.length > 0 ? data.languages : []
      setMentorInfo({
        id: data.id,
        name: data.name || 'Mentor',
        role: data.role || '',
        company: data.company || '',
        photoUrl: data.photo_url || null,
        languages: langs,
        userId: data.user_id || null,
        timezone: data.timezone || state?.timezone || 'Asia/Kolkata',
        isVerified: data.is_verified === true,
        services: normalizedServices.length > 0 ? normalizedServices : (state?.service ? [state.service] : []),
      })

      if (normalizedServices.length > 0) {
        const match = selectedService?.id
          ? normalizedServices.find(s => s.id === selectedService.id)
          : undefined
        if (match) setSelectedService(match)
        else if (!selectedService) setSelectedService(normalizedServices[0])
      }

      if (langs.length > 0) {
        const studentPref = user?.preferredMentorshipLanguages?.[0]
        const preferredName = studentPref && (LANGUAGE_BY_CODE[studentPref]?.english ?? studentPref)
        if (preferredName && langs.includes(preferredName)) setSessionLanguage(preferredName)
        else setSessionLanguage(langs[0])
      }
    }
    void loadMentorDetails()
    return () => {
      cancelled = true
    }
  }, [slug, user?.id])

  useEffect(() => {
    let cancelled = false
    async function loadAuthoritativeOffer() {
      if (!slug || !selectedService?.id) {
        if (!cancelled) setCheckingPrice(false)
        return
      }
      setCheckingPrice(true)
      setSlotsLoading(true)
      try {
        const res = await fetch(
          `${API_BASE}/api/book?mentorSlug=${encodeURIComponent(slug)}&serviceId=${encodeURIComponent(selectedService.id)}`,
        )
        if (res.ok) {
          const json = await res.json()
          if (!cancelled) {
            if (typeof json.priceCents === 'number' && json.priceCents >= 0) {
              setQuotedPriceCents(json.priceCents)
            }
            setOfferIsComplimentary(Boolean(json.isComplimentary && json.priceCents === 0))
            if (Array.isArray(json.discussionTopics)) {
              setOfferTopics(json.discussionTopics)
              if (json.discussionTopics.length > 0 && !selectedTopic) {
                setSelectedTopic(json.discussionTopics[0])
              }
            }
            setOfferPrepInstructions(typeof json.preparationInstructions === 'string' ? json.preparationInstructions : null)
            if (Array.isArray(json.slots)) {
              setAvailableSlotsList(json.slots)
              if (json.slots.length > 0) {
                const stillOpen = json.slots.some((s: SlotOption) => s.start === selectedStartAt)
                if (!stillOpen && !selectedStartAt) {
                  setSelectedStartAt(json.slots[0].start)
                  setSelectedDate(json.slots[0].day)
                }
              }
            }
          }
        }
      } catch {
        // Fallback silently; server re-validates before checkout
      } finally {
        if (!cancelled) {
          setCheckingPrice(false)
          setSlotsLoading(false)
        }
      }
    }
    void loadAuthoritativeOffer()
    return () => {
      cancelled = true
    }
  }, [slug, selectedService?.id])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [step])

  if (!selectedService || !selectedStartAt) {
    return <Navigate to={`/mentor/${slug}`} replace />
  }

  const effectiveTimezone = mentorInfo.timezone || state?.timezone || 'Asia/Kolkata'
  const displayTimezone = preferredDisplayTimezone(effectiveTimezone)
  const start = new Date(selectedStartAt)
  const end = new Date(start.getTime() + selectedService.durationMinutes * 60 * 1000)

  const displayPriceCents = quotedPriceCents ?? selectedService.priceCents
  const displayCurrency = selectedService.currency || 'INR'
  const isComplimentarySession = Boolean(offerIsComplimentary && displayPriceCents === 0)
  const isSelfBooking = Boolean(
    user?.id && ((mentorInfo.userId && mentorInfo.userId === user.id) || (ownMentor?.slug && ownMentor.slug === slug)),
  )

  const distinctDays = Array.from(new Set(availableSlotsList.map(s => s.day))).slice(0, 14)
  const daySlots = selectedDate
    ? availableSlotsList.filter(s => s.day === selectedDate)
    : availableSlotsList.slice(0, 8)

  function formatDate(d: Date) {
    return d.toLocaleDateString(language + '-IN', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      timeZone: displayTimezone,
    })
  }
  function formatShortDay(dayStr: string) {
    return new Date(`${dayStr}T12:00:00Z`).toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: displayTimezone,
    })
  }
  function formatTime(d: Date) {
    return d.toLocaleTimeString(language + '-IN', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: displayTimezone,
    })
  }

  const activeStepIndex =
    step === 'experience' ? 0 : step === 'personalize' ? 1 : step === 'review' ? 2 : 3

  function clearPendingSession() {
    sessionStorage.removeItem('pendingBookingId')
    sessionStorage.removeItem('cashfreeOrderId')
    sessionStorage.removeItem('cashfreePaymentSessionId')
    sessionStorage.removeItem('cashfreeEnvironment')
  }

  async function confirmBooking() {
    if (!selectedService || submitting || isSelfBooking || (!isComplimentarySession && !paymentsReady)) return
    if (!user) {
      navigate(`/login?next=/mentor/${slug}`)
      return
    }

    setSubmitting(true)
    setStep('processing')
    setProcessingStage('Securing your time slot…')

    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData?.session?.access_token
      if (!token) throw new Error('Session expired. Please sign in again.')

      if (isComplimentarySession) {
        setProcessingStage('Creating your Google Meet room & calendar invite…')
        const res = await fetch(`${API_BASE}/api/book`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            'X-Idempotency-Key': idempotencyKey,
          },
          body: JSON.stringify({
            action: 'book-complimentary',
            expectedPriceCents: 0,
            mentorSlug: slug,
            serviceId: selectedService.id || selectedService.title,
            startAt: selectedStartAt,
            timezone: effectiveTimezone,
            sessionLanguage,
            discussionTopic: selectedTopic || undefined,
            notes: notes.trim() || undefined,
          }),
        })
        const json = await res.json().catch(() => ({}))
        if (!res.ok || !json?.booking) {
          throw new Error((json as { error?: string }).error || 'Could not confirm your complimentary session. Please try again.')
        }
        _setBooking({
          ...json.booking,
          currency: json.booking.currency || displayCurrency,
          priceCents: 0,
        })
        setStep('done')
        return
      }

      setProcessingStage('Preparing secure checkout…')
      const res = await fetch(`${API_BASE}/api/cashfree`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({
          action: 'init-paid-booking',
          phone,
          expectedPriceCents: displayPriceCents,
          mentorSlug: slug,
          serviceId: selectedService.id || selectedService.title,
          startAt: selectedStartAt,
          timezone: effectiveTimezone,
          sessionLanguage,
          notes: notes.trim() || undefined,
        }),
      })

      const json = await res.json().catch(() => ({}))

      if (!res.ok) {
        const errData = json as { error?: string }
        throw new Error(errData.error || 'Checkout could not start. Please try again.')
      }

      const { booking_id, payment_session_id, order_id, cashfree_environment, expires_at } = json as {
        booking_id: string
        payment_session_id: string
        order_id: string
        cashfree_environment?: string
        expires_at?: string
      }

      if (json.resume) {
        setProcessingStage('Confirming your payment…')
        navigate('/booking-payment-result?order_id=' + encodeURIComponent(order_id))
        return
      }
      const expectedEnv = paymentsMode === 'live' ? 'production' : 'sandbox'
      if (cashfree_environment !== expectedEnv || json.amount_cents !== displayPriceCents) {
        throw Error('Online payments are currently unavailable. Please try again later or contact Helpamart support.')
      }
      setProcessingStage('Opening Cashfree…')
      if (expires_at) setHoldExpiresAt(expires_at)
      if (json.google_meet_warning) {
        toast('Checkout is ready. Your Google Meet link will be prepared after payment and emailed to you.', 'info')
      }
      sessionStorage.setItem('pendingBookingId', booking_id)
      sessionStorage.setItem('cashfreeOrderId', order_id)
      sessionStorage.setItem('cashfreePaymentSessionId', payment_session_id)
      sessionStorage.setItem('cashfreeEnvironment', cashfree_environment)
      setStep('payment')
    } catch (err: unknown) {
      const msg = (err as Error).message || 'Your connection was interrupted. Please try again.'
      toast(msg, 'error')
      setStep('review')
    } finally {
      setSubmitting(false)
    }
  }

  // ── Success screen ────────────────────────────────────────────────────────
  if (step === 'done' && booking) {
    const meetUrl = booking.meetUrl || booking.meetLink

    return (
      <div className="min-h-screen bg-ivory flex items-center justify-center p-6 py-24">
        <motion.div
          initial={reduce ? false : { opacity: 0, scale: 0.96, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-lg w-full bg-white border border-warm-grey rounded-3xl shadow-[0_20px_60px_rgba(21,21,21,0.08)] p-8 relative overflow-hidden"
        >
          <BookingSuccessDisplay
            bookingId={booking.id}
            mentorName={booking.mentorName}
            mentorPhoto={mentorInfo.photoUrl}
            serviceTitle={selectedService.title}
            studentName={user?.name}
            startAt={booking.startAt}
            endAt={booking.endAt}
            timezone={displayTimezone}
            meetUrl={meetUrl}
            priceCents={booking.priceCents}
            currency={booking.currency}
            notes={notes.trim() || null}
            sessionLanguage={sessionLanguage}
            mentorVerified={mentorInfo.isVerified}
            calendarStatus={booking.calendarStatus}
          />
        </motion.div>
      </div>
    )
  }

  // ── Payment screen ────────────────────────────────────────────────────────
  if (step === 'payment') {
    const bookingId = sessionStorage.getItem('pendingBookingId')
    if (!bookingId) {
      return (
        <div className="min-h-screen bg-ivory flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-3xl border border-warm-grey p-8 text-center">
            <p className="text-coral-deep font-medium">Payment initialization could not be resumed.</p>
            <button
              type="button"
              onClick={() => {
                setStep('review')
                clearPendingSession()
              }}
              className="btn-ink mt-5"
            >
              Return to Review
            </button>
          </div>
        </div>
      )
    }

    return (
      <div className="min-h-screen bg-ivory flex items-center justify-center p-6 py-24">
        <div className="max-w-lg w-full">
          <button
            type="button"
            onClick={() => {
              setStep('review')
              clearPendingSession()
            }}
            className="flex items-center gap-2 text-sm text-secondary hover:text-ink transition-colors mb-6 group cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
            Back to Review
          </button>

          <motion.div
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white border border-warm-grey rounded-3xl shadow-soft p-8"
          >
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary mb-2">
              Step 04 · Secure your booking
            </p>
            <h1 className="text-display-md font-display text-ink mb-1">Complete payment</h1>
            <p className="text-secondary text-sm mb-8">
              {paymentsMode === 'live'
                ? 'Secure payment via Cashfree'
                : 'Secure sandbox payment via Cashfree'}
            </p>

            <CashfreeCheckout
              bookingId={bookingId}
              orderId={sessionStorage.getItem('cashfreeOrderId') || ''}
              paymentSessionId={sessionStorage.getItem('cashfreePaymentSessionId') || ''}
              amount={displayPriceCents}
              currency={displayCurrency}
              environment={(sessionStorage.getItem('cashfreeEnvironment') || 'sandbox') as 'sandbox' | 'production'}
              onSuccess={({ orderId }) => {
                clearPendingSession()
                navigate('/booking-payment-result?order_id=' + encodeURIComponent(orderId))
              }}
              onError={(error: string) => {
                toast(error, 'error')
              }}
              onCancel={() => {
                setStep('review')
                clearPendingSession()
              }}
              onRetry={() => {
                setStep('review')
                clearPendingSession()
              }}
            />

            <div className="bg-lavender/35 border border-lavender-deep/20 rounded-2xl p-4 mt-6">
              <p className="text-xs text-ink/80 leading-relaxed">
                Your slot is held during checkout (up to 20 minutes). After verified payment, your booking is confirmed and Google Meet provisioning begins automatically.
              </p>
            </div>
          </motion.div>
        </div>
      </div>
    )
  }

  // ── 4-Step Editorial Journey ("Your Next Chapter") ────────────────────────
  return (
    <div className="min-h-screen bg-ivory py-24 px-4 sm:px-6">
      <div className={step === 'review' || step === 'processing' ? 'max-w-5xl mx-auto' : 'max-w-2xl mx-auto'}>
        <button
          type="button"
          onClick={() => navigate(`/mentor/${slug}`)}
          className="flex items-center gap-2 text-sm text-secondary hover:text-ink transition-colors mb-6 group cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
          {t('booking.back')}
        </button>

        {/* Header */}
        <div className="mb-8">
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-secondary mb-2">
            <span className="h-2 w-2 rounded-full bg-coral" aria-hidden="true" />
            Your Next Chapter
          </p>
          <h1 className="text-editorial-lg font-display text-ink">
            {step === 'review' || step === 'processing'
              ? 'One conversation. A new direction.'
              : t('booking.confirmTitle')}
          </h1>
          {(step === 'review' || step === 'processing') ? (
            <p className="mt-2 text-sm text-secondary">
              You&apos;re one step closer to meaningful progress.
            </p>
          ) : (
            <p className="mt-2 text-sm text-secondary">{t('booking.confirmSub')}</p>
          )}
        </div>

        {/* Compact calm 4-stage progress indicator */}
        <ol className="relative mb-8 flex items-center justify-between gap-2" aria-label="Booking progress">
          <div className="absolute left-4 right-4 top-4 h-[2px] bg-[#191B18]/10 -z-0" aria-hidden="true">
            <motion.div
              className="h-full bg-[#263D31] origin-left"
              initial={false}
              animate={{ scaleX: activeStepIndex / (STEP_META.length - 1) }}
              transition={{ duration: reduce ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
          {STEP_META.map((item, idx) => {
            const done = idx < activeStepIndex
            const active = idx === activeStepIndex
            const label =
              item.key === 'review' && isComplimentarySession ? 'Review and confirm' : item.label
            return (
              <li key={item.key} className="relative z-10 flex flex-col items-center gap-1.5 text-center flex-1">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full border text-[11px] font-bold transition-colors ${
                    done
                      ? 'bg-[#263D31] border-[#263D31] text-[#C8EF83]'
                      : active
                        ? 'bg-[#191B18] border-[#191B18] text-white shadow-sm'
                        : 'bg-[#F8F7F2] border-[#191B18]/18 text-[#60665F]'
                  }`}
                >
                  {done ? '✓' : item.num}
                </span>
                <span
                  className={`text-[10.5px] sm:text-xs leading-tight font-medium ${
                    active ? 'text-[#191B18] font-semibold' : 'text-[#60665F]'
                  }`}
                >
                  {label}
                </span>
              </li>
            )
          })}
        </ol>

        {isSelfBooking && (
          <div className="mb-6 rounded-3xl border border-coral bg-coral/15 p-5 text-sm text-ink">
            <strong className="font-semibold">You cannot book your own mentor profile.</strong>{' '}
            Please return to <Link to="/find-mentor" className="underline font-semibold">Find a Mentor</Link> to choose another mentor.
          </div>
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          >
            {/* STEP 01: Choose your experience */}
            {step === 'experience' && (
              <div className="bg-white border border-warm-grey rounded-3xl shadow-soft p-6 sm:p-8 space-y-6">
                <div className="flex items-center gap-4 pb-5 border-b border-warm-grey">
                  {mentorInfo.photoUrl ? (
                    <img
                      src={mentorInfo.photoUrl}
                      alt={mentorInfo.name}
                      className="h-14 w-14 rounded-2xl object-cover object-top border border-warm-grey shrink-0"
                    />
                  ) : (
                    <div className="h-14 w-14 rounded-2xl bg-lavender flex items-center justify-center font-display font-bold text-xl text-ink shrink-0">
                      {(mentorInfo.name || 'M').slice(0, 1)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-xs text-secondary uppercase tracking-wider font-semibold">
                        01 · Choose your experience
                      </p>
                      {mentorInfo.isVerified && (
                        <span className="rounded-full bg-lime border border-ink/15 px-2 py-0.5 text-[10px] font-bold text-ink">
                          Verified
                        </span>
                      )}
                    </div>
                    <h2 className="font-display font-bold text-lg text-ink truncate">
                      {mentorInfo.name || slug}
                    </h2>
                    {mentorInfo.role && (
                      <p className="text-xs text-secondary truncate">
                        {mentorInfo.role}{mentorInfo.company ? ` · ${mentorInfo.company}` : ''}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-3" role="radiogroup" aria-label="Mentorship services">
                  {mentorInfo.services.map(svc => {
                    const active = selectedService.id === svc.id || (!selectedService.id && selectedService.title === svc.title)
                    return (
                      <button
                        key={svc.id || svc.title}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setSelectedService(svc)
                          setQuotedPriceCents(svc.priceCents)
                        }}
                        className={`w-full text-left rounded-2xl border-2 p-5 transition-all cursor-pointer ${
                          active
                            ? 'border-ink bg-lavender/35 shadow-[0_6px_20px_rgba(21,21,21,0.06)]'
                            : 'border-warm-grey bg-ivory/60 hover:border-ink/40'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-display font-bold text-base text-ink">{svc.title}</p>
                            <p className="text-xs text-secondary mt-0.5 capitalize">
                              {svc.durationMinutes} min · {svc.format}
                            </p>
                          </div>
                          <span className="rounded-full bg-lime border border-ink/15 px-3 py-1 text-xs font-bold text-ink shrink-0">
                            {formatPrice(svc.priceCents, svc.currency)}
                          </span>
                        </div>
                        {svc.description && (
                          <p className="mt-2.5 text-sm text-secondary leading-relaxed">{svc.description}</p>
                        )}
                      </button>
                    )
                  })}
                </div>

                <button
                  type="button"
                  disabled={isSelfBooking}
                  onClick={() => setStep('personalize')}
                  className="btn-ink w-full disabled:opacity-50"
                >
                  Continue to personalize
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* STEP 02: Make it yours */}
            {step === 'personalize' && (
              <div className="bg-white border border-warm-grey rounded-3xl shadow-soft p-6 sm:p-8 space-y-6">
                <div>
                  <p className="text-xs text-secondary uppercase tracking-wider font-semibold mb-1">
                    02 · Personalize your session
                  </p>
                  <h2 className="font-display font-bold text-xl text-ink">
                    Prepare for a focused conversation
                  </h2>
                  <p className="text-sm text-secondary mt-1">
                    Confirm your date &amp; time, choose your language, and optionally share what matters most.
                  </p>
                </div>

                {/* Date & Time Picker */}
                <div className="rounded-2xl bg-ivory border border-warm-grey p-4 space-y-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-bold uppercase tracking-wider text-ink flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" /> Date &amp; Time
                    </span>
                    <span className="text-xs text-secondary flex items-center gap-1">
                      <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                      {formatTimezoneLabel(displayTimezone)}
                    </span>
                  </div>

                  {slotsLoading ? (
                    <div className="flex items-center gap-2 text-xs text-secondary py-2">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Checking open times…
                    </div>
                  ) : distinctDays.length > 0 ? (
                    <>
                      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                        {distinctDays.map(day => (
                          <button
                            key={day}
                            type="button"
                            onClick={() => {
                              setSelectedDate(day)
                              const first = availableSlotsList.find(s => s.day === day)
                              if (first) setSelectedStartAt(first.start)
                            }}
                            className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                              selectedDate === day
                                ? 'border-ink bg-ink text-white'
                                : 'border-warm-grey bg-white text-ink hover:border-ink/40'
                            }`}
                          >
                            {formatShortDay(day)}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-40 overflow-y-auto pr-1">
                        {daySlots.map(slot => (
                          <button
                            key={slot.start}
                            type="button"
                            onClick={() => setSelectedStartAt(slot.start)}
                            className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                              selectedStartAt === slot.start
                                ? 'border-ink bg-lime text-ink'
                                : 'border-warm-grey bg-white text-ink hover:border-ink/40'
                            }`}
                          >
                            {formatTime(new Date(slot.start))}
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-ink font-medium">
                      Selected: {formatDate(start)} · {formatTime(start)} – {formatTime(end)}
                    </p>
                  )}
                </div>

                {/* Language */}
                <div>
                  <label htmlFor="session-language-select" className="field-label mb-1.5 block">
                    {t('booking.sessionLanguage')}
                  </label>
                  {mentorInfo.languages.length > 0 ? (
                    <select
                      id="session-language-select"
                      value={sessionLanguage}
                      onChange={e => setSessionLanguage(e.target.value)}
                      className="field-input py-2.5 text-sm cursor-pointer"
                    >
                      {mentorInfo.languages.map(l => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <p className="text-sm font-semibold text-ink">English</p>
                  )}
                  <p className="text-[11px] text-secondary mt-1.5">{t('booking.sessionLanguageHint')}</p>
                </div>

                {/* Discussion Topic Focus Pills (when configured) */}
                {offerTopics.length > 0 && (
                  <div>
                    <p className="field-label mb-2 block">Topic focus</p>
                    <div className="flex flex-wrap gap-2">
                      {offerTopics.map(topic => {
                        const active = selectedTopic === topic
                        return (
                          <button
                            key={topic}
                            type="button"
                            onClick={() => setSelectedTopic(topic)}
                            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                              active
                                ? 'bg-ink text-white border-ink'
                                : 'bg-ivory text-ink border-warm-grey hover:border-ink/45'
                            }`}
                          >
                            {topic}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* Optional Goal Question */}
                <div>
                  <label htmlFor="booking-goal-notes" className="field-label mb-1.5 !flex items-center gap-1.5 flex-wrap">
                    <MessageSquareHeart className="h-4 w-4 text-ink shrink-0" aria-hidden="true" />
                    <span>
                      {offerPrepInstructions?.trim() || 'What would make this conversation meaningful for you?'}
                    </span>
                    <span className="text-secondary font-normal text-xs">(optional)</span>
                  </label>
                  <textarea
                    id="booking-goal-notes"
                    rows={4}
                    maxLength={isComplimentarySession ? 500 : 1000}
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    placeholder="Share a decision you're facing, a project you're building, or questions you'd like to focus on..."
                    className="field-input text-sm leading-relaxed resize-y"
                  />
                  <p className="mt-1 flex justify-between text-[11px] text-secondary">
                    <span>Shared with your mentor when the booking is confirmed.</span>
                    <span>{notes.length}/{isComplimentarySession ? 500 : 1000}</span>
                  </p>
                </div>

                <div className="flex flex-col-reverse sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={() => setStep('experience')}
                    className="btn-outline sm:w-auto"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep('review')}
                    className="btn-ink flex-1"
                  >
                    Review your session
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 03: Review your session (2-column desktop + sticky payment summary) */}
            {(step === 'review' || step === 'processing') && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Details */}
                <div className="lg:col-span-7 bg-white border border-warm-grey rounded-3xl shadow-soft p-6 sm:p-8 space-y-5">
                  <div className="flex items-center gap-4 pb-5 border-b border-warm-grey">
                    {mentorInfo.photoUrl ? (
                      <img
                        src={mentorInfo.photoUrl}
                        alt={mentorInfo.name}
                        className="h-14 w-14 rounded-2xl object-cover object-top border border-warm-grey shrink-0"
                      />
                    ) : (
                      <div className="h-14 w-14 rounded-2xl bg-lavender flex items-center justify-center font-display font-bold text-xl text-ink shrink-0">
                        {(mentorInfo.name || 'M').slice(0, 1)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="font-display font-bold text-lg text-ink truncate">
                          {mentorInfo.name || slug}
                        </h2>
                        {mentorInfo.isVerified && (
                          <span className="rounded-full bg-lime border border-ink/15 px-2 py-0.5 text-[10px] font-bold text-ink">
                            Verified
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-secondary truncate">
                        {mentorInfo.role}{mentorInfo.company ? ` · ${mentorInfo.company}` : ''}
                      </p>
                    </div>
                  </div>

                  {/* Service row with Edit */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider font-semibold text-secondary">{t('booking.session')}</p>
                      <p className="text-sm font-semibold text-ink">{selectedService.title}</p>
                      <p className="text-xs text-secondary capitalize">
                        {selectedService.durationMinutes} min · {selectedService.format}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={step === 'processing'}
                      onClick={() => setStep('experience')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-ink underline underline-offset-4 cursor-pointer"
                    >
                      <Pencil className="h-3 w-3" aria-hidden="true" /> Edit
                    </button>
                  </div>

                  <div className="h-px bg-warm-grey" />

                  {/* Time row with Edit */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider font-semibold text-secondary">{t('booking.dateTime')}</p>
                      <p className="text-sm font-semibold text-ink">{formatDate(start)}</p>
                      <p className="text-xs text-secondary flex items-center gap-1.5 mt-0.5">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatTime(start)} – {formatTime(end)} · {formatTimezoneLabel(displayTimezone)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={step === 'processing'}
                      onClick={() => setStep('personalize')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-ink underline underline-offset-4 cursor-pointer"
                    >
                      <Pencil className="h-3 w-3" aria-hidden="true" /> Edit
                    </button>
                  </div>

                  <div className="h-px bg-warm-grey" />

                  {/* Language row with Edit */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider font-semibold text-secondary">Language</p>
                      <p className="text-sm font-semibold text-ink">{sessionLanguage}</p>
                    </div>
                    <button
                      type="button"
                      disabled={step === 'processing'}
                      onClick={() => setStep('personalize')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-ink underline underline-offset-4 cursor-pointer"
                    >
                      <Pencil className="h-3 w-3" aria-hidden="true" /> Edit
                    </button>
                  </div>

                  {notes.trim() && (
                    <>
                      <div className="h-px bg-warm-grey" />
                      <div>
                        <p className="text-[11px] uppercase tracking-wider font-semibold text-secondary mb-1">
                          Your conversation goal
                        </p>
                        <p className="text-xs text-ink/85 leading-relaxed whitespace-pre-line">{notes.trim()}</p>
                      </div>
                    </>
                  )}

                  <div className="rounded-2xl bg-ivory border border-warm-grey p-4 text-xs text-secondary leading-relaxed">
                    <strong className="text-ink font-semibold">Rescheduling &amp; cancellation:</strong>{' '}
                    {isComplimentarySession
                      ? 'You can reschedule or cancel smoothly from My Bookings before the session starts so the confirmed time opens for another learner.'
                      : 'You can reschedule to another open slot from My Bookings before the session starts. Paid cancellations require separate refund review by Helpamart support — no undisclosed fees are added here.'}
                  </div>
                </div>

                {/* Right Sticky Payment Summary */}
                <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-warm-grey rounded-3xl shadow-soft p-6 sm:p-7 space-y-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-secondary">
                      {isComplimentarySession ? 'Session Summary' : 'Payment Summary'}
                    </p>
                    <CheckCircle2 className="h-4 w-4 text-ink" aria-hidden="true" />
                  </div>

                  <div className="space-y-2.5 text-sm">
                    <div className="flex justify-between gap-2">
                      <span className="text-secondary">
                        {isComplimentarySession ? 'Concierge session fee' : 'Session fee (mentor-set)'}
                      </span>
                      <span className="font-semibold text-ink">{formatPrice(displayPriceCents, displayCurrency)}</span>
                    </div>
                    {!isComplimentarySession && (
                      <div className="flex justify-between gap-2 text-xs text-secondary">
                        <span>Platform booking fee</span>
                        <span>Included</span>
                      </div>
                    )}
                    <div className="h-px bg-warm-grey my-2" />
                    <div className="flex justify-between items-center gap-2">
                      <span className="font-semibold text-ink">{t('booking.total')}</span>
                      <span className="text-2xl font-display font-bold text-ink">
                        {formatPrice(displayPriceCents, displayCurrency)}
                      </span>
                    </div>
                    {checkingPrice && (
                      <p className="flex items-center gap-1.5 text-xs text-secondary">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> {t('booking.calculating')}
                      </p>
                    )}
                  </div>

                  <div className="bg-lavender/35 border border-lavender-deep/20 rounded-2xl p-4 flex items-start gap-2.5">
                    <ShieldCheck className="h-4 w-4 text-ink shrink-0 mt-0.5" aria-hidden="true" />
                    <p className="text-xs text-ink/85 leading-relaxed">
                      {isComplimentarySession
                        ? 'Confirmed immediately with a live Google Meet link and calendar invitation sent to both you and your mentor.'
                        : `${t('booking.googleMeetNote')} Once checkout begins, your slot is held against double-booking for 20 minutes.`}
                    </p>
                  </div>

                  {!isComplimentarySession && !paymentsReady ? (
                    <div
                      role="status"
                      className="rounded-2xl border border-[#191B18]/12 bg-[#F8F7F2] px-4 py-3.5 text-sm text-[#191B18] leading-relaxed"
                    >
                      <p className="font-semibold">Online payments are currently unavailable.</p>
                      <p className="mt-1 text-xs text-[#60665F]">
                        Please try again later or contact Helpamart support at hello@helpamart.com.
                      </p>
                    </div>
                  ) : !isComplimentarySession ? (
                    <div className="space-y-3">
                      {holdCountdown && (
                        <p className="text-xs font-semibold text-[#263D31] bg-[#C8EF83]/35 border border-[#263D31]/15 rounded-xl px-3 py-2 flex items-center justify-between">
                          <span>Slot reserved</span>
                          <span className="font-mono tabular-nums">{holdCountdown}</span>
                        </p>
                      )}
                      {paymentsMode === 'sandbox' && (
                        <p className="text-[11px] font-semibold text-[#263D31] bg-[#EAE7F8]/60 rounded-xl px-3 py-1.5">
                          Sandbox test mode — no real charges.
                        </p>
                      )}
                      <label className="field-label block">
                        Payment phone number
                        <input
                          className="field-input mt-1.5"
                          type="tel"
                          autoComplete="tel-national"
                          maxLength={10}
                          placeholder="10 digits"
                          value={phone}
                          onChange={e => setPhone(e.target.value.replace(/\D/g, ''))}
                        />
                      </label>
                    </div>
                  ) : null}

                  {step === 'processing' && (
                    <p role="status" className="text-xs font-semibold text-ink flex items-center gap-2">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      {processingStage}
                    </p>
                  )}

                  <div className="space-y-2.5 pb-20 lg:pb-0">
                    <button
                      type="button"
                      onClick={confirmBooking}
                      disabled={
                        isSelfBooking ||
                        step === 'processing' ||
                        submitting ||
                        checkingPrice ||
                        (!isComplimentarySession && (!paymentsReady || phone.length !== 10))
                      }
                      className="btn-ink w-full !bg-[#191B18] hover:!bg-[#263D31] disabled:opacity-55 disabled:cursor-not-allowed"
                    >
                      {step === 'processing'
                        ? t('booking.confirming')
                        : isComplimentarySession
                          ? 'Confirm Complimentary Session →'
                          : `Pay ${formatPrice(displayPriceCents, displayCurrency)} & Secure Session →`}
                    </button>
                    <button
                      type="button"
                      disabled={step === 'processing'}
                      onClick={() => setStep('personalize')}
                      className="btn-outline w-full disabled:opacity-50"
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      Back
                    </button>
                  </div>
                </aside>

                {/* Mobile sticky bottom payment action */}
                <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur border-t border-[#191B18]/12 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10.5px] text-[#60665F]">
                      {isComplimentarySession ? 'Session fee' : 'Total due'}
                    </p>
                    <p className="text-lg font-display font-bold text-[#191B18] leading-tight">
                      {formatPrice(displayPriceCents, displayCurrency)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={confirmBooking}
                    disabled={
                      isSelfBooking ||
                      step === 'processing' ||
                      submitting ||
                      checkingPrice ||
                      (!isComplimentarySession && (!paymentsReady || phone.length !== 10))
                    }
                    className="btn-ink !min-h-[46px] text-xs px-5 disabled:opacity-55"
                  >
                    {step === 'processing'
                      ? 'Securing…'
                      : isComplimentarySession
                        ? 'Confirm Session →'
                        : `Pay ${formatPrice(displayPriceCents, displayCurrency)} →`}
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}
