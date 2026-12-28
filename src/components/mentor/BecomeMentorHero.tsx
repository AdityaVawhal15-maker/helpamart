import { motion, useReducedMotion } from 'framer-motion'
import { ArrowDown, ArrowUpRight } from 'lucide-react'
import { GuidanceThreadArtwork } from './GuidanceThreadArtwork'
import './mentorExperience.css'

const EASE = [0.22, 1, 0.36, 1] as const

export interface BecomeMentorHeroProps {
  hasDraft: boolean
  onStart: () => void
  onHowItWorks: () => void
}

/**
 * Light-first Warm Porcelain editorial hero for /become-a-mentor.
 * Replaces the rejected dark navy portrait hero with "The Guidance Thread" —
 * warm, human, immediately actionable, zero blocking animation delays.
 */
export function BecomeMentorHero({
  hasDraft,
  onStart,
  onHowItWorks,
}: BecomeMentorHeroProps) {
  const reduceMotion = useReducedMotion()

  return (
    <section className="hc-paper-surface relative border-b border-[#E5E7E8] overflow-x-clip">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-10 py-10 sm:py-14 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left (~48%): Editorial copy & immediate actions */}
          <div className="lg:col-span-6 xl:col-span-5 space-y-6">
            <motion.p
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: EASE }}
              className="text-[11.5px] font-semibold uppercase tracking-[0.18em] text-[#176B67]"
            >
              Become a Mentor
            </motion.p>

            <motion.h1
              initial={reduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.52, delay: 0.05, ease: EASE }}
              className="font-display font-bold tracking-[-0.036em] leading-[1.03] text-[clamp(2.5rem,1.7rem+2.8vw,4.25rem)] text-[#161B22]"
            >
              Your experience could change someone&apos;s{' '}
              <span className="relative inline-block font-serif-accent italic font-normal text-[#123D3B]">
                direction.
                <svg
                  viewBox="0 0 210 12"
                  preserveAspectRatio="none"
                  className="w-full h-[8px] -mt-0.5 block overflow-hidden"
                  fill="none"
                  aria-hidden="true"
                >
                  <motion.path
                    d="M2 8 Q 56 2, 106 7 T 206 5"
                    stroke="#D1F58A"
                    strokeWidth="5"
                    strokeLinecap="round"
                    initial={reduceMotion ? false : { pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.65, delay: 0.42, ease: EASE }}
                  />
                  <motion.path
                    d="M2 8 Q 56 2, 106 7 T 206 5"
                    stroke="#123D3B"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeOpacity="0.45"
                    initial={reduceMotion ? false : { pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.65, delay: 0.48, ease: EASE }}
                  />
                </svg>
              </span>
            </motion.h1>

            <motion.p
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.12, ease: EASE }}
              className="text-[16px] sm:text-[17px] leading-[1.6] text-[#303741] max-w-[44ch]"
            >
              You&apos;ve already figured out something someone else is struggling with.
              Share what you know, one conversation at a time.
            </motion.p>

            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.18, ease: EASE }}
              className="flex flex-wrap items-center gap-3.5 pt-1"
            >
              <button
                type="button"
                onClick={onStart}
                className="hc-btn-teal group"
              >
                <span>
                  {hasDraft ? 'Continue your application' : 'Start your mentor profile'}
                </span>
                <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onHowItWorks}
                className="inline-flex items-center gap-1.5 rounded-full px-4 min-h-[46px] text-[14px] font-display font-semibold text-[#161B22] hover:text-[#123D3B] hover:bg-[#E5F3EF]/60 transition-colors cursor-pointer"
              >
                <span>See how it works</span>
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </button>
            </motion.div>

            <motion.p
              initial={reduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4, delay: 0.28, ease: EASE }}
              className="text-[13px] text-[#59636E] pt-2 border-t border-[#E5E7E8] max-w-[44ch]"
            >
              Something you learned the hard way could become someone else&apos;s first clear step.
            </motion.p>
          </div>

          {/* Right (~52%): Original Guidance Thread Illustration */}
          <div className="lg:col-span-6 xl:col-span-7">
            <GuidanceThreadArtwork />
          </div>
        </div>
      </div>
    </section>
  )
}
