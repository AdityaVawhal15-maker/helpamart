import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion, useScroll, useMotionValueEvent } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { ease } from '@/lib/motion'

interface AmbitionNode {
  id: string
  label: string
  headline: string
  description: string
  ctaLabel: string
  to: string
  accent: string
  x: number
  y: number
}

const AMBITIONS: AmbitionNode[] = [
  {
    id: 'direction',
    label: 'Find my direction',
    headline: 'Clarity before commitment.',
    description: 'Sit with someone who has walked a similar path and replace competing advice with calm perspective.',
    ctaLabel: 'Explore career mentors',
    to: '/find-mentor',
    accent: '#65538D',
    x: 105,
    y: 96,
  },
  {
    id: 'build',
    label: 'Build something meaningful',
    headline: 'Turn ideas into action.',
    description: 'Stress-test early product, venture, or project decisions with practitioners who build in the real world.',
    ctaLabel: 'Explore business mentors',
    to: '/find-mentor',
    accent: '#171715',
    x: 375,
    y: 88,
  },
  {
    id: 'skill',
    label: 'Master a new skill',
    headline: 'Curiosity becomes capability.',
    description: 'Explore practical, beginner-friendly experiences designed around building rather than passively watching.',
    ctaLabel: 'Explore Learning Studio',
    to: '/courses',
    accent: '#2F5D50',
    x: 418,
    y: 215,
  },
  {
    id: 'career',
    label: 'Navigate my next career move',
    headline: 'Move with perspective.',
    description: 'Not sure which format fits your current stage? Use our guided Direction Finder to map your next step.',
    ctaLabel: 'Open Direction Finder',
    to: '/direction-finder',
    accent: '#9A4B3C',
    x: 365,
    y: 334,
  },
  {
    id: 'udaan',
    label: 'Transform my next 30 days',
    headline: 'Small steps. Meaningful progress.',
    description: 'Commit one focused month to a single goal across seven directions — including your own custom canvas.',
    ctaLabel: 'Explore Udaan 30',
    to: '/udaan-30',
    accent: '#4D7C0F',
    x: 112,
    y: 330,
  },
  {
    id: 'share',
    label: 'Share what I know',
    headline: 'Your experience has a future.',
    description: 'Turn hard-won lessons into steady guidance on your own schedule, pricing, and terms.',
    ctaLabel: 'Become a Mentor',
    to: '/become-a-mentor',
    accent: '#65538D',
    x: 68,
    y: 210,
  },
]

const CHAPTER_LABELS = ['Uncertainty', 'Connection', 'Direction', 'Possibility'] as const
const CENTER = { x: 240, y: 212 }

