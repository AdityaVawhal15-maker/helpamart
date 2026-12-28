import { useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Loader2,
  Monitor,
  Plus,
  Redo2,
  Save,
  Smartphone,
  Trash2,
  Undo2,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { MentorStudioLayout } from '@/components/studio/MentorStudioLayout'
import { MentorPublicRenderer } from '@/components/mentor/MentorPublicRenderer'
import { PhotoCropUpload } from '@/components/ui/PhotoCropUpload'
import { CATEGORIES } from '@/data/taxonomy'
import { STUDIO_COVERS, STUDIO_THEMES, type StudioCoverId, type StudioThemeId } from '@/data/mentorStudioPresets'
import {
  fetchMentorStudioSummary,
  loadLocalStudioSettings,
  saveMentorStudioSettings,
  type MentorStudioSettings,
  type SessionReviewItem,
} from '@/lib/studioApi'
import { useToast } from '@/components/ui/Toast'

type EditorTab = 'identity' | 'portfolio' | 'appearance' | 'sections'

const SECTION_LABELS: Record<string, string> = {
  services: 'Sessions & Offerings',
  about: 'Background & Mentorship Approach',
  expertise: 'Focus Areas & Skills',
  projects: 'Featured Work & Projects',
  certifications: 'Education & Credentials',
  achievements: 'Selected Highlights & Writing',
  testimonials: 'Verified Learner Reflections',
  faqs: 'Mentor FAQs',
  expectations: 'What to expect in a session',
}

export default function MentorProfileEdit() {
  const { mentor, saveMentorProfile } = useAuth()
  const { toast } = useToast()

  const [tab, setTab] = useState<EditorTab>('appearance')
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop')
  const [savingCore, setSavingCore] = useState(false)
  const [savingStudio, setSavingStudio] = useState(false)

  // Core mentor identity states
  const [name, setName] = useState('')
  const [role, setRole] = useState('')
  const [company, setCompany] = useState('')
  const [locationText, setLocationText] = useState('')
  const [yearsExperience, setYearsExperience] = useState(0)
  const [linkedinUrl, setLinkedinUrl] = useState('')
  const [websiteUrl, setWebsiteUrl] = useState('')
  const [photoUrl, setPhotoUrl] = useState('')
  const [intro, setIntro] = useState('')
  const [about, setAbout] = useState('')
  const [categories, setCategories] = useState<string[]>([])
  const [skillsText, setSkillsText] = useState('')
  const [achievementsText, setAchievementsText] = useState('')

  // Studio appearance & sections with Undo/Redo
  const [settings, setSettings] = useState<MentorStudioSettings>({
    mentor_id: mentor?.id || '',
    theme_id: 'porcelain',
    cover_style: 'editorial-wave',
    section_order: Object.keys(SECTION_LABELS),
    hidden_sections: [],
    featured_service_id: null,
    projects: [],
    certifications: [],
    publications: [],
    speaking_topics: [],
    faqs: [],
    expectations: [],
    preferred_audience: '',
    announcement: { enabled: false, title: '', message: '' },
    notification_prefs: { bookingEmails: true, reminderEmails: true, reviewEmails: true },
  })
  const [historyPast, setHistoryPast] = useState<MentorStudioSettings[]>([])
  const [historyFuture, setHistoryFuture] = useState<MentorStudioSettings[]>([])
  const [reviews, setReviews] = useState<SessionReviewItem[]>([])

  // Add item temporary inputs
  const [projTitle, setProjTitle] = useState('')
  const [projSummary, setProjSummary] = useState('')
  const [certTitle, setCertTitle] = useState('')
  const [certIssuer, setCertIssuer] = useState('')
  const [faqQ, setFaqQ] = useState('')
  const [faqA, setFaqA] = useState('')
  const [expLine, setExpLine] = useState('')

  const hydratedRef = useRef(false)

  useEffect(() => {
    if (!mentor) return
    if (!hydratedRef.current) {
      hydratedRef.current = true
      setName(mentor.name || '')
      setRole(mentor.role || '')
      setCompany(mentor.company || '')
      setLocationText(mentor.location || '')
      setYearsExperience(mentor.yearsExperience || 0)
      setLinkedinUrl(mentor.linkedinUrl || '')
      setWebsiteUrl(mentor.websiteUrl || '')
      setPhotoUrl(mentor.photoUrl || '')
      setIntro(mentor.intro || '')
      setAbout(mentor.about || '')
      setCategories(mentor.categories || [])
      setSkillsText((mentor.skills || []).join(', '))
      setAchievementsText((mentor.achievements || []).join('\n'))
    }

    const local = loadLocalStudioSettings(mentor.id)
    void fetchMentorStudioSummary()
      .then(res => {
        setReviews(res.reviews || [])
        const merged = {
          ...res.settings,
          ...(res.settingsPending && local ? local : {}),
          mentor_id: mentor.id,
        }
        setSettings(merged)
      })
      .catch(() => {
        if (local) setSettings(prev => ({ ...prev, ...local, mentor_id: mentor.id }))
      })
  }, [mentor])

  function commitStudioChange(next: MentorStudioSettings) {
    setHistoryPast(prev => [...prev.slice(-14), settings])
    setHistoryFuture([])
    setSettings(next)
  }

  function handleUndo() {
    if (!historyPast.length) return
    const prev = historyPast[historyPast.length - 1]
    setHistoryPast(p => p.slice(0, -1))
    setHistoryFuture(f => [settings, ...f])
    setSettings(prev)
  }

  function handleRedo() {
    if (!historyFuture.length) return
    const next = historyFuture[0]
    setHistoryFuture(f => f.slice(1))
    setHistoryPast(p => [...p, settings])
    setSettings(next)
  }

  function moveSection(index: number, delta: -1 | 1) {
    const order = [...settings.section_order]
    const target = index + delta
    if (target < 0 || target >= order.length) return
    const tmp = order[index]
    order[index] = order[target]
    order[target] = tmp
    commitStudioChange({ ...settings, section_order: order })
  }

  function toggleSectionVisibility(key: string) {
    const hidden = new Set(settings.hidden_sections)
    if (hidden.has(key)) hidden.delete(key)
    else hidden.add(key)
    commitStudioChange({ ...settings, hidden_sections: [...hidden] })
  }

  async function handleSaveStudio() {
    if (!mentor?.id) return
    setSavingStudio(true)
    try {
      const res = await saveMentorStudioSettings({ ...settings, mentor_id: mentor.id })
      toast(
        res.migrationPending
          ? 'Saved locally in Studio preview (apply database migration for cross-device sync).'
          : 'Page appearance, section order, and portfolio saved without affecting verification.',
        'success',
      )
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to save Studio layout.', 'error')
    } finally {
      setSavingStudio(false)
    }
  }

  async function handleSaveCoreIdentity() {
    setSavingCore(true)
    try {
      await saveMentorProfile({
        name: name.trim(),
        role: role.trim(),
        company: company.trim(),
        location: locationText.trim(),
        yearsExperience,
        linkedinUrl: linkedinUrl.trim(),
        websiteUrl: websiteUrl.trim(),
        photoUrl: photoUrl.trim(),
        intro: intro.trim(),
        about: about.trim(),
        categories,
        skills: skillsText.split(',').map(s => s.trim()).filter(Boolean),
        achievements: achievementsText.split('\n').map(s => s.trim()).filter(Boolean),
      })
      toast('Identity details saved.', 'success')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update mentor identity.', 'error')
    } finally {
      setSavingCore(false)
    }
  }

  const liveMentorModel = {
    id: mentor?.id || 'preview',
    slug: mentor?.slug || 'preview',
    name: name || mentor?.name || 'Your Name',
    role: role || mentor?.role || 'Mentor Headline',
    company,
    location: locationText,
    intro: intro || mentor?.intro || 'Short mentor introduction.',
    about: about || mentor?.about || '',
    photoUrl: photoUrl || mentor?.photoUrl,
    categories,
    skills: skillsText.split(',').map(s => s.trim()).filter(Boolean),
    languages: mentor?.languages || ['English'],
    education: mentor?.education || [],
    achievements: achievementsText.split('\n').map(s => s.trim()).filter(Boolean),
    yearsExperience,
    isVerified: Boolean(mentor?.isVerified),
    services: (mentor?.services || []).map((s, idx) => ({ ...s, id: s.id || String(idx) })),
  }

  return (
    <MentorStudioLayout
      title="Profile Studio"
      subtitle="Design how your public Helpamart mentor page feels across desktop and mobile."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!historyPast.length}
            onClick={handleUndo}
            title="Undo layout change"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#CBD3E1] bg-white disabled:opacity-40"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={!historyFuture.length}
            onClick={handleRedo}
            title="Redo layout change"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#CBD3E1] bg-white disabled:opacity-40"
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={savingStudio}
            onClick={handleSaveStudio}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#172B4D] px-4 text-xs font-semibold text-white hover:bg-[#1E3A68]"
          >
            {savingStudio ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save appearance &amp; sections
          </button>
        </div>
      }
    >
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        {/* LEFT PANE: Structured Editor Tabs */}
        <div className="space-y-5 rounded-3xl border border-[#E2E6EF] bg-white p-5 sm:p-6">
          <div role="tablist" aria-label="Profile editor sections" className="flex flex-wrap gap-1.5 border-b border-[#EEF1F6] pb-3">
            {(
              [
                ['appearance', 'Themes & Cover'],
                ['sections', 'Section Order'],
                ['portfolio', 'Portfolio & FAQs'],
                ['identity', 'Identity & Bio'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                role="tab"
                type="button"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className={`min-h-9 rounded-full px-3.5 text-xs font-semibold transition ${
                  tab === k ? 'bg-[#172B4D] text-white' : 'bg-[#F4F6FA] text-[#364153] hover:bg-[#E7EFFC]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* TAB: APPEARANCE & THEMES */}
          {tab === 'appearance' && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#126B65]">Color System</p>
                <h2 className="mt-1 font-display text-lg font-semibold text-[#151A24]">Choose page palette</h2>
                <p className="text-xs text-[#5C6678]">Applies directly to your live profile without affecting verification status.</p>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {(Object.keys(STUDIO_THEMES) as StudioThemeId[]).map(tid => {
                    const th = STUDIO_THEMES[tid]
                    const selected = settings.theme_id === tid
                    return (
                      <button
                        key={tid}
                        type="button"
                        onClick={() => commitStudioChange({ ...settings, theme_id: tid })}
                        className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${
                          selected ? 'border-[#172B4D] bg-[#EEF3FC]' : 'border-[#E2E6EF] bg-white hover:border-[#172B4D]/40'
                        }`}
                      >
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
                          style={{ backgroundColor: th.pageBg, borderColor: th.border }}
                        >
                          <span className="h-4 w-4 rounded-full" style={{ backgroundColor: th.accent }} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#151A24]">{th.name}</p>
                          <p className="truncate text-[11px] text-[#5C6678]">{th.tagline}</p>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <h2 className="font-display text-base font-semibold text-[#151A24]">Header Cover Pattern</h2>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
                  {STUDIO_COVERS.map(c => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => commitStudioChange({ ...settings, cover_style: c.id as StudioCoverId })}
                      className={`rounded-xl border p-3 text-left text-xs ${
                        settings.cover_style === c.id
                          ? 'border-[#126B65] bg-[#E8F5EF] font-semibold'
                          : 'border-[#E2E6EF] bg-[#FAFBFD]'
                      }`}
                    >
                      <p className="text-[#151A24]">{c.name}</p>
                      <p className="mt-0.5 text-[10px] font-normal text-[#5C6678]">{c.description}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB: SECTION ORDER & VISIBILITY */}
          {tab === 'sections' && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#151A24]">Section Order &amp; Visibility</h2>
                <p className="text-xs text-[#5C6678]">Move sections up or down and choose what stays visible on your public page.</p>
              </div>
              <ul className="space-y-2">
                {settings.section_order.map((sec, idx) => {
                  const isHidden = settings.hidden_sections.includes(sec)
                  return (
                    <li
                      key={sec}
                      className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-xs ${
                        isHidden ? 'border-[#E5E8EF] bg-[#F7F8FA] opacity-70' : 'border-[#DCE1EC] bg-white'
                      }`}
                    >
                      <span className="font-semibold text-[#151A24]">{SECTION_LABELS[sec] || sec}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          aria-label={`Move ${SECTION_LABELS[sec] || sec} up`}
                          onClick={() => moveSection(idx, -1)}
                          className="rounded-lg border border-[#DCE1EC] p-1.5 disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === settings.section_order.length - 1}
                          aria-label={`Move ${SECTION_LABELS[sec] || sec} down`}
                          onClick={() => moveSection(idx, 1)}
                          className="rounded-lg border border-[#DCE1EC] p-1.5 disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={isHidden ? `Show ${sec}` : `Hide ${sec}`}
                          onClick={() => toggleSectionVisibility(sec)}
                          className="rounded-lg border border-[#DCE1EC] p-1.5"
                        >
                          {isHidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5 text-[#126B65]" />}
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}

          {/* TAB: PORTFOLIO & FAQS */}
          {tab === 'portfolio' && (
            <div className="space-y-6">
              {/* Preferred audience & expectations */}
              <label className="block text-xs font-semibold text-[#364153]">
                Who benefits most from booking with you (optional)
                <input
                  type="text"
                  value={settings.preferred_audience}
                  onChange={e => commitStudioChange({ ...settings, preferred_audience: e.target.value })}
                  placeholder="e.g. Final-year students, junior backend devs, first-time PMs"
                  className="mt-1.5 min-h-10 w-full rounded-xl border border-[#CBD3E1] px-3 text-xs"
                />
              </label>

              {/* Expectations checklist */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#151A24]">What learners can expect in sessions</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={expLine}
                    onChange={e => setExpLine(e.target.value)}
                    placeholder="e.g. Honest resume line-by-line review + clear 2-week plan"
                    className="min-h-10 flex-1 rounded-xl border border-[#CBD3E1] px-3 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!expLine.trim()) return
                      commitStudioChange({ ...settings, expectations: [...settings.expectations, expLine.trim()] })
                      setExpLine('')
                    }}
                    className="inline-flex min-h-10 items-center rounded-xl bg-[#172B4D] px-3.5 text-xs font-semibold text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                {settings.expectations.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between rounded-xl bg-[#FAF8F5] px-3 py-2 text-xs">
                    <span>{item}</span>
                    <button
                      type="button"
                      onClick={() =>
                        commitStudioChange({ ...settings, expectations: settings.expectations.filter((_, i) => i !== idx) })
                      }
                      className="text-[#991B1B]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Featured Projects */}
              <div className="space-y-2 border-t border-[#EEF1F6] pt-4">
                <p className="text-xs font-semibold text-[#151A24]">Featured Projects / Case Studies</p>
                <div className="grid gap-2">
                  <input
                    type="text"
                    value={projTitle}
                    onChange={e => setProjTitle(e.target.value)}
                    placeholder="Project or milestone title"
                    className="min-h-10 rounded-xl border border-[#CBD3E1] px-3 text-xs"
                  />
                  <input
                    type="text"
                    value={projSummary}
                    onChange={e => setProjSummary(e.target.value)}
                    placeholder="One-line outcome or lesson learned"
                    className="min-h-10 rounded-xl border border-[#CBD3E1] px-3 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!projTitle.trim()) return
                      commitStudioChange({
                        ...settings,
                        projects: [...settings.projects, { id: crypto.randomUUID(), title: projTitle.trim(), summary: projSummary.trim() }],
                      })
                      setProjTitle('')
                      setProjSummary('')
                    }}
                    className="inline-flex min-h-9 w-fit items-center gap-1 rounded-full border border-[#CBD3E1] px-4 text-xs font-semibold"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add project
                  </button>
                </div>
                {settings.projects.map(p => (
                  <div key={p.id} className="flex items-center justify-between rounded-xl border border-[#E5E8EF] p-3 text-xs">
                    <div>
                      <p className="font-semibold">{p.title}</p>
                      <p className="text-[#5C6678]">{p.summary}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        commitStudioChange({ ...settings, projects: settings.projects.filter(x => x.id !== p.id) })
                      }
                      className="text-[#991B1B]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Certifications */}
              <div className="space-y-2 border-t border-[#EEF1F6] pt-4">
                <p className="text-xs font-semibold text-[#151A24]">Certifications &amp; Education</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={certTitle}
                    onChange={e => setCertTitle(e.target.value)}
                    placeholder="Degree / Certificate title"
                    className="min-h-10 rounded-xl border border-[#CBD3E1] px-3 text-xs"
                  />
                  <input
                    type="text"
                    value={certIssuer}
                    onChange={e => setCertIssuer(e.target.value)}
                    placeholder="University or Organization"
                    className="min-h-10 rounded-xl border border-[#CBD3E1] px-3 text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!certTitle.trim()) return
                    commitStudioChange({
                      ...settings,
                      certifications: [...settings.certifications, { id: crypto.randomUUID(), title: certTitle.trim(), issuer: certIssuer.trim() }],
                    })
                    setCertTitle('')
                    setCertIssuer('')
                  }}
                  className="inline-flex min-h-9 items-center gap-1 rounded-full border border-[#CBD3E1] px-4 text-xs font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" /> Add credential
                </button>
                {settings.certifications.map(c => (
                  <div key={c.id} className="flex items-center justify-between rounded-xl border border-[#E5E8EF] p-3 text-xs">
                    <span><strong>{c.title}</strong> · {c.issuer}</span>
                    <button
                      type="button"
                      onClick={() =>
                        commitStudioChange({ ...settings, certifications: settings.certifications.filter(x => x.id !== c.id) })
                      }
                      className="text-[#991B1B]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Custom Mentor FAQs */}
              <div className="space-y-2 border-t border-[#EEF1F6] pt-4">
                <p className="text-xs font-semibold text-[#151A24]">Personal Mentor FAQs</p>
                <div className="grid gap-2">
                  <input
                    type="text"
                    value={faqQ}
                    onChange={e => setFaqQ(e.target.value)}
                    placeholder="Question learners often ask"
                    className="min-h-10 rounded-xl border border-[#CBD3E1] px-3 text-xs"
                  />
                  <textarea
                    rows={2}
                    value={faqA}
                    onChange={e => setFaqA(e.target.value)}
                    placeholder="Your helpful response"
                    className="rounded-xl border border-[#CBD3E1] p-3 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!faqQ.trim() || !faqA.trim()) return
                      commitStudioChange({
                        ...settings,
                        faqs: [...settings.faqs, { id: crypto.randomUUID(), question: faqQ.trim(), answer: faqA.trim() }],
                      })
                      setFaqQ('')
                      setFaqA('')
                    }}
                    className="inline-flex min-h-9 w-fit items-center gap-1 rounded-full border border-[#CBD3E1] px-4 text-xs font-semibold"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add FAQ
                  </button>
                </div>
                {settings.faqs.map(f => (
                  <div key={f.id} className="flex items-start justify-between gap-2 rounded-xl border border-[#E5E8EF] p-3 text-xs">
                    <div>
                      <p className="font-semibold">{f.question}</p>
                      <p className="text-[#5C6678]">{f.answer}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => commitStudioChange({ ...settings, faqs: settings.faqs.filter(x => x.id !== f.id) })}
                      className="text-[#991B1B]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB: CORE IDENTITY */}
          {tab === 'identity' && (
            <div className="space-y-4">
              {mentor?.verificationState === 'approved' && (
                <div className="rounded-xl border border-[#F3D19E] bg-[#FFFBEB] p-3.5 text-xs text-[#92400E]">
                  <strong>Safety notice:</strong> Saving changes to core identity fields (name, role, bio, photo, or topics) pauses live visibility briefly until re-verified by our team. Use the other tabs for instant visual updates.
                </div>
              )}

              <PhotoCropUpload
                currentPhotoUrl={photoUrl || null}
                photoInitials={(name || 'HM').slice(0, 2).toUpperCase()}
                onPhotoUploadSuccess={setPhotoUrl}
                allowLocalPreviewFallback
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-[#364153]">
                  Name
                  <input type="text" value={name} onChange={e => setName(e.target.value)} className="mt-1 min-h-10 w-full rounded-xl border border-[#CBD3E1] px-3 text-xs" />
                </label>
                <label className="block text-xs font-semibold text-[#364153]">
                  Role / Headline
                  <input type="text" value={role} onChange={e => setRole(e.target.value)} className="mt-1 min-h-10 w-full rounded-xl border border-[#CBD3E1] px-3 text-xs" />
                </label>
                <label className="block text-xs font-semibold text-[#364153]">
                  Company / Organization
                  <input type="text" value={company} onChange={e => setCompany(e.target.value)} className="mt-1 min-h-10 w-full rounded-xl border border-[#CBD3E1] px-3 text-xs" />
                </label>
                <label className="block text-xs font-semibold text-[#364153]">
                  Years experience
                  <input type="number" min={0} max={60} value={yearsExperience} onChange={e => setYearsExperience(Number(e.target.value || 0))} className="mt-1 min-h-10 w-full rounded-xl border border-[#CBD3E1] px-3 text-xs" />
                </label>
              </div>

              <label className="block text-xs font-semibold text-[#364153]">
                Short intro line
                <textarea rows={2} value={intro} onChange={e => setIntro(e.target.value)} className="mt-1 w-full rounded-xl border border-[#CBD3E1] p-3 text-xs" />
              </label>

              <label className="block text-xs font-semibold text-[#364153]">
                About your story
                <textarea rows={4} value={about} onChange={e => setAbout(e.target.value)} className="mt-1 w-full rounded-xl border border-[#CBD3E1] p-3 text-xs" />
              </label>

              <div>
                <p className="text-xs font-semibold text-[#364153]">Categories</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {CATEGORIES.filter(c => c !== 'All').slice(0, 12).map(cat => {
                    const active = categories.includes(cat)
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() =>
                          setCategories(prev => (active ? prev.filter(c => c !== cat) : [...prev, cat]))
                        }
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                          active ? 'bg-[#172B4D] text-white' : 'border border-[#CBD3E1]'
                        }`}
                      >
                        {cat}
                      </button>
                    )
                  })}
                </div>
              </div>

              <label className="block text-xs font-semibold text-[#364153]">
                Skills (comma-separated)
                <input type="text" value={skillsText} onChange={e => setSkillsText(e.target.value)} className="mt-1 min-h-10 w-full rounded-xl border border-[#CBD3E1] px-3 text-xs" />
              </label>

              <label className="block text-xs font-semibold text-[#364153]">
                Highlights &amp; Achievements (one per line)
                <textarea rows={3} value={achievementsText} onChange={e => setAchievementsText(e.target.value)} className="mt-1 w-full rounded-xl border border-[#CBD3E1] p-3 text-xs" />
              </label>

              <button
                type="button"
                disabled={savingCore}
                onClick={handleSaveCoreIdentity}
                className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#151A24] px-5 text-xs font-semibold text-white"
              >
                {savingCore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save core identity
              </button>
            </div>
          )}
        </div>

        {/* RIGHT PANE: Real-Time Desktop & Mobile Public Profile Preview */}
        <div className="xl:sticky xl:top-[88px] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E2E6EF] bg-white px-4 py-2.5">
            <span className="text-xs font-semibold text-[#151A24]">Live Profile Preview</span>
            <div className="flex items-center gap-1 rounded-full bg-[#F4F6FA] p-1">
              <button
                type="button"
                onClick={() => setPreviewDevice('desktop')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                  previewDevice === 'desktop' ? 'bg-white text-[#172B4D] shadow-xs' : 'text-[#5C6678]'
                }`}
              >
                <Monitor className="h-3.5 w-3.5" /> Desktop
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('mobile')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                  previewDevice === 'mobile' ? 'bg-white text-[#172B4D] shadow-xs' : 'text-[#5C6678]'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" /> Mobile
              </button>
            </div>
          </div>

          <div
            className={`mx-auto transition-all duration-200 ${
              previewDevice === 'mobile' ? 'max-w-[390px] rounded-[28px] border-4 border-[#151A24]/15 p-1 bg-[#151A24]/5 shadow-xl' : 'w-full'
            }`}
          >
            <MentorPublicRenderer
              mentor={liveMentorModel}
              settings={settings}
              reviews={reviews}
              previewMode={previewDevice}
            />
          </div>
        </div>
      </div>
    </MentorStudioLayout>
  )
}
