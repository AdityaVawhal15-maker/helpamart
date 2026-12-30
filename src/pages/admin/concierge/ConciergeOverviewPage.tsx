import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  Crown,
  Edit3,
  Eye,
  PauseCircle,
  PlayCircle,
  Plus,
  Search,
  Sparkles,
  UserCheck,
} from 'lucide-react'
import { ConciergeShell } from '@/components/concierge/ConciergeShell'
import { formatConciseIdentity } from '@/components/mentor-redesign/mentorPresentation'
import { useToast } from '@/components/ui/Toast'
import {
  ConciergeApiError,
  fetchConciergeOverview,
  postConciergeAction,
  type ConciergeMentorRecord,
  type ConciergeOverviewResponse,
} from '@/lib/conciergeApi'

type FilterPill =
  | 'all'
  | 'draft'
  | 'pending_approval'
  | 'published'
  | 'weekly_confirmed'
  | 'complimentary'
  | 'unclaimed'
  | 'paused'

const FILTERS: ReadonlyArray<{ id: FilterPill; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'draft', label: 'Drafts' },
  { id: 'pending_approval', label: 'Awaiting Approval' },
  { id: 'published', label: 'Published' },
  { id: 'weekly_confirmed', label: 'Weekly Confirmed' },
  { id: 'complimentary', label: 'Complimentary ₹0' },
  { id: 'unclaimed', label: 'Unclaimed' },
  { id: 'paused', label: 'Paused & Archived' },
]

function approvalBadge(state?: string) {
  if (state === 'approved') return { label: 'Profile Approved', cls: 'bg-[#ECFDF5] text-[#166534] border-[#BBF7D0]' }
  if (state === 'revision_requested') return { label: 'Revision Needed', cls: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]' }
  return { label: 'Pending Approval', cls: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]' }
}

function claimBadge(status?: string) {
  if (status === 'claimed') return { label: 'Claimed', cls: 'bg-[#F3EDE6] text-[#30121C] border-[#E2D5C8]' }
  if (status === 'invited') return { label: 'Invite Sent', cls: 'bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]' }
  return { label: 'Unclaimed', cls: 'bg-[#FAF7F2] text-[#615D60] border-[#E5DDD5]' }
}

