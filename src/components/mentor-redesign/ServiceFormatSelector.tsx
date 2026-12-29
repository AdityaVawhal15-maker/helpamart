import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowUpRight, Calendar, Clock, FileCheck2, MessagesSquare, Route } from 'lucide-react'
import { calculateRevenueSplit, formatInr } from '@/lib/revenue'

export interface ServiceFormatTemplate {
  id: string
  num: string
  groupLabel: string
  serviceTitle: string
  summary: string
  durationMinutes: number
  samplePriceCents: number
  format: 'online'
}

export const MENTOR_FORMAT_GROUPS: readonly ServiceFormatTemplate[] = [
  {
    id: 'personal-guidance',
    num: '01',
    groupLabel: 'Personal guidance',
    serviceTitle: '1:1 Mentorship Conversation',
    summary:
      'An open, focused conversation for learners navigating a pivotal decision, transition, or next move.',
    durationMinutes: 45,
    samplePriceCents: 29900,
    format: 'online',
  },
  {
    id: 'reviews-feedback',
    num: '02',
    groupLabel: 'Reviews and feedback',
    serviceTitle: 'Portfolio or Resume Review',
    summary:
      'Structured critique on a learner’s CV, portfolio case study, or project work so they improve with clarity.',
    durationMinutes: 30,
    samplePriceCents: 19900,
    format: 'online',
  },
  {
    id: 'interview-prep',
    num: '03',
    groupLabel: 'Interview preparation',
    serviceTitle: 'Mock Interview & Feedback',
    summary:
      'Realistic role simulation followed by honest, encouraging notes on structure, pacing, and depth.',
    durationMinutes: 60,
    samplePriceCents: 49900,
    format: 'online',
  },
  {
    id: 'career-strategy',
    num: '04',
    groupLabel: 'Career and project strategy',
    serviceTitle: 'Strategy & Idea Sounding Board',
    summary:
      'Pressure-test early venture assumptions, research plans, or career roadmaps with pragmatic milestones.',
    durationMinutes: 45,
    samplePriceCents: 39900,
    format: 'online',
  },
] as const

