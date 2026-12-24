import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Calendar, Compass, Layers } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'

type BookingSummary = {
  id: string
  service_title: string | null
  status: string
  start_at: string
  payment_status: string
}

type UdaanSummary = {
  id: string
  journey: string
  enrollment_status: string
  payment_status: string
  created_at: string
}

export default function MyGrowthSpace() {
  const { user, loading } = useAuth()
  const [bookings, setBookings] = useState<BookingSummary[]>([])
  const [udaan, setUdaan] = useState<UdaanSummary[]>([])
  const [fetching, setFetching] = useState(true)

  useEffect(() => {
    if (loading || !user) return
    let active = true
    Promise.all([
      supabase
        .from('hm_bookings')
        .select('id, service_title, status, start_at, payment_status')
        .eq('mentee_id', user.id)
        .order('start_at', { ascending: false })
        .limit(10),
      supabase
        .from('hm_udaan_enrollments')
        .select('id, journey, enrollment_status, payment_status, created_at')
        .eq('email', user.email)
        .order('created_at', { ascending: false })
        .limit(5),
    ]).then(([bRes, uRes]) => {
      if (!active) return
      setBookings((bRes.data as BookingSummary[]) || [])
      setUdaan((uRes.data as UdaanSummary[]) || [])
      setFetching(false)
    })
    return () => {
      active = false
    }
  }, [loading, user])

  const upcoming = bookings.filter(b => b.status === 'confirmed' && Date.parse(b.start_at) > Date.now())
  const previous = bookings.filter(b => b.status === 'completed' || Date.parse(b.start_at) <= Date.now())

  return (
    <main id="main-content" className="min-h-screen bg-[#F7F5EF] text-[#171715] pt-16 sm:pt-24 pb-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8 space-y-10">
        <header className="space-y-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#65538D]">
            My Growth Space
          </p>
          <h1 className="font-display text-[clamp(2.2rem,1.4rem+2.5vw,3.5rem)] font-semibold leading-[1.05] tracking-[-0.03em] text-[#171715]">
            Your progress has a place.
          </h1>
          <p className="text-sm sm:text-base text-[#171715]/70 max-w-2xl">
            One calm workspace uniting your mentorship sessions, Udaan 30 enrollment, and next steps — strictly backed by your real activity.
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Mentorship Sessions */}
          <section className="rounded-3xl bg-white border border-[#E8DFD0] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#65538D]" aria-hidden="true" />
                1:1 Sessions
              </h2>
              <span className="text-xs font-mono text-[#171715]/60">{upcoming.length} upcoming</span>
            </div>
            {fetching ? (
              <p className="text-xs text-[#171715]/55">Loading sessions…</p>
            ) : upcoming.length === 0 && previous.length === 0 ? (
              <div className="space-y-3">
                <p className="text-sm text-[#171715]/65">No sessions booked yet.</p>
                <Link to="/find-mentor" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#171715] underline underline-offset-4">
                  Find a mentor <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <ul className="space-y-2.5 text-xs">
                {[...upcoming, ...previous].slice(0, 4).map(b => (
                  <li key={b.id} className="rounded-xl bg-[#F7F5EF] p-3">
                    <p className="font-semibold text-[#171715]">{b.service_title || 'Mentorship session'}</p>
                    <p className="text-[#171715]/60 mt-0.5">
                      {new Date(b.start_at).toLocaleDateString('en-IN')} · {b.status}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Udaan 30 */}
          <section className="rounded-3xl bg-white border border-[#E8DFD0] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#4D7C0F]" aria-hidden="true" />
                Udaan 30
              </h2>
              <span className="text-xs font-mono text-[#171715]/60">{udaan.length} records</span>
            </div>
            {fetching ? (
              <p className="text-xs text-[#171715]/55">Loading enrollments…</p>
            ) : udaan.length === 0 ? (
              <div className="space-y-3">
                <p className="text-sm text-[#171715]/65">No Udaan 30 enrollment yet.</p>
                <Link to="/udaan-30" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#171715] underline underline-offset-4">
                  Explore Udaan 30 <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <ul className="space-y-2.5 text-xs">
                {udaan.map(u => (
                  <li key={u.id} className="rounded-xl bg-[#F7F5EF] p-3">
                    <p className="font-semibold text-[#171715]">{u.journey}</p>
                    <p className="text-[#171715]/60 mt-0.5 capitalize">
                      {u.enrollment_status} · {u.payment_status}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Learning Studio */}
          <section className="rounded-3xl bg-white border border-[#E8DFD0] p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#2F5D50]" aria-hidden="true" />
              Learning Studio
            </h2>
            <p className="text-sm text-[#171715]/65 leading-relaxed">
              Explore our inaugural ₹9 AI Development course scheduled for 25 January 2027.
            </p>
            <Link to="/courses/ai-development" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#171715] underline underline-offset-4">
              View ₹9 AI course <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </section>
        </div>

        <p className="text-xs text-[#171715]/55">
          Only verified backend activity is shown here. No fabricated progress percentages or milestones are displayed.
        </p>
      </div>
    </main>
  )
}
