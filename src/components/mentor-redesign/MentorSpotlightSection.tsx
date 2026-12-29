import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowUpRight, BadgeCheck, ChevronLeft, ChevronRight } from 'lucide-react'
import { MentorPortrait } from './MentorPortrait'
import {
  formatConciseIdentity,
  formatConciseSummary,
  pickPortraitPalette,
  selectTwoExpertise,
} from './mentorPresentation'
import type { Mentor } from '@/types'

export function MentorSpotlightSection({
  mentors,
  onJoinClick,
}: {
  mentors: Mentor[]
  onJoinClick: () => void
}) {
  const reduceMotion = useReducedMotion()
  const [idx, setIdx] = useState(0)

  if (mentors.length === 0) {
    return (
      <section className="hm-ed-scope bg-[#F3EDE6] border-b border-[#E6DFDA] py-14 sm:py-16">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-7 lg:px-12 xl:px-16 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#722F42]">
              MENTOR COMMUNITY
            </p>
            <h2 className="hm-ed-display mt-2 text-[28px] sm:text-[34px] font-bold text-[#201E20]">
              Meet the people sharing their experience.
            </h2>
            <p className="mt-2 text-[16px] text-[#615D60] max-w-xl">
              Published mentor profiles are featured here automatically as applications are approved.
            </p>
          </div>
          <button type="button" onClick={onJoinClick} className="hm-ed-btn-primary shrink-0">
            Start your profile
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    )
  }

  const safeIdx = idx % mentors.length
  const mentor = mentors[safeIdx]
  const palette = pickPortraitPalette(mentor.slug || mentor.id, safeIdx)
  const identity = formatConciseIdentity(mentor.role, mentor.company)
  const introText = formatConciseSummary(mentor.about || mentor.intro, mentor.about, mentor.role)
  const topics = selectTwoExpertise(mentor.skills, mentor.categories)

  return (
    <section
      aria-labelledby="real-mentors-spotlight-heading"
      className="hm-ed-scope bg-[#F3EDE6] border-b border-[#E6DFDA] py-16 sm:py-20"
    >
      <div className="mx-auto max-w-[1320px] px-4 sm:px-7 lg:px-12 xl:px-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#722F42] mb-2">
              IN THEIR PUBLISHED PROFILES
            </p>
            <h2 id="real-mentors-spotlight-heading" className="hm-ed-section-title text-[#201E20]">
              Meet the people sharing their experience.
            </h2>
          </div>

          {mentors.length > 1 && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIdx(i => (i - 1 + mentors.length) % mentors.length)}
                aria-label="Previous featured mentor"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#D9D5D1] bg-[#FFFFFF] text-[#201E20] hover:border-[#501C2B] cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setIdx(i => (i + 1) % mentors.length)}
                aria-label="Next featured mentor"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#D9D5D1] bg-[#FFFFFF] text-[#201E20] hover:border-[#501C2B] cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {/* Horizontal 68–76px Portrait Selector Strip */}
        <div
          role="tablist"
          aria-label="Select a published mentor"
          className="hm-no-scrollbar flex items-center gap-3 overflow-x-auto pb-4 mb-6"
        >
          {mentors.map((m, i) => {
            const active = i === safeIdx
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setIdx(i)}
                aria-label={`Inspect ${m.name}`}
                className={`rounded-full p-1 transition-all shrink-0 cursor-pointer ${
                  active
                    ? 'ring-2 ring-[#501C2B] ring-offset-2 ring-offset-[#F3EDE6]'
                    : 'opacity-65 hover:opacity-100'
                }`}
              >
                <MentorPortrait
                  src={m.photoUrl}
                  name={m.name}
                  identifier={m.slug || m.id}
                  indexHint={i}
                  variant="avatar"
                  className="h-[68px] w-[68px] sm:h-[74px] sm:w-[74px] rounded-full text-[18px]"
                />
              </button>
            )
          })}
        </div>

        {/* Compact Spotlight Card */}
        <AnimatePresence mode="wait">
          <motion.article
            key={mentor.id}
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="grid grid-cols-1 md:grid-cols-12 rounded-[26px] border border-[#E6DFDA] bg-[#FFFFFF] overflow-hidden shadow-[0_12px_36px_rgba(32,30,32,0.05)]"
          >
            <div
              className="md:col-span-5 h-[300px] md:h-[360px]"
              style={{ backgroundColor: palette.bg }}
            >
              <MentorPortrait
                src={mentor.photoUrl}
                name={mentor.name}
                identifier={mentor.slug || mentor.id}
                indexHint={safeIdx}
                palette={palette}
                variant="spotlight"
              />
            </div>

            <div className="md:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
              <div>
                <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-[#722F42] mb-2">
                  Published Bio
                </p>
                <h3 className="hm-ed-display text-[26px] sm:text-[30px] font-bold text-[#201E20] flex items-center gap-2 flex-wrap">
                  <span>{mentor.name}</span>
                  {mentor.isVerified && (
                    <BadgeCheck className="h-5 w-5 text-[#501C2B]" aria-label="Verified mentor" />
                  )}
                </h3>
                <p className="mt-1 text-[16px] font-medium text-[#501C2B]">{identity}</p>

                <p className="mt-5 text-[16.5px] leading-[1.6] text-[#615D60] max-w-[54ch]">
                  {introText}
                </p>

                {topics.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {topics.map(t => (
                      <span
                        key={t}
                        className="rounded-lg bg-[#F3EDE6] border border-[#E6DFDA] px-3 py-1 text-[13px] font-semibold text-[#201E20]"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-[#E6DFDA] flex flex-wrap items-center justify-between gap-3">
                <Link to={`/mentor/${mentor.slug}`} className="hm-ed-btn-primary">
                  <span>View mentor profile</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </motion.article>
        </AnimatePresence>
      </div>
    </section>
  )
}
