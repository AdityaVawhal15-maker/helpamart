import { useEffect, useMemo, useRef, useState } from 'react'
import { Calendar, CheckCircle2, Clock, Loader2, Search, Video, X } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { MentorStudioLayout } from '@/components/studio/MentorStudioLayout'
import { getMentorBookings, markBookingCompleted, type MentorBooking } from '@/lib/mentor'
import { buildGoogleCalendarUrl, downloadIcsFile, isRealMeetUrl } from '@/lib/calendar'
import { formatInr } from '@/lib/revenue'
import { useToast } from '@/components/ui/Toast'

type BookingTab = 'upcoming' | 'today' | 'completed' | 'cancelled' | 'pending' | 'all'

export default function MentorBookings() {
  const { mentor } = useAuth()
  const { toast } = useToast()
  const drawerRef = useRef<HTMLDialogElement | null>(null)

  const [bookings, setBookings] = useState<MentorBooking[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<BookingTab>('upcoming')
  const [search, setSearch] = useState('')
  const [selectedBooking, setSelectedBooking] = useState<MentorBooking | null>(null)
  const [completingId, setCompletingId] = useState<string | null>(null)

  async function reload() {
    if (!mentor?.id) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const list = await getMentorBookings(mentor.id)
      setBookings(list)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void reload()
  }, [mentor?.id])

  useEffect(() => {
    const dialog = drawerRef.current
    if (!dialog) return
    if (selectedBooking && !dialog.open) dialog.showModal()
    else if (!selectedBooking && dialog.open) dialog.close()
  }, [selectedBooking])

  const nowMs = Date.now()
  const todayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return bookings.filter(b => {
      const isUpcoming = b.status === 'confirmed' && Boolean(b.endAt && Date.parse(b.endAt) > nowMs)
      const bookingDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(b.startAt))
      if (tab === 'upcoming' && !isUpcoming) return false
      if (tab === 'today' && !(bookingDay === todayKey && b.status === 'confirmed')) return false
      if (tab === 'completed' && b.status !== 'completed') return false
      if (tab === 'cancelled' && !['cancelled', 'refund_pending'].includes(b.status)) return false
      if (tab === 'pending' && !['reserved', 'payment_pending', 'paid_pending_meeting', 'pending'].includes(b.status)) return false
      if (q) {
        const blob = `${b.serviceTitle || ''} ${b.menteeName || ''} ${b.notes || ''}`.toLowerCase()
        if (!blob.includes(q)) return false
      }
      return true
    })
  }, [bookings, tab, search, nowMs, todayKey])

  async function handleMarkComplete(id: string) {
    setCompletingId(id)
    try {
      const ok = await markBookingCompleted(id)
      if (!ok) {
        toast('Unable to mark session completed yet (sessions must finish first).', 'error')
        return
      }
      toast('Session marked as completed.', 'success')
      setSelectedBooking(null)
      await reload()
    } finally {
      setCompletingId(null)
    }
  }

  return (
    <MentorStudioLayout
      title="Bookings & Sessions"
      subtitle="Manage upcoming consultations, inspect learner preparation notes, join Google Meet, and mark sessions finished."
      upcomingCount={bookings.filter(b => b.status === 'confirmed' && b.endAt && Date.parse(b.endAt) > nowMs).length}
    >
      <div className="space-y-5">
        {/* Controls bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E6EF] bg-white p-4">
          <div role="tablist" aria-label="Filter bookings" className="flex flex-wrap gap-1.5">
            {(
              [
                ['upcoming', 'Upcoming'],
                ['today', 'Today'],
                ['completed', 'Completed'],
                ['pending', 'Pending / Payment'],
                ['cancelled', 'Cancelled / Refunds'],
                ['all', 'All'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                role="tab"
                type="button"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`min-h-9 rounded-full px-3.5 text-xs font-semibold transition ${
                  tab === key ? 'bg-[#172B4D] text-white' : 'bg-[#F4F6FA] text-[#364153] hover:bg-[#E7EFFC]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A8496]" />
            <input
              type="search"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search learner or service..."
              className="min-h-10 w-full rounded-xl border border-[#CBD3E1] bg-white pl-9 pr-3 text-xs text-[#151A24]"
            />
          </div>
        </div>

        {/* Booking Cards List */}
        {loading ? (
          <div className="flex items-center justify-center rounded-2xl border border-[#E2E6EF] bg-white p-12 text-xs text-[#5C6678]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading bookings...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#CBD3E1] bg-white p-12 text-center">
            <Clock className="mx-auto h-8 w-8 text-[#9AA4B5]" />
            <p className="mt-3 font-display text-base font-semibold text-[#151A24]">No sessions in this view</p>
            <p className="mt-1 text-xs text-[#5C6678]">
              Switch tabs above or verify your open weekly hours in Calendar &amp; Availability.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map(b => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E2E6EF] bg-white p-5 transition hover:border-[#172B4D]/35"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-[#151A24]">
                      {b.serviceTitle || '1:1 Guidance Session'}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                        b.status === 'confirmed'
                          ? 'bg-[#E0F4EC] text-[#126B65]'
                          : b.status === 'completed'
                            ? 'bg-[#E7EFFC] text-[#172B4D]'
                            : b.status === 'cancelled'
                              ? 'bg-[#F3F4F6] text-[#4B5563]'
                              : 'bg-[#FEF3C7] text-[#92400E]'
                      }`}
                    >
                      {b.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-[#4F596B]">
                    Learner: <strong>{b.menteeName || 'Helpamart Learner'}</strong> ·{' '}
                    {new Date(b.startAt).toLocaleString('en-IN', {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                      timeZone: 'Asia/Kolkata',
                    })}{' '}
                    IST
                  </p>
                  {b.notes && (
                    <p className="truncate max-w-xl text-xs text-[#677185]">
                      Note: &ldquo;{b.notes}&rdquo;
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {typeof b.priceCents === 'number' && b.priceCents > 0 && (
                    <span className="rounded-full bg-[#FAF8F5] px-3 py-1 text-xs font-semibold text-[#151A24] border border-[#E5E8EF]">
                      {formatInr(b.priceCents)}
                    </span>
                  )}
                  {b.status === 'confirmed' && isRealMeetUrl(b.meetLink) && (
                    <a
                      href={b.meetLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#126B65] px-4 text-xs font-semibold text-white hover:bg-[#0E554F]"
                    >
                      <Video className="h-3.5 w-3.5" />
                      Join Meet
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedBooking(b)}
                    className="inline-flex min-h-9 items-center rounded-full border border-[#CBD3E1] px-4 text-xs font-semibold text-[#151A24] hover:border-[#172B4D]"
                  >
                    Open details
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Native <dialog> Booking Detail Drawer */}
      <dialog
        ref={drawerRef}
        closedby="any"
        onClose={() => setSelectedBooking(null)}
        aria-labelledby="booking-detail-title"
        className="m-auto w-[min(94vw,540px)] rounded-2xl border border-[#DCE1EC] bg-white p-0 text-[#151A24] shadow-2xl backdrop:bg-[#151A24]/55"
      >
        {selectedBooking && (
          <div className="p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-[#EEF1F6] pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#126B65]">Session Detail</p>
                <h1 id="booking-detail-title" className="mt-1 font-display text-lg font-semibold text-[#151A24]">
                  {selectedBooking.serviceTitle || '1:1 Guidance Session'}
                </h1>
              </div>
              <button
                type="button"
                aria-label="Close booking details"
                onClick={() => setSelectedBooking(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#5C6678] hover:bg-[#F3F5F8]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-[#364153]">
              <div className="rounded-xl bg-[#F8FAFC] p-3.5 space-y-1.5 border border-[#E5E8EF]">
                <p><strong>Learner:</strong> {selectedBooking.menteeName || 'Helpamart Learner'}</p>
                <p>
                  <strong>When:</strong>{' '}
                  {new Date(selectedBooking.startAt).toLocaleString('en-IN', {
                    dateStyle: 'full',
                    timeStyle: 'short',
                    timeZone: 'Asia/Kolkata',
                  })}{' '}
                  IST
                </p>
                <p><strong>Status:</strong> {selectedBooking.status} · Payment: {selectedBooking.paymentStatus}</p>
                {typeof selectedBooking.priceCents === 'number' && selectedBooking.priceCents > 0 && (
                  <p>
                    <strong>Fee:</strong> {formatInr(selectedBooking.priceCents)} (Your 70% share:{' '}
                    {formatInr(Math.round(selectedBooking.priceCents * 0.7))})
                  </p>
                )}
              </div>

              {selectedBooking.notes && (
                <div className="rounded-xl border border-[#E5E8EF] p-3.5">
                  <p className="font-semibold text-[#151A24]">Learner preparation note</p>
                  <p className="mt-1 text-[#4F596B]">{selectedBooking.notes}</p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EEF1F6] pt-4">
              <div className="flex flex-wrap gap-2">
                {isRealMeetUrl(selectedBooking.meetLink) && (
                  <a
                    href={selectedBooking.meetLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#126B65] px-4 text-xs font-semibold text-white"
                  >
                    <Video className="h-3.5 w-3.5" /> Join Meet
                  </a>
                )}
                <button
                  type="button"
                  onClick={() =>
                    downloadIcsFile({
                      id: selectedBooking.id,
                      title: selectedBooking.serviceTitle || 'Helpamart Session',
                      startAt: selectedBooking.startAt,
                      endAt: selectedBooking.endAt || selectedBooking.startAt,
                      meetUrl: selectedBooking.meetLink,
                    })
                  }
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#CBD3E1] px-4 text-xs font-semibold text-[#151A24]"
                >
                  <Calendar className="h-3.5 w-3.5" /> .ics
                </button>
                <a
                  href={buildGoogleCalendarUrl({
                    title: selectedBooking.serviceTitle || 'Helpamart Session',
                    startAt: selectedBooking.startAt,
                    endAt: selectedBooking.endAt || selectedBooking.startAt,
                    meetUrl: selectedBooking.meetLink,
                  })}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-10 items-center rounded-full border border-[#CBD3E1] px-4 text-xs font-semibold text-[#151A24]"
                >
                  Google Calendar
                </a>
              </div>

              {selectedBooking.status === 'confirmed' && selectedBooking.endAt && Date.parse(selectedBooking.endAt) <= Date.now() + 1800_000 && (
                <button
                  type="button"
                  disabled={completingId === selectedBooking.id}
                  onClick={() => handleMarkComplete(selectedBooking.id)}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#172B4D] px-5 text-xs font-semibold text-white"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {completingId === selectedBooking.id ? 'Updating...' : 'Mark completed'}
                </button>
              )}
            </div>
          </div>
        )}
      </dialog>
    </MentorStudioLayout>
  )
}