function FormatVisual({ id }: { id: string }) {
  if (id === 'personal-guidance') {
    return (
      <div className="rounded-2xl border border-[#E6DFDA] bg-[#FAF7F2] p-5 space-y-3">
        <div className="flex items-center justify-between text-[12px] text-[#615D60]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#501C2B]">
            <Calendar className="h-4 w-4" aria-hidden="true" />
            Google Meet Invitation
          </span>
          <span>1:1 Private Room</span>
        </div>
        <div className="rounded-xl bg-[#FFFFFF] border border-[#E6DFDA] p-4 space-y-2">
          <p className="font-display font-bold text-[16px] text-[#201E20]">
            Career Clarity Check-in
          </p>
          <p className="text-[13.5px] text-[#615D60]">
            Agenda shared before the call so every minute stays relevant.
          </p>
        </div>
      </div>
    )
  }

  if (id === 'reviews-feedback') {
    return (
      <div className="rounded-2xl border border-[#E6DFDA] bg-[#FAF7F2] p-5 space-y-3">
        <div className="flex items-center justify-between text-[12px] text-[#615D60]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#501C2B]">
            <FileCheck2 className="h-4 w-4" aria-hidden="true" />
            Portfolio &amp; Resume Notes
          </span>
          <span>Live Critique</span>
        </div>
        <div className="rounded-xl bg-[#FFFFFF] border border-[#E6DFDA] p-4 space-y-2.5">
          <div className="flex items-center justify-between text-[13px]">
            <span className="font-medium text-[#201E20]">Project Impact Summary</span>
            <span className="rounded-md bg-[#E8CDD0] px-2 py-0.5 text-[11px] font-bold text-[#501C2B]">
              Refined
            </span>
          </div>
          <div className="h-2 w-4/5 rounded-full bg-[#F3EDE6]" />
          <div className="h-2 w-2/3 rounded-full bg-[#F3EDE6]" />
        </div>
      </div>
    )
  }

  if (id === 'interview-prep') {
    return (
      <div className="rounded-2xl border border-[#E6DFDA] bg-[#FAF7F2] p-5 space-y-3">
        <div className="flex items-center justify-between text-[12px] text-[#615D60]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#501C2B]">
            <MessagesSquare className="h-4 w-4" aria-hidden="true" />
            Structured Practice Flow
          </span>
          <span>60 Min Simulation</span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-[#FFFFFF] border border-[#E6DFDA] p-3">
            <p className="text-[11px] font-semibold uppercase text-[#615D60]">Min 01–40</p>
            <p className="text-[13px] font-bold text-[#201E20] mt-1">Scenario &amp; Depth</p>
          </div>
          <div className="rounded-xl bg-[#501C2B] text-[#FAF7F2] p-3">
            <p className="text-[11px] font-semibold uppercase text-[#E9D5BE]">Min 40–60</p>
            <p className="text-[13px] font-bold mt-1">Rubric Feedback</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-2xl border border-[#E6DFDA] bg-[#FAF7F2] p-5 space-y-3">
      <div className="flex items-center justify-between text-[12px] text-[#615D60]">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#501C2B]">
          <Route className="h-4 w-4" aria-hidden="true" />
          90-Day Milestone Roadmap
        </span>
        <span>Action Plan</span>
      </div>
      <div className="rounded-xl bg-[#FFFFFF] border border-[#E6DFDA] p-4 flex items-center justify-between gap-2 text-[12.5px] font-semibold text-[#201E20]">
        <span className="rounded-lg bg-[#F3EDE6] px-2.5 py-1.5">Validate Focus</span>
        <span className="text-[#722F42]">→</span>
        <span className="rounded-lg bg-[#F3EDE6] px-2.5 py-1.5">Build Proof</span>
        <span className="text-[#722F42]">→</span>
        <span className="rounded-lg bg-[#501C2B] text-[#FAF7F2] px-2.5 py-1.5">Ship</span>
      </div>
    </div>
  )
}

export function ServiceFormatSelector({
  onSelectFormat,
}: {
  onSelectFormat: (template: ServiceFormatTemplate) => void
}) {
  const reduceMotion = useReducedMotion()
  const [selectedId, setSelectedId] = useState<string>(MENTOR_FORMAT_GROUPS[0].id)

  const current =
    MENTOR_FORMAT_GROUPS.find(item => item.id === selectedId) ?? MENTOR_FORMAT_GROUPS[0]
  const split = calculateRevenueSplit(current.samplePriceCents)

  return (
    <section
      aria-labelledby="how-would-you-help-heading"
      className="hm-ed-scope bg-[#FAF7F2] py-16 sm:py-20 lg:py-24 border-b border-[#E6DFDA]"
    >
      <div className="mx-auto max-w-[1320px] px-4 sm:px-7 lg:px-12 xl:px-16">
        <div className="max-w-2xl mb-10 lg:mb-12">
          <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#722F42] mb-2.5">
            SESSION FORMATS
          </p>
          <h2 id="how-would-you-help-heading" className="hm-ed-section-title text-[#201E20]">
            How would you like to help?
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Typographic Selector */}
          <div className="lg:col-span-5 divide-y divide-[#E6DFDA] border-y border-[#E6DFDA]">
            {MENTOR_FORMAT_GROUPS.map(group => {
              const isSelected = group.id === current.id
              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => setSelectedId(group.id)}
                  aria-pressed={isSelected}
                  className="relative flex w-full items-center justify-between gap-4 py-5 px-3 text-left transition-colors cursor-pointer group"
                >
                  {isSelected && (
                    <motion.span
                      layoutId={reduceMotion ? undefined : 'hm-format-bar'}
                      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute left-0 top-3 bottom-3 w-[3px] rounded-full bg-[#501C2B]"
                      aria-hidden="true"
                    />
                  )}
                  <div className="pl-3">
                    <span className="text-[12px] font-bold tracking-[0.08em] text-[#722F42] block mb-1">
                      {group.num}
                    </span>
                    <span
                      className={`font-display text-[20px] sm:text-[22px] font-bold transition-colors ${
                        isSelected ? 'text-[#501C2B]' : 'text-[#201E20] group-hover:text-[#722F42]'
                      }`}
                    >
                      {group.groupLabel}
                    </span>
                  </div>
                  <ArrowUpRight
                    className={`h-5 w-5 shrink-0 transition-transform ${
                      isSelected ? 'text-[#501C2B] translate-x-0.5 -translate-y-0.5' : 'text-[#615D60]'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              )
            })}
          </div>

          {/* Right Live Preview Stage */}
          <div className="lg:col-span-7">
            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="rounded-[24px] border border-[#E6DFDA] bg-[#FFFFFF] p-6 sm:p-8 shadow-[0_12px_36px_rgba(32,30,32,0.05)] space-y-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#722F42]">
                      {current.num} · {current.groupLabel}
                    </p>
                    <h3 className="hm-ed-display mt-1.5 text-[24px] font-bold text-[#201E20]">
                      {current.serviceTitle}
                    </h3>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#F3EDE6] border border-[#E6DFDA] px-3 py-1.5 text-[13px] font-semibold text-[#201E20] tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-[#501C2B]" aria-hidden="true" />
                    {current.durationMinutes} min · Online
                  </span>
                </div>

                <p className="text-[16px] leading-[1.6] text-[#615D60]">{current.summary}</p>

                <FormatVisual id={current.id} />

                <div className="pt-4 border-t border-[#E6DFDA] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="text-[14px] text-[#615D60]">
                    Example fee:{' '}
                    <strong className="font-display text-[#201E20] tabular-nums">
                      {formatInr(split.priceCents)}
                    </strong>{' '}
                    · Your 70% share:{' '}
                    <strong className="font-display text-[#501C2B] tabular-nums">
                      {formatInr(split.mentorShareCents, { showZeroDecimals: true })}
                    </strong>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectFormat(current)}
                    className="hm-ed-btn-primary shrink-0"
                  >
                    <span>Start with this format</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  )
}