export default function ConciergeOverviewPage() {
  const { toast } = useToast()
  const navigate = useNavigate()
  const [data, setData] = useState<ConciergeOverviewResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [migrationPending, setMigrationPending] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<FilterPill>('all')
  const [busyId, setBusyId] = useState<string | null>(null)

  async function load() {
    setLoading(true)
    setError('')
    setMigrationPending(false)
    try {
      const res = await fetchConciergeOverview()
      setData(res)
    } catch (err: any) {
      if (err instanceof ConciergeApiError && err.migrationPending) {
        setMigrationPending(true)
      }
      setError(err?.message || 'Unable to load Mentor Concierge workspace.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const filteredMentors = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (data?.mentors || []).filter(m => {
      if (filter === 'draft' && (m.status !== 'draft' || m.archived_at)) return false
      if (filter === 'pending_approval' && (m.conciergeMeta?.profileApprovalState === 'approved' || m.archived_at)) return false
      if (filter === 'published' && (m.status !== 'published' || m.archived_at)) return false
      if (filter === 'weekly_confirmed' && (m.availability_confirmation_mode !== 'weekly_confirmed' || m.archived_at)) return false
      if (filter === 'complimentary' && (!m.complimentary_enabled || m.archived_at)) return false
      if (filter === 'unclaimed' && (m.conciergeMeta?.claimStatus === 'claimed' || m.archived_at)) return false
      if (filter === 'paused' && m.status !== 'paused' && !m.archived_at) return false

      if (!q) return true
      const hay = [m.name, m.role, m.company, m.location, ...(m.skills || []), ...(m.categories || [])]
        .join(' ')
        .toLowerCase()
      return hay.includes(q)
    })
  }, [data?.mentors, filter, search])

  async function handleQuickTogglePublish(mentor: ConciergeMentorRecord) {
    if (busyId) return
    const targetStatus = mentor.status === 'published' ? 'paused' : 'published'
    setBusyId(mentor.id)
    try {
      await postConciergeAction('toggle-publish', { mentorId: mentor.id, targetStatus })
      toast(
        targetStatus === 'published'
          ? `${mentor.name} is now live on Helpamart.`
          : `${mentor.name}'s profile is paused from public discovery.`,
        'success',
      )
      await load()
    } catch (err: any) {
      toast(err?.message || 'Could not update publish status.', 'error')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <ConciergeShell
      eyebrow="Helpamart Concierge"
      title="Executive mentor onboarding, weekly schedules & quiet care."
      subtitle="Onboard distinguished leaders cleanly on their behalf, refine portraits, confirm weekly availability before slots go live, and let them claim access whenever they wish."
      actions={
        <>
          <Link to="/admin/mentor-concierge/new" className="hmc-cta-pill">
            <span>Onboard Executive Mentor</span>
            <span className="hmc-cta-dot" aria-hidden="true">
              <Plus />
            </span>
          </Link>
        </>
      }
    >
      {migrationPending && (
        <div
          role="alert"
          className="mb-6 rounded-2xl border border-[#F59E0B]/40 bg-[#FFFBEB] p-5 text-sm text-[#78350F] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#D97706]" aria-hidden="true" />
            <div>
              <p className="font-bold text-[#451A03]">Concierge database migration pending review</p>
              <p className="mt-1 text-xs leading-relaxed">
                Apply{' '}
                <code className="px-1.5 py-0.5 rounded bg-[#FEF3C7] font-mono">
                  supabase/migrations/20261230000000_helpamart_mentor_concierge.sql
                </code>{' '}
                to authorized project <code className="font-mono">evprwbxuwrmevnutrfpj</code> after backup verification to enable persistent Concierge records.
              </p>
            </div>
          </div>
          <button type="button" onClick={load} className="hmc-btn-soft shrink-0 !min-h-[38px] !text-xs">
            Recheck status
          </button>
        </div>
      )}

      {error && !migrationPending && (
        <div role="alert" className="mb-6 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B]">
          {error}
        </div>
      )}

      {/* Executive Summary Strip */}
      <section aria-label="Concierge metrics" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5 mb-7">
        {[
          { label: 'Managed Mentors', value: data?.summary.totalMentors ?? 0, icon: Crown },
          { label: 'Live Publicly', value: data?.summary.publishedMentors ?? 0, icon: CheckCircle2 },
          { label: 'Awaiting Approval', value: data?.summary.pendingApproval ?? 0, icon: Clock },
          { label: 'Unclaimed', value: data?.summary.unclaimedMentors ?? 0, icon: UserCheck },
          { label: 'Open Weekly Slots', value: data?.summary.openConfirmedSlots ?? 0, icon: Calendar },
          { label: 'Upcoming 1:1s', value: data?.summary.upcomingSessions ?? 0, icon: Sparkles },
        ].map(stat => {
          const Icon = stat.icon
          return (
            <div key={stat.label} className="hmc-card p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between text-[#501C2B]">
                <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#615D60]">
                  {stat.label}
                </span>
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              </div>
              <p className="hmc-display text-2xl sm:text-[28px] font-bold text-[#201E20] tabular-nums">
                {loading ? '—' : stat.value}
              </p>
            </div>
          )
        })}
      </section>

      {/* Search & Filter Row */}
      <section className="hmc-card p-4 sm:p-5 mb-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#615D60] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search managed mentors by name, role, company, or expertise..."
              aria-label="Search managed mentors"
              className="hmc-field !pl-10"
            />
          </div>
          <span className="text-xs font-semibold text-[#615D60] shrink-0 tabular-nums">
            Showing {filteredMentors.length} of {data?.mentors.length ?? 0}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter managed mentors">
          {FILTERS.map(f => {
            const active = filter === f.id
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(f.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#501C2B] text-[#FAF7F2] border-[#501C2B]'
                    : 'bg-[#FAF7F2] text-[#615D60] border-[#E5DDD5] hover:border-[#501C2B]/40 hover:text-[#201E20]'
                }`}
              >
                {f.label}
              </button>
            )
          })}
        </div>
      </section>

      {/* Mentor List or Calm Empty State */}
      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="hmc-card p-6 h-36 animate-pulse bg-white/70" />
          ))}
        </div>
      ) : filteredMentors.length === 0 ? (
        <div className="hmc-card p-10 sm:p-14 text-center max-w-2xl mx-auto">
          <div className="w-14 h-14 rounded-2xl bg-[#F3EDE6] border border-[#E5DDD5] flex items-center justify-center mx-auto mb-5 text-[#501C2B]">
            <Crown className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="hmc-display text-2xl font-bold text-[#201E20]">
            {(data?.mentors.length || 0) === 0
              ? 'Bring your first mentor onboard.'
              : 'No mentors match this view.'}
          </h2>
          <p className="mt-2.5 text-sm text-[#615D60] max-w-md mx-auto leading-relaxed">
            {(data?.mentors.length || 0) === 0
              ? 'Create a polished draft profile, crop their circular portrait cleanly, generate a private preview link, and confirm weekly dates when they are ready.'
              : 'Try adjusting your search keywords or clearing filters.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {(data?.mentors.length || 0) > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  setFilter('all')
                }}
                className="hmc-btn-soft"
              >
                Reset filters
              </button>
            )}
            <Link to="/admin/mentor-concierge/new" className="hmc-cta-pill">
              <span>Onboard Executive Mentor</span>
              <span className="hmc-cta-dot" aria-hidden="true">
                <ArrowUpRight />
              </span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredMentors.map(m => {
            const approval = approvalBadge(m.conciergeMeta?.profileApprovalState)
            const claim = claimBadge(m.conciergeMeta?.claimStatus)
            const cropBackdrop = m.conciergeMeta?.portraitCrop?.backdrop || '#F1D1BB'
            const isArchived = Boolean(m.archived_at)
            const isLive = m.status === 'published' && !isArchived

            return (
              <article
                key={m.id}
                className="hmc-card p-5 sm:p-6 transition-shadow hover:shadow-[0_14px_34px_rgba(48,18,28,0.08)]"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                  <div className="flex items-start gap-4 min-w-0 flex-1">
                    <div
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl flex items-center justify-center shrink-0 border border-[#E5DDD5] p-1.5"
                      style={{ backgroundColor: cropBackdrop }}
                    >
                      {m.photo_url ? (
                        <img
                          src={m.photo_url}
                          alt={m.name}
                          className="w-full h-full object-cover rounded-full"
                        />
                      ) : (
                        <span className="hmc-display font-bold text-xl text-[#501C2B]">
                          {m.name.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="hmc-display text-lg sm:text-xl font-bold text-[#201E20]">
                          <Link
                            to={`/admin/mentor-concierge/${m.id}`}
                            className="hover:text-[#501C2B] transition-colors"
                          >
                            {m.name}
                          </Link>
                        </h2>

                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                            isArchived
                              ? 'bg-neutral-100 text-neutral-700 border-neutral-300'
                              : isLive
                                ? 'bg-[#30121C] text-[#FAF7F2] border-[#30121C]'
                                : m.status === 'paused'
                                  ? 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]'
                                  : 'bg-[#FAF7F2] text-[#615D60] border-[#E5DDD5]'
                          }`}
                        >
                          {isArchived ? 'Archived' : isLive ? 'Published Live' : m.status === 'paused' ? 'Paused' : 'Draft'}
                        </span>

                        <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${approval.cls}`}>
                          {approval.label}
                        </span>
                        <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${claim.cls}`}>
                          {claim.label}
                        </span>
                      </div>

                      <p className="text-sm font-medium text-[#453E42] truncate">
                        {formatConciseIdentity(m.role, m.company)}
                        {m.location ? ` · ${m.location}` : ''}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#615D60]">
                        <span>
                          <strong className="text-[#201E20]">
                            {m.complimentary_enabled ? 'Complimentary (₹0)' : 'Paid INR'}
                          </strong>
                        </span>
                        <span>
                          {m.availability_confirmation_mode === 'weekly_confirmed'
                            ? `${m.metrics?.availableSlotsCount ?? 0} confirmed slots open (${m.metrics?.unconfirmedSlotsCount ?? 0} awaiting confirmation)`
                            : 'Recurring schedule'}
                        </span>
                        <span>
                          {m.metrics?.upcomingBookings ?? 0} upcoming · {m.metrics?.completedBookings ?? 0} completed
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Quick Operations Bar */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Link
                      to={`/admin/mentor-concierge/${m.id}`}
                      className="hmc-cta-pill !min-h-[40px] !text-xs"
                    >
                      <span>Open Workspace</span>
                      <span className="hmc-cta-dot" aria-hidden="true">
                        <ArrowUpRight />
                      </span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => navigate(`/admin/mentor-concierge/${m.id}/availability`)}
                      className="hmc-btn-soft !min-h-[40px] !px-3.5 !text-xs"
                    >
                      <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                      Plan Week
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate(`/admin/mentor-concierge/${m.id}/edit`)}
                      className="hmc-btn-soft !min-h-[40px] !px-3.5 !text-xs"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate(`/admin/mentor-concierge/${m.id}/preview`)}
                      className="hmc-btn-soft !min-h-[40px] !px-3.5 !text-xs"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      Preview
                    </button>

                    {!isArchived && (
                      <button
                        type="button"
                        disabled={busyId === m.id}
                        onClick={() => handleQuickTogglePublish(m)}
                        className="hmc-btn-soft !min-h-[40px] !px-3.5 !text-xs"
                      >
                        {isLive ? (
                          <>
                            <PauseCircle className="w-3.5 h-3.5 text-[#92400E]" aria-hidden="true" />
                            Pause
                          </>
                        ) : (
                          <>
                            <PlayCircle className="w-3.5 h-3.5 text-[#166534]" aria-hidden="true" />
                            Publish
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </ConciergeShell>
  )
}
