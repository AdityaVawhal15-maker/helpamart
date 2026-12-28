import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  IndianRupee,
  Palette,
  Share2,
  Sliders,
  Sparkles,
  Users,
  Video,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { MentorStudioLayout } from '@/components/studio/MentorStudioLayout'
import { fetchMentorStudioSummary, type StudioSummaryResponse } from '@/lib/studioApi'
import { getMentorBookings, type MentorBooking } from '@/lib/mentor'
import {
  buildGoogleCalendarUrl,
  downloadIcsFile,
  formatSessionCountdown,
  isRealMeetUrl,
} from '@/lib/calendar'
import { formatInr } from '@/lib/revenue'

export default function MentorDashboard() {
  const { user, mentor } = useAuth()
  const [summary, setSummary] = useState<StudioSummaryResponse | null>(null)
  const [bookings, setBookings] = useState<MentorBooking[]>([])
  const [loading, setLoading] = useState(true)
  const [copiedSlug, setCopiedSlug] = useState(false)

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      try {
        const [studioRes, bookingsRes] = await Promise.all([
          fetchMentorStudioSummary().catch(() => null),
          mentor?.id ? getMentorBookings(mentor.id).catch(() => []) : Promise.resolve([]),
        ])
        if (!active) return
        setSummary(studioRes)
        setBookings(bookingsRes)
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [mentor?.id])

  const nowMs = Date.now()
  const upcomingBookings = bookings
    .filter(b => b.status === 'confirmed' && b.endAt && Date.parse(b.endAt) > nowMs)
    .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt))
  const nextSession = upcomingBookings[0] || null
  const pendingMeetSessions = upcomingBookings.filter(b => !isRealMeetUrl(b.meetLink))

  const isPublished = mentor?.status === 'published' && mentor?.verificationState === 'approved'
  const isSubmittedOrReview =
    mentor?.verificationState === 'submitted' || mentor?.verificationState === 'under_review'
  const needsChanges = mentor?.verificationState === 'changes_requested'
  const hasSchedule = (mentor?.availability || []).some(r => r.enabled)

  const upcomingCount = summary?.analytics.upcomingCount ?? upcomingBookings.length
  const completedCount =
    summary?.analytics.completedCount ?? bookings.filter(b => b.status === 'completed').length
  const viewsTotal = summary?.analytics.viewsTotal ?? 0
  const payablePlusPaidCents =
    (summary?.earningsSummary.payableCents ?? 0) + (summary?.earningsSummary.paidCents ?? 0)

  async function handleCopyPublicUrl() {
    if (!isPublished || !mentor?.slug) return
    try {
      await navigator.clipboard.writeText(`https://helpamart.com/mentor/${mentor.slug}`)
      setCopiedSlug(true)
      setTimeout(() => setCopiedSlug(false), 1800)
    } catch { /* ignore */ }
  }

  return (
    <MentorStudioLayout
      subtitle={
        isPublished
          ? 'Your public mentor page is active and accepting bookings.'
          : isSubmittedOrReview
            ? 'Your application is queued for review by the Helpamart team.'
            : 'Complete your profile setup and submit for team verification.'
      }
      upcomingCount={upcomingBookings.length}
      reviewCount={summary?.reviews.length || 0}
    >
      <div className="space-y-6">
        {/* STATE D: Real Actionable Platform Alerts (only when genuine items need attention) */}
        {(needsChanges || pendingMeetSessions.length > 0 || (isPublished && !hasSchedule)) && (
          <div className="space-y-2.5">
            {needsChanges && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F3D19E] bg-[#FFFBEB] px-5 py-3.5 text-xs text-[#92400E]"
              >
                <div>
                  <strong className="font-semibold">Changes requested by reviewer:</strong>{' '}
                  Please update the requested fields in Profile Studio and resubmit.
                </div>
                <Link
                  to="/mentor-dashboard/profile"
                  className="rounded-full bg-[#92400E] px-4 py-1.5 font-semibold text-white"
                >
                  Update Profile
                </Link>
              </div>
            )}

            {pendingMeetSessions.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CED9EC] bg-[#EEF4FC] px-5 py-3.5 text-xs text-[#172B4D]">
                <span>
                  <strong>Google Meet provisioning pending</strong> on {pendingMeetSessions.length} confirmed session
                  {pendingMeetSessions.length > 1 ? 's' : ''}. Our booking monitor retries automatically, or check Bookings for details.
                </span>
                <Link to="/mentor-dashboard/bookings" className="font-semibold underline">
                  Inspect Bookings
                </Link>
              </div>
            )}

            {isPublished && !hasSchedule && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F5C2C0] bg-[#FEF2F2] px-5 py-3.5 text-xs text-[#991B1B]">
                <span>
                  <strong>No open weekly hours:</strong> learners cannot select slots until you enable weekly availability.
                </span>
                <Link
                  to="/mentor-dashboard/availability"
                  className="rounded-full bg-[#991B1B] px-4 py-1.5 font-semibold text-white"
                >
                  Enable Hours
                </Link>
              </div>
            )}
          </div>
        )}

        {/* STATE A: Applicant / Draft / In Review */}
        {!isPublished && (
          <section className="rounded-3xl border border-[#DCE1EC] bg-white p-6 shadow-xs sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-semibold text-[#92400E]">
                  {isSubmittedOrReview
                    ? 'Submitted for verification review'
                    : mentor?.verificationState === 'changes_requested'
                      ? 'Revision requested'
                      : 'Private Draft'}
                </span>
                <h2 className="mt-3 font-display text-2xl font-semibold text-[#151A24]">
                  {isSubmittedOrReview
                    ? 'Your profile is with our verification team'
                    : 'Prepare your mentor studio before going live'}
                </h2>
                <p className="mt-2 max-w-2xl text-sm text-[#4F596B]">
                  {isSubmittedOrReview
                    ? `We will email ${user?.email || 'your account'} once reviewed. While waiting, you can polish optional portfolio sections, pick a page theme, or review your services.`
                    : 'Finish your required identity, guidance topics, starter session, and schedule, then submit from Profile Studio or Express Onboarding.'}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {!isSubmittedOrReview && (
                  <Link
                    to="/become-a-mentor#apply"
                    className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#172B4D] px-5 text-xs font-semibold text-white hover:bg-[#1E3A68]"
                  >
                    Continue 90s Express Setup
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                )}
                <Link
                  to="/mentor-dashboard/profile"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#CBD3E1] bg-white px-5 text-xs font-semibold text-[#151A24] hover:border-[#172B4D]"
                >
                  Open Profile Studio
                </Link>
              </div>
            </div>

            {/* Honest step milestones */}
            <div className="mt-6 grid gap-3 sm:grid-cols-4">
              {[
                { label: 'Draft saved', done: Boolean(mentor) },
                { label: 'Submitted for review', done: isSubmittedOrReview },
                { label: 'Verification review', done: mentor?.verificationState === 'under_review' },
                { label: 'Live in directory', done: false },
              ].map(step => (
                <div
                  key={step.label}
                  className={`rounded-2xl border p-3.5 text-xs ${
                    step.done
                      ? 'border-[#BEE3D6] bg-[#E8F5EF] text-[#126B65] font-semibold'
                      : 'border-[#E5E8EF] bg-[#FAFBFD] text-[#5C6678]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className={`h-4 w-4 ${step.done ? 'text-[#126B65]' : 'text-[#BCC5D3]'}`} />
                    <span>{step.label}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* STATE C: Next Confirmed Session Hero Card */}
        {nextSession ? (
          <section
            aria-labelledby="next-session-heading"
            className="rounded-3xl border border-[#CED9EC] bg-gradient-to-br from-[#172B4D] to-[#1F3A68] p-6 text-white shadow-md sm:p-7"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {formatSessionCountdown(nextSession.startAt) || 'Upcoming confirmed session'}
                </div>
                <h2 id="next-session-heading" className="mt-3 font-display text-2xl font-semibold">
                  {nextSession.serviceTitle || '1:1 Mentorship Session'}
                </h2>
                <p className="mt-1 text-sm text-white/80">
                  With <strong className="text-white">{nextSession.menteeName || 'Helpamart Learner'}</strong> ·{' '}
                  {new Date(nextSession.startAt).toLocaleString('en-IN', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                    timeZone: 'Asia/Kolkata',
                  })}{' '}
                  IST
                </p>
                {nextSession.notes && (
                  <div className="mt-3 rounded-xl bg-white/10 px-4 py-2.5 text-xs text-white/90 max-w-xl">
                    <strong>Learner note:</strong> {nextSession.notes}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {isRealMeetUrl(nextSession.meetLink) ? (
                  <a
                    href={nextSession.meetLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#E0F4EC] px-5 text-xs font-bold text-[#0E554F] hover:bg-white transition"
                  >
                    <Video className="h-4 w-4" aria-hidden="true" />
                    Join Google Meet
                  </a>
                ) : (
                  <span className="rounded-full bg-white/15 px-4 py-2.5 text-xs font-medium">
                    Preparing Google Meet link...
                  </span>
                )}
                <button
                  type="button"
                  onClick={() =>
                    downloadIcsFile(
                      {
                        id: nextSession.id,
                        title: `Helpamart: ${nextSession.serviceTitle || 'Mentorship'} with ${nextSession.menteeName || 'Learner'}`,
                        startAt: nextSession.startAt,
                        endAt: nextSession.endAt || nextSession.startAt,
                        meetUrl: nextSession.meetLink,
                        description: nextSession.notes || undefined,
                      },
                      `helpamart-${nextSession.id.slice(0, 8)}.ics`,
                    )
                  }
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/30 px-4 text-xs font-semibold text-white hover:bg-white/10"
                >
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  Add .ics
                </button>
                <a
                  href={buildGoogleCalendarUrl({
                    title: `Helpamart: ${nextSession.serviceTitle || 'Mentorship'}`,
                    startAt: nextSession.startAt,
                    endAt: nextSession.endAt || nextSession.startAt,
                    meetUrl: nextSession.meetLink,
                  })}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/30 px-4 text-xs font-semibold text-white hover:bg-white/10"
                >
                  Google Calendar
                </a>
              </div>
            </div>
          </section>
        ) : isPublished ? (
          /* STATE B: Published Mentor, 0 Upcoming Bookings yet */
          <section className="rounded-3xl border border-[#DCE1EC] bg-white p-6 shadow-xs sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#126B65]">Launch Ready</p>
                <h2 className="mt-1 font-display text-xl font-semibold text-[#151A24] sm:text-2xl">
                  Your page is live. Share it where learners already follow you.
                </h2>
                <p className="mt-1.5 text-sm text-[#4F596B]">
                  No upcoming sessions booked yet. Copy your verified link or export a custom QR poster in Share &amp; Grow.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={handleCopyPublicUrl}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#172B4D] px-5 text-xs font-semibold text-white hover:bg-[#1E3A68]"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copiedSlug ? 'Link copied!' : 'Copy my page URL'}
                </button>
                <Link
                  to="/mentor-dashboard/share"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#CBD3E1] bg-white px-5 text-xs font-semibold text-[#151A24] hover:border-[#172B4D]"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Open Share Cards &amp; QR
                </Link>
              </div>
            </div>
          </section>
        ) : null}

        {/* Clean 4-Metric Snapshot (Honest values only — zero fabricated deltas) */}
        <section aria-label="Studio key numbers" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: 'Upcoming bookings',
              value: loading ? '…' : String(upcomingCount),
              sub: upcomingCount > 0 ? 'Confirmed on your calendar' : 'No upcoming calls yet',
              icon: CalendarClock,
              tint: '#E7EFFC',
              ink: '#172B4D',
            },
            {
              label: 'Completed sessions',
              value: loading ? '…' : String(completedCount),
              sub: completedCount > 0 ? 'Completed consultations' : 'Completed sessions appear here',
              icon: Users,
              tint: '#E0F4EC',
              ink: '#126B65',
            },
            {
              label: 'Profile views',
              value: loading ? '…' : viewsTotal > 0 ? String(viewsTotal) : 'No views yet',
              sub: summary?.analytics.views30d ? `${summary.analytics.views30d} in last 30 days` : 'Updates once learners visit',
              icon: ExternalLink,
              tint: '#F0ECFC',
              ink: '#54429E',
            },
            {
              label: 'Your 70% earnings',
              value: loading ? '…' : payablePlusPaidCents > 0 ? formatInr(payablePlusPaidCents) : '₹0',
              sub: payablePlusPaidCents > 0 ? `${formatInr(summary?.earningsSummary.paidCents || 0)} paid` : 'From settled sessions',
              icon: IndianRupee,
              tint: '#FCE9DC',
              ink: '#B04A2A',
            },
          ].map(card => {
            const Icon = card.icon
            return (
              <div key={card.label} className="rounded-2xl border border-[#E2E6EF] bg-white p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#5C6678]">{card.label}</span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl" style={{ backgroundColor: card.tint, color: card.ink }}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
                <p className="mt-3 font-display text-2xl font-semibold text-[#151A24]">{card.value}</p>
                <p className="mt-1 text-xs text-[#677185]">{card.sub}</p>
              </div>
            )
          })}
        </section>

        {/* Quick Actions Grid + Recent Bookings Preview */}
        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <section className="rounded-2xl border border-[#E2E6EF] bg-white p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#151A24]">Recent &amp; Upcoming Schedule</h2>
              <Link to="/mentor-dashboard/bookings" className="text-xs font-semibold text-[#172B4D] hover:underline">
                View all →
              </Link>
            </div>
            {upcomingBookings.length === 0 ? (
              <div className="mt-5 rounded-xl border border-dashed border-[#DCE1EC] bg-[#FAFBFD] p-6 text-center text-xs text-[#5C6678]">
                Upcoming confirmed mentorship calls will appear cleanly here.
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-[#EEF1F6]">
                {upcomingBookings.slice(0, 4).map(b => (
                  <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                    <div>
                      <p className="font-semibold text-[#151A24]">{b.serviceTitle || '1:1 Session'}</p>
                      <p className="mt-0.5 text-[#5C6678]">
                        {b.menteeName || 'Learner'} ·{' '}
                        {new Date(b.startAt).toLocaleString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                          timeZone: 'Asia/Kolkata',
                        })}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {isRealMeetUrl(b.meetLink) && (
                        <a
                          href={b.meetLink}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-full bg-[#E0F4EC] px-3 py-1 font-semibold text-[#126B65]"
                        >
                          Meet
                        </a>
                      )}
                      <Link
                        to="/mentor-dashboard/bookings"
                        className="rounded-full border border-[#DCE1EC] px-3 py-1 font-medium text-[#151A24]"
                      >
                        Details
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-[#E2E6EF] bg-white p-5 sm:p-6">
            <h2 className="font-display text-lg font-semibold text-[#151A24]">Quick Studio Tools</h2>
            <div className="mt-4 grid gap-2.5">
              {[
                { to: '/mentor-dashboard/profile', title: 'Customize Public Page & Theme', sub: 'Switch colors, sections & announcements', icon: Palette },
                { to: '/mentor-dashboard/services', title: 'Add or Edit Sessions', sub: 'Templates, duration & custom pricing', icon: Sliders },
                { to: '/mentor-dashboard/availability', title: 'Manage Hours & Date Blocks', sub: 'Live learner slot preview', icon: CalendarClock },
                { to: '/mentor-dashboard/content', title: 'Open Content Studio', sub: 'Create session posters & social captions', icon: Sparkles },
              ].map(action => {
                const Icon = action.icon
                return (
                  <Link
                    key={action.to}
                    to={action.to}
                    className="flex items-center gap-3 rounded-xl border border-[#E5E8EF] bg-[#FAFBFD] p-3 transition hover:border-[#172B4D]/40 hover:bg-white"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E7EFFC] text-[#172B4D]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#151A24]">{action.title}</p>
                      <p className="truncate text-[11px] text-[#5C6678]">{action.sub}</p>
                    </div>
                  </Link>
                )
              })}
            </div>
          </section>
        </div>
      </div>
    </MentorStudioLayout>
  )
}
