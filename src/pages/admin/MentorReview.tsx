import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertCircle,
  Bell,
  Briefcase,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  ExternalLink,
  FileText,
  LayoutDashboard,
  Mail,
  Menu,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'
import { calculateRevenueSplit, formatInr } from '@/lib/revenue'

type SectionId =
  | 'overview'
  | 'applications'
  | 'mentors'
  | 'users'
  | 'bookings'
  | 'payments'
  | 'meet_calendar'
  | 'email_monitoring'
  | 'payouts'
  | 'enquiries'
  | 'udaan'
  | 'notifications'
  | 'audit'
  | 'settings'

type Application = {
  id: string
  user_id?: string
  slug?: string
  updated_at: string
  name: string
  role: string
  company?: string
  location?: string
  intro?: string
  about?: string
  photo_url?: string
  verification_state: string
  status?: string
  archived_at?: string | null
  skills?: string[]
  categories?: string[]
  education?: string
  years_experience?: number
  linkedin_url?: string
  website_url?: string
  language_details?: Array<{ name?: string; code?: string }>
  services?: Array<{ title?: string; durationMinutes?: number; priceCents?: number; currency?: string }>
  review_requested_at?: string
  history?: Array<{ action: string; note?: string; previous_state?: string; next_state?: string; created_at: string }>
}

const SIDEBAR_ITEMS: Array<{ id: SectionId; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'applications', label: 'Mentor Applications', icon: ClipboardCheck },
  { id: 'mentors', label: 'Mentor Directory', icon: Users },
  { id: 'users', label: 'Students', icon: Users },
  { id: 'bookings', label: 'Bookings', icon: CalendarCheck },
  { id: 'payments', label: 'Revenue & Payments', icon: CreditCard },
  { id: 'meet_calendar', label: 'Meet & Calendar', icon: Activity },
  { id: 'email_monitoring', label: 'Email Monitoring', icon: Mail },
  { id: 'payouts', label: 'Mentor Payouts', icon: Wallet },
  { id: 'enquiries', label: 'Contact Enquiries', icon: Mail },
  { id: 'udaan', label: 'Udaan 30', icon: Sparkles },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'audit', label: 'Audit Logs', icon: FileText },
  { id: 'settings', label: 'System Health', icon: Settings },
]

const TRANSITIONS: Record<string, string[]> = {
  submitted: ['start', 'approve', 'changes_requested', 'reject'],
  under_review: ['approve', 'changes_requested', 'reject'],
  changes_requested: ['start', 'approve', 'reject'],
  approved: ['suspend'],
  suspended: ['reactivate'],
}

const STATUS_BADGE: Record<string, string> = {
  submitted: 'bg-lavender text-ink',
  under_review: 'bg-lavender/70 text-ink',
  changes_requested: 'bg-coral/20 text-ink',
  approved: 'bg-lime text-ink',
  published: 'bg-lime text-ink',
  rejected: 'bg-warm-grey text-secondary',
  suspended: 'bg-coral/25 text-ink',
  sent: 'bg-lime text-ink',
  queued: 'bg-lavender text-ink',
  paused: 'bg-coral/25 text-ink',
  dead: 'bg-coral/35 text-ink',
  completed: 'bg-lime text-ink',
  confirmed: 'bg-lime text-ink',
  cancelled: 'bg-warm-grey text-secondary',
}

