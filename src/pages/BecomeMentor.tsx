import { validService } from '@/lib/mentorDraft'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Check,
  Clock,
  Copy,
  Edit3,
  Globe,
  HelpCircle,
  Loader2,
  Lock,
  Mail,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'
import { useToast } from '@/components/ui/Toast'
import { PhotoCropUpload } from '@/components/ui/PhotoCropUpload'
import {
  MentorshipLanguageSelector,
  mentorLangEntriesToStringArray,
  parseMentorLanguageEntries,
} from '@/components/ui/MentorshipLanguageSelector'
import type { MentorLanguageEntry } from '@/i18n/catalogue'
import {
  QUICK_PRICE_SUGGESTIONS_INR,
  REVENUE_AGREEMENT_TEXT,
  REVENUE_AGREEMENT_VERSION,
  calculateRevenueSplit,
  formatInr,
} from '@/lib/revenue'
import { BecomeMentorHeroEditorial } from '@/components/mentor-redesign/BecomeMentorHeroEditorial'
import { MentorshipBookStory } from '@/components/mentor-redesign/MentorshipBook'
import {
  ServiceFormatSelector,
  type ServiceFormatTemplate,
} from '@/components/mentor-redesign/ServiceFormatSelector'
import { MentorEarningsShowcase } from '@/components/mentor-redesign/MentorEarningsShowcase'
import { MentorSpotlightSection } from '@/components/mentor-redesign/MentorSpotlightSection'
import { ExpressOnboardingPreview } from '@/components/mentor-redesign/ExpressOnboardingPreview'
import { isSafeHttpsUrl } from '@/components/mentor-redesign/mentorPresentation'
import { DISCOVERY_AREAS, CATEGORIES } from '@/data/taxonomy'
import type { Mentor } from '@/types'
import '@/components/mentor-redesign/editorialMentor.css'

const MOTION_EASE = [0.22, 1, 0.36, 1] as const
const DRAFT_STORAGE_KEY = 'helpamart_mentor_onboarding_draft_v2'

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

const TIMEZONE_OPTIONS = (() => {
  const base = Intl.supportedValuesOf('timeZone').map(tz => (tz === 'Asia/Calcutta' ? 'Asia/Kolkata' : tz))
  return Array.from(new Set(['Asia/Kolkata', 'UTC', ...base]))
})()

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const FORMATS = [
  { value: 'online', label: 'Online (Video Call)' },
  { value: 'in-person', label: 'In-person' },
  { value: 'both', label: 'Online & In-person' },
]

const EXPRESS_STEPS = [
  { n: 1, title: 'About you', subtitle: 'Name, headline & primary expertise' },
  { n: 2, title: 'Your first session', subtitle: 'Offering, fee, languages & hours' },
  { n: 3, title: 'Review & submit', subtitle: 'Verify details & revenue agreement' },
] as const

const WEEKDAY_EVENINGS_PRESET: AvailRule[] = [
  { weekday: 1, startTime: '18:00', endTime: '21:00', enabled: true },
  { weekday: 2, startTime: '18:00', endTime: '21:00', enabled: true },
  { weekday: 3, startTime: '18:00', endTime: '21:00', enabled: true },
  { weekday: 4, startTime: '18:00', endTime: '21:00', enabled: true },
  { weekday: 5, startTime: '18:00', endTime: '21:00', enabled: true },
  { weekday: 6, startTime: '10:00', endTime: '14:00', enabled: false },
  { weekday: 0, startTime: '10:00', endTime: '14:00', enabled: false },
]

const WEEKENDS_PRESET: AvailRule[] = [
  { weekday: 1, startTime: '18:00', endTime: '21:00', enabled: false },
  { weekday: 2, startTime: '18:00', endTime: '21:00', enabled: false },
  { weekday: 3, startTime: '18:00', endTime: '21:00', enabled: false },
  { weekday: 4, startTime: '18:00', endTime: '21:00', enabled: false },
  { weekday: 5, startTime: '18:00', endTime: '21:00', enabled: false },
  { weekday: 6, startTime: '10:00', endTime: '14:00', enabled: true },
  { weekday: 0, startTime: '10:00', endTime: '14:00', enabled: true },
]

const CUSTOM_EMPTY_SCHEDULE: AvailRule[] = [
  { weekday: 1, startTime: '09:00', endTime: '17:00', enabled: false },
  { weekday: 2, startTime: '09:00', endTime: '17:00', enabled: false },
  { weekday: 3, startTime: '09:00', endTime: '17:00', enabled: false },
  { weekday: 4, startTime: '09:00', endTime: '17:00', enabled: false },
  { weekday: 5, startTime: '09:00', endTime: '17:00', enabled: false },
  { weekday: 6, startTime: '10:00', endTime: '14:00', enabled: false },
  { weekday: 0, startTime: '10:00', endTime: '14:00', enabled: false },
]

const SESSION_TEMPLATES = [
  {
    id: 'guidance',
    title: '1:1 Mentorship Conversation',
    durationMinutes: 45,
    priceCents: 29900,
    description: 'Focused 1:1 guidance on your challenges, direction, and practical next steps.',
  },
  {
    id: 'resume',
    title: 'Portfolio or Resume Review',
    durationMinutes: 30,
    priceCents: 19900,
    description: 'Actionable critique to make your work and narrative clear and compelling.',
  },
  {
    id: 'interview',
    title: 'Mock Interview & Feedback',
    durationMinutes: 60,
    priceCents: 49900,
    description: 'Realistic interview simulation with structured, candid feedback.',
  },
  {
    id: 'strategy',
    title: 'Career & Strategy Session',
    durationMinutes: 45,
    priceCents: 39900,
    description: 'Pressure-test career pivots, study choices, or early startup hypotheses.',
  },
] as const

const SEARCHABLE_TOPICS = Array.from(
  new Set([...DISCOVERY_AREAS.map(a => a.title), ...CATEGORIES]),
)

function parseArr(val: unknown): any[] {
  if (Array.isArray(val)) return val
  if (typeof val === 'string') {
    try {
      const p = JSON.parse(val)
      return Array.isArray(p) ? p : []
    } catch {
      return []
    }
  }
  return []
}

function scheduleEqual(a: AvailRule[], b: AvailRule[]): boolean {
  if (a.length !== b.length) return false
  return a.every((item, i) => item.enabled === b[i].enabled && item.startTime === b[i].startTime && item.endTime === b[i].endTime)
}

export function formatPrice(priceCents: number, currency: string = 'INR') {
  if (priceCents === 0) return 'Free'
  const amount = Math.round(priceCents / 100)
  if (currency === 'INR') return `₹${amount}`
  return `${currency} ${amount}`
}

export default function BecomeMentor() {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <main className="min-h-screen bg-[#FAF7F2] flex items-center justify-center py-32">
        <Loader2 className="h-6 w-6 animate-spin text-[#501C2B]" />
      </main>
    )
  }
  return <BecomeMentorExperience key={user?.id ?? 'guest'} />
}

