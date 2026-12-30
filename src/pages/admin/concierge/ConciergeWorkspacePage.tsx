import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  Archive,
  ArrowUpRight,
  Ban,
  Calendar,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  History,
  Link2,
  Loader2,
  Mail,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Sliders,
  X,
} from 'lucide-react'
import { ConciergeShell } from '@/components/concierge/ConciergeShell'
import { ConciergeLivePreview } from '@/components/concierge/ConciergeLivePreview'
import { PortraitCropStudio } from '@/components/concierge/PortraitCropStudio'
import { useToast } from '@/components/ui/Toast'
import {
  archiveOrRestoreConciergeMentor,
  fetchConciergeDetail,
  postConciergeAction,
  type ConciergeApprovalState,
  type ConciergeBookingRow,
  type ConciergeDetailResponse,
  type ConciergePortraitCrop,
  type ConciergeSlotRow,
} from '@/lib/conciergeApi'
import type { Mentor } from '@/types'

type TabId = 'overview' | 'profile' | 'availability' | 'bookings' | 'notifications' | 'activity'

const TABS: ReadonlyArray<{ id: TabId; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'profile', label: 'Profile & Portrait' },
  { id: 'availability', label: 'Weekly Availability' },
  { id: 'bookings', label: 'Bookings' },
  { id: 'notifications', label: 'Emails & Templates' },
  { id: 'activity', label: 'Activity & Safety' },
]

const EMAIL_KINDS = [
  { id: 'mentor_claim_invite', label: '01 · Profile Ready & Claim Invite' },
  { id: 'weekly_availability_check', label: '02 · Weekly Availability Check' },
  { id: 'concierge_booking_mentor', label: '03 · Booking Confirmed (Mentor)' },
  { id: 'concierge_booking_learner', label: '04 · Booking Confirmed (Learner)' },
  { id: 'concierge_booking_rescheduled', label: '05a · Booking Rescheduled' },
  { id: 'concierge_booking_cancelled', label: '05b · Booking Cancelled' },
  { id: 'concierge_reminder_24h', label: '06a · 24h Reminder' },
  { id: 'concierge_reminder_1h', label: '06b · 1h Reminder' },
] as const

function firstDisplayName(name?: string | null): string {
  const tokens = (name || '').trim().split(/\s+/).filter(Boolean)
  const idx = tokens.findIndex(t => !/^(dr|prof|mr|mrs|ms|shri|sri)\.?$/i.test(t))
  return tokens[idx >= 0 ? idx : 0] || 'Mentor'
}

function startOfWeekMonday(base = new Date()): Date {
  const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), 12, 0, 0))
  const day = d.getUTCDay()
  const diff = day === 0 ? -6 : 1 - day
  d.setUTCDate(d.getUTCDate() + diff)
  return d
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10)
}

function addDays(d: Date, days: number): Date {
  const copy = new Date(d.getTime())
  copy.setUTCDate(copy.getUTCDate() + days)
  return copy
}

function formatSlotTime(iso: string, tz = 'Asia/Kolkata') {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: tz || 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(iso))
  } catch {
    return iso.slice(11, 16)
  }
}

