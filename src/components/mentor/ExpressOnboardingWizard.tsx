import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Handshake,
  Loader2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
} from 'lucide-react'
import { CATEGORIES } from '@/data/taxonomy'
import {
  EXPRESS_INTRO_TEMPLATES,
  MENTOR_SERVICE_SHOWCASE,
  QUICK_AVAILABILITY_PRESETS,
  type ShowcaseServiceType,
} from '@/data/mentorStudioPresets'
import {
  ALL_MENTORSHIP_LANGUAGES,
  LANGUAGE_BY_CODE,
  PROFICIENCY_LEVELS,
  type MentorLanguageEntry,
  type ProficiencyLevel,
} from '@/i18n/catalogue'
import { PhotoCropUpload } from '@/components/ui/PhotoCropUpload'
import CredentialUpload from '@/components/ui/CredentialUpload'
import RevenueAgreementCard from '@/components/mentor/RevenueAgreementCard'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/components/ui/Toast'
import {
  calculateRevenueSplit,
  formatInr,
  QUICK_PRICE_SUGGESTIONS_INR,
  validateSessionPriceCents,
} from '@/lib/revenue'
import type { AvailabilityRule, MentorService } from '@/types'

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const STEPS = [
  { id: 1, num: '01', label: 'Your identity' },
  { id: 2, num: '02', label: 'How you help' },
  { id: 3, num: '03', label: 'First session' },
  { id: 4, num: '04', label: 'Review & submit' },
]

export interface ExpressOnboardingWizardProps {
  preselectedCategory?: string | null
  preselectedTemplate?: ShowcaseServiceType | null
  onOpenAssistedModal: () => void
  wizardRef?: React.RefObject<HTMLDivElement | null>
}

