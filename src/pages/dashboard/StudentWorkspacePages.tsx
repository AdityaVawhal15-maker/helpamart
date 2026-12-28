import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Compass,
  Plus,
  Sparkles,
  Star,
  Target,
  Trash2,
} from 'lucide-react'
import { StudentDashboardLayout } from '@/components/studio/StudentDashboardLayout'
import { CATEGORIES } from '@/data/taxonomy'
import {
  fetchStudentWorkspace,
  postStudentWorkspace,
  type SessionReviewItem,
  type StudentGoalItem,
} from '@/lib/studioApi'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/components/ui/Toast'
import { StudioAvatar } from '@/components/studio/StudioAvatar'

export function SavedMentorsPage() {
  const { toast } = useToast()
  const [mentors, setMentors] = useState<Array<Record<string, unknown>>>([])
  const [loading, setLoading] = useState(true)

  async function reload() {
    setLoading(true)
    try {
      const ws = await fetchStudentWorkspace()
      setMentors(ws.savedMentors || [])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void reload()
  }, [])

  async function removeBookmark(mentorId: string) {
    await postStudentWorkspace({ action: 'toggle_save_mentor', mentorId })
    setMentors(prev => prev.filter(m => String(m.id) !== mentorId))
    toast('Removed from saved mentors.', 'info')
  }

  return (
    <StudentDashboardLayout
      title="Saved Mentors"
      subtitle="Mentors you bookmarked while exploring Helpamart—revisit or book whenever you are ready."
      savedCount={mentors.length}
    >
      {loading ? (
        <div className="rounded-2xl border border-[#E2E6EF] bg-white p-10 text-center text-xs text-[#5C6678]">
          Loading saved mentors...
        </div>
      ) : mentors.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD3E1] bg-white p-12 text-center space-y-3">
          <Bookmark className="mx-auto h-8 w-8 text-[#9AA4B5]" />
          <h2 className="font-display text-lg font-semibold text-[#151A24]">Your mentor shortlist is empty</h2>
          <p className="mx-auto max-w-md text-xs text-[#5C6678]">
            Tap &ldquo;Save mentor&rdquo; on any mentor&apos;s page to compare backgrounds, session prices, and availability later.
          </p>
          <Link
            to="/find-mentor"
            className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#172B4D] px-6 text-xs font-semibold text-white"
          >
            <Compass className="h-4 w-4" /> Browse Helpamart Mentors
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {mentors.map(m => (
            <div key={String(m.id)} className="rounded-2xl border border-[#DCE1EC] bg-white p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start gap-3">
                <StudioAvatar
                  src={(m.photo_url as string) || null}
                  name={String(m.name)}
                  className="h-12 w-12 rounded-xl"
                  textClassName="text-sm font-bold"
                />
                <div className="min-w-0">
                  <h2 className="truncate font-display text-base font-semibold text-[#151A24]">{String(m.name)}</h2>
                  <p className="truncate text-xs text-[#4F596B]">{String(m.role)}</p>
                  <p className="mt-1.5 line-clamp-2 text-xs text-[#5C6678]">{String(m.intro || '')}</p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[#EEF1F6] pt-3">
                <button
                  type="button"
                  onClick={() => removeBookmark(String(m.id))}
                  className="text-xs font-medium text-[#5C6678] hover:text-[#991B1B]"
                >
                  Remove
                </button>
                <Link
                  to={`/mentor/${String(m.slug)}`}
                  className="inline-flex min-h-9 items-center gap-1 rounded-full bg-[#172B4D] px-4 text-xs font-semibold text-white"
                >
                  View &amp; book <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </StudentDashboardLayout>
  )
}

export function StudentGoalsPage() {
  const { toast } = useToast()
  const [goals, setGoals] = useState<StudentGoalItem[]>([])
  const [migrationPending, setMigrationPending] = useState(false)
  const [title, setTitle] = useState('')
  const [categoryHint, setCategoryHint] = useState('Career guidance')
  const [targetDate, setTargetDate] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    void fetchStudentWorkspace().then(ws => {
      setGoals(ws.goals || [])
      setMigrationPending(ws.migrationPending)
    })
  }, [])

  async function addGoal(e: React.FormEvent) {
    e.preventDefault()
    if (title.trim().length < 2) return
    setSaving(true)
    try {
      const res = await postStudentWorkspace({
        action: 'save_goal',
        title: title.trim(),
        categoryHint,
        targetDate: targetDate || null,
        notes: notes.trim(),
      })
      setGoals(prev => [res.goal, ...prev])
      setTitle('')
      setNotes('')
      setTargetDate('')
      toast('Goal saved privately.', 'success')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to save goal.', 'error')
    } finally {
      setSaving(false)
    }
  }

  async function toggleStatus(goal: StudentGoalItem) {
    const next = goal.status === 'completed' ? 'active' : 'completed'
    const res = await postStudentWorkspace({ action: 'update_goal_status', goalId: goal.id, status: next })
    setGoals(prev => prev.map(g => (g.id === goal.id ? res.goal : g)))
  }

  async function deleteGoal(goalId: string) {
    await postStudentWorkspace({ action: 'delete_goal', goalId })
    setGoals(prev => prev.filter(g => g.id !== goalId))
    toast('Goal removed.', 'info')
  }

  return (
    <StudentDashboardLayout
      title="Personal Learning Goals"
      subtitle="Keep private goals organized and jump straight to mentors experienced in each category."
      goalsCount={goals.filter(g => g.status === 'active').length}
    >
      <div className="space-y-6">
        {migrationPending && (
          <div className="rounded-xl border border-[#F3D19E] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
            Personal goals persistence awaits approval of the Mentor Studio database migration.
          </div>
        )}

        <form onSubmit={addGoal} className="rounded-2xl border border-[#E2E6EF] bg-white p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#151A24]">Add a new personal goal</h2>
          <div className="grid gap-3 sm:grid-cols-[1fr_200px_170px]">
            <input
              type="text"
              required
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="e.g. Ship full-stack portfolio project & clear backend mocks"
              className="min-h-11 rounded-xl border border-[#CBD3E1] px-3.5 text-sm"
            />
            <select
              value={categoryHint}
              onChange={e => setCategoryHint(e.target.value)}
              aria-label="Category match hint"
              className="min-h-11 rounded-xl border border-[#CBD3E1] bg-white px-3 text-xs font-medium"
            >
              {CATEGORIES.filter(c => c !== 'All').map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              type="date"
              value={targetDate}
              onChange={e => setTargetDate(e.target.value)}
              aria-label="Target completion date"
              className="min-h-11 rounded-xl border border-[#CBD3E1] px-3 text-xs"
            />
          </div>
          <input
            type="text"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Optional private notes or questions to ask mentors..."
            className="min-h-10 w-full rounded-xl border border-[#CBD3E1] px-3.5 text-xs"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#172B4D] px-5 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> Add goal
          </button>
        </form>

        {goals.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#CBD3E1] bg-white p-10 text-center">
            <Target className="mx-auto h-7 w-7 text-[#9AA4B5]" />
            <p className="mt-2 font-display text-base font-semibold text-[#151A24]">No goals added yet</p>
            <p className="mt-1 text-xs text-[#5C6678]">Your goals remain private to your account and help you find targeted guidance.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {goals.map(g => (
              <div key={g.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E6EF] bg-white p-5">
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    aria-label={g.status === 'completed' ? 'Mark goal active' : 'Mark goal completed'}
                    onClick={() => toggleStatus(g)}
                    className="mt-0.5 shrink-0 text-[#126B65]"
                  >
                    <CheckCircle2 className={`h-5 w-5 ${g.status === 'completed' ? 'fill-[#E0F4EC]' : 'opacity-35'}`} />
                  </button>
                  <div className="min-w-0">
                    <p className={`text-sm font-semibold ${g.status === 'completed' ? 'line-through text-[#7A8496]' : 'text-[#151A24]'}`}>
                      {g.title}
                    </p>
                    {g.notes && <p className="mt-1 text-xs text-[#5C6678]">{g.notes}</p>}
                    <p className="mt-1 text-[11px] text-[#7A8496]">
                      Category: {g.category_hint || 'General'} {g.target_date ? `· Target: ${g.target_date}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {g.category_hint && (
                    <Link
                      to={`/find-mentor?category=${encodeURIComponent(g.category_hint)}`}
                      className="rounded-full bg-[#E7EFFC] px-3.5 py-1.5 text-xs font-semibold text-[#172B4D]"
                    >
                      Browse mentors →
                    </Link>
                  )}
                  <button type="button" onClick={() => deleteGoal(g.id)} aria-label="Delete goal" className="p-2 text-[#991B1B]">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </StudentDashboardLayout>
  )
}

export function StudentReviewsPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [eligibleBookings, setEligibleBookings] = useState<Array<{ id: string; service_title: string | null; start_at: string; mentor?: { name: string } | null }>>([])
  const [myReviews, setMyReviews] = useState<SessionReviewItem[]>([])
  const [selectedBookingId, setSelectedBookingId] = useState<string>('')
  const [rating, setRating] = useState(5)
  const [feedback, setFeedback] = useState('')
  const [publicConsent, setPublicConsent] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!user?.id) return
    void Promise.all([
      fetchStudentWorkspace(),
      supabase
        .from('hm_bookings')
        .select('id, service_title, start_at, end_at, status, mentor:hm_mentors(name)')
        .eq('mentee_id', user.id)
        .order('start_at', { ascending: false }),
    ]).then(([ws, bk]) => {
      setMyReviews(ws.myReviews || [])
      const now = Date.now()
      const rows = (bk.data || [])
        .filter(r => r.status === 'completed' || (r.status === 'confirmed' && Date.parse(r.end_at) <= now))
        .map(r => ({ ...r, mentor: Array.isArray(r.mentor) ? r.mentor[0] : r.mentor }))
      setEligibleBookings(rows)
      if (rows[0]) setSelectedBookingId(rows[0].id)
    })
  }, [user?.id])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedBookingId) return
    setSubmitting(true)
    try {
      const res = await postStudentWorkspace({
        action: 'submit_review',
        bookingId: selectedBookingId,
        rating,
        feedback,
        publicConsent,
      })
      setMyReviews(prev => {
        const rest = prev.filter(r => r.booking_id !== selectedBookingId)
        return [res.review, ...rest]
      })
      setFeedback('')
      toast('Verified session review saved.', 'success')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to save review.', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <StudentDashboardLayout
      title="Verified Session Reviews"
      subtitle="Share honest feedback strictly on sessions you actually attended."
    >
      <div className="space-y-6">
        {eligibleBookings.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#CBD3E1] bg-white p-12 text-center space-y-2">
            <Star className="mx-auto h-8 w-8 text-[#9AA4B5]" />
            <h2 className="font-display text-base font-semibold text-[#151A24]">No completed sessions to review yet</h2>
            <p className="text-xs text-[#5C6678] max-w-md mx-auto">
              To keep testimonials 100% genuine, reviews open automatically once a booked mentorship session finishes.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="rounded-2xl border border-[#E2E6EF] bg-white p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#151A24]">Leave a verified review</h2>
            <label className="block text-xs font-semibold text-[#364153]">
              Completed session
              <select
                value={selectedBookingId}
                onChange={e => setSelectedBookingId(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-[#CBD3E1] bg-white px-3 text-xs"
              >
                {eligibleBookings.map(b => (
                  <option key={b.id} value={b.id}>
                    {b.service_title || '1:1 Session'} with {b.mentor?.name || 'Mentor'} ({new Date(b.start_at).toLocaleDateString('en-IN')})
                  </option>
                ))}
              </select>
            </label>

            <div>
              <p className="text-xs font-semibold text-[#364153]">Rating</p>
              <div className="mt-1.5 flex gap-2">
                {[1, 2, 3, 4, 5].map(star => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border text-xs font-bold ${
                      star <= rating ? 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]' : 'border-[#CBD3E1]'
                    }`}
                  >
                    {star}★
                  </button>
                ))}
              </div>
            </div>

            <label className="block text-xs font-semibold text-[#364153]">
              How did this conversation help you?
              <textarea
                required
                minLength={8}
                rows={3}
                value={feedback}
                onChange={e => setFeedback(e.target.value)}
                placeholder="Mention specific clarity, advice, or next steps you appreciated..."
                className="mt-1.5 w-full rounded-xl border border-[#CBD3E1] p-3 text-sm"
              />
            </label>

            <label className="flex items-center gap-2 text-xs text-[#364153]">
              <input type="checkbox" checked={publicConsent} onChange={e => setPublicConsent(e.target.checked)} className="accent-[#126B65]" />
              Allow this mentor to display this review anonymously (first name + last initial) on their profile
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-10 items-center rounded-full bg-[#172B4D] px-6 text-xs font-semibold text-white"
            >
              {submitting ? 'Submitting...' : 'Submit verified review'}
            </button>
          </form>
        )}

        {myReviews.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-display text-base font-semibold text-[#151A24]">Your Submitted Reviews</h2>
            {myReviews.map(r => (
              <div key={r.id} className="rounded-2xl border border-[#E2E6EF] bg-white p-5 space-y-1.5 text-xs">
                <div className="flex justify-between font-semibold text-[#151A24]">
                  <span>Rating: {r.rating}/5</span>
                  <span>{r.public_consent ? 'Publicly visible' : 'Private to mentor'}</span>
                </div>
                <p className="text-[#4F596B]">&ldquo;{r.feedback}&rdquo;</p>
              </div>
            ))}
          </section>
        )}
      </div>
    </StudentDashboardLayout>
  )
}

export function StudentResourcesPage() {
  const resources = [
    {
      title: 'Structured Cohort Courses',
      badge: 'Live Cohort',
      desc: 'Guided practical workshops including AI Development: From Curiosity to Creation.',
      to: '/courses',
      cta: 'Explore Courses',
    },
    {
      title: 'Udaan 30 Fellowship',
      badge: 'Youth Clarity',
      desc: 'Apply for Helpamart’s selective clarity fellowship connecting young learners with experienced guides.',
      to: '/udaan-30',
      cta: 'Explore Udaan 30',
    },
    {
      title: 'Stories & Human Library',
      badge: 'Reading',
      desc: 'Read candid stories from students and mentors navigating real turning points across India.',
      to: '/stories',
      cta: 'Read Stories',
    },
    {
      title: 'How to prepare for a 1:1 call',
      badge: 'Guide',
      desc: 'Bring 2 sharp questions, context links, and leave with concrete steps in 30 minutes.',
      to: '/how-it-works',
      cta: 'Read Session Playbook',
    },
  ]

  return (
    <StudentDashboardLayout
      title="Learning Resources"
      subtitle="Programs, workshops, and honest prep guides across Helpamart."
    >
      <div className="grid gap-5 md:grid-cols-2">
        {resources.map(res => (
          <div key={res.to} className="rounded-2xl border border-[#E2E6EF] bg-white p-6 flex flex-col justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E0F4EC] px-3 py-1 text-[11px] font-semibold text-[#126B65]">
                <Sparkles className="h-3 w-3" /> {res.badge}
              </span>
              <h2 className="mt-3 font-display text-lg font-semibold text-[#151A24]">{res.title}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#5C6678]">{res.desc}</p>
            </div>
            <Link to={res.to} className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#172B4D] px-5 py-2 text-xs font-semibold text-white">
              <BookOpen className="h-3.5 w-3.5" /> {res.cta}
            </Link>
          </div>
        ))}
      </div>
    </StudentDashboardLayout>
  )
}
