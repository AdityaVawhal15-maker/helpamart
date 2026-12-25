import type { RefObject } from 'react'
import type { MentorEffectGoal } from './mentorEffectData'

export type InspectableDoc = 'plan' | 'resume' | 'question' | 'portfolio' | 'feedback'

interface WorkspacePapersProps {
  goal: MentorEffectGoal
  swapping: boolean
  activeDoc: InspectableDoc | null
  onInspect: (doc: InspectableDoc) => void
  stageRef: RefObject<HTMLDivElement | null>
}

function PortfolioArtwork({ kind }: { kind: MentorEffectGoal['portfolio']['kind'] }) {
  if (kind === 'teardown') {
    return (
      <svg viewBox="0 0 180 86" className="w-full h-auto block" aria-hidden="true">
        <rect width="180" height="86" rx="4" fill="#ECE9F6" />
        <rect x="12" y="14" width="44" height="58" rx="3" fill="#FFFEFA" stroke="#263D31" strokeOpacity="0.18" />
        <rect x="18" y="22" width="24" height="4" rx="2" fill="#263D31" fillOpacity="0.7" />
        <rect x="18" y="31" width="32" height="3" rx="1.5" fill="#A5B49A" />
        <rect x="18" y="38" width="28" height="3" rx="1.5" fill="#A5B49A" fillOpacity="0.6" />
        <rect x="18" y="48" width="30" height="14" rx="2" fill="#DDE9D8" />
        <path d="M60 43 C67 43, 66 28, 74 28" fill="none" stroke="#263D31" strokeWidth="1.4" strokeLinecap="round" />
        <rect x="76" y="14" width="44" height="58" rx="3" fill="#FFFEFA" stroke="#263D31" strokeOpacity="0.22" />
        <rect x="82" y="22" width="28" height="4" rx="2" fill="#263D31" />
        <rect x="82" y="31" width="32" height="10" rx="2" fill="#C8EF83" fillOpacity="0.65" />
        <rect x="82" y="46" width="32" height="3" rx="1.5" fill="#A5B49A" />
        <rect x="82" y="53" width="22" height="3" rx="1.5" fill="#A5B49A" fillOpacity="0.65" />
        <path d="M124 43 L134 43" fill="none" stroke="#263D31" strokeWidth="1.4" strokeLinecap="round" />
        <rect x="136" y="24" width="32" height="38" rx="3" fill="#263D31" />
        <circle cx="152" cy="40" r="6" fill="#C8EF83" />
        <rect x="143" y="51" width="18" height="3" rx="1.5" fill="#FFFEFA" fillOpacity="0.78" />
      </svg>
    )
  }

  if (kind === 'rag') {
    return (
      <svg viewBox="0 0 180 86" className="w-full h-auto block" aria-hidden="true">
        <rect width="180" height="86" rx="4" fill="#E3EEE0" />
        <rect x="12" y="14" width="60" height="58" rx="3" fill="#FFFEFA" stroke="#263D31" strokeOpacity="0.16" />
        <line x1="20" y1="27" x2="54" y2="27" stroke="#263D31" strokeWidth="2.5" strokeLinecap="round" strokeOpacity="0.75" />
        <line x1="20" y1="36" x2="62" y2="36" stroke="#A5B49A" strokeWidth="2" strokeLinecap="round" />
        <line x1="20" y1="44" x2="58" y2="44" stroke="#A5B49A" strokeWidth="2" strokeLinecap="round" />
        <rect x="20" y="52" width="42" height="11" rx="2" fill="#C8EF83" fillOpacity="0.58" />
        <path d="M76 43 C84 43, 86 30, 96 30" fill="none" stroke="#263D31" strokeWidth="1.35" strokeDasharray="3 3" />
        <path d="M76 43 C84 43, 86 56, 96 56" fill="none" stroke="#263D31" strokeWidth="1.35" />
        <rect x="98" y="16" width="70" height="54" rx="3" fill="#191B18" />
        <rect x="106" y="25" width="38" height="3.5" rx="1.7" fill="#C8EF83" />
        <rect x="106" y="34" width="52" height="2.8" rx="1.4" fill="#FFFEFA" fillOpacity="0.55" />
        <rect x="106" y="41" width="44" height="2.8" rx="1.4" fill="#FFFEFA" fillOpacity="0.38" />
        <path d="M106 59 L120 53 L134 56 L149 48 L160 50" fill="none" stroke="#C8EF83" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 180 86" className="w-full h-auto block" aria-hidden="true">
      <rect width="180" height="86" rx="4" fill="#F0EBDE" />
      <rect x="14" y="12" width="152" height="62" rx="3" fill="#FFFEFA" stroke="#263D31" strokeOpacity="0.16" />
      <rect x="14" y="12" width="152" height="14" rx="3" fill="#263D31" />
      <circle cx="24" cy="19" r="2.2" fill="#C8EF83" />
      <rect x="31" y="17.5" width="36" height="3" rx="1.5" fill="#FFFEFA" fillOpacity="0.65" />
      <rect x="22" y="33" width="66" height="6" rx="2" fill="#ECE1CC" />
      <rect x="22" y="45" width="42" height="20" rx="2" fill="#DDE9D8" />
      <rect x="70" y="45" width="42" height="20" rx="2" fill="#DDD9EF" />
      <rect x="118" y="45" width="40" height="20" rx="2" fill="#F5F3EB" stroke="#263D31" strokeOpacity="0.14" />
      <rect x="28" y="52" width="24" height="3" rx="1.5" fill="#263D31" fillOpacity="0.7" />
      <rect x="76" y="52" width="24" height="3" rx="1.5" fill="#263D31" fillOpacity="0.6" />
      <rect x="124" y="52" width="20" height="3" rx="1.5" fill="#565B53" fillOpacity="0.65" />
    </svg>
  )
}

export function WorkspacePapers({
  goal,
  swapping,
  activeDoc,
  onInspect,
  stageRef,
}: WorkspacePapersProps) {
  return (
    <div ref={stageRef} className="me-stage" aria-label="Interactive editorial desk showing how mentorship turns scattered notes into a structured plan">
      {/* Grounding soft shadow */}
      <div className="me-desk-glow" aria-hidden="true" />

      {/* ─── OBJECT A: STUDENT RESUME ───────────────────────────── */}
      <div className="me-layer me-pos-resume" data-me-layer="resume">
        <div className="me-tilt" data-me-depth="0.9">
          <button
            type="button"
            onClick={() => onInspect('resume')}
            aria-label={`Inspect sample resume: ${goal.resume.name}`}
            aria-pressed={activeDoc === 'resume'}
            className="me-paper p-3.5 sm:p-4 lg:p-5"
          >
            <div className="me-swap" data-swapping={swapping ? 'true' : 'false'}>
              <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#191B18]/12">
                <div>
                  <p className="text-[11px] sm:text-xs font-bold tracking-[-0.01em] text-[#191B18] leading-tight">
                    {goal.resume.name}
                  </p>
                  <p className="mt-0.5 text-[9.5px] sm:text-[10.5px] text-[#565B53] leading-tight">
                    {goal.resume.subtitle}
                  </p>
                </div>
                <span className="text-[8.5px] uppercase tracking-[0.12em] font-semibold text-[#565B53] shrink-0">
                  Resume
                </span>
              </div>

              <div className="mt-2.5 space-y-2">
                {/* Highlighted project line targeted by mentor pencil stroke */}
                <div className="relative rounded-[4px] bg-[#DDE9D8]/55 px-2 py-1.5 border border-[#263D31]/12">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-[10px] sm:text-[11px] font-semibold text-[#191B18] leading-snug">
                      {goal.resume.highlightLabel}
                    </p>
                    <span className="hidden sm:inline font-serif italic text-[11px] text-[#263D31] leading-none">
                      {goal.resume.marginNote}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[9px] sm:text-[9.5px] text-[#565B53] leading-snug">
                    {goal.resume.highlightMeta}
                  </p>
                  {/* Hand-drawn highlight line */}
                  <svg
                    viewBox="0 0 180 10"
                    className="mt-0.5 w-full h-[7px] block overflow-visible"
                    aria-hidden="true"
                  >
                    <path
                      data-me-draw="resume-highlight"
                      d="M2 6 C 46 2, 118 8, 178 4"
                      fill="none"
                      stroke="#263D31"
                      strokeWidth="1.65"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>

                {/* Experience line */}
                <div className="flex items-center gap-2 px-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#A5B49A] shrink-0" aria-hidden="true" />
                  <p className="text-[9px] sm:text-[10px] text-[#565B53] truncate">
                    {goal.resume.experienceLine}
                  </p>
                </div>

                {/* Muted skill indicators */}
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {goal.resume.skills.map(skill => (
                    <span
                      key={skill}
                      className="inline-flex items-center px-1.5 py-0.5 rounded-[3px] bg-[#F2F0E7] text-[8.5px] sm:text-[9px] font-medium text-[#565B53]"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* ─── OBJECT B: QUESTION NOTE ────────────────────────────── */}
      <div className="me-layer me-pos-question" data-me-layer="question">
        <div className="me-tilt" data-me-depth="1.15">
          <button
            type="button"
            onClick={() => onInspect('question')}
            aria-label={`Inspect question note: ${goal.question}`}
            aria-pressed={activeDoc === 'question'}
            className="me-paper me-paper-sand me-ruled p-3.5 sm:p-4 lg:p-5"
          >
            <div className="me-swap" data-swapping={swapping ? 'true' : 'false'}>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-[8.5px] sm:text-[9px] font-semibold uppercase tracking-[0.14em] text-[#263D31]">
                  {goal.questionTag}
                </span>
                <span className="h-1.5 w-1.5 rounded-full bg-[#263D31]/40" aria-hidden="true" />
              </div>
              <p className="font-serif italic text-[17px] sm:text-[20px] lg:text-[23px] leading-[1.14] text-[#191B18]">
                “{goal.question}”
              </p>
              <svg
                viewBox="0 0 180 12"
                className="mt-1.5 w-[88%] h-[9px] block overflow-visible"
                aria-hidden="true"
              >
                <path
                  data-me-draw="question-underline"
                  d="M2 7 C 52 3, 122 10, 178 5"
                  fill="none"
                  stroke="#263D31"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </button>
        </div>
      </div>

      {/* ─── OBJECT D: PORTFOLIO PREVIEW ────────────────────────── */}
      <div className="me-layer me-pos-portfolio" data-me-layer="portfolio">
        <div className="me-tilt" data-me-depth="0.8">
          <button
            type="button"
            onClick={() => onInspect('portfolio')}
            aria-label={`Inspect sample portfolio item: ${goal.portfolio.title}`}
            aria-pressed={activeDoc === 'portfolio'}
            className="me-paper p-2.5 sm:p-3 lg:p-3.5"
          >
            <div className="me-swap" data-swapping={swapping ? 'true' : 'false'}>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-[8.5px] font-semibold uppercase tracking-[0.12em] text-[#565B53]">
                  {goal.portfolio.tag}
                </span>
                <span className="text-[8.5px] font-semibold text-[#263D31]">
                  {goal.portfolio.status}
                </span>
              </div>
              <div className="overflow-hidden rounded-[3px] border border-[#191B18]/8">
                <PortfolioArtwork kind={goal.portfolio.kind} />
              </div>
              <p className="mt-2 text-[10.5px] sm:text-[11.5px] font-semibold text-[#191B18] leading-tight">
                {goal.portfolio.title}
              </p>
              <p className="mt-0.5 text-[9px] sm:text-[9.5px] text-[#565B53] leading-snug">
                {goal.portfolio.caption}
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* ─── OBJECT C: MENTOR FEEDBACK NOTE + FLOWING ARROW ─────── */}
      <div className="me-layer me-pos-feedback" data-me-layer="feedback">
        <div className="me-tilt" data-me-depth="1.25">
          <div className="relative">
            {/* Flowing hand-drawn SVG arrow pointing upward toward resume project */}
            <svg
              viewBox="0 0 120 68"
              className="hidden sm:block absolute -top-14 left-[20%] w-[96px] h-[56px] pointer-events-none overflow-visible"
              aria-hidden="true"
            >
              <path
                data-me-draw="feedback-arrow"
                d="M16 62 C 12 30, 50 18, 92 8"
                fill="none"
                stroke="#263D31"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
              <path
                data-me-draw="feedback-arrowhead"
                d="M81 3 L94 7.5 L85 16.5"
                fill="none"
                stroke="#263D31"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <button
              type="button"
              onClick={() => onInspect('feedback')}
              aria-label={`Inspect mentor note: ${goal.mentorFeedback}`}
              aria-pressed={activeDoc === 'feedback'}
              className="me-paper me-paper-sage p-3 sm:p-3.5 lg:p-4"
            >
              <div className="me-swap" data-swapping={swapping ? 'true' : 'false'}>
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="h-2 w-2 rounded-full bg-[#C8EF83] border border-[#263D31]/35 shrink-0" aria-hidden="true" />
                  <span className="text-[8.5px] sm:text-[9px] font-semibold uppercase tracking-[0.14em] text-[#263D31]">
                    {goal.mentorRole}
                  </span>
                </div>
                <p className="font-serif italic text-[14.5px] sm:text-[17px] lg:text-[19px] leading-[1.18] text-[#191B18]">
                  “{goal.mentorFeedback}”
                </p>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* ─── OBJECT E: ACTION PLAN (CENTERPIECE DOCUMENT) ───────── */}
      <div className="me-layer me-pos-plan" data-me-layer="plan">
        <div className="me-tilt" data-me-depth="0.55">
          <button
            type="button"
            onClick={() => onInspect('plan')}
            aria-label={`Inspect sample action plan: ${goal.plan.title}`}
            aria-pressed={activeDoc === 'plan'}
            className="me-paper me-paper-plan p-4 sm:p-5 lg:p-6"
          >
            <div className="me-swap" data-swapping={swapping ? 'true' : 'false'}>
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#191B18]/12">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] bg-[#191B18] text-[7.5px] font-bold tracking-tight text-[#C8EF83]">
                    HM
                  </span>
                  <span className="text-[8.5px] sm:text-[9.5px] font-semibold uppercase tracking-[0.13em] text-[#565B53] truncate pr-9">
                    {goal.plan.subtitle}
                  </span>
                </div>
              </div>

              <h3 className="mt-2.5 sm:mt-3 font-display text-[17px] sm:text-[21px] lg:text-[24px] font-bold tracking-[-0.03em] text-[#191B18] leading-tight">
                {goal.plan.title}
              </h3>

              <ol className="mt-2.5 sm:mt-3.5 space-y-1.5 sm:space-y-2 list-none p-0 m-0">
                {goal.plan.steps.map((step, idx) => (
                  <li
                    key={step.num}
                    className="flex items-center gap-2 sm:gap-2.5 pb-1.5 border-b border-[#191B18]/7 last:border-b-0 last:pb-0"
                  >
                    <span
                      className="relative flex h-3.5 w-3.5 sm:h-4 sm:w-4 items-center justify-center rounded-[3px] border border-[#263D31]/38 bg-[#FFFEFA] shrink-0"
                      aria-hidden="true"
                    >
                      {idx === 0 && (
                        <svg viewBox="0 0 14 14" className="h-3 w-3 overflow-visible">
                          <path
                            data-me-draw="plan-check"
                            d="M2.5 7.4 L5.7 10.4 L11.5 3.6"
                            fill="none"
                            stroke="#263D31"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      )}
                    </span>
                    <span className="text-[9px] sm:text-[10px] font-semibold tabular-nums text-[#565B53] w-4 shrink-0">
                      {step.num}
                    </span>
                    <span className="text-[10px] sm:text-[11.5px] lg:text-[12.5px] font-medium text-[#191B18] leading-snug">
                      {step.text}
                    </span>
                  </li>
                ))}
              </ol>

              <div className="mt-2.5 sm:mt-3 flex items-center justify-between gap-2">
                <p className="text-[8.5px] sm:text-[9.5px] text-[#565B53] leading-snug">
                  Illustrative sample plan · Click to inspect
                </p>
                <span className="text-[7.5px] font-semibold uppercase tracking-[0.1em] text-[#263D31] bg-[#DDE9D8]/85 px-1.5 py-0.5 rounded-[3px] shrink-0">
                  Sample
                </span>
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* ─── OBJECT F: SIGNATURE LIME BOOKMARK ──────────────────── */}
      <div className="me-layer me-pos-bookmark" data-me-layer="bookmark" aria-hidden="true">
        <div className="me-tilt" data-me-depth="1.05">
          <div className="me-bookmark-body">
            <span className="font-display text-[9px] sm:text-[10px] font-extrabold tracking-[-0.04em] text-[#191B18]">
              HM
            </span>
            <span className="mt-2 w-[1px] h-7 sm:h-10 bg-[#263D31]/22 rounded-full" />
          </div>
        </div>
      </div>
    </div>
  )
}
