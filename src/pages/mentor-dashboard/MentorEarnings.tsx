import { useEffect, useState } from 'react'
import { Download, IndianRupee, Info, ShieldCheck } from 'lucide-react'
import { MentorStudioLayout } from '@/components/studio/MentorStudioLayout'
import {
  downloadStudioEarningsCsv,
  fetchMentorStudioSummary,
  type StudioSummaryResponse,
} from '@/lib/studioApi'
import { formatInr } from '@/lib/revenue'
import { useToast } from '@/components/ui/Toast'

export default function MentorEarnings() {
  const { toast } = useToast()
  const [data, setData] = useState<StudioSummaryResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    void fetchMentorStudioSummary()
      .then(setData)
      .catch(() => null)
      .finally(() => setLoading(false))
  }, [])

  async function handleCsv() {
    setExporting(true)
    try {
      await downloadStudioEarningsCsv()
      toast('Earnings ledger CSV downloaded.', 'success')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to download CSV.', 'error')
    } finally {
      setExporting(false)
    }
  }

  const s = data?.earningsSummary
  const rows = data?.earnings || []

  return (
    <MentorStudioLayout
      title="Earnings & 70/30 Ledger"
      subtitle="Transparent revenue accounting from verified Cashfree settlements in INR."
      actions={
        <button
          type="button"
          disabled={exporting || rows.length === 0}
          onClick={handleCsv}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#CBD3E1] bg-white px-4 text-xs font-semibold text-[#151A24] hover:border-[#172B4D] disabled:opacity-45"
        >
          <Download className="h-3.5 w-3.5" />
          {exporting ? 'Exporting...' : 'Export CSV'}
        </button>
      }
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Gross session payments', cents: s?.grossCents ?? 0, sub: 'Total learner checkout', accent: '#172B4D' },
            { label: 'Helpamart 30% share', cents: s?.commissionCents ?? 0, sub: 'Operations, Meet & gateway ops', accent: '#5C6678' },
            { label: 'Payable (70% mentor share)', cents: s?.payableCents ?? 0, sub: 'Cleared awaiting batch payout', accent: '#126B65' },
            { label: 'Total settled / paid', cents: s?.paidCents ?? 0, sub: 'Disbursed to your bank account', accent: '#126B65' },
          ].map(card => (
            <div key={card.label} className="rounded-2xl border border-[#E2E6EF] bg-white p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#5C6678]">
                <span>{card.label}</span>
                <IndianRupee className="h-4 w-4" style={{ color: card.accent }} />
              </div>
              <p className="mt-3 font-display text-2xl font-semibold text-[#151A24]">
                {loading ? '…' : formatInr(card.cents)}
              </p>
              <p className="mt-1 text-xs text-[#677185]">{card.sub}</p>
            </div>
          ))}
        </div>

        <div className="flex items-start gap-3 rounded-2xl border border-[#CED9EC] bg-[#F4F8FF] p-4 text-xs text-[#172B4D]">
          <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-[#126B65]" />
          <div>
            <strong>Payout policy:</strong> Every completed booking records a 70% mentor share and 30% Helpamart share (`pricing_version: 2026-12-v1`). Verified disbursements are processed by Helpamart finance operations once sessions complete—for settlement inquiries, reach{' '}
            <a href="mailto:hello@helpamart.com" className="underline font-semibold">hello@helpamart.com</a>.
          </div>
        </div>

        <section className="rounded-2xl border border-[#E2E6EF] bg-white overflow-hidden">
          <div className="border-b border-[#EEF1F6] px-5 py-4 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#151A24]">Session Earnings Breakdown</h2>
            <span className="text-xs text-[#5C6678]">{rows.length} ledger entry{rows.length === 1 ? '' : 's'}</span>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-[#5C6678]">Loading earnings ledger...</div>
          ) : rows.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Info className="mx-auto h-7 w-7 text-[#9AA4B5]" />
              <p className="font-display text-base font-semibold text-[#151A24]">No settled earnings yet</p>
              <p className="text-xs text-[#5C6678]">
                Once learners complete paid sessions, every booking&apos;s exact gross fee, 30% platform fee, and 70% payable amount will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F5] text-[#5C6678] border-b border-[#E5E8EF]">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Date</th>
                    <th className="px-5 py-3 font-semibold">Gross</th>
                    <th className="px-5 py-3 font-semibold">Platform (30%)</th>
                    <th className="px-5 py-3 font-semibold">Your Net (70%)</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1F6]">
                  {rows.map(r => (
                    <tr key={r.id}>
                      <td className="px-5 py-3 text-[#364153]">
                        {new Date(r.created_at).toLocaleDateString('en-IN', { dateStyle: 'medium' })}
                      </td>
                      <td className="px-5 py-3 font-medium">{formatInr(r.gross_cents)}</td>
                      <td className="px-5 py-3 text-[#5C6678]">{formatInr(r.commission_cents)}</td>
                      <td className="px-5 py-3 font-bold text-[#126B65]">{formatInr(r.payable_cents)}</td>
                      <td className="px-5 py-3">
                        <span className="rounded-full bg-[#E0F4EC] px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[#126B65]">
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </MentorStudioLayout>
  )
}
