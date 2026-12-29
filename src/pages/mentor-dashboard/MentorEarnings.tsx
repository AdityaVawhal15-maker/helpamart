import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, IndianRupee, Search } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { MentorStudioShell } from '@/components/mentor-redesign/MentorStudioShell'
import { fetchMentorStudioSnapshot, type MentorStudioSnapshot } from '@/lib/mentorStudioData'
import { escapeCsvCell } from '@/components/mentor-redesign/mentorPresentation'
import { formatInr } from '@/lib/revenue'

type Period = '30d' | '90d' | 'all'

export default function MentorEarnings() {
  const { user, mentor, loading } = useAuth()
  const navigate = useNavigate()

  const [snapshot, setSnapshot] = useState<MentorStudioSnapshot | null>(null)
  const [fetching, setFetching] = useState(true)
  const [period, setPeriod] = useState<Period>('all')
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (loading) return
    if (!user) {
      navigate('/login?next=/mentor-dashboard/earnings')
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

  const filteredBookings = useMemo(() => {
    if (!snapshot) return []
    const now = Date.now()
    const cutoff =
      period === '30d' ? now - 30 * 86400_000 : period === '90d' ? now - 90 * 86400_000 : 0
    return snapshot.bookings.filter(b => {
      if (b.paymentStatus !== 'completed' || (b.priceCents ?? 0) <= 0) return false
      if (cutoff && new Date(b.startAt).getTime() < cutoff) return false
      if (query.trim()) {
        const q = query.trim().toLowerCase()
        return (
          b.serviceTitle.toLowerCase().includes(q) ||
          b.menteeName.toLowerCase().includes(q) ||
          b.status.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [snapshot, period, query])

  function handleExportCsv() {
    const header = ['Date (IST)', 'Session', 'Learner', 'Status', 'Gross INR', 'Platform 30% INR', 'Mentor 70% INR']
    const rows = filteredBookings.map(b => {
      const gross = b.priceCents || 0
      const mentorShare = Math.floor((gross * 7000 + 5000) / 10000)
      const fee = gross - mentorShare
      return [
        escapeCsvCell(new Date(b.startAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })),
        escapeCsvCell(b.serviceTitle),
        escapeCsvCell(b.menteeName),
        escapeCsvCell(b.status),
        escapeCsvCell((gross / 100).toFixed(2)),
        escapeCsvCell((fee / 100).toFixed(2)),
        escapeCsvCell((mentorShare / 100).toFixed(2)),
      ].join(',')
    })
    const csv = [header.join(','), ...rows].join('\r\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `helpamart-mentor-earnings-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  if (loading || !user || !mentor) return null

  const summary = snapshot?.earningsSummary ?? {
    grossCents: 0,
    platformFeeCents: 0,
    mentorNetCents: 0,
    accruedCents: 0,
    payableCents: 0,
    paidOutCents: 0,
  }

  return (
    <MentorStudioShell
      mentor={mentor}
      title="Earnings"
      summaryLine="70% mentor allocation · 30% Helpamart commission, logged from confirmed sessions."
    >
      <div className="space-y-6">
        {/* Financial Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-[20px] bg-[#501C2B] text-[#FAF7F2] p-6">
            <p className="text-[12.5px] font-semibold uppercase tracking-[0.1em] text-[#E9D5BE]">
              Your 70% Share
            </p>
            <p className="font-display text-[30px] font-bold mt-2 tabular-nums">
              {formatInr(summary.mentorNetCents, { showZeroDecimals: true })}
            </p>
            <p className="text-[12.5px] text-[#E8CDD0] mt-1">
              Gross {formatInr(summary.grossCents, { showZeroDecimals: true })}
            </p>
          </div>

          <div className="rounded-[20px] border border-[#E6DFDA] bg-[#FFFFFF] p-6">
            <p className="text-[12.5px] font-semibold uppercase tracking-[0.1em] text-[#615D60]">
              Pending Settlement
            </p>
            <p className="font-display text-[28px] font-bold text-[#201E20] mt-2 tabular-nums">
              {formatInr(summary.accruedCents, { showZeroDecimals: true })}
            </p>
            <p className="text-[12.5px] text-[#615D60] mt-1">Awaiting settlement reconciliation</p>
          </div>

          <div className="rounded-[20px] border border-[#E6DFDA] bg-[#FFFFFF] p-6">
            <p className="text-[12.5px] font-semibold uppercase tracking-[0.1em] text-[#615D60]">
              Payable Balance
            </p>
            <p className="font-display text-[28px] font-bold text-[#201E20] mt-2 tabular-nums">
              {formatInr(summary.payableCents, { showZeroDecimals: true })}
            </p>
            <p className="text-[12.5px] text-[#615D60] mt-1">Cleared for scheduled settlement</p>
          </div>

          <div className="rounded-[20px] border border-[#E6DFDA] bg-[#FFFFFF] p-6">
            <p className="text-[12.5px] font-semibold uppercase tracking-[0.1em] text-[#615D60]">
              Paid Amount
            </p>
            <p className="font-display text-[28px] font-bold text-[#201E20] mt-2 tabular-nums">
              {formatInr(summary.paidOutCents, { showZeroDecimals: true })}
            </p>
            <p className="text-[12.5px] text-[#615D60] mt-1">
              Platform 30%: {formatInr(summary.platformFeeCents, { showZeroDecimals: true })}
            </p>
          </div>
        </div>

        {/* Transaction Ledger */}
        <section className="rounded-[22px] border border-[#E6DFDA] bg-[#FFFFFF] p-5 sm:p-7 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-[20px] font-bold text-[#201E20]">
                Session Transaction History
              </h2>
              <p className="text-[13.5px] text-[#615D60]">
                Shows confirmed Cashfree payments and 70/30 integer calculations. No automated bank transfer is promised here.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex rounded-xl border border-[#E6DFDA] bg-[#FAF7F2] p-1">
                {(
                  [
                    { id: '30d', label: '30 days' },
                    { id: '90d', label: '90 days' },
                    { id: 'all', label: 'All time' },
                  ] as const
                ).map(p => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPeriod(p.id)}
                    aria-pressed={period === p.id}
                    className={`rounded-lg px-3 min-h-[34px] text-[12.5px] font-semibold transition-colors cursor-pointer ${
                      period === p.id ? 'bg-[#501C2B] text-[#FAF7F2]' : 'text-[#615D60] hover:text-[#201E20]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleExportCsv}
                disabled={filteredBookings.length === 0}
                className="hm-ed-btn-secondary !min-h-[40px] !px-3.5 !text-[13px]"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="relative max-w-sm">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#615D60]" aria-hidden="true" />
            <label htmlFor="earnings-search" className="visually-hidden">
              Search transactions
            </label>
            <input
              id="earnings-search"
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search session or learner"
              className="hm-ed-input !pl-10 !min-h-[42px]"
            />
          </div>

          {fetching ? (
            <div className="h-40 rounded-xl bg-[#FAF7F2] animate-pulse" />
          ) : filteredBookings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D9D5D1] bg-[#FAF7F2] p-10 text-center">
              <IndianRupee className="h-8 w-8 text-[#722F42] mx-auto mb-2.5" aria-hidden="true" />
              <p className="font-display text-[17px] font-bold text-[#201E20]">
                No paid session transactions in this period.
              </p>
              <p className="mt-1 text-[14px] text-[#615D60]">
                Confirmed paid bookings appear here automatically with itemized 70/30 splits.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[14px] border-collapse">
                <thead>
                  <tr className="border-b border-[#E6DFDA] text-[12px] font-bold uppercase tracking-[0.08em] text-[#615D60]">
                    <th scope="col" className="py-3 pr-4">Date</th>
                    <th scope="col" className="py-3 pr-4">Session</th>
                    <th scope="col" className="py-3 pr-4">Status</th>
                    <th scope="col" className="py-3 pr-4 text-right">Gross</th>
                    <th scope="col" className="py-3 pr-4 text-right">Platform (30%)</th>
                    <th scope="col" className="py-3 text-right">Mentor (70%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6DFDA]/70">
                  {filteredBookings.map(b => {
                    const gross = b.priceCents || 0
                    const mentorShare = Math.floor((gross * 7000 + 5000) / 10000)
                    const platformFee = gross - mentorShare
                    return (
                      <tr key={b.id} className="hover:bg-[#FAF7F2]">
                        <td className="py-3.5 pr-4 whitespace-nowrap text-[#615D60]">
                          {new Date(b.startAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            timeZone: 'Asia/Kolkata',
                          })}
                        </td>
                        <td className="py-3.5 pr-4">
                          <p className="font-semibold text-[#201E20]">{b.serviceTitle}</p>
                          <p className="text-[12.5px] text-[#615D60]">{b.menteeName}</p>
                        </td>
                        <td className="py-3.5 pr-4">
                          <span className="inline-flex rounded-lg bg-[#F3EDE6] border border-[#E6DFDA] px-2.5 py-0.5 text-[12px] font-semibold capitalize text-[#501C2B]">
                            {b.status}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4 text-right tabular-nums text-[#201E20]">
                          {formatInr(gross, { showZeroDecimals: true })}
                        </td>
                        <td className="py-3.5 pr-4 text-right tabular-nums text-[#615D60]">
                          {formatInr(platformFee, { showZeroDecimals: true })}
                        </td>
                        <td className="py-3.5 text-right font-display font-bold tabular-nums text-[#501C2B]">
                          {formatInr(mentorShare, { showZeroDecimals: true })}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </MentorStudioShell>
  )
}
