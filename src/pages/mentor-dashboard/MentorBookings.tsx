import { LANGUAGE_BY_CODE } from '@/i18n/catalogue'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Calendar, Clock, Download, MessageSquareHeart, Video, CheckCircle2 } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'
import { getMentorBookings, markBookingCompleted, type MentorBooking } from '@/lib/mentor'
import { downloadIcsFile, formatSessionCountdown, isRealMeetUrl } from '@/lib/calendar'
import { calculateRevenueSplit, formatInr } from '@/lib/revenue'

const STATUS_STYLES: Record<string, string> = {
  pending: 'bg-orange/10 text-orange',
  confirmed: 'bg-gold/10 text-gold',
  completed: 'bg-navy/10 text-navy',
  cancelled: 'bg-maroon/10 text-maroon',
}

export default function MentorBookings() {
  const { user, mentor, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const [bookings, setBookings] = useState<MentorBooking[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [completingId, setCompletingId] = useState<string | null>(null)
  const [completionError, setCompletionError] = useState<string | null>(null)

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      navigate('/login?next=/mentor-dashboard/bookings')
      return
    }
    if (!mentor) {
      navigate('/become-a-mentor')
      return
    }

    let cancelled = false
    const mentorId = mentor.id

    async function loadBookings() {
      setLoading(true)
      setError(null)
      try {
        const data = await getMentorBookings(mentorId)
        if (!cancelled) {
          setBookings(data)
        }
      } catch (err) {
        console.error('Failed to load mentor bookings:', err)
        if (!cancelled) {
          setError('Failed to load bookings. Please try again.')
          setBookings([])
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadBookings()

    // Periodic refresh as fallback (every 10 seconds)
    const refreshInterval = setInterval(async () => {
      if (cancelled) return
      try {
        const data = await getMentorBookings(mentorId)
        if (!cancelled) {
          setBookings(data)
        }
      } catch (err) {
        console.error('[MentorBookings] periodic refresh error:', err)
      }
    }, 10000)

    // Subscribe to realtime booking changes for this mentor

    const channel = supabase
      .channel(`bookings:mentor_id=eq.${mentorId}`)
      .on(
        'postgres_changes',
        {
          event: '*', // Listen to INSERT, UPDATE, DELETE
          schema: 'public',
          table: 'hm_bookings',
          filter: `mentor_id=eq.${mentorId}`,
        },
        async () => {

          // Reload all bookings on any change to keep state consistent
          try {
            const updated = await getMentorBookings(mentorId)
            if (!cancelled) {
              setBookings(updated)
            }
          } catch (err) {
            console.error('[MentorBookings] Realtime reload error:', err)
          }
        }
      )
      .subscribe()

    return () => {
      cancelled = true
      clearInterval(refreshInterval)
      channel.unsubscribe()
    }
  }, [user, mentor, authLoading, navigate])

  const handleMarkComplete = async (bookingId: string) => {
    try {
      setCompletingId(bookingId)
      setCompletionError(null)
      const success = await markBookingCompleted(bookingId)
      if (success) {
        // Refresh bookings to reflect the completion
        if (mentor) {
          const updated = await getMentorBookings(mentor.id)
          setBookings(updated)
        }
      } else {
        setCompletionError('Failed to mark session as complete. Please try again.')
      }
    } catch (err) {
      console.error('Error marking booking complete:', err)
      setCompletionError('An error occurred. Please try again.')
    } finally {
      setCompletingId(null)
    }
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-ivory flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-gold border-t-transparent animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-ivory">
      <div className="max-w-3xl mx-auto px-6 py-10">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
          <h1 className="text-display-md font-display text-navy mb-2">My Sessions</h1>
          {bookings.length > 0 && (() => {
            const todayStr = new Date().toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })
            const todaysCount = bookings.filter(b => b.status === 'confirmed' && new Date(b.startAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) === todayStr).length
            const pendingEarnings = bookings
              .filter(b => b.paymentStatus === 'completed' && (b.priceCents ?? 0) > 0)
              .reduce((sum, b) => sum + calculateRevenueSplit(b.priceCents!).mentorShareCents, 0)
            return (
              <div className="mb-6 flex flex-wrap items-center gap-3 text-xs">
                <span className="rounded-full bg-lime/55 border border-ink/15 px-3 py-1 font-semibold text-ink">
                  Today&apos;s sessions: {todaysCount}
                </span>
                <span className="rounded-full bg-lavender/55 border border-ink/10 px-3 py-1 font-semibold text-ink">
                  Pending 70% earnings: {formatInr(pendingEarnings)}
                </span>
              </div>
            )
          })()}

          {loading ? (
            <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-24 rounded-2xl" />)}</div>
          ) : error ? (
            <div className="text-center py-20">
              <Calendar className="h-10 w-10 text-maroon mx-auto mb-4" />
              <p className="text-display-md font-display text-navy mb-2">Something went wrong.</p>
              <p className="text-grey">{error}</p>
            </div>
          ) : bookings.length === 0 ? (
            <div className="text-center py-20">
              <Calendar className="h-10 w-10 text-grey-mid mx-auto mb-4" />
              <p className="text-display-md font-display text-navy mb-2">No sessions yet.</p>
              <p className="text-grey">When people book sessions with you, they'll appear here.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {bookings.map(b => {
                const start = new Date(b.startAt)
                const end = b.endAt ? new Date(b.endAt) : null
                const now = new Date()
                const isPast = end ? end < now : start < now
                const isCompleted = b.status === 'completed'
                const canMarkComplete = !isCompleted && b.status === 'confirmed' && isPast
                const hasRealMeet = isRealMeetUrl(b.meetLink)
                const countdown = b.status === 'confirmed' ? formatSessionCountdown(b.startAt) : null
                const priceCents = b.priceCents ?? 0
                const split = priceCents > 0 ? calculateRevenueSplit(priceCents) : null
                
                return (
                  <div key={b.id} className="bg-white rounded-2xl border border-grey-soft p-5">
                    <div className="flex items-start gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-gold/8 flex flex-col items-center justify-center shrink-0">
                        <span className="text-[0.625rem] font-bold text-gold uppercase">{start.toLocaleString('en', { month: 'short' })}</span>
                        <span className="text-xl font-bold text-navy">{start.getDate()}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                          <div>
                            <p className="font-semibold text-navy">{b.serviceTitle || 'Session'}</p>
                            <p className="text-sm text-grey mt-0.5">with {b.menteeName}{b.sessionLanguage && ' · ' + (LANGUAGE_BY_CODE[b.sessionLanguage]?.english || b.sessionLanguage)}</p>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            {countdown && (
                              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-lavender/65 text-ink">
                                {countdown}
                              </span>
                            )}
                            <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${STATUS_STYLES[b.status] || 'bg-grey-soft text-grey'}`}>
                              {b.status}
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-xs text-grey">
                          <span className="flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5 text-gold" />
                            {start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            {end ? ` – ${end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
                          </span>
                          {split && (
                            <span className="text-[11px] font-medium text-ink/80">
                              Gross {formatInr(priceCents)} · Your 70% share {formatInr(split.mentorShareCents)} (pending payout reconciliation)
                            </span>
                          )}
                        </div>
                        {b.notes && (
                          <div className="mt-3 rounded-xl bg-ivory border border-warm-grey px-3.5 py-2.5">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary flex items-center gap-1 mb-1">
                              <MessageSquareHeart className="h-3.5 w-3.5" aria-hidden="true" />
                              Learner&apos;s session goal
                            </p>
                            <p className="text-xs text-ink/85 leading-relaxed whitespace-pre-line">{b.notes}</p>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="mt-4 pt-4 border-t border-grey-soft flex flex-wrap items-center gap-2">
                      {b.status === 'confirmed' && hasRealMeet && (
                        <a
                          href={b.meetLink!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-4 py-2 bg-navy text-white rounded-xl text-xs font-semibold hover:bg-navy-mid transition-colors"
                        >
                          <Video className="h-3.5 w-3.5" /> Join Google Meet
                        </a>
                      )}
                      {b.status === 'confirmed' && !isPast && (
                        <button
                          type="button"
                          onClick={() =>
                            downloadIcsFile(
                              {
                                id: b.id,
                                title: `Helpamart | 1:1 Mentorship with ${b.menteeName}`,
                                startAt: b.startAt,
                                endAt: b.endAt || new Date(start.getTime() + 45 * 60_000).toISOString(),
                                meetUrl: hasRealMeet ? b.meetLink : null,
                              },
                              `helpamart-mentor-${b.id}.ics`,
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-grey-soft rounded-xl text-xs font-medium text-ink hover:border-ink transition-colors cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" /> .ics
                        </button>
                      )}
                      {canMarkComplete && (
                        <button
                          onClick={() => handleMarkComplete(b.id)}
                          disabled={completingId === b.id}
                          className="inline-flex items-center gap-1.5 px-4 py-2 bg-gold/10 text-gold rounded-xl text-xs font-semibold hover:bg-gold/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {completingId === b.id ? (
                            <>
                              <div className="h-3.5 w-3.5 rounded-full border-2 border-gold border-t-transparent animate-spin" />
                              Marking...
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Mark Complete
                            </>
                          )}
                        </button>
                      )}
                    </div>
                    {completionError && (
                      <div className="mt-3 text-xs text-maroon">
                        {completionError}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  )
}
