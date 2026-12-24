import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { calculateRevenueSplit, formatInr } from '@/lib/revenue'
import { ease } from '@/lib/motion'

const MENTOR_CHAPTERS = [
  {
    num: '01',
    title: 'Experience becomes knowledge',
    body: 'Every project shipped, interview navigated, and mistake overcome becomes practical clarity someone else is looking for right now.',
    fragments: ['Career Decisions', 'System Design', 'Portfolio Critique', 'Interview Strategy', 'Domain Wisdom'],
  },
  {
    num: '02',
    title: 'Knowledge becomes independence',
    body: 'Design your own mentorship profile, configure your preferred session durations, and set your own INR pricing — with transparent 70/30 revenue sharing.',
    fragments: ['Mentor-set Pricing', 'Flexible Duration', 'Custom Services', 'Your Timezone'],
  },
  {
    num: '03',
    title: 'Independence becomes connection',
    body: 'Learners discover your work, pick a time inside your availability, and book purposeful 1:1 conversations without subscription clutter.',
    fragments: ['Clear Availability', 'Focused 1:1 Format', 'Protected Review Gate'],
  },
  {
    num: '04',
    title: 'Connection becomes impact',
    body: 'One honest conversation can save months of guesswork. Your perspective becomes someone else’s turning point.',
    fragments: ['Expanding Ripples', 'Human Trust', 'Lasting Direction'],
  },
] as const

