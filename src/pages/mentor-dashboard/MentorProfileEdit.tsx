import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Palette,
  Plus,
  Share2,
  Sparkles,
  User,
  X,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/components/ui/Toast'
import { PhotoCropUpload } from '@/components/ui/PhotoCropUpload'
import {
  MentorshipLanguageSelector,
  mentorLangEntriesToStringArray,
  parseMentorLanguageEntries,
} from '@/components/ui/MentorshipLanguageSelector'
import { MentorStudioShell } from '@/components/mentor-redesign/MentorStudioShell'
import { MentorPoster } from '@/components/mentor-redesign/MentorPoster'
import { MentorHorizontalCard } from '@/components/mentor-redesign/MentorHorizontalCard'
import {
  PORTRAIT_PALETTES,
  isSafeHttpsUrl,
  pickPortraitPalette,
  readPortraitDisplayPrefs,
  savePortraitDisplayPrefs,
  type PortraitFocalPreset,
} from '@/components/mentor-redesign/mentorPresentation'
import { buildQrMatrix } from '@/lib/qrEncoder'
import { CATEGORIES } from '@/data/taxonomy'
import { getMentorProfile, updateMentorProfile } from '@/lib/mentor'
import { supabase } from '@/lib/supabase'
import type { Mentor } from '@/types'

type EditorSection = 'profile' | 'appearance' | 'share'
type PreviewSurface = 'poster' | 'horizontal' | 'mobile'

