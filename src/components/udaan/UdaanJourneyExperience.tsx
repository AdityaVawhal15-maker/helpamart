import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Edit3,
  Loader2,
  ShieldCheck,
} from 'lucide-react'
import { ease } from '@/lib/motion'

export type UdaanDirectionId =
  | 'Career & Growth'
  | 'Technology & AI'
  | 'Academic & Exam Strategy'
  | 'Business & Founders'
  | 'Creative Craft & Design'
  | 'Personal Goal Roadmap'
  | 'Other — Create Your Own Direction'

interface DirectionMeta {
  id: UdaanDirectionId
  title: string
  shortLabel: string
  subtitle: string
  accent: string
  softBg: string
  prompts: string[]
  motif: (stroke: string) => React.ReactNode
}

const DIRECTIONS: DirectionMeta[] = [
  {
    id: 'Career & Growth',
    title: 'Career & Growth',
    shortLabel: 'Career',
    subtitle: 'Ascending pathways, transitions & interview readiness.',
    accent: '#65538D',
    softBg: '#EFEBF9',
    prompts: [
      'Transition into a stronger role',
      'Sharpen my resume and storytelling',
      'Prepare confidently for interviews',
      'Gain clarity on my next career move',
    ],
    motif: stroke => (
      <svg viewBox="0 0 48 48" fill="none" className="w-10 h-10" aria-hidden="true">
        <path d="M8 38h10v-9h10v-9h12V10" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="40" cy="10" r="3.5" fill={stroke} />
      </svg>
    ),
  },
  {
    id: 'Technology & AI',
    title: 'Technology & AI',
    shortLabel: 'Tech & AI',
    subtitle: 'Connected intelligence, systems & applied engineering.',
    accent: '#2F5D50',
    softBg: '#E7F2EE',
    prompts: [
      'Build my first AI application',
      'Learn programming fundamentals',
      'Develop a practical technical project',
      'Prepare for technical opportunities',
    ],
    motif: stroke => (
      <svg viewBox="0 0 48 48" fill="none" className="w-10 h-10" aria-hidden="true">
        <circle cx="12" cy="24" r="4" stroke={stroke} strokeWidth="2" />
        <circle cx="24" cy="12" r="4" stroke={stroke} strokeWidth="2" />
        <circle cx="36" cy="24" r="4" stroke={stroke} strokeWidth="2" />
        <circle cx="24" cy="36" r="4" stroke={stroke} strokeWidth="2" />
        <path d="M15.5 20.5 20.5 15.5M27.5 15.5 32.5 20.5M32.5 27.5 27.5 32.5M20.5 32.5 15.5 27.5" stroke={stroke} strokeWidth="1.75" />
      </svg>
    ),
  },
  {
    id: 'Academic & Exam Strategy',
    title: 'Academic & Exam Strategy',
    shortLabel: 'Academics',
    subtitle: 'Structured knowledge, revision cadence & calm focus.',
    accent: '#7A5C2E',
    softBg: '#F6EFE2',
    prompts: [
      'Build a consistent daily study rhythm',
      'Master active recall for upcoming exams',
      'Plan a study-abroad or degree roadmap',
      'Turn mock-test analysis into progress',
    ],
    motif: stroke => (
      <svg viewBox="0 0 48 48" fill="none" className="w-10 h-10" aria-hidden="true">
        <rect x="8" y="10" width="32" height="28" rx="4" stroke={stroke} strokeWidth="2" />
        <path d="M16 19h16M16 25h12M16 31h8" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'Business & Founders',
    title: 'Business & Founders',
    shortLabel: 'Founders',
    subtitle: 'Ideas evolving into structured ventures and decisions.',
    accent: '#171715',
    softBg: '#ECEAE4',
    prompts: [
      'Validate an early-stage business idea',
      'Refine product positioning and pricing',
      'Speak with real customers systematically',
      'Plan my first 30 days of execution',
    ],
    motif: stroke => (
      <svg viewBox="0 0 48 48" fill="none" className="w-10 h-10" aria-hidden="true">
        <path d="M24 8 38 16v16L24 40 10 32V16L24 8Z" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        <path d="M24 24 38 16M24 24v16M24 24 10 16" stroke={stroke} strokeWidth="1.75" />
      </svg>
    ),
  },
  {
    id: 'Creative Craft & Design',
    title: 'Creative Craft & Design',
    shortLabel: 'Design',
    subtitle: 'Expressive composition, portfolios & creative direction.',
    accent: '#9A4B3C',
    softBg: '#F9EAE6',
    prompts: [
      'Craft a sharper design portfolio',
      'Complete one cohesive creative case study',
      'Improve visual storytelling and hierarchy',
      'Receive structured critique on my work',
    ],
    motif: stroke => (
      <svg viewBox="0 0 48 48" fill="none" className="w-10 h-10" aria-hidden="true">
        <circle cx="19" cy="24" r="10" stroke={stroke} strokeWidth="2" />
        <circle cx="29" cy="24" r="10" stroke={stroke} strokeWidth="2" strokeDasharray="3 3" />
      </svg>
    ),
  },
  {
    id: 'Personal Goal Roadmap',
    title: 'Personal Goal Roadmap',
    shortLabel: 'Personal',
    subtitle: 'A compass for meaningful habits, voice & confidence.',
    accent: '#3F6212',
    softBg: '#ECF7D9',
    prompts: [
      'Build a durable 30-day habit',
      'Communicate more clearly and confidently',
      'Organize competing priorities calmly',
      'Turn a long-standing idea into action',
    ],
    motif: stroke => (
      <svg viewBox="0 0 48 48" fill="none" className="w-10 h-10" aria-hidden="true">
        <circle cx="24" cy="24" r="15" stroke={stroke} strokeWidth="2" />
        <path d="m28 20-8 8 2-10 6 2Z" fill={stroke} />
      </svg>
    ),
  },
  {
    id: 'Other — Create Your Own Direction',
    title: 'Other — Create Your Own Direction',
    shortLabel: 'Custom',
    subtitle: 'An open canvas for interdisciplinary or unique ambitions.',
    accent: '#65538D',
    softBg: '#DED8F5',
    prompts: [
      'Combine two interests into one plan',
      'Explore an unconventional career path',
      'Build a personal milestone from scratch',
    ],
    motif: stroke => (
      <svg viewBox="0 0 48 48" fill="none" className="w-10 h-10" aria-hidden="true">
        <path d="M24 9v30M9 24h30" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
        <circle cx="24" cy="24" r="15" stroke={stroke} strokeWidth="1.75" strokeDasharray="4 4" />
      </svg>
    ),
  },
]

const CHAPTERS = [
  { num: '01', label: 'Direction' },
  { num: '02', label: '30-Day Vision' },
  { num: '03', label: 'Preferences' },
  { num: '04', label: 'Your Story' },
  { num: '05', label: 'Review' },
] as const

const STAGES = ['Student / Undergraduate', 'Recent Graduate', 'Working Professional', 'Founder / Builder', 'Career Transition', 'Other']
const COMM_MODES = ['Google Meet Video', 'Audio Check-in', 'Structured Written Notes']
const LANGUAGES = ['English', 'Hindi', 'Marathi', 'Bengali', 'Tamil', 'Telugu', 'Other']
const TIME_WINDOWS = ['Morning (7–11 AM)', 'Midday (11 AM–4 PM)', 'Evening (4–8 PM)', 'Late Evening (8–11 PM)', 'Weekends']

const MILESTONE_POINTS = Array.from({ length: 30 }, (_, idx) => {
  const t = idx / 29
  const x = 28 + t * 264
  const y = 175 - Math.sin(t * Math.PI * 1.45) * 62 - t * 48
  return { x, y, day: idx + 1 }
})

export interface UdaanJourneyProps {
  initialDirection?: UdaanDirectionId
  initialName?: string
  initialEmail?: string
  paymentsUnavailable: boolean
  isSubmitting: boolean
  submitError: string | null
  onSubmitEnrollment: (payload: {
    journey: UdaanDirectionId
    customGoal: string
    experienceLevel: string
    communicationPreference: string
    availabilityPreference: string
    fullName: string
    email: string
    phone: string
  }) => Promise<void>
}

export default function UdaanJourneyExperience({
  initialDirection = 'Career & Growth',
  initialName = '',
  initialEmail = '',
  paymentsUnavailable,
  isSubmitting,
  submitError,
  onSubmitEnrollment,
}: UdaanJourneyProps) {
  const reduced = useReducedMotion()
  const [chapter, setChapter] = useState(0)
  const [direction, setDirection] = useState<UdaanDirectionId>(initialDirection)
  const [customDirection, setCustomDirection] = useState('')
  const [primaryGoal, setPrimaryGoal] = useState('')
  const [challenge, setChallenge] = useState('')
  const [progressVision, setProgressVision] = useState('')
  const [stage, setStage] = useState(STAGES[0])
  const [commMode, setCommMode] = useState(COMM_MODES[0])
  const [language, setLanguage] = useState('English')
  const [customLanguage, setCustomLanguage] = useState('')
  const [timeWindow, setTimeWindow] = useState(TIME_WINDOWS[2])
  const [timezone, setTimezone] = useState('Asia/Kolkata')
  const [fullName, setFullName] = useState(initialName)
  const [email, setEmail] = useState(initialEmail)
  const [phone, setPhone] = useState('')
  const [consent, setConsent] = useState(false)
  const [stepError, setStepError] = useState<string | null>(null)
  const [dir, setDir] = useState(1)
  const headingRef = useRef<HTMLHeadingElement | null>(null)

  useEffect(() => {
    if (initialName && !fullName) setFullName(initialName)
    if (initialEmail && !email) setEmail(initialEmail)
  }, [initialName, initialEmail, fullName, email])

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true })
  }, [chapter])

  const activeDir = DIRECTIONS.find(d => d.id === direction) || DIRECTIONS[0]
  const isCustom = direction === 'Other — Create Your Own Direction'
  const revealedMilestones = Math.round(((chapter + 1) / 5) * 30)

  const pathD = MILESTONE_POINTS.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')

  function validateChapter(index: number): string | null {
    if (index === 0) {
      if (isCustom && customDirection.trim().length < 5) {
        return 'Please describe the direction you would like to create (at least 5 characters).'
      }
      return null
    }
    if (index === 1) {
      if (primaryGoal.trim().length < 10) {
        return 'Share a sentence about your primary goal for the next 30 days.'
      }
      return null
    }
    if (index === 2) {
      if (language === 'Other' && customLanguage.trim().length < 2) {
        return 'Please enter your preferred language.'
      }
      return null
    }
    if (index === 3) {
      if (fullName.trim().length < 2) return 'Please enter your full name.'
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return 'Please enter a valid email address.'
      if (!/^(?:91)?\d{10}$/.test(phone.replace(/\D/g, ''))) return 'Please enter a valid 10-digit phone or WhatsApp number.'
      return null
    }
    if (index === 4 && !consent) {
      return 'Please confirm the enrollment terms and privacy notice to continue.'
    }
    return null
  }

  function goNext() {
    const err = validateChapter(chapter)
    if (err) {
      setStepError(err)
      return
    }
    setStepError(null)
    setDir(1)
    setChapter(c => Math.min(4, c + 1))
  }

  function goBack() {
    setStepError(null)
    setDir(-1)
    setChapter(c => Math.max(0, c - 1))
  }

  function jumpTo(target: number) {
    setStepError(null)
    setDir(target >= chapter ? 1 : -1)
    setChapter(target)
  }

  async function handleFinalSubmit() {
    const err = validateChapter(4)
    if (err) {
      setStepError(err)
      return
    }
    setStepError(null)
    const composedGoal = [
      isCustom && customDirection.trim() ? `Custom Direction: ${customDirection.trim()}` : '',
      `Primary Goal: ${primaryGoal.trim()}`,
      challenge.trim() ? `Challenge: ${challenge.trim()}` : '',
      progressVision.trim() ? `30-Day Progress: ${progressVision.trim()}` : '',
      `Language: ${language === 'Other' ? customLanguage.trim() : language}`,
      `Timezone: ${timezone}`,
    ]
      .filter(Boolean)
      .join(' | ')

    await onSubmitEnrollment({
      journey: direction,
      customGoal: composedGoal,
      experienceLevel: stage,
      communicationPreference: commMode,
      availabilityPreference: `${timeWindow} (${timezone})`,
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
    })
  }

  const transitionProps = reduced
    ? { initial: { opacity: 1 }, animate: { opacity: 1 }, exit: { opacity: 1 }, transition: { duration: 0 } }
    : {
        initial: { opacity: 0, x: dir * 22 },
        animate: { opacity: 1, x: 0 },
        exit: { opacity: 0, x: dir * -18 },
        transition: { duration: 0.36, ease },
      }

  return (
    <div className="rounded-[2rem] border border-[#E8DFD0] bg-[#F7F5EF] overflow-hidden shadow-[0_24px_80px_-40px_rgba(23,23,21,0.18)]">
      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[640px]">
        {/* Left Panel — Dynamic 30-Day Pathway */}
        <aside
          className="lg:col-span-5 p-7 sm:p-10 flex flex-col justify-between gap-8 border-b lg:border-b-0 lg:border-r border-[#E8DFD0] transition-colors duration-500"
          style={{ backgroundColor: activeDir.softBg }}
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#171715] px-3.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#C9ED91]">
                Udaan 30 · The Journey Begins
              </span>
              <span className="text-xs font-mono font-semibold text-[#171715]/70">
                ₹399
              </span>
            </div>

            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight leading-[1.08] text-[#171715]">
              30 days.{' '}
              <span className="italic-serif font-normal" style={{ color: activeDir.accent }}>
                A new direction.
              </span>
            </h2>

            <p className="text-sm text-[#171715]/70 leading-relaxed max-w-sm">
              Selected direction: <strong className="text-[#171715]">{activeDir.title}</strong>
              {isCustom && customDirection.trim() ? ` — “${customDirection.trim()}”` : ''}
            </p>
          </div>

          {/* 30 Symbolic Upcoming Milestones SVG Pathway */}
          <div className="space-y-3">
            <svg viewBox="0 0 320 210" className="w-full h-auto" aria-label="Upcoming 30-day program pathway visualization">
              <path d={pathD} fill="none" stroke="#171715" strokeOpacity="0.12" strokeWidth="2.5" strokeLinecap="round" />
              <motion.path
                d={pathD}
                fill="none"
                stroke={activeDir.accent}
                strokeWidth="3"
                strokeLinecap="round"
                initial={false}
                animate={{ pathLength: (chapter + 1) / 5 }}
                transition={reduced ? { duration: 0 } : { duration: 0.55, ease }}
              />
              {MILESTONE_POINTS.map((p, idx) => {
                const active = idx < revealedMilestones
                return (
                  <circle
                    key={p.day}
                    cx={p.x}
                    cy={p.y}
                    r={p.day === 1 || p.day === 30 ? 5.5 : active ? 3.5 : 2.3}
                    fill={active ? (p.day === 30 ? '#C9ED91' : activeDir.accent) : '#171715'}
                    fillOpacity={active ? 1 : 0.18}
                    stroke={p.day === 30 ? '#171715' : 'none'}
                    strokeWidth={p.day === 30 ? 1.5 : 0}
                  />
                )
              })}
              <text x="20" y="198" fontSize="10" fontWeight="600" fill="#171715" fillOpacity="0.65">
                Day 01
              </text>
              <text x="266" y="42" fontSize="10" fontWeight="600" fill="#171715" fillOpacity="0.75">
                Day 30
              </text>
            </svg>
            <p className="text-[11px] text-[#171715]/60 leading-relaxed">
              Symbolic preview of the upcoming 30-day program rhythm — not completed progress.
            </p>
          </div>

          <div className="pt-4 border-t border-[#171715]/10 flex items-center justify-between text-xs text-[#171715]/75">
            <span>One-time enrollment</span>
            <strong className="text-sm font-display text-[#171715]">₹399 INR</strong>
          </div>
        </aside>

        {/* Right Panel — 5-Chapter Interactive Enrollment Flow */}
        <div className="lg:col-span-7 p-7 sm:p-10 lg:p-12 flex flex-col justify-between bg-[#F7F5EF]">
          {/* Separate 5-Step Progress Indicator */}
          <nav aria-label="Enrollment chapters" className="mb-8">
            <ol className="grid grid-cols-5 gap-2">
              {CHAPTERS.map((c, idx) => {
                const isDone = idx < chapter
                const isCurrent = idx === chapter
                return (
                  <li key={c.num}>
                    <button
                      type="button"
                      onClick={() => idx <= chapter && jumpTo(idx)}
                      disabled={idx > chapter}
                      className="w-full text-left space-y-1.5 disabled:opacity-50"
                    >
                      <div
                        className="h-1.5 rounded-full transition-all duration-300"
                        style={{
                          backgroundColor: isCurrent || isDone ? activeDir.accent : '#E8DFD0',
                        }}
                      />
                      <span className={`block text-[10px] font-semibold uppercase tracking-wider truncate ${isCurrent ? 'text-[#171715]' : 'text-[#171715]/50'}`}>
                        {c.num} · {c.label}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </nav>

          {/* Animated Chapter Body */}
          <div className="flex-1">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={chapter} {...transitionProps} className="space-y-6">
                {chapter === 0 && (
                  <>
                    <header className="space-y-2">
                      <p className="text-xs font-mono font-semibold uppercase tracking-[0.16em]" style={{ color: activeDir.accent }}>
                        Chapter 01
                      </p>
                      <h3 ref={headingRef} tabIndex={-1} className="font-display text-2xl sm:text-3xl font-semibold text-[#171715] outline-none">
                        Where do you want life to take you?
                      </h3>
                      <p className="text-sm text-[#171715]/65">
                        Every meaningful journey begins with a direction. Choose yours.
                      </p>
                    </header>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Choose your direction">
                      {DIRECTIONS.map(item => {
                        const selected = item.id === direction
                        return (
                          <button
                            key={item.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => {
                              setDirection(item.id)
                              setStepError(null)
                            }}
                            className={`text-left rounded-2xl p-4 border transition-all duration-200 flex items-start gap-3.5 ${
                              selected
                                ? 'bg-white border-[#171715] shadow-sm'
                                : 'bg-white/60 border-[#E8DFD0] hover:bg-white'
                            }`}
                          >
                            <div
                              className="rounded-xl p-2 shrink-0"
                              style={{ backgroundColor: item.softBg }}
                            >
                              {item.motif(item.accent)}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#171715] leading-snug">{item.title}</p>
                              <p className="text-xs text-[#171715]/65 mt-1 leading-relaxed">{item.subtitle}</p>
                            </div>
                          </button>
                        )
                      })}
                    </div>

                    {isCustom && (
                      <div className="rounded-2xl bg-white border border-[#DED8F5] p-5 space-y-2">
                        <label htmlFor="udaan-custom-dir" className="text-sm font-semibold text-[#171715] block">
                          What direction would you like to create for yourself?
                        </label>
                        <input
                          id="udaan-custom-dir"
                          type="text"
                          maxLength={140}
                          value={customDirection}
                          onChange={e => setCustomDirection(e.target.value)}
                          placeholder="e.g. Combining environmental research with data storytelling"
                          className="field-input bg-[#F7F5EF]"
                        />
                      </div>
                    )}
                  </>
                )}

                {chapter === 1 && (
                  <>
                    <header className="space-y-2">
                      <p className="text-xs font-mono font-semibold uppercase tracking-[0.16em]" style={{ color: activeDir.accent }}>
                        Chapter 02
                      </p>
                      <h3 ref={headingRef} tabIndex={-1} className="font-display text-2xl sm:text-3xl font-semibold text-[#171715] outline-none">
                        Imagine yourself 30 days from now.
                      </h3>
                      <p className="text-sm text-[#171715]/65">
                        What would make these 30 days meaningful to you?
                      </p>
                    </header>

                    <div className="space-y-2">
                      <p className="text-xs font-medium text-[#171715]/65">Optional inspiration prompts</p>
                      <div className="flex flex-wrap gap-2">
                        {activeDir.prompts.map(prompt => (
                          <button
                            key={prompt}
                            type="button"
                            onClick={() => setPrimaryGoal(prompt)}
                            className="rounded-full border border-[#E8DFD0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#171715] hover:border-[#171715] transition-colors"
                          >
                            {prompt}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-4">
                      <label className="block space-y-1.5">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[#171715]/70">Primary goal *</span>
                        <textarea
                          rows={3}
                          maxLength={500}
                          value={primaryGoal}
                          onChange={e => setPrimaryGoal(e.target.value)}
                          placeholder="Describe the single focus you want to move forward over the next 30 days…"
                          className="field-input py-3 bg-white"
                        />
                      </label>
                      <label className="block space-y-1.5">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[#171715]/70">What challenge are you facing?</span>
                        <input
                          type="text"
                          maxLength={240}
                          value={challenge}
                          onChange={e => setChallenge(e.target.value)}
                          placeholder="e.g. Too many resources, unsure where to begin"
                          className="field-input bg-white"
                        />
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="block space-y-1.5">
                          <span className="text-xs font-semibold uppercase tracking-wider text-[#171715]/70">Meaningful progress looks like</span>
                          <input
                            type="text"
                            maxLength={200}
                            value={progressVision}
                            onChange={e => setProgressVision(e.target.value)}
                            placeholder="e.g. One finished project or clear plan"
                            className="field-input bg-white"
                          />
                        </label>
                        <label className="block space-y-1.5">
                          <span className="text-xs font-semibold uppercase tracking-wider text-[#171715]/70">Current stage</span>
                          <select value={stage} onChange={e => setStage(e.target.value)} className="field-input bg-white">
                            {STAGES.map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                        </label>
                      </div>
                    </div>
                  </>
                )}

                {chapter === 2 && (
                  <>
                    <header className="space-y-2">
                      <p className="text-xs font-mono font-semibold uppercase tracking-[0.16em]" style={{ color: activeDir.accent }}>
                        Chapter 03
                      </p>
                      <h3 ref={headingRef} tabIndex={-1} className="font-display text-2xl sm:text-3xl font-semibold text-[#171715] outline-none">
                        Growth works best on your terms.
                      </h3>
                      <p className="text-sm text-[#171715]/65">
                        Tell us how and when you learn best.
                      </p>
                    </header>

                    <div className="space-y-5">
                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#171715]/70">Preferred conversation mode</p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          {COMM_MODES.map(mode => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => setCommMode(mode)}
                              className={`rounded-xl border px-3.5 py-3 text-xs font-semibold text-left transition-colors ${
                                commMode === mode ? 'bg-[#171715] text-white border-[#171715]' : 'bg-white border-[#E8DFD0] text-[#171715]'
                              }`}
                            >
                              {mode}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <label className="block space-y-1.5">
                          <span className="text-xs font-semibold uppercase tracking-wider text-[#171715]/70">Preferred language</span>
                          <select value={language} onChange={e => setLanguage(e.target.value)} className="field-input bg-white">
                            {LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
                          </select>
                        </label>
                        <label className="block space-y-1.5">
                          <span className="text-xs font-semibold uppercase tracking-wider text-[#171715]/70">Preferred time window</span>
                          <select value={timeWindow} onChange={e => setTimeWindow(e.target.value)} className="field-input bg-white">
                            {TIME_WINDOWS.map(w => <option key={w} value={w}>{w}</option>)}
                          </select>
                        </label>
                      </div>

                      {language === 'Other' && (
                        <label className="block space-y-1.5">
                          <span className="text-xs font-semibold uppercase tracking-wider text-[#171715]/70">Specify language *</span>
                          <input
                            type="text"
                            maxLength={60}
                            value={customLanguage}
                            onChange={e => setCustomLanguage(e.target.value)}
                            placeholder="e.g. Kannada, Malayalam, Punjabi…"
                            className="field-input bg-white"
                          />
                        </label>
                      )}

                      <label className="block space-y-1.5">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[#171715]/70">Timezone</span>
                        <input
                          type="text"
                          value={timezone}
                          onChange={e => setTimezone(e.target.value)}
                          className="field-input bg-white font-mono text-xs"
                        />
                        <span className="text-[11px] text-[#171715]/55">Defaults to India Standard Time (Asia/Kolkata · UTC+05:30).</span>
                      </label>
                    </div>
                  </>
                )}

                {chapter === 3 && (
                  <>
                    <header className="space-y-2">
                      <p className="text-xs font-mono font-semibold uppercase tracking-[0.16em]" style={{ color: activeDir.accent }}>
                        Chapter 04
                      </p>
                      <h3 ref={headingRef} tabIndex={-1} className="font-display text-2xl sm:text-3xl font-semibold text-[#171715] outline-none">
                        Every journey has a name.
                      </h3>
                      <p className="text-sm text-[#171715]/65">
                        Used to save your enrollment and share updates about your 30-day direction.
                      </p>
                    </header>

                    <div className="space-y-4">
                      <label className="block space-y-1.5">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[#171715]/70">Full name *</span>
                        <input type="text" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Your full name" autoComplete="name" className="field-input bg-white" />
                      </label>
                      <label className="block space-y-1.5">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[#171715]/70">Email address *</span>
                        <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" className="field-input bg-white" />
                      </label>
                      <label className="block space-y-1.5">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[#171715]/70">Phone / WhatsApp number *</span>
                        <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="10-digit mobile number" autoComplete="tel" className="field-input bg-white" />
                        <span className="text-[11px] text-[#171715]/55">Required for secure payment verification and order confirmation.</span>
                      </label>
                    </div>
                  </>
                )}

                {chapter === 4 && (
                  <>
                    <header className="space-y-2">
                      <p className="text-xs font-mono font-semibold uppercase tracking-[0.16em]" style={{ color: activeDir.accent }}>
                        Chapter 05
                      </p>
                      <h3 ref={headingRef} tabIndex={-1} className="font-display text-2xl sm:text-3xl font-semibold text-[#171715] outline-none">
                        Your next chapter is taking shape.
                      </h3>
                    </header>

                    <div className="rounded-2xl bg-white border border-[#E8DFD0] p-5 space-y-3 text-sm">
                      {[
                        { label: 'Direction', value: isCustom && customDirection ? `${activeDir.title}: ${customDirection}` : activeDir.title, step: 0 },
                        { label: 'Primary goal', value: primaryGoal, step: 1 },
                        { label: 'Preferences', value: `${commMode} · ${language === 'Other' ? customLanguage : language} · ${timeWindow}`, step: 2 },
                        { label: 'Participant', value: `${fullName} · ${email}`, step: 3 },
                      ].map(row => (
                        <div key={row.label} className="flex items-start justify-between gap-3 pb-3 border-b border-[#E8DFD0] last:border-0 last:pb-0">
                          <div className="min-w-0">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#171715]/55">{row.label}</p>
                            <p className="text-sm text-[#171715] mt-0.5 break-words">{row.value}</p>
                          </div>
                          <button type="button" onClick={() => jumpTo(row.step)} className="inline-flex items-center gap-1 text-xs font-semibold text-[#65538D] shrink-0">
                            <Edit3 className="w-3 h-3" /> Edit
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-2xl border border-[#E8DFD0] p-4 space-y-2 text-xs text-[#171715]/70" style={{ backgroundColor: activeDir.softBg }}>
                      <p className="font-semibold text-[#171715]">Proposed 4-week journey structure (illustrative)</p>
                      <p>Week 1: Discover &amp; establish direction · Week 2: Build foundations · Week 3: Apply &amp; develop · Week 4: Reflect &amp; plan next steps</p>
                    </div>

                    <label className="flex items-start gap-3 rounded-2xl bg-white border border-[#E8DFD0] p-4 cursor-pointer">
                      <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#171715] shrink-0" />
                      <span className="text-xs text-[#171715]/80 leading-relaxed">
                        I agree to Helpamart&apos;s <a href="/terms" className="underline">Terms</a> and <a href="/privacy" className="underline">Privacy Policy</a> for this ₹399 one-time Udaan 30 enrollment.
                      </span>
                    </label>
                  </>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Errors + Navigation Footer */}
          <div className="mt-8 pt-5 border-t border-[#E8DFD0] space-y-4">
            {(stepError || submitError) && (
              <div role="alert" className="rounded-xl bg-coral/15 border border-coral px-4 py-2.5 text-xs font-medium text-[#171715] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{stepError || submitError}</span>
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={goBack}
                disabled={chapter === 0 || isSubmitting}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#171715]/20 px-4 py-2.5 text-sm font-medium text-[#171715] hover:border-[#171715] disabled:opacity-35"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </button>

              {chapter < 4 ? (
                <button
                  type="button"
                  onClick={goNext}
                  className="inline-flex items-center gap-2 rounded-full bg-[#171715] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#171715]/90"
                >
                  Continue <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={paymentsUnavailable || isSubmitting || !consent}
                  onClick={() => void handleFinalSubmit()}
                  className="inline-flex items-center gap-2 rounded-full bg-[#171715] px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {paymentsUnavailable ? (
                    <>
                      <ShieldCheck className="w-4 h-4 text-[#C9ED91]" />
                      Payments temporarily paused
                    </>
                  ) : isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Processing…
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 text-[#C9ED91]" />
                      Begin my 30-day journey — ₹399
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
