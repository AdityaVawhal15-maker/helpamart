import { ArrowDown, ArrowUpRight } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { MentorshipHeroBook } from './MentorshipBook'

const EASE = [0.22, 1, 0.36, 1] as const

export interface BecomeMentorHeroEditorialProps {
  ctaLabel: string
  ctaAction: () => void
  onHowItWorks: () => void
  onOpenBook: () => void
}

export function BecomeMentorHeroEditorial({
  ctaLabel,
  ctaAction,
  onHowItWorks,
  onOpenBook,
}: BecomeMentorHeroEditorialProps) {
  const reduceMotion = useReducedMotion()

  return (
    <section className="hm-ed-scope bg-[#FAF7F2] border-b border-[#E6DFDA] pt-24 pb-14 sm:pt-28 sm:pb-16 lg:pt-32 lg:pb-20 overflow-x-clip">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-7 lg:px-12 xl:px-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Editorial Invitation */}
          <div className="lg:col-span-7 space-y-6">
            <motion.p
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE }}
              className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#722F42]"
            >
              BECOME A MENTOR
            </motion.p>

            <motion.h1
              initial={reduceMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.05, ease: EASE }}
              className="hm-ed-hero-title text-[#201E20] max-w-[14ch]"
            >
              Someone needs{' '}
              <span className="text-[#501C2B]">what you know.</span>
            </motion.h1>

            <motion.p
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.12, ease: EASE }}
              className="text-[17px] sm:text-[18.5px] leading-[1.6] text-[#615D60] max-w-[44ch]"
            >
              A decision you&rsquo;ve already made could help someone take their next step with
              confidence.
            </motion.p>

            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.18, ease: EASE }}
              className="flex flex-wrap items-center gap-3.5 pt-1"
            >
              <button
                type="button"
                onClick={ctaAction}
                className="hm-ed-btn-primary group"
              >
                <span>{ctaLabel}</span>
                <ArrowUpRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={onHowItWorks}
                className="hm-ed-btn-secondary"
              >
                <span>See how it works</span>
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </button>
            </motion.div>

            <p className="text-[14px] text-[#615D60] pt-3 border-t border-[#E6DFDA] max-w-[44ch]">
              Create your first mentor draft in about 2 minutes.
            </p>
          </div>

          {/* Right Dimensional Editorial Notebook */}
          <div className="lg:col-span-5">
            <MentorshipHeroBook onOpenBook={onOpenBook} />
          </div>
        </div>
      </div>
    </section>
  )
}
