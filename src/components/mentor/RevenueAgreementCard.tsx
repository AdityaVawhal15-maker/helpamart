import {
  QUICK_PRICE_SUGGESTIONS_INR,
  REVENUE_AGREEMENT_TEXT,
  REVENUE_AGREEMENT_VERSION,
  calculateRevenueSplit,
  formatInr,
} from '@/lib/revenue'

interface RevenueAgreementCardProps {
  priceCents: number
  onSelectPriceCents?: (cents: number) => void
  agreed: boolean
  onAgreeChange: (checked: boolean) => void
}

export default function RevenueAgreementCard({
  priceCents,
  onSelectPriceCents,
  agreed,
  onAgreeChange,
}: RevenueAgreementCardProps) {
  const safePrice = Number.isSafeInteger(priceCents) && priceCents > 0 ? priceCents : 29900
  const split = calculateRevenueSplit(safePrice)

  return (
    <div className="rounded-3xl bg-white border border-warm-grey p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-secondary">
            Transparent Revenue Sharing
          </p>
          <h3 className="text-base font-semibold text-ink mt-1">
            70% Mentor · 30% Helpamart
          </h3>
        </div>
        <span className="rounded-full bg-lime px-3 py-1 text-[11px] font-semibold text-ink">
          v{REVENUE_AGREEMENT_VERSION}
        </span>
      </div>

      {onSelectPriceCents && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-secondary">Quick-select suggestion (INR)</p>
          <div className="flex flex-wrap gap-2">
            {QUICK_PRICE_SUGGESTIONS_INR.map(inr => {
              const cents = inr * 100
              const active = safePrice === cents
              return (
                <button
                  key={inr}
                  type="button"
                  onClick={() => onSelectPriceCents(cents)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-ink text-white'
                      : 'bg-ivory border border-warm-grey text-ink hover:bg-warm-grey/60'
                  }`}
                >
                  ₹{inr}
                </button>
              )
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
        <div className="rounded-2xl bg-ivory border border-warm-grey p-4">
          <p className="text-xs text-secondary">Student pays</p>
          <p className="text-xl font-semibold text-ink mt-1 tabular-nums">
            {formatInr(split.priceCents, { showZeroDecimals: true })}
          </p>
        </div>
        <div className="rounded-2xl bg-lime/25 border border-lime p-4">
          <p className="text-xs text-ink/80">Your share (70%)</p>
          <p className="text-xl font-semibold text-ink mt-1 tabular-nums">
            {formatInr(split.mentorShareCents, { showZeroDecimals: true })}
          </p>
        </div>
        <div className="rounded-2xl bg-ivory border border-warm-grey p-4">
          <p className="text-xs text-secondary">Helpamart (30%)</p>
          <p className="text-xl font-semibold text-ink mt-1 tabular-nums">
            {formatInr(split.platformShareCents, { showZeroDecimals: true })}
          </p>
        </div>
      </div>

      <p className="text-xs text-secondary leading-relaxed">
        Shown before applicable taxes, refunds, and separately disclosed gateway fees. Accepting this agreement does not guarantee a specific payout date or automatic bank transfer.
      </p>

      <label className="flex items-start gap-3 rounded-2xl bg-ivory border border-warm-grey p-4 cursor-pointer">
        <input
          type="checkbox"
          checked={agreed}
          onChange={e => onAgreeChange(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-ink accent-ink shrink-0"
          required
        />
        <span className="text-xs text-ink leading-relaxed">{REVENUE_AGREEMENT_TEXT}</span>
      </label>
    </div>
  )
}
