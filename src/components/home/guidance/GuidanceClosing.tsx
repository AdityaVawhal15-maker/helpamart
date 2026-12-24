import { useRef } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { ease } from '@/lib/motion'

/**
 * Final Chapter: INTO FIND A MENTOR
 * 
 * Emotional closing moment. The thread guides toward the Find a Mentor section.
 * Smooth transition between sections.
 */
export function GuidanceClosing() {
  const containerRef = useRef<HTMLDivElement>(null)
  const isInView = useInView(containerRef, { once: true, amount: 0.4 })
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
      className="hm-guidance-closing relative min-h-[80vh] md:min-h-[90vh] flex items-center justify-center px-4 md:px-8 lg:px-12 bg-gradient-to-b from-[#F5F2EA] via-[#FCFBF8] to-[#F8F7F2]"
    >
      <div className="relative z-10 max-w-4xl mx-auto w-full text-center">
        {/* Main Headline */}
        <h2 className="text-5xl md:text-7xl lg:text-8xl font-display font-bold leading-[0.95] text-[#1C1D1A] tracking-tight">
          <motion.span {...reveal(0, 20)} className="block">
            Your next step
          </motion.span>
          <motion.span {...reveal(0.08, 20)} className="block mt-3 md:mt-5">
            could start with
          </motion.span>
          <motion.span
            {...reveal(0.16, 20)}
            className="block mt-3 md:mt-5 italic font-serif text-[#C9F58C] font-normal"
          >
            one conversation.
          </motion.span>
        </h2>

        {/* Supporting Text */}
        <motion.p
          {...reveal(0.24, 14)}
          className="mt-10 md:mt-14 max-w-2xl mx-auto text-lg md:text-xl leading-relaxed text-[#686B63]"
        >
          Meet someone who can help you move forward with clarity, confidence, and genuine momentum.
        </motion.p>

        {/* Primary CTA Button */}
        <motion.div
          {...reveal(0.32, 12)}
          className="mt-12 md:mt-16 flex flex-col md:flex-row gap-4 md:gap-6 items-center justify-center"
        >
          <Link
            to="/find-mentor"
            className="inline-flex items-center gap-3 px-8 md:px-10 py-3 md:py-4 rounded-full bg-[#1C1D1A] text-white font-semibold text-base md:text-lg hover:bg-[#1C1D1A]/90 transition-all duration-300 group shadow-sm hover:shadow-lg"
          >
            <span>Find my mentor</span>
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </Link>

          {/* Secondary Link */}
          <Link
            to="/udaan-30"
            className="inline-flex items-center gap-2 text-base md:text-lg font-semibold text-[#686B63] hover:text-[#1C1D1A] transition-colors"
          >
            <span>Or explore Udaan 30</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </motion.div>

        {/* Decorative closing accent */}
        <motion.div
          aria-hidden="true"
          initial={reducedMotion ? false : { opacity: 0, scale: 0 }}
          animate={reducedMotion || isInView ? { opacity: 0.5, scale: 1 } : { opacity: 0, scale: 0 }}
          transition={{ duration: 0.8, delay: 0.52, ease }}
          className="mt-16 md:mt-20 h-px w-16 bg-gradient-to-r from-transparent via-[#C9F58C] to-transparent mx-auto"
        />

        {/* Closing statement */}
        <motion.p
          {...reveal(0.44, 12)}
          className="mt-10 md:mt-12 text-sm md:text-base text-[#686B63]/70 max-w-lg mx-auto italic"
        >
          Every transformative journey begins with a single meaningful conversation.
        </motion.p>
      </div>

      {/* Smooth gradient transition to next section */}
      <div className="absolute bottom-0 left-0 right-0 h-32 md:h-48 bg-gradient-to-b from-transparent via-[#F8F7F2]/40 to-white pointer-events-none" aria-hidden="true" />
    </section>
  )
}

export default GuidanceClosing