export function ExpressOnboardingWizard({
  preselectedCategory,
  preselectedTemplate,
  onOpenAssistedModal,
  wizardRef,
}: ExpressOnboardingWizardProps) {
  const { user, mentor, loading: authLoading, saveMentorProfile } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  const startTimeRef = useRef<number>(Date.now())
  const [elapsedSec, setElapsedSec] = useState(0)

  const [step, setStep] = useState(1)
  const [saving, setSaving] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [uploadingCreds, setUploadingCreds] = useState(false)
  const [draftBannerVisible, setDraftBannerVisible] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [lastSavedAt, setLastSavedAt] = useState<string>('')

  // Step 1: Identity
  const [name, setName] = useState('')
  const [role, setRole] = useState('')
  const [linkedinUrl, setLinkedinUrl] = useState('')
  const [photoUrl, setPhotoUrl] = useState('')
  const [showPhotoTools, setShowPhotoTools] = useState(false)

  // Step 2: Expertise, languages & intro
  const [categories, setCategories] = useState<string[]>(['Career guidance'])
  const [skillsText, setSkillsText] = useState('')
  const [languageDetails, setLanguageDetails] = useState<MentorLanguageEntry[]>([
    { code: 'en', proficiency: 'native', mode: 'both' },
  ])
  const [showProficiencyDetails, setShowProficiencyDetails] = useState(false)
  const [intro, setIntro] = useState('')

  // Step 3: First session & quick availability
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('1-1-call')
  const [showAllServiceTypes, setShowAllServiceTypes] = useState(false)
  const [serviceTitle, setServiceTitle] = useState('1:1 Mentorship Call')
  const [durationMinutes, setDurationMinutes] = useState(30)
  const [priceInr, setPriceInr] = useState('299')
  const [serviceDescription, setServiceDescription] = useState(
    'Walk through career decisions, technical roadblocks, or study choices together with concrete next steps.',
  )
  const [availabilityPresetId, setAvailabilityPresetId] = useState('weekday_evenings')
  const [availabilityRules, setAvailabilityRules] = useState<AvailabilityRule[]>(
    () =>
      WEEKDAYS.map((_, idx) => ({
        weekday: idx,
        enabled: idx >= 1 && idx <= 5,
        startTime: '18:00',
        endTime: '21:00',
      })),
  )
  const [showCustomHours, setShowCustomHours] = useState(false)
  const [timezone] = useState('Asia/Kolkata')

  // Step 4: Agreement & confirmation
  const [revenueAccepted, setRevenueAccepted] = useState(false)
  const [policyAccepted, setPolicyAccepted] = useState(false)
  const [showCredentialsUpload, setShowCredentialsUpload] = useState(false)

  const hydratedRef = useRef(false)

  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsedSec(Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000)))
    }, 1000)
    return () => window.clearInterval(id)
  }, [])

  // Hydrate existing user/mentor draft once
  useEffect(() => {
    if (hydratedRef.current) return
    if (authLoading) return
    hydratedRef.current = true

    if (mentor) {
      setName(mentor.name || user?.name || '')
      setRole(mentor.role || '')
      setLinkedinUrl(mentor.linkedinUrl || '')
      setPhotoUrl(mentor.photoUrl || '')
      if (mentor.categories?.length) setCategories(mentor.categories.slice(0, 3))
      if (mentor.skills?.length) setSkillsText(mentor.skills.join(', '))
      if (mentor.languageDetails?.length) {
        setLanguageDetails(
          mentor.languageDetails.map(d => ({
            code: d.code || 'en',
            proficiency: d.proficiency || 'native',
            mode: d.mode || 'both',
          })),
        )
      } else if (mentor.languages?.length) {
        setLanguageDetails(
          mentor.languages.map(lang => {
            const found = ALL_MENTORSHIP_LANGUAGES.find(l => l.english.toLowerCase() === lang.toLowerCase() || l.code === lang)
            return {
              code: found?.code || 'en',
              proficiency: 'native' as ProficiencyLevel,
              mode: 'both' as const,
            }
          }),
        )
      }
      if (mentor.intro) setIntro(mentor.intro)
      const firstSvc = mentor.services?.[0]
      if (firstSvc) {
        setServiceTitle(firstSvc.title || '1:1 Mentorship Call')
        setDurationMinutes(firstSvc.durationMinutes || 30)
        setPriceInr(String(Math.round((firstSvc.priceCents || 29900) / 100)))
        if (firstSvc.description) setServiceDescription(firstSvc.description)
      }
      if (mentor.availability?.length) {
        const merged = WEEKDAYS.map((_, idx) => {
          const found = mentor.availability.find(r => r.weekday === idx)
          return found || { weekday: idx, enabled: false, startTime: '18:00', endTime: '21:00' }
        })
        setAvailabilityRules(merged)
      }
      if (mentor.verificationState === 'draft' && mentor.id) {
        setDraftBannerVisible(true)
      }
    } else if (user) {
      setName(user.name || '')
    }
  }, [authLoading, mentor, user])

  useEffect(() => {
    if (preselectedCategory && !mentor?.categories?.length) {
      setCategories(prev => (prev.includes(preselectedCategory) ? prev : [preselectedCategory, ...prev.slice(0, 2)]))
    }
  }, [preselectedCategory, mentor?.categories?.length])

  useEffect(() => {
    if (!preselectedTemplate) return
    setSelectedTemplateId(preselectedTemplate.id)
    setServiceTitle(preselectedTemplate.title)
    setDurationMinutes(preselectedTemplate.defaultDuration)
    setPriceInr(String(preselectedTemplate.suggestedInr))
    setServiceDescription(preselectedTemplate.description)
  }, [preselectedTemplate])

  const parsedPriceCents = useMemo(() => {
    const rupees = Number(priceInr)
    if (!Number.isFinite(rupees) || rupees <= 0) return 0
    return Math.round(rupees * 100)
  }, [priceInr])

  const priceValidation = useMemo(() => validateSessionPriceCents(parsedPriceCents), [parsedPriceCents])
  const revenueSplit = useMemo(() => calculateRevenueSplit(Math.max(4900, parsedPriceCents || 29900)), [parsedPriceCents])

  const enabledSummary = useMemo(() => {
    const enabled = availabilityRules.filter(r => r.enabled)
    if (!enabled.length) return 'No weekly days selected yet.'
    const sameTimes = enabled.every(
      r => r.startTime === enabled[0].startTime && r.endTime === enabled[0].endTime,
    )
    const dayNames = enabled.map(r => WEEKDAYS[r.weekday].slice(0, 3)).join(', ')
    if (sameTimes) {
      return `${dayNames} · ${enabled[0].startTime} – ${enabled[0].endTime} (${timezone})`
    }
    return enabled
      .map(r => `${WEEKDAYS[r.weekday].slice(0, 3)} ${r.startTime}–${r.endTime}`)
      .join(' · ') + ` (${timezone})`
  }, [availabilityRules, timezone])

  const isLockedSubmitted =
    Boolean(mentor) && ['submitted', 'under_review', 'approved', 'rejected', 'suspended'].includes(mentor?.verificationState || '')

  function toggleCategory(cat: string) {
    setErrorMsg('')
    setCategories(prev => {
      if (prev.includes(cat)) return prev.length > 1 ? prev.filter(c => c !== cat) : prev
      return prev.length >= 3 ? [...prev.slice(0, 2), cat] : [...prev, cat]
    })
  }

  function toggleLanguage(code: string) {
    setErrorMsg('')
    setLanguageDetails(prev => {
      const exists = prev.some(item => item.code === code)
      if (exists) {
        return prev.length > 1 ? prev.filter(item => item.code !== code) : prev
      }
      return [...prev, { code, proficiency: 'native', mode: 'both' }]
    })
  }

  function applyAvailabilityPreset(presetId: string) {
    setAvailabilityPresetId(presetId)
    const preset = QUICK_AVAILABILITY_PRESETS.find(p => p.id === presetId)
    if (!preset) return
    setAvailabilityRules(
      WEEKDAYS.map((_, idx) => {
        const match = preset.rules.find(r => r.weekday === idx)
        return match
          ? { ...match }
          : { weekday: idx, enabled: false, startTime: '18:00', endTime: '21:00' }
      }),
    )
  }

  function applyServiceTemplate(tpl: ShowcaseServiceType) {
    setSelectedTemplateId(tpl.id)
    setServiceTitle(tpl.title)
    setDurationMinutes(tpl.defaultDuration)
    setPriceInr(String(tpl.suggestedInr))
    setServiceDescription(tpl.description)
  }

  function buildDraftPayload(forSubmission: boolean) {
    const cleanLanguages = languageDetails.map(d => LANGUAGE_BY_CODE[d.code]?.english || 'English')
    const cleanSkills = skillsText
      .split(',')
      .map(s => s.trim())
      .filter(Boolean)
      .slice(0, 15)
    const starterService: MentorService = {
      id: mentor?.services?.[0]?.id || crypto.randomUUID(),
      title: serviceTitle.trim() || '1:1 Mentorship Call',
      description: serviceDescription.trim() || 'Focused guidance session.',
      durationMinutes,
      priceCents: parsedPriceCents || 29900,
      currency: 'INR',
      format: 'video',
      active: true,
    }
    const existingExtraServices = (mentor?.services || []).slice(1)
    const enabledAvailability = availabilityRules.filter(r => r.enabled)

    return {
      name: name.trim() || user?.name || 'Mentor',
      role: role.trim() || 'Mentor',
      linkedinUrl: linkedinUrl.trim(),
      photoUrl: photoUrl.trim(),
      categories: categories.length ? categories : ['Career guidance'],
      skills: cleanSkills,
      languages: cleanLanguages.length ? cleanLanguages : ['English'],
      languageDetails: languageDetails.length
        ? languageDetails
        : [{ code: 'en', proficiency: 'native' as ProficiencyLevel, mode: 'both' as const }],
      intro:
        intro.trim() ||
        EXPRESS_INTRO_TEMPLATES[0].build(role.trim() || 'a practicing professional', categories[0] || 'Career guidance'),
      about: mentor?.about || intro.trim(),
      services: [starterService, ...existingExtraServices],
      availability: enabledAvailability.length
        ? availabilityRules
        : WEEKDAYS.map((_, idx) => ({
            weekday: idx,
            enabled: idx >= 1 && idx <= 5,
            startTime: '18:00',
            endTime: '21:00',
          })),
      timezone,
      minNoticeHours: mentor?.minNoticeHours ?? 12,
      advanceDays: mentor?.advanceDays ?? 21,
      bufferMinutes: mentor?.bufferMinutes ?? 15,
      maxBookingsPerDay: mentor?.maxBookingsPerDay ?? 4,
      ...(forSubmission
        ? {
            reviewRequestedAt: new Date().toISOString(),
          }
        : {}),
    }
  }

  async function persistStepAndAdvance(targetStep: number) {
    setErrorMsg('')

    if (step === 1) {
      if (name.trim().length < 2) {
        setErrorMsg('Please enter your display name.')
        return
      }
      if (role.trim().length < 2) {
        setErrorMsg('Please add your role or short headline.')
        return
      }
      if (linkedinUrl.trim() && !linkedinUrl.trim().startsWith('https://')) {
        setErrorMsg('LinkedIn URL must begin with https://')
        return
      }
    }

    if (step === 2) {
      if (!categories.length) {
        setErrorMsg('Choose at least 1 area you would love to help learners with.')
        return
      }
      if (!languageDetails.length) {
        setErrorMsg('Choose at least 1 mentoring language.')
        return
      }
      if (intro.trim().length < 15) {
        setErrorMsg('Write one clear sentence (or tap a quick template above) describing how you help.')
        return
      }
    }

    if (step === 3) {
      if (serviceTitle.trim().length < 3) {
        setErrorMsg('Please enter a title for your first session.')
        return
      }
      if (!priceValidation.ok) {
        setErrorMsg(priceValidation.error || 'Please set a valid session fee (minimum ₹49).')
        return
      }
      const activeDays = availabilityRules.filter(r => r.enabled)
      if (!activeDays.length) {
        setErrorMsg('Please keep at least one active day in your schedule.')
        return
      }
      for (const r of activeDays) {
        if (r.startTime >= r.endTime) {
          setErrorMsg(`${WEEKDAYS[r.weekday]} start time must be earlier than end time.`)
          return
        }
      }
    }

    if (!user) {
      setStep(targetStep)
      return
    }

    setSaving(true)
    try {
      await saveMentorProfile(buildDraftPayload(false))
      setLastSavedAt(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }))
      setStep(targetStep)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save draft. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  async function handleSubmitForReview() {
    setErrorMsg('')
    if (!user) {
      navigate(`/login?next=${encodeURIComponent('/become-a-mentor#apply')}`)
      return
    }
    if (!priceValidation.ok) {
      setErrorMsg(priceValidation.error || 'Invalid session price.')
      setStep(3)
      return
    }
    if (!revenueAccepted || !policyAccepted) {
      setErrorMsg('Please accept both the 70/30 revenue agreement and Helpamart mentor guidelines before submitting.')
      return
    }
    if (uploadingCreds) {
      setErrorMsg('Please wait for credential upload to finish.')
      return
    }

    setSubmitting(true)
    try {
      await saveMentorProfile(buildDraftPayload(true))
      toast('Application submitted for verification review.', 'success')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not submit application. Please check all required details.')
    } finally {
      setSubmitting(false)
    }
  }

  const featuredTemplates = MENTOR_SERVICE_SHOWCASE.filter(s => s.featuredInStep3)
  const extraTemplates = MENTOR_SERVICE_SHOWCASE.filter(s => !s.featuredInStep3)

  if (isLockedSubmitted && mentor) {
    const isApproved = mentor.verificationState === 'approved' && mentor.status === 'published'
    return (
      <section ref={wizardRef} id="apply" className="bg-[#FAF8F5] py-14 sm:py-18">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-[#DCE1EC] bg-white p-7 shadow-sm sm:p-10">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#E0F4EC] px-3.5 py-1.5 text-xs font-semibold text-[#126B65]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {isApproved
                ? 'Verified & Active in Directory'
                : mentor.verificationState === 'under_review'
                  ? 'Currently under team review'
                  : 'Profile Submitted'}
            </div>

            <h2 className="mt-4 font-display text-2xl font-semibold text-[#151A24] sm:text-3xl">
              {isApproved ? 'Your Helpamart Mentor Studio is ready.' : 'Your application is with our team.'}
            </h2>

            <p className="mt-2.5 text-sm leading-relaxed text-[#4F596B] sm:text-base">
              {isApproved
                ? 'Your public mentor page is live. Open Mentor Studio to track bookings, switch profile themes, customize sections, view analytics, or download share cards.'
                : `Your application is submitted for verification review. We'll notify ${user?.email || 'your email'} once approved—your public directory link goes live only after review.`}
            </p>

            <div className="mt-6 rounded-2xl border border-[#E5E8EF] bg-[#FAF8F5] p-5 space-y-2 text-sm">
              <p className="font-semibold text-[#151A24]">{mentor.name} · {mentor.role}</p>
              <p className="text-xs text-[#5C6678]">
                First service: {mentor.services?.[0]?.title || '1:1 Session'} ({mentor.services?.[0]?.durationMinutes || 30} min · {formatInr(mentor.services?.[0]?.priceCents || 29900)})
              </p>
              <p className="text-xs text-[#5C6678]">
                Status: <strong className="uppercase">{(mentor.verificationState || 'submitted').replace('_', ' ')}</strong>
              </p>
            </div>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                to="/mentor-dashboard"
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#172B4D] px-6 text-sm font-semibold text-white hover:bg-[#1E3A68]"
              >
                Open Mentor Studio
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              {isApproved && mentor.slug && (
                <Link
                  to={`/mentor/${mentor.slug}`}
                  className="inline-flex min-h-12 items-center rounded-full border border-[#CBD3E1] bg-white px-5 text-sm font-medium text-[#151A24] hover:border-[#172B4D]"
                >
                  View live public profile
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section ref={wizardRef} id="apply" aria-labelledby="express-wizard-heading" className="bg-[#FAF8F5] py-14 sm:py-18">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#126B65]">
              Express Setup · 4 Quick Steps
            </p>
            <h2 id="express-wizard-heading" className="mt-1.5 font-display text-2xl font-semibold text-[#151A24] sm:text-3xl">
              Launch your mentor draft
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {lastSavedAt && (
              <span className="rounded-full bg-[#E0F4EC] px-3 py-1 text-xs font-medium text-[#126B65]">
                Draft saved {lastSavedAt}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE1EC] bg-white px-3 py-1 text-xs text-[#5C6678]">
              <Clock className="h-3.5 w-3.5 text-[#172B4D]" aria-hidden="true" />
              {elapsedSec < 120 ? `${elapsedSec}s` : `${Math.round(elapsedSec / 60)}m`} in studio setup
            </span>
          </div>
        </div>

        {/* Stepper bar */}
        <nav aria-label="Onboarding steps" className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {STEPS.map(s => {
            const active = s.id === step
            const done = s.id < step
            return (
              <button
                key={s.id}
                type="button"
                disabled={s.id > step && !mentor}
                onClick={() => (s.id < step || mentor) && setStep(s.id)}
                className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                  active
                    ? 'border-[#172B4D] bg-[#172B4D] text-white font-semibold'
                    : done
                      ? 'border-[#BEE3D6] bg-[#E8F5EF] text-[#126B65] font-medium hover:border-[#126B65]'
                      : 'border-[#E2E6EF] bg-white text-[#677185]'
                }`}
              >
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/15 text-[11px] font-bold">
                  {done ? <Check className="h-3 w-3" aria-hidden="true" /> : s.num}
                </span>
                <span className="truncate">{s.label}</span>
              </button>
            )
          })}
        </nav>

        {draftBannerVisible && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#CBD9F2] bg-[#EDF3FC] px-4 py-3 text-xs text-[#172B4D]">
            <span>
              <strong>Your draft is still here</strong> — pick up cleanly where you left off.
            </span>
            <button type="button" onClick={() => setDraftBannerVisible(false)} className="underline">
              Dismiss
            </button>
          </div>
        )}

        {mentor?.verificationState === 'changes_requested' && (
          <div role="alert" className="mt-4 rounded-xl border border-[#F3D19E] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
            <strong>Changes requested:</strong> Please review and refine your profile details below before resubmitting.
          </div>
        )}

        {/* Active Step Surface */}
        <div className="mt-6 rounded-3xl border border-[#DCE1EC] bg-white p-6 shadow-xs sm:p-8">
          {!user && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D4E0F5] bg-[#F4F8FF] p-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#151A24]">Sign in in seconds to save and submit your profile</p>
                <p className="text-xs text-[#525D70]">
                  You can walk through the fields first or sign in now with Email OTP or Google.
                </p>
              </div>
              <Link
                to={`/login?next=${encodeURIComponent('/become-a-mentor#apply')}`}
                className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#172B4D] px-4 text-xs font-semibold text-white hover:bg-[#1E3A68]"
              >
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Sign in to save draft
              </Link>
            </div>
          )}

          {/* STEP 01 — YOUR IDENTITY */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#126B65]">Step 01 of 04</p>
                <h3 className="mt-1 font-display text-xl font-semibold text-[#151A24] sm:text-2xl">
                  Let&apos;s get to know you.
                </h3>
                <p className="mt-1 text-sm text-[#5C6678]">
                  Just the essentials so learners recognize your experience immediately.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-[#364153]">
                  Full name *
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={e => {
                      setName(e.target.value)
                      if (errorMsg) setErrorMsg('')
                    }}
                    placeholder="e.g. Aditya Vawhal"
                    className="mt-1.5 min-h-12 w-full rounded-xl border border-[#CBD3E1] bg-white px-4 text-base text-[#151A24] sm:text-sm"
                  />
                </label>

                <label className="block text-xs font-semibold text-[#364153]">
                  Account email
                  <input
                    type="email"
                    disabled
                    value={user?.email || 'Sign in to connect email'}
                    className="mt-1.5 min-h-12 w-full rounded-xl border border-[#E2E6EF] bg-[#F6F8FB] px-4 text-base text-[#5C6678] sm:text-sm"
                  />
                </label>
              </div>

              <label className="block text-xs font-semibold text-[#364153]">
                Current role or concise headline *
                <input
                  type="text"
                  required
                  value={role}
                  onChange={e => {
                    setRole(e.target.value)
                    if (errorMsg) setErrorMsg('')
                  }}
                  placeholder="e.g. Senior Backend Engineer · Cloud Architecture"
                  className="mt-1.5 min-h-12 w-full rounded-xl border border-[#CBD3E1] bg-white px-4 text-base text-[#151A24] sm:text-sm"
                />
              </label>

              <label className="block text-xs font-semibold text-[#364153]">
                LinkedIn or portfolio link (optional — speeds up review)
                <input
                  type="url"
                  value={linkedinUrl}
                  onChange={e => {
                    setLinkedinUrl(e.target.value)
                    if (errorMsg) setErrorMsg('')
                  }}
                  placeholder="https://linkedin.com/in/yourprofile"
                  className="mt-1.5 min-h-12 w-full rounded-xl border border-[#CBD3E1] bg-white px-4 text-base text-[#151A24] sm:text-sm"
                />
              </label>

              <div className="rounded-xl border border-[#E4E8F0] bg-[#FAFBFD] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#151A24]">Profile portrait (optional now)</p>
                    <p className="text-xs text-[#5C6678]">You can add or update your photo anytime in Mentor Studio.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPhotoTools(v => !v)}
                    className="rounded-full border border-[#CBD3E1] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#172B4D] hover:border-[#172B4D]"
                  >
                    {showPhotoTools ? 'Hide photo upload' : photoUrl ? 'Change photo' : 'Upload photo'}
                  </button>
                </div>
                {showPhotoTools && (
                  <div className="mt-4">
                    <PhotoCropUpload
                      currentPhotoUrl={photoUrl || null}
                      photoInitials={(name || 'HM').slice(0, 2).toUpperCase()}
                      onPhotoUploadSuccess={url => setPhotoUrl(url)}
                      allowLocalPreviewFallback
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 02 — WHAT CAN YOU HELP WITH */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#126B65]">Step 02 of 04</p>
                <h3 className="mt-1 font-display text-xl font-semibold text-[#151A24] sm:text-2xl">
                  What would you love to guide people on?
                </h3>
                <p className="mt-1 text-sm text-[#5C6678]">
                  Pick 1–3 topics, confirm the languages you speak comfortably, and drop in one clear sentence.
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold text-[#364153]">Focus areas (select up to 3)</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {CATEGORIES.filter(c => c !== 'All').slice(0, 12).map(cat => {
                    const selected = categories.includes(cat)
                    return (
                      <button
                        key={cat}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleCategory(cat)}
                        className={`min-h-10 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                          selected
                            ? 'bg-[#172B4D] text-white'
                            : 'border border-[#DCE1EC] bg-[#FAFBFD] text-[#364153] hover:border-[#172B4D]/40'
                        }`}
                      >
                        {cat}
                      </button>
                    )
                  })}
                </div>
              </div>

              <label className="block text-xs font-semibold text-[#364153]">
                Specific skills or topics (optional, comma-separated)
                <input
                  type="text"
                  value={skillsText}
                  onChange={e => setSkillsText(e.target.value)}
                  placeholder="e.g. React, System Design, Resume Critique, Mock Interviews"
                  className="mt-1.5 min-h-12 w-full rounded-xl border border-[#CBD3E1] bg-white px-4 text-base text-[#151A24] sm:text-sm"
                />
              </label>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#364153]">Mentoring languages</p>
                  <button
                    type="button"
                    onClick={() => setShowProficiencyDetails(v => !v)}
                    className="text-xs font-medium text-[#172B4D] underline"
                  >
                    {showProficiencyDetails ? 'Hide proficiency' : 'Customize proficiency'}
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {ALL_MENTORSHIP_LANGUAGES.slice(0, 10).map(opt => {
                    const selected = languageDetails.some(d => d.code === opt.code)
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleLanguage(opt.code)}
                        className={`min-h-9 rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                          selected
                            ? 'bg-[#126B65] text-white'
                            : 'border border-[#DCE1EC] bg-white text-[#364153] hover:border-[#126B65]/40'
                        }`}
                      >
                        {opt.english}
                      </button>
                    )
                  })}
                </div>

                {showProficiencyDetails && (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {languageDetails.map((d, idx) => {
                      const langName = LANGUAGE_BY_CODE[d.code]?.english || d.code
                      return (
                        <label key={d.code} className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E6EF] p-2.5 text-xs">
                          <span className="font-semibold text-[#151A24]">{langName}</span>
                          <select
                            aria-label={`Proficiency in ${langName}`}
                            value={d.proficiency}
                            onChange={e =>
                              setLanguageDetails(prev =>
                                prev.map((item, i) => (i === idx ? { ...item, proficiency: e.target.value as ProficiencyLevel } : item)),
                              )
                            }
                            className="rounded-lg border border-[#CBD3E1] bg-white px-2.5 py-1 text-xs"
                          >
                            {PROFICIENCY_LEVELS.map(lvl => (
                              <option key={lvl.value} value={lvl.value}>{lvl.label}</option>
                            ))}
                          </select>
                        </label>
                      )
                    })}
                  </div>
                )}
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="express-intro" className="text-xs font-semibold text-[#364153]">
                    One clear sentence explaining how you help learners *
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {EXPRESS_INTRO_TEMPLATES.map(tpl => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setIntro(tpl.build(role, categories[0]))}
                        className="inline-flex items-center gap-1 rounded-full border border-[#D4E0F5] bg-[#F4F8FF] px-2.5 py-1 text-[11px] font-semibold text-[#172B4D] hover:bg-[#E7EFFC]"
                      >
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  id="express-intro"
                  aria-label="One clear sentence explaining how you help"
                  rows={3}
                  value={intro}
                  onChange={e => {
                    setIntro(e.target.value)
                    if (errorMsg) setErrorMsg('')
                  }}
                  placeholder="Tap a quick starter template above or write 1–2 sentences in your own words."
                  className="mt-2 w-full rounded-xl border border-[#CBD3E1] bg-white p-3.5 text-base text-[#151A24] sm:text-sm"
                />
              </div>
            </div>
          )}

          {/* STEP 03 — CREATE YOUR FIRST SESSION */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#126B65]">Step 03 of 04</p>
                <h3 className="mt-1 font-display text-xl font-semibold text-[#151A24] sm:text-2xl">
                  How would you like to get started?
                </h3>
                <p className="mt-1 text-sm text-[#5C6678]">
                  Start with one session format and pick quick weekly hours — you can add more anytime.
                </p>
              </div>

              <div>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {featuredTemplates.map(tpl => {
                    const active = tpl.id === selectedTemplateId
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => applyServiceTemplate(tpl)}
                        className={`rounded-2xl border p-3.5 text-left transition ${
                          active
                            ? 'border-[#172B4D] bg-[#EEF3FC] shadow-xs'
                            : 'border-[#DCE1EC] bg-white hover:border-[#172B4D]/40'
                        }`}
                      >
                        <p className="text-xs font-bold text-[#126B65]">{tpl.defaultDuration}m · ₹{tpl.suggestedInr}</p>
                        <p className="mt-1 text-sm font-semibold text-[#151A24]">{tpl.title}</p>
                      </button>
                    )
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => setShowAllServiceTypes(v => !v)}
                  className="mt-2.5 text-xs font-semibold text-[#172B4D] underline"
                >
                  {showAllServiceTypes ? 'Show fewer session formats' : 'Explore 6 more session formats'}
                </button>
                {showAllServiceTypes && (
                  <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
                    {extraTemplates.map(tpl => {
                      const active = tpl.id === selectedTemplateId
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => applyServiceTemplate(tpl)}
                          className={`rounded-xl border p-3 text-left text-xs transition ${
                            active
                              ? 'border-[#172B4D] bg-[#EEF3FC] font-semibold'
                              : 'border-[#E2E6EF] bg-[#FAFBFD] hover:border-[#172B4D]/40'
                          }`}
                        >
                          <p className="font-semibold text-[#151A24]">{tpl.title}</p>
                          <p className="mt-0.5 text-[#5C6678]">{tpl.defaultDuration}m · ₹{tpl.suggestedInr}</p>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-[#364153]">
                  Session title *
                  <input
                    type="text"
                    value={serviceTitle}
                    onChange={e => setServiceTitle(e.target.value)}
                    className="mt-1.5 min-h-12 w-full rounded-xl border border-[#CBD3E1] bg-white px-4 text-base text-[#151A24] sm:text-sm"
                  />
                </label>

                <div>
                  <p className="text-xs font-semibold text-[#364153]">Duration</p>
                  <div className="mt-1.5 grid grid-cols-4 gap-2">
                    {[15, 30, 45, 60].map(mins => (
                      <button
                        key={mins}
                        type="button"
                        aria-pressed={durationMinutes === mins}
                        onClick={() => setDurationMinutes(mins)}
                        className={`min-h-12 rounded-xl border text-xs font-semibold transition ${
                          durationMinutes === mins
                            ? 'border-[#172B4D] bg-[#172B4D] text-white'
                            : 'border-[#CBD3E1] bg-white text-[#151A24]'
                        }`}
                      >
                        {mins}m
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Transparent fee & 70/30 earnings calculator */}
              <div className="rounded-2xl border border-[#DCE1EC] bg-[#F8FAFC] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="express-price-inr" className="text-xs font-semibold text-[#364153]">
                    Price (INR) * · minimum ₹49
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_PRICE_SUGGESTIONS_INR.map(amt => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setPriceInr(String(amt))}
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                          Number(priceInr) === amt
                            ? 'bg-[#126B65] text-white'
                            : 'border border-[#CBD3E1] bg-white text-[#151A24]'
                        }`}
                      >
                        ₹{amt}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid items-center gap-3 sm:grid-cols-[180px_1fr]">
                  <input
                    id="express-price-inr"
                    aria-label="Price (INR)"
                    type="number"
                    min={49}
                    max={50000}
                    value={priceInr}
                    onChange={e => setPriceInr(e.target.value)}
                    className="min-h-12 w-full rounded-xl border border-[#CBD3E1] bg-white px-4 text-base font-semibold text-[#151A24] sm:text-sm"
                  />
                  <div className="rounded-xl bg-white px-3.5 py-2.5 text-xs text-[#4F596B] border border-[#E5E8EF]">
                    {priceValidation.ok ? (
                      <span>
                        You earn <strong className="text-[#126B65]">{formatInr(revenueSplit.mentorShareCents)}</strong> (70%) · Helpamart platform fee{' '}
                        <strong>{formatInr(revenueSplit.platformShareCents)}</strong> (30%)
                      </span>
                    ) : (
                      <span className="text-[#991B1B] font-medium">{priceValidation.error}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Quick availability presets + explicit schedule confirmation */}
              <div className="rounded-2xl border border-[#DCE1EC] bg-[#FAF8F5] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#151A24]">Weekly booking hours</p>
                    <p className="text-xs text-[#5C6678]">Pick a ready schedule or tailor exact hours below.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCustomHours(v => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#172B4D] underline"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    {showCustomHours ? 'Hide day editor' : 'Customize day hours'}
                  </button>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  {QUICK_AVAILABILITY_PRESETS.map(p => {
                    const active = availabilityPresetId === p.id && !showCustomHours
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => applyAvailabilityPreset(p.id)}
                        className={`rounded-xl border p-3 text-left transition ${
                          active
                            ? 'border-[#126B65] bg-[#E8F5EF]'
                            : 'border-[#DCE1EC] bg-white hover:border-[#126B65]/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#151A24]">{p.label}</span>
                          <span className="text-[10px] font-medium text-[#126B65]">{p.badge}</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#5C6678]">{p.summary}</p>
                      </button>
                    )
                  })}
                </div>

                {showCustomHours && (
                  <div className="grid gap-2 pt-2">
                    {availabilityRules.map((rule, idx) => (
                      <div key={rule.weekday} className="grid grid-cols-[110px_1fr_1fr] items-center gap-2 rounded-xl bg-white p-2 border border-[#E5E8EF] text-xs">
                        <label className="flex items-center gap-2 font-medium text-[#151A24]">
                          <input
                            type="checkbox"
                            checked={rule.enabled}
                            onChange={e =>
                              setAvailabilityRules(prev =>
                                prev.map((r, i) => (i === idx ? { ...r, enabled: e.target.checked } : r)),
                              )
                            }
                          />
                          {WEEKDAYS[rule.weekday].slice(0, 3)}
                        </label>
                        <input
                          type="time"
                          aria-label={`${WEEKDAYS[rule.weekday]} start time`}
                          disabled={!rule.enabled}
                          value={rule.startTime}
                          onChange={e =>
                            setAvailabilityRules(prev =>
                              prev.map((r, i) => (i === idx ? { ...r, startTime: e.target.value } : r)),
                            )
                          }
                          className="rounded-lg border border-[#CBD3E1] px-2 py-1"
                        />
                        <input
                          type="time"
                          aria-label={`${WEEKDAYS[rule.weekday]} end time`}
                          disabled={!rule.enabled}
                          value={rule.endTime}
                          onChange={e =>
                            setAvailabilityRules(prev =>
                              prev.map((r, i) => (i === idx ? { ...r, endTime: e.target.value } : r)),
                            )
                          }
                          className="rounded-lg border border-[#CBD3E1] px-2 py-1"
                        />
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2 rounded-xl bg-white px-3.5 py-2.5 text-xs text-[#151A24] border border-[#DCE1EC]">
                  <Calendar className="h-4 w-4 shrink-0 text-[#126B65]" aria-hidden="true" />
                  <span>
                    <strong>Confirmed slots preview:</strong> {enabledSummary}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* STEP 04 — REVIEW AND SUBMIT */}
          {step === 4 && (
            <div className="space-y-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#126B65]">Step 04 of 04</p>
                <h3 className="mt-1 font-display text-xl font-semibold text-[#151A24] sm:text-2xl">
                  Your mentor profile is taking shape.
                </h3>
                <p className="mt-1 text-sm text-[#5C6678]">
                  Check everything below before sending for Helpamart team verification.
                </p>
              </div>

              {/* Clean Live Card Summary */}
              <div className="rounded-2xl border border-[#DCE1EC] bg-[#FAF8F5] p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5E2DC] pb-4">
                  <div className="flex items-center gap-3 min-w-0">
                    {photoUrl ? (
                      <img src={photoUrl} alt={name} className="h-12 w-12 rounded-xl object-cover" />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E7EFFC] font-display text-base font-bold text-[#172B4D]">
                        {(name || 'HM').split(' ').map(s => s[0]).slice(0, 2).join('').toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-display text-lg font-semibold text-[#151A24]">{name}</p>
                        <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-semibold text-[#92400E]">
                          Pending review — not live yet
                        </span>
                      </div>
                      <p className="truncate text-sm text-[#4F596B]">{role}</p>
                    </div>
                  </div>
                  <button type="button" onClick={() => setStep(1)} className="text-xs font-semibold text-[#172B4D] underline">
                    Edit Step 01
                  </button>
                </div>

                <div className="space-y-1.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-[#5C6678]">Guidance &amp; Languages</span>
                    <button type="button" onClick={() => setStep(2)} className="text-xs font-semibold text-[#172B4D] underline">
                      Edit Step 02
                    </button>
                  </div>
                  <p className="text-[#151A24]">{intro}</p>
                  <p className="text-xs text-[#5C6678]">
                    Topics: {categories.join(', ')} · Languages: {languageDetails.map(l => LANGUAGE_BY_CODE[l.code]?.english || l.code).join(', ')}
                  </p>
                </div>

                <div className="border-t border-[#E5E2DC] pt-3 space-y-1.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-[#5C6678]">First Session &amp; Schedule</span>
                    <button type="button" onClick={() => setStep(3)} className="text-xs font-semibold text-[#172B4D] underline">
                      Edit Step 03
                    </button>
                  </div>
                  <p className="font-semibold text-[#151A24]">
                    {serviceTitle} · {durationMinutes} min · {formatInr(parsedPriceCents || 29900)}
                  </p>
                  <p className="text-xs text-[#5C6678]">Schedule: {enabledSummary}</p>
                </div>
              </div>

              {/* Optional credentials upload */}
              {user && (
                <div className="rounded-xl border border-[#E2E6EF] bg-white p-4">
                  <button
                    type="button"
                    onClick={() => setShowCredentialsUpload(v => !v)}
                    className="flex w-full items-center justify-between text-left text-xs font-semibold text-[#151A24]"
                  >
                    <span>Optional: attach degree, work proof, or portfolio PDF</span>
                    <span className="text-[#172B4D] underline">{showCredentialsUpload ? 'Hide' : 'Attach'}</span>
                  </button>
                  {showCredentialsUpload && (
                    <div className="mt-2">
                      <CredentialUpload owner={user.id} onBusy={setUploadingCreds} />
                    </div>
                  )}
                </div>
              )}

              <RevenueAgreementCard
                priceCents={parsedPriceCents || 29900}
                agreed={revenueAccepted}
                onAgreeChange={setRevenueAccepted}
              />

              <label className="flex items-start gap-3 rounded-xl border border-[#E2E6EF] bg-[#FAFBFD] p-4 text-xs leading-relaxed text-[#364153] cursor-pointer">
                <input
                  type="checkbox"
                  checked={policyAccepted}
                  onChange={e => setPolicyAccepted(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#172B4D]"
                />
                <span>
                  I confirm the details above are accurate and agree to Helpamart&apos;s{' '}
                  <Link to="/terms" className="underline font-semibold text-[#172B4D]">Mentor Guidelines</Link> and{' '}
                  <Link to="/privacy" className="underline font-semibold text-[#172B4D]">Privacy Policy</Link>. My profile stays private until reviewed and approved by the Helpamart team.
                </span>
              </label>
            </div>
          )}

          {errorMsg && (
            <div role="alert" className="mt-5 rounded-xl border border-[#F5C2C0] bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#991B1B]">
              {errorMsg}
            </div>
          )}

          {/* Action Footer */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#EEF1F6] pt-5">
            <div className="flex items-center gap-3">
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => setStep(s => Math.max(1, s - 1))}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#CBD3E1] bg-white px-5 text-sm font-medium text-[#151A24] hover:border-[#172B4D]"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Back
                </button>
              )}
              <button
                type="button"
                onClick={onOpenAssistedModal}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C6678] hover:text-[#172B4D] underline underline-offset-4"
              >
                <Handshake className="h-3.5 w-3.5" aria-hidden="true" />
                Prefer help setting up?
              </button>
            </div>

            {step < 4 ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => persistStepAndAdvance(step + 1)}
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#172B4D] px-7 text-sm font-semibold text-white shadow-xs transition hover:bg-[#1E3A68] disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                Save &amp; Continue
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting || uploadingCreds}
                onClick={handleSubmitForReview}
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#126B65] px-7 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0E554F] disabled:opacity-60"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ShieldCheck className="h-4 w-4" aria-hidden="true" />}
                Submit for review
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
