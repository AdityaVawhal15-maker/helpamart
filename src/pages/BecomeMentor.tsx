import CredentialUpload from '@/components/ui/CredentialUpload'
import { validService } from '@/lib/mentorDraft'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Copy,
  Edit3,
  Globe,
  Loader2,
  Lock,
  MapPin,
  Plus,
  Trash2,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/components/ui/Toast'
import { PhotoCropUpload } from '@/components/ui/PhotoCropUpload'
import {
  MentorshipLanguageSelector,
  mentorLangEntriesToStringArray,
  parseMentorLanguageEntries,
} from '@/components/ui/MentorshipLanguageSelector'
import type { MentorLanguageEntry } from '@/i18n/catalogue'
import RevenueAgreementCard from '@/components/mentor/RevenueAgreementCard'
import { BecomeMentorIntro } from '@/components/mentor/BecomeMentorIntro'
import { LiveMentorPreview } from '@/components/mentor/LiveMentorPreview'
import '@/components/mentor/becomeMentor.css'

const MOTION_EASE = [0.22, 1, 0.36, 1] as const

type AvailRule = { weekday: number; startTime: string; endTime: string; enabled: boolean }
type Service = {
  id?: string
  active?: boolean
  title: string
  description: string
  durationMinutes: number
  priceCents: number
  currency: string
  format: string
}

const DRAFT_STORAGE_KEY = 'helpamart_mentor_onboarding_draft_v2'

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const FORMATS = [
  { value: 'online', label: 'Online (Video Call)' },
  { value: 'in-person', label: 'In-person' },
  { value: 'both', label: 'Online & In-person' },
]

const STEPS = [
  { n: 1, title: 'Basic information', subtitle: 'Name, email, photo & headline' },
  { n: 2, title: 'Your expertise', subtitle: 'Topics, skills, background & languages' },
  { n: 3, title: 'Your mentorship services', subtitle: 'Session format, pricing & availability' },
  { n: 4, title: 'Profile review', subtitle: 'Preview & refine before submitting' },
  { n: 5, title: 'Submit', subtitle: 'Submit for publishing review' },
]

const DEFAULT_AVAIL: AvailRule[] = [
  { weekday: 1, startTime: '09:00', endTime: '17:00', enabled: true },
  { weekday: 2, startTime: '09:00', endTime: '17:00', enabled: true },
  { weekday: 3, startTime: '09:00', endTime: '17:00', enabled: true },
  { weekday: 4, startTime: '09:00', endTime: '17:00', enabled: true },
  { weekday: 5, startTime: '09:00', endTime: '17:00', enabled: true },
  { weekday: 6, startTime: '10:00', endTime: '14:00', enabled: false },
  { weekday: 0, startTime: '10:00', endTime: '14:00', enabled: false },
]

const DEFAULT_SERVICES: Service[] = []

const EXPERTISE_AREAS = [
  'Career and professional growth',
  'Technology and engineering',
  'AI and data science',
  'Business and entrepreneurship',
  'Education and entrance examinations',
  'Communication and personal development',
  'Creative skills and design',
  'Finance and other specialist subjects',
  'Career',
  'Technology',
  'AI & Machine Learning',
  'Design',
  'Business',
  'Startups',
  'Education',
  'Study Abroad',
  'Finance',
  'Leadership',
  'Personal Growth',
  'Interview Preparation',
  'JEE',
  'NEET',
]

const BASE_SKILLS = [
  'Software Engineering', 'AI & ML', 'Data Science', 'Product Management',
  'Career Transitions', 'Design & Portfolio', 'Startups', 'Finance',
  'Study Abroad', 'Interview Preparation', 'Leadership', 'Research',
  'Communication & Writing', 'Public Speaking', 'System Design',
]

const SERVICE_TEMPLATES = [
  {
    title: '1:1 Mentorship Conversation',
    durationMinutes: 45,
    defaultPrice: 0,
    description: 'Focused 1:1 guidance on your challenges, direction, and practical next steps.',
  },
  {
    title: 'Portfolio or Resume Review',
    durationMinutes: 30,
    defaultPrice: 0,
    description: 'Actionable critique to make your work and narrative clear and compelling.',
  },
  {
    title: 'Mock Interview & Feedback',
    durationMinutes: 60,
    defaultPrice: 0,
    description: 'Realistic interview simulation with structured, candid feedback.',
  },
  {
    title: 'Strategy & Idea Sounding Board',
    durationMinutes: 45,
    defaultPrice: 0,
    description: 'Pressure-test early startup hypotheses, study roadmaps, or career pivots.',
  },
]

export function formatPrice(priceCents: number, currency: string = 'INR') {
  if (priceCents === 0) return 'Free'
  const amount = Math.round(priceCents / 100)
  if (currency === 'INR') return `₹${amount}`
  if (currency === 'USD') return `$${amount}`
  if (currency === 'EUR') return `€${amount}`
  if (currency === 'GBP') return `£${amount}`
  return `${currency} ${amount}`
}

export default function BecomeMentor() {
  const { user, loading } = useAuth()
  if (loading) return <main className="py-32 text-center">Loading…</main>
  return <Onboarding key={user?.id ?? 'guest'} />
}

