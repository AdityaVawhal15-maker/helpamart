import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Compass,
  Loader2,
  Target,
  Video,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'
import { FaqAccordion, type FaqItem } from '@/components/FaqAccordion'
import { ease } from '@/lib/motion'

declare global {
  interface Window {
    Cashfree?: any
  }
}

export type JourneyType =
  | 'Career & Growth'
  | 'Technology & AI'
  | 'Academic & Exam Strategy'
  | 'Business & Founders'
  | 'Creative Craft & Design'
  | 'Personal Goal Roadmap'
  | 'Other — Create Your Own Direction'

interface JourneyTrack {
  id: JourneyType
  title: string
  subtitle: string
  tagline: string
  whoItsFor: string
  phases: { days: string; label: string; detail: string }[]
}

const JOURNEY_TRACKS: JourneyTrack[] = [
  {
    id: 'Career & Growth',
    title: 'Career & Growth',
    subtitle: 'Role clarity, pivots & readiness',
    tagline: 'Clarify your next step, sharpen your positioning, and build interview momentum.',
    whoItsFor: 'Graduates, mid-career professionals, and anyone preparing for a role transition.',
    phases: [
      { days: 'Days 01–07', label: 'Direction & Gap Audit', detail: 'Define one clear 30-day objective and audit your positioning.' },
      { days: 'Days 08–16', label: 'Portfolio & Story Sprint', detail: 'Refine case studies, CV narrative, or outreach plan.' },
      { days: 'Days 17–24', label: 'Practice Conversations', detail: 'Run realistic mock sessions and calibrate feedback.' },
      { days: 'Days 25–30', label: 'Forward Roadmap', detail: 'Consolidate wins and map the next 90 days independently.' },
    ],
  },
  {
    id: 'Technology & AI',
    title: 'Technology & AI',
    subtitle: 'Engineering, data & applied craft',
    tagline: 'Cut through tutorial noise with focused projects, architecture reviews, and direction.',
    whoItsFor: 'Students, self-taught builders, and engineers deepening their technical skills.',
    phases: [
      { days: 'Days 01–07', label: 'Scope Your Focus', detail: 'Pick one skill area or project milestone instead of five competing lists.' },
      { days: 'Days 08–16', label: 'Build & Review', detail: 'Ship foundational work and get practical code or design critique.' },
      { days: 'Days 17–24', label: 'Depth & Calibration', detail: 'Unblock complex technical hurdles through scheduled Google Meet check-ins.' },
      { days: 'Days 25–30', label: 'Showcase & Next Step', detail: 'Package your work cleanly and outline your next learning cycle.' },
    ],
  },
  {
    id: 'Academic & Exam Strategy',
    title: 'Academic & Exam Strategy',
    subtitle: 'Study cadence & exam preparation',
    tagline: 'Replace scattered cramming with sustainable study systems and test temperament.',
    whoItsFor: 'School, university, study-abroad, or entrance examination aspirants seeking clarity.',
    phases: [
      { days: 'Days 01–07', label: 'Baseline & Routine Reset', detail: 'Identify bottleneck subjects and build a realistic daily cadence.' },
      { days: 'Days 08–16', label: 'Revision Cycles', detail: 'Focus on active recall, structured practice, and consistency.' },
      { days: 'Days 17–24', label: 'Test Analysis', detail: 'Review error patterns calmly with someone who understands exam pressure.' },
      { days: 'Days 25–30', label: 'Sustainable Momentum', detail: 'Lock in habits that hold up through exam day and beyond.' },
    ],
  },
  {
    id: 'Business & Founders',
    title: 'Business & Founders',
    subtitle: 'Early validation & execution',
    tagline: 'Move an idea from endless planning to structured customer conversations and execution.',
    whoItsFor: 'Aspiring founders, small business builders, and side-project creators.',
    phases: [
      { days: 'Days 01–07', label: 'Problem Framing', detail: 'Clarify who you serve and what assumptions need testing first.' },
      { days: 'Days 08–16', label: 'Discovery & Scope', detail: 'Run customer interviews and define a focused first iteration.' },
      { days: 'Days 17–24', label: 'Feedback & Pivot', detail: 'Review early signals honestly and trim non-essential scope.' },
      { days: 'Days 25–30', label: 'Operating Plan', detail: 'Establish clear weekly traction goals for month two.' },
    ],
  },
  {
    id: 'Creative Craft & Design',
    title: 'Creative Craft & Design',
    subtitle: 'Design, writing & communication',
    tagline: 'Dedicate 30 days to developing your craft, visual voice, or creative body of work.',
    whoItsFor: 'Designers, writers, communicators, and creators building confidence in their voice.',
    phases: [
      { days: 'Days 01–07', label: 'Creative Brief', detail: 'Choose one meaningful piece or portfolio milestone for the month.' },
      { days: 'Days 08–16', label: 'Draft & Critique', detail: 'Work through rough versions with honest, constructive feedback.' },
      { days: 'Days 17–24', label: 'Refinement', detail: 'Polish composition, clarity, and storytelling choices.' },
      { days: 'Days 25–30', label: 'Share & Reflect', detail: 'Publish or present your work and plan your next creative step.' },
    ],
  },
  {
    id: 'Personal Goal Roadmap',
    title: 'Personal Goal Roadmap',
    subtitle: 'Custom 30-day direction',
    tagline: 'Define any meaningful personal, communication, or interdisciplinary ambition for the month.',
    whoItsFor: 'Anyone wanting structured guidance and steady accountability toward a personal milestone.',
    phases: [
      { days: 'Days 01–07', label: 'Goal Definition', detail: 'Translate a broad aspiration into weekly 30-day commitments.' },
      { days: 'Days 08–16', label: 'Early Momentum', detail: 'Build steady habits and troubleshoot friction points.' },
      { days: 'Days 17–24', label: 'Mid-Month Check-in', detail: 'Reflect on what is working and recalibrate calmly.' },
      { days: 'Days 25–30', label: 'Stronger Trajectory', detail: 'Review your 30-day progress and set your next horizon.' },
    ],
  },
  {
    id: 'Other — Create Your Own Direction',
    title: 'Other — Create Your Own Direction',
    subtitle: 'Your ambition, your terms',
    tagline: 'Your ambition doesn’t have to fit into a category. Tell us what you want to achieve, and help us understand your unique direction.',
    whoItsFor: 'Learners with interdisciplinary, creative, academic, professional, or personal goals.',
    phases: [
      { days: 'Days 01–07', label: 'Clarify Your Direction', detail: 'Articulate your custom goal, starting context, and key priorities.' },
      { days: 'Days 08–16', label: 'Focused Action', detail: 'Work toward the specific milestone you defined with steady momentum.' },
      { days: 'Days 17–24', label: 'Mid-Point Review', detail: 'Assess progress honestly and adjust based on real-world feedback.' },
      { days: 'Days 25–30', label: 'Reflect & Continue', detail: 'Summarize outcomes and plan your next steps beyond Day 30.' },
    ],
  },
]

