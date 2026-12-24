import { useRef, useState } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import { ease } from '@/lib/motion'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

const INTENTIONS = [
  {
    id: 'career',
    label: 'Find my career direction',
    description: 'Get guidance on career transitions, role selection, and professional growth.',
    icon: '🗺️',
  },
  {
    id: 'interview',
    label: 'Prepare for interviews',
    description: 'Learn interview techniques, practice responses, and build confidence.',
    icon: '💬',
  },
  {
    id: 'internship',
    label: 'Get my first internship',
    description: 'Get help with your resume, applications, interview prep and next career move.',
    icon: '📄',
  },
  {
    id: 'ai',
    label: 'Learn AI and technology',
    description: 'Explore AI concepts, hands-on skills, and career opportunities in tech.',
    icon: '🤖',
  },
  {
    id: 'startup',
    label: 'Build my startup',
    description: 'Develop business ideas, validate concepts, and launch your own venture.',
    icon: '🌱',
  },
  {
    id: 'communication',
    label: 'Improve my communication',
    description: 'Enhance speaking, writing, and interpersonal skills for better impact.',
    icon: '🎤',
  },
  {
    id: 'education',
    label: 'Explore higher education',
    description: 'Decide on colleges, graduate programs, and academic pathways.',
    icon: '📚',
  },
  {
    id: 'growth',
    label: 'Grow personally',
    description: 'Build confidence, navigate life transitions, and discover your potential.',
    icon: '✨',
  },
]

/**
 * Chapter 4: INTERACTIVE DISCOVERY
 * 
 * Premium editorial selection experience with animated illustrations.
 * Users select an intention and see relevant guidance.
 */
export function IntentExplorer() {
  const containerRef = useRef<HTMLDivElement>(null)
  const isInView = useInView(containerRef, { once: true, amount: 0.3 })
  const reducedMotion = Boolean(useReducedMotion())
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const reveal = (delay: number, y = 16) =>
    reducedMotion
      ? { initial: false, animate: { opacity: 1, y: 0 } }
      : {
          initial: { opacity: 0, y },
          animate: isInView ? { opacity: 1, y: 0 } : { opacity: 0, y },
          transition: { duration: 0.75, delay, ease },
        }

  const selected = INTENTIONS.find(i => i.id === selectedId) || INTENTIONS[0]

  return (
    <section
      ref={containerRef}
      className="hm-intent-explorer relative min-h-screen md:min-h-[130vh] flex items-center justify-center px-4 md:px-8 lg:px-12 bg-gradient-to-b from-[#FCFBF8] via-[#F8F7F2] to-[#F5F2EA]"
    >
      <div className="relative z-10 max-w-7xl mx-auto w-full">
        {/* Editorial Label */}
        <motion.div {...reveal(0, 8)} className="mb-8 md:mb-12 text-center">
          <span className="inline-flex items-center gap-2 text-xs md:text-sm font-semibold uppercase tracking-[0.16em] text-[#686B63]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#DFEBF5]" aria-hidden="true" />
            04 / YOUR PATH
          </span>
        </motion.div>

        {/* Headline */}
        <motion.h2
          {...reveal(0.08, 20)}
          className="text-5xl md:text-7xl lg:text-8xl font-display font-bold leading-[0.95] text-center text-[#1C1D1A] tracking-tight"
        >
          What would you like
          <br />
          <span className="italic font-serif text-[#DFEBF5] font-normal">to figure out?</span>
        </motion.h2>

        <motion.p
          {...reveal(0.16, 14)}
          className="mt-10 md:mt-14 max-w-2xl mx-auto text-center text-lg md:text-xl leading-relaxed text-[#686B63]"
        >
          Start with what matters to you.
        </motion.p>

        {/* Selection Grid - Desktop: Left List, Right Illustration | Mobile: Stacked */}
        <div className="mt-16 md:mt-24 grid grid-cols-1 md:grid-cols-2 gap-12 lg:gap-16">
          {/* Left: Intention List */}
          <motion.div {...reveal(0.24, 16)} className="space-y-0">
            {INTENTIONS.map((intention, idx) => (
              <button
                key={intention.id}
                onClick={() => setSelectedId(intention.id)}
                className={`w-full text-left py-4 md:py-5 px-4 md:px-6 border-b border-[#E9E3F5]/30 transition-all duration-300 ${
                  selectedId === intention.id || (selectedId === null && idx === 0)
                    ? 'bg-[#E9E3F5]/15 border-b-[#DFEBF5]'
                    : 'hover:bg-[#F8F7F2]'
                }`}
              >
                <motion.div
                  initial={reducedMotion ? false : { opacity: 0, x: -8 }}
                  animate={
                    reducedMotion || isInView
                      ? { opacity: 1, x: 0 }
                      : { opacity: 0, x: -8 }
                  }
                  transition={{ duration: 0.5, delay: 0.36 + idx * 0.06, ease }}
                  className="flex items-baseline justify-between gap-4"
                >
                  <span className="text-sm md:text-base font-display font-semibold text-[#1C1D1A] leading-tight">
                    {intention.label}
                  </span>
                  <span className="text-xs md:text-sm text-[#686B63]/60 tabular-nums shrink-0">
                    0{idx + 1}
                  </span>
                </motion.div>
              </button>
            ))}
          </motion.div>

          {/* Right: Dynamic Content Area */}
          <motion.div
            {...reveal(0.3, 16)}
            key={selectedId || 'default'}
            className="flex flex-col justify-center space-y-8 md:pl-8 lg:pl-12"
          >
            {/* Icon/Illustration Area */}
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, scale: 0.8 }}
              animate={reducedMotion ? undefined : { opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, ease }}
              className="text-7xl md:text-8xl"
              aria-hidden="true"
            >
              {selected.icon}
            </motion.div>

            {/* Content */}
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 12 }}
              animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1, ease }}
              className="space-y-6"
            >
              <h3 className="text-2xl md:text-3xl font-display font-semibold text-[#1C1D1A] leading-snug">
                {selected.label}
              </h3>
              <p className="text-base md:text-lg leading-relaxed text-[#686B63]">
                {selected.description}
              </p>

              {/* CTA */}
              <motion.div
                initial={reducedMotion ? false : { opacity: 0, x: -8 }}
                animate={reducedMotion ? undefined : { opacity: 1, x: 0 }}
                transition={{ duration: 0.5, delay: 0.2, ease }}
              >
                <Link
                  to={`/find-mentor?category=${selected.id}`}
                  className="inline-flex items-center gap-3 text-base md:text-lg font-semibold text-[#1C1D1A] hover:text-[#C9F58C] transition-colors group"
                >
                  <span>Find mentors for this path</span>
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </Link>
              </motion.div>
            </motion.div>
          </motion.div>
        </div>

        {/* Mobile: Show selected intention description below */}
        <motion.div
          {...reveal(0.6, 12)}
          className="md:hidden mt-12 p-6 md:p-8 rounded-2xl bg-[#E9E3F5]/10 border border-[#E9E3F5]/30"
        >
          <p className="text-sm md:text-base text-[#686B63] mb-4">
            {selected.description}
          </p>
          <Link
            to={`/find-mentor?category=${selected.id}`}
            className="inline-flex items-center gap-2 text-sm md:text-base font-semibold text-[#1C1D1A] hover:text-[#C9F58C] transition-colors group"
          >
            <span>Find mentors</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        </motion.div>
      </div>
    </section>
  )
}

export default IntentExplorer
