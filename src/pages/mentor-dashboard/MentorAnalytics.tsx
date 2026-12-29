import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BarChart3, Eye, Share2 } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/components/ui/Toast'
import { MentorStudioShell } from '@/components/mentor-redesign/MentorStudioShell'
import { fetchMentorStudioSnapshot, type MentorStudioSnapshot } from '@/lib/mentorStudioData'
import { formatInr } from '@/lib/revenue'

type Range = 7 | 30 | 90

export default function MentorAnalytics() {
  const { user, mentor, loading } = useAuth()
  const navigate = useNavigate()
  const { toast } = useToast()

  const [snapshot, setSnapshot] = useState<MentorStudioSnapshot | null>(null)
  const [fetching, setFetching] = useState(true)
  const [days, setDays] = useState<Range>(30)
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)

  useEffect(() => {
    if (loading) return
    if (!user) {
      navigate('/login?next=/mentor-dashboard/analytics')
      return
    }
    if (!mentor) {
      navigate('/become-a-mentor')
      return
    }
    setFetching(true)
    fetchMentorStudioSnapshot(mentor.id)
      .then(setSnapshot)
      .finally(() => setFetching(false))
  }, [user, mentor, loading, navigate])

  const series = useMemo(() => {
    const out: Array<{ label: string; key: string; views: number; bookings: number }> = []
    const now = new Date()
    for (let i = days - 1; i >= 0; i -= 1) {
      const d = new Date(now.getTime() - i * 86400_000)
      const key = d.toISOString().slice(0, 10)
      out.push({
        label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        key,
        views: 0,
        bookings: 0,
      })
    }
    const map = new Map(out.map((item, idx) => [item.key, idx]))
    for (const v of snapshot?.visitors || []) {
      const k = new Date(v.viewedAt).toISOString().slice(0, 10)
      const idx = map.get(k)
      if (idx !== undefined) out[idx].views += 1
    }
    for (const b of snapshot?.bookings || []) {
      const k = new Date(b.startAt).toISOString().slice(0, 10)
      const idx = map.get(k)
      if (idx !== undefined) out[idx].bookings += 1
    }
    return out
  }, [snapshot, days])

  const popularServices = useMemo(() => {
    if (!snapshot) return []
    const cutoff = Date.now() - days * 86400_000
    const counts = new Map<string, { title: string; count: number; revenueCents: number }>()
    for (const b of snapshot.bookings) {
      if (new Date(b.startAt).getTime() < cutoff) continue
      const title = b.serviceTitle || 'Session'
      const cur = counts.get(title) || { title, count: 0, revenueCents: 0 }
      cur.count += 1
      if (b.paymentStatus === 'completed') cur.revenueCents += b.priceCents || 0
      counts.set(title, cur)
    }
    return Array.from(counts.values()).sort((a, b) => b.count - a.count)
  }, [snapshot, days])

  if (loading || !user || !mentor) return null

  const totalViews = snapshot?.stats.views ?? 0
  const totalBookings = snapshot?.bookings.filter(b => b.status !== 'cancelled').length ?? 0
  const completedCount = snapshot?.stats.completed ?? 0
  const conversionStr =
    totalViews > 0 ? `${Math.min(100, Math.round((totalBookings / totalViews) * 1000) / 10)}%` : '—'

  const maxView = Math.max(1, ...series.map(s => Math.max(s.views, s.bookings)))
  const chartW = 680
  const chartH = 190
  const padX = 24
  const padY = 20
  const points = series.map((pt, idx) => {
    const x =
      series.length === 1
        ? chartW / 2
        : padX + (idx / (series.length - 1)) * (chartW - padX * 2)
    const y = chartH - padY - (pt.views / maxView) * (chartH - padY * 2)
    return { ...pt, x, y }
  })
  const polylinePoints = points.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const areaPoints =
    points.length > 0
      ? `${points[0].x.toFixed(1)},${chartH - padY} ${polylinePoints} ${points[points.length - 1].x.toFixed(1)},${chartH - padY}`
      : ''

  return (
    <MentorStudioShell
      mentor={mentor}
      title="Analytics"
      summaryLine="Verified views, bookings, and popular sessions computed strictly from live records."
    >
      <div className="space-y-6">
        {/* Range Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-[#E6DFDA] bg-[#FFFFFF] p-1">
            {([7, 30, 90] as const).map(r => (
              <button
                key={r}
                type="button"
                onClick={() => setDays(r)}
                aria-pressed={days === r}
                className={`rounded-lg px-3.5 min-h-[36px] text-[13px] font-semibold transition-colors cursor-pointer ${
                  days === r ? 'bg-[#501C2B] text-[#FAF7F2]' : 'text-[#615D60] hover:text-[#201E20]'
                }`}
              >
                {r} days
              </button>
            ))}
          </div>

          <p className="text-[12.5px] text-[#615D60]">
            Note: Per-service click views are not logged separately by the current backend.
          </p>
        </div>

        {/* Genuine Metric Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Profile views', val: String(totalViews) },
            { label: 'Total bookings', val: String(totalBookings) },
            { label: 'Completed sessions', val: String(completedCount) },
            { label: 'Booking conversion', val: conversionStr },
          ].map(card => (
            <div key={card.label} className="rounded-[20px] border border-[#E6DFDA] bg-[#FFFFFF] p-5 sm:p-6">
              <p className="text-[13px] font-medium text-[#615D60]">{card.label}</p>
              <p className="font-display text-[28px] sm:text-[32px] font-bold text-[#201E20] mt-2 tabular-nums">
                {fetching ? '…' : card.val}
              </p>
            </div>
          ))}
        </div>

        {/* Views & Booking Activity Chart + Accessible Table */}
        <section className="rounded-[22px] border border-[#E6DFDA] bg-[#FFFFFF] p-6 sm:p-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-[19px] font-bold text-[#201E20]">
                Profile views trend ({days} days)
              </h2>
              <p className="text-[13px] text-[#615D60]">
                Hover points to inspect daily counts from logged member profile views.
              </p>
            </div>

            {hoverIdx !== null && points[hoverIdx] && (
              <div className="rounded-xl bg-[#F3EDE6] border border-[#E6DFDA] px-3.5 py-1.5 text-[13px] font-semibold text-[#501C2B] tabular-nums">
                {points[hoverIdx].label}: {points[hoverIdx].views} views · {points[hoverIdx].bookings} bookings
              </div>
            )}
          </div>

          {totalViews === 0 && totalBookings === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D9D5D1] bg-[#FAF7F2] p-8 text-center">
              <Eye className="h-8 w-8 text-[#722F42] mx-auto mb-2.5" aria-hidden="true" />
              <p className="font-display text-[17px] font-bold text-[#201E20]">
                Share your profile to start seeing visitor trends.
              </p>
              <p className="mt-1 text-[14px] text-[#615D60] max-w-md mx-auto">
                Real profile views and bookings will populate this chart automatically with zero sample traffic.
              </p>
              {mentor.slug && mentor.status === 'published' && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(`${window.location.origin}/mentor/${mentor.slug}`)
                    toast('Profile link copied.', 'success')
                  }}
                  className="hm-ed-btn-primary mt-4 !min-h-[42px] !text-[13.5px]"
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                  <span>Copy public profile link</span>
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="w-full overflow-x-auto">
                <svg
                  viewBox={`0 0 ${chartW} ${chartH}`}
                  role="img"
                  aria-label={`Profile views trend over ${days} days`}
                  className="w-full h-auto min-w-[460px]"
                >
                  <defs>
                    <linearGradient id="hmAnalyticsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#501C2B" stopOpacity="0.18" />
                      <stop offset="100%" stopColor="#501C2B" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>
                  <line x1={padX} y1={chartH - padY} x2={chartW - padX} y2={chartH - padY} stroke="#E6DFDA" strokeWidth="1" />
                  {areaPoints && <polygon points={areaPoints} fill="url(#hmAnalyticsFill)" />}
                  {polylinePoints && (
                    <polyline
                      fill="none"
                      stroke="#501C2B"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={polylinePoints}
                    />
                  )}
                  {points.map((p, idx) => (
                    <circle
                      key={p.key}
                      cx={p.x}
                      cy={p.y}
                      r={hoverIdx === idx ? 5 : 2.5}
                      fill="#501C2B"
                      onMouseEnter={() => setHoverIdx(idx)}
                      onMouseLeave={() => setHoverIdx(null)}
                      className="cursor-pointer"
                    />
                  ))}
                </svg>
              </div>

              <details className="rounded-xl border border-[#E6DFDA] bg-[#FAF7F2] px-4 py-2.5 text-[13px]">
                <summary className="font-semibold text-[#501C2B] cursor-pointer">
                  View accessible daily data table
                </summary>
                <div className="mt-3 max-h-56 overflow-y-auto">
                  <table className="w-full text-left text-[12.5px]">
                    <thead>
                      <tr className="border-b border-[#E6DFDA] text-[#615D60]">
                        <th className="py-1.5">Date</th>
                        <th className="py-1.5 text-right">Profile views</th>
                        <th className="py-1.5 text-right">Bookings</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6DFDA]/60">
                      {series.filter(r => r.views > 0 || r.bookings > 0).map(row => (
                        <tr key={row.key}>
                          <td className="py-1.5">{row.label}</td>
                          <td className="py-1.5 text-right tabular-nums">{row.views}</td>
                          <td className="py-1.5 text-right tabular-nums">{row.bookings}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </>
          )}
        </section>

        {/* Popular Services */}
        <section className="rounded-[22px] border border-[#E6DFDA] bg-[#FFFFFF] p-6 sm:p-7 space-y-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-[#501C2B]" aria-hidden="true" />
            <h2 className="font-display text-[19px] font-bold text-[#201E20]">
              Sessions by Service Type ({days} days)
            </h2>
          </div>

          {popularServices.length === 0 ? (
            <p className="text-[14px] text-[#615D60]">
              No booked sessions in this window yet.
            </p>
          ) : (
            <div className="space-y-3">
              {popularServices.map(srv => (
                <div
                  key={srv.title}
                  className="flex items-center justify-between gap-4 rounded-xl border border-[#E6DFDA] bg-[#FAF7F2] px-4 py-3"
                >
                  <div>
                    <p className="font-semibold text-[15px] text-[#201E20]">{srv.title}</p>
                    <p className="text-[12.5px] text-[#615D60]">
                      {srv.count} {srv.count === 1 ? 'booking' : 'bookings'}
                    </p>
                  </div>
                  <p className="font-display font-bold text-[15px] text-[#501C2B] tabular-nums">
                    {formatInr(srv.revenueCents)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </MentorStudioShell>
  )
}
