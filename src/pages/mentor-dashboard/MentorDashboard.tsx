import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  IndianRupee,
  Layers,
  Share2,
  Sparkles,
  UserCheck,
  Video,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/components/ui/Toast'
import { MentorStudioShell } from '@/components/mentor-redesign/MentorStudioShell'
import { MentorPoster } from '@/components/mentor-redesign/MentorPoster'
import { fetchMentorStudioSnapshot, type MentorStudioSnapshot } from '@/lib/mentorStudioData'
import { calculateRevenueSplit, formatInr } from '@/lib/revenue'
import { validService } from '@/lib/mentorDraft'
import {
  downloadIcsFile,
  formatSessionCountdown,
  formatTimezoneLabel,
  isRealMeetUrl,
  preferredDisplayTimezone,
} from '@/lib/calendar'

type EarningsWindow = 'week' | 'month' | 'all'

export default function MentorDashboard() {
  const { user, mentor, loading } = useAuth()
  const navigate = useNavigate()
  const { toast } = useToast()

  const [snapshot, setSnapshot] = useState<MentorStudioSnapshot | null>(null)
  const [fetching, setFetching] = useState(true)
  const [earningsWindow, setEarningsWindow] = useState<EarningsWindow>('month')
  const [selectedDayIdx, setSelectedDayIdx] = useState(0)
  const [copiedLink, setCopiedLink] = useState(false)

  useEffect(() => {
    if (loading) return
    if (!user) {
      navigate('/login?next=/mentor-dashboard')
      return
    }
    if (!mentor) {
      navigate('/become-a-mentor')
      return
    }

    let active = true
    setFetching(true)
    fetchMentorStudioSnapshot(mentor.id)
      .then(data => {
        if (active) setSnapshot(data)
      })
      .finally(() => {
        if (active) setFetching(false)
      })

    return () => {
      active = false
    }
  }, [user, mentor, loading, navigate])

  const displayTz = useMemo(
    () => mentor?.timezone || preferredDisplayTimezone(),
    [mentor?.timezone],
  )

  const nextUpcoming = useMemo(() => {
    const now = Date.now()
    const list = (snapshot?.bookings || [])
      .filter(b => b.status === 'confirmed' && new Date(b.startAt).getTime() > now - 15 * 60_000)
      .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime())
    return list[0] || null
  }, [snapshot?.bookings])

  // 7-day rolling week strip starting today
  const weekDays = useMemo(() => {
    const now = new Date()
    const out: Array<{
      key: string
      weekday: number
      shortDay: string
      dayNum: string
      fullLabel: string
      bookingsCount: number
      hasHours: boolean
      hoursLabel: string
    }> = []

    const rules = Array.isArray(mentor?.availability) ? mentor.availability : []
    const bookings = snapshot?.bookings || []

    for (let i = 0; i < 7; i += 1) {
      const d = new Date(now.getTime() + i * 86400_000)
      const key = new Intl.DateTimeFormat('sv-SE', { timeZone: displayTz }).format(d)
      const weekday = d.getDay()
      const rule = rules.find(r => r.enabled && r.weekday === weekday)
      const dayBookings = bookings.filter(
        b =>
          b.status !== 'cancelled' &&
          new Intl.DateTimeFormat('sv-SE', { timeZone: displayTz }).format(new Date(b.startAt)) === key,
      )
      out.push({
        key,
        weekday,
        shortDay: new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: displayTz }).format(d),
        dayNum: new Intl.DateTimeFormat('en-IN', { day: 'numeric', timeZone: displayTz }).format(d),
        fullLabel: new Intl.DateTimeFormat('en-IN', {
          weekday: 'long',
          day: 'numeric',
          month: 'short',
          timeZone: displayTz,
        }).format(d),
        bookingsCount: dayBookings.length,
        hasHours: Boolean(rule),
        hoursLabel: rule ? `${rule.startTime} – ${rule.endTime}` : 'Off',
      })
    }
    return out
  }, [mentor?.availability, snapshot?.bookings, displayTz])

  const selectedDay = weekDays[selectedDayIdx] || weekDays[0]

  const selectedDayBookings = useMemo(() => {
    if (!selectedDay) return []
    return (snapshot?.bookings || []).filter(
      b =>
        b.status !== 'cancelled' &&
        new Intl.DateTimeFormat('sv-SE', { timeZone: displayTz }).format(new Date(b.startAt)) ===
          selectedDay.key,
    )
  }, [selectedDay, snapshot?.bookings, displayTz])

  const earningsMetrics = useMemo(() => {
    if (!snapshot) {
      return { netCents: 0, grossCents: 0, count: 0 }
    }
    if (earningsWindow === 'all') {
      const paidCount = snapshot.bookings.filter(
        b => b.paymentStatus === 'completed' && (b.priceCents ?? 0) > 0 && b.status !== 'cancelled',
      ).length
      return {
        netCents: snapshot.earningsSummary.mentorNetCents,
        grossCents: snapshot.earningsSummary.grossCents,
        count: paidCount,
      }
    }
    const cutoff =
      earningsWindow === 'week' ? Date.now() - 7 * 86400_000 : Date.now() - 30 * 86400_000
    let netCents = 0
    let grossCents = 0
    let count = 0
    for (const b of snapshot.bookings) {
      if (b.paymentStatus !== 'completed' || (b.priceCents ?? 0) <= 0 || b.status === 'cancelled') continue
      if (new Date(b.startAt).getTime() < cutoff) continue
      const split = calculateRevenueSplit(b.priceCents!)
      netCents += split.mentorShareCents
      grossCents += split.priceCents
      count += 1
    }
    return { netCents, grossCents, count }
  }, [snapshot, earningsWindow])

  // 7-day visitor sparkline bars from real hm_profile_views timestamps
  const visitorSpark = useMemo(() => {
    const counts = Array(7).fill(0)
    const now = Date.now()
    for (const v of snapshot?.visitors || []) {
      const ageDays = Math.floor((now - new Date(v.viewedAt).getTime()) / 86400_000)
      if (ageDays >= 0 && ageDays < 7) {
        counts[6 - ageDays] += 1
      }
    }
    const maxVal = Math.max(1, ...counts)
    return counts.map((val, idx) => ({ idx, val, pct: Math.round((val / maxVal) * 100) }))
  }, [snapshot?.visitors])

  if (loading || !user || !mentor) return null

  const hasProfileDetails = Boolean(mentor.name?.trim() && mentor.role?.trim() && mentor.about?.trim())
  const hasServices = Array.isArray(mentor.services) && mentor.services.some(s => validService(s) && s.active !== false)
  const hasAvailability =
    Array.isArray(mentor.availability) && mentor.availability.some(r => r.enabled && r.startTime < r.endTime)
  const hasLanguages = Array.isArray(mentor.languages) && mentor.languages.length > 0

  const isPublished = mentor.status === 'published' && mentor.verificationState === 'approved'
  const isInReview =
    mentor.verificationState === 'submitted' || mentor.verificationState === 'under_review'
  const needsChanges = mentor.verificationState === 'changes_requested'
  const isDraft = !isPublished && !isInReview && !needsChanges

  const publicUrl = `${typeof window !== 'undefined' ? window.location.origin : 'https://helpamart.com'}/mentor/${mentor.slug}`

  async function handleCopyProfileLink() {
    try {
      await navigator.clipboard.writeText(publicUrl)
      setCopiedLink(true)
      toast('Public mentor link copied.', 'success')
      setTimeout(() => setCopiedLink(false), 1800)
    } catch {
      toast('Unable to copy automatically — copy from your browser bar.', 'error')
    }
  }

  const totalBookings = snapshot ? snapshot.stats.upcoming + snapshot.stats.completed : 0
  const totalViews = snapshot?.stats.views ?? 0
  const conversionPct = totalViews > 0 ? Math.min(100, Math.round((totalBookings / totalViews) * 100)) : 0

  return (
    <MentorStudioShell
      mentor={mentor}
      summaryLine={
        isPublished
          ? `${snapshot?.stats.upcoming ?? 0} upcoming sessions · ${formatTimezoneLabel(displayTz)}`
          : isInReview
            ? 'Your application is under Helpamart review — refine services and schedule anytime.'
            : 'Complete your checklist below to go live in Helpamart discovery.'
      }
    >
      <div className="space-y-6">
        {/* Adaptive Lifecycle Banner */}
        {isDraft && (
          <section className="rounded-[22px] border border-[#E6DFDA] bg-[#FAF7F2] p-5 sm:p-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <p className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-[#501C2B]">
                  Setup Checklist · Draft Profile
                </p>
                <h2 className="font-display text-[20px] font-bold text-[#201E20] mt-1">
                  Prepare your profile for mentor review
                </h2>
                <p className="text-[13.5px] text-[#615D60] mt-1">
                  Complete these essentials, then review and submit your application from Express Onboarding.
                </p>
              </div>
              <Link to="/become-a-mentor" className="hm-ed-btn-primary shrink-0">
                Resume Onboarding
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
              {[
                { label: 'Profile & Story', done: hasProfileDetails, to: '/mentor-dashboard/profile' },
                { label: 'Weekly Availability', done: hasAvailability, to: '/mentor-dashboard/availability' },
                { label: 'Paid Service', done: hasServices, to: '/mentor-dashboard/services' },
                { label: 'Languages', done: hasLanguages, to: '/mentor-dashboard/profile' },
              ].map(step => (
                <Link
                  key={step.label}
                  to={step.to}
                  className="flex items-center justify-between rounded-2xl border border-[#E6DFDA] bg-[#FFFFFF] px-4 py-3 text-[13.5px] font-medium text-[#201E20] hover:border-[#501C2B]/40 transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    {step.done ? (
                      <CheckCircle2 className="h-4 w-4 text-[#166534] shrink-0" aria-hidden="true" />
                    ) : (
                      <span className="h-4 w-4 rounded-full border border-[#D9D5D1] shrink-0" />
                    )}
                    {step.label}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#615D60]" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </section>
        )}

        {isInReview && (
          <section className="rounded-[22px] border border-[#E9D5BE] bg-[#FAF7F2] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Sparkles className="h-5 w-5 text-[#501C2B] mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <h2 className="font-display text-[17px] font-bold text-[#201E20]">
                  Application Under Review
                </h2>
                <p className="text-[13.5px] text-[#615D60] mt-0.5">
                  Our team is verifying your expertise details. Keep your weekly slots updated so you’re ready as soon as you’re approved.
                </p>
              </div>
            </div>
            <Link to="/mentor-dashboard/availability" className="hm-ed-btn-secondary shrink-0">
              Review Weekly Hours
            </Link>
          </section>
        )}

        {needsChanges && (
          <section className="rounded-[22px] border border-[#E8CDD0] bg-[#FAF7F2] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-[#722F42] mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <h2 className="font-display text-[17px] font-bold text-[#501C2B]">
                  Updates Requested Before Publishing
                </h2>
                <p className="text-[13.5px] text-[#615D60] mt-0.5">
                  Refine your bio, service pricing, or availability schedule and resubmit when ready.
                </p>
              </div>
            </div>
            <Link to="/mentor-dashboard/profile" className="hm-ed-btn-primary shrink-0">
              Update Profile
            </Link>
          </section>
        )}

        {/* 12-Column Modular Studio Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* 1. Next Session Hero Card (7 cols) */}
          <section className="lg:col-span-7 rounded-[24px] bg-[#501C2B] text-[#FAF7F2] p-6 sm:p-7 flex flex-col justify-between min-h-[250px]">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#E9D5BE]/25 bg-[#401722] px-3 py-1 text-[12px] font-medium text-[#E9D5BE]">
                <Video className="h-3.5 w-3.5" aria-hidden="true" />
                Next Session
              </span>
              {nextUpcoming && (
                <span className="text-[12.5px] font-semibold text-[#E9D5BE] tabular-nums">
                  {formatSessionCountdown(nextUpcoming.startAt) || 'Upcoming'}
                </span>
              )}
            </div>

            {fetching ? (
              <div className="py-8 space-y-3">
                <div className="h-7 w-2/3 rounded-lg bg-[#722F42]/50 animate-pulse" />
                <div className="h-4 w-1/2 rounded-lg bg-[#722F42]/40 animate-pulse" />
              </div>
            ) : nextUpcoming ? (
              <div className="py-5 space-y-2">
                <p className="text-[13px] text-[#E8CDD0] font-medium">{nextUpcoming.serviceTitle}</p>
                <h2 className="font-display text-[26px] sm:text-[30px] font-bold tracking-[-0.02em] leading-tight">
                  Session with {nextUpcoming.menteeName}
                </h2>
                <p className="text-[14.5px] text-[#FAF7F2]/85 tabular-nums">
                  {new Intl.DateTimeFormat('en-IN', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    hour: 'numeric',
                    minute: '2-digit',
                    timeZone: displayTz,
                  }).format(new Date(nextUpcoming.startAt))}{' '}
                  · {formatTimezoneLabel(displayTz)}
                </p>
              </div>
            ) : (
              <div className="py-5 space-y-2">
                <h2 className="font-display text-[24px] sm:text-[28px] font-bold tracking-[-0.02em] leading-tight">
                  Your calendar is clear for now.
                </h2>
                <p className="text-[14px] text-[#E8CDD0] max-w-lg leading-relaxed">
                  {isPublished
                    ? 'Confirmed learner sessions, Google Meet links, and countdowns appear automatically right here.'
                    : 'Once published, every confirmed session brings an instant calendar invite and Google Meet room here.'}
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#FAF7F2]/15">
              {nextUpcoming ? (
                <>
                  {isRealMeetUrl(nextUpcoming.meetLink) ? (
                    <a
                      href={nextUpcoming.meetLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hm-ed-btn-ivory"
                    >
                      Join Google Meet
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="inline-flex items-center rounded-full border border-[#FAF7F2]/25 px-3.5 py-2 text-[12.5px] font-medium text-[#E9D5BE]">
                      Meet link provisioning…
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      downloadIcsFile({
                        id: nextUpcoming.id,
                        title: `${nextUpcoming.serviceTitle} · Helpamart`,
                        description: `Mentorship session with ${nextUpcoming.menteeName}`,
                        startAt: nextUpcoming.startAt,
                        endAt:
                          nextUpcoming.endAt ||
                          new Date(Date.parse(nextUpcoming.startAt) + 45 * 60_000).toISOString(),
                        meetUrl: nextUpcoming.meetLink,
                        timezone: displayTz,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#FAF7F2]/25 px-3.5 py-2.5 text-[13px] font-medium text-[#FAF7F2] hover:bg-[#FAF7F2]/10 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Add .ics
                  </button>
                  <Link
                    to="/mentor-dashboard/bookings"
                    className="ml-auto inline-flex items-center gap-1 text-[13px] font-medium text-[#E9D5BE] hover:text-[#FAF7F2]"
                  >
                    All bookings
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </>
              ) : (
                <>
                  <Link to="/mentor-dashboard/availability" className="hm-ed-btn-ivory">
                    Update Weekly Hours
                  </Link>
                  <button
                    type="button"
                    onClick={handleCopyProfileLink}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#FAF7F2]/25 px-4 py-2.5 text-[13px] font-medium text-[#FAF7F2] hover:bg-[#FAF7F2]/10 cursor-pointer"
                  >
                    {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
                    {copiedLink ? 'Link Copied' : 'Share Mentor Link'}
                  </button>
                </>
              )}
            </div>
          </section>

          {/* 2. Your Week Interactive Strip (5 cols) */}
          <section className="lg:col-span-5 rounded-[24px] border border-[#E6DFDA] bg-[#FFFFFF] p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-[18px] font-bold text-[#201E20]">Your Week</h2>
                  <p className="text-[12.5px] text-[#615D60]">Tap any day to check schedule</p>
                </div>
                <Link
                  to="/mentor-dashboard/availability"
                  className="text-[12.5px] font-semibold text-[#501C2B] hover:underline"
                >
                  Edit hours
                </Link>
              </div>

              <div className="grid grid-cols-7 gap-1.5 mt-4" role="tablist" aria-label="Upcoming 7 days">
                {weekDays.map((day, idx) => {
                  const selected = idx === selectedDayIdx
                  return (
                    <button
                      key={day.key}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setSelectedDayIdx(idx)}
                      className={`flex flex-col items-center rounded-2xl py-2.5 px-1 transition-all cursor-pointer border ${
                        selected
                          ? 'bg-[#501C2B] text-[#FAF7F2] border-[#501C2B]'
                          : 'bg-[#FAF7F2] text-[#201E20] border-[#E6DFDA] hover:border-[#501C2B]/40'
                      }`}
                    >
                      <span className={`text-[10.5px] font-semibold uppercase ${selected ? 'text-[#E9D5BE]' : 'text-[#615D60]'}`}>
                        {day.shortDay}
                      </span>
                      <span className="font-display text-[15px] font-bold mt-0.5 tabular-nums">
                        {day.dayNum}
                      </span>
                      <span
                        className={`mt-1 h-1.5 w-1.5 rounded-full ${
                          day.bookingsCount > 0
                            ? selected
                              ? 'bg-[#E9D5BE]'
                              : 'bg-[#501C2B]'
                            : day.hasHours
                              ? selected
                                ? 'bg-[#FAF7F2]/50'
                                : 'bg-[#D9D5D1]'
                              : 'bg-transparent'
                        }`}
                      />
                    </button>
                  )
                })}
              </div>
            </div>

            {selectedDay && (
              <div className="mt-4 rounded-2xl bg-[#FAF7F2] border border-[#E6DFDA] p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-[#201E20]">{selectedDay.fullLabel}</p>
                  <span className="text-[12px] font-medium text-[#615D60] tabular-nums">
                    {selectedDay.hoursLabel}
                  </span>
                </div>
                {selectedDayBookings.length > 0 ? (
                  <ul className="space-y-1.5">
                    {selectedDayBookings.slice(0, 2).map(b => (
                      <li key={b.id} className="text-[12.5px] text-[#201E20] flex items-center justify-between">
                        <span className="truncate font-medium">{b.menteeName} · {b.serviceTitle}</span>
                        <span className="text-[#501C2B] tabular-nums shrink-0 ml-2">
                          {new Intl.DateTimeFormat('en-IN', {
                            hour: 'numeric',
                            minute: '2-digit',
                            timeZone: displayTz,
                          }).format(new Date(b.startAt))}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[12.5px] text-[#615D60]">
                    {selectedDay.hasHours
                      ? 'Open for bookings during this window.'
                      : 'Marked unavailable — enable on Calendar page if needed.'}
                  </p>
                )}
              </div>
            )}
          </section>

          {/* 3. Earnings OR Contextual Mentoring Impact Card (4 cols) */}
          {(() => {
            const isComplimentaryImpact =
              mentor.complimentaryEnabled ||
              (Array.isArray(mentor.services) &&
                mentor.services.length > 0 &&
                mentor.services.every(s => (s.priceCents ?? 0) === 0) &&
                earningsMetrics.netCents === 0)

            if (isComplimentaryImpact) {
              const allBookings = snapshot?.bookings || []
              const uniqueLearners = new Set(
                allBookings
                  .filter(b => b.status === 'confirmed' || b.status === 'completed')
                  .map(b => b.menteeName || b.id),
              ).size
              const totalMinutes = allBookings
                .filter(b => b.status === 'confirmed' || b.status === 'completed')
                .reduce((acc, b) => {
                  const mins = b.endAt ? Math.round((Date.parse(b.endAt) - Date.parse(b.startAt)) / 60_000) : 30
                  return acc + (Number.isFinite(mins) && mins > 0 ? mins : 30)
                }, 0)
              const hoursLabel = totalMinutes >= 60 ? `${(totalMinutes / 60).toFixed(1)} hrs` : `${totalMinutes} min`

              return (
                <section className="lg:col-span-4 rounded-[24px] border border-[#E6DFDA] bg-[#FFFFFF] p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-[#501C2B]">
                        <UserCheck className="h-4 w-4" aria-hidden="true" />
                        <h2 className="font-display text-[17px] font-bold text-[#201E20]">Mentoring Impact</h2>
                      </div>
                      <span className="rounded-full bg-[#FAF7F2] border border-[#E6DFDA] px-2.5 py-0.5 text-[11px] font-semibold text-[#501C2B]">
                        Complimentary
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 mt-4">
                      <div>
                        <p className="text-[11.5px] text-[#615D60]">Learners guided</p>
                        <p className="font-display text-[28px] font-bold text-[#201E20] tabular-nums">
                          {uniqueLearners}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11.5px] text-[#615D60]">1:1 time</p>
                        <p className="font-display text-[28px] font-bold text-[#501C2B] tabular-nums">
                          {hoursLabel}
                        </p>
                      </div>
                    </div>
                    <p className="text-[12.5px] text-[#615D60] mt-2 tabular-nums">
                      {snapshot?.stats.upcoming ?? 0} upcoming · {snapshot?.stats.completed ?? 0} completed sessions
                    </p>
                  </div>

                  <div className="pt-4 mt-4 border-t border-[#E6DFDA] flex items-center justify-between text-[13px]">
                    <span className="text-[#615D60]">
                      {mentor.availabilityConfirmationMode === 'weekly_confirmed' ? 'Weekly confirmed' : 'Impact-first mentoring'}
                    </span>
                    <Link to="/mentor-dashboard/bookings" className="font-semibold text-[#501C2B] hover:underline">
                      View sessions →
                    </Link>
                  </div>
                </section>
              )
            }

            return (
              <section className="lg:col-span-4 rounded-[24px] border border-[#E6DFDA] bg-[#FFFFFF] p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[#501C2B]">
                      <IndianRupee className="h-4 w-4" aria-hidden="true" />
                      <h2 className="font-display text-[17px] font-bold text-[#201E20]">Earnings (70%)</h2>
                    </div>
                    <div className="inline-flex rounded-xl bg-[#FAF7F2] border border-[#E6DFDA] p-0.5 text-[11.5px] font-semibold">
                      {(['week', 'month', 'all'] as const).map(w => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => setEarningsWindow(w)}
                          className={`px-2.5 py-1 rounded-lg capitalize cursor-pointer transition-colors ${
                            earningsWindow === w ? 'bg-[#501C2B] text-[#FAF7F2]' : 'text-[#615D60]'
                          }`}
                        >
                          {w === 'all' ? 'All' : w}
                        </button>
                      ))}
                    </div>
                  </div>

                  <p className="font-display text-[32px] font-bold text-[#201E20] mt-4 tabular-nums">
                    {formatInr(earningsMetrics.netCents, { showZeroDecimals: true })}
                  </p>
                  <p className="text-[12.5px] text-[#615D60] mt-1 tabular-nums">
                    From {earningsMetrics.count} paid session{earningsMetrics.count === 1 ? '' : 's'} · Gross{' '}
                    {formatInr(earningsMetrics.grossCents, { showZeroDecimals: true })}
                  </p>
                </div>

                <div className="pt-4 mt-4 border-t border-[#E6DFDA] flex items-center justify-between text-[13px]">
                  <span className="text-[#615D60]">70% mentor · 30% platform</span>
                  <Link to="/mentor-dashboard/earnings" className="font-semibold text-[#501C2B] hover:underline">
                    Full ledger →
                  </Link>
                </div>
              </section>
            )
          })()}

          {/* 4. Profile Performance Card (4 cols) */}
          <section className="lg:col-span-4 rounded-[24px] border border-[#E6DFDA] bg-[#FFFFFF] p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[#501C2B]">
                  <Eye className="h-4 w-4" aria-hidden="true" />
                  <h2 className="font-display text-[17px] font-bold text-[#201E20]">Profile Reach</h2>
                </div>
                <Link to="/mentor-dashboard/analytics" className="text-[12.5px] font-semibold text-[#501C2B] hover:underline">
                  Analytics →
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-3 mt-4">
                <div>
                  <p className="text-[11.5px] text-[#615D60]">Views</p>
                  <p className="font-display text-[24px] font-bold text-[#201E20] tabular-nums">
                    {totalViews}
                  </p>
                </div>
                <div>
                  <p className="text-[11.5px] text-[#615D60]">Booked</p>
                  <p className="font-display text-[24px] font-bold text-[#201E20] tabular-nums">
                    {totalBookings}
                  </p>
                </div>
                <div>
                  <p className="text-[11.5px] text-[#615D60]">Rate</p>
                  <p className="font-display text-[24px] font-bold text-[#501C2B] tabular-nums">
                    {conversionPct}%
                  </p>
                </div>
              </div>

              <div className="mt-4">
                {(snapshot?.visitors?.length || 0) > 0 ? (
                  <div>
                    <div className="flex items-end gap-1.5 h-12" aria-hidden="true">
                      {visitorSpark.map(bar => (
                        <div
                          key={bar.idx}
                          className="flex-1 rounded-t-md bg-[#E8CDD0]"
                          style={{ height: `${Math.max(12, bar.pct)}%` }}
                        />
                      ))}
                    </div>
                    <p className="text-[11.5px] text-[#615D60] mt-1.5">7-day unique view activity</p>
                  </div>
                ) : (
                  <p className="text-[12.5px] text-[#615D60] rounded-xl bg-[#FAF7F2] px-3 py-2.5 border border-[#E6DFDA]">
                    Share your mentor link on LinkedIn or college circles to start tracking visits.
                  </p>
                )}
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-[#E6DFDA] flex items-center justify-between text-[12.5px]">
              <span className="text-[#615D60]">
                {snapshot?.stats.completed ?? 0} completed sessions
              </span>
              <button
                type="button"
                onClick={handleCopyProfileLink}
                className="font-semibold text-[#501C2B] hover:underline cursor-pointer"
              >
                Copy share URL
              </button>
            </div>
          </section>

          {/* 5. Your Mentor Card Preview (4 cols) */}
          <section className="lg:col-span-4 rounded-[24px] border border-[#E6DFDA] bg-[#FFFFFF] p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-display text-[17px] font-bold text-[#201E20]">Your Mentor Card</h2>
              <Link
                to="/mentor-dashboard/profile"
                className="text-[12.5px] font-semibold text-[#501C2B] hover:underline"
              >
                Customize
              </Link>
            </div>

            <div className="max-w-[230px] mx-auto w-full h-[270px] overflow-hidden rounded-[22px] pointer-events-none select-none">
              <div className="origin-top scale-[0.82] -mb-16">
                <MentorPoster mentor={mentor} previewMode />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-[#E6DFDA]">
              <Link
                to="/mentor-dashboard/profile"
                className="inline-flex items-center justify-center rounded-xl border border-[#E6DFDA] bg-[#FAF7F2] py-2 px-2 text-[12px] font-semibold text-[#201E20] hover:border-[#501C2B]/40"
              >
                Edit
              </Link>
              <Link
                to={`/mentor/${mentor.slug}`}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#E6DFDA] bg-[#FAF7F2] py-2 px-2 text-[12px] font-semibold text-[#201E20] hover:border-[#501C2B]/40"
              >
                Public
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={handleCopyProfileLink}
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#501C2B] py-2 px-2 text-[12px] font-semibold text-[#FAF7F2] cursor-pointer"
              >
                <Copy className="h-3 w-3" aria-hidden="true" />
                Copy
              </button>
            </div>
          </section>

          {/* 6. Recent Activity Stream (7 cols) */}
          <section className="lg:col-span-7 rounded-[24px] border border-[#E6DFDA] bg-[#FFFFFF] p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="font-display text-[18px] font-bold text-[#201E20]">Recent Activity</h2>
                <p className="text-[12.5px] text-[#615D60]">Confirmed bookings, completions, and visitor signals</p>
              </div>
              <Link to="/mentor-dashboard/bookings" className="text-[12.5px] font-semibold text-[#501C2B] hover:underline">
                Manage bookings
              </Link>
            </div>

            {fetching ? (
              <div className="space-y-3">
                {[1, 2, 3].map(n => (
                  <div key={n} className="h-14 rounded-2xl bg-[#FAF7F2] animate-pulse" />
                ))}
              </div>
            ) : (snapshot?.recentActivity?.length || 0) === 0 ? (
              <div className="rounded-2xl border border-[#E6DFDA] bg-[#FAF7F2] p-6 text-center">
                <p className="font-display text-[16px] font-semibold text-[#201E20]">
                  No activity recorded yet
                </p>
                <p className="text-[13.5px] text-[#615D60] mt-1">
                  Learner visits and confirmed bookings appear here in chronological order.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#E6DFDA]">
                {snapshot!.recentActivity.map(item => (
                  <li key={item.id} className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-[#201E20] truncate">{item.title}</p>
                      <p className="text-[12.5px] text-[#615D60] truncate">{item.subtitle}</p>
                    </div>
                    <time className="text-[12px] text-[#615D60] shrink-0 tabular-nums">
                      {new Date(item.timestamp).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                      })}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* 7. Quick Actions (5 cols) */}
          <section className="lg:col-span-5 rounded-[24px] border border-[#E6DFDA] bg-[#FFFFFF] p-6">
            <h2 className="font-display text-[18px] font-bold text-[#201E20]">Quick Actions</h2>
            <p className="text-[12.5px] text-[#615D60] mt-0.5 mb-4">
              Jump directly to common studio workflows
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  to: '/mentor-dashboard/services?new=1',
                  title: 'Add a service',
                  desc: 'Adjust duration & INR pricing',
                  icon: <Layers className="h-4 w-4" aria-hidden="true" />,
                },
                {
                  to: '/mentor-dashboard/availability',
                  title: 'Weekly calendar',
                  desc: 'Update hours or time off',
                  icon: <Clock className="h-4 w-4" aria-hidden="true" />,
                },
                {
                  to: '/mentor-dashboard/profile?section=share',
                  title: 'QR & Share Card',
                  desc: 'Export poster & QR code',
                  icon: <Share2 className="h-4 w-4" aria-hidden="true" />,
                },
                {
                  to: '/mentor-dashboard/profile?section=appearance',
                  title: 'Portrait framing',
                  desc: 'Adjust focal crop cleanly',
                  icon: <UserCheck className="h-4 w-4" aria-hidden="true" />,
                },
              ].map(action => (
                <Link
                  key={action.title}
                  to={action.to}
                  className="rounded-2xl border border-[#E6DFDA] bg-[#FAF7F2] p-4 hover:border-[#501C2B]/45 transition-colors flex flex-col justify-between min-h-[104px]"
                >
                  <div className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFFFFF] border border-[#E6DFDA] text-[#501C2B]">
                    {action.icon}
                  </div>
                  <div className="mt-3">
                    <p className="font-display text-[14.5px] font-bold text-[#201E20]">{action.title}</p>
                    <p className="text-[12px] text-[#615D60] mt-0.5">{action.desc}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>
    </MentorStudioShell>
  )
}
