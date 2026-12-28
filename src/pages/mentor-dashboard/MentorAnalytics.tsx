import { useEffect, useState } from 'react'
import { BarChart3, Eye, Repeat, Users } from 'lucide-react'
import { MentorStudioLayout } from '@/components/studio/MentorStudioLayout'
import { fetchMentorStudioSummary, type StudioSummaryResponse } from '@/lib/studioApi'

export default function MentorAnalytics() {
  const [data, setData] = useState<StudioSummaryResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    void fetchMentorStudioSummary()
      .then(setData)
      .catch(() => null)
      .finally(() => setLoading(false))
  }, [])

  const a = data?.analytics
  const maxDaily = Math.max(1, ...(a?.dailyViews.map(d => d.count) || [1]))
  const conversionPct =
    a && a.viewsTotal > 0 ? `${Math.round((a.confirmedBookings / a.viewsTotal) * 100)}%` : 'No data yet'

  return (
    <MentorStudioLayout
      title="Analytics & Funnel"
      subtitle="Privacy-first metrics derived strictly from verified profile visits and completed bookings."
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Total profile views', val: a ? String(a.viewsTotal) : '0', icon: Eye, bg: '#E7EFFC', ink: '#172B4D' },
            { label: 'Confirmed bookings', val: a ? String(a.confirmedBookings) : '0', icon: Users, bg: '#E0F4EC', ink: '#126B65' },
            { label: 'Visit-to-booking rate', val: conversionPct, icon: BarChart3, bg: '#F0ECFC', ink: '#54429E' },
            { label: 'Repeat learners (2+ calls)', val: a ? String(a.repeatLearners) : '0', icon: Repeat, bg: '#FCE9DC', ink: '#B04A2A' },
          ].map(item => {
            const Icon = item.icon
            return (
              <div key={item.label} className="rounded-2xl border border-[#E2E6EF] bg-white p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#5C6678]">{item.label}</span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl" style={{ backgroundColor: item.bg, color: item.ink }}>
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-3 font-display text-2xl font-semibold text-[#151A24]">{loading ? '…' : item.val}</p>
              </div>
            )
          })}
        </div>

        {/* 14-Day SVG Bar Chart + Accessible Fallback Table */}
        <section className="rounded-2xl border border-[#E2E6EF] bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#151A24]">14-Day Profile Views</h2>
              <p className="text-xs text-[#5C6678]">Anonymous aggregate visits recorded on your Helpamart mentor page.</p>
            </div>
            <span className="rounded-full bg-[#FAF8F5] px-3 py-1 text-xs font-semibold text-[#151A24] border border-[#E5E8EF]">
              {a?.views30d || 0} views in last 30 days
            </span>
          </div>

          {!a || a.views30d === 0 ? (
            <div className="rounded-xl border border-dashed border-[#CBD3E1] bg-[#FAFBFD] p-8 text-center text-xs text-[#5C6678]">
              No profile views recorded in the last 30 days yet. Share your link once approved to track engagement cleanly.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-end gap-2 h-44 pt-4">
                {a.dailyViews.map(day => {
                  const pct = Math.max(6, Math.round((day.count / maxDaily) * 100))
                  return (
                    <div key={day.date} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                      <span className="text-[10px] font-semibold text-[#5C6678]">{day.count || ''}</span>
                      <div
                        className="w-full max-w-[32px] rounded-t-lg bg-[#172B4D]/85 transition-all"
                        style={{ height: `${day.count === 0 ? 4 : pct}%`, opacity: day.count === 0 ? 0.2 : 1 }}
                        title={`${day.date}: ${day.count} views`}
                      />
                      <span className="text-[10px] text-[#7A8496]">{day.date.slice(5)}</span>
                    </div>
                  )
                })}
              </div>

              <details className="text-xs text-[#5C6678]">
                <summary className="cursor-pointer font-semibold text-[#172B4D]">View accessible daily breakdown table</summary>
                <table className="mt-2 w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E8EF]">
                      <th className="py-1.5">Date</th>
                      <th className="py-1.5">Profile views</th>
                    </tr>
                  </thead>
                  <tbody>
                    {a.dailyViews.map(d => (
                      <tr key={d.date} className="border-b border-[#F2F4F8]">
                        <td className="py-1">{d.date}</td>
                        <td className="py-1 font-semibold">{d.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </div>
          )}
        </section>

        {/* Top booked services */}
        <section className="rounded-2xl border border-[#E2E6EF] bg-white p-6">
          <h2 className="font-display text-lg font-semibold text-[#151A24]">Booked Services Breakdown</h2>
          {!a || a.topServices.length === 0 ? (
            <p className="mt-2 text-xs text-[#5C6678]">No completed or confirmed service bookings yet.</p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {a.topServices.map(s => (
                <div key={s.title} className="flex items-center justify-between rounded-xl bg-[#FAF8F5] px-4 py-3 text-xs">
                  <span className="font-semibold text-[#151A24]">{s.title}</span>
                  <span className="rounded-full bg-[#E0F4EC] px-3 py-1 font-bold text-[#126B65]">
                    {s.count} booking{s.count === 1 ? '' : 's'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </MentorStudioLayout>
  )
}