function formatShortDate(dateStr: string) {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${dateStr}T12:00:00Z`))
  } catch {
    return dateStr
  }
}

export default function ConciergeWorkspacePage() {
  const { mentorId = '' } = useParams<{ mentorId: string }>()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { toast } = useToast()

  const routeTab: TabId = useMemo(() => {
    if (pathname.endsWith('/availability')) return 'availability'
    if (pathname.endsWith('/bookings')) return 'bookings'
    if (pathname.endsWith('/notifications')) return 'notifications'
    if (pathname.endsWith('/preview')) return 'profile'
    return 'overview'
  }, [pathname])

  const [activeTab, setActiveTab] = useState<TabId>(routeTab)
  useEffect(() => {
    setActiveTab(routeTab)
  }, [routeTab])

  const [detail, setDetail] = useState<ConciergeDetailResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [busyAction, setBusyAction] = useState<string | null>(null)

  // Approval controls
  const [approvalState, setApprovalState] = useState<ConciergeApprovalState>('pending_approval')
  const [approvalChannel, setApprovalChannel] = useState('whatsapp')
  const [approvalNote, setApprovalNote] = useState('')

  // Private review token state (plaintext URL only visible immediately after generation)
  const [generatedPreviewUrl, setGeneratedPreviewUrl] = useState<string | null>(null)
  const [copiedPreview, setCopiedPreview] = useState(false)

  // Portrait quick crop refinement inside workspace
  const [cropDraft, setCropDraft] = useState<ConciergePortraitCrop>({
    zoom: 1.05,
    offsetX: 0,
    offsetY: 0,
    backdrop: '#F1D1BB',
    shape: 'circle',
  })
  const [croppedUpload, setCroppedUpload] = useState<{
    croppedDataUrl: string | null
    originalDataUrl: string | null
    previewUrl: string | null
  }>({ croppedDataUrl: null, originalDataUrl: null, previewUrl: null })

  // Weekly planner controls
  const [weekMonday, setWeekMonday] = useState<Date>(() => startOfWeekMonday(addDays(new Date(), 2)))
  const [selectedSlotIds, setSelectedSlotIds] = useState<string[]>([])
  const [confirmChannel, setConfirmChannel] = useState('whatsapp')
  const [confirmNote, setConfirmNote] = useState('')
  const [genStartTime, setGenStartTime] = useState('11:00')
  const [genEndTime, setGenEndTime] = useState('13:00')
  const [genWeekdays, setGenWeekdays] = useState<number[]>([6, 0])
  const [genConfirmNow, setGenConfirmNow] = useState(false)
  const [singleDate, setSingleDate] = useState(() => isoDate(addDays(new Date(), 3)))
  const [singleStart, setSingleStart] = useState('11:00')
  const [singleEnd, setSingleEnd] = useState('11:30')

  // Reschedule modal state
  const [rescheduleTarget, setRescheduleTarget] = useState<ConciergeBookingRow | null>(null)
  const [rescheduleSlotStart, setRescheduleSlotStart] = useState('')

  // Email template inspector
  const [inspectTemplate, setInspectTemplate] = useState<string>('mentor_claim_invite')
  const [templatePreview, setTemplatePreview] = useState<{ subject: string; html: string } | null>(null)
  const [loadingTemplate, setLoadingTemplate] = useState(false)

  async function load() {
    if (!mentorId) return
    setLoading(true)
    try {
      const data = await fetchConciergeDetail(mentorId)
      setDetail(data)
      if (data.conciergeMeta) {
        setApprovalState(data.conciergeMeta.profileApprovalState)
        setApprovalChannel(data.conciergeMeta.profileApprovalChannel || 'whatsapp')
        setApprovalNote(data.conciergeMeta.profileApprovalNote || '')
        if (data.conciergeMeta.portraitCrop) setCropDraft(data.conciergeMeta.portraitCrop)
      }
      const nextUpcomingSlot = (data.slots || []).find(
        s => Date.parse(s.end_at) > Date.now() && ['available', 'unconfirmed', 'booked'].includes(s.status),
      )
      if (nextUpcomingSlot?.slot_date) {
        setWeekMonday(startOfWeekMonday(new Date(`${nextUpcomingSlot.slot_date}T12:00:00Z`)))
      }
    } catch (err: any) {
      toast(err?.message || 'Unable to load mentor workspace.', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [mentorId])

  useEffect(() => {
    if (activeTab !== 'notifications' || !detail?.mentor) return
    let active = true
    setLoadingTemplate(true)
    postConciergeAction('email-preview', {
      kind: inspectTemplate,
      context: {
        mentorName: detail.mentor.name,
        mentorRole: detail.mentor.role,
        serviceTitle: detail.mentor.services?.[0]?.title || '1:1 Guidance Session',
        weekRangeLabel: `${isoDate(weekMonday)} to ${isoDate(addDays(weekMonday, 6))}`,
      },
    })
      .then(res => {
        if (active && res?.html) setTemplatePreview({ subject: res.subject, html: res.html })
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingTemplate(false)
      })
    return () => {
      active = false
    }
  }, [activeTab, inspectTemplate, detail?.mentor?.id])

  const weekStartStr = isoDate(weekMonday)
  const weekEndStr = isoDate(addDays(weekMonday, 6))

  const weekSlots = useMemo(() => {
    return (detail?.slots || []).filter(s => s.slot_date >= weekStartStr && s.slot_date <= weekEndStr)
  }, [detail?.slots, weekStartStr, weekEndStr])

  const slotsByDate = useMemo(() => {
    const map = new Map<string, ConciergeSlotRow[]>()
    for (const s of weekSlots) {
      const list = map.get(s.slot_date) || []
      list.push(s)
      map.set(s.slot_date, list)
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [weekSlots])

  const openAvailableSlots = useMemo(
    () => (detail?.slots || []).filter(s => s.status === 'available' && Date.parse(s.start_at) > Date.now()),
    [detail?.slots],
  )

  function switchTab(next: TabId) {
    setActiveTab(next)
    const suffix =
      next === 'overview'
        ? ''
        : next === 'profile'
          ? '/preview'
          : next === 'availability'
            ? '/availability'
            : next === 'bookings'
              ? '/bookings'
              : next === 'notifications'
                ? '/notifications'
                : ''
    if (next !== 'activity') {
      navigate(`/admin/mentor-concierge/${mentorId}${suffix}`, { replace: true })
    }
  }

  async function runAction(key: string, fn: () => Promise<void>) {
    if (busyAction) return
    setBusyAction(key)
    try {
      await fn()
    } catch (err: any) {
      toast(err?.message || 'Concierge operation failed.', 'error')
    } finally {
      setBusyAction(null)
    }
  }

  const mentor = detail?.mentor
  const meta = detail?.conciergeMeta

  const previewMentorProp: Partial<Mentor> & { id: string; name: string; slug?: string } = useMemo(
    () => ({
      id: mentor?.id || 'preview',
      slug: mentor?.slug,
      name: mentor?.name || 'Mentor',
      role: mentor?.role || '',
      company: mentor?.company || '',
      location: mentor?.location || '',
      intro: mentor?.intro || '',
      about: mentor?.about || '',
      photoUrl: croppedUpload.previewUrl || mentor?.photo_url || null,
      languages: mentor?.languages || ['English'],
      categories: mentor?.categories || [],
      skills: mentor?.skills || [],
      startingPriceCents: mentor?.starting_price_cents ?? 0,
      services: (mentor?.services || []).map(s => ({
        id: s.id,
        title: s.title,
        description: s.description,
        durationMinutes: s.duration_minutes,
        priceCents: s.price_cents,
        currency: s.currency,
        format: s.format,
        active: s.active,
        isComplimentary: s.is_complimentary,
      })),
    }),
    [mentor, croppedUpload.previewUrl],
  )

  return (
    <ConciergeShell
      eyebrow="Concierge Mentor Workspace"
      title={mentor?.name || 'Loading mentor workspace…'}
      subtitle={
        mentor
          ? `${mentor.role}${mentor.company ? ` · ${mentor.company}` : ''} · ${
              mentor.complimentary_enabled ? 'Complimentary ₹0' : 'Paid'
            } · ${mentor.availability_confirmation_mode === 'weekly_confirmed' ? 'Weekly Confirmed Mode' : 'Recurring'}`
          : undefined
      }
      backTo={{ label: 'All Concierge mentors', to: '/admin/mentor-concierge' }}
      actions={
        mentor && (
          <>
            <Link
              to={`/admin/mentor-concierge/${mentor.id}/edit`}
              className="hmc-btn-soft !min-h-[40px] !text-xs"
            >
              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
              Edit Profile
            </Link>

            {mentor.status === 'published' && !mentor.archived_at && (
              <Link
                to={`/mentor/${mentor.slug}`}
                className="hmc-btn-soft !min-h-[40px] !text-xs"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                View Live Page
              </Link>
            )}

            {!mentor.archived_at && (
              <button
                type="button"
                disabled={busyAction === 'publish'}
                onClick={() =>
                  runAction('publish', async () => {
                    const targetStatus = mentor.status === 'published' ? 'paused' : 'published'
                    await postConciergeAction('toggle-publish', {
                      mentorId: mentor.id,
                      targetStatus,
                    })
                    toast(
                      targetStatus === 'published'
                        ? `${mentor.name} is now published live on Helpamart.`
                        : `${mentor.name}'s profile is now paused.`,
                      'success',
                    )
                    await load()
                  })
                }
                className="hmc-cta-pill !min-h-[40px] !text-xs"
              >
                {mentor.status === 'published' ? (
                  <>
                    <PauseCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Pause Public Visibility</span>
                  </>
                ) : (
                  <>
                    <PlayCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Publish Mentor</span>
                  </>
                )}
                <span className="hmc-cta-dot" aria-hidden="true">
                  <ArrowUpRight />
                </span>
              </button>
            )}
          </>
        )
      }
    >
      {loading || !detail || !mentor ? (
        <div className="py-20 flex items-center justify-center text-[#501C2B]">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Anchor-Positioned Workspace Tabs */}
          <div className="hmc-tablist hmc-tablist--anchored" role="tablist" aria-label="Mentor workspace sections">
            {TABS.map(tab => {
              const selected = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => switchTab(tab.id)}
                  className="hmc-tab"
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          {/* ─── TAB 1: OVERVIEW ─── */}
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-6">
                {/* Approval Recorder */}
                <section className="hmc-card p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#501C2B]">
                        Publication Gate · Mentor Consent &amp; Profile Review
                      </p>
                      <h2 className="hmc-display text-lg font-bold text-[#201E20] mt-0.5">
                        Record mentor profile approval
                      </h2>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold border ${
                        meta?.profileApprovalState === 'approved'
                          ? 'bg-[#ECFDF5] text-[#166534] border-[#BBF7D0]'
                          : 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]'
                      }`}
                    >
                      {meta?.profileApprovalState === 'approved'
                        ? 'Approved'
                        : meta?.profileApprovalState === 'revision_requested'
                          ? 'Revision Needed'
                          : 'Pending Approval'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="hmc-app-state" className="block text-xs font-semibold text-[#615D60] mb-1">
                        Approval status
                      </label>
                      <select
                        id="hmc-app-state"
                        className="hmc-field"
                        value={approvalState}
                        onChange={e => setApprovalState(e.target.value as ConciergeApprovalState)}
                      >
                        <option value="pending_approval">Pending Approval</option>
                        <option value="approved">Approved by Mentor</option>
                        <option value="revision_requested">Revision Requested</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="hmc-app-channel" className="block text-xs font-semibold text-[#615D60] mb-1">
                        Confirmation channel
                      </label>
                      <select
                        id="hmc-app-channel"
                        className="hmc-field"
                        value={approvalChannel}
                        onChange={e => setApprovalChannel(e.target.value)}
                      >
                        <option value="whatsapp">WhatsApp</option>
                        <option value="email">Email</option>
                        <option value="verbal">Verbal / Call</option>
                        <option value="written">Written Message</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="hmc-app-note" className="block text-xs font-semibold text-[#615D60] mb-1">
                      Approval note / date reference
                    </label>
                    <input
                      id="hmc-app-note"
                      className="hmc-field"
                      value={approvalNote}
                      onChange={e => setApprovalNote(e.target.value)}
                      placeholder="e.g. Approved draft text and Saturday weekend availability via WhatsApp"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={busyAction === 'approval'}
                      onClick={() =>
                        runAction('approval', async () => {
                          await postConciergeAction('record-approval', {
                            mentorId: mentor.id,
                            state: approvalState,
                            channel: approvalChannel,
                            note: approvalNote,
                          })
                          toast('Profile approval status recorded in audit log.', 'success')
                          await load()
                        })
                      }
                      className="hmc-btn-soft"
                    >
                      <ShieldCheck className="w-4 h-4 text-[#501C2B]" aria-hidden="true" />
                      Save Approval Decision
                    </button>
                  </div>
                </section>

                {/* Private Review Preview Link & Account Claiming */}
                <section className="hmc-card p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#501C2B]">
                        Mentor Review &amp; Self-Claim Access
                      </p>
                      <h2 className="hmc-display text-lg font-bold text-[#201E20] mt-0.5">
                        Private review link &amp; optional Mentor Studio claim
                      </h2>
                    </div>
                    <span className="rounded-full bg-[#FAF7F2] border border-[#E5DDD5] px-3 py-1 text-xs font-semibold text-[#30121C]">
                      Claim state: {meta?.claimStatus || 'unclaimed'}
                    </span>
                  </div>

                  <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DDD5] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#201E20]">Tokenized Review Link (noindex, revocable)</p>
                        <p className="text-xs text-[#615D60]">
                          Share privately so the mentor can inspect their draft profile before public launch.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busyAction === 'gen-preview'}
                          onClick={() =>
                            runAction('gen-preview', async () => {
                              const res = await postConciergeAction('create-preview-link', {
                                mentorId: mentor.id,
                                daysValid: 7,
                              })
                              setGeneratedPreviewUrl(res.previewUrl || res.previewPath)
                              toast('Private 7-day preview link generated.', 'success')
                              await load()
                            })
                          }
                          className="hmc-btn-soft !min-h-[38px] !text-xs"
                        >
                          <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                          {meta?.hasPreviewToken ? 'Regenerate Preview Link' : 'Generate Preview Link'}
                        </button>
                        {meta?.hasPreviewToken && (
                          <button
                            type="button"
                            disabled={busyAction === 'rev-preview'}
                            onClick={() =>
                              runAction('rev-preview', async () => {
                                await postConciergeAction('revoke-preview-link', { mentorId: mentor.id })
                                setGeneratedPreviewUrl(null)
                                toast('Preview link revoked.', 'success')
                                await load()
                              })
                            }
                            className="hmc-btn-soft !min-h-[38px] !text-xs !text-[#991B1B]"
                          >
                            <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                            Revoke
                          </button>
                        )}
                      </div>
                    </div>

                    {generatedPreviewUrl && (
                      <div className="flex items-center gap-2 rounded-xl bg-white border border-[#E5DDD5] p-2.5 text-xs">
                        <span className="truncate flex-1 font-mono text-[#30121C]">{generatedPreviewUrl}</span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(generatedPreviewUrl)
                            setCopiedPreview(true)
                            setTimeout(() => setCopiedPreview(false), 1800)
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#501C2B] text-[#FAF7F2] px-2.5 py-1.5 font-semibold shrink-0 cursor-pointer"
                        >
                          {copiedPreview ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          {copiedPreview ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DDD5] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#201E20]">
                        {meta?.claimStatus === 'claimed'
                          ? 'Profile claimed — Mentor Studio active'
                          : 'Send Mentor Claim & Studio Invite'}
                      </p>
                      <p className="text-xs text-[#615D60] mt-0.5 truncate">
                        Target private inbox: {meta?.notificationEmail ? meta.notificationEmail : 'Not set yet (add in Edit Profile)'}
                      </p>
                    </div>
                    {meta?.claimStatus !== 'claimed' && (
                      <button
                        type="button"
                        disabled={!meta?.notificationEmail || busyAction === 'claim-invite'}
                        onClick={() =>
                          runAction('claim-invite', async () => {
                            await postConciergeAction('send-claim-invite', {
                              mentorId: mentor.id,
                              includePreviewLink: true,
                            })
                            toast('Claim & review invitation emailed via Resend.', 'success')
                            await load()
                          })
                        }
                        className="hmc-btn-soft shrink-0 !min-h-[40px] !text-xs"
                      >
                        <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        Send Claim Invite
                      </button>
                    )}
                  </div>
                </section>
              </div>

              <aside className="lg:col-span-5">
                <ConciergeLivePreview
                  mentor={previewMentorProp}
                  portraitCrop={cropDraft}
                  approvalState={meta?.profileApprovalState}
                  notificationEmail={meta?.notificationEmail || undefined}
                  weeklyMode={mentor.availability_confirmation_mode === 'weekly_confirmed'}
                  complimentary={mentor.complimentary_enabled}
                />
              </aside>
            </div>
          )}

          {/* ─── TAB 2: PROFILE & PORTRAIT CROP REFINER ─── */}
          {activeTab === 'profile' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-5">
                <PortraitCropStudio
                  mentorName={mentor.name}
                  currentPhotoUrl={mentor.photo_url}
                  value={cropDraft}
                  onChange={setCropDraft}
                  onProcessedChange={setCroppedUpload}
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Link
                    to={`/admin/mentor-concierge/${mentor.id}/edit`}
                    className="hmc-btn-soft !min-h-[42px]"
                  >
                    <Sliders className="w-4 h-4" aria-hidden="true" />
                    Open Full Profile Editor
                  </Link>
                  <button
                    type="button"
                    disabled={busyAction === 'save-crop'}
                    onClick={() =>
                      runAction('save-crop', async () => {
                        await postConciergeAction('save-crop', {
                          mentorId: mentor.id,
                          portraitCrop: cropDraft,
                          ...(croppedUpload.croppedDataUrl
                            ? { croppedPhotoDataUrl: croppedUpload.croppedDataUrl }
                            : {}),
                          ...(croppedUpload.originalDataUrl
                            ? { originalPhotoDataUrl: croppedUpload.originalDataUrl }
                            : {}),
                        })
                        toast('Circular portrait framing saved cleanly.', 'success')
                        await load()
                      })
                    }
                    className="hmc-cta-pill"
                  >
                    <span>Save Portrait Crop</span>
                    <span className="hmc-cta-dot" aria-hidden="true">
                      <Check />
                    </span>
                  </button>
                </div>
              </div>

              <aside className="lg:col-span-5">
                <ConciergeLivePreview
                  mentor={previewMentorProp}
                  portraitCrop={cropDraft}
                  approvalState={meta?.profileApprovalState}
                  notificationEmail={meta?.notificationEmail || undefined}
                  weeklyMode={mentor.availability_confirmation_mode === 'weekly_confirmed'}
                  complimentary={mentor.complimentary_enabled}
                />
              </aside>
            </div>
          )}

          {/* ─── TAB 3: WEEKLY AVAILABILITY PLANNER ─── */}
          {activeTab === 'availability' && (
            <div className="space-y-6">
              <div className="hmc-card p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#501C2B]">
                    Weekly Date-Confirmed Scheduling
                  </p>
                  <h2 className="hmc-display text-2xl font-bold text-[#201E20] mt-0.5">
                    Plan {firstDisplayName(mentor.name)}’s week.
                  </h2>
                  <p className="text-xs text-[#615D60] mt-1">
                    Only green <strong className="text-[#166534]">Confirmed Available</strong> slots are bookable by learners. Unconfirmed candidates stay hidden.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setWeekMonday(d => addDays(d, -7))}
                    className="hmc-btn-soft !min-h-[40px] !px-3.5 !text-xs"
                  >
                    ← Prev week
                  </button>
                  <span className="px-3.5 py-2 rounded-full bg-[#FAF7F2] border border-[#E5DDD5] text-xs font-bold text-[#201E20] tabular-nums">
                    {weekStartStr} → {weekEndStr}
                  </span>
                  <button
                    type="button"
                    onClick={() => setWeekMonday(d => addDays(d, 7))}
                    className="hmc-btn-soft !min-h-[40px] !px-3.5 !text-xs"
                  >
                    Next week →
                  </button>
                </div>
              </div>

              {/* Quick Weekly Tools */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 hmc-card p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="hmc-display font-bold text-base text-[#201E20]">
                      Generate Weekend / Multi-Day Slots
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={busyAction === 'copy-week'}
                        onClick={() =>
                          runAction('copy-week', async () => {
                            const res = await postConciergeAction('generate-slots', {
                              mentorId: mentor.id,
                              mode: 'copy_previous_week',
                              targetWeekStartDate: weekStartStr,
                            })
                            toast(`Copied ${res.copied || 0} slots as unconfirmed — confirm after mentor reply.`, 'success')
                            await load()
                          })
                        }
                        className="hmc-btn-soft !min-h-[34px] !px-3 !text-xs"
                      >
                        Copy Previous Week (Unconfirmed)
                      </button>
                      <button
                        type="button"
                        disabled={busyAction === 'skip-week'}
                        onClick={() =>
                          runAction('skip-week', async () => {
                            const res = await postConciergeAction('generate-slots', {
                              mentorId: mentor.id,
                              mode: 'skip_week',
                              weekStartDate: weekStartStr,
                              weekEndDate: weekEndStr,
                            })
                            toast(`Paused ${res.blocked || 0} unbooked slots for this week.`, 'success')
                            await load()
                          })
                        }
                        className="hmc-btn-soft !min-h-[34px] !px-3 !text-xs !text-[#92400E]"
                      >
                        Skip This Week
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label htmlFor="hmc-gen-start" className="block text-[11px] font-semibold text-[#615D60] mb-1">
                        Window start ({mentor.timezone})
                      </label>
                      <input
                        id="hmc-gen-start"
                        type="time"
                        className="hmc-field !min-h-[40px]"
                        value={genStartTime}
                        onChange={e => setGenStartTime(e.target.value)}
                      />
                    </div>
                    <div>
                      <label htmlFor="hmc-gen-end" className="block text-[11px] font-semibold text-[#615D60] mb-1">
                        Window end
                      </label>
                      <input
                        id="hmc-gen-end"
                        type="time"
                        className="hmc-field !min-h-[40px]"
                        value={genEndTime}
                        onChange={e => setGenEndTime(e.target.value)}
                      />
                    </div>
                    <div className="col-span-2 flex flex-col justify-end gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { d: 6, l: 'Sat' },
                          { d: 0, l: 'Sun' },
                          { d: 1, l: 'Mon' },
                          { d: 3, l: 'Wed' },
                          { d: 5, l: 'Fri' },
                        ].map(item => {
                          const on = genWeekdays.includes(item.d)
                          return (
                            <button
                              key={item.d}
                              type="button"
                              onClick={() =>
                                setGenWeekdays(prev =>
                                  prev.includes(item.d) ? prev.filter(x => x !== item.d) : [...prev, item.d],
                                )
                              }
                              className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                                on
                                  ? 'bg-[#501C2B] text-[#FAF7F2] border-[#501C2B]'
                                  : 'bg-[#FAF7F2] text-[#615D60] border-[#E5DDD5]'
                              }`}
                            >
                              {item.l}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#201E20] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={genConfirmNow}
                        onChange={e => setGenConfirmNow(e.target.checked)}
                        className="accent-[#501C2B]"
                      />
                      Confirm immediately upon generating (otherwise draft Unconfirmed)
                    </label>

                    <button
                      type="button"
                      disabled={busyAction === 'gen-range' || !genWeekdays.length}
                      onClick={() =>
                        runAction('gen-range', async () => {
                          const res = await postConciergeAction('generate-slots', {
                            mentorId: mentor.id,
                            mode: 'add_range',
                            startDate: weekStartStr,
                            endDate: weekEndStr,
                            weekdays: genWeekdays,
                            startTime: genStartTime,
                            endTime: genEndTime,
                            confirmImmediately: genConfirmNow,
                            channel: confirmChannel,
                          })
                          toast(`Generated ${res.inserted || 0} slots for ${weekStartStr}.`, 'success')
                          await load()
                        })
                      }
                      className="hmc-btn-soft !min-h-[40px] !text-xs !bg-[#501C2B] !text-[#FAF7F2] !border-[#501C2B]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Generate Week Slots
                    </button>
                  </div>
                </div>

                {/* Add Single Custom Time + Weekly Check Email */}
                <div className="lg:col-span-5 hmc-card p-5 space-y-4">
                  <h3 className="hmc-display font-bold text-base text-[#201E20]">
                    Add Custom Time &amp; Weekly Check
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="date"
                      value={singleDate}
                      onChange={e => setSingleDate(e.target.value)}
                      aria-label="Custom slot date"
                      className="hmc-field !min-h-[40px] !text-xs"
                    />
                    <input
                      type="time"
                      value={singleStart}
                      onChange={e => setSingleStart(e.target.value)}
                      aria-label="Custom start time"
                      className="hmc-field !min-h-[40px] !text-xs"
                    />
                    <input
                      type="time"
                      value={singleEnd}
                      onChange={e => setSingleEnd(e.target.value)}
                      aria-label="Custom end time"
                      className="hmc-field !min-h-[40px] !text-xs"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyAction === 'add-single'}
                      onClick={() =>
                        runAction('add-single', async () => {
                          await postConciergeAction('generate-slots', {
                            mentorId: mentor.id,
                            mode: 'add_single',
                            slotDate: singleDate,
                            startTime: singleStart,
                            endTime: singleEnd,
                            confirmImmediately: true,
                            channel: confirmChannel,
                          })
                          toast('Custom confirmed slot added.', 'success')
                          await load()
                        })
                      }
                      className="hmc-btn-soft !min-h-[38px] !text-xs"
                    >
                      + Add Confirmed Slot
                    </button>

                    <button
                      type="button"
                      disabled={!meta?.notificationEmail || busyAction === 'weekly-check'}
                      onClick={() =>
                        runAction('weekly-check', async () => {
                          await postConciergeAction('send-weekly-check', {
                            mentorId: mentor.id,
                            weekRangeLabel: `${weekStartStr} to ${weekEndStr}`,
                            defaultScheduleLabel: meta?.preferences?.defaultScheduleLabel,
                          })
                          toast('Weekly availability check emailed via Resend.', 'success')
                          await load()
                        })
                      }
                      className="hmc-btn-soft !min-h-[38px] !text-xs"
                    >
                      <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                      Send Weekly Check Email
                    </button>
                  </div>
                </div>
              </div>

              {/* Bulk Confirm Selection Bar */}
              {selectedSlotIds.length > 0 && (
                <div className="hmc-card p-4 bg-[#30121C] text-[#FAF7F2] border-[#30121C] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-sm font-bold">{selectedSlotIds.length} slots selected</span>
                    <select
                      value={confirmChannel}
                      onChange={e => setConfirmChannel(e.target.value)}
                      className="rounded-lg bg-white/15 border border-white/25 px-2.5 py-1.5 text-xs text-white"
                      aria-label="Confirmation channel"
                    >
                      <option value="whatsapp" className="text-[#201E20]">WhatsApp Confirmed</option>
                      <option value="email" className="text-[#201E20]">Email Confirmed</option>
                      <option value="verbal" className="text-[#201E20]">Verbal Confirmed</option>
                    </select>
                    <input
                      value={confirmNote}
                      onChange={e => setConfirmNote(e.target.value)}
                      placeholder="Optional note (e.g. Mentor replied Thu 6pm)"
                      className="rounded-lg bg-white/15 border border-white/25 px-3 py-1.5 text-xs text-white placeholder:text-white/60 w-56"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        runAction('bulk-confirm', async () => {
                          await postConciergeAction('generate-slots', {
                            mentorId: mentor.id,
                            mode: 'set_slot_status',
                            slotIds: selectedSlotIds,
                            status: 'available',
                            channel: confirmChannel,
                            note: confirmNote,
                          })
                          setSelectedSlotIds([])
                          toast('Selected slots are now live for booking.', 'success')
                          await load()
                        })
                      }
                      className="rounded-full bg-[#C9EE8B] text-[#151515] px-4 py-1.5 text-xs font-bold cursor-pointer"
                    >
                      Confirm Live Available
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        runAction('bulk-unconfirm', async () => {
                          await postConciergeAction('generate-slots', {
                            mentorId: mentor.id,
                            mode: 'set_slot_status',
                            slotIds: selectedSlotIds,
                            status: 'unconfirmed',
                          })
                          setSelectedSlotIds([])
                          await load()
                        })
                      }
                      className="rounded-full bg-white/15 text-white px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
                    >
                      Set Unconfirmed
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        runAction('bulk-block', async () => {
                          await postConciergeAction('generate-slots', {
                            mentorId: mentor.id,
                            mode: 'set_slot_status',
                            slotIds: selectedSlotIds,
                            status: 'blocked',
                          })
                          setSelectedSlotIds([])
                          await load()
                        })
                      }
                      className="rounded-full bg-white/15 text-white px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
                    >
                      Block
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedSlotIds([])}
                      className="text-xs text-[#E9D5BE] underline px-2 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              )}

              {/* Day-grouped Slot Matrix */}
              {slotsByDate.length === 0 ? (
                <div className="hmc-card p-10 text-center">
                  <Calendar className="w-8 h-8 text-[#501C2B] mx-auto mb-3" aria-hidden="true" />
                  <p className="hmc-display font-bold text-lg text-[#201E20]">
                    No slots planned for {weekStartStr} → {weekEndStr}.
                  </p>
                  <p className="text-xs text-[#615D60] mt-1">
                    Use &ldquo;Generate Week Slots&rdquo; above (default Sat &amp; Sun 11:00–13:00 IST) or copy last week&apos;s candidates.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {slotsByDate.map(([dateStr, dayList]) => (
                    <div key={dateStr} className="hmc-card p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="hmc-display font-bold text-base text-[#201E20]">
                          {formatShortDate(dateStr)}
                        </h3>
                        <button
                          type="button"
                          onClick={() => {
                            const selectable = dayList
                              .filter(s => ['unconfirmed', 'available', 'blocked'].includes(s.status))
                              .map(s => s.id)
                            setSelectedSlotIds(prev => [...new Set([...prev, ...selectable])])
                          }}
                          className="text-xs font-semibold text-[#501C2B] hover:underline cursor-pointer"
                        >
                          Select all editable
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
                        {dayList.map(slot => {
                          const isBooked = slot.status === 'booked' || slot.status === 'reserved'
                          const selected = selectedSlotIds.includes(slot.id)
                          const badgeCls =
                            slot.status === 'available'
                              ? 'border-[#166534]/35 bg-[#ECFDF5] text-[#166534]'
                              : isBooked
                                ? 'border-[#501C2B] bg-[#501C2B] text-[#FAF7F2]'
                                : slot.status === 'blocked'
                                  ? 'border-neutral-300 bg-neutral-100 text-neutral-500'
                                  : 'border-dashed border-[#C8B4A0] bg-[#FAF7F2] text-[#615D60]'
                          return (
                            <button
                              key={slot.id}
                              type="button"
                              disabled={isBooked}
                              onClick={() =>
                                setSelectedSlotIds(prev =>
                                  prev.includes(slot.id) ? prev.filter(x => x !== slot.id) : [...prev, slot.id],
                                )
                              }
                              className={`rounded-xl border p-3 text-left transition-all cursor-pointer disabled:cursor-default ${badgeCls} ${
                                selected ? 'ring-2 ring-[#501C2B] ring-offset-1' : ''
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-display font-bold text-sm tabular-nums">
                                  {formatSlotTime(slot.start_at, slot.timezone)}
                                </span>
                                <span className="text-[10.5px] font-bold uppercase tracking-wider">
                                  {slot.status === 'available'
                                    ? 'Live'
                                    : isBooked
                                      ? 'Booked'
                                      : slot.status}
                                </span>
                              </div>
                              <p className="text-[11px] opacity-80 mt-0.5 truncate">
                                to {formatSlotTime(slot.end_at, slot.timezone)}
                                {slot.confirmation_channel ? ` · ${slot.confirmation_channel}` : ''}
                              </p>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ─── TAB 4: BOOKINGS ─── */}
          {activeTab === 'bookings' && (
            <div className="hmc-card p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="hmc-display text-lg font-bold text-[#201E20]">Mentorship Sessions</h2>
                  <p className="text-xs text-[#615D60]">
                    Reschedule, cancel (automatically freeing weekly confirmed slots &amp; deleting calendar invites), or resend notifications.
                  </p>
                </div>
                <span className="text-xs font-bold text-[#501C2B]">{detail.bookings.length} total</span>
              </div>

              {detail.bookings.length === 0 ? (
                <div className="py-10 text-center text-sm text-[#615D60]">
                  No sessions booked for {mentor.name} yet.
                </div>
              ) : (
                <div className="hmc-table-wrap">
                  <table className="hmc-responsive-table">
                    <thead>
                      <tr>
                        <th>Learner</th>
                        <th>Schedule ({mentor.timezone})</th>
                        <th>Topic &amp; Notes</th>
                        <th>Meet &amp; Fee</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.bookings.map(b => (
                        <tr key={b.id}>
                          <td data-label="Learner">
                            <p className="font-semibold text-[#201E20]">{b.menteeName}</p>
                            <p className="text-xs text-[#615D60]">{b.student_email || '—'}</p>
                            <span className="inline-block mt-1 rounded-full bg-[#FAF7F2] border border-[#E5DDD5] px-2 py-0.5 text-[10.5px] font-bold uppercase text-[#501C2B]">
                              {b.status}
                            </span>
                          </td>
                          <td data-label="Schedule">
                            <p className="font-medium text-[#201E20]">
                              {formatShortDate(b.start_at.slice(0, 10))}
                            </p>
                            <p className="text-xs text-[#615D60] tabular-nums">
                              {formatSlotTime(b.start_at, b.timezone)} – {formatSlotTime(b.end_at, b.timezone)}
                            </p>
                          </td>
                          <td data-label="Topic & Notes">
                            {b.discussion_topic && (
                              <span className="inline-block rounded-full bg-[#F3EDE6] px-2.5 py-0.5 text-[11px] font-semibold text-[#30121C] mb-1">
                                {b.discussion_topic}
                              </span>
                            )}
                            <p className="text-xs text-[#453E42] max-w-xs line-clamp-3">
                              {b.notes || 'No preparation message shared.'}
                            </p>
                          </td>
                          <td data-label="Meet & Fee">
                            <p className="text-xs font-bold text-[#166534]">
                              {b.is_complimentary || b.price_cents === 0
                                ? 'Complimentary (₹0)'
                                : `₹${Math.round(b.price_cents / 100)}`}
                            </p>
                            {b.meet_link ? (
                              <a
                                href={b.meet_link}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#501C2B] hover:underline mt-1"
                              >
                                Join Meet ↗
                              </a>
                            ) : (
                              <span className="text-xs text-[#92400E]">Meet pending</span>
                            )}
                          </td>
                          <td data-label="Actions">
                            <div className="flex flex-wrap gap-1.5">
                              {b.status === 'confirmed' && Date.parse(b.start_at) > Date.now() && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRescheduleTarget(b)
                                      setRescheduleSlotStart(openAvailableSlots[0]?.start_at || '')
                                    }}
                                    className="hmc-btn-soft !min-h-[32px] !px-2.5 !text-[11px]"
                                  >
                                    Reschedule
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      runAction(`cancel-${b.id}`, async () => {
                                        if (!window.confirm('Cancel this session and free the slot?')) return
                                        await postConciergeAction('manage-booking', {
                                          mentorId: mentor.id,
                                          bookingId: b.id,
                                          operation: 'cancel',
                                          reason: 'Cancelled by Concierge Admin',
                                        })
                                        toast('Booking cancelled, calendar deleted, and slot freed.', 'success')
                                        await load()
                                      })
                                    }
                                    className="hmc-btn-soft !min-h-[32px] !px-2.5 !text-[11px] !text-[#991B1B]"
                                  >
                                    Cancel
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  runAction(`retry-${b.id}`, async () => {
                                    await postConciergeAction('manage-booking', {
                                      mentorId: mentor.id,
                                      bookingId: b.id,
                                      operation: 'retry-notifications',
                                    })
                                    toast('Emails / Meet notification sync triggered.', 'success')
                                    await load()
                                  })
                                }
                                className="hmc-btn-soft !min-h-[32px] !px-2.5 !text-[11px]"
                              >
                                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                                Resend
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Reschedule Modal Box */}
              {rescheduleTarget && (
                <div className="rounded-2xl border border-[#501C2B]/30 bg-[#FAF7F2] p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="hmc-display font-bold text-base text-[#201E20]">
                      Move {rescheduleTarget.menteeName}&apos;s session
                    </h3>
                    <button
                      type="button"
                      onClick={() => setRescheduleTarget(null)}
                      className="text-xs text-[#615D60] hover:text-[#201E20]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {openAvailableSlots.length === 0 ? (
                    <p className="text-xs text-[#92400E]">
                      No confirmed open target slots exist yet. Confirm slots in Weekly Availability first.
                    </p>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <select
                        value={rescheduleSlotStart}
                        onChange={e => setRescheduleSlotStart(e.target.value)}
                        className="hmc-field max-w-sm"
                        aria-label="Target rescheduled time"
                      >
                        {openAvailableSlots.map(s => (
                          <option key={s.id} value={s.start_at}>
                            {s.slot_date} · {formatSlotTime(s.start_at, s.timezone)}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={!rescheduleSlotStart || busyAction === 'resched'}
                        onClick={() =>
                          runAction('resched', async () => {
                            await postConciergeAction('manage-booking', {
                              mentorId: mentor.id,
                              bookingId: rescheduleTarget.id,
                              operation: 'reschedule',
                              newStartAt: rescheduleSlotStart,
                            })
                            setRescheduleTarget(null)
                            toast('Booking rescheduled & notifications dispatched.', 'success')
                            await load()
                          })
                        }
                        className="hmc-cta-pill !min-h-[40px] !text-xs"
                      >
                        <span>Confirm Reschedule</span>
                        <span className="hmc-cta-dot" aria-hidden="true">
                          <Check />
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ─── TAB 5: EMAILS & TEMPLATES ─── */}
          {activeTab === 'notifications' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-6 hmc-card p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="hmc-display text-lg font-bold text-[#201E20]">Email Template Previewer</h2>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#501C2B]">
                    Resend · hello@helpamart.com
                  </span>
                </div>

                <select
                  value={inspectTemplate}
                  onChange={e => setInspectTemplate(e.target.value)}
                  className="hmc-field"
                  aria-label="Choose email template to inspect"
                >
                  {EMAIL_KINDS.map(k => (
                    <option key={k.id} value={k.id}>
                      {k.label}
                    </option>
                  ))}
                </select>

                {templatePreview && (
                  <p className="text-xs font-semibold text-[#201E20] bg-[#FAF7F2] rounded-xl px-3.5 py-2 border border-[#E5DDD5]">
                    Subject: {templatePreview.subject}
                  </p>
                )}

                {loadingTemplate ? (
                  <div className="h-72 flex items-center justify-center text-[#501C2B]">
                    <Loader2 className="w-5 h-5 animate-spin" />
                  </div>
                ) : templatePreview ? (
                  <iframe
                    title="Concierge email visual preview"
                    srcDoc={templatePreview.html}
                    sandbox=""
                    className="w-full h-[500px] rounded-2xl border border-[#E5DDD5] bg-[#FAF7F2]"
                  />
                ) : null}
              </div>

              <div className="lg:col-span-6 hmc-card p-5 space-y-4">
                <h2 className="hmc-display text-lg font-bold text-[#201E20]">
                  Delivery Queue &amp; Reminder Logs ({detail.emailLogs.length})
                </h2>
                {detail.emailLogs.length === 0 ? (
                  <p className="text-sm text-[#615D60] py-8 text-center">
                    No outgoing emails dispatched yet for this mentor.
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
                    {detail.emailLogs.map(log => (
                      <div
                        key={log.id}
                        className="rounded-xl border border-[#E5DDD5] bg-[#FAF7F2] p-3.5 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#201E20] truncate">{log.subject}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              log.status === 'sent'
                                ? 'bg-[#ECFDF5] text-[#166534]'
                                : log.status === 'queued'
                                  ? 'bg-[#EEF2FF] text-[#3730A3]'
                                  : 'bg-[#FEF2F2] text-[#991B1B]'
                            }`}
                          >
                            {log.status}
                          </span>
                        </div>
                        <p className="text-[#615D60]">
                          {log.kind} · To: {log.recipient_email} · {new Date(log.created_at).toLocaleString('en-IN')}
                        </p>
                        {log.last_error && (
                          <p className="text-[#991B1B]">{log.last_error}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ─── TAB 6: ACTIVITY & SAFE ARCHIVAL ─── */}
          {activeTab === 'activity' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 hmc-card p-5 sm:p-6 space-y-4">
                <h2 className="hmc-display text-lg font-bold text-[#201E20] flex items-center gap-2">
                  <History className="w-4 h-4 text-[#501C2B]" aria-hidden="true" />
                  Audit &amp; Review Activity
                </h2>

                {detail.auditLogs.length === 0 && detail.history.length === 0 ? (
                  <p className="text-sm text-[#615D60]">No activity entries recorded yet.</p>
                ) : (
                  <ol className="space-y-2.5">
                    {detail.auditLogs.map(entry => (
                      <li key={entry.id} className="rounded-xl border border-[#E5DDD5] bg-[#FAF7F2] p-3 text-xs">
                        <div className="flex justify-between gap-2 font-semibold text-[#201E20]">
                          <span>{entry.action}</span>
                          <span className="text-[#615D60] tabular-nums">
                            {new Date(entry.created_at).toLocaleString('en-IN')}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>

              <div className="lg:col-span-5 hmc-card p-5 sm:p-6 space-y-4 border-[#FECACA]">
                <h2 className="hmc-display text-lg font-bold text-[#201E20]">Lifecycle Safety</h2>
                <p className="text-xs text-[#615D60] leading-relaxed">
                  Archiving soft-removes the mentor from public discovery without deleting past bookings, notifications, or calendar records. You can restore anytime.
                </p>

                {mentor.archived_at ? (
                  <button
                    type="button"
                    disabled={busyAction === 'restore'}
                    onClick={() =>
                      runAction('restore', async () => {
                        await archiveOrRestoreConciergeMentor(mentor.id, mentor.updated_at, 'restore', 'Restored via Concierge')
                        toast('Mentor profile restored to paused state.', 'success')
                        await load()
                      })
                    }
                    className="hmc-btn-soft w-full"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    Restore Archived Mentor
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyAction === 'archive'}
                    onClick={() =>
                      runAction('archive', async () => {
                        if (!window.confirm(`Archive ${mentor.name}? Existing historical bookings remain intact.`)) return
                        await archiveOrRestoreConciergeMentor(mentor.id, mentor.updated_at, 'archive', 'Archived via Concierge')
                        toast('Mentor archived safely.', 'success')
                        await load()
                      })
                    }
                    className="hmc-btn-soft w-full !text-[#991B1B] !border-[#FECACA]"
                  >
                    <Archive className="w-4 h-4" aria-hidden="true" />
                    Archive Mentor Profile (Soft Delete)
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </ConciergeShell>
  )
}