export default function MentorProfileEdit() {
  const { user, mentor, refresh, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { toast } = useToast()

  const sectionParam = searchParams.get('section')
  const activeSection: EditorSection =
    sectionParam === 'appearance' ? 'appearance' : sectionParam === 'share' ? 'share' : 'profile'

  const [saving, setSaving] = useState(false)
  const [profileLoading, setProfileLoading] = useState(true)
  const [previewSurface, setPreviewSurface] = useState<PreviewSurface>('poster')
  const [skillDraft, setSkillDraft] = useState('')
  const [copiedUrl, setCopiedUrl] = useState(false)
  const [dirty, setDirty] = useState(false)

  const [focalPreset, setFocalPreset] = useState<PortraitFocalPreset>(() =>
    readPortraitDisplayPrefs(mentor?.id).focal,
  )

  const [form, setForm] = useState({
    fullName: mentor?.name ?? '',
    roleTitle: mentor?.role ?? '',
    company: mentor?.company ?? '',
    location: mentor?.location ?? '',
    intro: mentor?.intro ?? '',
    about: mentor?.about ?? '',
    linkedinUrl: mentor?.linkedinUrl ?? '',
    websiteUrl: mentor?.websiteUrl ?? '',
    photoUrl: mentor?.photoUrl ?? '',
    yearsExperience: mentor?.yearsExperience ?? 0,
    categories: mentor?.categories ?? ([] as string[]),
    skills: mentor?.skills ?? ([] as string[]),
    languageEntries: parseMentorLanguageEntries(mentor?.languageDetails, mentor?.languages ?? ['English']),
  })

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      navigate('/login?next=/mentor-dashboard/profile')
      return
    }
    if (!mentor) {
      navigate('/become-a-mentor')
      return
    }

    let mounted = true
    setProfileLoading(true)
    getMentorProfile(mentor.id)
      .then(profile => {
        if (!mounted || !profile) return
        setForm({
          fullName: profile.name || mentor.name || '',
          roleTitle: profile.role || '',
          company: profile.company || '',
          location: profile.location || '',
          intro: profile.intro || '',
          about: profile.about || '',
          linkedinUrl: profile.linkedinUrl || '',
          websiteUrl: profile.websiteUrl || '',
          photoUrl: profile.photoUrl || '',
          yearsExperience: profile.yearsExperience ?? 0,
          categories: Array.isArray(profile.categories) ? profile.categories : [],
          skills: Array.isArray(mentor.skills) ? mentor.skills : [],
          languageEntries: parseMentorLanguageEntries(
            profile.languageDetails,
            profile.languages ?? ['English'],
          ),
        })
        setDirty(false)
      })
      .finally(() => {
        if (mounted) setProfileLoading(false)
      })

    return () => {
      mounted = false
    }
  }, [user, mentor?.id, authLoading, navigate])

  function setSection(sec: EditorSection) {
    if (sec === 'profile') setSearchParams({}, { replace: true })
    else setSearchParams({ section: sec }, { replace: true })
  }

  function patchForm<K extends keyof typeof form>(key: K, val: (typeof form)[K]) {
    setForm(prev => ({ ...prev, [key]: val }))
    setDirty(true)
  }

  function toggleCategory(cat: string) {
    setDirty(true)
    setForm(prev => ({
      ...prev,
      categories: prev.categories.includes(cat)
        ? prev.categories.filter(c => c !== cat)
        : prev.categories.length < 6
          ? [...prev.categories, cat]
          : prev.categories,
    }))
  }

  function addSkill() {
    const clean = skillDraft.trim()
    if (!clean) return
    if (form.skills.includes(clean)) {
      setSkillDraft('')
      return
    }
    patchForm('skills', [...form.skills, clean].slice(0, 10))
    setSkillDraft('')
  }

  async function updateFocal(next: PortraitFocalPreset) {
    setFocalPreset(next)
    if (mentor?.id) {
      savePortraitDisplayPrefs(mentor.id, { focal: next })
    }
    await supabase.auth.updateUser({ data: { portrait_focal: next } }).catch(() => null)
    toast('Portrait focal framing updated.', 'success')
  }

  async function handleSave() {
    if (!mentor) return
    if (!form.fullName.trim() || !form.roleTitle.trim() || !form.about.trim()) {
      toast('Name, current role, and About story are required.', 'error')
      return
    }
    if (!isSafeHttpsUrl(form.linkedinUrl.trim()) || !isSafeHttpsUrl(form.websiteUrl.trim())) {
      toast('LinkedIn and Website links must begin with https://', 'error')
      return
    }
    if (form.languageEntries.length === 0) {
      toast('Select at least one mentorship language.', 'error')
      return
    }

    setSaving(true)
    try {
      await updateMentorProfile(mentor.id, {
        name: form.fullName.trim(),
        role: form.roleTitle.trim(),
        company: form.company.trim(),
        location: form.location.trim(),
        intro: form.intro.trim(),
        about: form.about.trim(),
        photoUrl: form.photoUrl.trim(),
        categories: form.categories,
        yearsExperience: Number(form.yearsExperience) || 0,
        linkedinUrl: form.linkedinUrl.trim() || null,
        websiteUrl: form.websiteUrl.trim() || null,
        languages: mentorLangEntriesToStringArray(form.languageEntries),
        languageDetails: form.languageEntries,
      })

      await supabase
        .from('hm_mentors')
        .update({ skills: form.skills })
        .eq('id', mentor.id)
        .eq('user_id', user?.id || '')

      await refresh()
      setDirty(false)
      toast('Public mentor profile updated.', 'success')
    } catch (err: any) {
      toast(err?.message || 'Unable to save profile updates.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const publicUrl = `${typeof window !== 'undefined' ? window.location.origin : 'https://helpamart.com'}/mentor/${mentor?.slug || ''}`
  const qrMatrix = useMemo(() => buildQrMatrix(publicUrl), [publicUrl])

  async function handleCopyShareUrl() {
    try {
      await navigator.clipboard.writeText(publicUrl)
      setCopiedUrl(true)
      toast('Public profile URL copied.', 'success')
      setTimeout(() => setCopiedUrl(false), 1800)
    } catch {
      toast('Unable to copy automatically.', 'error')
    }
  }

  async function handleNativeShare() {
    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        await navigator.share({
          title: `${form.fullName || mentor?.name} on Helpamart`,
          text: form.intro || 'Connect with me for 1:1 mentorship on Helpamart.',
          url: publicUrl,
        })
        return
      } catch {
        // user dismissed share
      }
    }
    await handleCopyShareUrl()
  }

  function handleDownloadShareCard() {
    if (!mentor) return
    const palette = pickPortraitPalette(mentor.slug || mentor.id)
    const canvas = document.createElement('canvas')
    canvas.width = 1080
    canvas.height = 1350
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.fillStyle = '#501C2B'
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    // Warm Ivory editorial poster inner sheet
    ctx.fillStyle = '#FAF7F2'
    ctx.beginPath()
    ctx.roundRect(64, 64, 952, 1222, 42)
    ctx.fill()

    // Pastel backdrop header
    ctx.fillStyle = palette.bg
    ctx.beginPath()
    ctx.roundRect(108, 108, 864, 420, 32)
    ctx.fill()

    // Initials monogram in poster sheet
    ctx.fillStyle = '#501C2B'
    ctx.font = '700 132px Manrope, sans-serif'
    ctx.textAlign = 'center'
    const initials = (form.fullName || 'HM')
      .split(/\s+/)
      .map(s => s[0] || '')
      .join('')
      .slice(0, 2)
      .toUpperCase()
    ctx.fillText(initials, 540, 360)

    // Mentor Name & Role
    ctx.textAlign = 'left'
    ctx.fillStyle = '#201E20'
    ctx.font = '700 58px Manrope, sans-serif'
    ctx.fillText((form.fullName || mentor.name).slice(0, 32), 116, 620)

    ctx.fillStyle = '#615D60'
    ctx.font = '500 32px Inter, sans-serif'
    const roleLine = `${form.roleTitle || 'Mentor'}${form.company ? ` · ${form.company}` : ''}`
    ctx.fillText(roleLine.slice(0, 48), 116, 676)

    // Editorial summary line
    ctx.fillStyle = '#201E20'
    ctx.font = '400 28px Inter, sans-serif'
    const introClean = (form.intro || '1:1 Guidance & Career Conversations on Helpamart').slice(0, 74)
    ctx.fillText(introClean, 116, 760)

    // QR Code block on bottom-right
    const qrBox = 240
    const qSize = qrMatrix.length
    const cell = qrBox / qSize
    const qx = 720
    const qy = 950
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(qx - 18, qy - 18, qrBox + 36, qrBox + 36)
    ctx.fillStyle = '#201E20'
    for (let r = 0; r < qSize; r += 1) {
      for (let c = 0; c < qSize; c += 1) {
        if (qrMatrix[r][c]) {
          ctx.fillRect(qx + c * cell, qy + r * cell, Math.ceil(cell), Math.ceil(cell))
        }
      }
    }

    // Helpamart wordmark bottom-left
    ctx.fillStyle = '#501C2B'
    ctx.font = '700 34px Manrope, sans-serif'
    ctx.fillText('HELPAMART MENTOR', 116, 1130)
    ctx.fillStyle = '#615D60'
    ctx.font = '400 24px Inter, sans-serif'
    ctx.fillText(`helpamart.com/mentor/${mentor.slug}`, 116, 1175)

    const link = document.createElement('a')
    link.download = `${mentor.slug || 'helpamart-mentor'}-share-card.png`
    link.href = canvas.toDataURL('image/png')
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    toast('Downloadable PNG Share Card exported.', 'success')
  }

  if (authLoading || !user || !mentor) return null

  const previewMentor: Mentor = {
    ...mentor,
    name: form.fullName || mentor.name,
    role: form.roleTitle || mentor.role,
    company: form.company,
    location: form.location,
    intro: form.intro,
    about: form.about,
    photoUrl: form.photoUrl || mentor.photoUrl,
    categories: form.categories,
    skills: form.skills,
    languages: mentorLangEntriesToStringArray(form.languageEntries),
    languageDetails: form.languageEntries,
    yearsExperience: Number(form.yearsExperience) || 0,
  }

  const palette = pickPortraitPalette(mentor.slug || mentor.id)

  return (
    <MentorStudioShell
      mentor={mentor}
      title="Public Profile Studio"
      summaryLine="Fine-tune your bio, portrait focal framing, and downloadable QR Share Card with live card previews."
    >
      <div className="space-y-5">
        {/* Section Switcher & Unsaved Indicator */}
        <div className="rounded-[22px] border border-[#E6DFDA] bg-[#FFFFFF] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Profile studio tabs">
            {[
              { id: 'profile', label: 'Bio & Expertise', icon: <User className="h-4 w-4" /> },
              { id: 'appearance', label: 'Appearance & Framing', icon: <Palette className="h-4 w-4" /> },
              { id: 'share', label: 'Share & QR Card', icon: <Share2 className="h-4 w-4" /> },
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeSection === tab.id}
                onClick={() => setSection(tab.id as EditorSection)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-[13px] font-semibold cursor-pointer transition-colors ${
                  activeSection === tab.id
                    ? 'bg-[#501C2B] text-[#FAF7F2]'
                    : 'bg-[#FAF7F2] text-[#615D60] hover:text-[#201E20]'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            {dirty && (
              <span className="text-[12px] font-semibold text-[#501C2B] bg-[#F3EDE6] px-3 py-1 rounded-full">
                Unsaved edits
              </span>
            )}
            <button
              type="button"
              disabled={saving || profileLoading}
              onClick={handleSave}
              className="hm-ed-btn-primary !min-h-[42px]"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </div>

        {/* Split-Screen Editor + Live Preview */}
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_410px] gap-6 items-start">
          {/* Left Editor Column */}
          <div className="space-y-5">
            {activeSection === 'profile' && (
              <>
                <section className="rounded-[24px] border border-[#E6DFDA] bg-[#FFFFFF] p-5 sm:p-7 space-y-5">
                  <h2 className="font-display text-[19px] font-bold text-[#201E20]">
                    Core Identity & Story
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="space-y-1.5 text-[13px] font-medium text-[#201E20]">
                      <span>Full Name</span>
                      <input
                        type="text"
                        value={form.fullName}
                        onChange={e => patchForm('fullName', e.target.value)}
                        className="hm-ed-input"
                      />
                    </label>
                    <label className="space-y-1.5 text-[13px] font-medium text-[#201E20]">
                      <span>Role / Title</span>
                      <input
                        type="text"
                        value={form.roleTitle}
                        onChange={e => patchForm('roleTitle', e.target.value)}
                        className="hm-ed-input"
                      />
                    </label>
                    <label className="space-y-1.5 text-[13px] font-medium text-[#201E20]">
                      <span>Company / Practice</span>
                      <input
                        type="text"
                        value={form.company}
                        onChange={e => patchForm('company', e.target.value)}
                        className="hm-ed-input"
                      />
                    </label>
                    <label className="space-y-1.5 text-[13px] font-medium text-[#201E20]">
                      <span>City / Country</span>
                      <input
                        type="text"
                        value={form.location}
                        onChange={e => patchForm('location', e.target.value)}
                        className="hm-ed-input"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1.5 text-[13px] font-medium text-[#201E20]">
                    <span>One-line Guidance Focus (shown on discovery cards)</span>
                    <input
                      type="text"
                      value={form.intro}
                      onChange={e => patchForm('intro', e.target.value)}
                      placeholder="Helping early engineers break into backend and product architecture."
                      className="hm-ed-input"
                    />
                  </label>

                  <label className="block space-y-1.5 text-[13px] font-medium text-[#201E20]">
                    <span>Your Journey & How You Mentor</span>
                    <textarea
                      rows={5}
                      value={form.about}
                      onChange={e => patchForm('about', e.target.value)}
                      className="hm-ed-input"
                    />
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <label className="space-y-1.5 text-[13px] font-medium text-[#201E20]">
                      <span>Years Experience</span>
                      <input
                        type="number"
                        min={0}
                        max={60}
                        value={form.yearsExperience}
                        onChange={e => patchForm('yearsExperience', Number(e.target.value || 0))}
                        className="hm-ed-input tabular-nums"
                      />
                    </label>
                    <label className="space-y-1.5 text-[13px] font-medium text-[#201E20]">
                      <span>LinkedIn URL (https://)</span>
                      <input
                        type="url"
                        value={form.linkedinUrl}
                        onChange={e => patchForm('linkedinUrl', e.target.value)}
                        placeholder="https://linkedin.com/in/…"
                        className="hm-ed-input"
                      />
                    </label>
                    <label className="space-y-1.5 text-[13px] font-medium text-[#201E20]">
                      <span>Website / Portfolio</span>
                      <input
                        type="url"
                        value={form.websiteUrl}
                        onChange={e => patchForm('websiteUrl', e.target.value)}
                        placeholder="https://…"
                        className="hm-ed-input"
                      />
                    </label>
                  </div>
                </section>

                <section className="rounded-[24px] border border-[#E6DFDA] bg-[#FFFFFF] p-5 sm:p-7 space-y-5">
                  <div>
                    <h2 className="font-display text-[19px] font-bold text-[#201E20]">
                      Topics & Languages
                    </h2>
                    <p className="text-[13px] text-[#615D60]">
                      Choose up to 6 discovery topics and crisp 2–3 word focus skills shown on cards.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {CATEGORIES.map(cat => {
                      const active = form.categories.includes(cat)
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => toggleCategory(cat)}
                          className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium cursor-pointer transition-colors border ${
                            active
                              ? 'bg-[#501C2B] text-[#FAF7F2] border-[#501C2B]'
                              : 'bg-[#FAF7F2] text-[#201E20] border-[#E6DFDA] hover:border-[#501C2B]/40'
                          }`}
                        >
                          {cat}
                        </button>
                      )
                    })}
                  </div>

                  <div className="space-y-2.5">
                    <p className="text-[13px] font-medium text-[#201E20]">Card Highlight Skills</p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={skillDraft}
                        onChange={e => setSkillDraft(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            addSkill()
                          }
                        }}
                        placeholder="Add skill e.g. System Design"
                        className="hm-ed-input !min-h-[42px]"
                      />
                      <button type="button" onClick={addSkill} className="hm-ed-btn-secondary !min-h-[42px]">
                        <Plus className="h-4 w-4" />
                        Add
                      </button>
                    </div>
                    {form.skills.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {form.skills.map(skill => (
                          <span
                            key={skill}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF7F2] border border-[#E6DFDA] px-3 py-1 text-[12.5px] font-medium text-[#201E20]"
                          >
                            {skill}
                            <button
                              type="button"
                              aria-label={`Remove ${skill}`}
                              onClick={() =>
                                patchForm(
                                  'skills',
                                  form.skills.filter(s => s !== skill),
                                )
                              }
                              className="text-[#615D60] hover:text-[#501C2B] cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-[#E6DFDA]">
                    <MentorshipLanguageSelector
                      value={form.languageEntries}
                      onChange={next => patchForm('languageEntries', next)}
                    />
                  </div>
                </section>
              </>
            )}

            {activeSection === 'appearance' && (
              <section className="rounded-[24px] border border-[#E6DFDA] bg-[#FFFFFF] p-5 sm:p-7 space-y-6">
                <div>
                  <h2 className="font-display text-[19px] font-bold text-[#201E20]">
                    Portrait Framing & Editorial Backdrop
                  </h2>
                  <p className="text-[13.5px] text-[#615D60] mt-1">
                    Upload a crisp portrait (vertical PNG/JPG or transparent cutout). Wide landscape banners or small social thumbnails automatically display an editorial monogram poster so portraits always look composed.
                  </p>
                </div>

                <PhotoCropUpload
                  currentPhotoUrl={form.photoUrl || null}
                  photoInitials={(form.fullName || mentor.name || 'HM').slice(0, 2).toUpperCase()}
                  onPhotoUploadSuccess={url => patchForm('photoUrl', url)}
                  allowLocalPreviewFallback
                />

                <div className="space-y-3 pt-4 border-t border-[#E6DFDA]">
                  <p className="text-[13px] font-semibold text-[#201E20]">
                    Non-destructive Portrait Focal Positioning
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {(
                      [
                        { id: 'headroom', label: 'Headroom Safe', desc: 'Preserves hair & top breathing room' },
                        { id: 'centered', label: 'Centered Frame', desc: 'Balances shoulders and backdrop' },
                        { id: 'closeup', label: 'Portrait Close-up', desc: 'Anchors upper face framing' },
                      ] as const
                    ).map(opt => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => void updateFocal(opt.id)}
                        className={`text-left rounded-2xl border p-4 cursor-pointer transition-colors ${
                          focalPreset === opt.id
                            ? 'border-[#501C2B] bg-[#FAF7F2]'
                            : 'border-[#E6DFDA] bg-[#FFFFFF] hover:border-[#501C2B]/40'
                        }`}
                      >
                        <p className="font-display text-[14.5px] font-bold text-[#201E20]">{opt.label}</p>
                        <p className="text-[12px] text-[#615D60] mt-0.5">{opt.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5 pt-4 border-t border-[#E6DFDA]">
                  <p className="text-[13px] font-semibold text-[#201E20]">
                    Assigned Poster Palette ({palette.name})
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    {PORTRAIT_PALETTES.map(p => (
                      <div
                        key={p.id}
                        className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-medium ${
                          p.id === palette.id
                            ? 'border-[#501C2B] text-[#501C2B] font-semibold'
                            : 'border-[#E6DFDA] text-[#615D60]'
                        }`}
                      >
                        <span className="h-3.5 w-3.5 rounded-full" style={{ background: p.bg }} />
                        {p.name}
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {activeSection === 'share' && (
              <section className="rounded-[24px] border border-[#E6DFDA] bg-[#FFFFFF] p-5 sm:p-7 space-y-6">
                <div>
                  <h2 className="font-display text-[19px] font-bold text-[#201E20]">
                    Share Your Public Mentor Page
                  </h2>
                  <p className="text-[13.5px] text-[#615D60] mt-1">
                    Share directly via URL, QR code on slides/resumes, or export your editorial PNG Share Card.
                  </p>
                </div>

                <div className="rounded-2xl border border-[#E6DFDA] bg-[#FAF7F2] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span className="font-mono text-[13px] text-[#201E20] truncate">{publicUrl}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button type="button" onClick={handleCopyShareUrl} className="hm-ed-btn-secondary !min-h-[40px]">
                      {copiedUrl ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      {copiedUrl ? 'Copied' : 'Copy'}
                    </button>
                    <button type="button" onClick={handleNativeShare} className="hm-ed-btn-primary !min-h-[40px]">
                      <Share2 className="h-4 w-4" />
                      Share
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-6 items-center rounded-2xl border border-[#E6DFDA] p-5">
                  <div className="rounded-2xl bg-[#FFFFFF] border border-[#E6DFDA] p-4 flex items-center justify-center">
                    <svg
                      viewBox={`0 0 ${qrMatrix.length} ${qrMatrix.length}`}
                      className="h-36 w-36"
                      role="img"
                      aria-label={`QR code linking to ${publicUrl}`}
                    >
                      <rect width={qrMatrix.length} height={qrMatrix.length} fill="#FFFFFF" />
                      {qrMatrix.map((row, r) =>
                        row.map((dark, c) =>
                          dark ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#201E20" /> : null,
                        ),
                      )}
                    </svg>
                  </div>

                  <div className="space-y-3">
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF7F2] border border-[#E6DFDA] px-3 py-1 text-[11.5px] font-semibold text-[#501C2B]">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      Editorial PNG Poster (1080×1350)
                    </div>
                    <h3 className="font-display text-[18px] font-bold text-[#201E20]">
                      LinkedIn & Instagram Story Share Card
                    </h3>
                    <p className="text-[13.5px] text-[#615D60]">
                      Automatically renders your monogram portrait palette, guidance tagline, and scannable QR code in crisp PNG format.
                    </p>
                    <div className="flex flex-wrap gap-2.5 pt-1">
                      <button type="button" onClick={handleDownloadShareCard} className="hm-ed-btn-primary !min-h-[42px]">
                        <Download className="h-4 w-4" aria-hidden="true" />
                        Download Share Card PNG
                      </button>
                      <a
                        href={`/mentor/${mentor.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hm-ed-btn-secondary !min-h-[42px]"
                      >
                        Open Public Profile
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </div>
              </section>
            )}
          </div>

          {/* Right Sticky Live Preview Column */}
          <aside className="xl:sticky xl:top-6 rounded-[24px] border border-[#E6DFDA] bg-[#FAF7F2] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[15px] font-bold text-[#201E20]">Live Card Preview</h2>
              <div className="inline-flex rounded-xl border border-[#E6DFDA] bg-[#FFFFFF] p-0.5 text-[11.5px] font-semibold">
                {(
                  [
                    { id: 'poster', label: 'Poster' },
                    { id: 'horizontal', label: 'Discovery' },
                    { id: 'mobile', label: 'Mobile' },
                  ] as const
                ).map(mode => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setPreviewSurface(mode.id)}
                    className={`rounded-lg px-2.5 py-1 cursor-pointer ${
                      previewSurface === mode.id
                        ? 'bg-[#501C2B] text-[#FAF7F2]'
                        : 'text-[#615D60]'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pointer-events-none select-none flex justify-center">
              {previewSurface === 'poster' && (
                <div className="w-full max-w-[330px]">
                  <MentorPoster mentor={previewMentor} previewMode />
                </div>
              )}

              {previewSurface === 'horizontal' && (
                <div className="w-full">
                  <MentorHorizontalCard mentor={previewMentor} previewMode />
                </div>
              )}

              {previewSurface === 'mobile' && (
                <div className="w-[300px] rounded-[28px] border-[6px] border-[#201E20] bg-[#FAF7F2] p-3 shadow-md">
                  <MentorPoster mentor={previewMentor} previewMode />
                </div>
              )}
            </div>

            <p className="text-[12px] text-[#615D60] text-center">
              Preview mirrors Meet Our Mentors & Find a Mentor in real time.
            </p>
          </aside>
        </div>
      </div>
    </MentorStudioShell>
  )
}
