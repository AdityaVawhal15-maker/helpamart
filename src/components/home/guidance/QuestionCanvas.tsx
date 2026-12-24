import { useRef } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import { ease } from '@/lib/motion'

const HANDWRITTEN_QUESTIONS = [
  'Am I choosing the right career?',
  'How do I get my first internship?',
  'Where should I start with AI?',
  'What if I fail?',
  'How do I build something of my own?',
  'Is it too late to change direction?',
  'How can I become more confident?',
]

/**
 * Chapter 1: THE QUESTIONS
 * 
 * Opens with a composition of handwritten questions floating around
 * a central headline. As the user scrolls, questions fade and move,
 * one remains in focus: "Where do I begin?"
 */
export function QuestionCanvas() {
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
      className="hm-question-canvas relative min-h-[100vh] md:min-h-[120vh] flex items-center justify-center px-4 md:px-8 lg:px-12"
    >
      {/* Background gradient wash */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#F8F7F2] via-[#FCFBF8] to-transparent opacity-60" aria-hidden="true" />

      <div className="relative z-10 max-w-5xl mx-auto w-full">
        {/* Editorial Label */}
        <motion.div
          {...reveal(0, 8)}
          className="mb-8 md:mb-12"
        >
          <span className="inline-flex items-center gap-2 text-xs md:text-sm font-semibold uppercase tracking-[0.16em] text-[#686B63]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#C9F58C]" aria-hidden="true" />
            01 / THE BEGINNING
          </span>
        </motion.div>

        {/* Main Headline Composition */}
        <div className="relative">
          <h1 className="text-5xl md:text-7xl lg:text-8xl font-display font-bold leading-[0.95] text-[#1C1D1A] tracking-tight">
            <motion.span {...reveal(0.08, 20)} className="block">
              Everyone starts
            </motion.span>
            <motion.span {...reveal(0.16, 20)} className="block mt-3 md:mt-5">
              with a
            </motion.span>
            <motion.span
              {...reveal(0.24, 20)}
              className="block mt-3 md:mt-5 italic font-serif text-[#C9F58C] font-normal"
            >
              question.
            </motion.span>
          </h1>

          {/* Animated underline accent */}
          <motion.div
            aria-hidden="true"
            className="absolute -bottom-6 md:-bottom-8 left-0 h-1 md:h-1.5 bg-gradient-to-r from-[#C9F58C] via-[#DCE9D5] to-transparent"
            initial={reducedMotion ? false : { scaleX: 0, opacity: 0 }}
            animate={
              reducedMotion || isInView
                ? { scaleX: 1, opacity: 1 }
                : { scaleX: 0, opacity: 0 }
            }
            transition={{ duration: 1, delay: 0.5, ease }}
            style={{ transformOrigin: 'left' }}
          />
        </div>

        {/* Supporting Text */}
        <motion.p
          {...reveal(0.32, 14)}
          className="mt-12 md:mt-16 max-w-2xl text-lg md:text-xl leading-relaxed text-[#686B63]"
        >
          Sometimes, the hardest part of moving forward is knowing where to begin.
        </motion.p>

        {/* Handwritten Questions Grid - Marginal Notes Style */}
        <div className="mt-16 md:mt-24 relative min-h-80">
          {HANDWRITTEN_QUESTIONS.map((q, idx) => {
            const delay = 0.42 + idx * 0.08
            const randomRotation = (idx - 3) * 2.5
            const randomX = (idx % 2 === 0 ? -1 : 1) * (20 + (idx % 3) * 15)
            const randomY = (idx % 3) * 60

            return (
              <motion.div
                key={q}
                {...reveal(delay, 12)}
                initial={reducedMotion ? false : { opacity: 0, x: randomX, y: randomY, rotate: randomRotation }}
                animate={
                  reducedMotion || isInView
                    ? { opacity: 0.6, x: 0, y: 0, rotate: 0 }
                    : { opacity: 0, x: randomX, y: randomY, rotate: randomRotation }
                }
                transition={{ duration: 0.8, delay, ease }}
                className="absolute text-sm md:text-base font-serif italic text-[#686B63]/70 hover:text-[#1C1D1A]/90 transition-colors"
                style={{
                  left: `${(idx % 2) * 55 + 10}%`,
                  top: `${Math.floor(idx / 2) * 45 + 20}%`,
                }}
              >
                {q}
              </motion.div>
            )
          })}

          {/* Central Focus Question - Stays Longer */}
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, scale: 0.8 }}
            animate={
              reducedMotion || isInView
                ? { opacity: 1, scale: 1 }
                : { opacity: 0, scale: 0.8 }
            }
            transition={{ duration: 1, delay: 1, ease }}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center"
          >
            <p className="text-2xl md:text-4xl font-serif italic font-semibold text-[#1C1D1A]">
              Where do I begin?
            </p>
            <motion.div
              aria-hidden="true"
              className="mt-4 h-0.5 w-24 bg-gradient-to-r from-transparent via-[#C9F58C] to-transparent mx-auto"
              initial={reducedMotion ? false : { opacity: 0, scaleX: 0 }}
              animate={reducedMotion || isInView ? { opacity: 1, scaleX: 1 } : { opacity: 0, scaleX: 0 }}
              transition={{ duration: 0.8, delay: 1.2, ease }}
            />
          </motion.div>
        </div>

        {/* Visual transition: Thread starts to untangle */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 20 }}
          animate={reducedMotion || isInView ? { opacity: 0.4, y: 0 } : { opacity: 0, y: 20 }}
          transition={{ duration: 1, delay: 1.4, ease }}
          className="mt-20 md:mt-32 h-32 flex items-center justify-center"
          aria-hidden="true"
        >
          <div className="text-center text-xs md:text-sm text-[#686B63]/50 tracking-widest uppercase">
            Scroll to continue the journey
          </div>
        </motion.div>
      </div>
    </section>
  )
}

export default QuestionCanvas