function Onboarding() {
  const { user, mentor, loading: authLoading, refresh, saveMentorProfile } = useAuth()
  const draftKey = DRAFT_STORAGE_KEY + ':' + (user?.id ?? 'guest')
  const [ready, setReady] = useState(false)
  const navigate = useNavigate()
  const { toast } = useToast()
  const reduceMotion = useReducedMotion()

  const [step, setStep] = useState(0)
  const [direction, setDirection] = useState(1)
  const [hasDraft, setHasDraft] = useState(false)
  const [saving, setSaving] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitMode, setSubmitMode] = useState<'live' | 'prototype' | null>(null)
  const [uploading,setUploading]=useState(false)
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null)

  const workspaceRef = useRef<HTMLElement>(null)
  const stepHeadingRef = useRef<HTMLHeadingElement>(null)
  const hydratedRevisionRef = useRef<string | null>(null)
  const prevStepRef = useRef(step)

  function goToStep(next: number) {
    setDirection(next >= step ? 1 : -1)
    setStep(next)
  }

  function scrollToWorkspace() {
    workspaceRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
    window.setTimeout(() => stepHeadingRef.current?.focus({ preventScroll: true }), 260)
  }

  // Step 1 — Basic Information
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [linkedinUrl,setLinkedinUrl]=useState(mentor?.linkedinUrl || '')
  const [websiteUrl,setWebsiteUrl]=useState(mentor?.websiteUrl || '')
  const [photoUrl, setPhotoUrl] = useState('')
  const [roleTitle, setRoleTitle] = useState('')
  const [company, setCompany] = useState('')
  const [location, setLocation] = useState('')

  // Step 2 — Expertise & Background
  const [categories, setCategories] = useState<string[]>([])
  const [skills, setSkills] = useState<string[]>([])
  const [yearsExp, setYearsExp] = useState<number>(2)
  const [education, setEducation] = useState<string[]>([])
  const [companies, setCompanies] = useState<string[]>([])
  const [languages, setLanguages] = useState<string[]>(['English'])
  const [languageEntries, setLanguageEntries] = useState<MentorLanguageEntry[]>(() =>
    parseMentorLanguageEntries(undefined, ['English']),
  )
  const [intro, setIntro] = useState('')
  const [about, setAbout] = useState('')

  // Step 3 — Services & Availability
  const [services, setServices] = useState<Service[]>(DEFAULT_SERVICES)
  const [timezone, setTimezone] = useState('Asia/Kolkata')
  const [availability, setAvailability] = useState<AvailRule[]>(DEFAULT_AVAIL)

  // Load saved local draft on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey)
      if (!raw) return
      const draft = JSON.parse(raw)
      if (draft.fullName) setFullName(draft.fullName)
      if (!user && draft.email) setEmail(draft.email)
      if (typeof draft.linkedinUrl==='string') setLinkedinUrl(draft.linkedinUrl)
      if (typeof draft.websiteUrl==='string') setWebsiteUrl(draft.websiteUrl)
      if (draft.photoUrl) setPhotoUrl(draft.photoUrl)
      if (draft.roleTitle) setRoleTitle(draft.roleTitle)
      if (draft.company) setCompany(draft.company)
      if (draft.location) setLocation(draft.location)
      if (Array.isArray(draft.categories)) setCategories(draft.categories)
      if (Array.isArray(draft.skills)) setSkills(draft.skills)
      if (typeof draft.yearsExp === 'number') setYearsExp(draft.yearsExp)
      if (Array.isArray(draft.education)) setEducation(draft.education)
      if (Array.isArray(draft.companies)) setCompanies(draft.companies)
      if (Array.isArray(draft.languages)) setLanguages(draft.languages)
      if (Array.isArray(draft.languageEntries)) setLanguageEntries(draft.languageEntries)
      if (draft.intro) setIntro(draft.intro)
      if (draft.about) setAbout(draft.about)
      if (Array.isArray(draft.services) && draft.services.length > 0) setServices(draft.services)
      if (draft.timezone) setTimezone(draft.timezone)
      if (Array.isArray(draft.availability) && draft.availability.length > 0) {
        setAvailability(draft.availability)
      }
      if (draft.fullName || draft.roleTitle || draft.intro || (Array.isArray(draft.services) && draft.services.length > 0)) {
        setHasDraft(true)
      }
    } catch {
      // ignore invalid draft
    } finally { setReady(true) }
  }, [])

  // Hydrate from authenticated user / existing mentor record once local draft check completes
  useEffect(() => {
    if (!ready) return
    if (user) {
      if (user.name && !fullName) setFullName(user.name)
      if (user.email) setEmail(user.email)
    }
    const revisionKey = mentor ? `${mentor.id}:${mentor.updatedAt || ''}` : null
    if (mentor && revisionKey && hydratedRevisionRef.current !== revisionKey) {
      hydratedRevisionRef.current = revisionKey
      // Keep a failed write on reload without allowing another account's draft to win.
      try {
        const local=JSON.parse(localStorage.getItem(draftKey) || '{}')
        if (mentor.updatedAt && local.revision===mentor.updatedAt) return
      } catch { /* hydrate from the server instead */ }
      if (mentor.photoUrl) setPhotoUrl(mentor.photoUrl)
      if (mentor.name) setFullName(mentor.name)
      if (mentor.role) setRoleTitle(mentor.role)
      if (mentor.company) setCompany(mentor.company)
      if (mentor.location) setLocation(mentor.location)
      if (mentor.intro) setIntro(mentor.intro)
      if (mentor.about) setAbout(mentor.about)
      if (mentor.languages?.length) {
        setLanguages(mentor.languages)
        setLanguageEntries(parseMentorLanguageEntries(mentor.languageDetails, mentor.languages))
      }
      if (mentor.categories?.length) setCategories(mentor.categories)
      if (mentor.skills?.length) setSkills(mentor.skills)
      if (mentor.yearsExperience != null) setYearsExp(mentor.yearsExperience)
      if (mentor.education?.length) setEducation(mentor.education)
      if (mentor.companies?.length) setCompanies(mentor.companies)
      if (mentor.timezone) setTimezone(mentor.timezone)
      if (Array.isArray(mentor.availability) && mentor.availability.length > 0) {
        setAvailability(mentor.availability)
      }
      if (mentor.services?.length) {
        setServices(
          mentor.services.map(s => ({
            ...s,
            title: s.title,
            description: s.description || '',
            durationMinutes: s.durationMinutes,
            priceCents: s.priceCents,
            currency: s.currency,
            format: s.format,
          })),
        )
      }
      setHasDraft(true)
    }
  }, [ready, mentor, user])

  // Persist local draft automatically as user edits
  useEffect(() => {
    if (!ready || submitMode) return
    try {
      localStorage.setItem(
        draftKey,
        JSON.stringify({
          revision:mentor?.updatedAt,
          fullName,
          email,
          photoUrl, linkedinUrl, websiteUrl,
          roleTitle,
          company,
          location,
          categories,
          skills,
          yearsExp,
          education,
          companies,
          languages,
          languageEntries,
          intro,
          about,
          services,
          timezone,
          availability,
        }),
      )
    } catch {
      // ignore storage quota errors
    }
  }, [
    ready, submitMode, draftKey, mentor?.updatedAt, fullName, linkedinUrl, websiteUrl,
    email,
    photoUrl,
    roleTitle,
    company,
    location,
    categories,
    skills,
    yearsExp,
    education,
    companies,
    languages,
    languageEntries,
    intro,
    about,
    services,
    timezone,
    availability,
  ])

  // Scroll smoothly to workspace & move keyboard focus cleanly only when step actually changes
  useEffect(() => {
    if (prevStepRef.current === step) return
    prevStepRef.current = step
    workspaceRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
    requestAnimationFrame(() => stepHeadingRef.current?.focus({ preventScroll: true }))
  }, [step, reduceMotion])

  function clearError(key: string) {
    setFieldErrors(prev => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  function validateStep(stepIndex: number): boolean {
    const errors: Record<string, string> = {}

    if (stepIndex === 0) {
      if (!fullName.trim()) errors.fullName = 'Please enter your full name.'
      if (!email.trim() || !email.includes('@')) {
        errors.email = 'Please enter a valid email address.'
      }
      if (!roleTitle.trim()) {
        errors.roleTitle = 'Please enter a professional headline or current role.'
      }
    } else if (stepIndex === 1) {
      if ([linkedinUrl,websiteUrl].some(value=>value && (!URL.canParse(value) || new URL(value).protocol!=='https:' || value.length>500))) {
        errors.links='Use a valid HTTPS address for each professional link.'
      }
      if (categories.length === 0) {
        errors.categories = 'Select at least one area of expertise.'
      }
      if (languages.length === 0) {
        errors.languages = 'Select at least one language you mentor in.'
      }
      if (!intro.trim()) {
        errors.intro = 'Write a short introduction so mentees know how you can help.'
      }
    } else if (stepIndex === 2) {
      if (!services.length || !services.every(s => validService({ title: s.title, durationMinutes: s.durationMinutes, priceCents: s.priceCents }))) {
        errors.services = 'Each service needs a title, duration (15–180 min) and a price greater than ₹0.'
      }
      const paidActive = services.some(s => validService({ title: s.title, durationMinutes: s.durationMinutes, priceCents: s.priceCents }) && s.active !== false)
      if (!paidActive) {
        errors.services = 'Add at least one active paid service before submitting.'
      }
      if (!availability.some(r => r.enabled) || availability.some(r => r.enabled && (!r.startTime || r.startTime >= r.endTime))) {
        errors.availability = 'Enable at least one weekly availability window.'
      }
    }

    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      toast(Object.values(errors)[0], 'error')
      return false
    }
    return true
  }

  async function saveAndContinue() {
    if (saving || !validateStep(step)) return

    if (user) {
      setSaving(true)
      try {
        if (step === 0) {
          await saveMentorProfile({ name: fullName.trim(), languages, languageDetails: languageEntries, role: roleTitle.trim(),
            company: company.trim(), location: location.trim(), ...(photoUrl ? { photoUrl } : {}) })
        } else if (step === 1) {
          await saveMentorProfile({ intro: intro.trim(), about: about.trim(), languages,
            languageDetails: languageEntries, linkedinUrl:linkedinUrl||null, websiteUrl:websiteUrl||null, yearsExperience: yearsExp, education, companies, categories, skills })
        } else if (step === 2) {
          await saveMentorProfile({ timezone, availability, services })
        }
      } catch (err: any) {
        toast(err?.message || 'Could not save progress to your account.', 'error')
        setSaving(false)
        return
      } finally {
        setSaving(false)
      }
    }

    goToStep(Math.min(step + 1, STEPS.length - 1))
  }

  async function handleSubmitProfile(asPrototype = false) {
    if (publishing || uploading || !validateStep(0) || !validateStep(1) || !validateStep(2)) return

    if (asPrototype || !user) {
      setSubmitMode('prototype')
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }

    setPublishing(true)
    try {
      const saved = await saveMentorProfile({
        name: fullName.trim(),
        role: roleTitle.trim(),
        company: company.trim(),
        location: location.trim(),
        intro: intro.trim(),
        about: about.trim(),
        ...(photoUrl ? { photoUrl } : {}),
        languages,
        languageDetails: languageEntries, linkedinUrl:linkedinUrl||null, websiteUrl:websiteUrl||null,
        yearsExperience: yearsExp,
        education,
        companies,
        timezone,
        categories,
        skills,
        availability,
        services: services.map(s => ({
          ...s,
          title: s.title.trim(),
          description: s.description.trim(),
          durationMinutes: s.durationMinutes,
          priceCents: s.priceCents,
          currency: s.currency,
          format: s.format,
        })),
        ...((!mentor || mentor.status === 'draft') ? { reviewRequestedAt: new Date().toISOString() } : {}),
      })
      await refresh()
      try { localStorage.removeItem(draftKey) } catch {}
      setPublishedSlug(saved.status === 'published' ? saved.slug : null)
      setSubmitMode('live')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err: any) {
      toast(err?.message || 'Submission could not be completed. Please try again.', 'error')
    } finally {
      setPublishing(false)
    }
  }

  if (authLoading) {
    return (
      <main id="main-content" className="min-h-screen bg-ivory flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-ink" />
      </main>
    )
  }

  // ── Completion State ───────────────────────────────────────
  if (!submitMode && mentor?.verificationState && ['submitted','under_review','rejected','suspended'].includes(mentor.verificationState)) {
    return <main className="min-h-screen max-w-xl mx-auto py-32 px-6">
      <h1 className="text-display-md">Mentor application</h1>
      <p className="my-5">Your application is {mentor.verificationState.replaceAll('_',' ')}. Editing is currently locked.</p>
      <button className="btn-outline" onClick={()=>navigate('/mentor-dashboard')}>Mentor dashboard</button>
    </main>
  }
  if (submitMode) {
    const existing = mentor?.status === 'published' || mentor?.status === 'paused'
    return (
      <main id="main-content" className="min-h-screen bg-ivory py-16 px-4 sm:px-6 flex items-center justify-center">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.42, ease: MOTION_EASE }}
          className="max-w-lg w-full rounded-[2rem] border border-warm-grey bg-white p-8 sm:p-10 shadow-[0_24px_60px_rgba(21,21,21,0.08)]"
        >
          <motion.div
            initial={reduceMotion ? false : { scale: 0.72, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.42, delay: 0.08, ease: MOTION_EASE }}
            className="w-16 h-16 rounded-2xl bg-lime flex items-center justify-center mb-6 border border-ink/15"
          >
            <svg viewBox="0 0 24 24" className="h-8 w-8" aria-hidden="true">
              <motion.path
                d="M5 12.5 L10 17.5 L19 7"
                fill="none"
                stroke="#151515"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={reduceMotion ? false : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ delay: 0.16, duration: 0.42, ease: MOTION_EASE }}
              />
            </svg>
          </motion.div>

          <span className="inline-block rounded-full bg-lavender px-3 py-1 text-xs font-semibold text-ink mb-4">
            {existing ? 'Profile Saved' : submitMode === 'live' ? 'Profile Submitted' : 'Onboarding Prototype Preview'}
          </span>

          <h1 className="text-display-md font-display text-ink mb-3">
            {submitMode === 'live'
              ? existing ? 'Your mentor profile has been updated.' : 'Thank you for submitting your mentor profile.'
              : 'Prototype submission complete.'}
          </h1>

          <p className="text-sm text-secondary leading-relaxed mb-6">
            {submitMode === 'live'
              ? existing ? 'Your publishing status has stayed the same.' : 'Your mentor profile has been submitted for administrator review. Editing will reopen after approval or if a reviewer requests changes.'
              : 'This demonstrates the complete 5-step mentor registration experience. Your form details are saved locally on this browser; sign in to publish a live mentor profile to Helpamart.'}
          </p>

          {!existing && <div className="rounded-2xl bg-ivory border border-warm-grey p-4 mb-7 space-y-2 text-xs text-ink">
            <p className="font-bold uppercase tracking-wider text-secondary">What happens next</p>
            <p>1. Your profile enters the Helpamart publishing and verification review workflow.</p>
            <p>2. Verification badges are granted only after review confirms applicable details.</p>
            <p>3. You remain in control of your session formats, pricing, and calendar availability.</p>
          </div>}

          <div className="space-y-3">
            {submitMode === 'live' ? (
              <>
                {publishedSlug && <button
                  type="button"
                  onClick={() => navigate(`/mentor/${publishedSlug}`)}
                  className="btn-ink w-full"
                >
                  View Public Mentor Profile
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>}
                <button
                  type="button"
                  onClick={() => navigate('/mentor-dashboard')}
                  className="btn-outline w-full"
                >
                  Open Mentor Dashboard
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login?next=/become-a-mentor"
                  className="btn-ink w-full"
                >
                  Sign in to submit live profile
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => setSubmitMode(null)}
                  className="btn-outline w-full"
                >
                  Return to profile editor
                </button>
              </>
            )}
          </div>
        </motion.div>
      </main>
    )
  }

  const progressPct = Math.round(((step + 1) / STEPS.length) * 100)

  return (
    <main id="main-content" className="min-h-screen bg-ivory text-ink">
      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          CINEMATIC SCROLL-LINKED INTRODUCTION
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <BecomeMentorIntro
        hasDraft={hasDraft}
        onStart={scrollToWorkspace}
        onSkipToWorkspace={scrollToWorkspace}
      />

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          GUIDED TWO-COLUMN APPLICATION WORKSPACE
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section
        id="mentor-workspace"
        ref={workspaceRef}
        className="mx-auto max-w-[88rem] px-4 sm:px-6 lg:px-10 py-10 lg:py-14 scroll-mt-20"
      >
        {/* Compact refined 5-step progress indicator (non-competing with navbar) */}
        <div className="mb-8 rounded-2xl border border-warm-grey bg-white p-4 sm:p-5 shadow-[0_4px_18px_rgba(21,21,21,0.03)]">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-ink text-lime text-[11px] font-bold shrink-0">
                {step + 1}
              </span>
              <p className="text-xs sm:text-sm font-display font-bold text-ink truncate">
                {STEPS[step].title}
              </p>
              <span className="hidden md:inline text-xs text-secondary truncate">
                · {STEPS[step].subtitle}
              </span>
            </div>
            <span className="text-[11px] font-semibold text-secondary tabular-nums shrink-0">
              {progressPct}% complete
            </span>
          </div>

          <div className="bm-progress-track mb-3.5" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100} aria-label="Mentor onboarding progress">
            <div
              className="bm-progress-fill"
              style={{ transform: `scaleX(${(step + 1) / STEPS.length})` }}
            />
          </div>

          <nav aria-label="Onboarding steps" className="overflow-x-auto no-scrollbar">
            <ol className="flex items-center gap-2 min-w-max">
              {STEPS.map((s, i) => {
                const isCurrent = i === step
                const isDone = i < step
                return (
                  <li key={s.n} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => i < step && goToStep(i)}
                      disabled={i > step}
                      aria-current={isCurrent ? 'step' : undefined}
                      className={`bm-chip inline-flex items-center gap-1.5 rounded-full px-3 min-h-[34px] text-[11.5px] font-semibold ${
                        isCurrent
                          ? 'bg-ink text-white'
                          : isDone
                            ? 'bg-lime/80 text-ink cursor-pointer hover:bg-lime'
                            : 'bg-ivory text-secondary cursor-default'
                      }`}
                    >
                      <span
                        className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                          isCurrent
                            ? 'bg-white text-ink'
                            : isDone
                              ? 'bg-ink text-lime'
                              : 'bg-white text-secondary border border-warm-grey'
                        }`}
                      >
                        {isDone ? '✓' : s.n}
                      </span>
                      <span>{s.title}</span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </nav>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* LEFT COLUMN (~58–62%): Guided Form Steps */}
          <div className="lg:col-span-7 min-w-0">
            {/* Mobile expandable live preview (keeps inputs clear) */}
            <div className="lg:hidden">
              <LiveMentorPreview
                name={fullName}
                role={roleTitle}
                company={company}
                intro={intro}
                photoUrl={photoUrl}
                categories={categories}
                skills={skills}
                languages={languages}
                yearsExperience={yearsExp}
                services={services}
                availability={availability}
              />
            </div>

            {!user && (
              <div className="mb-6 rounded-2xl border border-ink/12 bg-lavender/45 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs sm:text-sm text-ink">
                  Your progress saves automatically in this browser.{' '}
                  <span className="text-secondary">Sign in anytime to publish to your account.</span>
                </p>
                <Link
                  to="/login?next=/become-a-mentor"
                  className="text-xs font-bold text-ink underline shrink-0"
                >
                  Sign in →
                </Link>
              </div>
            )}

            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={step}
                custom={direction}
                initial={reduceMotion ? false : { opacity: 0, x: direction * 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, x: direction * -14 }}
                transition={{ duration: 0.34, ease: MOTION_EASE }}
              >
                {/* STEP 1: BASIC INFORMATION */}
                {step === 0 && (
                  <div className="space-y-6">
                    <StepHeading
                      refProp={stepHeadingRef}
                      stepNumber="01"
                      title="Let's introduce you."
                      subtitle="Help people discover the person behind the experience."
                    />

                    <div className="bm-field-card p-6 sm:p-8 space-y-6">
                      <div>
                        <p className="field-label">Profile photograph</p>
                        <PhotoCropUpload
                          currentPhotoUrl={photoUrl}
                          photoInitials={fullName?.[0]?.toUpperCase() || '?'}
                          allowLocalPreviewFallback={!user}
                          onPhotoUploadSuccess={url => setPhotoUrl(url)}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div>
                          <label htmlFor="mentor-fullname" className="field-label">
                            Full name <span aria-hidden="true">*</span>
                          </label>
                          <input
                            id="mentor-fullname"
                            type="text"
                            required
                            autoComplete="name"
                            value={fullName}
                            onChange={e => {
                              setFullName(e.target.value)
                              clearError('fullName')
                            }}
                            aria-invalid={Boolean(fieldErrors.fullName)}
                            aria-describedby={fieldErrors.fullName ? 'err-fullname' : undefined}
                            placeholder="Your full name"
                            className="field-input"
                          />
                          {fieldErrors.fullName && (
                            <FieldError id="err-fullname" message={fieldErrors.fullName} />
                          )}
                        </div>

                        <div>
                          <label htmlFor="mentor-email" className="field-label">
                            Email address <span aria-hidden="true">*</span>
                          </label>
                          <input
                            id="mentor-email"
                            readOnly={!!user?.email}
                            type="email"
                            required
                            autoComplete="email"
                            value={email}
                            onChange={e => {
                              setEmail(e.target.value)
                              clearError('email')
                            }}
                            aria-invalid={Boolean(fieldErrors.email)}
                            aria-describedby={fieldErrors.email ? 'err-email' : 'hint-email'}
                            placeholder="you@example.com"
                            className="field-input"
                          />
                          <p id="hint-email" className="mt-1 text-[11px] text-secondary inline-flex items-center gap-1">
                            <Lock className="h-3 w-3" aria-hidden="true" /> Kept private — never shown on your public card.
                          </p>
                          {fieldErrors.email && (
                            <FieldError id="err-email" message={fieldErrors.email} />
                          )}
                        </div>
                      </div>

                      <div>
                        <label htmlFor="mentor-headline" className="field-label">
                          Professional headline <span aria-hidden="true">*</span>
                        </label>
                        <input
                          id="mentor-headline"
                          type="text"
                          required
                          value={roleTitle}
                          onChange={e => {
                            setRoleTitle(e.target.value)
                            clearError('roleTitle')
                          }}
                          aria-invalid={Boolean(fieldErrors.roleTitle)}
                          aria-describedby={fieldErrors.roleTitle ? 'err-role' : 'hint-role'}
                          placeholder="e.g. Product Designer · Independent Educator · Software Architect"
                          className="field-input"
                        />
                        <p id="hint-role" className="mt-1.5 text-xs text-secondary">
                          Describe what you do in a clear, approachable line.
                        </p>
                        {fieldErrors.roleTitle && (
                          <FieldError id="err-role" message={fieldErrors.roleTitle} />
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div>
                          <label htmlFor="mentor-company" className="field-label">
                            Organization / Practice <span className="font-normal text-secondary">(optional)</span>
                          </label>
                          <input
                            id="mentor-company"
                            type="text"
                            value={company}
                            onChange={e => setCompany(e.target.value)}
                            placeholder="e.g. Studio, University, or Independent"
                            className="field-input"
                          />
                        </div>

                        <div>
                          <label htmlFor="mentor-location" className="field-label">
                            City / Location <span className="font-normal text-secondary">(optional)</span>
                          </label>
                          <input
                            id="mentor-location"
                            type="text"
                            value={location}
                            onChange={e => setLocation(e.target.value)}
                            placeholder="e.g. Bengaluru, India"
                            className="field-input"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 2: YOUR EXPERTISE */}
                {step === 1 && (
                  <StepExpertise
                    refProp={stepHeadingRef}
                    categories={categories}
                    setCategories={val => {
                      setCategories(val)
                      clearError('categories')
                    }}
                    skills={skills}
                    setSkills={setSkills}
                    yearsExp={yearsExp}
                    setYearsExp={setYearsExp}
                    education={education}
                    setEducation={setEducation}
                    companies={companies}
                    setCompanies={setCompanies}
                    languageEntries={languageEntries}
                    onChangeLanguageEntries={entries => {
                      setLanguageEntries(entries)
                      setLanguages(mentorLangEntriesToStringArray(entries))
                      clearError('languages')
                    }}
                    intro={intro}
                    setIntro={val => {
                      setIntro(val)
                      clearError('intro')
                    }}
                    about={about}
                    setAbout={setAbout}
                    fieldErrors={fieldErrors}
                  />
                )}

                {step === 1 && (
                  <div className="bm-field-card mt-6 p-6 sm:p-8 space-y-4">
                    <p className="field-label mb-0">Professional links <span className="font-normal text-secondary">(optional)</span></p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <label className="field-label">LinkedIn profile<input type="url" placeholder="https://linkedin.com/in/..." className="field-input mt-1.5" value={linkedinUrl} onChange={e=>setLinkedinUrl(e.target.value.trim())}/></label>
                      <label className="field-label">Professional website<input type="url" placeholder="https://..." className="field-input mt-1.5" value={websiteUrl} onChange={e=>setWebsiteUrl(e.target.value.trim())}/></label>
                    </div>
                    {fieldErrors.links && <FieldError id="err-links" message={fieldErrors.links} />}
                  </div>
                )}

                {/* STEP 3: YOUR MENTORSHIP SERVICES & AVAILABILITY */}
                {step === 2 && (
                  <StepServicesAndAvailability
                    refProp={stepHeadingRef}
                    services={services}
                    setServices={val => {
                      setServices(val)
                      clearError('services')
                    }}
                    timezone={timezone}
                    setTimezone={setTimezone}
                    availability={availability}
                    setAvailability={val => {
                      setAvailability(val)
                      clearError('availability')
                    }}
                    fieldErrors={fieldErrors}
                  />
                )}

                {/* STEP 4: PROFILE REVIEW */}
                {step === 3 && (
                  <StepProfileReview
                    refProp={stepHeadingRef}
                    fullName={fullName}
                    email={email}
                    photoUrl={photoUrl}
                    roleTitle={roleTitle}
                    company={company}
                    location={location}
                    intro={intro}
                    about={about}
                    categories={categories}
                    skills={skills}
                    yearsExp={yearsExp}
                    education={education}
                    companies={companies}
                    languages={languages}
                    languageEntries={languageEntries}
                    linkedinUrl={linkedinUrl}
                    websiteUrl={websiteUrl}
                    services={services}
                    availability={availability}
                    timezone={timezone}
                    onJumpToStep={target => goToStep(target)}
                  />
                )}

                {step === 4 && user && mentor && mentor.status === 'draft' && (
                  <div className="mb-6">
                    <CredentialUpload key={user.id} owner={user.id} onBusy={setUploading}/>
                  </div>
                )}

                {/* STEP 5: SUBMIT */}
                {step === 4 && (
                  <StepSubmit
                    refProp={stepHeadingRef}
                    fullName={fullName}
                    roleTitle={roleTitle}
                    photoUrl={photoUrl}
                    categories={categories}
                    services={services}
                    availability={availability}
                    isSignedIn={Boolean(user)}
                    publishing={publishing || uploading}
                    onSubmitLive={() => handleSubmitProfile(false)}
                    onSubmitPrototype={() => handleSubmitProfile(true)}
                    onBack={() => goToStep(3)}
                  />
                )}
              </motion.div>
            </AnimatePresence>

            {/* Step Navigation Controls (Steps 1–4) */}
            {step < STEPS.length - 1 && (
              <div className="mt-10 pt-6 border-t border-warm-grey flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => goToStep(Math.max(0, step - 1))}
                  disabled={step === 0 || saving}
                  enterKeyHint="previous"
                  className="btn-outline disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Back
                </button>

                <button
                  type="button"
                  onClick={saveAndContinue}
                  disabled={saving}
                  enterKeyHint="next"
                  className="btn-ink active:scale-[0.98]"
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Saving…
                    </>
                  ) : (
                    <>
                      {step === 3 ? 'Review complete · Continue' : 'Save & Continue'}
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN (~38–42%): Sticky Live Mentor Profile Preview */}
          <aside
            className="hidden lg:block lg:col-span-5 lg:self-start lg:sticky lg:top-[104px]"
            aria-label="Live mentor profile preview"
          >
            <LiveMentorPreview
              name={fullName}
              role={roleTitle}
              company={company}
              intro={intro}
              photoUrl={photoUrl}
              categories={categories}
              skills={skills}
              languages={languages}
              yearsExperience={yearsExp}
              services={services}
              availability={availability}
            />
          </aside>
        </div>
      </section>
    </main>
  )
}

function StepHeading({
  refProp,
  stepNumber,
  title,
  subtitle,
}: {
  refProp: React.RefObject<HTMLHeadingElement | null>
  stepNumber: string
  title: string
  subtitle: string
}) {
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary mb-2">
        Step {stepNumber}
      </p>
      <h2
        ref={refProp}
        tabIndex={-1}
        className="text-editorial-lg font-display text-ink outline-none"
      >
        {title}
      </h2>
      <p className="mt-2 text-sm sm:text-base text-secondary">{subtitle}</p>
    </div>
  )
}

function FieldError({ id, message }: { id: string; message: string }) {
  return (
    <p id={id} role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-coral-deep">
      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </p>
  )
}

function StepExpertise({
  refProp,
  categories,
  setCategories,
  skills,
  setSkills,
  yearsExp,
  setYearsExp,
  education,
  setEducation,
  companies,
  setCompanies,
  languageEntries,
  onChangeLanguageEntries,
  intro,
  setIntro,
  about,
  setAbout,
  fieldErrors,
}: {
  refProp: React.RefObject<HTMLHeadingElement | null>
  categories: string[]
  setCategories: (v: string[]) => void
  skills: string[]
  setSkills: (v: string[]) => void
  yearsExp: number
  setYearsExp: (v: number) => void
  education: string[]
  setEducation: (v: string[]) => void
  companies: string[]
  setCompanies: (v: string[]) => void
  languageEntries: MentorLanguageEntry[]
  onChangeLanguageEntries: (v: MentorLanguageEntry[]) => void
  intro: string
  setIntro: (v: string) => void
  about: string
  setAbout: (v: string) => void
  fieldErrors: Record<string, string>
}) {
  const [customTopic, setCustomTopic] = useState('')
  const [customSkill, setCustomSkill] = useState('')

  const toggleItem = (list: string[], setList: (v: string[]) => void, item: string) => {
    setList(list.includes(item) ? list.filter(i => i !== item) : [...list, item])
  }

  return (
    <div className="space-y-6">
      <StepHeading
        refProp={refProp}
        stepNumber="02"
        title="What can you help someone with?"
        subtitle="Help learners understand where your experience fits and how you introduce your perspective."
      />

      {/* Areas of expertise */}
      <div className="rounded-3xl border border-warm-grey bg-white p-6 sm:p-8 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <p className="field-label mb-0">
            Areas of expertise <span aria-hidden="true">*</span>
          </p>
          <span className="text-xs font-semibold text-secondary">{categories.length} selected</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {EXPERTISE_AREAS.map(cat => (
            <button
              key={cat}
              type="button"
              onClick={() => toggleItem(categories, setCategories, cat)}
              aria-pressed={categories.includes(cat)}
              className={`pill text-xs ${categories.includes(cat) ? 'pill-active' : ''}`}
            >
              {categories.includes(cat) ? '✓ ' : ''}
              {cat}
            </button>
          ))}
          {categories
            .filter(c => !EXPERTISE_AREAS.includes(c))
            .map(c => (
              <button
                key={c}
                type="button"
                onClick={() => toggleItem(categories, setCategories, c)}
                aria-pressed={true}
                className="pill pill-active text-xs"
              >
                ✓ {c}
              </button>
            ))}
        </div>

        <div className="flex gap-2 pt-2">
          <label htmlFor="custom-expertise-input" className="visually-hidden">
            Add another area of expertise
          </label>
          <input
            id="custom-expertise-input"
            type="text"
            value={customTopic}
            onChange={e => setCustomTopic(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && customTopic.trim()) {
                e.preventDefault()
                if (!categories.includes(customTopic.trim())) {
                  setCategories([...categories, customTopic.trim()])
                }
                setCustomTopic('')
              }
            }}
            placeholder="Add another topic (e.g. Sustainability, Healthcare)"
            className="field-input flex-1 text-sm"
          />
          <button
            type="button"
            onClick={() => {
              if (!customTopic.trim()) return
              if (!categories.includes(customTopic.trim())) {
                setCategories([...categories, customTopic.trim()])
              }
              setCustomTopic('')
            }}
            className="btn-outline !min-h-[48px] shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> Add
          </button>
        </div>

        {fieldErrors.categories && (
          <FieldError id="err-categories" message={fieldErrors.categories} />
        )}
      </div>

      {/* Skills */}
      <div className="rounded-3xl border border-warm-grey bg-white p-6 sm:p-8 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <p className="field-label mb-0">Specific skills</p>
          <span className="text-xs font-semibold text-secondary">{skills.length} selected</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {BASE_SKILLS.map(skill => (
            <button
              key={skill}
              type="button"
              onClick={() => toggleItem(skills, setSkills, skill)}
              aria-pressed={skills.includes(skill)}
              className={`pill text-xs ${skills.includes(skill) ? 'pill-active' : ''}`}
            >
              {skills.includes(skill) ? '✓ ' : ''}
              {skill}
            </button>
          ))}
          {skills
            .filter(s => !BASE_SKILLS.includes(s))
            .map(s => (
              <button
                key={s}
                type="button"
                onClick={() => toggleItem(skills, setSkills, s)}
                aria-pressed={true}
                className="pill pill-active text-xs"
              >
                ✓ {s}
              </button>
            ))}
        </div>

        <div className="flex gap-2 pt-2">
          <label htmlFor="custom-skill-input" className="visually-hidden">
            Add specific skill
          </label>
          <input
            id="custom-skill-input"
            type="text"
            value={customSkill}
            onChange={e => setCustomSkill(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && customSkill.trim()) {
                e.preventDefault()
                if (!skills.includes(customSkill.trim())) {
                  setSkills([...skills, customSkill.trim()])
                }
                setCustomSkill('')
              }
            }}
            placeholder="Add a specific skill (e.g. UX Research, Financial Modeling)"
            className="field-input flex-1 text-sm"
          />
          <button
            type="button"
            onClick={() => {
              if (!customSkill.trim()) return
              if (!skills.includes(customSkill.trim())) {
                setSkills([...skills, customSkill.trim()])
              }
              setCustomSkill('')
            }}
            className="btn-outline !min-h-[48px] shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> Add
          </button>
        </div>
      </div>

      {/* Professional experience & Qualifications */}
      <div className="rounded-3xl border border-warm-grey bg-white p-6 sm:p-8 space-y-6">
        <div>
          <label htmlFor="years-exp-input" className="field-label">
            Years of relevant experience
          </label>
          <div className="flex items-center gap-3">
            <input
              id="years-exp-input"
              type="number"
              min={0}
              max={60}
              value={yearsExp}
              onChange={e => setYearsExp(Math.max(0, Number(e.target.value)))}
              className="field-input w-28"
            />
            <span className="text-sm text-secondary">years</span>
          </div>
        </div>

        <ListField
          label="Companies, teams, or milestones (optional)"
          values={companies}
          setValues={setCompanies}
          placeholder="e.g. Product Lead at Acme, Built independent studio"
        />

        <ListField
          label="Education or qualifications, where relevant (optional)"
          values={education}
          setValues={setEducation}
          placeholder="e.g. B.Tech Computer Science, M.Des Visual Design"
        />
      </div>

      {/* Languages */}
      <div className="rounded-3xl border border-warm-grey bg-white p-6 sm:p-8">
        <MentorshipLanguageSelector
          value={languageEntries}
          onChange={onChangeLanguageEntries}
          label="Languages you mentor in *"
          description="Choose the languages you feel comfortable holding conversations in."
        />
        {fieldErrors.languages && (
          <FieldError id="err-languages" message={fieldErrors.languages} />
        )}
      </div>

      {/* Short introduction & About */}
      <div className="rounded-3xl border border-warm-grey bg-white p-6 sm:p-8 space-y-5">
        <div>
          <label htmlFor="mentor-intro" className="field-label">
            Short introduction <span aria-hidden="true">*</span>{' '}
            <span className="font-normal text-secondary">(shown on discovery cards)</span>
          </label>
          <textarea
            id="mentor-intro"
            value={intro}
            onChange={e => setIntro(e.target.value)}
            maxLength={200}
            rows={3}
            aria-invalid={Boolean(fieldErrors.intro)}
            aria-describedby={fieldErrors.intro ? 'err-intro' : 'intro-count'}
            placeholder="One clear sentence describing who you guide and what kind of questions you love helping with."
            className="field-input field-textarea"
          />
          <div className="mt-1.5 flex items-center justify-between text-xs text-secondary">
            <span>Keep it concise and welcoming.</span>
            <span id="intro-count">{intro.length}/200</span>
          </div>
          {fieldErrors.intro && <FieldError id="err-intro" message={fieldErrors.intro} />}
        </div>

        <div>
          <label htmlFor="mentor-about" className="field-label">
            Longer background <span className="font-normal text-secondary">(optional)</span>
          </label>
          <textarea
            id="mentor-about"
            value={about}
            onChange={e => setAbout(e.target.value)}
            rows={4}
            placeholder="Share transitions you navigated, hard-won lessons, and what mentees can expect in a session."
            className="field-input field-textarea"
          />
        </div>
      </div>
    </div>
  )
}

function StepServicesAndAvailability({
  refProp,
  services,
  setServices,
  timezone,
  setTimezone,
  availability,
  setAvailability,
  fieldErrors,
}: {
  refProp: React.RefObject<HTMLHeadingElement | null>
  services: Service[]
  setServices: (v: Service[]) => void
  timezone: string
  setTimezone: (v: string) => void
  availability: AvailRule[]
  setAvailability: (v: AvailRule[]) => void
  fieldErrors: Record<string, string>
}) {
  function updateService(index: number, key: keyof Service, value: unknown) {
    setServices(services.map((s, j) => (j === index ? { ...s, [key]: value } : s)))
  }

  function addService() {
    setServices([
      ...services,
      {
        title: '',
        description: '',
        durationMinutes: 45,
        priceCents: 0,
        currency: 'INR',
        format: 'online',
      },
    ])
  }

  function addFromTemplate(tpl: (typeof SERVICE_TEMPLATES)[0]) {
    setServices([
      ...services,
      {
        title: tpl.title,
        description: tpl.description,
        durationMinutes: tpl.durationMinutes,
        priceCents: 0,
        currency: 'INR',
        format: 'online',
      },
    ])
  }

  function updateDay(weekday: number, key: keyof AvailRule, value: unknown) {
    setAvailability(
      availability.map(r => (r.weekday === weekday ? { ...r, [key]: value } : r)),
    )
  }

  function copyToAll(weekday: number) {
    const src = availability.find(r => r.weekday === weekday)
    if (!src) return
    setAvailability(
      availability.map(r =>
        r.enabled ? { ...r, startTime: src.startTime, endTime: src.endTime } : r,
      ),
    )
  }

  return (
    <div className="space-y-6">
      <StepHeading
        refProp={refProp}
        stepNumber="03"
        title="Mentor on your terms."
        subtitle="Define what sessions you offer, set your format, duration, pricing, and weekly availability."
      />

      {/* Quick Session Templates */}
      <div className="rounded-3xl border border-warm-grey bg-white p-6 space-y-3">
        <p className="field-label mb-0">Add from a template</p>
        <div className="flex flex-wrap gap-2">
          {SERVICE_TEMPLATES.map(tpl => (
            <button
              key={tpl.title}
              type="button"
              onClick={() => addFromTemplate(tpl)}
              className="pill text-xs"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tpl.title}</span>
              <span className="text-secondary">
                ({tpl.durationMinutes}m · set your price)
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Services Editor */}
      <div className="space-y-4">
        {services.map((s, i) => {
          const priceAmount = s.priceCents > 0 ? String(Math.round(s.priceCents / 100)) : '0'
          return (
            <div key={i} className="rounded-3xl border border-warm-grey bg-white p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-warm-grey pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-ink text-white text-xs font-bold">
                    0{i + 1}
                  </span>
                  <span className="font-display font-bold text-ink">
                    {s.title.trim() || 'New mentorship session'}
                  </span>
                </div>
                {services.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setServices(services.filter((_, j) => j !== i))}
                    aria-label="Remove service"
                    className="p-2 text-secondary hover:text-coral-deep rounded-full hover:bg-ivory transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div>
                <label htmlFor={`srv-title-${i}`} className="field-label">
                  Service title <span aria-hidden="true">*</span>
                </label>
                <input
                  id={`srv-title-${i}`}
                  type="text"
                  value={s.title}
                  onChange={e => updateService(i, 'title', e.target.value)}
                  placeholder="e.g. 1:1 Mentorship Conversation"
                  className="field-input"
                />
              </div>

              <div>
                <label htmlFor={`srv-desc-${i}`} className="field-label">
                  Description
                </label>
                <textarea
                  id={`srv-desc-${i}`}
                  rows={2}
                  value={s.description}
                  onChange={e => updateService(i, 'description', e.target.value)}
                  placeholder="What will you cover in this session?"
                  className="field-input field-textarea"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label htmlFor={`srv-format-${i}`} className="field-label">
                    Session format
                  </label>
                  <select
                    id={`srv-format-${i}`}
                    value={s.format}
                    onChange={e => updateService(i, 'format', e.target.value)}
                    className="field-input"
                  >
                    {FORMATS.map(f => (
                      <option key={f.value} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor={`srv-duration-${i}`} className="field-label">
                    Duration
                  </label>
                  <select
                    id={`srv-duration-${i}`}
                    value={s.durationMinutes}
                    onChange={e => updateService(i, 'durationMinutes', Number(e.target.value))}
                    className="field-input"
                  >
                    {[15, 30, 45, 60, 90].map(m => (
                      <option key={m} value={m}>
                        {m} minutes
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor={`srv-price-${i}`} className="field-label">
                    Price ({s.currency})
                  </label>
                  <input
                    id={`srv-price-${i}`}
                    type="text"
                    inputMode="numeric"
                    value={priceAmount}
                    onChange={e => {
                      const clean = e.target.value.replace(/\D/g, '')
                      const val = clean === '' ? 0 : Math.max(0, parseInt(clean, 10))
                      updateService(i, 'priceCents', val * 100)
                    }}
                    className="field-input"
                  />
                </div>

                <div>
                  <label htmlFor={`srv-curr-${i}`} className="field-label">
                    Currency
                  </label>
                  <select
                    id={`srv-curr-${i}`}
                    value={s.currency}
                    onChange={e => updateService(i, 'currency', e.target.value)}
                    className="field-input"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                  </select>
                </div>
              </div>
            </div>
          )
        })}

        <button
          type="button"
          onClick={addService}
          className="w-full rounded-2xl border-2 border-dashed border-warm-grey bg-white py-4 text-sm font-semibold text-secondary hover:border-ink hover:text-ink transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" /> Add another service
        </button>

        {fieldErrors.services && <FieldError id="err-services" message={fieldErrors.services} />}
      </div>

      {/* Availability */}
      <div className="rounded-3xl border border-warm-grey bg-white p-6 sm:p-8 space-y-5">
        <div>
          <label htmlFor="mentor-timezone" className="field-label flex items-center gap-2">
            <Globe className="h-4 w-4" aria-hidden="true" /> Your timezone
          </label>
          <select
            id="mentor-timezone"
            value={timezone}
            onChange={e => setTimezone(e.target.value)}
            className="field-input"
          >
            {Intl.supportedValuesOf('timeZone').map(tz => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2.5">
          <p className="field-label">Weekly availability windows *</p>
          {availability.map(rule => (
            <div
              key={rule.weekday}
              className={`rounded-2xl border p-4 transition-all ${
                rule.enabled
                  ? 'border-ink/20 bg-ivory shadow-[0_2px_10px_rgba(21,21,21,0.03)]'
                  : 'border-warm-grey bg-white opacity-70'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-3 cursor-pointer min-h-[40px]">
                  <input
                    type="checkbox"
                    checked={rule.enabled}
                    onChange={e => updateDay(rule.weekday, 'enabled', e.target.checked)}
                    className="h-5 w-5 accent-ink rounded cursor-pointer"
                  />
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink w-28">
                    <span
                      className={`h-2 w-2 rounded-full ${rule.enabled ? 'bg-lime border border-ink/25' : 'bg-warm-grey'}`}
                      aria-hidden="true"
                    />
                    {DAYS[rule.weekday]}
                  </span>
                </label>

                {rule.enabled ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="time"
                      aria-label={`${DAYS[rule.weekday]} start time`}
                      value={rule.startTime}
                      onChange={e => updateDay(rule.weekday, 'startTime', e.target.value)}
                      className="field-input !min-h-[40px] !w-auto !py-1.5 text-sm"
                    />
                    <span className="text-xs text-secondary">to</span>
                    <input
                      type="time"
                      aria-label={`${DAYS[rule.weekday]} end time`}
                      value={rule.endTime}
                      onChange={e => updateDay(rule.weekday, 'endTime', e.target.value)}
                      className="field-input !min-h-[40px] !w-auto !py-1.5 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => copyToAll(rule.weekday)}
                      className="inline-flex items-center gap-1 rounded-full border border-warm-grey bg-white px-3 py-1.5 text-xs font-medium text-ink hover:border-ink cursor-pointer"
                    >
                      <Copy className="h-3 w-3" aria-hidden="true" /> Copy to active days
                    </button>
                  </div>
                ) : (
                  <span className="text-xs text-secondary">Unavailable</span>
                )}
              </div>
            </div>
          ))}
        </div>

        {fieldErrors.availability && (
          <FieldError id="err-availability" message={fieldErrors.availability} />
        )}
      </div>
    </div>
  )
}

