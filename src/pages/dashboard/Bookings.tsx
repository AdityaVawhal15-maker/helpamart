import { LANGUAGE_BY_CODE } from '@/i18n/catalogue'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Calendar, CalendarPlus, Check, Clock, Copy, Download, FileText, MessageSquareHeart, Video, X } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/components/ui/Toast'
import {
  buildGoogleCalendarUrl,
  downloadIcsFile,
  formatSessionCountdown,
  formatTimezoneLabel,
  isRealMeetUrl,
} from '@/lib/calendar'
import type { Booking } from '@/types'

const STATUS_STYLES: Record<string, string> = {
  pending: 'bg-orange/10 text-orange',
  confirmed: 'bg-gold/10 text-gold',
  completed: 'bg-navy/10 text-navy',
  cancelled: 'bg-maroon/10 text-maroon',
}

export default function Bookings() {
  const { user, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const { toast } = useToast()
  const [bookings, setBookings] = useState<Booking[]>([])
  const [choices,setChoices]=useState<{id:string;slots:{start:string}[]}>()
  const [resuming, setResuming] = useState(false)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'upcoming' | 'completed' | 'pending' | 'cancelled' | 'refunds'>('upcoming')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [prepOpenId, setPrepOpenId] = useState<string | null>(null)
  const [prepDrafts, setPrepDrafts] = useState<Record<string, { q1: string; q2: string; q3: string; privateNote: string }>>({})

  function loadPrep(id: string) {
    try {
      const raw = localStorage.getItem(`hm_private_prep_${user?.id || 'anon'}_${id}`)
      if (raw) return JSON.parse(raw) as { q1: string; q2: string; q3: string; privateNote: string }
    } catch {
      // ignore
    }
    return { q1: '', q2: '', q3: '', privateNote: '' }
  }

  function savePrep(id: string) {
    const draft = prepDrafts[id] || { q1: '', q2: '', q3: '', privateNote: '' }
    try {
      localStorage.setItem(`hm_private_prep_${user?.id || 'anon'}_${id}`, JSON.stringify(draft))
      toast('Private preparation notes saved on this device.', 'success')
    } catch {
      toast('Could not save notes on this device.', 'error')
    }
  }

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      navigate('/login?next=/dashboard/bookings')
      return
    }
    let active = true
    const studentId = user.id
    async function fetchBookings() {
      try {
        const { data, error } = await supabase
          .from('hm_bookings')
          .select('id,mentor_id,mentee_id,service_id,service_title,start_at,end_at,status,timezone,payment_status,price_cents,currency,meet_link,calendar_event_id,calendar_status,session_language,notes,mentors:hm_mentors(name, slug, photo_url)')
          .eq('mentee_id', studentId)
          .order('start_at', { ascending: false })

        if (!active) return
        if (error) {
          console.error('[Bookings] fetch error:', error)
          return
        }
        const mapped: Booking[] = (data || []).map((row: any) => ({
          id: row.id,
          mentorId: row.mentor_id,
          menteeId: row.mentee_id,
          serviceId: row.service_id,
          startAt: row.start_at,
          endAt: row.end_at,
          timezone: row.timezone || 'UTC',
          status: row.status || 'confirmed',
          cashfreeOrderId: row.price_cents > 0 ? 'BOOK-' + row.id : undefined,
          sessionLanguage: row.session_language,
          paymentStatus: row.payment_status || 'not_required',
          priceCents: row.price_cents ?? 0,
          currency: row.currency || 'INR',
          meetLink: row.meet_link || null,
          calendarEventId: row.calendar_event_id || null,
          calendarStatus: row.calendar_status || null,
          mentorName: row.mentors?.name || row.mentor_name || null,
          mentorSlug: row.mentors?.slug || row.mentor_slug || null,
          mentorPhoto: row.mentors?.photo_url || null,
          serviceTitle: row.service_title || null,
          notes: row.notes || null,
        }))
        setBookings(mapped)
      } catch (e) {
        console.error('[Bookings] unexpected error:', e)
      } finally {
        if (active) setLoading(false)
      }
    }
    void fetchBookings()

    // Real-time student dashboard sync + safe 15s fallback poll
    const interval = window.setInterval(() => {
      if (active) void fetchBookings()
    }, 15000)
    const channel = supabase
      .channel(`bookings:mentee_id=eq.${studentId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'hm_bookings', filter: `mentee_id=eq.${studentId}` },
        () => { void fetchBookings() },
      )
      .subscribe()

    return () => {
      active = false
      window.clearInterval(interval)
      void supabase.removeChannel(channel)
    }
  }, [user, authLoading, navigate])

  if (authLoading) {
    return (
      <div className="min-h-screen bg-ivory flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-gold border-t-transparent animate-spin" />
      </div>
    )
  }

  if (!user) return null

  async function resumeFree(id: string) {
    if (resuming) return
    setResuming(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) throw Error()
      const result = await fetch('/api/book-finalize', {
        method:'POST', headers:{ 'Content-Type':'application/json', Authorization:'Bearer '+session.access_token },
        body: JSON.stringify({bookingId:id}),
      })
      if (!result.ok) throw Error()
      window.location.reload()
    } catch {
      toast('Could not finish. Reload your bookings and contact support if still pending.', 'error')
    } finally { setResuming(false) }
  }

  async function move(id:string,startAt?:string) {
    setResuming(true)
    try {
      const {data:{session}}=await supabase.auth.getSession()
      if(!session) throw Error()
      const result=await fetch('/api/book',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},
        body:JSON.stringify({action:'reschedule',bookingId:id,startAt})})
      if(!result.ok) throw Error()
      const data=await result.json()
      if(!startAt) {
        setChoices({id,slots:data.slots})
        if(!data.slots.length) toast('No alternative times available.','error')
        return
      }
      setBookings(old=>old.map(b=>b.id===id?{...b,startAt:data.start,endAt:data.end}:b))
      setChoices(undefined)
      toast('Your session has been rescheduled.','success')
    } catch {toast('Could not reschedule. Refresh availability and try again.','error')}
    finally {setResuming(false)}
  }

  async function cancel(booking: Booking) {
    if (booking.priceCents > 0 && booking.paymentStatus === 'completed') {
      toast('Paid session cancellations require support refund review. Email hello@helpamart.com with ref HM-' + booking.id.slice(0, 8).toUpperCase() + '.', 'info')
      return
    }
    if (!window.confirm('Cancel this session?')) return
    try {
      const { data: sess } = await supabase.auth.getSession()
      if (sess.session?.access_token && booking.priceCents === 0) {
        const res = await fetch('/api/book', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sess.session.access_token}`,
          },
          body: JSON.stringify({ action: 'cancel', bookingId: booking.id }),
        })
        if (res.ok) {
          setBookings(prev => prev.map(b => b.id === booking.id ? { ...b, status: 'cancelled' } : b))
          toast('Booking cancelled and calendar updated.', 'success')
          return
        }
      }
      const { error } = await supabase
        .from('hm_bookings')
        .update({ status: 'cancelled', updated_at: new Date().toISOString() })
        .eq('id', booking.id)
        .eq('mentee_id', user!.id).select('id').single()
      if (error) throw new Error(error.message)
      setBookings(prev => prev.map(b => b.id === booking.id ? { ...b, status: 'cancelled' } : b))
      toast('Booking cancelled.', 'success')
    } catch {
      toast('Could not cancel. Reload to check the current status.', 'error')
    }
  }

  const now = new Date()
  const upcoming = bookings.filter(b => new Date(b.startAt) >= now && b.status === 'confirmed')
  const pending = bookings.filter(b => ['reserved', 'pending', 'payment_pending', 'paid_pending_meeting'].includes(b.status))
  const completed = bookings.filter(b => b.status === 'completed' || (b.status === 'confirmed' && new Date(b.startAt) < now))
  const cancelled = bookings.filter(b => b.status === 'cancelled' || b.status === 'expired')
  const refunds = bookings.filter(b => ['refund_pending', 'refunded'].includes(b.paymentStatus || '') || b.status === 'refund_pending')
  const tabMap = { upcoming, completed, pending, cancelled, refunds }
  const shown = tabMap[activeTab]
  const tabDefs: Array<{ id: typeof activeTab; label: string; count: number }> = [
    { id: 'upcoming', label: 'Upcoming', count: upcoming.length },
    { id: 'completed', label: 'Completed', count: completed.length },
    { id: 'pending', label: 'Pending', count: pending.length },
    { id: 'cancelled', label: 'Cancelled', count: cancelled.length },
    { id: 'refunds', label: 'Refunded', count: refunds.length },
  ]

  function copyLink(id: string, url: string) {
    navigator.clipboard?.writeText(url).then(() => {
      setCopiedId(id)
      window.setTimeout(() => setCopiedId(prev => (prev === id ? null : prev)), 2000)
    }).catch(() => undefined)
  }

  function downloadBookingReceipt(b: Booking) {
    const shortRef = `HM-${b.id.slice(0, 8).toUpperCase()}`
    const safe = (v: string) => v.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    const amt = b.priceCents > 0 ? `₹${(b.priceCents / 100).toFixed(b.priceCents % 100 ? 2 : 0)}` : 'Complimentary'
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Receipt ${safe(shortRef)}</title></head><body style="font-family:Inter,sans-serif;background:#FAF7F0;padding:32px"><div style="max-width:480px;margin:auto;background:#fff;border:1px solid #E5E2D9;border-radius:16px;padding:28px"><h1 style="margin:0 0 8px;font-size:20px">Helpamart Receipt</h1><p style="font-size:12px;color:#666">Ref: ${safe(shortRef)}</p><p><strong>Mentor:</strong> ${safe(b.mentorName || 'Mentor')}</p><p><strong>Session:</strong> ${safe(b.serviceTitle || '1:1 Mentorship')}</p><p><strong>When:</strong> ${safe(new Date(b.startAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }))} IST</p><p><strong>Status:</strong> ${safe(b.paymentStatus || b.status)}</p><p style="font-size:16px"><strong>Amount:</strong> ${safe(amt)}</p></div></body></html>`
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `helpamart-receipt-${shortRef}.html`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="min-h-screen bg-ivory">
      <div className="max-w-3xl mx-auto px-6 py-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <h1 className="text-display-md font-display text-navy mb-6">My Upcoming Sessions</h1>

          <div className="flex flex-wrap gap-1.5 p-1.5 bg-ivory-dark rounded-2xl mb-8" role="tablist" aria-label="Booking status filter">
            {tabDefs.map(tab => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === tab.id ? 'bg-white text-navy shadow-soft' : 'text-grey hover:text-navy'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>

          {loading ? (
            <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-24 rounded-2xl" />)}</div>
          ) : shown.length === 0 ? (
            <div className="text-center py-20">
              <Calendar className="h-10 w-10 text-grey-mid mx-auto mb-4" />
              <p className="text-display-md font-display text-navy mb-2">
                {activeTab === 'upcoming' ? 'No upcoming sessions.' : 'No sessions in this view.'}
              </p>
              {activeTab === 'upcoming' && (
                <a href="/find-mentor" className="mt-4 inline-flex items-center gap-2 bg-navy text-white px-6 py-3 rounded-xl font-semibold hover:bg-navy-mid transition-all">
                  Find a Mentor
                </a>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {shown.map(b => {
                const start = new Date(b.startAt)
                const end = b.endAt ? new Date(b.endAt) : null
                const countdown = b.status === 'confirmed' ? formatSessionCountdown(b.startAt) : null
                const hasRealMeet = isRealMeetUrl(b.meetLink)
                const calendarEvent = {
                  id: b.id,
                  title: `${b.serviceTitle || 'Mentorship Session'} with ${b.mentorName || 'Mentor'}`,
                  description: b.notes ? `Your conversation goal:\n${b.notes}` : undefined,
                  startAt: b.startAt,
                  endAt: b.endAt || new Date(start.getTime() + 45 * 60_000).toISOString(),
                  meetUrl: hasRealMeet ? b.meetLink : null,
                  timezone: b.timezone || 'Asia/Kolkata',
                }
                return (
                  <div key={b.id} className="bg-white rounded-2xl border border-grey-soft p-5">
                    <div className="flex items-start gap-4">
                      {b.mentorPhoto ? (
                        <img
                          src={b.mentorPhoto}
                          alt={b.mentorName || 'Mentor'}
                          className="w-14 h-14 rounded-2xl object-cover object-top border border-warm-grey shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-2xl bg-gold/8 flex flex-col items-center justify-center shrink-0">
                          <span className="text-[0.625rem] font-bold text-gold uppercase">{start.toLocaleString('en', { month: 'short' })}</span>
                          <span className="text-xl font-bold text-navy">{start.getDate()}</span>
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                          <div>
                            <p className="font-semibold text-navy">{b.serviceTitle || 'Session'}</p>
                            <p className="text-sm text-grey mt-0.5">
                              with {b.mentorName}{b.sessionLanguage && ' · ' + (LANGUAGE_BY_CODE[b.sessionLanguage]?.english || b.sessionLanguage)}
                              {' · '}<span className="font-mono text-[11px]">HM-{b.id.slice(0, 8).toUpperCase()}</span>
                            </p>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            {countdown && (
                              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-lavender/65 text-ink">
                                {countdown}
                              </span>
                            )}
                            {b.paymentStatus === 'completed' && (
                              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-lime/55 text-ink">
                                Paid
                              </span>
                            )}
                            <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${STATUS_STYLES[b.status] || 'bg-grey-soft text-grey'}`}>
                              {b.status.replaceAll('_', ' ')}
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-xs text-grey">
                          <span className="flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5 text-gold" />
                            {start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            {end ? ` – ${end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
                            {' · '}
                            {formatTimezoneLabel(b.timezone)}
                          </span>
                        </div>
                        {b.notes && (
                          <div className="mt-3 rounded-xl bg-ivory border border-warm-grey px-3.5 py-2.5">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary flex items-center gap-1 mb-1">
                              <MessageSquareHeart className="h-3.5 w-3.5" aria-hidden="true" />
                              Prepare for your conversation.
                            </p>
                            <p className="text-xs text-ink/85 leading-relaxed whitespace-pre-line">{b.notes}</p>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-grey-soft">
                      {b.status==='confirmed' && start>now && <button className="btn-outline" disabled={resuming} onClick={()=>move(b.id)}>Reschedule</button>}
                      {b.status==='confirmed' && choices?.id===b.id && choices.slots.length>0 &&
                        <form className="flex flex-wrap gap-2 max-w-full" onSubmit={e=>{e.preventDefault();void move(b.id,String(new FormData(e.currentTarget).get('slot')))}} >
                          <select className="max-w-full" required name="slot" aria-label="New time in your timezone">
                            <option value="">Choose a local time</option>
                            {choices.slots.map(s=><option key={s.start} value={s.start}>{new Date(s.start).toLocaleString()}</option>)}
                          </select><button className="btn-ink" disabled={resuming}>Confirm new time</button>
                        </form>}
                      {b.status === 'pending' && b.priceCents === 0 && new Date(b.startAt) > now && (
                        <button className="btn-outline" disabled={resuming} onClick={() => resumeFree(b.id)}>Finish booking</button>
                      )}
                      {b.cashfreeOrderId && !hasRealMeet && ['pending','confirmed'].includes(b.status) && (
                        <button className="btn-outline" onClick={() => navigate('/booking-payment-result?order_id=' + encodeURIComponent(b.cashfreeOrderId!))}>
                          {b.paymentStatus === 'completed' ? 'Finish booking' : 'Check payment'}
                        </button>
                      )}
                      {b.status === 'confirmed' && hasRealMeet && (
                        <>
                          <a
                            href={b.meetLink!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1.5 px-4 py-2 bg-navy text-white rounded-xl text-xs font-semibold hover:bg-navy-mid transition-colors"
                          >
                            <Video className="h-3.5 w-3.5" /> Join Google Meet
                          </a>
                          <button
                            type="button"
                            onClick={() => copyLink(b.id, b.meetLink!)}
                            className="flex items-center gap-1.5 px-3.5 py-2 border border-grey-soft rounded-xl text-xs font-medium text-ink hover:border-ink transition-colors cursor-pointer"
                          >
                            {copiedId === b.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                            {copiedId === b.id ? 'Copied' : 'Copy Link'}
                          </button>
                        </>
                      )}
                      {b.paymentStatus === 'completed' && (
                        <button
                          type="button"
                          onClick={() => downloadBookingReceipt(b)}
                          className="flex items-center gap-1.5 px-3.5 py-2 border border-grey-soft rounded-xl text-xs font-medium text-ink hover:border-ink transition-colors cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" /> Receipt
                        </button>
                      )}
                      <FileText className="hidden" aria-hidden="true" />
                      {b.status === 'confirmed' && start > now && (
                        <>
                          <a
                            href={buildGoogleCalendarUrl(calendarEvent)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1.5 px-3.5 py-2 border border-grey-soft rounded-xl text-xs font-medium text-ink hover:border-ink transition-colors"
                          >
                            <CalendarPlus className="h-3.5 w-3.5" /> Add to Calendar
                          </a>
                          <button
                            type="button"
                            onClick={() => downloadIcsFile(calendarEvent, `helpamart-${b.id}.ics`)}
                            className="flex items-center gap-1.5 px-3.5 py-2 border border-grey-soft rounded-xl text-xs font-medium text-ink hover:border-ink transition-colors cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" /> .ics
                          </button>
                        </>
                      )}
                      {b.status === 'confirmed' && new Date(b.startAt) > now && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              if (prepOpenId === b.id) {
                                setPrepOpenId(null)
                              } else {
                                setPrepDrafts(prev => ({ ...prev, [b.id]: prev[b.id] || loadPrep(b.id) }))
                                setPrepOpenId(b.id)
                              }
                            }}
                            className="flex items-center gap-1.5 px-3.5 py-2 border border-grey-soft rounded-xl text-xs font-medium text-ink hover:border-ink transition-colors cursor-pointer"
                          >
                            <MessageSquareHeart className="h-3.5 w-3.5" /> Prepare
                          </button>
                          <button
                            onClick={() => cancel(b)}
                            className="flex items-center gap-1.5 px-4 py-2 border border-grey-soft rounded-xl text-xs font-medium text-grey hover:text-maroon hover:border-maroon/30 transition-colors cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" /> Cancel
                          </button>
                        </>
                      )}
                    </div>
                    {prepOpenId === b.id && (() => {
                      const draft = prepDrafts[b.id] || { q1: '', q2: '', q3: '', privateNote: '' }
                      const update = (patch: Partial<typeof draft>) =>
                        setPrepDrafts(prev => ({ ...prev, [b.id]: { ...draft, ...patch } }))
                      return (
                        <div className="mt-4 pt-4 border-t border-warm-grey space-y-3 bg-ivory rounded-2xl p-4">
                          <div>
                            <p className="text-xs font-bold text-ink">Prepare for your conversation.</p>
                            <p className="text-[11px] text-secondary mt-0.5">
                              Great conversations begin with thoughtful questions. Private notes below stay only on this device and are never shared with your mentor automatically.
                            </p>
                          </div>
                          <div className="grid grid-cols-1 gap-2">
                            {(['q1', 'q2', 'q3'] as const).map((k, idx) => (
                              <input
                                key={k}
                                type="text"
                                maxLength={240}
                                value={draft[k]}
                                onChange={e => update({ [k]: e.target.value })}
                                placeholder={`Question ${idx + 1} for your mentor (private)`}
                                className="field-input py-2 text-xs bg-white"
                              />
                            ))}
                            <textarea
                              rows={3}
                              maxLength={1000}
                              value={draft.privateNote}
                              onChange={e => update({ privateNote: e.target.value })}
                              placeholder="Private notes or checklist items…"
                              className="field-input py-2 text-xs bg-white resize-y"
                            />
                          </div>
                          <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setPrepOpenId(null)} className="btn-outline !min-h-[34px] !py-1 !px-3 text-xs">
                              Close
                            </button>
                            <button type="button" onClick={() => savePrep(b.id)} className="btn-ink !min-h-[34px] !py-1 !px-3 text-xs">
                              Save private notes
                            </button>
                          </div>
                        </div>
                      )
                    })()}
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