export function HumanPossibilityEngine() {
  const reduced = useReducedMotion()
  const sectionRef = useRef<HTMLElement>(null)
  const [selectedId, setSelectedId] = useState(AMBITIONS[0].id)
  const [scrollStage, setScrollStage] = useState(3)

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start 85%', 'center 45%'],
  })

  useMotionValueEvent(scrollYProgress, 'change', value => {
    if (reduced) return
    if (value < 0.25) setScrollStage(0)
    else if (value < 0.55) setScrollStage(1)
    else if (value < 0.82) setScrollStage(2)
    else setScrollStage(3)
  })

  const active = AMBITIONS.find(a => a.id === selectedId) || AMBITIONS[0]

  return (
    <section
      ref={sectionRef}
      aria-labelledby="possibility-engine-heading"
      className="bg-[#171715] text-[#F7F5EF] py-20 sm:py-28 lg:py-32 overflow-x-clip border-y border-white/10"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        {/* Opening Editorial Header */}
        <div className="max-w-3xl mb-14 lg:mb-16">
          <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#C9ED91] mb-5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#C9ED91]" aria-hidden="true" />
            The Human Possibility Engine
          </p>
          <h2
            id="possibility-engine-heading"
            className="font-display text-[clamp(2.2rem,1.4rem+2.8vw,4rem)] font-semibold leading-[1.05] tracking-[-0.03em] text-[#F7F5EF]"
          >
            Every ambition deserves{' '}
            <span className="italic-serif font-normal text-[#DED8F5]">a direction.</span>
          </h2>
          <p className="mt-5 text-base sm:text-lg text-[#F7F5EF]/70 leading-relaxed max-w-2xl">
            The right guidance can turn uncertainty into clarity, curiosity into capability, and
            ambition into meaningful action.
          </p>

          {/* Scroll-driven 4-chapter indicator */}
          <div className="mt-7 flex flex-wrap gap-2" aria-label="Story progression">
            {CHAPTER_LABELS.map((label, idx) => (
              <span
                key={label}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors duration-300 ${
                  idx <= scrollStage
                    ? 'bg-[#DED8F5]/15 text-[#DED8F5] border border-[#DED8F5]/30'
                    : 'text-white/35 border border-white/10'
                }`}
              >
                0{idx + 1} · {label}
              </span>
            ))}
          </div>
        </div>

        {/* Interactive Network + Contextual Story */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Interactive SVG Possibility Network */}
          <div className="lg:col-span-7">
            <div className="rounded-[2rem] border border-white/10 bg-white/[0.03] p-4 sm:p-6">
              <svg
                viewBox="0 0 480 420"
                className="w-full h-auto max-h-[430px]"
                role="img"
                aria-label="Interactive network connecting You to six human ambitions"
              >
                {/* Soft ambient rings */}
                <circle cx={CENTER.x} cy={CENTER.y} r="78" fill="none" stroke="#F7F5EF" strokeOpacity="0.06" />
                <circle cx={CENTER.x} cy={CENTER.y} r="154" fill="none" stroke="#F7F5EF" strokeOpacity="0.05" strokeDasharray="3 6" />

                {/* Pathways */}
                {AMBITIONS.map(node => {
                  const isSelected = node.id === selectedId
                  const connected = reduced || scrollStage >= 1 || isSelected
                  const d = `M ${CENTER.x} ${CENTER.y} Q ${(CENTER.x + node.x) / 2} ${(CENTER.y + node.y) / 2 - 18} ${node.x} ${node.y}`
                  return (
                    <motion.path
                      key={node.id}
                      d={d}
                      fill="none"
                      stroke={isSelected ? '#C9ED91' : '#DED8F5'}
                      strokeOpacity={isSelected ? 0.95 : connected ? 0.22 : 0.04}
                      strokeWidth={isSelected ? 2.5 : 1.25}
                      initial={false}
                      animate={{ pathLength: connected ? 1 : 0.15 }}
                      transition={reduced ? { duration: 0 } : { duration: 0.6, ease }}
                    />
                  )
                })}

                {/* Outer Ambition Nodes */}
                {AMBITIONS.map(node => {
                  const isSelected = node.id === selectedId
                  return (
                    <g
                      key={node.id}
                      role="button"
                      tabIndex={0}
                      aria-pressed={isSelected}
                      aria-label={node.label}
                      onClick={() => setSelectedId(node.id)}
                      onKeyDown={e => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          setSelectedId(node.id)
                        }
                      }}
                      className="cursor-pointer outline-none"
                    >
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={isSelected ? 18 : 11}
                        fill={isSelected ? '#C9ED91' : '#171715'}
                        stroke={isSelected ? '#C9ED91' : '#DED8F5'}
                        strokeWidth={isSelected ? 2 : 1.5}
                      />
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={isSelected ? 5 : 3}
                        fill={isSelected ? '#171715' : '#DED8F5'}
                      />
                      <text
                        x={node.x}
                        y={node.y > CENTER.y ? node.y + 34 : node.y - 24}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight={isSelected ? '700' : '500'}
                        fill={isSelected ? '#C9ED91' : '#F7F5EF'}
                        fillOpacity={isSelected ? 1 : 0.72}
                      >
                        {node.label.length > 22 ? node.label.slice(0, 21) + '…' : node.label}
                      </text>
                    </g>
                  )
                })}

                {/* Central "You" Node */}
                <circle cx={CENTER.x} cy={CENTER.y} r="36" fill="#DED8F5" fillOpacity="0.16" />
                <circle cx={CENTER.x} cy={CENTER.y} r="24" fill="#F7F5EF" />
                <text
                  x={CENTER.x}
                  y={CENTER.y + 4}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="700"
                  fill="#171715"
                >
                  You
                </text>
              </svg>
            </div>
          </div>

          {/* Interactive Ambition Selector & Reveal */}
          <div className="lg:col-span-5 space-y-6">
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Choose an ambition">
              {AMBITIONS.map(item => {
                const isSelected = item.id === selectedId
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setSelectedId(item.id)}
                    className={`rounded-full px-3.5 py-2 text-xs font-semibold transition-colors ${
                      isSelected
                        ? 'bg-[#C9ED91] text-[#171715]'
                        : 'border border-white/15 text-[#F7F5EF]/80 hover:border-white/40 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                )
              })}
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active.id}
                initial={reduced ? { opacity: 1 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 1 } : { opacity: 0, y: -10 }}
                transition={{ duration: reduced ? 0 : 0.3, ease }}
                className="rounded-3xl border border-white/12 bg-white/[0.04] p-7 sm:p-8 space-y-5"
              >
                <p className="text-xs font-mono uppercase tracking-[0.16em] text-[#DED8F5]">
                  {active.label}
                </p>
                <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#F7F5EF] leading-tight">
                  {active.headline}
                </h3>
                <p className="text-sm sm:text-base text-[#F7F5EF]/75 leading-relaxed">
                  {active.description}
                </p>
                <div className="pt-2">
                  <Link
                    to={active.to}
                    className="inline-flex items-center gap-2 rounded-full bg-[#C9ED91] px-6 py-3 text-sm font-semibold text-[#171715] hover:bg-[#d7f5a6] transition-colors"
                  >
                    {active.ctaLabel}
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  )
}

export default HumanPossibilityEngine