const BENEFITS = [
  {
    title: 'One clear focus for 30 days',
    body: 'Instead of juggling ten unfinished plans, commit an intentional month to the single direction that matters most right now.',
  },
  {
    title: 'Structured goal & progress tracking',
    body: 'Break your ambition into four realistic weekly phases so you always know what this week’s conversation is building toward.',
  },
  {
    title: 'Google Meet conversations where applicable',
    body: 'Connect face-to-face over scheduled Google Meet check-ins and coordinated sessions aligned with mutual availability.',
  },
  {
    title: 'Welcoming across backgrounds',
    body: 'Designed for students, working professionals, creative learners, founders, and people navigating personal crossroads.',
  },
]

const UDAAN_FAQS: FaqItem[] = [
  {
    question: 'Who is Udaan 30 built for?',
    answer:
      'Udaan 30 is welcoming to learners from any educational, professional, creative, or personal background. Whether you are planning a career move, structuring exam study, refining a creative portfolio, or testing a business idea, the 30-day structure adapts to your direction.',
  },
  {
    question: 'How does the 30-day experience work?',
    answer:
      'After enrolling and sharing your focus area, Helpamart coordinates mentor alignment for your 30-day window. Your month unfolds across four weekly phases—setting a clear baseline, building momentum, reviewing progress over scheduled Google Meet sessions where applicable, and consolidating next steps.',
  },
  {
    question: 'What is the enrollment fee?',
    answer:
      'Udaan 30 currently carries a one-time enrollment fee of ₹399 for the 30-day program, with no automatic renewal or recurring subscription charges.',
  },
  {
    question: 'Does Udaan 30 guarantee specific exam ranks, jobs, or outcomes?',
    answer:
      'No. Helpamart never invents guarantees. Udaan 30 provides structure, honest human guidance, and steady accountability, while your own effort and follow-through shape your results.',
  },
  {
    question: 'Can I define my own custom 30-day goal?',
    answer:
      'Yes. Choose the Personal Goal Roadmap option in the enrollment form below and describe what you want to focus on over the next 30 days.',
  },
]

