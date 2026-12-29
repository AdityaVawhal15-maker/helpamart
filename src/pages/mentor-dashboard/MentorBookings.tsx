import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  Globe,
  Search,
  Video,
  X,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/components/ui/Toast'
import { MentorStudioShell } from '@/components/mentor-redesign/MentorStudioShell'
import { getMentorBookings, markBookingCompleted, type MentorBooking } from '@/lib/mentor'
import { LANGUAGE_BY_CODE } from '@/i18n/catalogue'
import { calculateRevenueSplit, formatInr } from '@/lib/revenue'
import {
  downloadIcsFile,
  formatTimezoneLabel,
  isRealMeetUrl,
  preferredDisplayTimezone,
} from '@/lib/calendar'
import { supabase } from '@/lib/supabase'

type Tab = 'upcoming' | 'completed' | 'cancelled' | 'all'

export default function MentorBookings() {
  const { user, mentor, loading } = useAuth()
  const navigate = useNavigate()
  const { toast } = useToast()

  const [bookings, setBookings] = useState<MentorBooking[]>([])
  const [fetching, setFetching] = useState(true)
  const [tab, setTab] = useState<Tab>('upcoming')
  const [query, setQuery] = useState('')
  const [completingId, setCompletingId] = useState<string | null>(null)
  const [selectedBooking, setSelectedBooking] = useState<MentorBooking | null>(null)

  const detailDialogRef = useRef<HTMLDialogElement>(null)
  const pressedOutsideRef = useRef(false)

  useEffect(() => {
    const dialog = detailDialogRef.current
    if (!dialog) return
    if (selectedBooking) {
      if (!dialog.open) dialog.showModal()
    } else if (dialog.open) {
      dialog.close()
    }
  }, [selectedBooking])

  useEffect(() => {
    if (loading) return
    if (!user) {
      navigate('/login?next=/mentor-dashboard/bookings')
      return
    }
    if (!mentor) {
      navigate('/become-a-mentor')
      return
    }

    const mentorId = mentor.id
    let active = true

    async function load() {
      const list = await getMentorBookings(mentorId)
      if (active) {
        setBookings(list)
        setFetching(false)
      }
    }

    setFetching(true)
    load()

    const channel = supabase
      .channel(`mentor-studio-bookings-${mentorId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'hm_bookings', filter: `mentor_id=eq.${mentorId}` },
        () => {
          void load()
        },
      )
      .subscribe()

    const timer = window.setInterval(() => {
      void load()
    }, 10_000)

    return () => {
      active = false
      window.clearInterval(timer)
      void supabase.removeChannel(channel)
    }
  }, [user, mentor, loading, navigate])

  const counts = useMemo(() => {
    const now = Date.now()
    let upcoming = 0
    let completed = 0
    let cancelled = 0
    for (const b of bookings) {
      if (b.status === 'cancelled') cancelled += 1
      else if (b.status === 'completed') completed += 1
      else if (new Date(b.startAt).getTime() >= now - 30 * 60_000) upcoming += 1
      else completed += 1
    }
    return { upcoming, completed, cancelled, all: bookings.length }
  }, [bookings])

  const filtered = useMemo(() => {
    const now = Date.now()
    return bookings
      .filter(b => {
        if (tab === 'cancelled') return b.status === 'cancelled'
        if (tab === 'completed') {
          return b.status === 'completed' || (b.status === 'confirmed' && new Date(b.startAt).getTime() < now - 30 * 60_000)
        }
        if (tab === 'upcoming') {
          return (
            (b.status === 'confirmed' || b.status === 'pending') &&
            new Date(b.startAt).getTime() >= now - 30 * 60_000
          )
        }
        return true
      })
      .filter(b => {
        const q = query.trim().toLowerCase()
        if (!q) return true
        return (
          b.menteeName.toLowerCase().includes(q) ||
          b.serviceTitle.toLowerCase().includes(q) ||
          (b.sessionLanguage || '').toLowerCase().includes(q)
        )
      })
  }, [bookings, tab, query])

  async function handleMarkCompleted(bookingId: string) {
    setCompletingId(bookingId)
    try {
      const ok = await markBookingCompleted(bookingId)
      if (!ok) {
        toast('Unable to mark session complete.', 'error')
        return
      }
      setBookings(prev =>
        prev.map(b => (b.id === bookingId ? { ...b, status: 'completed' } : b)),
      )
      setSelectedBooking(prev => (prev && prev.id === bookingId ? { ...prev, status: 'completed' } : prev))
      toast('Session marked completed.', 'success')
    } finally {
      setCompletingId(null)
    }
  }

  if (loading || !user || !mentor) return null

  const tz = mentor.timezone || preferredDisplayTimezone()

  function languageLabel(code?: string | null): string {
    if (!code) return 'English'
    const entry = LANGUAGE_BY_CODE[code.toLowerCase()]
    return entry ? entry.english : code
  }

  return (
    <MentorStudioShell
      mentor={mentor}
      title="Bookings"
      summaryLine={`Manage upcoming Google Meet rooms, session briefs, and completions · ${formatTimezoneLabel(tz)}`}
    >
      <div className="space-y-5">
        {/* Controls Toolbar */}
        <section className="rounded-[22px] border border-[#E6DFDA] bg-[#FFFFFF] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Booking status filter">
            {(
              [
                { id: 'upcoming', label: 'Upcoming', count: counts.upcoming },
                { id: 'completed', label: 'Completed', count: counts.completed },
                { id: 'cancelled', label: 'Cancelled', count: counts.cancelled },
                { id: 'all', label: 'All', count: counts.all },
              ] as const
            ).map(item => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-[13px] font-semibold cursor-pointer transition-colors ${
                  tab === item.id
                    ? 'bg-[#501C2B] text-[#FAF7F2]'
                    : 'bg-[#FAF7F2] text-[#615D60] hover:text-[#201E20]'
                }`}
              >
                {item.label}
                <span className="text-[11.5px] opacity-80 tabular-nums">{item.count}</span>
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#615D60]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search learner or service…"
              aria-label="Search bookings"
              className="hm-ed-input !pl-10 !min-h-[42px] !text-[13.5px]"
            />
          </div>
        </section>

        {/* Bookings List */}
        {fetching ? (
          <div className="space-y-3">
            {[1, 2, 3].map(n => (
              <div key={n} className="h-28 rounded-[22px] border border-[#E6DFDA] bg-[#FFFFFF] animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <section className="rounded-[24px] border border-[#E6DFDA] bg-[#FFFFFF] p-10 text-center">
            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FAF7F2] border border-[#E6DFDA] text-[#501C2B]">
              <Calendar className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="font-display text-[20px] font-bold text-[#201E20] mt-4">
              {query.trim() ? 'No matching bookings found' : `No ${tab === 'all' ? '' : tab + ' '}bookings yet`}
            </h2>
            <p className="text-[14px] text-[#615D60] mt-1.5 max-w-md mx-auto">
              Confirmed bookings include learner context notes, preferred language, and auto-generated Google Meet access.
            </p>
            <div className="flex flex-wrap justify-center gap-3 mt-5">
              <Link to="/mentor-dashboard/availability" className="hm-ed-btn-secondary">
                Check Weekly Calendar
              </Link>
              <Link to="/mentor-dashboard/profile?section=share" className="hm-ed-btn-primary">
                Share Your Profile
              </Link>
            </div>
          </section>
        ) : (
          <div className="space-y-3">
            {filtered.map(booking => {
              const split = (booking.priceCents ?? 0) > 0 ? calculateRevenueSplit(booking.priceCents!) : null
              const canComplete = booking.status === 'confirmed'
              return (
                <article
                  key={booking.id}
                  className="rounded-[22px] border border-[#E6DFDA] bg-[#FFFFFF] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-[#D9D5D1] transition-colors"
                >
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold capitalize ${
                          booking.status === 'confirmed'
                            ? 'bg-[#EAF3EE] text-[#166534]'
                            : booking.status === 'completed'
                              ? 'bg-[#FAF7F2] text-[#501C2B] border border-[#E6DFDA]'
                              : booking.status === 'cancelled'
                                ? 'bg-[#F8ECEE] text-[#9E2A2B]'
                                : 'bg-[#FFF5E9] text-[#854D0E]'
                        }`}
                      >
                        {booking.status}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF7F2] border border-[#E6DFDA] px-2.5 py-0.5 text-[11.5px] text-[#615D60]">
                        <Globe className="h-3 w-3" aria-hidden="true" />
                        {languageLabel(booking.sessionLanguage)}
                      </span>
                      {split && (
                        <span className="text-[12px] font-semibold text-[#501C2B] tabular-nums">
                          {formatInr(split.mentorShareCents)} your 70%
                        </span>
                      )}
                    </div>

                    <div>
                      <h2 className="font-display text-[19px] font-bold text-[#201E20]">
                        {booking.menteeName}
                      </h2>
                      <p className="text-[13.5px] text-[#615D60]">
                        {booking.serviceTitle} ·{' '}
                        <span className="tabular-nums text-[#201E20] font-medium">
                          {new Intl.DateTimeFormat('en-IN', {
                            weekday: 'short',
                            day: 'numeric',
                            month: 'short',
                            hour: 'numeric',
                            minute: '2-digit',
                            timeZone: tz,
                          }).format(new Date(booking.startAt))}
                        </span>
                      </p>
                    </div>

                    {booking.notes && (
                      <p className="text-[13px] text-[#615D60] line-clamp-1 max-w-2xl">
                        Note: “{booking.notes}”
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {booking.status === 'confirmed' && isRealMeetUrl(booking.meetLink) && (
                      <a
                        href={booking.meetLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hm-ed-btn-primary !min-h-[40px] !py-2 !px-3.5 !text-[13px]"
                      >
                        <Video className="h-3.5 w-3.5" aria-hidden="true" />
                        Join Meet
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => setSelectedBooking(booking)}
                      className="hm-ed-btn-secondary !min-h-[40px] !py-2 !px-3.5 !text-[13px]"
                    >
                      Session Brief
                    </button>

                    {canComplete && (
                      <button
                        type="button"
                        disabled={completingId === booking.id}
                        onClick={() => handleMarkCompleted(booking.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DFDA] bg-[#FAF7F2] px-3 py-2 text-[12.5px] font-semibold text-[#201E20] hover:border-[#501C2B] disabled:opacity-50 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
                        {completingId === booking.id ? 'Saving…' : 'Mark Complete'}
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>

      {/* Accessible Native Booking Brief Dialog */}
      <dialog
        ref={detailDialogRef}
        aria-labelledby="booking-brief-title"
        onCancel={e => {
          e.preventDefault()
          setSelectedBooking(null)
        }}
        onPointerDown={e => {
          const r = e.currentTarget.getBoundingClientRect()
          pressedOutsideRef.current =
            e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
        }}
        onPointerUp={e => {
          const r = e.currentTarget.getBoundingClientRect()
          const out =
            e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
          if (pressedOutsideRef.current && out) setSelectedBooking(null)
          pressedOutsideRef.current = false
        }}
        className="hm-modal-dialog"
      >
        {selectedBooking && (
          <div className="p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#E6DFDA] pb-4">
              <div>
                <p className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-[#501C2B]">
                  Session Brief
                </p>
                <h2 id="booking-brief-title" className="font-display text-[22px] font-bold text-[#201E20] mt-0.5">
                  {selectedBooking.menteeName}
                </h2>
                <p className="text-[13.5px] text-[#615D60]">{selectedBooking.serviceTitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                aria-label="Close session brief"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E6DFDA] text-[#201E20] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13.5px]">
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E6DFDA] p-3.5">
                <dt className="text-[11.5px] uppercase tracking-[0.08em] text-[#615D60]">Scheduled Time</dt>
                <dd className="font-semibold text-[#201E20] mt-1 tabular-nums">
                  {new Intl.DateTimeFormat('en-IN', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    hour: 'numeric',
                    minute: '2-digit',
                    timeZone: tz,
                  }).format(new Date(selectedBooking.startAt))}
                </dd>
              </div>
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E6DFDA] p-3.5">
                <dt className="text-[11.5px] uppercase tracking-[0.08em] text-[#615D60]">Language & Status</dt>
                <dd className="font-semibold text-[#201E20] mt-1 capitalize">
                  {languageLabel(selectedBooking.sessionLanguage)} · {selectedBooking.status}
                </dd>
              </div>
            </dl>

            {(selectedBooking.priceCents ?? 0) > 0 && (() => {
              const s = calculateRevenueSplit(selectedBooking.priceCents!)
              return (
                <div className="rounded-xl border border-[#E6DFDA] p-4 flex items-center justify-between text-[13.5px]">
                  <div>
                    <p className="font-semibold text-[#201E20]">70 / 30 Earnings Split</p>
                    <p className="text-[12px] text-[#615D60] tabular-nums">
                      Gross {formatInr(s.priceCents)} − Platform 30% {formatInr(s.platformShareCents)}
                    </p>
                  </div>
                  <p className="font-display text-[18px] font-bold text-[#501C2B] tabular-nums">
                    {formatInr(s.mentorShareCents)}
                  </p>
                </div>
              )
            })()}

            <div className="rounded-xl bg-[#FAF7F2] border border-[#E6DFDA] p-4">
              <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[#615D60]">
                Learner Goal & Context
              </p>
              <p className="text-[13.5px] text-[#201E20] mt-1.5 leading-relaxed whitespace-pre-line">
                {selectedBooking.notes?.trim() || 'No pre-session note provided by learner.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#E6DFDA]">
              <button
                type="button"
                onClick={() =>
                  downloadIcsFile({
                    id: selectedBooking.id,
                    title: `${selectedBooking.serviceTitle} · Helpamart`,
                    description: `Mentorship session with ${selectedBooking.menteeName}`,
                    startAt: selectedBooking.startAt,
                    endAt:
                      selectedBooking.endAt ||
                      new Date(Date.parse(selectedBooking.startAt) + 45 * 60_000).toISOString(),
                    meetUrl: selectedBooking.meetLink,
                    timezone: tz,
                  })
                }
                className="hm-ed-btn-secondary !min-h-[42px]"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download .ics
              </button>

              {isRealMeetUrl(selectedBooking.meetLink) && (
                <a
                  href={selectedBooking.meetLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hm-ed-btn-primary !min-h-[42px]"
                >
                  Open Google Meet
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        )}
      </dialog>
    </MentorStudioShell>
  )
}
