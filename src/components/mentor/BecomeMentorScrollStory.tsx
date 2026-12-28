import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowDown } from 'lucide-react'
import './mentorExperience.css'

const EASE = [0.22, 1, 0.36, 1] as const

const MOMENTS = [
  {
    index: 0,
    num: '01',
    label: 'What you know',
    title: 'Start with something you understand.',
    body: 'A career decision, a difficult interview, a first business, or a lesson you wish someone had shared with you.',
    note: 'Open notebook · examples of lived experience',
  },
  {
    index: 1,
    num: '02',
    label: 'Your time',
    title: 'Make room for a conversation.',
    body: "Choose when you're available and the kinds of sessions you'd like to offer.",
    note: 'Illustrative example only — you control your live schedule',
  },
  {
    index: 2,
    num: '03',
    label: 'Their next step',
    title: 'Help someone move forward.',
    body: 'Give someone the clarity and confidence to take their next step.',
    note: 'Ready to share when you are',
  },
] as const

function MomentIllustration({ active }: { active: number }) {
  const reduceMotion = useReducedMotion()

  if (active === 0) {
    return (
      <svg viewBox="0 0 440 280" className="w-full h-auto block" fill="none" aria-hidden="true">
        <ellipse cx="220" cy="148" rx="168" ry="106" fill="#E5F3EF" fillOpacity="0.68" />
        {/* Continuing thread entering from top */}
        <motion.path
          d="M220 0 C 220 26, 182 44, 154 70"
          stroke="#123D3B"
          strokeWidth="2.2"
          strokeLinecap="round"
          initial={reduceMotion ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.65, ease: EASE }}
        />
        {/* Open Notebook — spacious spine clearance */}
        <motion.g
          initial={reduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE }}
        >
          <rect x="36" y="74" width="368" height="160" rx="16" fill="#FFFFFF" stroke="#E5E7E8" strokeWidth="1.5" />
          <line x1="220" y1="84" x2="220" y2="224" stroke="#E5E7E8" strokeWidth="1.4" />
          <path d="M342 74 L358 74 L358 110 L350 102 L342 110 Z" fill="#D1F58A" stroke="#123D3B" strokeWidth="1" />
          {/* Left page notes */}
          <text x="58" y="106" fontFamily="Manrope, system-ui, sans-serif" fontSize="10.5" fontWeight="700" fill="#123D3B" letterSpacing="0.04em">
            THINGS I LEARNED
          </text>
          <circle cx="63" cy="130" r="3" fill="#176B67" />
          <text x="74" y="134" fontFamily="Inter, system-ui, sans-serif" fontSize="11.5" fill="#303741">
            Preparing for interviews
          </text>
          <circle cx="63" cy="159" r="3" fill="#8F4230" />
          <text x="74" y="163" fontFamily="Inter, system-ui, sans-serif" fontSize="11.5" fill="#303741">
            First career pivot
          </text>
          <circle cx="63" cy="188" r="3" fill="#1D4E89" />
          <text x="74" y="192" fontFamily="Inter, system-ui, sans-serif" fontSize="11.5" fill="#303741">
            Building early projects
          </text>
          {/* Right page connected theme — generous padding away from spine */}
          <path d="M248 182 C 272 170, 294 136, 366 126" stroke="#123D3B" strokeWidth="2.3" strokeLinecap="round" />
          <circle cx="248" cy="182" r="4" fill="#E5F3EF" stroke="#123D3B" strokeWidth="1.8" />
          <circle cx="366" cy="126" r="4.5" fill="#D1F58A" stroke="#123D3B" strokeWidth="1.6" />
          <text x="248" y="210" fontFamily="Instrument Serif, Georgia, serif" fontStyle="italic" fontSize="15.5" fill="#59636E">
            turned into clear guidance
          </text>
        </motion.g>
      </svg>
    )
  }

  if (active === 1) {
    return (
      <svg viewBox="0 0 440 280" className="w-full h-auto block" fill="none" aria-hidden="true">
        <ellipse cx="220" cy="146" rx="164" ry="104" fill="#E7F0FA" fillOpacity="0.68" />
        <motion.path
          d="M220 0 C 220 22, 220 40, 220 56"
          stroke="#123D3B"
          strokeWidth="2.2"
          strokeLinecap="round"
          initial={reduceMotion ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.55, ease: EASE }}
        />
        <motion.g
          initial={reduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE }}
        >
          <rect x="74" y="60" width="292" height="172" rx="18" fill="#FFFFFF" stroke="#E5E7E8" strokeWidth="1.5" />
          <rect x="74" y="60" width="292" height="40" rx="18" fill="#F7F6F2" />
          <rect x="74" y="82" width="292" height="18" fill="#F7F6F2" />
          <line x1="74" y1="100" x2="366" y2="100" stroke="#E5E7E8" strokeWidth="1" />
          <text x="96" y="85" fontFamily="Manrope, system-ui, sans-serif" fontSize="11" fontWeight="700" fill="#161B22" letterSpacing="0.06em">
            SAMPLE WEEKLY HOURS
          </text>
          <text x="344" y="85" textAnchor="end" fontFamily="Inter, system-ui, sans-serif" fontSize="10" fontWeight="500" fill="#59636E">
            Illustrative
          </text>

          <text x="96" y="130" fontFamily="Inter, system-ui, sans-serif" fontSize="11.5" fontWeight="600" fill="#59636E">Tue</text>
          <rect x="142" y="114" width="66" height="24" rx="7" fill="#E5F3EF" stroke="#176B67" strokeWidth="1.1" />
          <text x="175" y="130" textAnchor="middle" fontFamily="Inter, system-ui, sans-serif" fontSize="10.5" fontWeight="600" fill="#123D3B">6:00 PM</text>
          <rect x="218" y="114" width="66" height="24" rx="7" fill="#F7F6F2" />
          <text x="251" y="130" textAnchor="middle" fontFamily="Inter, system-ui, sans-serif" fontSize="10.5" fill="#59636E">7:00 PM</text>

          <text x="96" y="166" fontFamily="Inter, system-ui, sans-serif" fontSize="11.5" fontWeight="600" fill="#59636E">Thu</text>
          <rect x="142" y="150" width="66" height="24" rx="7" fill="#F7F6F2" />
          <text x="175" y="166" textAnchor="middle" fontFamily="Inter, system-ui, sans-serif" fontSize="10.5" fill="#59636E">5:30 PM</text>
          <rect x="218" y="150" width="66" height="24" rx="7" fill="#123D3B" />
          <text x="251" y="166" textAnchor="middle" fontFamily="Inter, system-ui, sans-serif" fontSize="10.5" fontWeight="600" fill="#FFFFFF">8:00 PM</text>

          <text x="96" y="202" fontFamily="Inter, system-ui, sans-serif" fontSize="11.5" fontWeight="600" fill="#59636E">Sat</text>
          <rect x="142" y="186" width="74" height="24" rx="7" fill="#FBEADC" stroke="#8F4230" strokeWidth="0.9" strokeOpacity="0.45" />
          <text x="179" y="202" textAnchor="middle" fontFamily="Inter, system-ui, sans-serif" fontSize="10.5" fontWeight="600" fill="#8F4230">11:00 AM</text>
          <text x="230" y="202" fontFamily="Inter, system-ui, sans-serif" fontSize="10.5" fill="#59636E">30 or 45 min</text>
        </motion.g>
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 440 280" className="w-full h-auto block" fill="none" aria-hidden="true">
      <ellipse cx="220" cy="144" rx="164" ry="104" fill="#FBEADC" fillOpacity="0.58" />
      <motion.path
        d="M68 206 C 128 204, 160 152, 218 144 C 276 136, 308 98, 360 62"
        stroke="#123D3B"
        strokeWidth="3"
        strokeLinecap="round"
        initial={reduceMotion ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.72, ease: EASE }}
      />
      <motion.path
        d="M338 58 L363 60 L357 85"
        stroke="#123D3B"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={reduceMotion ? false : { pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.3, delay: 0.62, ease: EASE }}
      />
      <circle cx="68" cy="206" r="6" fill="#FFFFFF" stroke="#59636E" strokeWidth="2" />
      <circle cx="218" cy="144" r="6" fill="#E5F3EF" stroke="#176B67" strokeWidth="2.2" />
      <circle cx="364" cy="56" r="7" fill="#D1F58A" stroke="#123D3B" strokeWidth="2" />

      <text x="68" y="234" textAnchor="middle" fontFamily="Inter, system-ui, sans-serif" fontSize="11.5" fontWeight="500" fill="#59636E">
        Uncertainty
      </text>
      <text x="218" y="172" textAnchor="middle" fontFamily="Inter, system-ui, sans-serif" fontSize="11.5" fontWeight="600" fill="#176B67">
        One conversation
      </text>
      <text x="342" y="108" textAnchor="middle" fontFamily="Instrument Serif, Georgia, serif" fontStyle="italic" fontSize="19" fill="#123D3B">
        Next step
      </text>
    </svg>
  )
}