function loadCashfreeSdk(): Promise<boolean> {
  return new Promise(resolve => {
    if (typeof window.Cashfree !== 'undefined') {
      resolve(true)
      return
    }
    const script = document.createElement('script')
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js'
    script.async = true
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
}

export default function Udaan30() {
  const [searchParams] = useSearchParams()
  const { user } = useAuth()

  const [selectedJourney, setSelectedJourney] = useState<JourneyType>('Career & Growth')
  const [customGoal, setCustomGoal] = useState('')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [experienceLevel, setExperienceLevel] = useState('Beginner')
  const [communicationPreference, setCommunicationPreference] = useState('Google Meet')
  const [availabilityPreference, setAvailabilityPreference] = useState('Weekday Evenings')

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [prototypeConfirm, setPrototypeConfirm] = useState(false)

  const formRef = useRef<HTMLDivElement>(null)
  const journeyRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (user) {
      if (user.name && !fullName) setFullName(user.name)
      if (user.email && !email) setEmail(user.email)
    }
  }, [user, fullName, email])

  useEffect(() => {
    const jParam = searchParams.get('journey')
    if (jParam) {
      const match = JOURNEY_TRACKS.find(
        j =>
          j.id.toLowerCase() === jParam.toLowerCase() ||
          j.title.toLowerCase().includes(jParam.toLowerCase()),
      )
      if (match) setSelectedJourney(match.id)
    }
  }, [searchParams])

  const activeTrack = JOURNEY_TRACKS.find(j => j.id === selectedJourney) || JOURNEY_TRACKS[0]

  const scrollToEnroll = (track?: JourneyType) => {
    if (track) setSelectedJourney(track)
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const paymentsUnavailable = !import.meta.env.HELPAMART_SANDBOX
  async function handleEnrollment(e: React.FormEvent) {
    e.preventDefault()
    if (paymentsUnavailable) return
    setErrorMsg(null)
    setPrototypeConfirm(false)

    if (!fullName.trim() || fullName.trim().length < 2) {
      setErrorMsg('Please enter your full name.')
      return
    }
    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Please enter a valid email address.')
      return
    }
    if (selectedJourney === 'Personal Goal Roadmap' && !customGoal.trim()) {
      setErrorMsg('Please describe your 30-day goal.')
      return
    }

    setIsSubmitting(true)
    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData?.session?.access_token
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (token) headers['Authorization'] = `Bearer ${token}`

      const res = await fetch('/api/udaan', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'init-order',
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          journey: selectedJourney,
          customGoal: selectedJourney === 'Personal Goal Roadmap' ? customGoal.trim() : undefined,
          experienceLevel,
          communicationPreference,
          availabilityPreference,
        }),
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(
          data.error ||
            'Enrollment payment endpoint is unavailable in local preview mode.',
        )
      }

      if (data.cashfree_environment !== 'sandbox') throw Error('Payments are unavailable.')
      const sdkLoaded = await loadCashfreeSdk()
      if (!sdkLoaded || !data.payment_session_id) {
        throw new Error('Could not initialize Cashfree checkout session.')
      }

      const cashfree = window.Cashfree({ mode: 'sandbox' })
      await cashfree.checkout({
        paymentSessionId: data.payment_session_id,
        redirectTarget: '_self',
      })
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to connect to live checkout right now.')
      setIsSubmitting(false)
    }
  }

  return (
    <main id="main-content" className="min-h-screen bg-ivory text-ink">
      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          HERO — SOFT LAVENDER + DEEP INK + ELECTRIC LIME
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="bg-lavender border-b border-ink/10 py-16 lg:py-24">
        <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center lg:gap-14">
            <div className="lg:col-span-6">
              <span className="inline-flex items-center gap-2 rounded-full bg-lime border border-ink/15 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-ink mb-6">
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                Udaan 30
              </span>

              <motion.h1
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, ease }}
                className="text-editorial-hero text-ink"
              >
                30 days.{' '}
                <span className="block">One direction.</span>{' '}
                <span className="italic-serif font-normal">A stronger you.</span>
              </motion.h1>

              <p className="mt-6 text-editorial-body text-ink/80 max-w-xl">
                An intentional month of guidance, meaningful conversations and progress towards
                the goals that matter to you.
              </p>

              <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => scrollToEnroll()}
                  className="btn-ink"
                >
                  Begin enrollment · ₹399
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => journeyRef.current?.scrollIntoView({ behavior: 'smooth' })}
                  className="btn-outline bg-white/60"
                >
                  Explore 30-day tracks
                </button>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-ink/75">
                <span>One-time ₹399 enrollment</span>
                <span>·</span>
                <span>No auto-renewal</span>
                <span>·</span>
                <span>Google Meet conversations</span>
              </div>
            </div>

            {/* Right: Photography + Interactive 30-Day Progress Preview */}
            <div className="lg:col-span-6">
              <div className="rounded-[2rem] bg-ink text-white p-5 sm:p-7 shadow-[0_28px_70px_rgba(21,21,21,0.18)]">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/12">
                  <span className="text-xs font-bold uppercase tracking-[0.16em] text-lime">
                    30-Day Progress Interface
                  </span>
                  <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-white/80">
                    {activeTrack.title}
                  </span>
                </div>

                <div className="mt-5 grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                  <div className="sm:col-span-6 overflow-hidden rounded-2xl border border-white/12">
                    <img
                      src="/home-how-03.jpg"
                      alt="A mentor and learner smiling together during a focused conversation with notebooks open"
                      className="aspect-[4/3] w-full object-cover"
                    />
                  </div>
                  <div className="sm:col-span-6 space-y-3">
                    <p className="text-sm font-semibold text-white">Calendar &amp; Goal Cadence</p>
                    <div className="grid grid-cols-7 gap-1.5" aria-hidden="true">
                      {Array.from({ length: 30 }).map((_, i) => (
                        <div
                          key={i}
                          className={`aspect-square rounded-md flex items-center justify-center text-[10px] font-semibold ${
                            i === 0 || i === 7 || i === 15 || i === 23 || i === 29
                              ? 'bg-lime text-ink'
                              : i < 12
                                ? 'bg-lavender/35 text-white'
                                : 'bg-white/10 text-white/60'
                          }`}
                        >
                          {i + 1}
                        </div>
                      ))}
                    </div>
                    <p className="text-[11px] text-white/65 leading-relaxed">
                      Highlighted milestones indicate scheduled check-ins and weekly focus reviews.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          WHO IT IS FOR — INCLUSIVE TRACK SELECTOR
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section ref={journeyRef} className="bg-white py-20 lg:py-24 border-b border-warm-grey">
        <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10">
          <div className="max-w-2xl mb-12">
            <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-secondary mb-3">
              <span className="h-2 w-2 rounded-full bg-coral" aria-hidden="true" />
              Who It Is For
            </p>
            <h2 className="text-editorial-lg font-display text-ink">
              Built for any ambition that deserves steady guidance.
            </h2>
            <p className="mt-3 text-editorial-body text-secondary">
              Select a direction below to preview how your 30-day experience unfolds.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {JOURNEY_TRACKS.map(track => {
              const selected = selectedJourney === track.id
              return (
                <div
                  key={track.id}
                  onClick={() => setSelectedJourney(track.id)}
                  className={`rounded-3xl border-2 p-6 sm:p-7 flex flex-col justify-between transition-all cursor-pointer ${
                    selected
                      ? 'border-ink bg-lavender/45 shadow-[0_14px_40px_rgba(21,21,21,0.08)]'
                      : 'border-warm-grey bg-ivory hover:border-ink/35'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <span className="rounded-full bg-white border border-warm-grey px-3 py-1 text-[11px] font-semibold text-ink">
                        {track.subtitle}
                      </span>
                      {selected && (
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-lime text-ink border border-ink/15">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      )}
                    </div>
                    <h3 className="text-card-title font-display text-ink mb-2">{track.title}</h3>
                    <p className="text-sm text-secondary leading-relaxed mb-4">{track.tagline}</p>
                    <p className="text-xs text-ink/80 pt-3 border-t border-ink/10">
                      <strong className="font-semibold">For:</strong> {track.whoItsFor}
                    </p>
                  </div>

                  <div className="mt-6 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setSelectedJourney(track.id)}
                      className="text-xs font-bold text-ink underline cursor-pointer"
                    >
                      {selected ? 'Selected track' : 'Preview timeline'}
                    </button>
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation()
                        scrollToEnroll(track.id)
                      }}
                      className="btn-ink !min-h-[38px] !py-1.5 !px-4 text-xs"
                    >
                      Enroll <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          HOW THE 30-DAY EXPERIENCE WORKS + BENEFITS
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="bg-ink text-white py-20 lg:py-24">
        <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5">
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-lime mb-4">
                <span className="h-2 w-2 rounded-full bg-lime" aria-hidden="true" />
                30-Day Overview · {activeTrack.title}
              </p>
              <h2 className="text-editorial-lg font-display text-white">
                Four structured weeks from clarity to momentum.
              </h2>
              <p className="mt-4 text-base leading-relaxed text-white/75">
                Instead of one isolated call or an overwhelming lecture series, Udaan 30
                gives your month steady rhythm, Google Meet conversations where applicable,
                and realistic weekly milestones.
              </p>

              <div className="mt-8 space-y-4">
                {BENEFITS.map(b => (
                  <div key={b.title} className="rounded-2xl border border-white/12 bg-white/[0.04] p-4">
                    <p className="text-sm font-semibold text-lime">{b.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-white/70">{b.body}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {activeTrack.phases.map((phase, idx) => (
                <div
                  key={phase.days}
                  className="rounded-3xl border border-white/14 bg-white/[0.05] p-6 sm:p-7 flex flex-col justify-between gap-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-lime text-ink px-3 py-1 text-xs font-bold">
                      {phase.days}
                    </span>
                    <span className="font-display text-3xl font-bold text-white/25">
                      0{idx + 1}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-xl font-display font-bold text-white">{phase.label}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-white/75">{phase.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          ENROLLMENT JOURNEY FORM
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section ref={formRef} id="enroll" className="bg-ivory py-20 lg:py-24 border-b border-warm-grey">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <div className="text-center mb-10">
            <span className="inline-flex items-center gap-2 rounded-full bg-lime border border-ink/15 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-ink mb-4">
              <Target className="h-3.5 w-3.5" aria-hidden="true" /> Enrollment Journey
            </span>
            <h2 className="text-editorial-lg font-display text-ink">Enroll in Udaan 30</h2>
            <p className="mt-3 text-base text-secondary">
              Choose your focus direction and share your preferences to initiate your 30-day mentorship track.
            </p>
          </div>

          {prototypeConfirm ? (
            <div className="rounded-3xl border border-ink/15 bg-white p-8 sm:p-10 text-center shadow-soft space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-lime flex items-center justify-center mx-auto border border-ink/15">
                <CheckCircle2 className="h-7 w-7 text-ink" aria-hidden="true" />
              </div>
              <span className="inline-block rounded-full bg-lavender px-3 py-1 text-xs font-semibold text-ink">
                Enrollment Journey Prototype Preview
              </span>
              <h3 className="text-card-title font-display text-ink">
                {selectedJourney} preferences captured
              </h3>
              <p className="text-sm text-secondary max-w-md mx-auto leading-relaxed">
                This demonstrates the Udaan 30 enrollment submission experience. No payment was
                charged because the live gateway could not be reached in this preview environment.
              </p>
              <button
                type="button"
                onClick={() => setPrototypeConfirm(false)}
                className="btn-outline"
              >
                Edit enrollment details
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleEnrollment}
              className="rounded-3xl border border-warm-grey bg-white p-6 sm:p-10 shadow-[0_20px_60px_rgba(21,21,21,0.06)] space-y-6"
            >
              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-2xl border border-coral-deep/30 bg-coral/15 p-4 text-sm text-ink flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="h-5 w-5 text-coral-deep shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{errorMsg}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPrototypeConfirm(true)}
                    className="text-xs font-bold underline shrink-0 cursor-pointer"
                  >
                    Preview prototype confirmation →
                  </button>
                </div>
              )}

              <div>
                <p className="field-label">1. Choose your 30-day direction *</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {JOURNEY_TRACKS.map(j => {
                    const active = selectedJourney === j.id
                    return (
                      <button
                        key={j.id}
                        type="button"
                        onClick={() => setSelectedJourney(j.id)}
                        aria-pressed={active}
                        className={`rounded-2xl border p-3.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-ink text-white border-ink'
                            : 'bg-ivory border-warm-grey text-ink hover:border-ink/40'
                        }`}
                      >
                        <p className="text-sm font-semibold">{j.title}</p>
                        <p className={`text-xs mt-0.5 ${active ? 'text-white/70' : 'text-secondary'}`}>
                          {j.subtitle}
                        </p>
                      </button>
                    )
                  })}
                </div>
              </div>

              {selectedJourney === 'Personal Goal Roadmap' && (
                <div>
                  <label htmlFor="udaan-custom-goal" className="field-label">
                    Describe your 30-day goal *
                  </label>
                  <textarea
                    id="udaan-custom-goal"
                    rows={3}
                    required
                    value={customGoal}
                    onChange={e => setCustomGoal(e.target.value)}
                    placeholder="What specific goal or decision would you like to focus on over the next 30 days?"
                    className="field-input field-textarea"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="udaan-fullname" className="field-label">
                    Full name *
                  </label>
                  <input
                    id="udaan-fullname"
                    type="text"
                    required
                    autoComplete="name"
                    value={fullName}
                    onChange={e => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="field-input"
                  />
                </div>

                <div>
                  <label htmlFor="udaan-email" className="field-label">
                    Email address *
                  </label>
                  <input
                    id="udaan-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="field-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="udaan-phone" className="field-label">
                    Phone / WhatsApp (required for payment)
                  </label>
                  <input
                    id="udaan-phone"
                    type="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    placeholder="Optional contact number"
                    className="field-input"
                  />
                </div>

                <div>
                  <label htmlFor="udaan-stage" className="field-label">
                    Current stage
                  </label>
                  <select
                    id="udaan-stage"
                    value={experienceLevel}
                    onChange={e => setExperienceLevel(e.target.value)}
                    className="field-input"
                  >
                    <option value="Beginner">Starting out / Exploring direction</option>
                    <option value="Intermediate">Building momentum / Halfway there</option>
                    <option value="Preparing for Exam">Preparing for an exam or application</option>
                    <option value="Advanced / Building">Shipping work / Refining craft</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="udaan-comm" className="field-label flex items-center gap-1.5">
                    <Video className="h-3.5 w-3.5" aria-hidden="true" /> Preferred conversation mode
                  </label>
                  <select
                    id="udaan-comm"
                    value={communicationPreference}
                    onChange={e => setCommunicationPreference(e.target.value)}
                    className="field-input"
                  >
                    <option value="Google Meet">Google Meet conversations</option>
                    <option value="Phone Call">Scheduled phone check-ins</option>
                    <option value="WhatsApp/Chat">Written &amp; check-in updates</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="udaan-avail" className="field-label flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" /> Preferred time window
                  </label>
                  <select
                    id="udaan-avail"
                    value={availabilityPreference}
                    onChange={e => setAvailabilityPreference(e.target.value)}
                    className="field-input"
                  >
                    <option value="Weekday Evenings">Weekday evenings</option>
                    <option value="Weekend Mornings">Weekend mornings</option>
                    <option value="Weekend Evenings">Weekend evenings</option>
                    <option value="Flexible">Flexible / Mutually scheduled</option>
                  </select>
                </div>
              </div>

              <div className="rounded-2xl bg-ivory border border-warm-grey p-5 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-secondary">Selected track</span>
                  <span className="font-semibold text-ink">{selectedJourney}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-secondary">Program duration</span>
                  <span className="font-semibold text-ink">30 days · One-time enrollment</span>
                </div>
                <div className="pt-2.5 border-t border-warm-grey flex justify-between items-center">
                  <span className="font-semibold text-ink">Program fee</span>
                  <span className="font-display text-2xl font-bold text-ink">₹399</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={paymentsUnavailable || isSubmitting}
                className="btn-ink w-full"
              >
                {paymentsUnavailable ? 'Enrollment payments temporarily unavailable' : isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Connecting to checkout…
                  </>
                ) : (
                  <>
                    Continue to Udaan 30 enrollment · ₹399
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          FAQ SECTION
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="bg-white py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <div className="mb-10">
            <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-secondary mb-3">
              <span className="h-2 w-2 rounded-full bg-coral" aria-hidden="true" />
              Udaan 30 FAQ
            </p>
            <h2 id="udaan-faq-heading" className="text-editorial-lg font-display text-ink">
              Questions about the 30-day journey
            </h2>
          </div>

          <FaqAccordion headingId="udaan-faq-heading" items={UDAAN_FAQS} />
        </div>
      </section>
    </main>
  )
}