function BecomeMentorExperience() {
  const { user, mentor, loading: authLoading, refresh, saveMentorProfile } = useAuth()
  const draftKey = `${DRAFT_STORAGE_KEY}:${user?.id ?? 'guest'}`
  const navigate = useNavigate()
  const { toast } = useToast()
  const reduceMotion = useReducedMotion()

  const [ready, setReady] = useState(false)
  const [step, setStep] = useState(0)
  const [hasDraft, setHasDraft] = useState(false)
  const [draftSavedLabel, setDraftSavedLabel] = useState('')
  const [saving, setSaving] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitMode, setSubmitMode] = useState<'live' | 'prototype' | null>(null)
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null)
  const [consentAgreed, setConsentAgreed] = useState(false)
  const [assistedOpen, setAssistedOpen] = useState(false)
  const [publicMentors, setPublicMentors] = useState<Mentor[]>([])

  const workspaceRef = useRef<HTMLElement>(null)
  const stepHeadingRef = useRef<HTMLHeadingElement>(null)
  const assistedDialogRef = useRef<HTMLDialogElement>(null)
  const hydratedRevisionRef = useRef<string | null>(null)
  const prevStepRef = useRef(step)

  // Stage 1 — About You
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [roleTitle, setRoleTitle] = useState('')
  const [company, setCompany] = useState('')
  const [location, setLocation] = useState('')
  const [photoUrl, setPhotoUrl] = useState('')
  const [linkedinUrl, setLinkedinUrl] = useState('')
  const [websiteUrl, setWebsiteUrl] = useState('')
  const [categories, setCategories] = useState<string[]>([])
  const [topicSearch, setTopicSearch] = useState('')
  const [customTopic, setCustomTopic] = useState('')

  // Stage 2 — First Session & Schedule
  const [services, setServices] = useState<Service[]>([])
  const [timezone, setTimezone] = useState('Asia/Kolkata')
  const [availability, setAvailability] = useState<AvailRule[]>(CUSTOM_EMPTY_SCHEDULE)
  const [scheduleMode, setScheduleMode] = useState<'unset' | 'weekdays' | 'weekends' | 'custom'>('unset')
  const [intro, setIntro] = useState('')
  const [about, setAbout] = useState('')
  const [yearsExp, setYearsExp] = useState<number>(2)
  const [skills, setSkills] = useState<string[]>([])
  const [education, setEducation] = useState<string[]>([])
  const [companies, setCompanies] = useState<string[]>([])
  const [languages, setLanguages] = useState<string[]>(['English'])
  const [languageEntries, setLanguageEntries] = useState<MentorLanguageEntry[]>(() =>
    parseMentorLanguageEntries(undefined, ['English']),
  )

  useEffect(() => {
    let active = true
    supabase
      .from('hm_mentors')
      .select('id,slug,name,role,company,intro,about,photo_url,categories,skills,languages,years_experience,is_verified,verification_state,status')
      .eq('status', 'published')
      .is('archived_at', null)
      .order('published_at', { ascending: false })
      .limit(8)
      .then(({ data }) => {
        if (!active || !Array.isArray(data)) return
        setPublicMentors(
          data.map((r: any) => ({
            id: r.id,
            slug: r.slug,
            name: r.name || '',
            role: r.role || '',
            company: r.company || '',
            location: '',
            intro: r.intro || '',
            about: r.about || '',
            photoUrl: r.photo_url || null,
            languages: parseArr(r.languages),
            yearsExperience: r.years_experience ?? null,
            linkedinUrl: null,
            websiteUrl: null,
            education: [],
            companies: [],
            achievements: [],
            verificationState: r.verification_state,
            isVerified: r.is_verified === true,
            status: 'published',
            timezone: 'Asia/Kolkata',
            bufferMinutes: 15,
            advanceDays: 30,
            minNoticeHours: 24,
            maxBookingsPerDay: 4,
            categories: parseArr(r.categories),
            skills: parseArr(r.skills),
            services: [],
            availability: [],
            startingPriceCents: null,
            availabilityPreview: null,
          })),
        )
      }, () => undefined)
    return () => {
      active = false
    }
  }, [])

  // Load saved local draft on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey)
      if (!raw) return
      const draft = JSON.parse(raw)
      if (draft.fullName) setFullName(draft.fullName)
      if (!user && draft.email) setEmail(draft.email)
      if (typeof draft.linkedinUrl === 'string') setLinkedinUrl(draft.linkedinUrl)
      if (typeof draft.websiteUrl === 'string') setWebsiteUrl(draft.websiteUrl)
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
      if (Array.isArray(draft.availability) && draft.availability.some((r: AvailRule) => r.enabled)) {
        setAvailability(draft.availability)
        if (scheduleEqual(draft.availability, WEEKDAY_EVENINGS_PRESET)) setScheduleMode('weekdays')
        else if (scheduleEqual(draft.availability, WEEKENDS_PRESET)) setScheduleMode('weekends')
        else setScheduleMode('custom')
      }
      if (draft.fullName || draft.roleTitle || draft.intro || (Array.isArray(draft.services) && draft.services.length > 0)) {
        setHasDraft(true)
      }
    } catch {
      // ignore invalid draft
    } finally {
      setReady(true)
    }
  }, [draftKey, user])

  // Hydrate from authenticated user & server mentor record
  useEffect(() => {
    if (!ready) return
    if (user) {
      if (user.name && !fullName) setFullName(user.name)
      if (user.email) setEmail(user.email)
    }
    const revisionKey = mentor ? `${mentor.id}:${mentor.updatedAt || ''}` : null
    if (mentor && revisionKey && hydratedRevisionRef.current !== revisionKey) {
      hydratedRevisionRef.current = revisionKey
      try {
        const local = JSON.parse(localStorage.getItem(draftKey) || '{}')
        if (mentor.updatedAt && local.revision === mentor.updatedAt) return
      } catch {
        // hydrate cleanly from server record
      }
      if (mentor.photoUrl) setPhotoUrl(mentor.photoUrl)
      if (mentor.name) setFullName(mentor.name)
      if (mentor.role) setRoleTitle(mentor.role)
      if (mentor.company) setCompany(mentor.company)
      if (mentor.location) setLocation(mentor.location)
      if (mentor.intro) setIntro(mentor.intro)
      if (mentor.about) setAbout(mentor.about)
      if (mentor.linkedinUrl) setLinkedinUrl(mentor.linkedinUrl)
      if (mentor.websiteUrl) setWebsiteUrl(mentor.websiteUrl)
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
      if (Array.isArray(mentor.availability) && mentor.availability.some(r => r.enabled)) {
        setAvailability(mentor.availability)
        if (scheduleEqual(mentor.availability, WEEKDAY_EVENINGS_PRESET)) setScheduleMode('weekdays')
        else if (scheduleEqual(mentor.availability, WEEKENDS_PRESET)) setScheduleMode('weekends')
        else setScheduleMode('custom')
      }
      if (mentor.services?.length) {
        setServices(
          mentor.services.map(s => ({
            ...s,
            title: s.title,
            description: s.description || '',
            durationMinutes: s.durationMinutes,
            priceCents: s.priceCents,
            currency: s.currency || 'INR',
            format: s.format || 'online',
          })),
        )
      }
      setHasDraft(true)
    }
  }, [ready, mentor, user, draftKey, fullName])

  // Automatic local draft saving
  useEffect(() => {
    if (!ready || submitMode) return
    try {
      localStorage.setItem(
        draftKey,
        JSON.stringify({
          revision: mentor?.updatedAt,
          fullName,
          email,
          photoUrl,
          linkedinUrl,
          websiteUrl,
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
      if (fullName || roleTitle || intro || services.length > 0) {
        setDraftSavedLabel('Draft saved automatically')
      }
    } catch {
      // ignore quota errors
    }
  }, [
    ready, submitMode, draftKey, mentor?.updatedAt,
    fullName, email, photoUrl, linkedinUrl, websiteUrl, roleTitle,
    company, location, categories, skills, yearsExp, education,
    companies, languages, languageEntries, intro, about, services,
    timezone, availability,
  ])

  useEffect(() => {
    if (prevStepRef.current === step) return
    prevStepRef.current = step
    workspaceRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
    requestAnimationFrame(() => stepHeadingRef.current?.focus({ preventScroll: true }))
  }, [step, reduceMotion])

  useEffect(() => {
    const dialog = assistedDialogRef.current
    if (!dialog) return
    if (assistedOpen) {
      if (!dialog.open) dialog.showModal()
    } else if (dialog.open) {
      dialog.close()
    }
  }, [assistedOpen])

  const isLockedInReview =
    !submitMode &&
    Boolean(
      mentor?.verificationState &&
        ['submitted', 'under_review', 'rejected', 'suspended'].includes(mentor.verificationState),
    )

  const filteredTopics = useMemo(() => {
    const term = topicSearch.trim().toLowerCase()
    const base = term
      ? SEARCHABLE_TOPICS.filter(t => t.toLowerCase().includes(term))
      : SEARCHABLE_TOPICS.slice(0, 14)
    return base
  }, [topicSearch])

  function scrollToWorkspace() {
    workspaceRef.current?.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'start',
    })
    window.setTimeout(() => stepHeadingRef.current?.focus({ preventScroll: true }), 260)
  }

  function clearError(key: string) {
    setFieldErrors(prev => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  function handleSelectTemplateFromChapter(tpl: ServiceFormatTemplate) {
    // Carry chosen template into onboarding without silently overwriting an existing custom service
    setServices(prev => {
      if (prev.some(s => s.title.toLowerCase() === tpl.serviceTitle.toLowerCase())) {
        return prev
      }
      const nextItem: Service = {
        title: tpl.serviceTitle,
        description: tpl.summary,
        durationMinutes: tpl.durationMinutes,
        priceCents: tpl.samplePriceCents,
        currency: 'INR',
        format: tpl.format,
      }
      return prev.length === 0 ? [nextItem] : [...prev, nextItem]
    })
    if (step === 2) setStep(1)
    toast(`Selected "${tpl.serviceTitle}" for your setup.`, 'success')
    scrollToWorkspace()
  }

  function selectSchedulePreset(mode: 'weekdays' | 'weekends' | 'custom') {
    setScheduleMode(mode)
    clearError('availability')
    if (mode === 'weekdays') {
      setAvailability(WEEKDAY_EVENINGS_PRESET.map(r => ({ ...r })))
    } else if (mode === 'weekends') {
      setAvailability(WEEKENDS_PRESET.map(r => ({ ...r })))
    } else if (!availability.some(r => r.enabled)) {
      setAvailability(
        CUSTOM_EMPTY_SCHEDULE.map(r => (r.weekday === 1 ? { ...r, enabled: true } : { ...r })),
      )
    }
  }

  function validateStep(idx: number): boolean {
    const errors: Record<string, string> = {}

    if (idx === 0) {
      if (!fullName.trim()) errors.fullName = 'Please enter your full name.'
      if (!email.trim() || !email.includes('@')) errors.email = 'Please enter a valid email address.'
      if (!roleTitle.trim()) errors.roleTitle = 'Please enter your professional role or headline.'
      if (categories.length === 0) errors.categories = 'Select at least one area of expertise.'
      if (!isSafeHttpsUrl(linkedinUrl) || !isSafeHttpsUrl(websiteUrl)) {
        errors.links = 'Professional links must start with https://.'
      }
    } else if (idx === 1) {
      if (
        services.length === 0 ||
        !services.every(s => validService({ title: s.title, durationMinutes: s.durationMinutes, priceCents: s.priceCents }))
      ) {
        errors.services = 'Add a session with a title, valid duration (15–180 min), and price greater than ₹0.'
      }
      if (!intro.trim()) {
        errors.intro = 'Write one short sentence introducing how you help learners.'
      }
      if (languages.length === 0) {
        errors.languages = 'Choose at least one language you mentor in.'
      }
      if (
        scheduleMode === 'unset' ||
        !availability.some(r => r.enabled) ||
        availability.some(r => r.enabled && (!r.startTime || r.startTime >= r.endTime))
      ) {
        errors.availability = 'Choose an availability preset or configure at least one weekly window.'
      }
    }

    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      toast(Object.values(errors)[0], 'error')
      return false
    }
    return true
  }

  async function saveAndAdvance() {
    if (saving || !validateStep(step)) return

    if (user) {
      setSaving(true)
      try {
        if (step === 0) {
          await saveMentorProfile({
            name: fullName.trim(),
            role: roleTitle.trim(),
            company: company.trim(),
            location: location.trim(),
            categories,
            skills,
            languages,
            languageDetails: languageEntries,
            linkedinUrl: linkedinUrl.trim() || null,
            websiteUrl: websiteUrl.trim() || null,
            ...(photoUrl ? { photoUrl } : {}),
          })
        } else if (step === 1) {
          await saveMentorProfile({
            intro: intro.trim(),
            about: about.trim(),
            yearsExperience: yearsExp,
            education,
            companies,
            timezone,
            languages,
            languageDetails: languageEntries,
            availability,
            services,
          })
        }
      } catch (err: any) {
        toast(err?.message || 'Could not save progress to your account.', 'error')
        setSaving(false)
        return
      } finally {
        setSaving(false)
      }
    }

    setStep(s => Math.min(s + 1, EXPRESS_STEPS.length - 1))
  }

  async function handleSubmitApplication() {
    if (publishing || !validateStep(0) || !validateStep(1)) return
    if (!consentAgreed) {
      toast('Please accept the revenue-sharing and publishing terms before submitting.', 'error')
      return
    }

    if (!user) {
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
        languageDetails: languageEntries,
        linkedinUrl: linkedinUrl.trim() || null,
        websiteUrl: websiteUrl.trim() || null,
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
          currency: s.currency || 'INR',
          format: s.format || 'online',
        })),
        ...(!mentor || mentor.status === 'draft' ? { reviewRequestedAt: new Date().toISOString() } : {}),
      })
      await refresh()
      try {
        localStorage.removeItem(draftKey)
      } catch {
        // ignore storage errors
      }
      setPublishedSlug(saved.status === 'published' ? saved.slug : null)
      setSubmitMode('live')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err: any) {
      toast(err?.message || 'Submission could not be completed. Please try again.', 'error')
    } finally {
      setPublishing(false)
    }
  }

  // Contextual Primary Hero CTA
  const heroPrimaryCta = (() => {
    if (mentor?.status === 'published') {
      return { label: 'Open Mentor Dashboard', action: () => navigate('/mentor-dashboard') }
    }
    if (isLockedInReview) {
      return { label: 'View application status', action: scrollToWorkspace }
    }
    if (hasDraft) {
      return { label: 'Continue your application', action: scrollToWorkspace }
    }
    return { label: 'Become a mentor', action: scrollToWorkspace }
  })()

  if (authLoading) {
    return (
      <main id="main-content" className="min-h-screen bg-[#FAF7F2] flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#501C2B]" />
      </main>
    )
  }

  if (submitMode) {
    const isExistingPublished = mentor?.status === 'published' || mentor?.status === 'paused'
    return (
      <main
        id="main-content"
        className="hm-ed-scope min-h-screen bg-[#FAF7F2] pt-28 pb-20 px-4 sm:px-6 flex items-center justify-center"
      >
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, ease: MOTION_EASE }}
          className="max-w-lg w-full rounded-[26px] border border-[#E6DFDA] bg-[#FFFFFF] p-8 sm:p-10 shadow-[0_24px_60px_rgba(32,30,32,0.08)]"
        >
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#501C2B] text-[#FAF7F2] mb-6">
            <Check className="h-7 w-7" aria-hidden="true" />
          </span>

          <span className="block text-[12px] font-bold uppercase tracking-[0.16em] text-[#722F42] mb-2">
            {submitMode === 'live'
              ? isExistingPublished
                ? 'Updates saved'
                : 'Application received'
              : 'Draft saved in preview'}
          </span>

          <h1 className="hm-ed-display text-[30px] sm:text-[34px] font-bold text-[#201E20] leading-[1.12]">
            {submitMode === 'live'
              ? isExistingPublished
                ? 'Your mentor profile has been updated.'
                : 'Your mentor application is in.'
              : 'Sign in to submit your draft.'}
          </h1>

          <p className="mt-3 text-[16px] leading-[1.6] text-[#615D60]">
            {submitMode === 'live'
              ? isExistingPublished
                ? 'Your publishing status remains unchanged.'
                : 'Our review team checks your details before public listing. Verification badges appear only after review confirms applicable details.'
              : 'Your express onboarding draft is saved in this browser. Sign in with your account to submit it for Helpamart review.'}
          </p>

          <div className="mt-6 rounded-2xl border border-[#E6DFDA] bg-[#FAF7F2] p-4 space-y-2 text-[13.5px] text-[#201E20]">
            <p className="font-bold uppercase tracking-[0.1em] text-[#722F42] text-[11.5px]">
              Next steps
            </p>
            <p>1. Your profile enters the Helpamart publishing and verification workflow.</p>
            <p>2. You keep full control over session formats, INR pricing, and calendar availability.</p>
            <p>3. You can track status and prepare sessions from Mentor Studio.</p>
          </div>

          <div className="mt-7 flex flex-col gap-3">
            {submitMode === 'live' ? (
              <>
                {publishedSlug && (
                  <button
                    type="button"
                    onClick={() => navigate(`/mentor/${publishedSlug}`)}
                    className="hm-ed-btn-primary w-full"
                  >
                    <span>View Public Mentor Profile</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigate('/mentor-dashboard')}
                  className={publishedSlug ? 'hm-ed-btn-secondary w-full' : 'hm-ed-btn-primary w-full'}
                >
                  Open Mentor Studio
                </button>
              </>
            ) : (
              <>
                <Link to="/login?next=/become-a-mentor" className="hm-ed-btn-primary w-full">
                  <span>Sign in to submit profile</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => setSubmitMode(null)}
                  className="hm-ed-btn-secondary w-full"
                >
                  Return to draft editor
                </button>
              </>
            )}
          </div>
        </motion.div>
      </main>
    )
  }

  const representativeSplit = calculateRevenueSplit(
    Math.max(4900, services[0]?.priceCents || 29900),
  )

  return (
    <main id="main-content" className="hm-ed-scope bg-[#FAF7F2] text-[#201E20] min-h-screen overflow-x-clip">
      {/* Chapter 01 — The Invitation */}
      <BecomeMentorHeroEditorial
        ctaLabel={heroPrimaryCta.label}
        ctaAction={heroPrimaryCta.action}
        onHowItWorks={() => {
          document
            .getElementById('how-mentoring-works')
            ?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
        }}
        onOpenBook={() => {
          document
            .getElementById('how-mentoring-works')
            ?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
        }}
      />

      {/* Chapter 02 — The Mentorship Book (Scroll-driven 3D spreads) */}
      <MentorshipBookStory onStartOnboarding={scrollToWorkspace} />

      {/* Chapter 03 — Choose How You Mentor */}
      <ServiceFormatSelector onSelectFormat={handleSelectTemplateFromChapter} />

      {/* Chapter 04 — Transparent Earnings */}
      <MentorEarningsShowcase />

      {/* Chapter 05 — Real Mentors Spotlight */}
      <MentorSpotlightSection mentors={publicMentors} onJoinClick={scrollToWorkspace} />

      {/* Express Mentor Onboarding (2 main stages + confirmation) */}
      <section
        id="mentor-workspace"
        ref={workspaceRef}
        aria-labelledby="express-onboarding-heading"
        className="mx-auto max-w-[1320px] px-4 sm:px-7 lg:px-12 xl:px-16 py-16 sm:py-20 scroll-mt-20"
      >
        {/* Header Bar & Assisted Onboarding Link */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-8">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#722F42] mb-2">
              EXPRESS MENTOR SETUP
            </p>
            <h2 id="express-onboarding-heading" className="hm-ed-section-title text-[#201E20]">
              {isLockedInReview
                ? 'Your mentor application status'
                : hasDraft
                  ? 'Continue your mentor draft.'
                  : 'Create your mentor profile.'}
            </h2>
            <p className="mt-2 text-[16px] text-[#615D60]">
              Two focused stages and a quick review—built to respect your schedule.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setAssistedOpen(true)}
            className="inline-flex items-center gap-2 self-start md:self-end rounded-xl border border-[#D9D5D1] bg-[#FFFFFF] px-4 min-h-[44px] text-[14px] font-semibold text-[#501C2B] hover:border-[#501C2B] transition-colors cursor-pointer shrink-0"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
            <span>Prefer help setting up?</span>
          </button>
        </div>

        {isLockedInReview ? (
          <div className="rounded-[24px] border border-[#E6DFDA] bg-[#FFFFFF] p-8 sm:p-10 max-w-2xl shadow-xs space-y-5">
            <div className="inline-flex items-center gap-2 rounded-xl bg-[#F3EDE6] border border-[#E6DFDA] px-3.5 py-1.5 text-[13px] font-bold text-[#501C2B] uppercase tracking-[0.06em]">
              Status: {mentor?.verificationState?.replaceAll('_', ' ')}
            </div>
            <h3 className="hm-ed-display text-2xl font-bold text-[#201E20]">
              Your application is currently in review.
            </h3>
            <p className="text-[16px] leading-relaxed text-[#615D60]">
              Editing is paused while the Helpamart review team checks your profile details. You can
              view your status and prepare upcoming preferences in Mentor Studio.
            </p>
            <button
              type="button"
              onClick={() => navigate('/mentor-dashboard')}
              className="hm-ed-btn-primary"
            >
              <span>Open Mentor Studio</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <>
            {/* Subtle Maroon Progress Rail */}
            <div className="mb-8 rounded-2xl border border-[#E6DFDA] bg-[#FFFFFF] px-4 py-4 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
                <nav aria-label="Onboarding stages" className="w-full min-w-0 max-w-full overflow-x-auto hm-no-scrollbar">
                  <ol className="flex items-center gap-2 min-w-max">
                    {EXPRESS_STEPS.map((item, idx) => {
                      const active = idx === step
                      const done = idx < step
                      return (
                        <li key={item.n}>
                          <button
                            type="button"
                            onClick={() => idx < step && setStep(idx)}
                            disabled={idx > step}
                            aria-current={active ? 'step' : undefined}
                            className={`inline-flex items-center gap-2 rounded-xl px-3.5 min-h-[40px] text-[13.5px] font-semibold transition-colors ${
                              active
                                ? 'bg-[#501C2B] text-[#FAF7F2]'
                                : done
                                  ? 'bg-[#F3EDE6] text-[#501C2B] cursor-pointer hover:bg-[#E8CDD0]/50'
                                  : 'text-[#615D60] cursor-default'
                            }`}
                          >
                            <span className="font-display text-[12px] font-bold">
                              {done ? '✓' : `0${item.n}`}
                            </span>
                            <span>{item.title}</span>
                          </button>
                        </li>
                      )
                    })}
                  </ol>
                </nav>

                {draftSavedLabel && (
                  <span className="text-[12.5px] font-medium text-[#615D60]" role="status">
                    {draftSavedLabel}
                  </span>
                )}
              </div>

              <div className="h-1.5 w-full rounded-full bg-[#F3EDE6] overflow-hidden">
                <div
                  className="h-full bg-[#501C2B] transition-transform duration-300 origin-left"
                  style={{ transform: `scaleX(${(step + 1) / EXPRESS_STEPS.length})` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
              {/* LEFT: Focused Express Form */}
              <div className="lg:col-span-7 min-w-0">
                <div className="lg:hidden">
                  <ExpressOnboardingPreview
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
                  <div className="mb-6 rounded-2xl border border-[#E6DFDA] bg-[#F3EDE6] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-[13.5px] text-[#201E20]">
                      Drafts save locally. Sign in anytime to submit to your account.
                    </p>
                    <Link
                      to="/login?next=/become-a-mentor"
                      className="text-[13.5px] font-bold text-[#501C2B] underline underline-offset-4"
                    >
                      Sign in →
                    </Link>
                  </div>
                )}

                <AnimatePresence mode="wait">
                  <motion.div
                    key={step}
                    initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.25, ease: MOTION_EASE }}
                    className="rounded-[26px] border border-[#E6DFDA] bg-[#FFFFFF] p-6 sm:p-8 lg:p-9 shadow-[0_10px_32px_rgba(32,30,32,0.04)]"
                  >
                    {/* ── STAGE 1: ABOUT YOU ───────────────────────────── */}
                    {step === 0 && (
                      <div className="space-y-6">
                        <div>
                          <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#722F42]">
                            Stage 01 · About You
                          </p>
                          <h3
                            ref={stepHeadingRef}
                            tabIndex={-1}
                            className="hm-ed-display mt-1.5 text-[26px] sm:text-[30px] font-bold text-[#201E20] focus:outline-none"
                          >
                            Let&rsquo;s start with you.
                          </h3>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label htmlFor="exp-name" className="block text-[14px] font-semibold text-[#201E20] mb-1.5">
                              Full name <span aria-hidden="true">*</span>
                            </label>
                            <input
                              id="exp-name"
                              type="text"
                              autoComplete="name"
                              value={fullName}
                              onChange={e => {
                                setFullName(e.target.value)
                                clearError('fullName')
                              }}
                              aria-invalid={Boolean(fieldErrors.fullName)}
                              placeholder="Your full name"
                              className="hm-ed-input"
                            />
                            {fieldErrors.fullName && (
                              <p className="mt-1.5 text-[13px] text-[#9e2a2b] flex items-center gap-1">
                                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                {fieldErrors.fullName}
                              </p>
                            )}
                          </div>

                          <div>
                            <label htmlFor="exp-email" className="block text-[14px] font-semibold text-[#201E20] mb-1.5">
                              Account email <span className="text-[12px] font-normal text-[#615D60]">(stays private)</span>
                            </label>
                            <div className="relative">
                              <input
                                id="exp-email"
                                type="email"
                                autoComplete="email"
                                value={email}
                                readOnly={Boolean(user?.email)}
                                onChange={e => {
                                  if (user?.email) return
                                  setEmail(e.target.value)
                                  clearError('email')
                                }}
                                aria-invalid={Boolean(fieldErrors.email)}
                                placeholder="you@example.com"
                                className={`hm-ed-input ${user?.email ? '!bg-[#FAF7F2] text-[#615D60]' : ''}`}
                              />
                              {user?.email && (
                                <Lock
                                  className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#615D60]"
                                  aria-label="Locked to your signed-in account"
                                />
                              )}
                            </div>
                            {fieldErrors.email && (
                              <p className="mt-1.5 text-[13px] text-[#9e2a2b]">{fieldErrors.email}</p>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label htmlFor="exp-role" className="block text-[14px] font-semibold text-[#201E20] mb-1.5">
                              Professional role or headline <span aria-hidden="true">*</span>
                            </label>
                            <input
                              id="exp-role"
                              type="text"
                              value={roleTitle}
                              onChange={e => {
                                setRoleTitle(e.target.value)
                                clearError('roleTitle')
                              }}
                              aria-invalid={Boolean(fieldErrors.roleTitle)}
                              placeholder="e.g. Principal Product Designer"
                              className="hm-ed-input"
                            />
                            {fieldErrors.roleTitle && (
                              <p className="mt-1.5 text-[13px] text-[#9e2a2b]">{fieldErrors.roleTitle}</p>
                            )}
                          </div>

                          <div>
                            <label htmlFor="exp-company" className="block text-[14px] font-semibold text-[#201E20] mb-1.5">
                              Organisation / practice <span className="text-[12px] font-normal text-[#615D60]">(optional)</span>
                            </label>
                            <input
                              id="exp-company"
                              type="text"
                              value={company}
                              onChange={e => setCompany(e.target.value)}
                              placeholder="e.g. IIT Madras or Independent"
                              className="hm-ed-input"
                            />
                          </div>
                        </div>

                        {/* Searchable Primary Area of Expertise */}
                        <div className="rounded-2xl border border-[#E6DFDA] bg-[#FAF7F2] p-5 space-y-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label htmlFor="exp-topic-search" className="text-[14px] font-semibold text-[#201E20]">
                              Primary area of expertise <span aria-hidden="true">*</span>
                            </label>
                            <span className="text-[12.5px] font-semibold text-[#501C2B]">
                              {categories.length} selected
                            </span>
                          </div>

                          <div className="relative">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#615D60]" aria-hidden="true" />
                            <input
                              id="exp-topic-search"
                              type="search"
                              value={topicSearch}
                              onChange={e => setTopicSearch(e.target.value)}
                              placeholder="Filter topics (e.g. AI, Design, Startups, JEE)"
                              className="hm-ed-input !pl-10 !min-h-[44px]"
                            />
                          </div>

                          <div className="flex flex-wrap gap-2">
                            {filteredTopics.map(topic => {
                              const selected = categories.includes(topic)
                              return (
                                <button
                                  key={topic}
                                  type="button"
                                  onClick={() => {
                                    clearError('categories')
                                    setCategories(prev =>
                                      prev.includes(topic) ? prev.filter(c => c !== topic) : [...prev, topic],
                                    )
                                  }}
                                  aria-pressed={selected}
                                  className={`rounded-xl border px-3.5 min-h-[38px] text-[13px] font-medium transition-colors cursor-pointer ${
                                    selected
                                      ? 'bg-[#501C2B] text-[#FAF7F2] border-[#501C2B]'
                                      : 'bg-[#FFFFFF] border-[#E6DFDA] text-[#201E20] hover:border-[#722F42]'
                                  }`}
                                >
                                  {selected ? '✓ ' : ''}
                                  {topic}
                                </button>
                              )
                            })}
                          </div>

                          <div className="flex gap-2 pt-1">
                            <label htmlFor="exp-custom-topic" className="visually-hidden">
                              Add custom topic
                            </label>
                            <input
                              id="exp-custom-topic"
                              type="text"
                              value={customTopic}
                              onChange={e => setCustomTopic(e.target.value)}
                              onKeyDown={e => {
                                if (e.key === 'Enter' && customTopic.trim()) {
                                  e.preventDefault()
                                  clearError('categories')
                                  const clean = customTopic.trim()
                                  if (!categories.includes(clean)) setCategories([...categories, clean])
                                  setCustomTopic('')
                                }
                              }}
                              placeholder="Or add another topic"
                              className="hm-ed-input !min-h-[42px] flex-1 text-[14px]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!customTopic.trim()) return
                                clearError('categories')
                                const clean = customTopic.trim()
                                if (!categories.includes(clean)) setCategories([...categories, clean])
                                setCustomTopic('')
                              }}
                              className="hm-ed-btn-secondary !min-h-[42px] !px-4 text-[13px]"
                            >
                              <Plus className="h-4 w-4" aria-hidden="true" /> Add
                            </button>
                          </div>

                          {fieldErrors.categories && (
                            <p className="text-[13px] text-[#9e2a2b]">{fieldErrors.categories}</p>
                          )}
                        </div>

                        {/* Optional Photo & LinkedIn */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-[#E6DFDA]">
                          <div>
                            <p className="text-[14px] font-semibold text-[#201E20] mb-2">
                              Profile portrait <span className="text-[12px] font-normal text-[#615D60]">(optional)</span>
                            </p>
                            <PhotoCropUpload
                              currentPhotoUrl={photoUrl || null}
                              photoInitials={fullName?.[0]?.toUpperCase() || '?'}
                              onPhotoUploadSuccess={url => setPhotoUrl(url)}
                              disabled={saving}
                              allowLocalPreviewFallback={!user}
                            />
                          </div>

                          <div>
                            <label htmlFor="exp-linkedin" className="block text-[14px] font-semibold text-[#201E20] mb-2">
                              LinkedIn or portfolio URL <span className="text-[12px] font-normal text-[#615D60]">(optional)</span>
                            </label>
                            <input
                              id="exp-linkedin"
                              type="url"
                              value={linkedinUrl}
                              onChange={e => {
                                setLinkedinUrl(e.target.value)
                                clearError('links')
                              }}
                              placeholder="https://linkedin.com/in/your-profile"
                              className="hm-ed-input"
                            />
                            {fieldErrors.links && (
                              <p className="mt-1.5 text-[13px] text-[#9e2a2b]">{fieldErrors.links}</p>
                            )}
                          </div>
                        </div>

                        <div className="pt-4 border-t border-[#E6DFDA] flex justify-end">
                          <button
                            type="button"
                            onClick={saveAndAdvance}
                            disabled={saving}
                            className="hm-ed-btn-primary w-full sm:w-auto"
                          >
                            {saving ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Saving…
                              </>
                            ) : (
                              <>
                                <span>Continue</span>
                                <ArrowRight className="h-4 w-4" aria-hidden="true" />
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* ── STAGE 2: YOUR FIRST SESSION ──────────────────── */}
                    {step === 1 && (
                      <div className="space-y-6">
                        <div>
                          <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#722F42]">
                            Stage 02 · First Session &amp; Schedule
                          </p>
                          <h3
                            ref={stepHeadingRef}
                            tabIndex={-1}
                            className="hm-ed-display mt-1.5 text-[26px] sm:text-[30px] font-bold text-[#201E20] focus:outline-none"
                          >
                            How would you like to help?
                          </h3>
                        </div>

                        {/* Service Templates */}
                        <div>
                          <p className="text-[14px] font-semibold text-[#201E20] mb-2.5">
                            Pick a session template
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {SESSION_TEMPLATES.map(tpl => {
                              const already = services.some(s => s.title === tpl.title)
                              return (
                                <button
                                  key={tpl.id}
                                  type="button"
                                  onClick={() => {
                                    clearError('services')
                                    if (services.length === 0) {
                                      setServices([
                                        {
                                          title: tpl.title,
                                          description: tpl.description,
                                          durationMinutes: tpl.durationMinutes,
                                          priceCents: tpl.priceCents,
                                          currency: 'INR',
                                          format: 'online',
                                        },
                                      ])
                                    } else {
                                      setServices(prev =>
                                        prev.map((s, idx) =>
                                          idx === 0
                                            ? {
                                                ...s,
                                                title: tpl.title,
                                                description: s.description || tpl.description,
                                                durationMinutes: tpl.durationMinutes,
                                                priceCents: s.priceCents > 0 ? s.priceCents : tpl.priceCents,
                                              }
                                            : s,
                                        ),
                                      )
                                    }
                                  }}
                                  aria-pressed={already}
                                  className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                                    already
                                      ? 'bg-[#501C2B] text-[#FAF7F2] border-[#501C2B]'
                                      : 'bg-[#FAF7F2] border-[#E6DFDA] text-[#201E20] hover:border-[#722F42]'
                                  }`}
                                >
                                  <p className="font-display text-[14px] font-bold">{tpl.title}</p>
                                  <p
                                    className={`text-[12px] mt-0.5 ${
                                      already ? 'text-[#E8CDD0]' : 'text-[#615D60]'
                                    }`}
                                  >
                                    {tpl.durationMinutes} min · Suggested ₹{Math.round(tpl.priceCents / 100)}
                                  </p>
                                </button>
                              )
                            })}
                          </div>
                        </div>

                        {/* Configured Services List */}
                        {services.length > 0 ? (
                          <div className="space-y-4">
                            {services.map((srv, i) => {
                              const split = srv.priceCents > 0 ? calculateRevenueSplit(srv.priceCents) : null
                              return (
                                <div
                                  key={i}
                                  className="rounded-2xl border border-[#E6DFDA] bg-[#FAF7F2] p-5 space-y-4"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[13px] font-bold text-[#501C2B]">
                                      Session 0{i + 1}
                                    </span>
                                    {services.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() => setServices(services.filter((_, j) => j !== i))}
                                        aria-label="Remove session"
                                        className="p-2 text-[#615D60] hover:text-[#501C2B] cursor-pointer"
                                      >
                                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                                      </button>
                                    )}
                                  </div>

                                  <div>
                                    <label htmlFor={`srv-t-${i}`} className="block text-[13.5px] font-semibold text-[#201E20] mb-1">
                                      Session title <span aria-hidden="true">*</span>
                                    </label>
                                    <input
                                      id={`srv-t-${i}`}
                                      type="text"
                                      value={srv.title}
                                      onChange={e => {
                                        clearError('services')
                                        setServices(services.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))
                                      }}
                                      placeholder="e.g. 1:1 Mentorship Conversation"
                                      className="hm-ed-input"
                                    />
                                  </div>

                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div>
                                      <label htmlFor={`srv-d-${i}`} className="block text-[13.5px] font-semibold text-[#201E20] mb-1">
                                        Duration
                                      </label>
                                      <select
                                        id={`srv-d-${i}`}
                                        value={srv.durationMinutes}
                                        onChange={e =>
                                          setServices(
                                            services.map((x, j) =>
                                              j === i ? { ...x, durationMinutes: Number(e.target.value) } : x,
                                            ),
                                          )
                                        }
                                        className="hm-ed-input"
                                      >
                                        {[15, 30, 45, 60, 90].map(m => (
                                          <option key={m} value={m}>
                                            {m} minutes
                                          </option>
                                        ))}
                                      </select>
                                    </div>

                                    <div>
                                      <label htmlFor={`srv-p-${i}`} className="block text-[13.5px] font-semibold text-[#201E20] mb-1">
                                        Fee (INR ₹) <span aria-hidden="true">*</span>
                                      </label>
                                      <input
                                        id={`srv-p-${i}`}
                                        type="text"
                                        inputMode="numeric"
                                        value={srv.priceCents > 0 ? String(Math.round(srv.priceCents / 100)) : ''}
                                        onChange={e => {
                                          clearError('services')
                                          const clean = e.target.value.replace(/\D/g, '')
                                          const inr = clean === '' ? 0 : parseInt(clean, 10)
                                          setServices(
                                            services.map((x, j) =>
                                              j === i ? { ...x, priceCents: inr * 100 } : x,
                                            ),
                                          )
                                        }}
                                        placeholder="299"
                                        className="hm-ed-input tabular-nums"
                                      />
                                    </div>

                                    <div>
                                      <label htmlFor={`srv-f-${i}`} className="block text-[13.5px] font-semibold text-[#201E20] mb-1">
                                        Format
                                      </label>
                                      <select
                                        id={`srv-f-${i}`}
                                        value={srv.format}
                                        onChange={e =>
                                          setServices(
                                            services.map((x, j) =>
                                              j === i ? { ...x, format: e.target.value } : x,
                                            ),
                                          )
                                        }
                                        className="hm-ed-input"
                                      >
                                        {FORMATS.map(f => (
                                          <option key={f.value} value={f.value}>
                                            {f.label}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap gap-1.5">
                                      {QUICK_PRICE_SUGGESTIONS_INR.map(inr => (
                                        <button
                                          key={inr}
                                          type="button"
                                          onClick={() => {
                                            clearError('services')
                                            setServices(
                                              services.map((x, j) =>
                                                j === i ? { ...x, priceCents: inr * 100 } : x,
                                              ),
                                            )
                                          }}
                                          className={`rounded-lg border px-2.5 min-h-[32px] text-[12px] font-semibold tabular-nums cursor-pointer ${
                                            srv.priceCents === inr * 100
                                              ? 'bg-[#501C2B] text-[#FAF7F2] border-[#501C2B]'
                                              : 'bg-[#FFFFFF] border-[#E6DFDA] text-[#201E20]'
                                          }`}
                                        >
                                          ₹{inr}
                                        </button>
                                      ))}
                                    </div>

                                    {split && (
                                      <span className="text-[12.5px] font-semibold text-[#501C2B] tabular-nums">
                                        You keep {formatInr(split.mentorShareCents, { showZeroDecimals: true })} (70%)
                                      </span>
                                    )}
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        ) : (
                          <div className="rounded-2xl border border-dashed border-[#D9D5D1] bg-[#FAF7F2] p-5 text-center">
                            <p className="text-[14px] text-[#615D60]">
                              Choose one of the session templates above to configure duration and pricing.
                            </p>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            setServices(prev => [
                              ...prev,
                              {
                                title: '',
                                description: '',
                                durationMinutes: 45,
                                priceCents: 29900,
                                currency: 'INR',
                                format: 'online',
                              },
                            ])
                          }
                          className="text-[13.5px] font-semibold text-[#501C2B] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" /> Add another session
                        </button>

                        {fieldErrors.services && (
                          <p className="text-[13px] text-[#9e2a2b]">{fieldErrors.services}</p>
                        )}

                        {/* Short Intro + Languages */}
                        <div className="pt-4 border-t border-[#E6DFDA] space-y-5">
                          <div>
                            <label htmlFor="exp-intro" className="block text-[14px] font-semibold text-[#201E20] mb-1.5">
                              Short introduction <span aria-hidden="true">*</span>{' '}
                              <span className="text-[12px] font-normal text-[#615D60]">(shown on cards)</span>
                            </label>
                            <textarea
                              id="exp-intro"
                              rows={2}
                              maxLength={200}
                              value={intro}
                              onChange={e => {
                                setIntro(e.target.value)
                                clearError('intro')
                              }}
                              aria-invalid={Boolean(fieldErrors.intro)}
                              placeholder="One clear sentence describing who you guide and what questions you help answer."
                              className="hm-ed-input !min-h-[84px]"
                            />
                            <div className="mt-1 flex justify-between text-[12px] text-[#615D60]">
                              <span>Clear, human, no buzzwords</span>
                              <span>{intro.length}/200</span>
                            </div>
                            {fieldErrors.intro && (
                              <p className="mt-1 text-[13px] text-[#9e2a2b]">{fieldErrors.intro}</p>
                            )}
                          </div>

                          <MentorshipLanguageSelector
                            value={languageEntries}
                            onChange={entries => {
                              setLanguageEntries(entries)
                              setLanguages(mentorLangEntriesToStringArray(entries))
                              clearError('languages')
                            }}
                            label="Languages you mentor in *"
                            description="Used to match learners with comfortable conversation languages."
                          />
                          {fieldErrors.languages && (
                            <p className="text-[13px] text-[#9e2a2b]">{fieldErrors.languages}</p>
                          )}
                        </div>

                        {/* Explicit Availability Choice */}
                        <div className="pt-4 border-t border-[#E6DFDA] space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-[14px] font-semibold text-[#201E20] flex items-center gap-2">
                              <Calendar className="h-4 w-4 text-[#501C2B]" aria-hidden="true" />
                              Your weekly availability <span aria-hidden="true">*</span>
                            </p>
                            <select
                              aria-label="Timezone"
                              value={timezone}
                              onChange={e => setTimezone(e.target.value)}
                              className="rounded-xl border border-[#D9D5D1] bg-[#FFFFFF] px-3 min-h-[38px] text-[13px] text-[#201E20]"
                            >
                              {TIMEZONE_OPTIONS.map(tz => (
                                <option key={tz} value={tz}>
                                  {tz}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            {[
                              { id: 'weekdays' as const, label: 'Weekday evenings', note: 'Mon–Fri, 6–9 PM' },
                              { id: 'weekends' as const, label: 'Weekends', note: 'Sat–Sun, 10 AM–2 PM' },
                              { id: 'custom' as const, label: 'Choose my own schedule', note: 'Pick exact hours' },
                            ].map(preset => (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => selectSchedulePreset(preset.id)}
                                aria-pressed={scheduleMode === preset.id}
                                className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                                  scheduleMode === preset.id
                                    ? 'bg-[#501C2B] text-[#FAF7F2] border-[#501C2B]'
                                    : 'bg-[#FAF7F2] border-[#E6DFDA] text-[#201E20] hover:border-[#722F42]'
                                }`}
                              >
                                <p className="font-display text-[13.5px] font-bold">{preset.label}</p>
                                <p
                                  className={`text-[12px] mt-0.5 ${
                                    scheduleMode === preset.id ? 'text-[#E8CDD0]' : 'text-[#615D60]'
                                  }`}
                                >
                                  {preset.note}
                                </p>
                              </button>
                            ))}
                          </div>

                          {scheduleMode !== 'unset' && (
                            <div className="space-y-2 rounded-2xl border border-[#E6DFDA] bg-[#FAF7F2] p-4">
                              {availability.map(rule => (
                                <div
                                  key={rule.weekday}
                                  className="flex flex-wrap items-center justify-between gap-2 py-1"
                                >
                                  <label className="inline-flex items-center gap-2.5 min-h-[36px] cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={rule.enabled}
                                      onChange={e => {
                                        clearError('availability')
                                        setScheduleMode('custom')
                                        setAvailability(prev =>
                                          prev.map(r =>
                                            r.weekday === rule.weekday
                                              ? { ...r, enabled: e.target.checked }
                                              : r,
                                          ),
                                        )
                                      }}
                                      className="h-4 w-4 accent-[#501C2B]"
                                    />
                                    <span className="text-[13.5px] font-semibold w-24 text-[#201E20]">
                                      {DAYS[rule.weekday]}
                                    </span>
                                  </label>

                                  {rule.enabled ? (
                                    <div className="flex items-center gap-2">
                                      <input
                                        type="time"
                                        aria-label={`${DAYS[rule.weekday]} start time`}
                                        value={rule.startTime}
                                        onChange={e => {
                                          clearError('availability')
                                          setScheduleMode('custom')
                                          setAvailability(prev =>
                                            prev.map(r =>
                                              r.weekday === rule.weekday
                                                ? { ...r, startTime: e.target.value }
                                                : r,
                                            ),
                                          )
                                        }}
                                        className="rounded-lg border border-[#D9D5D1] bg-[#FFFFFF] px-2.5 min-h-[36px] text-[13px]"
                                      />
                                      <span className="text-[12px] text-[#615D60]">to</span>
                                      <input
                                        type="time"
                                        aria-label={`${DAYS[rule.weekday]} end time`}
                                        value={rule.endTime}
                                        onChange={e => {
                                          clearError('availability')
                                          setScheduleMode('custom')
                                          setAvailability(prev =>
                                            prev.map(r =>
                                              r.weekday === rule.weekday
                                                ? { ...r, endTime: e.target.value }
                                                : r,
                                            ),
                                          )
                                        }}
                                        className="rounded-lg border border-[#D9D5D1] bg-[#FFFFFF] px-2.5 min-h-[36px] text-[13px]"
                                      />
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setAvailability(prev =>
                                            prev.map(r =>
                                              r.enabled
                                                ? { ...r, startTime: rule.startTime, endTime: rule.endTime }
                                                : r,
                                            ),
                                          )
                                        }
                                        title="Copy hours to active days"
                                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#D9D5D1] bg-[#FFFFFF] text-[#615D60] hover:text-[#501C2B] cursor-pointer"
                                      >
                                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                      </button>
                                    </div>
                                  ) : (
                                    <span className="text-[12px] text-[#615D60]">Unavailable</span>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}

                          {fieldErrors.availability && (
                            <p className="text-[13px] text-[#9e2a2b]">{fieldErrors.availability}</p>
                          )}
                        </div>

                        <div className="pt-4 border-t border-[#E6DFDA] flex flex-wrap items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => setStep(0)}
                            className="hm-ed-btn-secondary"
                          >
                            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                            <span>Back</span>
                          </button>

                          <button
                            type="button"
                            onClick={saveAndAdvance}
                            disabled={saving}
                            className="hm-ed-btn-primary"
                          >
                            {saving ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Saving…
                              </>
                            ) : (
                              <>
                                <span>Review &amp; continue</span>
                                <ArrowRight className="h-4 w-4" aria-hidden="true" />
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* ── STAGE 3: CONFIRMATION — REVIEW & SUBMIT ──────── */}
                    {step === 2 && (
                      <div className="space-y-6">
                        <div>
                          <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#722F42]">
                            Final Check · Review &amp; Submit
                          </p>
                          <h3
                            ref={stepHeadingRef}
                            tabIndex={-1}
                            className="hm-ed-display mt-1.5 text-[26px] sm:text-[30px] font-bold text-[#201E20] focus:outline-none"
                          >
                            Confirm your mentor profile.
                          </h3>
                        </div>

                        <div className="rounded-2xl border border-[#E6DFDA] bg-[#FAF7F2] divide-y divide-[#E6DFDA]">
                          <div className="p-5 flex items-start justify-between gap-4">
                            <div>
                              <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#722F42]">
                                Identity &amp; Expertise
                              </p>
                              <p className="mt-1 font-display text-[19px] font-bold text-[#201E20]">
                                {fullName}
                              </p>
                              <p className="text-[14.5px] text-[#615D60]">
                                {roleTitle}
                                {company ? ` · ${company}` : ''}
                              </p>
                              <div className="mt-2.5 flex flex-wrap gap-1.5">
                                {categories.slice(0, 4).map(c => (
                                  <span
                                    key={c}
                                    className="rounded-lg bg-[#FFFFFF] border border-[#E6DFDA] px-2.5 py-0.5 text-[12px] font-medium text-[#201E20]"
                                  >
                                    {c}
                                  </span>
                                ))}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => setStep(0)}
                              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#501C2B] hover:underline shrink-0 cursor-pointer"
                            >
                              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                            </button>
                          </div>

                          <div className="p-5 flex items-start justify-between gap-4">
                            <div className="space-y-2 flex-1">
                              <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#722F42]">
                                Sessions &amp; Schedule ({timezone})
                              </p>
                              <p className="text-[14px] text-[#201E20] leading-relaxed">{intro}</p>
                              <div className="space-y-1.5 pt-1">
                                {services.map((srv, idx) => (
                                  <div
                                    key={idx}
                                    className="flex items-center justify-between text-[14px] font-semibold text-[#201E20]"
                                  >
                                    <span>
                                      {srv.title} · {srv.durationMinutes} min
                                    </span>
                                    <span className="tabular-nums text-[#501C2B]">
                                      {formatPrice(srv.priceCents, srv.currency)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                              <p className="text-[13px] text-[#615D60] inline-flex items-center gap-2 flex-wrap pt-1">
                                <span className="inline-flex items-center gap-1">
                                  <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                                  {languages.join(', ')}
                                </span>
                                <span>·</span>
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                                  {availability.filter(r => r.enabled).length} weekly windows
                                </span>
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => setStep(1)}
                              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#501C2B] hover:underline shrink-0 cursor-pointer"
                            >
                              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                            </button>
                          </div>
                        </div>

                        {/* Burgundy & Ivory 70/30 Revenue Agreement */}
                        <div className="rounded-2xl border border-[#E6DFDA] bg-[#FAF7F2] p-5 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-[#722F42]">
                                Revenue Agreement
                              </p>
                              <h4 className="font-display text-[17px] font-bold text-[#201E20]">
                                70% Mentor · 30% Helpamart
                              </h4>
                            </div>
                            <span className="rounded-lg bg-[#501C2B] text-[#FAF7F2] px-2.5 py-1 text-[11px] font-semibold">
                              v{REVENUE_AGREEMENT_VERSION}
                            </span>
                          </div>

                          <div className="grid grid-cols-3 gap-2.5 text-[13.5px]">
                            <div className="rounded-xl bg-[#FFFFFF] border border-[#E6DFDA] p-3">
                              <p className="text-[12px] text-[#615D60]">Student fee</p>
                              <p className="font-display font-bold text-[#201E20] mt-0.5 tabular-nums">
                                {formatInr(representativeSplit.priceCents, { showZeroDecimals: true })}
                              </p>
                            </div>
                            <div className="rounded-xl bg-[#501C2B] text-[#FAF7F2] p-3">
                              <p className="text-[12px] text-[#E8CDD0]">Your share (70%)</p>
                              <p className="font-display font-bold mt-0.5 tabular-nums">
                                {formatInr(representativeSplit.mentorShareCents, { showZeroDecimals: true })}
                              </p>
                            </div>
                            <div className="rounded-xl bg-[#FFFFFF] border border-[#E6DFDA] p-3">
                              <p className="text-[12px] text-[#615D60]">Platform (30%)</p>
                              <p className="font-display font-bold text-[#201E20] mt-0.5 tabular-nums">
                                {formatInr(representativeSplit.platformShareCents, { showZeroDecimals: true })}
                              </p>
                            </div>
                          </div>

                          <label className="flex items-start gap-3 rounded-xl border border-[#D9D5D1] bg-[#FFFFFF] p-4 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={consentAgreed}
                              onChange={e => setConsentAgreed(e.target.checked)}
                              className="mt-0.5 h-4 w-4 accent-[#501C2B] shrink-0"
                            />
                            <span className="text-[13px] leading-relaxed text-[#201E20]">
                              {REVENUE_AGREEMENT_TEXT}
                            </span>
                          </label>
                        </div>

                        <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => setStep(1)}
                            className="hm-ed-btn-secondary"
                          >
                            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                            <span>Back</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleSubmitApplication}
                            disabled={publishing}
                            className="hm-ed-btn-primary"
                          >
                            {publishing ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Submitting…
                              </>
                            ) : (
                              <>
                                <span>{user ? 'Submit for review' : 'Complete draft preview'}</span>
                                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* RIGHT: Sticky Compact Live Card Preview */}
              <div className="lg:col-span-5">
                <ExpressOnboardingPreview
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
            </div>
          </>
        )}
      </section>

      {/* Assisted Onboarding Dialog ("Prefer help setting up?") */}
      <dialog
        ref={assistedDialogRef}
        aria-labelledby="assisted-onboarding-title"
        onCancel={e => {
          e.preventDefault()
          setAssistedOpen(false)
        }}
        className="hm-modal-dialog"
      >
        <div className="p-6 sm:p-8 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-[#722F42]">
                Assisted Onboarding
              </p>
              <h1 id="assisted-onboarding-title" className="hm-ed-display mt-1 text-2xl font-bold text-[#201E20]">
                Prefer help setting up?
              </h1>
            </div>
            <button
              type="button"
              onClick={() => setAssistedOpen(false)}
              aria-label="Close assisted onboarding dialog"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E6DFDA] text-[#201E20] hover:bg-[#F3EDE6] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <p className="text-[15.5px] leading-relaxed text-[#615D60]">
            Send us your details in chat. Our team can help prepare your profile for you to review.
          </p>

          <div className="rounded-2xl border border-[#E6DFDA] bg-[#FAF7F2] p-4 space-y-2 text-[13.5px] text-[#201E20]">
            <p className="font-semibold text-[#501C2B]">Asynchronous · Account Ownership Preserved</p>
            <p>
              No phone call required. We never ask for passwords or OTP codes. Any prepared draft
              stays unsubmitted until you review and authorize it inside your Helpamart account.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Link
              to="/contact?topic=Assisted+Mentor+Setup"
              onClick={() => setAssistedOpen(false)}
              className="hm-ed-btn-primary flex-1"
            >
              <span>Send details in Contact</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <a
              href="mailto:hello@helpamart.com?subject=Assisted%20Mentor%20Onboarding"
              className="hm-ed-btn-secondary flex-1"
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
              <span>hello@helpamart.com</span>
            </a>
          </div>
        </div>
      </dialog>
    </main>
  )
}
