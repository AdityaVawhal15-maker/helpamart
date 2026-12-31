import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Plus, Save, X } from 'lucide-react'
import { ConciergeShell } from '@/components/concierge/ConciergeShell'
import { PortraitCropStudio } from '@/components/concierge/PortraitCropStudio'
import { ConciergeLivePreview } from '@/components/concierge/ConciergeLivePreview'
import { useToast } from '@/components/ui/Toast'
import {
  fetchConciergeDetail,
  postConciergeAction,
  type ConciergeApprovalState,
  type ConciergePortraitCrop,
} from '@/lib/conciergeApi'
import { DISCOVERY_AREAS } from '@/data/taxonomy'
import { ALL_MENTORSHIP_LANGUAGES } from '@/i18n/catalogue'

const DEFAULT_TOPICS = ['Business', 'Startups', 'Personal Growth', 'Decision-Making', 'Philosophy']

export default function ConciergeEditorPage() {
  const { mentorId } = useParams<{ mentorId?: string }>()
  const isEditing = Boolean(mentorId)
  const navigate = useNavigate()
  const { toast } = useToast()

  const [loading, setLoading] = useState(isEditing)
  const [saving, setSaving] = useState(false)
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false)

  // Form State
  const [name, setName] = useState('')
  const [role, setRole] = useState('')
  const [company, setCompany] = useState('')
  const [location, setLocation] = useState('New Delhi')
  const [yearsExperience, setYearsExperience] = useState('')
  const [slug, setSlug] = useState('')
  const [linkedinUrl, setLinkedinUrl] = useState('')
  const [websiteUrl, setWebsiteUrl] = useState('')

  const [intro, setIntro] = useState('')
  const [about, setAbout] = useState('')
  const [categories, setCategories] = useState<string[]>(['Business & Entrepreneurship'])
  const [skills, setSkills] = useState<string[]>(DEFAULT_TOPICS)
  const [customSkill, setCustomSkill] = useState('')
  const [educationText, setEducationText] = useState('')
  const [companiesText, setCompaniesText] = useState('')
  const [achievementsText, setAchievementsText] = useState('')

  const [languages, setLanguages] = useState<string[]>(['English', 'Hindi'])
  const [timezone, setTimezone] = useState('Asia/Kolkata')
  const [complimentaryEnabled, setComplimentaryEnabled] = useState(true)
  const [availabilityMode, setAvailabilityMode] = useState<'weekly_confirmed' | 'recurring'>('weekly_confirmed')
  const [offerings, setOfferings] = useState<Array<{
    id?: string
    title: string
    description: string
    durationMinutes: number
    priceRupees: number
  }>>([
    {
      title: '1:1 Executive Guidance & Strategy Conversation',
      description: 'A focused, honest 30-minute conversation covering decisions, startups, personal growth, and clarity.',
      durationMinutes: 30,
      priceRupees: 0,
    },
  ])
  const [discussionTopics, setDiscussionTopics] = useState<string[]>(DEFAULT_TOPICS)
  const [customTopic, setCustomTopic] = useState('')
  const [prepInstructions, setPrepInstructions] = useState(
    'What is the main question or decision you would like to discuss?',
  )

  const primaryOffering = offerings[0] || {
    title: '1:1 Executive Guidance & Strategy Conversation',
    description: '',
    durationMinutes: 30,
    priceRupees: 0,
  }

  const [bufferMinutes, setBufferMinutes] = useState(0)
  const [minNoticeHours, setMinNoticeHours] = useState(4)
  const [maxBookingsPerDay, setMaxBookingsPerDay] = useState(4)
  const [defaultScheduleLabel, setDefaultScheduleLabel] = useState('Sat & Sun · 11:00 AM – 1:00 PM IST')

  const [notificationEmail, setNotificationEmail] = useState('')
  const [internalNotes, setInternalNotes] = useState('')
  const [approvalState, setApprovalState] = useState<ConciergeApprovalState>('pending_approval')

  const [currentPhotoUrl, setCurrentPhotoUrl] = useState<string | null>(null)
  const [portraitCrop, setPortraitCrop] = useState<ConciergePortraitCrop>({
    zoom: 1.05,
    offsetX: 0,
    offsetY: 0,
    backdrop: '#F1D1BB',
    shape: 'circle',
  })
  const [processedPortrait, setProcessedPortrait] = useState<{
    croppedDataUrl: string | null
    originalDataUrl: string | null
    previewUrl: string | null
  }>({ croppedDataUrl: null, originalDataUrl: null, previewUrl: null })

  useEffect(() => {
    if (!mentorId) return
    let active = true
    setLoading(true)
    fetchConciergeDetail(mentorId)
      .then(detail => {
        if (!active) return
        const m = detail.mentor
        setName(m.name || '')
        setRole(m.role || '')
        setCompany(m.company || '')
        setLocation(m.location || 'India')
        setYearsExperience(m.years_experience != null ? String(m.years_experience) : '')
        setSlug(m.slug || '')
        setLinkedinUrl(m.linkedin_url || '')
        setWebsiteUrl(m.website_url || '')
        setIntro(m.intro || '')
        setAbout(m.about || '')
        setCategories(m.categories || [])
        setSkills(m.skills || [])
        setEducationText((m.education || []).join('\n'))
        setCompaniesText((m.companies || []).join('\n'))
        setAchievementsText((m.achievements || []).join('\n'))
        setLanguages(m.languages?.length ? m.languages : ['English'])
        setTimezone(m.timezone || 'Asia/Kolkata')
        setComplimentaryEnabled(m.complimentary_enabled === true)
        setAvailabilityMode(
          m.availability_confirmation_mode === 'recurring' ? 'recurring' : 'weekly_confirmed',
        )
        setBufferMinutes(m.buffer_minutes ?? 0)
        setMinNoticeHours(m.min_notice_hours ?? 4)
        setMaxBookingsPerDay(m.max_bookings_per_day ?? 4)
        setCurrentPhotoUrl(m.photo_url || null)

        if (Array.isArray(m.services) && m.services.length > 0) {
          const first = m.services[0]
          setOfferings(
            m.services.map(s => ({
              id: s.id,
              title: s.title || '',
              description: s.description || '',
              durationMinutes: s.duration_minutes || 30,
              priceRupees: s.is_complimentary ? 0 : Math.round((s.price_cents || 0) / 100),
            })),
          )
          setDiscussionTopics(first.discussion_topics?.length ? first.discussion_topics : m.skills || DEFAULT_TOPICS)
          setPrepInstructions(first.preparation_instructions || '')
        }
        if (detail.conciergeMeta) {
          setNotificationEmail(detail.conciergeMeta.notificationEmail || '')
          setInternalNotes(detail.conciergeMeta.internalNotes || '')
          setApprovalState(detail.conciergeMeta.profileApprovalState || 'pending_approval')
          if (detail.conciergeMeta.portraitCrop) setPortraitCrop(detail.conciergeMeta.portraitCrop)
          if (detail.conciergeMeta.preferences?.defaultScheduleLabel) {
            setDefaultScheduleLabel(String(detail.conciergeMeta.preferences.defaultScheduleLabel))
          }
        }
      })
      .catch(err => {
        toast(err?.message || 'Could not load mentor editor.', 'error')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [mentorId])

  const liveMentorPreview = useMemo(() => {
    const mappedServices = offerings.map((o, idx) => {
      const pCents = complimentaryEnabled ? 0 : Math.max(49, o.priceRupees || 49) * 100
      return {
        id: o.id || `preview-svc-${idx}`,
        title: o.title || '1:1 Guidance Session',
        description: o.description,
        durationMinutes: o.durationMinutes,
        priceCents: pCents,
        currency: 'INR',
        format: 'online',
        isComplimentary: complimentaryEnabled,
        discussionTopics,
        preparationInstructions: prepInstructions || null,
      }
    })
    const priceCents = mappedServices.length
      ? Math.min(...mappedServices.map(s => s.priceCents))
      : complimentaryEnabled
        ? 0
        : 4900
    return {
      id: mentorId || 'concierge-draft-preview',
      slug: slug || 'concierge-preview',
      name,
      role,
      company,
      location,
      intro,
      about,
      photoUrl: processedPortrait.previewUrl || currentPhotoUrl,
      languages,
      categories,
      skills,
      startingPriceCents: priceCents,
      services: mappedServices,
    }
  }, [
    mentorId,
    slug,
    name,
    role,
    company,
    location,
    intro,
    about,
    processedPortrait.previewUrl,
    currentPhotoUrl,
    languages,
    categories,
    skills,
    complimentaryEnabled,
    offerings,
    discussionTopics,
    prepInstructions,
  ])

  function addChip(raw: string, list: string[], setter: (next: string[]) => void, clearInput: () => void) {
    const parts = raw
      .split(',')
      .map(s => s.trim())
      .filter(Boolean)
    if (!parts.length) return
    const next = [...list]
    for (const p of parts) {
      if (!next.some(existing => existing.toLowerCase() === p.toLowerCase())) {
        next.push(p)
      }
    }
    setter(next.slice(0, 20))
    clearInput()
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (saving) return
    if (!name.trim() || !role.trim() || !intro.trim()) {
      toast('Mentor name, headline role, and short intro are required.', 'error')
      return
    }
    setSaving(true)
    try {
      const servicesPayload = offerings
        .map(o => ({
          ...(o.id ? { id: o.id } : {}),
          title: o.title.trim() || '1:1 Guidance Session',
          description: o.description.trim(),
          durationMinutes: o.durationMinutes,
          priceCents: complimentaryEnabled ? 0 : Math.max(49, o.priceRupees || 49) * 100,
          currency: 'INR',
          format: 'online',
          active: true,
          isComplimentary: complimentaryEnabled,
          discussionTopics,
          preparationInstructions: prepInstructions.trim() || null,
        }))
        .filter(s => s.title.length > 0)

      const payload = {
        ...(isEditing ? { mentorId } : {}),
        slug: slug.trim() || undefined,
        name: name.trim(),
        role: role.trim(),
        company: company.trim(),
        location: location.trim() || 'India',
        yearsExperience: yearsExperience ? Number(yearsExperience) : null,
        linkedinUrl: linkedinUrl.trim() || null,
        websiteUrl: websiteUrl.trim() || null,
        intro: intro.trim(),
        about: about.trim() || intro.trim(),
        categories,
        skills,
        education: educationText.split(/\r?\n/).map(s => s.trim()).filter(Boolean),
        companies: companiesText.split(/\r?\n/).map(s => s.trim()).filter(Boolean),
        achievements: achievementsText.split(/\r?\n/).map(s => s.trim()).filter(Boolean),
        languages,
        timezone,
        complimentaryEnabled,
        availabilityConfirmationMode: availabilityMode,
        bufferMinutes,
        minNoticeHours,
        maxBookingsPerDay,
        availabilityPreview:
          availabilityMode === 'weekly_confirmed' ? 'Weekly confirmed' : defaultScheduleLabel.slice(0, 32),
        services: servicesPayload,
        notificationEmail: notificationEmail.trim().toLowerCase() || null,
        internalNotes: internalNotes.trim() || null,
        portraitCrop,
        ...(processedPortrait.croppedDataUrl ? { croppedPhotoDataUrl: processedPortrait.croppedDataUrl } : {}),
        ...(processedPortrait.originalDataUrl ? { originalPhotoDataUrl: processedPortrait.originalDataUrl } : {}),
        preferences: { defaultScheduleLabel },
      }

      const res = await postConciergeAction(isEditing ? 'update' : 'create', payload)
      const targetId = res?.mentorId || mentorId
      toast(
        isEditing
          ? 'Concierge mentor profile updated.'
          : 'Draft mentor workspace created — review and plan weekly dates next.',
        'success',
      )
      navigate(`/admin/mentor-concierge/${targetId}`)
    } catch (err: any) {
      toast(err?.message || 'Could not save mentor profile.', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <ConciergeShell
      eyebrow={isEditing ? 'Edit Concierge Profile' : 'New Executive Mentor'}
      title={isEditing ? `Refine ${name || 'Mentor'}’s profile.` : 'Craft an executive mentor draft.'}
      subtitle="Draft profiles stay invisible to learners until the mentor reviews and you click Publish."
      backTo={{
        label: isEditing ? 'Back to mentor workspace' : 'All Concierge mentors',
        to: isEditing ? `/admin/mentor-concierge/${mentorId}` : '/admin/mentor-concierge',
      }}
      actions={
        <button
          type="button"
          onClick={() => setMobilePreviewOpen(v => !v)}
          className="lg:hidden hmc-btn-soft !min-h-[40px] !text-xs"
        >
          {mobilePreviewOpen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          {mobilePreviewOpen ? 'Hide Preview' : 'Live Preview'}
        </button>
      }
    >
      {loading ? (
        <div className="py-16 flex items-center justify-center text-[#501C2B]">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* LEFT 58% (~7 cols): Structured Concierge Form */}
          <div className="lg:col-span-7 space-y-6 min-w-0">
            {/* Section A: Identity & Experience */}
            <section className="hmc-card p-5 sm:p-6 space-y-4">
              <h2 className="hmc-display text-lg font-bold text-[#201E20]">A · Identity &amp; Credentials</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="hmc-name" className="block text-xs font-semibold text-[#615D60] mb-1.5">
                    Full name *
                  </label>
                  <input
                    id="hmc-name"
                    className="hmc-field"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="e.g. Executive Mentor"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="hmc-role" className="block text-xs font-semibold text-[#615D60] mb-1.5">
                    Primary role / headline *
                  </label>
                  <input
                    id="hmc-role"
                    className="hmc-field"
                    value={role}
                    onChange={e => setRole(e.target.value)}
                    placeholder="e.g. Chief Operating Officer"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="hmc-company" className="block text-xs font-semibold text-[#615D60] mb-1.5">
                    Organization / company
                  </label>
                  <input
                    id="hmc-company"
                    className="hmc-field"
                    value={company}
                    onChange={e => setCompany(e.target.value)}
                    placeholder="e.g. Leading Education Org"
                  />
                </div>
                <div>
                  <label htmlFor="hmc-location" className="block text-xs font-semibold text-[#615D60] mb-1.5">
                    Location
                  </label>
                  <input
                    id="hmc-location"
                    className="hmc-field"
                    value={location}
                    onChange={e => setLocation(e.target.value)}
                    placeholder="New Delhi"
                  />
                </div>
                <div>
                  <label htmlFor="hmc-exp" className="block text-xs font-semibold text-[#615D60] mb-1.5">
                    Years experience
                  </label>
                  <input
                    id="hmc-exp"
                    type="number"
                    min="0"
                    max="60"
                    className="hmc-field"
                    value={yearsExperience}
                    onChange={e => setYearsExperience(e.target.value)}
                    placeholder="13"
                  />
                </div>
                <div>
                  <label htmlFor="hmc-slug" className="block text-xs font-semibold text-[#615D60] mb-1.5">
                    Custom URL slug
                  </label>
                  <input
                    id="hmc-slug"
                    className="hmc-field"
                    value={slug}
                    onChange={e => setSlug(e.target.value)}
                    placeholder="auto-generated-from-name"
                  />
                </div>
                <div>
                  <label htmlFor="hmc-linkedin" className="block text-xs font-semibold text-[#615D60] mb-1.5">
                    LinkedIn HTTPS URL
                  </label>
                  <input
                    id="hmc-linkedin"
                    type="url"
                    className="hmc-field"
                    value={linkedinUrl}
                    onChange={e => setLinkedinUrl(e.target.value)}
                    placeholder="https://www.linkedin.com/in/..."
                  />
                </div>
                <div>
                  <label htmlFor="hmc-website" className="block text-xs font-semibold text-[#615D60] mb-1.5">
                    Website / portfolio HTTPS URL
                  </label>
                  <input
                    id="hmc-website"
                    type="url"
                    className="hmc-field"
                    value={websiteUrl}
                    onChange={e => setWebsiteUrl(e.target.value)}
                    placeholder="https://..."
                  />
                </div>
              </div>
            </section>

            {/* Section B: Editorial Story, Expertise & Portrait */}
            <section className="hmc-card p-5 sm:p-6 space-y-4">
              <h2 className="hmc-display text-lg font-bold text-[#201E20]">B · Story, Expertise &amp; Portrait</h2>

              <div>
                <label htmlFor="hmc-intro" className="block text-xs font-semibold text-[#615D60] mb-1.5">
                  Card summary / mentoring thesis * <span className="font-normal">(shown on cards)</span>
                </label>
                <textarea
                  id="hmc-intro"
                  rows={2}
                  maxLength={320}
                  className="hmc-field !min-h-[76px] py-2.5"
                  value={intro}
                  onChange={e => setIntro(e.target.value)}
                  placeholder="Concise statement about how this mentor helps learners think clearly and grow..."
                  required
                />
              </div>

              <div>
                <label htmlFor="hmc-about" className="block text-xs font-semibold text-[#615D60] mb-1.5">
                  Full biography &amp; background * <span className="font-normal">(shown on profile)</span>
                </label>
                <textarea
                  id="hmc-about"
                  rows={4}
                  maxLength={3000}
                  className="hmc-field !min-h-[120px] py-2.5"
                  value={about}
                  onChange={e => setAbout(e.target.value)}
                  placeholder="Share leadership track record, education highlights, and what kinds of conversations excite this mentor..."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="hmc-edu" className="block text-xs font-semibold text-[#615D60] mb-1">
                    Education (one per line)
                  </label>
                  <textarea
                    id="hmc-edu"
                    rows={3}
                    className="hmc-field !min-h-[82px] text-xs py-2"
                    value={educationText}
                    onChange={e => setEducationText(e.target.value)}
                    placeholder="IIT-BHU Gold Medalist"
                  />
                </div>
                <div>
                  <label htmlFor="hmc-companies" className="block text-xs font-semibold text-[#615D60] mb-1">
                    Organizations (one per line)
                  </label>
                  <textarea
                    id="hmc-companies"
                    rows={3}
                    className="hmc-field !min-h-[82px] text-xs py-2"
                    value={companiesText}
                    onChange={e => setCompaniesText(e.target.value)}
                    placeholder="Chief Operating Officer"
                  />
                </div>
                <div>
                  <label htmlFor="hmc-ach" className="block text-xs font-semibold text-[#615D60] mb-1">
                    Highlights (one per line)
                  </label>
                  <textarea
                    id="hmc-ach"
                    rows={3}
                    className="hmc-field !min-h-[82px] text-xs py-2"
                    value={achievementsText}
                    onChange={e => setAchievementsText(e.target.value)}
                    placeholder="13+ years scaling teams"
                  />
                </div>
              </div>

              {/* Discovery Categories */}
              <div>
                <p className="text-xs font-semibold text-[#615D60] mb-2">Discovery areas</p>
                <div className="flex flex-wrap gap-1.5">
                  {DISCOVERY_AREAS.map(area => {
                    const active = categories.includes(area.title)
                    return (
                      <button
                        key={area.id}
                        type="button"
                        onClick={() =>
                          setCategories(prev =>
                            prev.includes(area.title)
                              ? prev.filter(x => x !== area.title)
                              : [...prev, area.title],
                          )
                        }
                        className={`rounded-full px-3 py-1 text-xs font-semibold border cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#501C2B] text-[#FAF7F2] border-[#501C2B]'
                            : 'bg-[#FAF7F2] text-[#615D60] border-[#E5DDD5]'
                        }`}
                      >
                        {area.title}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Expertise Skills */}
              <div>
                <label htmlFor="hmc-skill-input" className="block text-xs font-semibold text-[#615D60] mb-1.5">
                  Expertise tags
                </label>
                <div className="flex gap-2 mb-2">
                  <input
                    id="hmc-skill-input"
                    className="hmc-field"
                    value={customSkill}
                    onChange={e => setCustomSkill(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        addChip(customSkill, skills, setSkills, () => setCustomSkill(''))
                      }
                    }}
                    placeholder="Add tag (e.g. Decision-Making, Philosophy)"
                  />
                  <button
                    type="button"
                    onClick={() => addChip(customSkill, skills, setSkills, () => setCustomSkill(''))}
                    className="hmc-btn-soft shrink-0"
                  >
                    <Plus className="w-4 h-4" /> Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {skills.map(s => (
                    <span
                      key={s}
                      className="inline-flex items-center gap-1 rounded-full bg-[#F3EDE6] border border-[#E2D5C8] px-3 py-1 text-xs font-semibold text-[#30121C]"
                    >
                      {s}
                      <button
                        type="button"
                        onClick={() => setSkills(prev => prev.filter(x => x !== s))}
                        aria-label={`Remove ${s}`}
                        className="hover:text-[#991B1B] cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <PortraitCropStudio
                mentorName={name}
                currentPhotoUrl={currentPhotoUrl}
                value={portraitCrop}
                onChange={setPortraitCrop}
                onProcessedChange={setProcessedPortrait}
              />
            </section>

            {/* Section C: Session Offering & Complimentary Configuration */}
            <section className="hmc-card p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="hmc-display text-lg font-bold text-[#201E20]">C · Session Format &amp; Booking Flow</h2>
                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#501C2B] cursor-pointer bg-[#FAF7F2] border border-[#E5DDD5] rounded-full px-3.5 py-1.5">
                  <input
                    type="checkbox"
                    checked={complimentaryEnabled}
                    onChange={e => {
                      setComplimentaryEnabled(e.target.checked)
                      if (e.target.checked) {
                        setOfferings(prev => prev.map(item => ({ ...item, priceRupees: 0 })))
                      }
                    }}
                    className="accent-[#501C2B] w-4 h-4"
                  />
                  Complimentary Sessions (₹0 Concierge)
                </label>
              </div>

              <div className="space-y-3">
                {offerings.map((item, idx) => (
                  <div
                    key={item.id || `offering-${idx}`}
                    className="rounded-2xl border border-[#E5DDD5] bg-[#FAF7F2]/60 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#501C2B]">
                        Offering {String(idx + 1).padStart(2, '0')}
                      </span>
                      {offerings.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setOfferings(prev => prev.filter((_, i) => i !== idx))}
                          className="text-xs font-semibold text-[#991B1B] hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor={`hmc-svc-title-${idx}`} className="block text-xs font-semibold text-[#615D60] mb-1.5">
                          Session title
                        </label>
                        <input
                          id={`hmc-svc-title-${idx}`}
                          className="hmc-field"
                          value={item.title}
                          onChange={e =>
                            setOfferings(prev =>
                              prev.map((row, i) => (i === idx ? { ...row, title: e.target.value } : row)),
                            )
                          }
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label htmlFor={`hmc-duration-${idx}`} className="block text-xs font-semibold text-[#615D60] mb-1.5">
                            Duration (min)
                          </label>
                          <select
                            id={`hmc-duration-${idx}`}
                            className="hmc-field"
                            value={item.durationMinutes}
                            onChange={e =>
                              setOfferings(prev =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, durationMinutes: Number(e.target.value) } : row,
                                ),
                              )
                            }
                          >
                            {[15, 30, 45, 60, 90].map(m => (
                              <option key={m} value={m}>
                                {m} min
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label htmlFor={`hmc-price-${idx}`} className="block text-xs font-semibold text-[#615D60] mb-1.5">
                            Fee (INR)
                          </label>
                          <input
                            id={`hmc-price-${idx}`}
                            type="number"
                            min={complimentaryEnabled ? 0 : 49}
                            disabled={complimentaryEnabled}
                            className="hmc-field disabled:bg-[#F3EDE6] disabled:text-[#501C2B] font-semibold"
                            value={complimentaryEnabled ? 0 : item.priceRupees}
                            onChange={e =>
                              setOfferings(prev =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, priceRupees: Number(e.target.value) } : row,
                                ),
                              )
                            }
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <label htmlFor={`hmc-svc-desc-${idx}`} className="block text-xs font-semibold text-[#615D60] mb-1.5">
                        Session description
                      </label>
                      <textarea
                        id={`hmc-svc-desc-${idx}`}
                        rows={2}
                        className="hmc-field !min-h-[68px] py-2"
                        value={item.description}
                        onChange={e =>
                          setOfferings(prev =>
                            prev.map((row, i) => (i === idx ? { ...row, description: e.target.value } : row)),
                          )
                        }
                      />
                    </div>
                  </div>
                ))}

                {offerings.length < 6 && (
                  <button
                    type="button"
                    onClick={() =>
                      setOfferings(prev => [
                        ...prev,
                        {
                          title: '',
                          description: '',
                          durationMinutes: primaryOffering.durationMinutes || 30,
                          priceRupees: complimentaryEnabled ? 0 : primaryOffering.priceRupees,
                        },
                      ])
                    }
                    className="hmc-btn-soft !min-h-[38px] !text-xs"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Add another offering under shared calendar
                  </button>
                )}
              </div>

              <div>
                <label htmlFor="hmc-topic-input" className="block text-xs font-semibold text-[#615D60] mb-1.5">
                  Booking step topic choices (shown as selectable pills during learner booking)
                </label>
                <div className="flex gap-2 mb-2">
                  <input
                    id="hmc-topic-input"
                    className="hmc-field"
                    value={customTopic}
                    onChange={e => setCustomTopic(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        addChip(customTopic, discussionTopics, setDiscussionTopics, () => setCustomTopic(''))
                      }
                    }}
                    placeholder="Add topic pill..."
                  />
                  <button
                    type="button"
                    onClick={() =>
                      addChip(customTopic, discussionTopics, setDiscussionTopics, () => setCustomTopic(''))
                    }
                    className="hmc-btn-soft shrink-0"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {discussionTopics.map(t => (
                    <span
                      key={t}
                      className="inline-flex items-center gap-1 rounded-full bg-[#FAF7F2] border border-[#E5DDD5] px-3 py-1 text-xs font-semibold"
                    >
                      {t}
                      <button
                        type="button"
                        onClick={() => setDiscussionTopics(prev => prev.filter(x => x !== t))}
                        aria-label={`Remove topic ${t}`}
                        className="hover:text-[#991B1B] cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="hmc-prep" className="block text-xs font-semibold text-[#615D60] mb-1.5">
                  Preparation question shown to learners before confirming
                </label>
                <input
                  id="hmc-prep"
                  className="hmc-field"
                  value={prepInstructions}
                  onChange={e => setPrepInstructions(e.target.value)}
                />
              </div>

              <div>
                <p className="text-xs font-semibold text-[#615D60] mb-2">Spoken / mentorship languages</p>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_MENTORSHIP_LANGUAGES.slice(0, 10).map(l => {
                    const active = languages.includes(l.english)
                    return (
                      <button
                        key={l.code}
                        type="button"
                        onClick={() =>
                          setLanguages(prev =>
                            prev.includes(l.english)
                              ? prev.length > 1
                                ? prev.filter(x => x !== l.english)
                                : prev
                              : [...prev, l.english],
                          )
                        }
                        className={`rounded-full px-3 py-1 text-xs font-semibold border cursor-pointer ${
                          active
                            ? 'bg-[#501C2B] text-[#FAF7F2] border-[#501C2B]'
                            : 'bg-white text-[#615D60] border-[#E5DDD5]'
                        }`}
                      >
                        {l.english}
                      </button>
                    )
                  })}
                </div>
              </div>
            </section>

            {/* Section D: Weekly Confirmation & Private Notification Settings */}
            <section className="hmc-card p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="hmc-display text-lg font-bold text-[#201E20]">
                  D · Scheduling Rules &amp; Private Concierge Inbox
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#F3EDE6] px-3 py-1 text-[11px] font-bold text-[#501C2B]">
                  <Lock className="w-3 h-3" aria-hidden="true" /> Admin Private
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="hmc-avail-mode" className="block text-xs font-semibold text-[#615D60] mb-1.5">
                    Availability confirmation policy
                  </label>
                  <select
                    id="hmc-avail-mode"
                    className="hmc-field"
                    value={availabilityMode}
                    onChange={e =>
                      setAvailabilityMode(
                        e.target.value === 'recurring' ? 'recurring' : 'weekly_confirmed',
                      )
                    }
                  >
                    <option value="weekly_confirmed">
                      Weekly Confirmed Only (Recommended for executives)
                    </option>
                    <option value="recurring">Standard Recurring Weekly</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="hmc-tz" className="block text-xs font-semibold text-[#615D60] mb-1.5">
                    Canonical timezone
                  </label>
                  <select
                    id="hmc-tz"
                    className="hmc-field"
                    value={timezone}
                    onChange={e => setTimezone(e.target.value)}
                  >
                    <option value="Asia/Kolkata">Asia/Kolkata (IST · UTC+05:30)</option>
                    <option value="UTC">UTC</option>
                    <option value="Asia/Singapore">Asia/Singapore</option>
                    <option value="Europe/London">Europe/London</option>
                    <option value="America/New_York">America/New_York</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="hmc-private-email" className="block text-xs font-semibold text-[#501C2B] mb-1.5">
                    Private notification &amp; claim email (never public)
                  </label>
                  <input
                    id="hmc-private-email"
                    type="email"
                    className="hmc-field"
                    value={notificationEmail}
                    onChange={e => setNotificationEmail(e.target.value)}
                    placeholder="mentor@example.com"
                  />
                </div>

                <div>
                  <label htmlFor="hmc-pref-window" className="block text-xs font-semibold text-[#615D60] mb-1.5">
                    Preferred weekend window reference
                  </label>
                  <input
                    id="hmc-pref-window"
                    className="hmc-field"
                    value={defaultScheduleLabel}
                    onChange={e => setDefaultScheduleLabel(e.target.value)}
                    placeholder="Sat & Sun · 11:00 AM – 1:00 PM IST"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="hmc-buffer" className="block text-xs font-semibold text-[#615D60] mb-1">
                    Gap buffer (min)
                  </label>
                  <input
                    id="hmc-buffer"
                    type="number"
                    min="0"
                    max="60"
                    className="hmc-field"
                    value={bufferMinutes}
                    onChange={e => setBufferMinutes(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label htmlFor="hmc-notice" className="block text-xs font-semibold text-[#615D60] mb-1">
                    Min notice (hours)
                  </label>
                  <input
                    id="hmc-notice"
                    type="number"
                    min="0"
                    max="168"
                    className="hmc-field"
                    value={minNoticeHours}
                    onChange={e => setMinNoticeHours(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label htmlFor="hmc-dailycap" className="block text-xs font-semibold text-[#615D60] mb-1">
                    Max bookings / day
                  </label>
                  <input
                    id="hmc-dailycap"
                    type="number"
                    min="1"
                    max="20"
                    className="hmc-field"
                    value={maxBookingsPerDay}
                    onChange={e => setMaxBookingsPerDay(Number(e.target.value))}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="hmc-internal-notes" className="block text-xs font-semibold text-[#615D60] mb-1.5">
                  Internal Concierge coordination notes (admin-only)
                </label>
                <textarea
                  id="hmc-internal-notes"
                  rows={2}
                  className="hmc-field !min-h-[68px] py-2"
                  value={internalNotes}
                  onChange={e => setInternalNotes(e.target.value)}
                  placeholder="Preferred channel for weekly confirmations, assistant contact, travel dates..."
                />
              </div>
            </section>

            {/* Primary Save Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <p className="text-xs text-[#615D60]">
                Saves safely without publishing publicly or emailing the mentor yet.
              </p>
              <button type="submit" disabled={saving} className="hmc-cta-pill">
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>{saving ? 'Saving draft…' : isEditing ? 'Save Concierge Changes' : 'Create Private Draft Workspace'}</span>
                <span className="hmc-cta-dot" aria-hidden="true">
                  <ArrowRight />
                </span>
              </button>
            </div>
          </div>

          {/* RIGHT 42% (~5 cols): Sticky Live Multi-Surface Preview */}
          <aside className={`lg:col-span-5 lg:sticky lg:top-24 min-w-0 ${mobilePreviewOpen ? 'block' : 'hidden lg:block'}`}>
            <ConciergeLivePreview
              mentor={liveMentorPreview}
              portraitCrop={portraitCrop}
              approvalState={approvalState}
              notificationEmail={notificationEmail}
              weeklyMode={availabilityMode === 'weekly_confirmed'}
              complimentary={complimentaryEnabled}
            />
          </aside>
        </form>
      )}
    </ConciergeShell>
  )
}
