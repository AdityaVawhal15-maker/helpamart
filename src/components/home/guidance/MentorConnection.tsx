import { useRef } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import { ease } from '@/lib/motion'

/**
 * Chapter 2: THE CONNECTION
 * 
 * Two minimal silhouettes representing student and mentor.
 * The guidance thread travels between them.
 * A beautiful typeset conversation reveals.
 */
export function MentorConnection() {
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
      className="hm-mentor-connection relative min-h-screen md:min-h-[120vh] flex items-center justify-center px-4 md:px-8 lg:px-12 bg-gradient-to-b from-[#FCFBF8] via-[#F5F2EA] to-[#F8F7F2]"
    >
      <div className="relative z-10 max-w-6xl mx-auto w-full">
        {/* Editorial Label */}
        <motion.div {...reveal(0, 8)} className="mb-8 md:mb-12 text-center">
          <span className="inline-flex items-center gap-2 text-xs md:text-sm font-semibold uppercase tracking-[0.16em] text-[#686B63]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#DCD6F5]" aria-hidden="true" />
            02 / THE CONNECTION
          </span>
        </motion.div>

        {/* Headline */}
        <motion.h2
          {...reveal(0.08, 20)}
          className="text-5xl md:text-7xl lg:text-8xl font-display font-bold leading-[0.95] text-[#1C1D1A] text-center tracking-tight"
        >
          Then you meet
          <br />
          <span className="italic font-serif text-[#DCD6F5] font-normal">someone who understands.</span>
        </motion.h2>

        {/* Supporting Copy */}
        <motion.p
          {...reveal(0.16, 14)}
          className="mt-10 md:mt-14 max-w-2xl mx-auto text-center text-lg md:text-xl leading-relaxed text-[#686B63]"
        >
          Someone who has faced similar questions, made difficult decisions and learned along the way.
        </motion.p>

        {/* Two-Column Illustration & Conversation */}
        <div className="mt-16 md:mt-24 grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-16 items-center">
          {/* Left: Silhouette (Student) */}
          <motion.div
            {...reveal(0.24, 16)}
            className="flex flex-col items-center justify-center"
          >
            <svg
              className="w-32 md:w-40 h-40 md:h-48 text-[#686B63]"
              viewBox="0 0 100 120"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-label="Student illustration"
            >
              {/* Head */}
              <circle cx="50" cy="25" r="15" fill="currentColor" opacity="0.6" />
              {/* Neck */}
              <line x1="50" y1="40" x2="50" y2="50" stroke="currentColor" strokeWidth="2" opacity="0.5" />
              {/* Shoulders and torso */}
              <path
                d="M 35 50 L 30 90 M 50 50 L 50 95 M 65 50 L 70 90"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                opacity="0.6"
              />
              {/* Arms */}
              <path
                d="M 35 60 L 20 80 M 65 60 L 80 75"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                opacity="0.5"
              />
            </svg>
            <p className="mt-4 text-center text-sm md:text-base text-[#686B63] font-serif italic">
              The Student
            </p>
          </motion.div>

          {/* Right: Silhouette (Mentor) */}
          <motion.div
            {...reveal(0.3, 16)}
            className="flex flex-col items-center justify-center"
          >
            <svg
              className="w-32 md:w-40 h-40 md:h-48 text-[#1C1D1A]"
              viewBox="0 0 100 120"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-label="Mentor illustration"
            >
              {/* Head */}
              <circle cx="50" cy="25" r="16" fill="currentColor" opacity="0.7" />
              {/* Neck */}
              <line x1="50" y1="41" x2="50" y2="52" stroke="currentColor" strokeWidth="2.5" opacity="0.6" />
              {/* Shoulders and torso */}
              <path
                d="M 32 52 L 25 100 M 50 52 L 50 102 M 68 52 L 75 98"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                opacity="0.7"
              />
              {/* Arms - open posture */}
              <path
                d="M 32 65 L 12 80 M 68 65 L 88 75"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                opacity="0.6"
              />
            </svg>
            <p className="mt-4 text-center text-sm md:text-base text-[#1C1D1A] font-serif italic">
              The Mentor
            </p>
          </motion.div>
        </div>

        {/* Conversation Bubbles - Beautiful Typography */}
        <div className="mt-16 md:mt-24 max-w-3xl mx-auto space-y-10">
          {/* Student speaks */}
          <motion.div
            {...reveal(0.42, 12)}
            className="text-left"
          >
            <p className="text-xs md:text-sm font-semibold uppercase tracking-[0.14em] text-[#686B63] mb-3">
              Student:
            </p>
            <blockquote className="text-xl md:text-2xl font-serif italic leading-relaxed text-[#1C1D1A]">
              "I don't know where to start."
            </blockquote>
          </motion.div>

          {/* Visual connector */}
          <motion.div
            aria-hidden="true"
            initial={reducedMotion ? false : { opacity: 0, scale: 0 }}
            animate={reducedMotion || isInView ? { opacity: 0.4, scale: 1 } : { opacity: 0, scale: 0 }}
            transition={{ duration: 0.6, delay: 0.56 }}
            className="h-8 flex items-center justify-center"
          >
            <div className="h-px w-12 bg-gradient-to-r from-transparent via-[#C9F58C] to-transparent" />
          </motion.div>

          {/* Mentor responds */}
          <motion.div
            {...reveal(0.52, 12)}
            className="text-right"
          >
            <p className="text-xs md:text-sm font-semibold uppercase tracking-[0.14em] text-[#1C1D1A] mb-3">
              Mentor:
            </p>
            <blockquote className="text-xl md:text-2xl font-serif italic leading-relaxed text-[#1C1D1A]">
              "Let's figure it out together."
            </blockquote>
          </motion.div>
        </div>

        {/* Closing statement */}
        <motion.p
          {...reveal(0.64, 14)}
          className="mt-16 md:mt-20 text-center max-w-xl mx-auto text-base md:text-lg leading-relaxed text-[#686B63]"
        >
          This is where clarity begins. Not from information alone, but from someone who understands your situation and genuinely wants to help you move forward.
        </motion.p>
      </div>
    </section>
  )
}

export default MentorConnection
