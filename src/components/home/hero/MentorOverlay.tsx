import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Pause, Play } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ease } from '@/lib/motion'
import type { Mentor } from '@/types'

export type HeroMentorRecord = Mentor & { isDemo?: boolean }

interface MentorOverlayProps {
  mentors: HeroMentorRecord[]
  activeIndex: number
  onSelectIndex: (index: number) => void
  showMotionToggle: boolean
  isPaused: boolean
  onTogglePause: () => void
  onCardInteractionChange?: (engaged: boolean) => void
}

/**
 * Layer 5: Full-opacity real mentor profile card + understated serif statement
 * + discreet top-right pause toggle positioned safely clear of floating words.
 */
export function MentorOverlay({
  mentors,
  activeIndex,
  onSelectIndex,
  showMotionToggle,
  isPaused,
  onTogglePause,
  onCardInteractionChange,
}: MentorOverlayProps) {
  const reduce = useReducedMotion()
  const activeMentor = mentors[activeIndex] ?? mentors[0]
  const canCycle = mentors.length > 1

  return (
    <>
      {/* Accessible Pause/Play Toggle + Refined Italic Serif Accent */}
      <div className="mt-4 sm:mt-5 lg:mt-0 flex items-center justify-between gap-4 xl:block">
        {showMotionToggle && (
          <div className="lg:absolute lg:-top-2 lg:right-2 xl:right-3 z-20">
            <button
              type="button"
              onClick={onTogglePause}
              aria-label={isPaused ? 'Play hero animations' : 'Pause hero animations'}
              className="hm-hero-control-btn"
            >
              {isPaused ? (
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        )}

        <p
          className="xl:absolute xl:bottom-3 xl:right-4 z-20 pointer-events-none select-none font-serif-accent italic text-[18px] sm:text-[19px] leading-[1.18] tracking-tight lg:ml-auto lg:text-right xl:ml-0"
        >
          <span className="block text-[#211D25]">Guidance today.</span>
          <span className="block text-[#987ED6]">Greater tomorrows.</span>
        </p>
      </div>

      {/* Real / Preview Mentor Profile Card (Full opacity, sharp contrast, cleared from edges & faces) */}
      {activeMentor && (
        <div
          onMouseEnter={() => onCardInteractionChange?.(true)}
          onMouseLeave={() => onCardInteractionChange?.(false)}
          onFocus={() => onCardInteractionChange?.(true)}
          onBlur={() => onCardInteractionChange?.(false)}
          className="hm-hero-mentor-card relative lg:absolute lg:-left-3 xl:-left-4 lg:bottom-1 z-20 mt-4 lg:mt-0 w-full sm:max-w-[20rem] lg:max-w-[18.75rem] xl:max-w-[20rem] rounded-2xl p-4"
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={activeMentor.id}
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: 0.35, ease }}
            >
              <div className="flex items-start gap-3">
                <img
                  src={activeMentor.photoUrl || '/images/mentor-kavita.jpg'}
                  alt={activeMentor.name}
                  width={48}
                  height={48}
                  className="h-12 w-12 rounded-xl object-cover shrink-0 border border-[#E5D7C8]"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-[#211D25] truncate">
                      {activeMentor.name}
                    </p>
                    {'isDemo' in activeMentor && activeMentor.isDemo ? (
                      <span className="rounded-full bg-[#F3E6D7] px-2 py-0.5 text-[10px] font-semibold text-[#211D25] border border-[#E5D7C8] shrink-0">
                        Preview
                      </span>
                    ) : activeMentor.status === 'published' ? (
                      <span className="rounded-full bg-[#E4FF3B] px-2 py-0.5 text-[10px] font-bold text-[#211D25] border border-[#211D25]/15 shrink-0">
                        Verified
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-[#5E5B56] truncate">{activeMentor.role}</p>
                </div>
              </div>

              {activeMentor.skills.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {activeMentor.skills.slice(0, 2).map(skill => (
                    <span
                      key={skill}
                      className="rounded-full bg-[#FAF7F0] px-2.5 py-0.5 text-[11px] font-medium text-[#211D25] border border-[#E5D7C8]"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-3 pt-2.5 border-t border-[#E5D7C8] flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#5E5B56] truncate">
                  {activeMentor.languages.slice(0, 2).join(' · ') || '1:1 Guidance'}
                </span>

                <Link
                  to={`/mentor/${activeMentor.slug}`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#211D25] hover:underline shrink-0"
                >
                  View profile
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              </div>
            </motion.div>
          </AnimatePresence>

          {canCycle && (
            <div className="mt-2.5 pt-2 border-t border-[#E5D7C8]/80 flex items-center justify-between">
              <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#5E5B56]">
                Featured mentors
              </span>
              <div className="flex items-center gap-1.5" role="group" aria-label="Switch featured mentor">
                {mentors.map((mentor, idx) => {
                  const selected = idx === activeIndex
                  return (
                    <button
                      key={mentor.id}
                      type="button"
                      onClick={() => onSelectIndex(idx)}
                      aria-label={`Show ${mentor.name}`}
                      aria-current={selected ? 'true' : undefined}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        selected
                          ? 'w-5 bg-[#211D25]'
                          : 'w-2 bg-[#E5D7C8] hover:bg-[#987ED6]'
                      }`}
                    />
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  )
}