async function adminFetch(path: string, body?: object) {
  const { data } = await supabase.auth.getSession()
  if (!data.session) throw Error('Sign in with an administrator account.')
  const res = await fetch(path, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: 'Bearer ' + data.session.access_token,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw Error(json.error || 'Request failed.')
  return json
}

function StatusPill({ value }: { value: string }) {
  const key = String(value || '').toLowerCase()
  const cls = STATUS_BADGE[key] || 'bg-warm-grey text-ink'
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${cls}`}>
      {key.replaceAll('_', ' ') || '—'}
    </span>
  )
}

export default function MentorReview() {
  const { user, logout } = useAuth()
  const [section, setSection] = useState<SectionId>('overview')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [refreshTick, setRefreshTick] = useState(0)

  // Overview state
  const [overview, setOverview] = useState<{
    counts: Record<string, number>
    revenue?: { grossRevenueCents: number; mentorEarningsCents: number; platformCommissionCents: number }
    circuitState?: { state: string; reason: string | null; available: boolean }
    enabled?: boolean
  } | null>(null)

  // Applications state
  const [appStateFilter, setAppStateFilter] = useState('submitted')
  const [apps, setApps] = useState<Application[]>([])
  const [appOffset, setAppOffset] = useState(0)
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [docs, setDocs] = useState<Record<string, string[]>>({})

  // Generic table view state
  const [rows, setRows] = useState<Array<Record<string, unknown> & { id: string }>>([])
  const [tableOffset, setTableOffset] = useState(0)
  const [migrationPending, setMigrationPending] = useState(false)
  const [settingsData, setSettingsData] = useState<Record<string, unknown> | null>(null)

  const [busy, setBusy] = useState(false)
  const [banner, setBanner] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null)
  const [bookingStatusFilter, setBookingStatusFilter] = useState('all')
  const [selectedBooking, setSelectedBooking] = useState<(Record<string, unknown> & { id: string }) | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string; status?: string; updatedAt?: string } | null>(null)
  const [deleteReason, setDeleteReason] = useState('')
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [showArchivedMentors, setShowArchivedMentors] = useState(false)

  useEffect(() => {
    let live = true
    setBusy(true)
    setBanner(null)
    setMigrationPending(false)

    const load = async () => {
      if (section === 'overview') {
        const data = await adminFetch('/api/admin-mentors?view=overview')
        if (live) setOverview(data)
      } else if (section === 'applications') {
        const data = await adminFetch(`/api/admin-mentors?offset=${appOffset}&state=${appStateFilter}`)
        if (live) setApps(data.applications || [])
      } else if (section === 'settings') {
        const data = await adminFetch('/api/admin-mentors?view=settings')
        if (live) setSettingsData(data.settings || null)
      } else {
        const data = await adminFetch(`/api/admin-mentors?view=${section}&offset=${tableOffset}`)
        if (live) {
          setRows(data.rows || [])
          setMigrationPending(Boolean(data.migrationPending))
        }
      }
    }

    load()
      .catch(err => {
        if (live) setBanner({ tone: 'err', text: (err as Error).message || 'Unable to load view.' })
      })
      .finally(() => {
        if (live) setBusy(false)
      })

    return () => {
      live = false
    }
  }, [section, appStateFilter, appOffset, tableOffset, refreshTick])

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return apps
    return apps.filter(
      a =>
        a.name?.toLowerCase().includes(q) ||
        a.role?.toLowerCase().includes(q) ||
        a.company?.toLowerCase().includes(q) ||
        (a.skills || []).some(s => s.toLowerCase().includes(q)),
    )
  }, [apps, search])

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rows
    return rows.filter(r => JSON.stringify(r).toLowerCase().includes(q))
  }, [rows, search])

  async function decide(app: Application, decision: string) {
    const memo = notes[app.id]?.trim() || null
    if (decision === 'reject' && !memo) {
      setBanner({ tone: 'err', text: 'Please enter a reason before rejecting this application.' })
      return
    }
    if (decision === 'archive' && !window.confirm(`Archive ${app.name}'s mentor profile? Historical bookings remain preserved.`)) {
      return
    }
    setBusy(true)
    setBanner(null)
    try {
      const res = await adminFetch('/api/admin-mentors', {
        id: app.id,
        updatedAt: app.updated_at,
        decision,
        note: memo,
      })
      if (decision === 'documents') {
        setDocs({ [app.id]: res.documents || [] })
        setBanner({
          tone: 'ok',
          text: res.documents?.length ? 'Private document links expire in 60 seconds.' : 'No verification documents uploaded.',
        })
        return
      }
      setDocs({})
      setNotes(prev => ({ ...prev, [app.id]: '' }))
      const emailNote = res.notificationStatus ? ` (Email status: ${res.notificationStatus})` : ''
      setBanner({ tone: 'ok', text: `Decision saved${emailNote}.` })
      setRefreshTick(t => t + 1)
    } catch (err) {
      setBanner({ tone: 'err', text: (err as Error).message })
    } finally {
      setBusy(false)
    }
  }

  async function retryMeeting(bookingId: string) {
    if (!window.confirm('Retry Google Calendar & Meet provisioning for this verified booking?')) return
    setBusy(true)
    setBanner(null)
    try {
      await adminFetch('/api/admin-mentors?view=bookings', { action: 'booking.retry_meeting', subject: bookingId })
      setBanner({ tone: 'ok', text: 'Meeting provisioning succeeded.' })
      setSelectedBooking(null)
      setRefreshTick(t => t + 1)
    } catch (err) {
      setBanner({ tone: 'err', text: (err as Error).message })
    } finally {
      setBusy(false)
    }
  }

  async function runRecoveryAction(action: 'booking.recheck_payment' | 'booking.retry_calendar' | 'booking.reconcile' | 'email.retry_failed', subject: string, confirmText: string) {
    if (!window.confirm(confirmText)) return
    setBusy(true)
    setBanner(null)
    try {
      const res = await adminFetch(`/api/admin-mentors?view=${section}`, { action, subject })
      setBanner({ tone: 'ok', text: res.paymentStatus ? `Server check completed (payment status: ${String(res.paymentStatus)}).` : 'Recovery action completed.' })
      setRefreshTick(t => t + 1)
    } catch (err) {
      setBanner({ tone: 'err', text: (err as Error).message })
    } finally {
      setBusy(false)
    }
  }

  async function confirmArchiveMentor() {
    if (!deleteTarget) return
    if (deleteReason.trim().length < 5) {
      setBanner({ tone: 'err', text: 'Please provide a brief reason (at least 5 characters) before removing a mentor profile.' })
      return
    }
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      setBanner({ tone: 'err', text: 'Type DELETE to confirm archiving this mentor profile.' })
      return
    }
    setBusy(true)
    setBanner(null)
    try {
      await adminFetch('/api/admin-mentors', {
        id: deleteTarget.id,
        updatedAt: deleteTarget.updatedAt || new Date().toISOString(),
        decision: 'archive',
        note: deleteReason.trim(),
      })
      setBanner({ tone: 'ok', text: `${deleteTarget.name} has been archived and removed from public discovery. Historical bookings remain intact.` })
      setDeleteTarget(null)
      setDeleteReason('')
      setDeleteConfirmText('')
      setRefreshTick(t => t + 1)
    } catch (err) {
      setBanner({ tone: 'err', text: (err as Error).message })
    } finally {
      setBusy(false)
    }
  }

  async function restoreMentorProfile(row: Record<string, unknown> & { id: string }) {
    if (!window.confirm(`Restore ${String(row.name || 'this mentor')}? It will return in paused/draft state for review.`)) return
    setBusy(true)
    setBanner(null)
    try {
      await adminFetch('/api/admin-mentors', {
        id: row.id,
        updatedAt: String(row.updated_at || new Date().toISOString()),
        decision: 'restore',
        note: 'Restored from Mentor Directory',
      })
      setBanner({ tone: 'ok', text: `${String(row.name || 'Mentor')} restored.` })
      setRefreshTick(t => t + 1)
    } catch (err) {
      setBanner({ tone: 'err', text: (err as Error).message })
    } finally {
      setBusy(false)
    }
  }

  async function resetCircuitBreaker() {
    if (!window.confirm('Reset the SMTP circuit breaker to CLOSED? Only do this after confirming Hostinger SMTP credentials work.')) return
    setBusy(true)
    try {
      await adminFetch('/api/admin-mentors?view=settings', { action: 'circuit.reset', subject: 'default' })
      setBanner({ tone: 'ok', text: 'SMTP circuit breaker reset to closed.' })
      setRefreshTick(t => t + 1)
    } catch (err) {
      setBanner({ tone: 'err', text: (err as Error).message })
    } finally {
      setBusy(false)
    }
  }

  const activeItem = SIDEBAR_ITEMS.find(i => i.id === section) || SIDEBAR_ITEMS[0]
  const counts = overview?.counts || {}
  const revenue = overview?.revenue || { grossRevenueCents: 0, mentorEarningsCents: 0, platformCommissionCents: 0 }

  return (
    <div className="min-h-screen bg-ivory text-ink flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-warm-grey bg-white sticky top-0 h-screen">
        <div className="px-6 py-5 border-b border-warm-grey flex items-center gap-3">
          <img src="/brand/helpamart-monogram.svg" alt="Helpamart" width={30} height={29} className="h-7 w-auto" />
          <div>
            <p className="text-sm font-semibold text-ink leading-none">Helpamart</p>
            <p className="text-[11px] text-secondary mt-1">Admin Command</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Admin navigation">
          {SIDEBAR_ITEMS.map(item => {
            const Icon = item.icon
            const active = section === item.id
            const badge =
              item.id === 'applications' && counts.submitted
                ? counts.submitted
                : item.id === 'notifications' && counts.failed_notifications
                  ? counts.failed_notifications
                  : null
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id)
                  setTableOffset(0)
                  setSearch('')
                }}
                className={`w-full flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active ? 'bg-ink text-white' : 'text-secondary hover:bg-ivory hover:text-ink'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {badge !== null && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      active ? 'bg-lime text-ink' : 'bg-coral/20 text-ink'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            )
          })}

          <div className="pt-4 mt-4 border-t border-warm-grey space-y-1">
            <Link
              to="/admin/mentor-concierge"
              className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-secondary hover:bg-ivory hover:text-ink"
            >
              <Sparkles className="w-4 h-4 text-maroon" />
              Mentor Concierge
            </Link>
            <Link
              to="/admin/courses"
              className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-secondary hover:bg-ivory hover:text-ink"
            >
              <Sparkles className="w-4 h-4" />
              Learning Studio
            </Link>
            <Link
              to="/admin/careers"
              className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-secondary hover:bg-ivory hover:text-ink"
            >
              <Briefcase className="w-4 h-4" />
              Careers Admin
            </Link>
            <Link
              to="/admin/meet"
              className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-secondary hover:bg-ivory hover:text-ink"
            >
              <ShieldCheck className="w-4 h-4" />
              Google Meet &amp; Security
            </Link>
          </div>
        </nav>

        <div className="p-4 border-t border-warm-grey space-y-2">
          <div className="flex items-center gap-2 text-xs text-secondary">
            <span className="w-2 h-2 rounded-full bg-lime border border-ink/20" />
            <span className="truncate">{user?.email || 'Owner Admin'}</span>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="text-xs font-medium text-secondary hover:text-ink underline underline-offset-4"
          >
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-ink/40" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white h-full flex flex-col p-4 overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-warm-grey mb-3">
              <span className="text-sm font-semibold text-ink">Admin Command</span>
              <button type="button" onClick={() => setMobileMenuOpen(false)} aria-label="Close navigation">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-1">
              {SIDEBAR_ITEMS.map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id)
                    setTableOffset(0)
                    setMobileMenuOpen(false)
                  }}
                  className={`w-full text-left rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                    section === item.id ? 'bg-ink text-white' : 'text-secondary hover:bg-ivory'
                  }`}
                >
                  {item.label}
                </button>
              ))}
              <Link to="/admin/mentor-concierge" className="block rounded-xl px-3.5 py-2.5 text-sm font-semibold text-maroon hover:bg-ivory">
                Mentor Concierge
              </Link>
              <Link to="/admin/courses" className="block rounded-xl px-3.5 py-2.5 text-sm font-medium text-secondary hover:bg-ivory">
                Learning Studio
              </Link>
              <Link to="/admin/careers" className="block rounded-xl px-3.5 py-2.5 text-sm font-medium text-secondary hover:bg-ivory">
                Careers Admin
              </Link>
              <Link to="/admin/meet" className="block rounded-xl px-3.5 py-2.5 text-sm font-medium text-secondary hover:bg-ivory">
                Google Meet &amp; Security
              </Link>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-warm-grey px-5 sm:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              className="lg:hidden p-2 rounded-xl border border-warm-grey"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-secondary">
                Admin / {activeItem.label}
              </p>
              <h1 className="text-lg sm:text-xl font-semibold text-ink truncate">{activeItem.label}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 rounded-full border border-warm-grey bg-ivory px-3.5 py-1.5">
              <Search className="w-3.5 h-3.5 text-secondary" />
              <input
                type="search"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search current view…"
                aria-label="Search current view"
                className="bg-transparent text-xs text-ink outline-none w-40"
              />
            </div>
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-lime/60 px-3 py-1 text-[11px] font-semibold text-ink">
              <ShieldCheck className="w-3.5 h-3.5" />
              MFA Verified
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={() => setRefreshTick(t => t + 1)}
              className="p-2 rounded-full border border-warm-grey hover:bg-ivory disabled:opacity-50"
              aria-label="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </header>

        <main className="p-5 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
          {banner && (
            <div
              role="status"
              className={`rounded-2xl border px-4 py-3 text-sm font-medium flex items-center gap-2 ${
                banner.tone === 'ok'
                  ? 'bg-lime/25 border-lime text-ink'
                  : 'bg-coral/15 border-coral text-ink'
              }`}
            >
              {banner.tone === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
              <span>{banner.text}</span>
            </div>
          )}

          {/* OVERVIEW */}
          {section === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: 'Published Mentors', value: counts.published ?? 0 },
                  { label: 'Pending Applications', value: counts.submitted ?? 0 },
                  { label: 'Registered Students', value: counts.profiles ?? 0 },
                  { label: 'Upcoming Sessions', value: counts.upcoming_sessions ?? 0 },
                  { label: 'Gross Revenue', value: formatInr(revenue.grossRevenueCents) },
                  { label: 'Helpamart Share (30%)', value: formatInr(revenue.platformCommissionCents) },
                  { label: 'Mentor Share (70%)', value: formatInr(revenue.mentorEarningsCents) },
                  { label: 'Failed / Paused Emails', value: counts.failed_notifications ?? 0 },
                ].map(kpi => (
                  <div key={kpi.label} className="rounded-2xl bg-white border border-warm-grey p-5">
                    <p className="text-xs font-medium text-secondary">{kpi.label}</p>
                    <p className="mt-2 text-2xl font-semibold text-ink tabular-nums">{kpi.value}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-2xl bg-white border border-warm-grey p-6 space-y-4">
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-ink" />
                    <h2 className="text-base font-semibold text-ink">Needs your attention</h2>
                  </div>
                  <div className="space-y-2.5 text-sm">
                    <button
                      type="button"
                      onClick={() => { setSection('applications'); setAppStateFilter('submitted') }}
                      className="w-full flex items-center justify-between rounded-xl border border-warm-grey px-4 py-3 hover:bg-ivory"
                    >
                      <span>Pending mentor applications</span>
                      <StatusPill value={`${counts.submitted ?? 0} open`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSection('enquiries')}
                      className="w-full flex items-center justify-between rounded-xl border border-warm-grey px-4 py-3 hover:bg-ivory"
                    >
                      <span>Contact enquiries</span>
                      <span className="font-semibold tabular-nums">{counts.contact_enquiries ?? 0}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSection('notifications')}
                      className="w-full flex items-center justify-between rounded-xl border border-warm-grey px-4 py-3 hover:bg-ivory"
                    >
                      <span>Failed or paused notifications</span>
                      <span className="font-semibold tabular-nums">{counts.failed_notifications ?? 0}</span>
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-warm-grey p-6 space-y-4">
                  <h2 className="text-base font-semibold text-ink">Mentor pipeline breakdown</h2>
                  <div className="space-y-3">
                    {[
                      { label: 'Submitted', value: counts.submitted ?? 0 },
                      { label: 'Under review', value: counts.under_review ?? 0 },
                      { label: 'Changes requested', value: counts.changes_requested ?? 0 },
                      { label: 'Approved', value: counts.approved ?? 0 },
                      { label: 'Suspended', value: counts.suspended ?? 0 },
                    ].map(bar => {
                      const total = Math.max(counts.mentors ?? 1, 1)
                      const pct = Math.min(100, Math.round((bar.value / total) * 100))
                      return (
                        <div key={bar.label} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-secondary">{bar.label}</span>
                            <span className="font-semibold text-ink tabular-nums">{bar.value}</span>
                          </div>
                          <div className="h-2 rounded-full bg-ivory overflow-hidden">
                            <div className="h-full rounded-full bg-ink transition-all" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MENTOR APPLICATIONS */}
          {section === 'applications' && (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-2">
                {['submitted', 'under_review', 'changes_requested', 'approved', 'rejected', 'suspended'].map(state => (
                  <button
                    key={state}
                    type="button"
                    onClick={() => { setAppStateFilter(state); setAppOffset(0); setDocs({}) }}
                    className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize transition-colors ${
                      appStateFilter === state ? 'bg-ink text-white' : 'bg-white border border-warm-grey text-secondary hover:text-ink'
                    }`}
                  >
                    {state.replaceAll('_', ' ')}
                  </button>
                ))}
              </div>

              {!busy && !filteredApps.length && (
                <div className="rounded-2xl bg-white border border-warm-grey p-12 text-center text-sm text-secondary">
                  No applications in <strong>{appStateFilter.replaceAll('_', ' ')}</strong> status.
                </div>
              )}

              {filteredApps.map(app => {
                const firstService = app.services?.[0]
                const previewSplit = firstService?.priceCents ? calculateRevenueSplit(firstService.priceCents) : null
                return (
                  <article key={app.id} className="rounded-3xl bg-white border border-warm-grey p-6 space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="flex items-start gap-4">
                        {app.photo_url?.startsWith(import.meta.env.VITE_SUPABASE_URL + '/storage/v1/object/public/avatars/') ? (
                          <img src={app.photo_url} alt="" className="w-16 h-16 rounded-2xl object-cover border border-warm-grey" />
                        ) : (
                          <div className="w-16 h-16 rounded-2xl bg-lavender flex items-center justify-center text-lg font-semibold text-ink">
                            {app.name?.slice(0, 1) || 'M'}
                          </div>
                        )}
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-lg font-semibold text-ink">{app.name}</h2>
                            <StatusPill value={app.verification_state} />
                          </div>
                          <p className="text-sm text-secondary">{app.role}{app.company ? ` · ${app.company}` : ''}</p>
                          <p className="text-xs text-secondary mt-1">{app.location || 'Location not set'} · {app.years_experience ?? 0} yrs exp</p>
                        </div>
                      </div>
                      {app.slug && app.verification_state === 'approved' && (
                        <Link
                          to={`/mentor/${app.slug}`}
                          target="_blank"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink underline underline-offset-4"
                        >
                          View public profile <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      )}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-sm">
                      <div className="rounded-2xl bg-ivory border border-warm-grey p-4 space-y-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-secondary">Profile Summary</p>
                        <p className="text-ink leading-relaxed">{app.intro || app.about || 'No biography provided.'}</p>
                        {app.education && <p className="text-xs text-secondary"><strong>Education:</strong> {app.education}</p>}
                        {app.skills?.length ? <p className="text-xs text-secondary"><strong>Skills:</strong> {app.skills.join(', ')}</p> : null}
                      </div>

                      <div className="rounded-2xl bg-ivory border border-warm-grey p-4 space-y-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-secondary">Pricing &amp; 70/30 Split</p>
                        {previewSplit ? (
                          <div className="space-y-1 text-xs">
                            <p>Student pays: <strong>{formatInr(previewSplit.priceCents)}</strong></p>
                            <p>Mentor share (70%): <strong>{formatInr(previewSplit.mentorShareCents)}</strong></p>
                            <p>Helpamart share (30%): <strong>{formatInr(previewSplit.platformShareCents)}</strong></p>
                          </div>
                        ) : (
                          <p className="text-xs text-secondary">No priced services configured yet.</p>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="field-label">
                        Review note / reason (sent to mentor on changes requested or rejection)
                        <textarea
                          rows={2}
                          maxLength={3000}
                          value={notes[app.id] || ''}
                          onChange={e => setNotes(prev => ({ ...prev, [app.id]: e.target.value }))}
                          placeholder="Add clear instructions, feedback, or an internal note…"
                          className="field-input mt-1 py-2.5"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {(TRANSITIONS[app.verification_state] || []).map(action => (
                        <button
                          key={action}
                          type="button"
                          disabled={busy}
                          onClick={() => void decide(app, action)}
                          className={action === 'approve' ? 'btn-ink capitalize' : 'btn-outline capitalize'}
                        >
                          {action === 'approve' ? 'Approve and publish' : action.replaceAll('_', ' ')}
                        </button>
                      ))}
                      <button
                        type="button"
                        disabled={busy || !notes[app.id]?.trim()}
                        onClick={() => void decide(app, 'note')}
                        className="btn-outline"
                      >
                        Save note
                      </button>
                      <button type="button" disabled={busy} onClick={() => void decide(app, 'documents')} className="btn-outline">
                        View credentials
                      </button>
                      <button type="button" disabled={busy} onClick={() => void decide(app, app.archived_at ? 'restore' : 'archive')} className="btn-outline">
                        {app.archived_at ? 'Restore profile' : 'Archive profile'}
                      </button>
                    </div>

                    {docs[app.id]?.length ? (
                      <div className="flex flex-wrap gap-3 pt-2 border-t border-warm-grey">
                        {docs[app.id].map((url, idx) => (
                          <a key={idx} href={url} target="_blank" rel="noreferrer" className="text-xs font-semibold text-ink underline">
                            Private credential {idx + 1} (60s)
                          </a>
                        ))}
                      </div>
                    ) : null}
                  </article>
                )
              })}

              <div className="flex gap-3">
                <button type="button" className="btn-outline" disabled={busy || appOffset === 0} onClick={() => setAppOffset(Math.max(0, appOffset - 25))}>
                  Previous
                </button>
                <button type="button" className="btn-outline" disabled={busy || apps.length < 25} onClick={() => setAppOffset(appOffset + 25)}>
                  Next
                </button>
              </div>
            </div>
          )}

          {/* PLATFORM SETTINGS */}
          {section === 'settings' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-2xl bg-white border border-warm-grey p-6 space-y-3 text-sm">
                <h2 className="text-base font-semibold text-ink">Revenue &amp; Pricing Policy</h2>
                <p>Default split: <strong>70% Mentor / 30% Helpamart</strong></p>
                <p>Min session price: <strong>{formatInr(Number((settingsData as any)?.minSessionPriceCents || 4900))}</strong></p>
                <p>Max session price: <strong>{formatInr(Number((settingsData as any)?.maxSessionPriceCents || 5000000))}</strong></p>
                <p className="text-xs text-secondary pt-2">Live payments remain disabled pending owner approval of tax, fee, refund, and settlement policies.</p>
              </div>

              <div className="rounded-2xl bg-white border border-warm-grey p-6 space-y-3 text-sm">
                <h2 className="text-base font-semibold text-ink">Email Providers &amp; Circuit Breakers</h2>
                <p>Primary provider: <strong className="uppercase">{String((settingsData as any)?.primaryProvider || 'resend')}</strong> ({(settingsData as any)?.resendConfigured ? 'API key configured' : 'API key missing'})</p>
                <p>Official sender: <strong>{String((settingsData as any)?.smtpSender || 'Helpamart <hello@helpamart.com>')}</strong></p>
                <p>Daily sending cap: <strong>{String((settingsData as any)?.dailyEmailLimit || 500)} / 24h</strong></p>
                <p>
                  Resend circuit:{' '}
                  <StatusPill value={(settingsData as any)?.resendCircuit?.open ? 'paused' : 'closed'} />
                </p>
                <p>
                  Hostinger SMTP:{' '}
                  <StatusPill value={(settingsData as any)?.hostingerSmtpEnabled ? 'enabled' : 'paused'} />{' '}
                  <span className="text-xs text-secondary">(legacy circuit: {String((settingsData as any)?.circuit?.state || 'unknown')})</span>
                </p>
                {(settingsData as any)?.circuit?.available && (settingsData as any)?.circuit?.state === 'open' && (
                  <button type="button" disabled={busy} onClick={() => void resetCircuitBreaker()} className="btn-outline mt-2 text-xs">
                    Reset Hostinger SMTP circuit
                  </button>
                )}
              </div>

              <div className="rounded-2xl bg-white border border-warm-grey p-6 space-y-3 text-sm md:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-ink">Payments &amp; Google Meet Readiness</h2>
                  <StatusPill value={String((settingsData as any)?.payments?.mode || 'disabled')} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  <div className="rounded-xl bg-ivory border border-warm-grey p-3">
                    <p className="text-secondary">Cashfree Environment</p>
                    <p className="font-semibold text-ink mt-1 uppercase">{String((settingsData as any)?.payments?.cashfreeEnvironment || 'unset')}</p>
                  </div>
                  <div className="rounded-xl bg-ivory border border-warm-grey p-3">
                    <p className="text-secondary">Live Gate Flag</p>
                    <p className="font-semibold text-ink mt-1">{(settingsData as any)?.payments?.liveEnabledFlag ? 'Enabled' : 'Disabled'}</p>
                  </div>
                  <div className="rounded-xl bg-ivory border border-warm-grey p-3">
                    <p className="text-secondary">Server Credentials / Webhook</p>
                    <p className="font-semibold text-ink mt-1">
                      {(settingsData as any)?.payments?.credentialsPresent ? 'Keys present' : 'Keys missing'} · {(settingsData as any)?.payments?.webhookSecretSet ? 'Webhook secret set' : 'Using API secret'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-ivory border border-warm-grey p-3">
                    <p className="text-secondary">Webhook Endpoint</p>
                    <p className="font-mono text-[11px] font-semibold text-ink mt-1 break-all">
                      {String((settingsData as any)?.payments?.webhookUrl || 'https://helpamart.com/api/cashfree-webhook')}
                    </p>
                  </div>
                  <div className="rounded-xl bg-ivory border border-warm-grey p-3">
                    <p className="text-secondary">Google Meet Connection</p>
                    <p className="font-semibold text-ink mt-1 capitalize">
                      {String((settingsData as any)?.payments?.googleMeet?.status || 'unknown')}
                      {(settingsData as any)?.payments?.googleMeet?.accountEmail ? ` (${String((settingsData as any).payments.googleMeet.accountEmail)})` : ''}
                    </p>
                  </div>
                  <div className="rounded-xl bg-ivory border border-warm-grey p-3">
                    <p className="text-secondary">Calendar Scope Check</p>
                    <p className="font-semibold text-ink mt-1">
                      <Link to="/admin/meet" className="underline">Verify at /admin/meet →</Link>
                    </p>
                  </div>
                </div>
                <p className="text-xs text-secondary">
                  {(settingsData as any)?.payments?.googleMeetScopeHint || 'No credentials are exposed in this view.'}
                </p>
              </div>

              {(settingsData as any)?.readiness && (
                <div className="rounded-2xl bg-white border border-warm-grey p-6 space-y-4 text-sm md:col-span-2">
                  <h2 className="text-base font-semibold text-ink">System Health &amp; Checkout Readiness Diagnostics</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                    {[
                      { label: 'Cashfree credentials configured', ok: Boolean((settingsData as any).readiness.cashfreeCredentialsConfigured) },
                      { label: 'Cashfree environment configured', ok: ['production', 'sandbox'].includes(String((settingsData as any).readiness.cashfreeEnvironmentConfigured)), detail: String((settingsData as any).readiness.cashfreeEnvironmentConfigured || 'unset') },
                      { label: 'Live checkout enabled', ok: Boolean((settingsData as any).readiness.liveCheckoutEnabled) },
                      { label: 'Merchant configuration valid', ok: Boolean((settingsData as any).readiness.merchantConfigurationValid) },
                      { label: 'Payment database ready', ok: Boolean((settingsData as any).readiness.paymentDatabaseReady) },
                      { label: 'Webhook handler ready', ok: Boolean((settingsData as any).readiness.webhookHandlerReady) },
                      { label: 'Booking reservation ready', ok: Boolean((settingsData as any).readiness.bookingReservationReady) },
                      { label: 'Google Calendar connected', ok: Boolean((settingsData as any).readiness.googleCalendarConnected) },
                      { label: 'Google Meet capability available', ok: Boolean((settingsData as any).readiness.googleMeetCapabilityAvailable) },
                      { label: 'Resend configured', ok: Boolean((settingsData as any).readiness.resendConfigured) },
                      { label: 'Reminder scheduler active', ok: Boolean((settingsData as any).readiness.reminderSchedulerActive), detail: (settingsData as any).readiness.lastSchedulerRunAt ? `Last run: ${new Date(String((settingsData as any).readiness.lastSchedulerRunAt)).toLocaleString('en-IN')}` : 'No heartbeat recorded yet' },
                      { label: 'Failed background jobs', ok: Number((settingsData as any).readiness.failedBackgroundJobs || 0) === 0, detail: String((settingsData as any).readiness.failedBackgroundJobs || 0) },
                    ].map(item => (
                      <div key={item.label} className={`rounded-xl border p-3 ${item.ok ? 'bg-lime/25 border-ink/12' : 'bg-coral/12 border-coral/40'}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-ink">{item.label}</span>
                          <span className="font-bold uppercase text-[10px]">{item.ok ? 'OK' : 'ACTION'}</span>
                        </div>
                        {item.detail && <p className="text-[11px] text-secondary mt-1">{item.detail}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* MENTOR DIRECTORY WITH SAFE DELETE / ARCHIVE & RESTORE */}
          {section === 'mentors' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowArchivedMentors(false)}
                    className={!showArchivedMentors ? 'btn-ink !py-2 !px-4 text-xs' : 'btn-outline !py-2 !px-4 text-xs'}
                  >
                    Active Mentors
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowArchivedMentors(true)}
                    className={showArchivedMentors ? 'btn-ink !py-2 !px-4 text-xs' : 'btn-outline !py-2 !px-4 text-xs'}
                  >
                    Archived / Deleted
                  </button>
                </div>
                <p className="text-xs text-secondary">
                  Safe soft deletion removes profiles from public discovery while preserving booking and financial records.
                </p>
              </div>
              {(() => {
                const visible = filteredRows.filter(r => (showArchivedMentors ? Boolean(r.archived_at) : !r.archived_at))
                if (!busy && !visible.length) {
                  return (
                    <div className="rounded-2xl bg-white border border-warm-grey p-12 text-center text-sm text-secondary">
                      No {showArchivedMentors ? 'archived' : 'active'} mentor profiles found.
                    </div>
                  )
                }
                return (
                  <div className="rounded-2xl bg-white border border-warm-grey divide-y divide-warm-grey">
                    {visible.map(row => (
                      <div key={row.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-semibold text-ink truncate">{String(row.name || 'Mentor')}</h3>
                            <StatusPill value={String(row.verification_state || row.status || 'draft')} />
                            {row.archived_at ? <StatusPill value="archived" /> : null}
                          </div>
                          <p className="text-xs text-secondary mt-1 truncate">
                            {String(row.role || '')}{row.company ? ` · ${String(row.company)}` : ''} · ID: {row.id.slice(0, 8)}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2 shrink-0">
                          {row.slug && !row.archived_at && row.status === 'published' ? (
                            <Link to={`/mentor/${String(row.slug)}`} target="_blank" className="btn-outline !min-h-[36px] !py-1 !px-3.5 text-xs">
                              View profile
                            </Link>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => { setSection('applications'); setAppStateFilter(String(row.verification_state || 'approved')) }}
                            className="btn-outline !min-h-[36px] !py-1 !px-3.5 text-xs"
                          >
                            Review
                          </button>
                          {showArchivedMentors ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void restoreMentorProfile(row)}
                              className="btn-ink !min-h-[36px] !py-1 !px-3.5 text-xs"
                            >
                              Restore profile
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setDeleteTarget({
                                  id: row.id,
                                  name: String(row.name || 'Mentor'),
                                  status: String(row.status || row.verification_state || ''),
                                  updatedAt: String(row.updated_at || ''),
                                })
                                setDeleteReason('')
                                setDeleteConfirmText('')
                              }}
                              className="rounded-full border border-coral bg-coral/10 px-3.5 py-1.5 text-xs font-semibold text-ink hover:bg-coral/25 transition-colors"
                            >
                              Delete mentor profile
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )
              })()}
            </div>
          )}

          {/* BOOKINGS COMMAND CENTER */}
          {section === 'bookings' && (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-2">
                {['all', 'reserved', 'payment_pending', 'paid_pending_meeting', 'confirmed', 'completed', 'cancelled', 'refund_pending'].map(st => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setBookingStatusFilter(st)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors ${
                      bookingStatusFilter === st ? 'bg-ink text-white' : 'bg-white border border-warm-grey text-secondary hover:text-ink'
                    }`}
                  >
                    {st.replaceAll('_', ' ')}
                  </button>
                ))}
              </div>
              {(() => {
                const list = filteredRows.filter(r =>
                  bookingStatusFilter === 'all' ? true : String(r.status || '') === bookingStatusFilter,
                )
                if (!busy && list.length === 0) {
                  return (
                    <div className="rounded-2xl bg-white border border-warm-grey p-12 text-center text-sm text-secondary">
                      No bookings match this filter.
                    </div>
                  )
                }
                return (
                  <div className="space-y-3">
                    {list.map(row => {
                      const priceCents = Number(row.price_cents || 0)
                      const split = priceCents > 0 ? calculateRevenueSplit(priceCents) : null
                      const hasMeet = typeof row.meet_link === 'string' && row.meet_link.startsWith('https://meet.google.com/')
                      const canRetry = row.payment_status === 'completed' && !hasMeet && row.status !== 'cancelled' && row.status !== 'completed'
                      return (
                        <article key={row.id} className="rounded-2xl bg-white border border-warm-grey p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[11px] font-semibold text-secondary">
                                HM-{row.id.slice(0, 8).toUpperCase()}
                              </span>
                              <StatusPill value={String(row.status || '')} />
                              <StatusPill value={String(row.payment_status || '')} />
                              {!hasMeet && row.payment_status === 'completed' && (
                                <span className="rounded-full bg-coral/25 px-2.5 py-0.5 text-[11px] font-semibold text-ink">
                                  Meet pending
                                </span>
                              )}
                            </div>
                            <h2 className="text-sm font-semibold text-ink truncate">
                              {String(row.service_title || 'Mentorship Session')}
                            </h2>
                            <p className="text-xs text-secondary">
                              {row.start_at ? new Date(String(row.start_at)).toLocaleString('en-IN') : '—'} ·{' '}
                              {priceCents > 0 ? formatInr(priceCents) : 'Complimentary'}
                              {split ? ` (Mentor 70%: ${formatInr(split.mentorShareCents)} / Platform 30%: ${formatInr(split.platformShareCents)})` : ''}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2 shrink-0">
                            <button type="button" onClick={() => setSelectedBooking(row)} className="btn-outline !min-h-[36px] !py-1.5 !px-3.5 text-xs">
                              View details
                            </button>
                            {canRetry && (
                              <button type="button" disabled={busy} onClick={() => void retryMeeting(row.id)} className="btn-ink !min-h-[36px] !py-1.5 !px-3.5 text-xs">
                                Retry Meeting Provisioning
                              </button>
                            )}
                          </div>
                        </article>
                      )
                    })}
                  </div>
                )
              })()}
              {selectedBooking && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/45" role="dialog" aria-modal="true" aria-label="Booking details">
                  <div className="bg-white border border-warm-grey rounded-3xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
                    <div className="flex items-center justify-between gap-2 border-b border-warm-grey pb-3">
                      <div>
                        <p className="font-mono text-xs text-secondary">HM-{selectedBooking.id.slice(0, 8).toUpperCase()}</p>
                        <h3 className="text-base font-semibold text-ink">{String(selectedBooking.service_title || 'Booking Details')}</h3>
                      </div>
                      <button type="button" onClick={() => setSelectedBooking(null)} aria-label="Close booking details" className="p-1.5 rounded-full hover:bg-ivory">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="rounded-xl bg-ivory p-3 border border-warm-grey">
                        <p className="text-secondary">Booking status</p>
                        <p className="font-semibold text-ink mt-1 capitalize">{String(selectedBooking.status || '—').replaceAll('_', ' ')}</p>
                      </div>
                      <div className="rounded-xl bg-ivory p-3 border border-warm-grey">
                        <p className="text-secondary">Payment status</p>
                        <p className="font-semibold text-ink mt-1 capitalize">{String(selectedBooking.payment_status || '—').replaceAll('_', ' ')}</p>
                      </div>
                      <div className="rounded-xl bg-ivory p-3 border border-warm-grey">
                        <p className="text-secondary">Order ID</p>
                        <p className="font-mono text-[11px] font-semibold text-ink mt-1 break-all">{String(selectedBooking.cashfree_order_id || '—')}</p>
                      </div>
                      <div className="rounded-xl bg-ivory p-3 border border-warm-grey">
                        <p className="text-secondary">Calendar Event ID</p>
                        <p className="font-mono text-[11px] font-semibold text-ink mt-1 break-all">{String(selectedBooking.calendar_event_id || 'Not created')}</p>
                      </div>
                    </div>
                    {Number(selectedBooking.price_cents || 0) > 0 && (() => {
                      const split = calculateRevenueSplit(Number(selectedBooking.price_cents))
                      return (
                        <div className="rounded-xl bg-ivory p-3.5 border border-warm-grey text-xs space-y-1">
                          <p className="font-semibold text-ink">Financial allocation (distinct from payout)</p>
                          <p>Gross: <strong>{formatInr(split.priceCents)}</strong></p>
                          <p>Mentor allocation (70%): <strong>{formatInr(split.mentorShareCents)}</strong></p>
                          <p>Helpamart commission (30%): <strong>{formatInr(split.platformShareCents)}</strong></p>
                        </div>
                      )
                    })()}
                    <div className="text-xs space-y-1.5">
                      <p><strong>Calendar status:</strong> {String(selectedBooking.calendar_status || '—')}</p>
                      <p><strong>Meet link:</strong> {selectedBooking.meet_link ? <a href={String(selectedBooking.meet_link)} target="_blank" rel="noreferrer" className="underline">{String(selectedBooking.meet_link)}</a> : 'Not provisioned'}</p>
                      <p><strong>Timezone:</strong> {String(selectedBooking.timezone || '—')}</p>
                      {selectedBooking.notes ? <p><strong>Student goal:</strong> {String(selectedBooking.notes)}</p> : null}
                    </div>
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-warm-grey">
                      {selectedBooking.cashfree_order_id ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void runRecoveryAction('booking.recheck_payment', selectedBooking.id, 'Recheck this booking directly with Cashfree? Unverified payments will never be forced to paid.')}
                          className="btn-outline text-xs"
                        >
                          Recheck Payment
                        </button>
                      ) : null}
                      {selectedBooking.cashfree_order_id ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void runRecoveryAction('booking.reconcile', selectedBooking.id, 'Run server-verified reconciliation (payment check + Meet provisioning if paid)?')}
                          className="btn-outline text-xs"
                        >
                          Reconcile Booking
                        </button>
                      ) : null}
                      {selectedBooking.payment_status === 'completed' && !selectedBooking.meet_link && selectedBooking.status !== 'cancelled' && (
                        <>
                          <button type="button" disabled={busy} onClick={() => void retryMeeting(selectedBooking.id)} className="btn-ink text-xs">
                            Retry Meeting Creation
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void runRecoveryAction('booking.retry_calendar', selectedBooking.id, 'Retry Google Calendar sync for this booking?')}
                            className="btn-outline text-xs"
                          >
                            Retry Calendar Sync
                          </button>
                        </>
                      )}
                      <button type="button" onClick={() => setSelectedBooking(null)} className="btn-outline text-xs">
                        Close
                      </button>
                    </div>
                  </div>
                </div>
              )}
              <div className="flex gap-3">
                <button type="button" className="btn-outline" disabled={busy || tableOffset === 0} onClick={() => setTableOffset(Math.max(0, tableOffset - 20))}>
                  Previous
                </button>
                <button type="button" className="btn-outline" disabled={busy || rows.length < 20} onClick={() => setTableOffset(tableOffset + 20)}>
                  Next
                </button>
              </div>
            </div>
          )}

          {/* GENERIC DATA VIEWS */}
          {section !== 'overview' && section !== 'applications' && section !== 'settings' && section !== 'mentors' && section !== 'bookings' && (
            <div className="space-y-4">
              {migrationPending && (
                <div className="rounded-2xl bg-lavender/40 border border-lavender px-4 py-3 text-sm text-ink">
                  This view requires the pending database migration to be approved and applied.
                </div>
              )}

              {!busy && !filteredRows.length && !migrationPending && (
                <div className="rounded-2xl bg-white border border-warm-grey p-12 text-center text-sm text-secondary">
                  No records found.
                </div>
              )}

              {filteredRows.length > 0 && (
                <div className="rounded-2xl bg-white border border-warm-grey overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-ivory border-b border-warm-grey text-secondary uppercase tracking-wider">
                      <tr>
                        {Object.keys(filteredRows[0]).slice(0, 6).map(col => (
                          <th key={col} className="px-4 py-3 font-semibold whitespace-nowrap">
                            {col.replaceAll('_', ' ')}
                          </th>
                        ))}
                        {section === 'email_monitoring' && <th className="px-4 py-3 font-semibold whitespace-nowrap">Action</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-warm-grey">
                      {filteredRows.map(row => (
                        <tr key={row.id} className="hover:bg-ivory/60">
                          {Object.entries(row).slice(0, 6).map(([col, val]) => (
                            <td key={col} className="px-4 py-3 max-w-xs truncate text-ink">
                              {val === null || val === undefined
                                ? '—'
                                : ['status', 'verification_state', 'payment_status', 'owner_email_status', 'customer_email_status'].includes(col)
                                  ? <StatusPill value={String(val)} />
                                  : typeof val === 'object'
                                    ? JSON.stringify(val)
                                    : String(val)}
                            </td>
                          ))}
                          {section === 'email_monitoring' && (
                            <td className="px-4 py-3">
                              {String(row.status) === 'dead' ? (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void runRecoveryAction('email.retry_failed', row.id, 'Retry this failed email job once?')}
                                  className="btn-outline !min-h-[30px] !py-1 !px-3 text-[11px]"
                                >
                                  Retry Failed Email
                                </button>
                              ) : '—'}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex gap-3">
                <button type="button" className="btn-outline" disabled={busy || tableOffset === 0} onClick={() => setTableOffset(Math.max(0, tableOffset - 20))}>
                  Previous
                </button>
                <button type="button" className="btn-outline" disabled={busy || rows.length < 20} onClick={() => setTableOffset(tableOffset + 20)}>
                  Next
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Secure Mentor Profile Delete Confirmation Dialog */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4" role="dialog" aria-modal="true" aria-labelledby="delete-mentor-title">
          <div className="w-full max-w-md rounded-3xl bg-white border border-warm-grey p-6 sm:p-7 space-y-4 shadow-xl">
            <h2 id="delete-mentor-title" className="text-lg font-semibold text-ink">
              Delete mentor profile
            </h2>
            <p className="text-sm text-secondary leading-relaxed">
              This performs a recoverable soft deletion (archive) for <strong className="text-ink">{deleteTarget.name}</strong> (ID: <code className="text-xs">{deleteTarget.id.slice(0, 8)}</code>, status: <strong>{deleteTarget.status || 'active'}</strong>).
            </p>
            <ul className="text-xs text-secondary space-y-1 bg-ivory border border-warm-grey rounded-xl p-3 list-disc list-inside">
              <li>Immediately removes the mentor from public discovery and booking</li>
              <li>Preserves all historical bookings, financial records, and audit logs</li>
              <li>Does not delete the underlying user account or student profile</li>
              <li>Recoverable anytime from the Archived / Deleted tab</li>
            </ul>
            <label className="field-label block">
              Reason for removal (required)
              <textarea
                rows={2}
                value={deleteReason}
                onChange={e => setDeleteReason(e.target.value)}
                placeholder="State why this profile is being archived…"
                className="field-input mt-1 py-2 text-sm"
              />
            </label>
            <label className="field-label block">
              Type <span className="font-mono font-bold">DELETE</span> to confirm
              <input
                type="text"
                value={deleteConfirmText}
                onChange={e => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE"
                className="field-input mt-1 font-mono text-sm"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" disabled={busy} onClick={() => setDeleteTarget(null)} className="btn-outline">
                Cancel
              </button>
              <button
                type="button"
                disabled={busy || deleteReason.trim().length < 5 || deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
                onClick={() => void confirmArchiveMentor()}
                className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
              >
                {busy ? 'Archiving…' : 'Confirm archive'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