export function KnowledgeInMotion() {
  const reduced = useReducedMotion()
  const [chapter, setChapter] = useState(0)
  const [sessionPriceInr, setSessionPriceInr] = useState(499)
  const [sessionCount, setSessionCount] = useState(10)

  const current = MENTOR_CHAPTERS[chapter]
  const split = calculateRevenueSplit(sessionPriceInr * 100)
  const grossCents = sessionPriceInr * 100 * sessionCount
  const mentorTotalCents = split.mentorShareCents * sessionCount
  const platformTotalCents = split.platformShareCents * sessionCount

  return (
    <section
      aria-labelledby="knowledge-in-motion-heading"
      className="bg-[#F7F5EF] text-[#171715] py-20 sm:py-28 lg:py-32 border-y border-[#E8DFD0]"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 space-y-14">
        {/* Header */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-8 space-y-4">
            <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#65538D]">
              Knowledge in Motion · Become a Mentor
            </p>
            <h2
              id="knowledge-in-motion-heading"
              className="font-display text-[clamp(2.2rem,1.35rem+2.6vw,3.75rem)] font-semibold leading-[1.06] tracking-[-0.03em] text-[#171715]"
            >
              Everything you&apos;ve learned can become{' '}
              <span className="italic-serif font-normal text-[#65538D]">someone&apos;s beginning.</span>
            </h2>
          </div>
          <div className="lg:col-span-4">
            <p className="text-sm sm:text-base text-[#171715]/70 leading-relaxed">
              Your experience is more than a career. It is a direction someone else has been
              searching for.
            </p>
          </div>
        </div>

        {/* 4-Chapter Interactive Story */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-2.5" role="tablist" aria-label="Mentor journey chapters">
            {MENTOR_CHAPTERS.map((item, idx) => {
              const active = idx === chapter
              return (
                <button
                  key={item.num}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setChapter(idx)}
                  className={`w-full text-left rounded-2xl border p-5 transition-all duration-200 ${
                    active
                      ? 'bg-[#171715] text-[#F7F5EF] border-[#171715]'
                      : 'bg-white border-[#E8DFD0] text-[#171715] hover:border-[#171715]/40'
                  }`}
                >
                  <p className={`text-[11px] font-mono font-semibold uppercase tracking-[0.14em] ${active ? 'text-[#C9ED91]' : 'text-[#65538D]'}`}>
                    Chapter {item.num}
                  </p>
                  <p className="mt-1 font-display text-base font-semibold">{item.title}</p>
                </button>
              )
            })}
          </div>

          <div className="lg:col-span-7 space-y-6">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={current.num}
                initial={reduced ? { opacity: 1 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 1 } : { opacity: 0, y: -10 }}
                transition={{ duration: reduced ? 0 : 0.3, ease }}
                className="rounded-[2rem] bg-white border border-[#E8DFD0] p-8 sm:p-10 space-y-6"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-semibold text-[#65538D]">
                    Chapter {current.num} / 04
                  </span>
                  {chapter === 3 && (
                    <span className="rounded-full bg-[#C9ED91] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#171715]">
                      Ripple Impact
                    </span>
                  )}
                </div>

                <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#171715]">
                  {current.title}
                </h3>
                <p className="text-sm sm:text-base text-[#171715]/75 leading-relaxed max-w-xl">
                  {current.body}
                </p>

                <div className="flex flex-wrap gap-2 pt-2">
                  {current.fragments.map(fragment => (
                    <span
                      key={fragment}
                      className="rounded-full bg-[#DED8F5]/55 border border-[#65538D]/15 px-3.5 py-1.5 text-xs font-medium text-[#171715]"
                    >
                      {fragment}
                    </span>
                  ))}
                </div>

                {/* Closing ripple visual on chapter 04 */}
                {chapter === 3 && (
                  <svg viewBox="0 0 360 110" className="w-full h-24 pt-2" aria-hidden="true">
                    {[22, 42, 62, 82].map((r, i) => (
                      <circle
                        key={r}
                        cx="180"
                        cy="55"
                        r={r}
                        fill="none"
                        stroke={i % 2 === 0 ? '#65538D' : '#C9ED91'}
                        strokeOpacity={0.6 - i * 0.12}
                        strokeWidth="1.5"
                      />
                    ))}
                    <circle cx="180" cy="55" r="10" fill="#171715" />
                  </svg>
                )}
              </motion.div>
            </AnimatePresence>

            {/* Interactive Illustrative 70/30 Earnings Calculator */}
            <div className="rounded-[2rem] bg-[#DED8F5]/40 border border-[#DED8F5] p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#65538D]">
                    Illustrative Earnings Estimate
                  </p>
                  <p className="text-sm font-semibold text-[#171715] mt-0.5">
                    70% Mentor · 30% Helpamart
                  </p>
                </div>
                <span className="text-xs text-[#171715]/60">Not guaranteed earnings</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="flex justify-between text-xs font-medium text-[#171715]">
                    <span>Your session price</span>
                    <strong className="font-mono">₹{sessionPriceInr}</strong>
                  </span>
                  <input
                    type="range"
                    min={99}
                    max={4999}
                    step={50}
                    value={sessionPriceInr}
                    onChange={e => setSessionPriceInr(Number(e.target.value))}
                    className="w-full accent-[#171715]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="flex justify-between text-xs font-medium text-[#171715]">
                    <span>Completed paid sessions</span>
                    <strong className="font-mono">{sessionCount}</strong>
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={40}
                    step={1}
                    value={sessionCount}
                    onChange={e => setSessionCount(Number(e.target.value))}
                    className="w-full accent-[#171715]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center sm:text-left">
                <div className="rounded-xl bg-white p-3.5 border border-[#E8DFD0]">
                  <p className="text-[11px] text-[#171715]/60">Gross revenue</p>
                  <p className="font-display text-lg font-semibold text-[#171715] tabular-nums">{formatInr(grossCents)}</p>
                </div>
                <div className="rounded-xl bg-[#C9ED91]/55 p-3.5 border border-[#C9ED91]">
                  <p className="text-[11px] text-[#171715]/75">Your share (70%)</p>
                  <p className="font-display text-lg font-semibold text-[#171715] tabular-nums">{formatInr(mentorTotalCents)}</p>
                </div>
                <div className="rounded-xl bg-white p-3.5 border border-[#E8DFD0]">
                  <p className="text-[11px] text-[#171715]/60">Helpamart (30%)</p>
                  <p className="font-display text-lg font-semibold text-[#171715] tabular-nums">{formatInr(platformTotalCents)}</p>
                </div>
              </div>

              <p className="text-[11px] text-[#171715]/60 leading-relaxed">
                Illustrative estimate before applicable taxes, refunds, payment gateway fees, and settlement terms.
              </p>
            </div>

            {/* Closing CTA */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
              <p className="font-display text-xl font-semibold text-[#171715]">
                Your knowledge doesn&apos;t end with you.
              </p>
              <Link
                to="/become-a-mentor"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#171715] px-7 py-3.5 text-sm font-semibold text-white hover:bg-[#171715]/90 transition-colors shrink-0"
              >
                Begin your mentor journey
                <ArrowRight className="w-4 h-4 text-[#C9ED91]" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default KnowledgeInMotion
