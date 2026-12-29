import { useCallback, useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion, useScroll } from 'framer-motion'
import { ArrowUpRight, ChevronLeft, ChevronRight, FastForward } from 'lucide-react'

const EASE = [0.22, 1, 0.36, 1] as const

const CHAPTERS = [
  {
    id: 'experience',
    num: 'Page 01',
    heading: "You’ve already learned the hard way.",
    body: 'The lessons you earned through experience can give someone else a clearer starting point.',
  },
  {
    id: 'guidance',
    num: 'Page 02',
    heading: 'One conversation can change a direction.',
    body: 'Help a learner prepare, make a decision or work through a challenge you understand.',
  },
  {
    id: 'terms',
    num: 'Page 03',
    heading: 'Mentor on your terms.',
    body: "Choose what you offer, when you're available and how much you charge.",
  },
] as const

function SpreadIllustration({ active }: { active: number }) {
  if (active === 0) {
    return (
      <div className="h-full flex flex-col justify-between gap-4 rounded-2xl border border-[#E6DFDA] bg-[#FAF7F2] p-5 sm:p-6">
        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.14em] text-[#722F42]">
          <span>Lived Milestones</span>
          <span>Illustrative spread</span>
        </div>

        <svg viewBox="0 0 360 170" className="w-full h-auto" fill="none" aria-hidden="true">
          <path
            d="M32 130 C 96 126, 134 52, 194 64 C 248 74, 276 32, 324 30"
            stroke="#501C2B"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="32" cy="130" r="6" fill="#FAF7F2" stroke="#501C2B" strokeWidth="2.2" />
          <circle cx="194" cy="64" r="6" fill="#E9D5BE" stroke="#501C2B" strokeWidth="2.2" />
          <circle cx="324" cy="30" r="7" fill="#501C2B" />

          <rect x="18" y="84" width="102" height="32" rx="10" fill="#FFFFFF" stroke="#E6DFDA" />
          <text x="69" y="104" textAnchor="middle" fontFamily="Inter, sans-serif" fontSize="11" fontWeight="600" fill="#201E20">
            First tough call
          </text>

          <rect x="136" y="16" width="120" height="32" rx="10" fill="#FFFFFF" stroke="#E6DFDA" />
          <text x="196" y="36" textAnchor="middle" fontFamily="Inter, sans-serif" fontSize="11" fontWeight="600" fill="#201E20">
            Lessons captured
          </text>

          <rect x="218" y="104" width="128" height="34" rx="10" fill="#501C2B" />
          <text x="282" y="125" textAnchor="middle" fontFamily="Inter, sans-serif" fontSize="11" fontWeight="600" fill="#FAF7F2">
            Guidance ready
          </text>
        </svg>

        <p className="text-[13px] text-[#615D60]">
          Structured from real career, technical, founder, or academic crossroads you already crossed.
        </p>
      </div>
    )
  }

  if (active === 1) {
    return (
      <div className="h-full flex flex-col justify-between gap-4 rounded-2xl border border-[#E6DFDA] bg-[#FAF7F2] p-5 sm:p-6">
        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.14em] text-[#722F42]">
          <span>Conversation Exchange</span>
          <span>Illustrative example</span>
        </div>

        <div className="space-y-3 my-auto">
          <div className="rounded-2xl rounded-bl-sm border border-[#E6DFDA] bg-[#FFFFFF] p-4 max-w-[90%] shadow-2xs">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#615D60] mb-1">
              Learner question
            </p>
            <p className="font-display text-[15.5px] font-semibold text-[#201E20]">
              &ldquo;How do I prepare for my first interview?&rdquo;
            </p>
          </div>

          <div className="ml-6 h-6 w-[2px] bg-gradient-to-b from-[#E6DFDA] to-[#501C2B]" aria-hidden="true" />

          <div className="ml-auto rounded-2xl rounded-br-sm bg-[#501C2B] p-4 text-[#FAF7F2] max-w-[90%] shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#E9D5BE] mb-1">
              Mentor response
            </p>
            <p className="font-display text-[15.5px] font-semibold">
              &ldquo;Let&rsquo;s build a plan together.&rdquo;
            </p>
          </div>
        </div>

        <p className="text-[13px] text-[#615D60]">
          Google Meet and calendar invitations are handled cleanly after booking confirmation.
        </p>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col justify-between gap-4 rounded-2xl border border-[#E6DFDA] bg-[#FAF7F2] p-5 sm:p-6">
      <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.14em] text-[#722F42]">
        <span>Mentor Schedule &amp; Card</span>
        <span>Illustrative example</span>
      </div>

      <div className="rounded-2xl border border-[#E6DFDA] bg-[#FFFFFF] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E6DFDA]">
          <div>
            <p className="font-display text-[15px] font-bold text-[#201E20]">Your Mentor Card</p>
            <p className="text-[12px] text-[#615D60]">Sample weekly hours</p>
          </div>
          <span className="rounded-xl bg-[#F3EDE6] border border-[#E6DFDA] px-2.5 py-1 text-[13px] font-bold text-[#501C2B] tabular-nums">
            ₹499 · 45m
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center text-[12px]">
          <div className="rounded-lg border border-[#E6DFDA] bg-[#FAF7F2] py-2 font-medium text-[#615D60]">
            Tue · 6:30 PM
          </div>
          <div className="rounded-lg bg-[#501C2B] py-2 font-semibold text-[#FAF7F2]">
            Thu · 7:00 PM
          </div>
          <div className="rounded-lg border border-[#E6DFDA] bg-[#FAF7F2] py-2 font-medium text-[#615D60]">
            Sat · 11:00 AM
          </div>
        </div>
      </div>

      <p className="text-[13px] text-[#615D60]">
        You keep 70% of each completed session and adjust availability anytime.
      </p>
    </div>
  )
}

/**
 * Dimensional Closed Book cover shown inside Chapter 01 Hero right column.
 */
export function MentorshipHeroBook({ onOpenBook }: { onOpenBook: () => void }) {
  const reduceMotion = useReducedMotion()
  const [tilt, setTilt] = useState({ rx: -4, ry: 8 })

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 24, rotateY: 16 }}
      animate={{ opacity: 1, y: 0, rotateY: 0 }}
      transition={{ duration: 0.78, ease: EASE }}
      className="hm-book-stage mx-auto w-full max-w-[360px] py-4"
    >
      <button
        type="button"
        onClick={onOpenBook}
        onPointerMove={e => {
          if (reduceMotion) return
          const r = e.currentTarget.getBoundingClientRect()
          const nx = (e.clientX - r.left) / r.width - 0.5
          const ny = (e.clientY - r.top) / r.height - 0.5
          setTilt({ rx: -ny * 7, ry: 7 + nx * 8 })
        }}
        onPointerLeave={() => setTilt({ rx: -4, ry: 8 })}
        aria-label="Open mentorship notebook chapter"
        className="hm-book-volume group relative block w-full text-left cursor-pointer focus:outline-none"
        style={{
          transform: reduceMotion
            ? undefined
            : `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        }}
      >
        {/* Layered Ivory Fore-edge Pages behind cover */}
        <div
          className="absolute inset-y-2 right-[-10px] w-full rounded-r-[20px] rounded-l-[6px] border border-[#D9D5D1] bg-[#FAF7F2]"
          aria-hidden="true"
        />
        <div
          className="absolute inset-y-1 right-[-5px] w-full rounded-r-[20px] rounded-l-[6px] border border-[#E6DFDA] bg-[#F3EDE6]"
          aria-hidden="true"
        />

        {/* Deep Burgundy Notebook Cover */}
        <div
          className="relative rounded-r-[22px] rounded-l-[8px] border border-[#E9D5BE]/35 bg-[#501C2B] p-8 sm:p-10 min-h-[410px] sm:min-h-[430px] flex flex-col justify-between overflow-hidden"
          style={{
            boxShadow:
              '22px 26px 52px rgba(48, 18, 28, 0.28), inset 14px 0 20px rgba(32, 10, 18, 0.35)',
          }}
        >
          {/* Spine Groove Highlight */}
          <span
            className="pointer-events-none absolute inset-y-0 left-3.5 w-[2px] bg-[#E9D5BE]/20"
            aria-hidden="true"
          />

          <div className="pl-3 flex items-center justify-between gap-2">
            <img
              src="/brand/helpamart-monogram-on-dark.svg"
              alt="Helpamart"
              width={32}
              height={32}
              className="h-8 w-8 opacity-90"
              draggable={false}
            />
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#E9D5BE]/80">
              Mentor Edition
            </span>
          </div>

          <div className="pl-3 my-auto">
            <p className="text-[12px] uppercase tracking-[0.16em] text-[#E8CDD0] mb-3">
              Chapter Guide
            </p>
            <h2 className="font-display text-[34px] sm:text-[38px] font-bold leading-[1.06] tracking-[-0.03em] text-[#FAF7F2]">
              The Mentor
              <br />
              You Became.
            </h2>
          </div>

          <div className="pl-3 pt-5 border-t border-[#E9D5BE]/20 flex items-center justify-between text-[13px] font-semibold text-[#E9D5BE]">
            <span>Turn the pages</span>
            <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
          </div>
        </div>
      </button>
    </motion.div>
  )
}

/**
 * Chapter 02: Concise Scroll-Driven 3D Mentorship Book (~1.85svh sticky stage
 * on desktop; clean stacked spreads on mobile & reduced-motion).
 */
export function MentorshipBookStory({ onStartOnboarding }: { onStartOnboarding: () => void }) {
  const reduceMotion = useReducedMotion()
  const trackRef = useRef<HTMLDivElement>(null)
  const [manualPage, setManualPage] = useState<number | null>(null)
  const [scrollPage, setScrollPage] = useState(0)
  const [turnProgress, setTurnProgress] = useState(0)

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start start', 'end end'],
  })

  useEffect(() => {
    if (reduceMotion) return
    return scrollYProgress.on('change', latest => {
      const clamped = Math.min(1, Math.max(0, latest))
      setTurnProgress(clamped)
      const computed = clamped < 0.34 ? 0 : clamped < 0.68 ? 1 : 2
      setScrollPage(computed)
      setManualPage(null)
    })
  }, [scrollYProgress, reduceMotion])

  const activeIndex = manualPage ?? scrollPage
  const chapter = CHAPTERS[activeIndex]

  const jumpToPage = useCallback(
    (idx: number) => {
      const safe = Math.max(0, Math.min(2, idx))
      setManualPage(safe)
      const el = trackRef.current
      if (!el || reduceMotion || window.innerWidth < 1024) return
      const rect = el.getBoundingClientRect()
      const maxDist = Math.max(1, el.offsetHeight - window.innerHeight)
      const targetDocY = window.scrollY + rect.top + maxDist * (safe === 0 ? 0.06 : safe === 1 ? 0.48 : 0.9)
      window.scrollTo({ top: targetDocY, behavior: 'smooth' })
    },
    [reduceMotion],
  )

  // Compute CSS 3D hinge angle across current transition
  const leaf1Angle = reduceMotion ? 0 : Math.min(180, Math.max(0, (turnProgress - 0.14) / 0.36) * 180)
  const shadowOpacity = reduceMotion ? 0 : Math.sin((turnProgress * Math.PI) % Math.PI) * 0.18

  return (
    <section
      id="how-mentoring-works"
      ref={trackRef}
      aria-labelledby="mentorship-book-heading"
      className="hm-ed-scope bg-[#F3EDE6] border-y border-[#E6DFDA] lg:min-h-[185svh]"
    >
      <div className="lg:sticky lg:top-[72px] lg:min-h-[calc(100svh-72px)] flex items-center py-14 sm:py-16 lg:py-10">
        <div className="mx-auto max-w-[1320px] w-full px-4 sm:px-7 lg:px-12 xl:px-16">
          {/* Top Navigation Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#722F42]">
                The Mentorship Book
              </p>
              <h2 id="mentorship-book-heading" className="visually-hidden">
                Three chapters of becoming a mentor
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 mr-2">
                {CHAPTERS.map((c, idx) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => jumpToPage(idx)}
                    aria-current={activeIndex === idx ? 'step' : undefined}
                    className={`rounded-xl px-3 min-h-[38px] text-[13px] font-semibold transition-colors cursor-pointer ${
                      activeIndex === idx
                        ? 'bg-[#501C2B] text-[#FAF7F2]'
                        : 'bg-[#FFFFFF] border border-[#E6DFDA] text-[#615D60] hover:text-[#201E20]'
                    }`}
                  >
                    0{idx + 1}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={onStartOnboarding}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9D5D1] bg-[#FFFFFF] px-3.5 min-h-[38px] text-[13px] font-semibold text-[#201E20] hover:border-[#501C2B] cursor-pointer"
              >
                <span>Skip to setup</span>
                <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Desktop Dimensional Open Notebook Spread */}
          <div className="hidden lg:block hm-book-stage">
            <div
              className="relative grid grid-cols-12 rounded-[26px] border border-[#D9D5D1] bg-[#FFFFFF] overflow-hidden shadow-[0_24px_60px_rgba(32,30,32,0.12)]"
              style={{
                backgroundImage:
                  'linear-gradient(90deg, rgba(243,237,230,0.45) 0%, rgba(255,255,255,1) 8%, rgba(255,255,255,1) 48%, rgba(233,213,190,0.22) 50%, rgba(255,255,255,1) 52%, rgba(255,255,255,1) 94%, rgba(243,237,230,0.45) 100%)',
              }}
            >
              {/* Moving Spine Shadow & Center Seam */}
              <div
                className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-10 z-[4]"
                style={{
                  background: `linear-gradient(90deg, transparent, rgba(48,18,28,${0.08 + shadowOpacity}), transparent)`,
                }}
                aria-hidden="true"
              />

              {/* Subtle Rotating Inner Corner Accent (visual hinge cue without obfuscating HTML content) */}
              {!reduceMotion && (
                <div
                  className="pointer-events-none absolute right-1/2 inset-y-4 w-4 z-[3] border-r border-[#501C2B]/15 origin-right"
                  style={{ transform: `rotateY(${Math.min(18, leaf1Angle * 0.1)}deg)` }}
                  aria-hidden="true"
                />
              )}

              {/* Left Notebook Page: Editorial Narrative */}
              <div className="col-span-6 p-10 xl:p-12 flex flex-col justify-between min-h-[430px]">
                <div>
                  <span className="inline-flex items-center rounded-lg bg-[#501C2B] text-[#FAF7F2] px-3 py-1 text-[12px] font-bold tracking-[0.06em]">
                    {chapter.num}
                  </span>
                  <h3 className="hm-ed-section-title mt-5 text-[34px] xl:text-[38px] text-[#201E20]">
                    {chapter.heading}
                  </h3>
                  <p className="mt-4 text-[17px] leading-[1.6] text-[#615D60] max-w-[38ch]">
                    {chapter.body}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-[#E6DFDA]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => jumpToPage(activeIndex - 1)}
                      disabled={activeIndex === 0}
                      aria-label="Previous chapter page"
                      className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#D9D5D1] text-[#201E20] hover:border-[#501C2B] disabled:opacity-35 cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpToPage(activeIndex + 1)}
                      disabled={activeIndex === 2}
                      aria-label="Next chapter page"
                      className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#D9D5D1] text-[#201E20] hover:border-[#501C2B] disabled:opacity-35 cursor-pointer"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  {activeIndex === 2 ? (
                    <button
                      type="button"
                      onClick={onStartOnboarding}
                      className="hm-ed-btn-primary"
                    >
                      <span>Create my mentor profile</span>
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : (
                    <span className="text-[13px] font-medium text-[#615D60]">
                      Scroll or use arrows to turn page
                    </span>
                  )}
                </div>
              </div>

              {/* Right Notebook Page: Interactive Visual Artifact */}
              <div className="col-span-6 p-8 xl:p-10 min-h-[430px] flex items-stretch">
                <div className="w-full">
                  <SpreadIllustration active={activeIndex} />
                </div>
              </div>
            </div>
          </div>

          {/* Mobile / Tablet Equivalent Normal-Flow Experience (zero trapping) */}
          <div className="lg:hidden space-y-5">
            {CHAPTERS.map((item, idx) => (
              <article
                key={item.id}
                className="rounded-[22px] border border-[#E6DFDA] bg-[#FFFFFF] p-6 space-y-5 shadow-2xs"
              >
                <div>
                  <span className="inline-flex rounded-lg bg-[#501C2B] text-[#FAF7F2] px-2.5 py-1 text-[11.5px] font-bold">
                    {item.num}
                  </span>
                  <h3 className="hm-ed-display mt-3 text-[24px] font-bold text-[#201E20]">
                    {item.heading}
                  </h3>
                  <p className="mt-2 text-[16px] leading-[1.55] text-[#615D60]">
                    {item.body}
                  </p>
                </div>
                <SpreadIllustration active={idx} />
              </article>
            ))}
            <div className="pt-2">
              <button type="button" onClick={onStartOnboarding} className="hm-ed-btn-primary w-full">
                <span>Create my mentor profile</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