export function BecomeMentorScrollStory({ onJumpToWorkspace }: { onJumpToWorkspace: () => void }) {
  const [active, setActive] = useState(0)
  const reduceMotion = useReducedMotion()
  const beatRefs = useRef<Array<HTMLDivElement | null>>([])

  const syncFromScroll = useCallback(() => {
    const els = beatRefs.current
    const anchor = window.innerHeight * 0.45
    let bestIdx = 0
    let bestDist = Number.POSITIVE_INFINITY
    els.forEach((el, idx) => {
      if (!el) return
      const r = el.getBoundingClientRect()
      const center = r.top + r.height / 2
      const dist = Math.abs(center - anchor)
      if (dist < bestDist) {
        bestDist = dist
        bestIdx = idx
      }
    })
    setActive(prev => (prev === bestIdx ? prev : bestIdx))
  }, [])

  useEffect(() => {
    let rafId = 0
    const onScroll = () => {
      if (rafId) return
      rafId = window.requestAnimationFrame(() => {
        rafId = 0
        syncFromScroll()
      })
    }
    syncFromScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [syncFromScroll])

  return (
    <section
      id="how-mentoring-works"
      aria-labelledby="story-heading"
      className="bg-[#FFFFFF] border-b border-[#E5E7E8] py-14 lg:py-20 scroll-mt-20"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[#176B67] mb-1.5">
              How it unfolds
            </p>
            <h2
              id="story-heading"
              className="font-display font-bold tracking-[-0.03em] leading-[1.08] text-[clamp(1.75rem,1.3rem+1.4vw,2.5rem)] text-[#161B22]"
            >
              From experience to impact.
            </h2>
          </div>

          <button
            type="button"
            onClick={onJumpToWorkspace}
            className="inline-flex items-center gap-1.5 text-[13.5px] font-display font-semibold text-[#123D3B] hover:underline underline-offset-4 cursor-pointer"
          >
            <span>Skip to application</span>
            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Desktop: Concise sticky illustration + natural scrolling beats */}
        <div className="hidden lg:grid lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-6 lg:sticky lg:top-[116px]">
            <div className="rounded-3xl border border-[#E5E7E8] bg-[#FAF9F6] p-6 sm:p-8">
              <div className="flex items-center gap-2 mb-4">
                {MOMENTS.map(m => (
                  <button
                    key={m.num}
                    type="button"
                    aria-label={`View moment ${m.num}: ${m.label}`}
                    onClick={() => {
                      setActive(m.index)
                      beatRefs.current[m.index]?.scrollIntoView({
                        behavior: reduceMotion ? 'auto' : 'smooth',
                        block: 'center',
                      })
                    }}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      active === m.index ? 'w-10 bg-[#123D3B]' : 'w-4 bg-[#E5E7E8] hover:bg-[#CBD2D7]'
                    }`}
                  />
                ))}
                <span className="ml-auto text-[11px] font-semibold uppercase tracking-[0.12em] text-[#59636E] tabular-nums">
                  {MOMENTS[active].num} / 03
                </span>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={active}
                  initial={reduceMotion ? false : { opacity: 0.3, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.28, ease: EASE }}
                >
                  <MomentIllustration active={active} />
                </motion.div>
              </AnimatePresence>

              <p className="mt-3 text-[12px] text-[#59636E] text-center">
                {MOMENTS[active].note}
              </p>
            </div>
          </div>

          <div className="lg:col-span-6 divide-y divide-[#E5E7E8]">
            {MOMENTS.map(m => {
              const isCurrent = active === m.index
              return (
                <div
                  key={m.num}
                  ref={el => {
                    beatRefs.current[m.index] = el
                  }}
                  data-moment={m.index}
                  onClick={() => setActive(m.index)}
                  className={`py-20 min-h-[270px] flex flex-col justify-center cursor-pointer transition-opacity duration-300 ${
                    isCurrent ? 'opacity-100' : 'opacity-50 hover:opacity-80'
                  }`}
                >
                  <p className="text-[11.5px] font-bold uppercase tracking-[0.16em] text-[#176B67] mb-2">
                    {m.num} · {m.label}
                  </p>
                  <h3 className="font-display font-bold tracking-[-0.025em] text-[27px] leading-[1.16] text-[#161B22]">
                    {m.title}
                  </h3>
                  <p className="mt-3 text-[16px] leading-[1.6] text-[#59636E] max-w-[44ch]">
                    {m.body}
                  </p>
                  {m.index === 2 && (
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation()
                        onJumpToWorkspace()
                      }}
                      className="mt-5 self-start inline-flex items-center gap-1.5 text-[14px] font-display font-semibold text-[#123D3B] hover:underline underline-offset-4 cursor-pointer"
                    >
                      <span>Start building your profile</span>
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* Mobile / Tablet: Clean stacked moments (no scroll locking, instant readability) */}
        <div className="lg:hidden space-y-6">
          {MOMENTS.map(m => (
            <article
              key={m.num}
              className="rounded-2xl border border-[#E5E7E8] bg-[#FAF9F6] p-5 space-y-3"
            >
              <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-[#176B67]">
                {m.num} · {m.label}
              </p>
              <h3 className="font-display font-bold text-[20px] leading-snug text-[#161B22]">
                {m.title}
              </h3>
              <p className="text-[14.5px] leading-[1.55] text-[#59636E]">{m.body}</p>
              <div className="pt-2">
                <MomentIllustration active={m.index} />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
