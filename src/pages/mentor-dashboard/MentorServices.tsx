import { useEffect, useState } from 'react'
import { Archive, Check, CopyPlus, Plus, Search, Sparkles, Star } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { MentorStudioLayout } from '@/components/studio/MentorStudioLayout'
import { getMentorServices, updateMentorServices } from '@/lib/mentor'
import { MENTOR_SERVICE_SHOWCASE } from '@/data/mentorStudioPresets'
import { calculateRevenueSplit, formatInr, QUICK_PRICE_SUGGESTIONS_INR, validateSessionPriceCents } from '@/lib/revenue'
import { fetchMentorStudioSummary, saveMentorStudioSettings, type MentorStudioSettings } from '@/lib/studioApi'
import { useToast } from '@/components/ui/Toast'
import type { MentorService } from '@/types'

export default function MentorServices() {
  const { mentor } = useAuth()
  const { toast } = useToast()

  const [services, setServices] = useState<MentorService[]>([])
  const [studioSettings, setStudioSettings] = useState<MentorStudioSettings | null>(null)
  const [search, setSearch] = useState('')
  const [showTemplates, setShowTemplates] = useState(false)
  const [showEditor, setShowEditor] = useState(false)
  const [saving, setSaving] = useState(false)

  // Editor fields
  const [editId, setEditId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [durationMinutes, setDurationMinutes] = useState(30)
  const [priceInr, setPriceInr] = useState('299')
  const [prepNotes, setPrepNotes] = useState('')

  useEffect(() => {
    if (!mentor?.id) return
    void getMentorServices(mentor.id).then(list => setServices(list || mentor.services || []))
    void fetchMentorStudioSummary().then(s => setStudioSettings(s.settings)).catch(() => null)
  }, [mentor?.id, mentor?.services])

  function openNew(preset?: (typeof MENTOR_SERVICE_SHOWCASE)[number]) {
    setEditId(null)
    setTitle(preset?.title || '')
    setDescription(preset?.description || '')
    setDurationMinutes(preset?.defaultDuration || 30)
    setPriceInr(String(preset?.suggestedInr || 299))
    setPrepNotes('')
    setShowTemplates(false)
    setShowEditor(true)
  }

  function openEdit(svc: MentorService) {
    setEditId(svc.id || null)
    setTitle(svc.title)
    setDescription(svc.description || '')
    setDurationMinutes(svc.durationMinutes || 30)
    setPriceInr(String(Math.round((svc.priceCents || 29900) / 100)))
    setPrepNotes('')
    setShowEditor(true)
  }

  async function persistList(nextList: MentorService[], message: string) {
    if (!mentor?.id) return
    setSaving(true)
    try {
      const ok = await updateMentorServices(mentor.id, nextList)
      if (!ok) {
        toast('Could not update services cleanly.', 'error')
        return
      }
      setServices(nextList)
      toast(message, 'success')
    } finally {
      setSaving(false)
    }
  }

  async function handleSaveService(e: React.FormEvent) {
    e.preventDefault()
    const priceCents = Math.round(Number(priceInr) * 100)
    const val = validateSessionPriceCents(priceCents)
    if (!val.ok) {
      toast(val.error || 'Price must be at least ₹49.', 'error')
      return
    }
    if (title.trim().length < 3) {
      toast('Service title must be at least 3 characters.', 'error')
      return
    }

    const fullDesc = prepNotes.trim()
      ? `${(description.trim() || 'Focused 1:1 mentoring session via Google Meet.')}\n\nPrep note: ${prepNotes.trim()}`
      : description.trim() || 'Focused 1:1 mentoring session via Google Meet.'

    const item: MentorService = {
      id: editId || crypto.randomUUID(),
      title: title.trim(),
      description: fullDesc,
      durationMinutes,
      priceCents,
      currency: 'INR',
      format: 'video',
      active: true,
    }

    const next = editId ? services.map(s => (s.id === editId ? item : s)) : [...services, item]
    await persistList(next, editId ? 'Service updated.' : 'New service added.')
    setShowEditor(false)
  }

  async function handleDuplicate(svc: MentorService) {
    const copy: MentorService = {
      ...svc,
      id: crypto.randomUUID(),
      title: `${svc.title} (Copy)`,
      active: true,
    }
    await persistList([...services, copy], 'Service duplicated.')
  }

  async function handleToggleActive(svc: MentorService) {
    const activeCount = services.filter(s => s.active !== false).length
    if (svc.active !== false && activeCount <= 1) {
      toast('Keep at least one active service so learners can book you.', 'info')
      return
    }
    const next = services.map(s => (s.id === svc.id ? { ...s, active: s.active === false } : s))
    await persistList(next, svc.active === false ? 'Service reactivated.' : 'Service paused (historical bookings kept intact).')
  }

  async function handleFeatureService(serviceId: string) {
    if (!studioSettings) return
    const next: MentorStudioSettings = {
      ...studioSettings,
      featured_service_id: studioSettings.featured_service_id === serviceId ? null : serviceId,
    }
    setStudioSettings(next)
    await saveMentorStudioSettings(next)
    toast('Featured service updated on your profile.', 'success')
  }

  const filtered = services.filter(s =>
    `${s.title} ${s.description || ''}`.toLowerCase().includes(search.trim().toLowerCase()),
  )
  const previewPriceCents = Math.max(4900, Math.round(Number(priceInr || 299) * 100))
  const split = calculateRevenueSplit(previewPriceCents)

  return (
    <MentorStudioLayout
      title="Services & Offerings"
      subtitle="Create focused 1:1 sessions, mock interviews, or reviews. Set fair fees in INR (minimum ₹49) with a transparent 70/30 split."
      actions={
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowTemplates(v => !v)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#CBD3E1] bg-white px-3.5 text-xs font-semibold text-[#151A24] hover:border-[#172B4D]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#126B65]" />
            Starter templates
          </button>
          <button
            type="button"
            onClick={() => openNew()}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#172B4D] px-4 text-xs font-semibold text-white hover:bg-[#1E3A68]"
          >
            <Plus className="h-3.5 w-3.5" />
            Create service
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        <div className="rounded-xl border border-[#DCE6F5] bg-[#F4F8FF] px-4 py-3 text-xs text-[#172B4D]">
          <strong>Important:</strong> Modifying your session offerings on an already-published profile triggers a quick safety re-review to protect buyers on checkout.
        </div>

        {/* Starter Templates Drawer */}
        {showTemplates && (
          <section className="rounded-2xl border border-[#DCE1EC] bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#151A24]">Add from proven mentorship templates</h2>
              <button type="button" onClick={() => setShowTemplates(false)} className="text-xs text-[#5C6678] underline">Close</button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {MENTOR_SERVICE_SHOWCASE.map(tpl => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => openNew(tpl)}
                  className="rounded-xl border border-[#E2E6EF] bg-[#FAFBFD] p-4 text-left hover:border-[#172B4D] hover:bg-white transition"
                >
                  <p className="text-xs font-bold text-[#126B65]">{tpl.defaultDuration} min · Suggested ₹{tpl.suggestedInr}</p>
                  <p className="mt-1 font-semibold text-sm text-[#151A24]">{tpl.title}</p>
                  <p className="mt-1 text-xs text-[#5C6678] line-clamp-2">{tpl.description}</p>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Create / Edit Panel */}
        {showEditor && (
          <form onSubmit={handleSaveService} className="rounded-2xl border border-[#172B4D] bg-white p-6 space-y-4 shadow-sm">
            <h2 className="font-display text-lg font-semibold text-[#151A24]">
              {editId ? 'Edit mentorship session' : 'Create mentorship session'}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-[#364153]">
                Session title *
                <input
                  type="text"
                  required
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="e.g. Portfolio Review & Career Strategy"
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-[#CBD3E1] px-3.5 text-sm"
                />
              </label>
              <div>
                <p className="text-xs font-semibold text-[#364153]">Duration</p>
                <div className="mt-1.5 grid grid-cols-4 gap-2">
                  {[15, 30, 45, 60].map(m => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setDurationMinutes(m)}
                      className={`min-h-11 rounded-xl border text-xs font-semibold ${
                        durationMinutes === m ? 'border-[#172B4D] bg-[#172B4D] text-white' : 'border-[#CBD3E1]'
                      }`}
                    >
                      {m}m
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-[200px_1fr] items-end">
              <label className="block text-xs font-semibold text-[#364153]">
                Fee (INR, min ₹49) *
                <input
                  type="number"
                  min={49}
                  max={50000}
                  value={priceInr}
                  onChange={e => setPriceInr(e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-[#CBD3E1] px-3.5 text-sm font-semibold"
                />
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {QUICK_PRICE_SUGGESTIONS_INR.map(amt => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setPriceInr(String(amt))}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                      Number(priceInr) === amt ? 'bg-[#126B65] text-white' : 'border border-[#CBD3E1] bg-[#FAFBFD]'
                    }`}
                  >
                    ₹{amt}
                  </button>
                ))}
                <span className="text-xs text-[#4F596B]">
                  Your 70% share: <strong className="text-[#126B65]">{formatInr(split.mentorShareCents)}</strong>
                </span>
              </div>
            </div>

            <label className="block text-xs font-semibold text-[#364153]">
              What learners get out of this session
              <textarea
                rows={3}
                value={description}
                onChange={e => setDescription(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#CBD3E1] p-3 text-sm"
              />
            </label>

            <label className="block text-xs font-semibold text-[#364153]">
              Optional preparation note shown after booking (e.g. "Share resume link or questions before call")
              <input
                type="text"
                value={prepNotes}
                onChange={e => setPrepNotes(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-[#CBD3E1] px-3.5 text-sm"
              />
            </label>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowEditor(false)} className="min-h-10 rounded-full border border-[#CBD3E1] px-5 text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="min-h-10 rounded-full bg-[#172B4D] px-6 text-xs font-semibold text-white">
                {saving ? 'Saving...' : editId ? 'Save updates' : 'Add service'}
              </button>
            </div>
          </form>
        )}

        {/* Search & Services Grid */}
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A8496]" />
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Filter your services..."
            className="min-h-10 w-full rounded-xl border border-[#CBD3E1] bg-white pl-9 pr-3 text-xs"
          />
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map(svc => {
            const isActive = svc.active !== false
            const isFeatured = studioSettings?.featured_service_id === svc.id
            return (
              <div
                key={svc.id}
                className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${
                  isActive ? 'border-[#DCE1EC] bg-white' : 'border-[#E5E8EF] bg-[#F5F6F8] opacity-80'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isFeatured && (
                          <span className="rounded-full bg-[#E7EFFC] px-2.5 py-0.5 text-[10px] font-semibold text-[#172B4D]">
                            Featured on profile
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                            isActive ? 'bg-[#E0F4EC] text-[#126B65]' : 'bg-[#E5E7EB] text-[#4B5563]'
                          }`}
                        >
                          {isActive ? 'Active' : 'Paused'}
                        </span>
                      </div>
                      <h3 className="mt-1.5 font-display text-base font-semibold text-[#151A24]">{svc.title}</h3>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#FAF8F5] px-3 py-1 text-sm font-bold text-[#172B4D] border border-[#DCE1EC]">
                      {formatInr(svc.priceCents)}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#5C6678]">{svc.description}</p>
                  <p className="mt-2 text-[11px] font-medium text-[#126B65]">
                    {svc.durationMinutes} min · You earn {formatInr(Math.round(svc.priceCents * 0.7))} (70%)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-[#EEF1F6] pt-3 text-xs">
                  <button type="button" onClick={() => openEdit(svc)} className="rounded-full border border-[#CBD3E1] px-3.5 py-1.5 font-semibold hover:border-[#172B4D]">
                    Edit
                  </button>
                  <button type="button" onClick={() => handleDuplicate(svc)} className="inline-flex items-center gap-1 rounded-full border border-[#CBD3E1] px-3 py-1.5 font-medium">
                    <CopyPlus className="h-3.5 w-3.5" /> Duplicate
                  </button>
                  {studioSettings && svc.id && (
                    <button
                      type="button"
                      onClick={() => handleFeatureService(svc.id!)}
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 font-medium ${
                        isFeatured ? 'bg-[#172B4D] text-white' : 'border border-[#CBD3E1]'
                      }`}
                    >
                      <Star className="h-3.5 w-3.5" /> {isFeatured ? 'Featured' : 'Feature'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleToggleActive(svc)}
                    className="ml-auto inline-flex items-center gap-1 text-[#5C6678] hover:text-[#151A24]"
                  >
                    {isActive ? <Archive className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
                    {isActive ? 'Pause' : 'Reactivate'}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </MentorStudioLayout>
  )
}
