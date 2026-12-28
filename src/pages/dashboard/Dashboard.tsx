import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Plus,
  Star,
  Target,
  Video,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { StudentDashboardLayout } from '@/components/studio/StudentDashboardLayout'
import { LEARNER_GOAL_PRESETS } from '@/data/mentorStudioPresets'
import { fetchStudentWorkspace, postStudentWorkspace, type StudentWorkspaceResponse } from '@/lib/studioApi'
import { supabase } from '@/lib/supabase'
import { buildGoogleCalendarUrl, downloadIcsFile, formatSessionCountdown, isRealMeetUrl } from '@/lib/calendar'
import { useToast } from '@/components/ui/Toast'

interface StudentBookingSummary {
  id: string
  mentor_id: string
  service_title: string | null
  start_at: string
  end_at: string
  status: string
  meet_link: string | null
  notes: string | null
  mentor?: { name: string; role: string; slug: string } | null
}

export default function Dashboard() {
  const { user } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [workspace, setWorkspace] = useState<StudentWorkspaceResponse | null>(null)
  const [bookings, setBookings] = useState<StudentBookingSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [savingGoalId, setSavingGoalId] = useState<string | null>(null)

  useEffect(() => {
    if (!user?.id) return
    let active = true
    async function loadAll() {
      setLoading(true)
      try {
        const [wsRes, bkRes] = await Promise.all([
          fetchStudentWorkspace().catch(() => null),
          supabase
            .from('hm_bookings')
            .select('id, mentor_id, service_title, start_at, end_at, status, meet_link, notes, mentor:hm_mentors(name, role, slug)')
            .eq('mentee_id', user!.id)
            .order('start_at', { ascending: false })
            .limit(30),
        ])
        if (!active) return
        setWorkspace(wsRes)
        if (bkRes.data) {
          setBookings(
            bkRes.data.map(row => ({
              ...row,
              mentor: Array.isArray(row.mentor) ? row.mentor[0] : row.mentor,
            })) as StudentBookingSummary[],
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    void loadAll()
    return () => {
      active = false
    }
  }, [user])

  const nowMs = Date.now()
  const upcoming = bookings
    .filter(b => b.status === 'confirmed' && Date.parse(b.end_at) > nowMs)
    .sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at))
  const completedOrEnded = bookings.filter(
    b => b.status === 'completed' || (b.status === 'confirmed' && Date.parse(b.end_at) <= nowMs),
  )
  const reviewedIds = new Set((workspace?.myReviews || []).map(r => r.booking_id))
  const unreviewedCompleted = completedOrEnded.filter(b => !reviewedIds.has(b.id))

  const nextCall = upcoming[0] || null
  const firstName = (user?.name || 'there').split(' ')[0]

  const isFirstTime =
    !loading &&
    bookings.length === 0 &&
    (workspace?.savedMentors?.length || 0) === 0 &&
    (workspace?.goals?.length || 0) === 0

  async function savePresetGoalAndDiscover(preset: (typeof LEARNER_GOAL_PRESETS)[number]) {
    setSavingGoalId(preset.id)
    try {
      await postStudentWorkspace({
        action: 'save_goal',
        title: preset.title,
        categoryHint: preset.categoryQuery,
      }).catch(() => null)
      toast(`Goal saved: ${preset.title}`, 'success')
      navigate(`/find-mentor?category=${encodeURIComponent(preset.categoryQuery)}`)
    } finally {
      setSavingGoalId(null)
    }
  }

  return (
    <StudentDashboardLayout
      title={`Welcome, ${firstName}`}
      subtitle={
        isFirstTime
          ? 'Start by choosing what you would like to work on next.'
          : 'Your upcoming mentoring calls, saved mentors, and personal goals.'
      }
      savedCount={workspace?.savedMentors?.length || 0}
      goalsCount={(workspace?.goals || []).filter(g => g.status === 'active').length}
    >
      <div className="space-y-6">
        {/* FIRST-TIME LEARNER GOAL SELECTOR (replaces dead 0-stat empty dashboard!) */}
        {isFirstTime ? (
          <section className="rounded-3xl border border-[#DCE1EC] bg-white p-6 shadow-xs sm:p-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.09em] text-[#126B65]">
                Personalize your first step
              </p>
              <h2 className="mt-1.5 font-display text-2xl font-semibold text-[#151A24] sm:text-3xl">
                What would you like to work on?
              </h2>
              <p className="mt-2 text-sm text-[#4F596B]">
                Pick a focus below to save it privately to your goals and browse verified mentors who guide learners in that exact area.
              </p>
            </div>

            <div className="mt-6 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {LEARNER_GOAL_PRESETS.map(preset => (
                <div
                  key={preset.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E2E6EF] bg-[#FAFBFD] p-5 transition hover:border-[#172B4D]/45 hover:bg-white"
                >
                  <div>
                    <span
                      className="inline-block rounded-full px-3 py-1 text-[11px] font-semibold"
                      style={{ backgroundColor: preset.colorBg, color: preset.colorInk }}
                    >
                      {preset.categoryQuery}
                    </span>
                    <h3 className="mt-3 font-display text-base font-semibold text-[#151A24]">
                      {preset.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#5C6678]">
                      {preset.subtitle}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#ECEFF4] pt-3">
                    <Link
                      to={`/find-mentor?category=${encodeURIComponent(preset.categoryQuery)}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#172B4D] hover:underline"
                    >
                      Browse mentors <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      disabled={savingGoalId === preset.id}
                      onClick={() => savePresetGoalAndDiscover(preset)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#172B4D] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#1E3A68]"
                    >
                      <Plus className="h-3 w-3" /> Save &amp; explore
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : (
          /* RETURNING USER SUMMARY & NEXT SESSION CARD */
          <>
            {nextCall && (
              <section className="rounded-3xl border border-[#CED9EC] bg-gradient-to-br from-[#172B4D] to-[#1F3A68] p-6 text-white shadow-md sm:p-7">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
                      <Clock className="h-3.5 w-3.5" />
                      {formatSessionCountdown(nextCall.start_at) || 'Upcoming mentorship call'}
                    </div>
                    <h2 className="mt-3 font-display text-2xl font-semibold">
                      {nextCall.service_title || '1:1 Guidance Session'}
                    </h2>
                    <p className="mt-1 text-sm text-white/85">
                      With <strong className="text-white">{nextCall.mentor?.name || 'Mentor'}</strong> ·{' '}
                      {new Date(nextCall.start_at).toLocaleString('en-IN', {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                        timeZone: 'Asia/Kolkata',
                      })}{' '}
                      IST
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {isRealMeetUrl(nextCall.meet_link) ? (
                      <a
                        href={nextCall.meet_link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#E0F4EC] px-5 text-xs font-bold text-[#0E554F] hover:bg-white"
                      >
                        <Video className="h-4 w-4" />
                        Join Google Meet
                      </a>
                    ) : (
                      <span className="rounded-full bg-white/15 px-4 py-2 text-xs">Meet link preparing...</span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        downloadIcsFile({
                          id: nextCall.id,
                          title: `Helpamart: ${nextCall.service_title || 'Mentorship'} with ${nextCall.mentor?.name || 'Mentor'}`,
                          startAt: nextCall.start_at,
                          endAt: nextCall.end_at,
                          meetUrl: nextCall.meet_link,
                        })
                      }
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/30 px-4 text-xs font-semibold text-white"
                    >
                      <Calendar className="h-3.5 w-3.5" /> Add .ics
                    </button>
                    <a
                      href={buildGoogleCalendarUrl({
                        title: `Helpamart: ${nextCall.service_title || 'Mentorship'}`,
                        startAt: nextCall.start_at,
                        endAt: nextCall.end_at,
                        meetUrl: nextCall.meet_link,
                      })}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-11 items-center rounded-full border border-white/30 px-4 text-xs font-semibold text-white"
                    >
                      Google Calendar
                    </a>
                  </div>
                </div>
              </section>
            )}

            {/* Prompt to review completed sessions */}
            {unreviewedCompleted.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE6F5] bg-[#EEF4FC] p-4 text-xs text-[#172B4D]">
                <span className="flex items-center gap-2">
                  <Star className="h-4 w-4 text-[#126B65]" />
                  You have <strong>{unreviewedCompleted.length}</strong> completed session
                  {unreviewedCompleted.length > 1 ? 's' : ''} ready for your honest review.
                </span>
                <Link
                  to="/dashboard/reviews"
                  className="rounded-full bg-[#172B4D] px-4 py-1.5 font-semibold text-white"
                >
                  Share feedback →
                </Link>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-[#E2E6EF] bg-white p-5">
                <p className="text-xs text-[#5C6678]">Upcoming sessions</p>
                <p className="mt-2 font-display text-2xl font-semibold">{upcoming.length}</p>
              </div>
              <div className="rounded-2xl border border-[#E2E6EF] bg-white p-5">
                <p className="text-xs text-[#5C6678]">Saved mentors</p>
                <p className="mt-2 font-display text-2xl font-semibold">{workspace?.savedMentors?.length || 0}</p>
              </div>
              <div className="rounded-2xl border border-[#E2E6EF] bg-white p-5">
                <p className="text-xs text-[#5C6678]">Active personal goals</p>
                <p className="mt-2 font-display text-2xl font-semibold">
                  {(workspace?.goals || []).filter(g => g.status === 'active').length}
                </p>
              </div>
            </div>
          </>
        )}

        {/* Saved Mentors & Goals Preview Row */}
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-[#E2E6EF] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-display text-base font-semibold text-[#151A24]">
                <Target className="h-4 w-4 text-[#126B65]" /> Your Goals
              </div>
              <Link to="/dashboard/goals" className="text-xs font-semibold text-[#172B4D] hover:underline">
                Manage goals →
              </Link>
            </div>
            {(workspace?.goals || []).length === 0 ? (
              <p className="text-xs text-[#5C6678]">
                No personal goals saved yet. Add a milestone to organize mentor conversations around what matters to you.
              </p>
            ) : (
              <ul className="space-y-2 text-xs">
                {(workspace?.goals || []).slice(0, 3).map(g => (
                  <li key={g.id} className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF8F5] px-3.5 py-2.5 border border-[#E5E2DC]">
                    <span className="flex items-center gap-2 font-medium text-[#151A24] truncate">
                      <CheckCircle2 className={`h-3.5 w-3.5 shrink-0 ${g.status === 'completed' ? 'text-[#126B65]' : 'text-[#BCC5D3]'}`} />
                      {g.title}
                    </span>
                    {g.category_hint && (
                      <Link
                        to={`/find-mentor?category=${encodeURIComponent(g.category_hint)}`}
                        className="shrink-0 text-[11px] font-semibold text-[#172B4D] underline"
                      >
                        Mentors
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-[#E2E6EF] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-display text-base font-semibold text-[#151A24]">
                <Bookmark className="h-4 w-4 text-[#172B4D]" /> Saved Mentors
              </div>
              <Link to="/dashboard/saved" className="text-xs font-semibold text-[#172B4D] hover:underline">
                View shortlist →
              </Link>
            </div>
            {(workspace?.savedMentors || []).length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#5C6678]">
                <span>Bookmark mentors while browsing so you can revisit them anytime.</span>
                <Link
                  to="/find-mentor"
                  className="inline-flex items-center gap-1 rounded-full bg-[#172B4D] px-4 py-1.5 font-semibold text-white"
                >
                  <Compass className="h-3.5 w-3.5" /> Explore mentors
                </Link>
              </div>
            ) : (
              <ul className="space-y-2 text-xs">
                {(workspace?.savedMentors || []).slice(0, 3).map(m => (
                  <li key={String(m.id)} className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF8F5] px-3.5 py-2.5 border border-[#E5E2DC]">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#151A24]">{String(m.name)}</p>
                      <p className="truncate text-[11px] text-[#5C6678]">{String(m.role)}</p>
                    </div>
                    <Link
                      to={`/mentor/${String(m.slug)}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1 font-semibold text-[#172B4D] border border-[#DCE1EC]"
                    >
                      Book <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </StudentDashboardLayout>
  )
}