function StepProfileReview({
  refProp,
  fullName,
  email,
  photoUrl,
  roleTitle,
  company,
  location,
  intro,
  about,
  categories,
  skills,
  yearsExp,
  education,
  companies,
  languages,
  languageEntries,
  linkedinUrl,
  websiteUrl,
  services,
  availability,
  timezone,
  onJumpToStep,
}: {
  refProp: React.RefObject<HTMLHeadingElement | null>
  fullName: string
  email: string
  photoUrl: string
  roleTitle: string
  company: string
  location: string
  intro: string
  about: string
  categories: string[]
  skills: string[]
  yearsExp: number
  education: string[]
  companies: string[]
  languages: string[]
  languageEntries: MentorLanguageEntry[]
  linkedinUrl: string
  websiteUrl: string
  services: Service[]
  availability: AvailRule[]
  timezone: string
  onJumpToStep: (idx: number) => void
}) {
  const activeDays = availability.filter(r => r.enabled)

  return (
    <div className="space-y-6">
      <StepHeading
        refProp={refProp}
        stepNumber="04"
        title="Meet your mentor profile."
        subtitle="Preview how learners will discover you, and clearly verify what stays private."
      />

      <div className="rounded-[2rem] border border-warm-grey bg-white overflow-hidden shadow-[0_16px_48px_rgba(21,21,21,0.06)]">
        <div className="bg-ink text-white px-6 sm:px-8 py-4 flex items-center justify-between text-xs">
          <span className="font-semibold uppercase tracking-widest text-lime">
            Public Profile Preview
          </span>
          <span className="text-white/70">Visible after approval</span>
        </div>

        {/* Basic Info Block */}
        <div className="p-6 sm:p-8 border-b border-warm-grey bg-ivory/60">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-5">
              <div className="w-20 h-20 rounded-2xl bg-ink text-white overflow-hidden shrink-0 flex items-center justify-center font-display text-2xl font-bold">
                {photoUrl ? (
                  <img src={photoUrl} alt={fullName} className="w-full h-full object-cover" />
                ) : (
                  fullName?.[0] || '?'
                )}
              </div>
              <div>
                <h3 className="text-2xl font-display font-bold text-ink">
                  {fullName || 'Your Name'}
                </h3>
                <p className="text-sm text-secondary mt-0.5">
                  {roleTitle || 'Your Headline'}
                  {company ? ` · ${company}` : ''}
                </p>
                {location && (
                  <p className="text-xs text-secondary mt-1 inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> {location}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onJumpToStep(0)}
              className="btn-outline !min-h-[38px] !py-1.5 !px-4 text-xs self-start"
            >
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" /> Edit Basic Info
            </button>
          </div>
        </div>

        {/* Expertise & Background Block */}
        <div className="p-6 sm:p-8 border-b border-warm-grey space-y-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-secondary">
              Expertise, Experience &amp; Languages
            </p>
            <button
              type="button"
              onClick={() => onJumpToStep(1)}
              className="text-xs font-semibold text-ink underline cursor-pointer"
            >
              Edit Expertise
            </button>
          </div>

          {intro && (
            <p className="text-base text-ink leading-relaxed bg-ivory rounded-2xl p-4 border border-warm-grey">
              {intro}
            </p>
          )}

          {about && <p className="text-sm text-secondary leading-relaxed whitespace-pre-line">{about}</p>}

          <div className="flex flex-wrap gap-2">
            {categories.map(c => (
              <span key={c} className="rounded-full bg-ink text-white px-3 py-1 text-xs font-medium">
                {c}
              </span>
            ))}
            {skills.map(s => (
              <span
                key={s}
                className="rounded-full bg-ivory border border-warm-grey text-ink px-3 py-1 text-xs font-medium"
              >
                {s}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-secondary pt-2">
            <div>
              <span className="font-semibold text-ink block mb-1">Languages</span>
              {languages.join(', ')}
            </div>
            <div>
              <span className="font-semibold text-ink block mb-1">Experience</span>
              {yearsExp} years{companies.length > 0 ? ` · ${companies.join(', ')}` : ''}
            </div>
            {education.length > 0 && (
              <div>
                <span className="font-semibold text-ink block mb-1">Education</span>
                {education.join(', ')}
              </div>
            )}
          </div>
        </div>

        {/* Services & Availability Block */}
        <div className="p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-secondary">
              Services &amp; Availability ({timezone})
            </p>
            <button
              type="button"
              onClick={() => onJumpToStep(2)}
              className="text-xs font-semibold text-ink underline cursor-pointer"
            >
              Edit Services
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {services.map((srv, idx) => (
              <div key={idx} className="rounded-2xl border border-warm-grey bg-ivory p-4">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-display font-bold text-sm text-ink">{srv.title}</h4>
                  <span className="rounded-full bg-lime px-2.5 py-0.5 text-xs font-bold text-ink">
                    {formatPrice(srv.priceCents, srv.currency)}
                  </span>
                </div>
                {srv.description && (
                  <p className="mt-1.5 text-xs text-secondary line-clamp-2">{srv.description}</p>
                )}
                <p className="mt-2.5 text-[11px] font-medium text-secondary">
                  {srv.durationMinutes} min · {srv.format}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {activeDays.map(r => (
              <span
                key={r.weekday}
                className="inline-flex items-center gap-1.5 rounded-full bg-white border border-warm-grey px-3 py-1 text-xs font-medium text-ink"
              >
                <Clock className="h-3 w-3" aria-hidden="true" />
                {DAYS[r.weekday]}: {r.startTime}–{r.endTime}
              </span>
            ))}
          </div>

          {(linkedinUrl || websiteUrl || languageEntries.length > 0) && (
            <div className="pt-3 border-t border-warm-grey text-xs text-secondary space-y-1 break-words">
              {(linkedinUrl || websiteUrl) && (
                <p>
                  <strong className="text-ink">Links:</strong>{' '}
                  {[linkedinUrl, websiteUrl].filter(Boolean).join(' · ')}
                </p>
              )}
              {languageEntries.length > 0 && (
                <p>
                  <strong className="text-ink">Language details:</strong>{' '}
                  {languageEntries.map(l => `${l.code} (${l.proficiency}, ${l.mode})`).join(' · ')}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Private Information Separation Box */}
      <div className="rounded-2xl border border-ink/10 bg-lavender/35 p-5 flex items-start gap-3 text-xs text-ink">
        <Lock className="h-4 w-4 text-[#263D31] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-semibold">Kept strictly private (never shown to learners)</p>
          <p className="text-secondary leading-relaxed">
            Account email: <strong className="text-ink">{email || '—'}</strong> · Verification
            credentials · Internal review history · Revenue &amp; payout records.
          </p>
        </div>
      </div>
    </div>
  )
}

function StepSubmit({
  refProp,
  fullName,
  roleTitle,
  photoUrl,
  categories,
  services,
  availability,
  isSignedIn,
  publishing,
  onSubmitLive,
  onSubmitPrototype,
  onBack,
}: {
  refProp: React.RefObject<HTMLHeadingElement | null>
  fullName: string
  roleTitle: string
  photoUrl: string
  categories: string[]
  services: Service[]
  availability: AvailRule[]
  isSignedIn: boolean
  publishing: boolean
  onSubmitLive: () => void
  onSubmitPrototype: () => void
  onBack: () => void
}) {
  const [agreedRevenue, setAgreedRevenue] = useState(false)
  const firstPaidService = services.find(s => s.priceCents > 0)
  const activeDaysCount = availability.filter(r => r.enabled).length
  const checks = [
    { label: 'Basic information', detail: `${fullName} · ${roleTitle}`, done: Boolean(fullName && roleTitle) },
    { label: 'Expertise & languages', detail: `${categories.length} areas selected`, done: categories.length > 0 },
    { label: 'Services & availability', detail: `${services.length} services · ${activeDaysCount} active days`, done: services.length > 0 && activeDaysCount > 0 && services.some(s => validService({ title: s.title, durationMinutes: s.durationMinutes, priceCents: s.priceCents })) },
    { label: '70/30 revenue agreement', detail: agreedRevenue ? 'Accepted' : 'Confirmation required', done: agreedRevenue },
  ]
  const ready = checks.every(c => c.done)

  return (
    <div className="space-y-6">
      <StepHeading
        refProp={refProp}
        stepNumber="05"
        title="Ready to make a difference?"
        subtitle="Confirm your details to submit your mentor profile for Helpamart’s publishing review."
      />

      <div className="rounded-3xl border border-warm-grey bg-white p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between pb-5 border-b border-warm-grey">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-ink text-white overflow-hidden flex items-center justify-center font-display font-bold">
              {photoUrl ? <img src={photoUrl} alt="" className="w-full h-full object-cover" /> : fullName?.[0] || '?'}
            </div>
            <div>
              <p className="font-display font-bold text-ink">{fullName || 'Mentor Profile'}</p>
              <p className="text-xs text-secondary">{roleTitle}</p>
            </div>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${ready ? 'bg-lime text-ink' : 'bg-coral/25 text-ink'}`}>
            {ready ? 'Ready to submit' : 'Incomplete'}
          </span>
        </div>

        <div className="space-y-3">
          {checks.map(c => (
            <div
              key={c.label}
              className="flex items-center justify-between rounded-2xl border border-warm-grey bg-ivory px-4 py-3.5"
            >
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full ${
                    c.done ? 'bg-lime text-ink' : 'bg-warm-grey text-secondary'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink">{c.label}</p>
                  <p className="text-xs text-secondary">{c.detail}</p>
                </div>
              </div>
              <span className="text-xs font-semibold text-ink">
                {c.done ? 'Complete' : 'Required'}
              </span>
            </div>
          ))}
        </div>

        <RevenueAgreementCard
          priceCents={firstPaidService?.priceCents || 29900}
          agreed={agreedRevenue}
          onAgreeChange={setAgreedRevenue}
        />

        <div className="rounded-2xl bg-lavender/45 border border-ink/10 p-4 text-xs text-ink leading-relaxed">
          <strong>Publishing &amp; review note:</strong> Your mentor application will be carefully reviewed by our team before it goes live on Helpamart. Pending profiles remain private until approved, and we&apos;ll notify you when your status changes.
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-warm-grey">
          <button type="button" onClick={onBack} className="btn-outline w-full sm:w-auto">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to review
          </button>

          {isSignedIn ? (
            <button
              type="button"
              onClick={onSubmitLive}
              disabled={!ready || publishing}
              className="btn-ink w-full sm:w-auto disabled:opacity-50"
            >
              {publishing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Submitting…
                </>
              ) : (
                <>
                  Submit for review <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          ) : (
            <div className="flex flex-col sm:flex-row gap-2.5 w-full sm:w-auto">
              <button
                type="button"
                onClick={onSubmitPrototype}
                disabled={!ready}
                className="btn-outline w-full sm:w-auto"
              >
                Preview submission
              </button>
              <Link
                to="/login?next=/become-a-mentor"
                className="btn-ink w-full sm:w-auto"
              >
                Sign in to submit <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function ListField({
  label,
  values,
  setValues,
  placeholder,
}: {
  label: string
  values: string[]
  setValues: (v: string[]) => void
  placeholder?: string
}) {
  const [draft, setDraft] = useState('')
  function add() {
    if (!draft.trim()) return
    setValues([...values, draft.trim()])
    setDraft('')
  }
  return (
    <div>
      <label className="field-label">{label}</label>
      <div className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add()
            }
          }}
          placeholder={placeholder}
          className="field-input flex-1 text-sm"
        />
        <button type="button" onClick={add} className="btn-outline !min-h-[48px] shrink-0">
          Add
        </button>
      </div>
      {values.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {values.map((v, i) => (
            <span
              key={`${v}-${i}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-ivory border border-warm-grey px-3 py-1 text-xs font-medium text-ink"
            >
              {v}
              <button
                type="button"
                onClick={() => setValues(values.filter((_, j) => j !== i))}
                aria-label={`Remove ${v}`}
                className="text-secondary hover:text-coral-deep font-bold cursor-pointer"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
