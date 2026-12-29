import { useRef, useState } from 'react'
import { motion, useInView, useReducedMotion, useScroll } from 'framer-motion'
import { calculateRevenueSplit, formatInr } from '@/lib/revenue'

const PRESET_PRICES = [199, 299, 499, 999] as const

const MILESTONES = [
  { num: '01', title: 'Choose your session fee', note: 'You set your own INR rate.' },
  { num: '02', title: 'Complete your session', note: 'Automated calendar and Google Meet links.' },
  { num: '03', title: 'Track your earnings', note: '70% mentor share logged in Mentor Studio.' },
] as const

export function MentorEarningsShowcase() {
  const reduceMotion = useReducedMotion()
  const sectionRef = useRef<HTMLElement>(null)
  const inView = useInView(sectionRef, { once: true, amount: 0.2 })
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start 0.8', 'end 0.55'],
  })

  const [priceInr, setPriceInr] = useState<number>(499)
  const safeCents = Math.max(4900, Math.min(5000000, Math.round(priceInr * 100)))
  const split = calculateRevenueSplit(safeCents)

  return (
    <section
      ref={sectionRef}
      aria-labelledby="transparent-earnings-heading"
      className="hm-ed-scope hm-ed-burgundy bg-[#501C2B] text-[#FAF7F2] py-16 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-[1320px] px-4 sm:px-7 lg:px-12 xl:px-16">
        <div className="max-w-2xl mb-12">
          <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#E9D5BE] mb-3">
            TRANSPARENT EARNINGS
          </p>
          <h2 id="transparent-earnings-heading" className="hm-ed-section-title text-[#FAF7F2]">
            You set your price.
            <br />
            Know what you earn.
          </h2>
        </div>

        {/* Horizontal 3-Milestone Line (Vertical on Mobile) */}
        <div className="relative mb-14">
          <div
            className="hidden md:block absolute top-5 left-0 right-0 h-[2px] bg-[#E9D5BE]/20 rounded-full overflow-hidden"
            aria-hidden="true"
          >
            <motion.div
              className="h-full bg-[#E9D5BE] origin-left"
              style={reduceMotion ? { scaleX: 1 } : { scaleX: scrollYProgress }}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8 relative z-1">
            {MILESTONES.map((step, idx) => (
              <motion.div
                key={step.num}
                initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                animate={inView ? { opacity: 1, y: 0 } : undefined}
                transition={{ duration: 0.45, delay: idx * 0.08 }}
                className="flex md:flex-col items-start gap-4 md:gap-3"
              >
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E9D5BE]/45 bg-[#30121C] font-display text-[13px] font-bold text-[#E9D5BE] tabular-nums">
                  {step.num}
                </span>
                <div>
                  <h3 className="font-display text-[19px] font-bold text-[#FAF7F2]">{step.title}</h3>
                  <p className="mt-1 text-[14.5px] text-[#E8CDD0]">{step.note}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Interactive Warm Ivory Receipt Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center rounded-[26px] border border-[#E9D5BE]/25 bg-[#30121C] p-6 sm:p-8 lg:p-10">
          <div className="lg:col-span-6 space-y-5">
            <h3 className="font-display text-[22px] sm:text-[24px] font-bold text-[#FAF7F2]">
              Calculate your 70 / 30 share
            </h3>

            <div className="flex flex-wrap gap-2">
              {PRESET_PRICES.map(amount => (
                <button
                  key={amount}
                  type="button"
                  onClick={() => setPriceInr(amount)}
                  aria-pressed={priceInr === amount}
                  className={`rounded-xl px-4 min-h-[44px] font-display text-[15px] font-bold transition-colors cursor-pointer tabular-nums ${
                    priceInr === amount
                      ? 'bg-[#FAF7F2] text-[#201E20]'
                      : 'border border-[#E9D5BE]/35 text-[#FAF7F2] hover:bg-[#FAF7F2]/10'
                  }`}
                >
                  ₹{amount}
                </button>
              ))}
            </div>

            <div>
              <label
                htmlFor="custom-calc-price"
                className="block text-[13.5px] font-medium text-[#E8CDD0] mb-2"
              >
                Or enter custom session fee (INR ₹49 – ₹50,000)
              </label>
              <input
                id="custom-calc-price"
                type="number"
                min={49}
                max={50000}
                step={1}
                value={priceInr}
                onChange={e => {
                  const val = Math.max(49, Math.min(50000, Math.round(Number(e.target.value) || 49)))
                  setPriceInr(val)
                }}
                className="w-full max-w-[240px] min-h-[48px] rounded-xl border border-[#E9D5BE]/40 bg-[#501C2B] px-4 text-[17px] font-semibold text-[#FAF7F2] tabular-nums focus:border-[#FAF7F2] focus:outline-none"
              />
            </div>

            <p className="text-[13px] leading-relaxed text-[#E8CDD0]/85 max-w-[48ch]">
              70% mentor share and 30% Helpamart commission are computed in integer paise before
              applicable taxes, refunds, and gateway deductions. Payouts are settled manually after
              session completion; no payout date is guaranteed upfront.
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-[22px] bg-[#FAF7F2] text-[#201E20] p-6 sm:p-8 shadow-xl space-y-4">
              <div className="flex items-center justify-between border-b border-[#E6DFDA] pb-3.5">
                <span className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#722F42]">
                  Revenue Breakdown
                </span>
                <span className="text-[12px] font-semibold text-[#615D60]">INR · Per session</span>
              </div>

              <div className="flex items-baseline justify-between py-2 border-b border-[#E6DFDA]/70">
                <span className="text-[15.5px] text-[#615D60]">Session price</span>
                <motion.span
                  key={split.priceCents}
                  initial={reduceMotion ? false : { opacity: 0.4, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.26 }}
                  className="font-display text-[20px] font-bold text-[#201E20] tabular-nums"
                >
                  {formatInr(split.priceCents, { showZeroDecimals: true })}
                </motion.span>
              </div>

              <div className="flex items-baseline justify-between py-2 border-b border-[#E6DFDA]/70">
                <span className="text-[15.5px] text-[#615D60]">Platform fee (30%)</span>
                <motion.span
                  key={split.platformShareCents}
                  initial={reduceMotion ? false : { opacity: 0.4, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.26 }}
                  className="font-display text-[18px] font-semibold text-[#615D60] tabular-nums"
                >
                  {formatInr(split.platformShareCents, { showZeroDecimals: true })}
                </motion.span>
              </div>

              <div className="flex items-baseline justify-between rounded-xl bg-[#F3EDE6] border border-[#E6DFDA] px-4 py-4">
                <span className="font-display text-[16px] font-bold text-[#501C2B]">
                  Estimated mentor earnings (70%)
                </span>
                <motion.span
                  key={split.mentorShareCents}
                  initial={reduceMotion ? false : { opacity: 0.4, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.26 }}
                  className="font-display text-[28px] sm:text-[32px] font-bold text-[#501C2B] tabular-nums"
                >
                  {formatInr(split.mentorShareCents, { showZeroDecimals: true })}
                </motion.span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
