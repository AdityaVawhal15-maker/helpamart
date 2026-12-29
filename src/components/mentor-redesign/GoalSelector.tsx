import { useEffect, useRef } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  Briefcase,
  Code2,
  Compass,
  Cpu,
  GraduationCap,
  IndianRupee,
  Palette,
  Rocket,
  Sparkles,
} from 'lucide-react'
import { DISCOVERY_AREAS } from '@/data/taxonomy'
import type { Mentor } from '@/types'

const ICON_BY_AREA_ID: Record<string, React.ReactNode> = {
  'career-growth': <Briefcase className="h-[18px] w-[18px]" aria-hidden="true" />,
  'tech-engineering': <Code2 className="h-[18px] w-[18px]" aria-hidden="true" />,
  'ai-data-science': <Cpu className="h-[18px] w-[18px]" aria-hidden="true" />,
  'business-entrepreneurship': <Rocket className="h-[18px] w-[18px]" aria-hidden="true" />,
  'education-exams': <GraduationCap className="h-[18px] w-[18px]" aria-hidden="true" />,
  'communication-personal': <Sparkles className="h-[18px] w-[18px]" aria-hidden="true" />,
  'creative-design': <Palette className="h-[18px] w-[18px]" aria-hidden="true" />,
  'finance-specialist': <IndianRupee className="h-[18px] w-[18px]" aria-hidden="true" />,
}

function normalizeTopicText(val: string): string {
  return val
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function mentorMatchesArea(mentor: Mentor, areaId: string): boolean {
  const targetNorm = normalizeTopicText(areaId)
  const area = DISCOVERY_AREAS.find(
    a =>
      a.id === areaId ||
      normalizeTopicText(a.title) === targetNorm ||
      a.matchCategories.some(mc => normalizeTopicText(mc) === targetNorm),
  )
  const phrases = (area ? [area.title, area.shortLabel, ...area.matchCategories, areaId] : [areaId])
    .map(normalizeTopicText)
    .filter(Boolean)

  return [...(mentor.categories || []), ...(mentor.skills || [])].some(rawTag => {
    const tag = normalizeTopicText(rawTag)
    if (!tag) return false
    return phrases.some(p => tag === p || (p.length >= 4 && (tag.includes(p) || p.includes(tag))))
  })
}

export interface GoalSelectorProps {
  mentors: Mentor[]
  activeCategory: string
  onSelectCategory: (next: string) => void
  loading?: boolean
}

export function GoalSelector({
  mentors,
  activeCategory,
  onSelectCategory,
  loading = false,
}: GoalSelectorProps) {
  const reduceMotion = useReducedMotion()
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({})

  useEffect(() => {
    const key = activeCategory || 'all'
    const btn = btnRefs.current[key]
    btn?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', inline: 'nearest', block: 'nearest' })
  }, [activeCategory, reduceMotion])

  return (
    <section
      aria-labelledby="browse-by-goal-heading"
      className="mx-auto max-w-[1360px] px-4 sm:px-7 lg:px-12 xl:px-16 pt-8 pb-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <h2
          id="browse-by-goal-heading"
          className="font-display text-[19px] sm:text-[21px] font-bold tracking-[-0.02em] text-[#201E20]"
        >
          What would you like to work on?
        </h2>
        <span className="text-[13px] font-medium text-[#615D60]">
          Select a goal to refine matches
        </span>
      </div>

      <div
        role="group"
        aria-label="Browse mentors by goal"
        className="hm-no-scrollbar flex items-stretch gap-3 overflow-x-auto pb-2"
      >
        <button
          ref={el => {
            btnRefs.current['all'] = el
          }}
          type="button"
          onClick={() => onSelectCategory('')}
          aria-pressed={!activeCategory}
          className="relative flex w-[156px] sm:w-[172px] shrink-0 flex-col justify-between gap-3 rounded-[18px] border p-4 text-left transition-colors cursor-pointer min-h-[104px]"
          style={{
            borderColor: !activeCategory ? '#501C2B' : '#E6DFDA',
            backgroundColor: !activeCategory ? 'transparent' : '#F3EDE6',
          }}
        >
          {!activeCategory && (
            <motion.span
              layoutId={reduceMotion ? undefined : 'hm-goal-active-bg'}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-0 rounded-[17px] bg-[#501C2B]"
              aria-hidden="true"
            />
          )}
          <div className="relative z-1 flex items-center justify-between">
            <span className={!activeCategory ? 'text-[#E9D5BE]' : 'text-[#501C2B]'}>
              <Compass className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <ArrowRight
              className={`h-3.5 w-3.5 ${!activeCategory ? 'text-[#E9D5BE]' : 'text-[#615D60]'}`}
              aria-hidden="true"
            />
          </div>
          <div className="relative z-1">
            <p
              className={`font-display text-[14.5px] font-bold leading-snug ${
                !activeCategory ? 'text-[#FAF7F2]' : 'text-[#201E20]'
              }`}
            >
              All goals
            </p>
            {!loading && (
              <p
                className={`mt-0.5 text-[12px] tabular-nums ${
                  !activeCategory ? 'text-[#E8CDD0]' : 'text-[#615D60]'
                }`}
              >
                {mentors.length} {mentors.length === 1 ? 'mentor' : 'mentors'}
              </p>
            )}
          </div>
        </button>

        {DISCOVERY_AREAS.map(area => {
          const matchCount = mentors.filter(m => mentorMatchesArea(m, area.id)).length
          const isActive =
            activeCategory === area.id ||
            activeCategory.toLowerCase() === area.matchCategories[0].toLowerCase() ||
            activeCategory.toLowerCase() === area.title.toLowerCase()

          return (
            <button
              key={area.id}
              ref={el => {
                btnRefs.current[area.id] = el
              }}
              type="button"
              onClick={() => onSelectCategory(isActive ? '' : area.id)}
              aria-pressed={isActive}
              className="relative flex w-[166px] sm:w-[184px] shrink-0 flex-col justify-between gap-3 rounded-[18px] border p-4 text-left transition-colors cursor-pointer min-h-[104px]"
              style={{
                borderColor: isActive ? '#501C2B' : '#E6DFDA',
                backgroundColor: isActive ? 'transparent' : '#F3EDE6',
              }}
            >
              {isActive && (
                <motion.span
                  layoutId={reduceMotion ? undefined : 'hm-goal-active-bg'}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute inset-0 rounded-[17px] bg-[#501C2B]"
                  aria-hidden="true"
                />
              )}
              <div className="relative z-1 flex items-center justify-between">
                <span className={isActive ? 'text-[#E9D5BE]' : 'text-[#501C2B]'}>
                  {ICON_BY_AREA_ID[area.id] || <Compass className="h-[18px] w-[18px]" aria-hidden="true" />}
                </span>
                <ArrowRight
                  className={`h-3.5 w-3.5 ${isActive ? 'text-[#E9D5BE]' : 'text-[#615D60]'}`}
                  aria-hidden="true"
                />
              </div>
              <div className="relative z-1">
                <p
                  className={`font-display text-[14.5px] font-bold leading-snug ${
                    isActive ? 'text-[#FAF7F2]' : 'text-[#201E20]'
                  }`}
                >
                  {area.shortLabel}
                </p>
                {!loading && matchCount > 0 && (
                  <p
                    className={`mt-0.5 text-[12px] tabular-nums ${
                      isActive ? 'text-[#E8CDD0]' : 'text-[#615D60]'
                    }`}
                  >
                    {matchCount} {matchCount === 1 ? 'mentor' : 'mentors'}
                  </p>
                )}
              </div>
            </button>
          )
        })}
      </div>
    </section>
  )
}
