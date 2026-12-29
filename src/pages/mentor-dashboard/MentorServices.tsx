import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Layers,
  Loader2,
  PauseCircle,
  PlayCircle,
  Plus,
  Trash2,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/components/ui/Toast'
import { MentorStudioShell } from '@/components/mentor-redesign/MentorStudioShell'
import { getMentorServices, updateMentorServices, type MentorService as ApiMentorService } from '@/lib/mentor'
import { validService } from '@/lib/mentorDraft'
import {
  DEFAULT_MIN_PRICE_CENTS,
  QUICK_PRICE_SUGGESTIONS_INR,
  SUPPORTED_DURATIONS_MINUTES,
  calculateRevenueSplit,
  formatInr,
  validateSessionPriceCents,
} from '@/lib/revenue'

interface EditableService {
  id: string
  title: string
  description: string
  durationMinutes: number
  priceCents: number
  currency: string
  format: string
  kind: string
  active: boolean
}

const SERVICE_TEMPLATES: Array<Omit<EditableService, 'id' | 'currency' | 'active'>> = [
  {
    title: '1:1 Career Guidance Call',
    description: 'Practical feedback on career direction, skill gaps, and clear 30-day next steps.',
    durationMinutes: 45,
    priceCents: 29900,
    format: '1:1 Video',
    kind: '1on1',
  },
  {
    title: 'Resume & Portfolio Deep-Dive',
    description: 'Line-by-line review of your CV, projects, and how to position your impact for interviews.',
    durationMinutes: 30,
    priceCents: 19900,
    format: '1:1 Video',
    kind: 'review',
  },
  {
    title: 'Mock Interview & Debrief',
    description: 'Realistic technical or behavioral interview round followed by candid scoring and improvements.',
    durationMinutes: 60,
    priceCents: 49900,
    format: '1:1 Video',
    kind: 'mock',
  },
  {
    title: 'Founder / Product Architecture Review',
    description: 'Focused working session on roadmaps, user acquisition, or system trade-offs.',
    durationMinutes: 60,
    priceCents: 69900,
    format: '1:1 Video',
    kind: 'deep_dive',
  },
]

function normalizeService(raw: any, idx: number): EditableService {
  return {
    id: raw?.id || `svc-${Date.now()}-${idx}`,
    title: raw?.title || '',
    description: raw?.description || '',
    durationMinutes: Number(raw?.durationMinutes) || 45,
    priceCents: typeof raw?.priceCents === 'number' ? raw.priceCents : 29900,
    currency: raw?.currency || 'INR',
    format: raw?.format || '1:1 Video',
    kind: raw?.kind || '1on1',
    active: raw?.active !== false,
  }
}

