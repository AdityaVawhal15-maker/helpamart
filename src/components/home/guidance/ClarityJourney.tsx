import { useRef } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import { ease } from '@/lib/motion'
import { Check } from 'lucide-react'

const MILESTONES = [
  'Understand where you are.',
  'Discover where you want to go.',
  'Know what to do next.',
]

/**
 * Chapter 3: THE BREAKTHROUGH
 * 
 * The thread transforms from uncertain curve to clear purposeful path.
 * Three meaningful milestones emerge along the thread.
 */
export function ClarityJourney() {
  const containerRef = useRef<HTMLDivElement>(null)
  const isInView = useInView(containerRef, { once: true, amount: 0.3 })
  const reducedMotion = Boolean(useReducedMotion())

  const reveal = (delay: number, y = 16) =>
    reducedMotion
      ? { initial: false, animate: { opacity: 1, y: 0 } }
      : {
          initial: { opacity: 0, y },
          animate: isInView ? { opacity: 1, y: 0 } : { opacity: 0, y },
          transition: { duration: 0.75, delay, ease },
        }

  return (
    <section
      ref={containerRef}
      className="hm-clarity-journey relative min-h-screen md:min-h-[110vh] flex items-center justify-center px-4 md:px-8 lg:px-12 bg-gradient-to-b from-[#F5F2EA] via-[#FCFBF8] to-[#F8F7F2]"
    >
      <div className="relative z-10 max-w-6xl mx-auto w-full">
        {/* Editorial Label */}
        <motion.div {...reveal(0, 8)} className="mb-8 md:mb-12 text-center">
          <span className="inline-flex items-center gap-2 text-xs md:text-sm font-semibold uppercase tracking-[0.16em] text-[#686B63]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#F4E1D4]" aria-hidden="true" />
            03 / THE BREAKTHROUGH
          </span>
        </motion.div>

        {/* Headline */}
        <motion.h2
          {...reveal(0.08, 20)}
          className="text-5xl md:text-7xl lg:text-8xl font-display font-bold leading-[0.95] text-center text-[#1C1D1A] tracking-tight"
        >
          Clarity changes
          <br />
          <span className="italic font-serif text-[#F4E1D4] font-normal">what comes next.</span>
        </motion.h2>

        {/* Supporting Copy */}
        <motion.p
          {...reveal(0.16, 14)}
          className="mt-10 md:mt-14 max-w-2xl mx-auto text-center text-lg md:text-xl leading-relaxed text-[#686B63]"
        >
          Turn one honest conversation into a practical next step you can actually take.
        </motion.p>

        {/* Milestones - Desktop: Horizontal, Mobile: Vertical */}
        <div className="mt-16 md:mt-24">
          {/* Desktop Layout */}
          <div className="hidden md:grid grid-cols-3 gap-8 relative">
            {/* Connecting Line */}
            <motion.div
              aria-hidden="true"
              className="absolute top-20 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#C9F58C] via-50% to-transparent"
              initial={reducedMotion ? false : { opacity: 0, scaleX: 0 }}
              animate={reducedMotion || isInView ? { opacity: 1, scaleX: 1 } : { opacity: 0, scaleX: 0 }}
              transition={{ duration: 1.2, delay: 0.3, ease }}
              style={{ transformOrigin: 'center' }}
            />

            {MILESTONES.map((milestone, idx) => (
              <motion.div
                key={milestone}
                {...reveal(0.42 + idx * 0.14, 12)}
                className="relative"
              >
                {/* Milestone dot */}
                <motion.div
                  initial={reducedMotion ? false : { scale: 0, opacity: 0 }}
                  animate={reducedMotion || isInView ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
                  transition={{ duration: 0.5, delay: 0.52 + idx * 0.14, ease }}
                  className="absolute top-16 left-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-[#1C1D1A] border-4 border-[#F8F7F2] flex items-center justify-center"
                >
                  <Check className="w-5 h-5 text-[#C9F58C]" />
                </motion.div>

                {/* Milestone number & text */}
                <div className="pt-32 text-center">
                  <span className="inline-block text-xs md:text-sm font-semibold uppercase tracking-[0.16em] text-[#686B63] mb-2">
                    0{idx + 1}
                  </span>
                  <p className="font-display text-lg md:text-xl font-semibold text-[#1C1D1A]">
                    {milestone}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Mobile Layout */}
          <div className="md:hidden space-y-8">
            {MILESTONES.map((milestone, idx) => (
              <motion.div
                key={milestone}
                {...reveal(0.32 + idx * 0.14, 12)}
                className="flex gap-5 items-start"
              >
                <motion.div
                  initial={reducedMotion ? false : { scale: 0, opacity: 0 }}
                  animate={reducedMotion || isInView ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
                  transition={{ duration: 0.5, delay: 0.44 + idx * 0.14, ease }}
                  className="mt-1 w-7 h-7 rounded-full bg-[#1C1D1A] border-3 border-[#F8F7F2] flex items-center justify-center shrink-0"
                >
                  <Check className="w-3.5 h-3.5 text-[#C9F58C]" />
                </motion.div>
                <div>
                  <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#686B63]">
                    0{idx + 1}
                  </span>
                  <p className="font-display text-lg font-semibold text-[#1C1D1A] mt-1">
                    {milestone}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Transformation Message */}
        <motion.div
          {...reveal(0.86, 14)}
          className="mt-16 md:mt-24 text-center max-w-2xl mx-auto"
        >
          <p className="text-base md:text-lg leading-relaxed text-[#686B63]">
            The thread that was tangled is now a smooth, rising curve. <span className="font-semibold text-[#1C1D1A]">You feel confident and capable of your next move.</span>
          </p>
        </motion.div>
      </div>
    </section>
  )
}

export default ClarityJourney