export default function MentorServices() {
  const { user, mentor, refresh, loading } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { toast } = useToast()

  const [services, setServices] = useState<EditableService[]>([])
  const [fetching, setFetching] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (loading) return
    if (!user) {
      navigate('/login?next=/mentor-dashboard/services')
      return
    }
    if (!mentor) {
      navigate('/become-a-mentor')
      return
    }

    let active = true
    setFetching(true)
    getMentorServices(mentor.id)
      .then(list => {
        if (!active) return
        const base =
          list.length > 0
            ? list.map((s, idx) => normalizeService(s, idx))
            : Array.isArray(mentor.services) && mentor.services.length > 0
              ? mentor.services.map((s, idx) => normalizeService(s, idx))
              : []
        if (searchParams.get('new') === '1' && base.length === 0) {
          base.push(normalizeService(SERVICE_TEMPLATES[0], 0))
          setSearchParams({}, { replace: true })
        }
        setServices(base)
      })
      .finally(() => {
        if (active) setFetching(false)
      })

    return () => {
      active = false
    }
  }, [user, mentor, loading, navigate])

  function addService(template?: Omit<EditableService, 'id' | 'currency' | 'active'>) {
    const base = template || {
      title: '1:1 Mentorship Session',
      description: 'Focused 1:1 guidance tailored to your immediate goals and next milestone.',
      durationMinutes: 45,
      priceCents: 29900,
      format: '1:1 Video',
      kind: '1on1',
    }
    setServices(prev => [
      ...prev,
      {
        id: `svc-${Date.now()}-${prev.length}`,
        currency: 'INR',
        active: true,
        ...base,
      },
    ])
  }

  function updateField<K extends keyof EditableService>(idx: number, key: K, val: EditableService[K]) {
    setServices(prev => prev.map((s, i) => (i === idx ? { ...s, [key]: val } : s)))
  }

  function moveService(idx: number, delta: -1 | 1) {
    const target = idx + delta
    if (target < 0 || target >= services.length) return
    setServices(prev => {
      const next = [...prev]
      const [item] = next.splice(idx, 1)
      next.splice(target, 0, item)
      return next
    })
  }

  function duplicateService(idx: number) {
    const src = services[idx]
    if (!src) return
    setServices(prev => [
      ...prev.slice(0, idx + 1),
      { ...src, id: `svc-${Date.now()}`, title: `${src.title} (Copy)` },
      ...prev.slice(idx + 1),
    ])
  }

  function removeService(idx: number) {
    setServices(prev => prev.filter((_, i) => i !== idx))
  }

  async function handleSave() {
    if (!mentor) return
    const activeValid = services.filter(s => s.active && validService(s))
    if (activeValid.length === 0) {
      toast('Keep at least one active service with a valid title, duration (15–180 min), and price.', 'error')
      return
    }
    for (const s of services) {
      if (!validService(s)) {
        toast(`Check title, duration, and price for "${s.title || 'Untitled service'}".`, 'error')
        return
      }
      const check = validateSessionPriceCents(s.priceCents, DEFAULT_MIN_PRICE_CENTS)
      if (!check.ok) {
        toast(`${s.title}: ${check.error}`, 'error')
        return
      }
    }

    setSaving(true)
    try {
      await updateMentorServices(mentor.id, services as unknown as ApiMentorService[])
      await refresh()
      toast('Mentorship services saved.', 'success')
    } catch (err: any) {
      toast(err?.message || 'Unable to save services.', 'error')
    } finally {
      setSaving(false)
    }
  }

  if (loading || !user || !mentor) return null

  const isLivePublished = mentor.status === 'published' && mentor.verificationState === 'approved'

  return (
    <MentorStudioShell
      mentor={mentor}
      title="Services & Pricing"
      summaryLine="Configure session formats, durations, and INR fees. You keep 70% of every confirmed booking."
    >
      <div className="space-y-6">
        {isLivePublished && (
          <div className="rounded-[20px] border border-[#E9D5BE] bg-[#FAF7F2] px-5 py-4 flex items-start gap-3 text-[13.5px] text-[#201E20]">
            <AlertTriangle className="h-4 w-4 text-[#501C2B] mt-0.5 shrink-0" aria-hidden="true" />
            <p>
              <strong>Live pricing & quality note:</strong> Your updated offerings reflect directly on your public profile subject to platform minimum price checks (₹49+).
            </p>
          </div>
        )}

        {/* Quick Templates Strip */}
        <section className="rounded-[24px] border border-[#E6DFDA] bg-[#FFFFFF] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-[19px] font-bold text-[#201E20]">Quick Templates</h2>
              <p className="text-[13px] text-[#615D60]">Add a proven mentorship format in one click.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => addService()} className="hm-ed-btn-secondary !min-h-[42px]">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Blank Service
              </button>
              <button
                type="button"
                disabled={saving || fetching}
                onClick={handleSave}
                className="hm-ed-btn-primary !min-h-[42px]"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                {saving ? 'Saving…' : 'Save Services'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {SERVICE_TEMPLATES.map(tpl => (
              <button
                key={tpl.title}
                type="button"
                onClick={() => addService(tpl)}
                className="text-left rounded-2xl border border-[#E6DFDA] bg-[#FAF7F2] p-4 hover:border-[#501C2B]/45 transition-colors cursor-pointer"
              >
                <p className="font-display text-[14.5px] font-bold text-[#201E20] leading-snug">
                  {tpl.title}
                </p>
                <p className="text-[12.5px] text-[#501C2B] font-semibold mt-1.5 tabular-nums">
                  {tpl.durationMinutes} min · {formatInr(tpl.priceCents)}
                </p>
              </button>
            ))}
          </div>
        </section>

        {/* Active Service Editors */}
        {fetching ? (
          <div className="space-y-4">
            {[1, 2].map(n => (
              <div key={n} className="h-48 rounded-[24px] border border-[#E6DFDA] bg-[#FFFFFF] animate-pulse" />
            ))}
          </div>
        ) : services.length === 0 ? (
          <section className="rounded-[24px] border border-[#E6DFDA] bg-[#FFFFFF] p-10 text-center">
            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FAF7F2] border border-[#E6DFDA] text-[#501C2B]">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="font-display text-[20px] font-bold text-[#201E20] mt-4">
              No services configured yet
            </h2>
            <p className="text-[14px] text-[#615D60] mt-1.5">
              Choose a quick template above or add a blank service so learners can book sessions with you.
            </p>
          </section>
        ) : (
          <div className="space-y-4">
            {services.map((svc, idx) => {
              const inrValue = Math.round(svc.priceCents / 100)
              const split = calculateRevenueSplit(svc.priceCents)
              return (
                <article
                  key={svc.id}
                  className={`rounded-[24px] border p-5 sm:p-7 space-y-5 transition-colors ${
                    svc.active
                      ? 'border-[#E6DFDA] bg-[#FFFFFF]'
                      : 'border-[#E6DFDA] bg-[#FAF7F2] opacity-85'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6DFDA] pb-4">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-7 px-3 items-center rounded-full bg-[#FAF7F2] border border-[#E6DFDA] text-[12px] font-semibold text-[#501C2B] tabular-nums">
                        Service #{idx + 1}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
                          svc.active ? 'bg-[#EAF3EE] text-[#166534]' : 'bg-[#F3EDE6] text-[#615D60]'
                        }`}
                      >
                        {svc.active ? 'Active' : 'Paused'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Move ${svc.title || 'service'} up`}
                        disabled={idx === 0}
                        onClick={() => moveService(idx, -1)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6DFDA] text-[#201E20] disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowUp className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${svc.title || 'service'} down`}
                        disabled={idx === services.length - 1}
                        onClick={() => moveService(idx, 1)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6DFDA] text-[#201E20] disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={svc.active ? `Pause ${svc.title}` : `Activate ${svc.title}`}
                        onClick={() => updateField(idx, 'active', !svc.active)}
                        className="inline-flex h-9 px-3 items-center gap-1.5 rounded-xl border border-[#E6DFDA] text-[12.5px] font-semibold text-[#201E20] cursor-pointer"
                      >
                        {svc.active ? <PauseCircle className="h-3.5 w-3.5" /> : <PlayCircle className="h-3.5 w-3.5" />}
                        {svc.active ? 'Pause' : 'Resume'}
                      </button>
                      <button
                        type="button"
                        aria-label={`Duplicate ${svc.title}`}
                        onClick={() => duplicateService(idx)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6DFDA] text-[#201E20] cursor-pointer"
                      >
                        <Copy className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${svc.title}`}
                        onClick={() => removeService(idx)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E8CDD0] text-[#9E2A2B] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <label className="lg:col-span-6 space-y-1.5 text-[13px] font-medium text-[#201E20]">
                      <span>Service Title</span>
                      <input
                        type="text"
                        value={svc.title}
                        onChange={e => updateField(idx, 'title', e.target.value)}
                        placeholder="e.g. 1:1 Career Guidance Call"
                        className="hm-ed-input"
                      />
                    </label>

                    <label className="lg:col-span-3 space-y-1.5 text-[13px] font-medium text-[#201E20]">
                      <span>Duration (minutes)</span>
                      <select
                        value={svc.durationMinutes}
                        onChange={e => updateField(idx, 'durationMinutes', Number(e.target.value))}
                        className="hm-ed-input"
                      >
                        {SUPPORTED_DURATIONS_MINUTES.map(min => (
                          <option key={min} value={min}>
                            {min} minutes
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="lg:col-span-3 space-y-1.5 text-[13px] font-medium text-[#201E20]">
                      <span>Session Price (INR ₹)</span>
                      <input
                        type="number"
                        min={49}
                        max={50000}
                        step={10}
                        value={inrValue}
                        onChange={e =>
                          updateField(
                            idx,
                            'priceCents',
                            Math.max(0, Math.round(Number(e.target.value || 0) * 100)),
                          )
                        }
                        className="hm-ed-input tabular-nums"
                      />
                    </label>

                    <div className="lg:col-span-12 space-y-1.5">
                      <label className="block text-[13px] font-medium text-[#201E20]">
                        What learners will gain in this session
                      </label>
                      <textarea
                        rows={2}
                        value={svc.description}
                        onChange={e => updateField(idx, 'description', e.target.value)}
                        placeholder="Clarify what learners should prepare and what you will cover together…"
                        className="hm-ed-input"
                      />
                    </div>
                  </div>

                  {/* Quick Price Presets & Transparent 70/30 Breakdown */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-[#FAF7F2] border border-[#E6DFDA] px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[12px] font-medium text-[#615D60] mr-1">Quick price:</span>
                      {QUICK_PRICE_SUGGESTIONS_INR.map(amt => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => updateField(idx, 'priceCents', amt * 100)}
                          className={`rounded-lg px-2.5 py-1 text-[12px] font-semibold tabular-nums cursor-pointer ${
                            inrValue === amt
                              ? 'bg-[#501C2B] text-[#FAF7F2]'
                              : 'bg-[#FFFFFF] border border-[#E6DFDA] text-[#201E20]'
                          }`}
                        >
                          ₹{amt}
                        </button>
                      ))}
                    </div>

                    <p className="text-[13px] font-medium text-[#201E20] tabular-nums">
                      You earn <strong className="text-[#501C2B]">{formatInr(split.mentorShareCents)}</strong> (70%) · Platform{' '}
                      {formatInr(split.platformShareCents)} (30%)
                    </p>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>
    </MentorStudioShell>
  )
}
