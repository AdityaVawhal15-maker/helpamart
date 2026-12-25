import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowUpRight, X } from 'lucide-react'
import {
  MENTOR_EFFECT_GOALS,
  type MentorEffectGoalId,
} from './mentorEffectData'
import { WorkspacePapers, type InspectableDoc } from './WorkspacePapers'
import './mentor-effect.css'

gsap.registerPlugin(ScrollTrigger)

function prepareStroke(el: SVGPathElement | null): number {
  if (!el) return 0
  const length = el.getTotalLength()
  gsap.set(el, { strokeDasharray: length, strokeDashoffset: length, opacity: 0 })
  return length
}

export function MentorEffectSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const stickyRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const sageWashRef = useRef<HTMLDivElement>(null)
  const progressFillRef = useRef<HTMLDivElement>(null)
  const progressLabelRef = useRef<HTMLSpanElement>(null)
  const headingUnderlineRef = useRef<SVGPathElement>(null)
  const ctaArrowRef = useRef<HTMLSpanElement>(null)
  const selectorRef = useRef<HTMLDivElement>(null)
  const selectorBtnsRef = useRef<Record<string, HTMLButtonElement | null>>({})
  const exampleBtnRef = useRef<HTMLButtonElement>(null)
  const closeInspectRef = useRef<HTMLButtonElement>(null)

  const [goalId, setGoalId] = useState<MentorEffectGoalId>('internship')
  const [swapping, setSwapping] = useState(false)
  const [activeDoc, setActiveDoc] = useState<InspectableDoc | null>(null)
  const [underlineStyle, setUnderlineStyle] = useState<{ left: number; width: number }>({
    left: 0,
    width: 0,
  })

  const activeGoal =
    MENTOR_EFFECT_GOALS.find(g => g.id === goalId) ?? MENTOR_EFFECT_GOALS[0]

  // Measure sliding underline for the 3-option goal selector
  useLayoutEffect(() => {
    const updateUnderline = () => {
      const container = selectorRef.current
      const btn = selectorBtnsRef.current[goalId]
      if (!container || !btn) return
      setUnderlineStyle({
        left: btn.offsetLeft,
        width: btn.offsetWidth,
      })
    }
    updateUnderline()
    const ro = new ResizeObserver(updateUnderline)
    if (selectorRef.current) ro.observe(selectorRef.current)
    return () => ro.disconnect()
  }, [goalId])

  // Escape key & focus return for in-place document inspection dialog
  useEffect(() => {
    if (!activeDoc) return
    closeInspectRef.current?.focus()
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveDoc(null)
        exampleBtnRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeDoc])

  function handleSelectGoal(nextId: MentorEffectGoalId) {
    if (nextId === goalId) return
    setSwapping(true)
    window.setTimeout(() => {
      setGoalId(nextId)
      window.setTimeout(() => setSwapping(false), 60)
    }, 110)
  }

  // Real GSAP + ScrollTrigger scrubbed timeline (desktop pinned + mobile natural scroll)
  useLayoutEffect(() => {
    const section = sectionRef.current
    const track = trackRef.current
    const sticky = stickyRef.current
    const stage = stageRef.current
    if (!section || !track || !sticky || !stage) return

    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(stage)
      const resume = q('[data-me-layer="resume"]')[0] as HTMLElement | undefined
      const question = q('[data-me-layer="question"]')[0] as HTMLElement | undefined
      const portfolio = q('[data-me-layer="portfolio"]')[0] as HTMLElement | undefined
      const feedback = q('[data-me-layer="feedback"]')[0] as HTMLElement | undefined
      const plan = q('[data-me-layer="plan"]')[0] as HTMLElement | undefined
      const bookmark = q('[data-me-layer="bookmark"]')[0] as HTMLElement | undefined

      const questionUnderline = stage.querySelector<SVGPathElement>('[data-me-draw="question-underline"]') ?? undefined
      const resumeHighlight = stage.querySelector<SVGPathElement>('[data-me-draw="resume-highlight"]') ?? undefined
      const feedbackArrow = stage.querySelector<SVGPathElement>('[data-me-draw="feedback-arrow"]') ?? undefined
      const feedbackArrowhead = stage.querySelector<SVGPathElement>('[data-me-draw="feedback-arrowhead"]') ?? undefined
      const planCheck = stage.querySelector<SVGPathElement>('[data-me-draw="plan-check"]') ?? undefined
      const headingUnderline = headingUnderlineRef.current
      const sageWash = sageWashRef.current
      const progressFill = progressFillRef.current
      const progressLabel = progressLabelRef.current
      const ctaArrow = ctaArrowRef.current

      const setFinalStatic = () => {
        if (resume) gsap.set(resume, { x: -16, y: 20, rotateZ: -4, rotateX: 0, rotateY: 4, scale: 0.91, opacity: 0.94 })
        if (question) gsap.set(question, { x: -8, y: -12, rotateZ: -3, rotateX: 0, rotateY: 2, scale: 0.84, opacity: 0.92 })
        if (portfolio) gsap.set(portfolio, { x: 14, y: 12, rotateZ: 3.5, rotateX: 0, rotateY: -4, scale: 0.88, opacity: 0.95 })
        if (feedback) gsap.set(feedback, { x: -10, y: 10, rotateZ: -1.5, rotateX: 0, rotateY: 2, scale: 0.94, opacity: 1 })
        if (plan) gsap.set(plan, { x: 0, y: 0, rotateZ: 0, rotateX: 0, rotateY: 0, scale: 1.04, opacity: 1 })
        if (bookmark) gsap.set(bookmark, { x: 0, y: 0, rotateZ: 0, opacity: 1 })
        if (sageWash) gsap.set(sageWash, { opacity: 0.85 })
        if (progressFill) gsap.set(progressFill, { scaleX: 1 })
        if (progressLabel) progressLabel.textContent = 'Plan ready'
        for (const p of [questionUnderline, resumeHighlight, feedbackArrow, feedbackArrowhead, planCheck, headingUnderline]) {
          if (p) {
            const len = p.getTotalLength()
            gsap.set(p, { strokeDasharray: len, strokeDashoffset: 0, opacity: 1 })
          }
        }
      }

      const mm = gsap.matchMedia()

      // Reduced motion: show polished final state with full interactivity
      mm.add('(prefers-reduced-motion: reduce)', () => {
        setFinalStatic()
      })

      // Desktop: compact sticky editorial workspace with true scrubbed 0–100% timeline
      mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
        prepareStroke(questionUnderline || null)
        prepareStroke(resumeHighlight || null)
        prepareStroke(feedbackArrow || null)
        prepareStroke(feedbackArrowhead || null)
        prepareStroke(planCheck || null)
        prepareStroke(headingUnderline || null)

        // 0% — Scattered Thoughts (opaque physical paper, every sheet legible & balanced)
        gsap.set(resume || [], { x: -16, y: 18, rotateZ: -8.5, rotateX: 5, rotateY: 6, scale: 0.94, opacity: 1 })
        gsap.set(question || [], { x: -24, y: -6, rotateZ: -6, rotateX: 4, rotateY: -3, scale: 0.98, opacity: 1 })
        gsap.set(portfolio || [], { x: 24, y: -8, rotateZ: 7.5, rotateX: 4, rotateY: -7, scale: 0.92, opacity: 1 })
        gsap.set(feedback || [], { x: -12, y: 26, rotateZ: -5, rotateX: 3, rotateY: 3, scale: 0.94, opacity: 0.35 })
        gsap.set(plan || [], { x: 34, y: 44, rotateZ: 5.5, rotateX: 7, rotateY: -5, scale: 0.87, opacity: 1 })
        gsap.set(bookmark || [], { x: 0, y: -44, rotateZ: 5, opacity: 0 })
        gsap.set(sageWash || [], { opacity: 0 })
        gsap.set(progressFill || [], { scaleX: 0 })
        gsap.set(ctaArrow || [], { x: 0, y: 0 })

        const tl = gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: track,
            start: 'top 72px',
            end: () => `bottom ${72 + sticky.offsetHeight}px`,
            scrub: 0.45,
            invalidateOnRefresh: true,
            onUpdate: self => {
              if (!progressLabel) return
              const p = self.progress
              if (p < 0.22) progressLabel.textContent = 'Scattered thoughts'
              else if (p < 0.48) progressLabel.textContent = 'Mentor review'
              else if (p < 0.78) progressLabel.textContent = 'Connecting the dots'
              else progressLabel.textContent = 'Plan ready'
            },
          },
        })

        // Progress bar synced continuously
        if (progressFill) tl.to(progressFill, { scaleX: 1, duration: 1 }, 0)

        // 0% → 25%: gentle settling and question underline begins
        if (questionUnderline) {
          tl.to(questionUnderline, { opacity: 1, duration: 0.03 }, 0.04)
          tl.to(questionUnderline, { strokeDashoffset: 0, duration: 0.22 }, 0.04)
        }

        // 20% → 45%: Mentor Input — resume straightens, question lifts, feedback & arrow draw in, sage tint blooms
        if (question) tl.to(question, { x: -16, y: -14, rotateZ: -2.5, rotateX: 2, rotateY: -1, scale: 0.94, duration: 0.28 }, 0.18)
        if (resume) tl.to(resume, { x: -18, y: -6, rotateZ: -3, rotateX: 2, rotateY: 2, scale: 0.99, opacity: 1, duration: 0.28 }, 0.18)
        if (feedback) tl.to(feedback, { x: 2, y: -6, rotateZ: -1.8, rotateX: 1, rotateY: 2, scale: 0.99, opacity: 1, duration: 0.22 }, 0.18)
        if (feedbackArrow) {
          tl.to(feedbackArrow, { opacity: 1, duration: 0.02 }, 0.24)
          tl.to(feedbackArrow, { strokeDashoffset: 0, duration: 0.2 }, 0.24)
        }
        if (feedbackArrowhead) {
          tl.to(feedbackArrowhead, { opacity: 1, duration: 0.02 }, 0.4)
          tl.to(feedbackArrowhead, { strokeDashoffset: 0, duration: 0.07 }, 0.4)
        }
        if (resumeHighlight) {
          tl.to(resumeHighlight, { opacity: 1, duration: 0.02 }, 0.26)
          tl.to(resumeHighlight, { strokeDashoffset: 0, duration: 0.2 }, 0.26)
        }
        if (sageWash) tl.to(sageWash, { opacity: 0.92, duration: 0.35 }, 0.2)

        // 45% → 75%: Everything Connects — portfolio & resume tuck beside plan, plan comes forward
        if (portfolio) tl.to(portfolio, { x: 10, y: -16, rotateZ: 3.5, rotateX: 1, rotateY: -3, scale: 0.92, duration: 0.3 }, 0.45)
        if (resume) tl.to(resume, { x: -34, y: 12, rotateZ: -5.5, rotateX: 2, rotateY: 5, scale: 0.89, opacity: 1, duration: 0.3 }, 0.46)
        if (question) tl.to(question, { x: -12, y: -22, rotateZ: -3.5, rotateX: 0, rotateY: 2, scale: 0.84, opacity: 1, duration: 0.3 }, 0.46)
        if (feedback) tl.to(feedback, { x: -10, y: -14, rotateZ: -2.2, rotateX: 0, rotateY: 2, scale: 0.95, opacity: 1, duration: 0.28 }, 0.48)
        if (plan) tl.to(plan, { x: -6, y: 2, rotateZ: -0.5, rotateX: 1, rotateY: -1, scale: 1.03, opacity: 1, duration: 0.32 }, 0.44)

        // 75% → 100%: The Final Plan — bookmark slides cleanly into margin, checkmark & serif underline draw
        if (bookmark) tl.to(bookmark, { x: 0, y: 0, rotateZ: 0, opacity: 1, duration: 0.2 }, 0.76)
        if (plan) tl.to(plan, { x: -4, y: -4, rotateZ: 0, rotateX: 0, rotateY: 0, scale: 1.05, opacity: 1, duration: 0.24 }, 0.76)
        if (planCheck) {
          tl.to(planCheck, { opacity: 1, duration: 0.02 }, 0.8)
          tl.to(planCheck, { strokeDashoffset: 0, duration: 0.16 }, 0.8)
        }
        if (headingUnderline) {
          tl.to(headingUnderline, { opacity: 1, duration: 0.02 }, 0.78)
          tl.to(headingUnderline, { strokeDashoffset: 0, duration: 0.2 }, 0.78)
        }
        if (ctaArrow) tl.to(ctaArrow, { x: 3, y: -3, duration: 0.2 }, 0.8)
      })

      // Mobile / Tablet: native scroll scrub with zero long pinning
      mm.add('(max-width: 1023px) and (prefers-reduced-motion: no-preference)', () => {
        prepareStroke(questionUnderline || null)
        prepareStroke(resumeHighlight || null)
        prepareStroke(feedbackArrow || null)
        prepareStroke(feedbackArrowhead || null)
        prepareStroke(planCheck || null)
        prepareStroke(headingUnderline || null)

        gsap.set(resume || [], { x: -4, y: 12, rotateZ: -7, scale: 0.92, opacity: 1 })
        gsap.set(question || [], { x: -2, y: 0, rotateZ: -3.5, scale: 0.96, opacity: 1 })
        gsap.set(portfolio || [], { x: 6, y: 4, rotateZ: 6, scale: 0.9, opacity: 1 })
        gsap.set(feedback || [], { x: -2, y: 10, rotateZ: -3, scale: 0.94, opacity: 0.65 })
        gsap.set(plan || [], { x: 4, y: 14, rotateZ: 4, scale: 0.92, opacity: 1 })
        gsap.set(bookmark || [], { x: 0, y: -22, rotateZ: 4, opacity: 0 })
        gsap.set(sageWash || [], { opacity: 0 })

        const tl = gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: stage,
            start: 'top 86%',
            end: 'bottom 34%',
            scrub: 0.4,
            invalidateOnRefresh: true,
          },
        })

        if (questionUnderline) {
          tl.to(questionUnderline, { opacity: 1, duration: 0.04 }, 0)
          tl.to(questionUnderline, { strokeDashoffset: 0, duration: 0.25 }, 0)
        }
        if (resume) tl.to(resume, { x: -8, y: 2, rotateZ: -4, scale: 0.89, duration: 0.55 }, 0.1)
        if (question) tl.to(question, { x: -2, y: -4, rotateZ: -1.5, scale: 0.89, duration: 0.55 }, 0.12)
        if (portfolio) tl.to(portfolio, { x: 4, y: -4, rotateZ: 3, scale: 0.88, duration: 0.55 }, 0.2)
        if (feedback) tl.to(feedback, { x: 0, y: 0, rotateZ: -1.2, scale: 0.96, opacity: 1, duration: 0.4 }, 0.15)
        if (feedbackArrow) {
          tl.to(feedbackArrow, { opacity: 1, duration: 0.03 }, 0.2)
          tl.to(feedbackArrow, { strokeDashoffset: 0, duration: 0.3 }, 0.2)
        }
        if (feedbackArrowhead) {
          tl.to(feedbackArrowhead, { opacity: 1, duration: 0.03 }, 0.45)
          tl.to(feedbackArrowhead, { strokeDashoffset: 0, duration: 0.1 }, 0.45)
        }
        if (resumeHighlight) {
          tl.to(resumeHighlight, { opacity: 1, duration: 0.03 }, 0.25)
          tl.to(resumeHighlight, { strokeDashoffset: 0, duration: 0.28 }, 0.25)
        }
        if (plan) tl.to(plan, { x: -2, y: 0, rotateZ: 0, scale: 1.01, opacity: 1, duration: 0.6 }, 0.25)
        if (bookmark) tl.to(bookmark, { x: 0, y: 0, rotateZ: 0, opacity: 1, duration: 0.25 }, 0.72)
        if (planCheck) {
          tl.to(planCheck, { opacity: 1, duration: 0.03 }, 0.75)
          tl.to(planCheck, { strokeDashoffset: 0, duration: 0.2 }, 0.75)
        }
        if (headingUnderline) {
          tl.to(headingUnderline, { opacity: 1, duration: 0.03 }, 0.7)
          tl.to(headingUnderline, { strokeDashoffset: 0, duration: 0.25 }, 0.7)
        }
        if (sageWash) tl.to(sageWash, { opacity: 0.78, duration: 0.5 }, 0.15)
      })

      return () => mm.revert()
    }, section)

    // Refresh ScrollTrigger once web fonts settle or viewport resizes
    let refreshTimer = 0
    const scheduleRefresh = () => {
      window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 120)
    }
    const ro = new ResizeObserver(scheduleRefresh)
    ro.observe(section)
    document.fonts?.ready?.then(scheduleRefresh).catch(() => {})

    return () => {
      window.clearTimeout(refreshTimer)
      ro.disconnect()
      ctx.revert()
    }
  }, [])

  // Pointer parallax separated strictly onto inner `.me-tilt` wrappers
  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'mouse') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const stage = stageRef.current
    if (!stage) return
    const rect = stage.getBoundingClientRect()
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2
    const tilts = stage.querySelectorAll<HTMLElement>('.me-tilt')
    tilts.forEach(el => {
      const depth = Number(el.dataset.meDepth || '0.8')
      const tx = nx * 7 * depth
      const ty = ny * 5 * depth
      const ry = nx * 3.2 * depth
      const rx = -ny * 2.8 * depth
      el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`
    })
  }

  function handlePointerLeave() {
    const stage = stageRef.current
    if (!stage) return
    stage.querySelectorAll<HTMLElement>('.me-tilt').forEach(el => {
      el.style.transform = 'translate3d(0px, 0px, 0) rotateX(0deg) rotateY(0deg)'
    })
  }

  return (
    <section
      ref={sectionRef}
      id="mentor-effect"
      aria-labelledby="mentor-effect-heading"
      className="hm-mentor-effect"
    >
      <div className="me-track" ref={trackRef}>
        <div className="me-sticky" ref={stickyRef}>
          <div ref={sageWashRef} className="me-sage-wash" aria-hidden="true" />
          <div className="me-grain" aria-hidden="true" />

          <div className="relative z-10 mx-auto w-full max-w-[1380px] px-4 sm:px-6 lg:px-10">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center lg:gap-10">
              {/* LEFT SIDE (~42%): Editorial Copy, Goal Selector & CTA */}
              <div className="lg:col-span-5 flex flex-col items-start">
                <p className="me-eyebrow mb-4 lg:mb-5">
                  <svg width="16" height="10" viewBox="0 0 16 10" fill="none" aria-hidden="true">
                    <path
                      d="M1 8.5 C 5 2, 10 2, 15 5"
                      stroke="#263D31"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                    <circle cx="14.5" cy="5" r="2" fill="#C8EF83" stroke="#263D31" strokeWidth="1" />
                  </svg>
                  THE MENTOR EFFECT
                </p>

                <h2 id="mentor-effect-heading" className="me-heading">
                  <span className="block sm:whitespace-nowrap">Less confusion.</span>
                  <span className="me-heading-serif sm:whitespace-nowrap mt-0.5">
                    More direction.
                    <svg
                      viewBox="0 0 260 14"
                      className="block w-full h-[10px] -mt-0.5 overflow-visible"
                      aria-hidden="true"
                    >
                      <path
                        ref={headingUnderlineRef}
                        d="M3 9 C 72 3, 184 12, 257 6"
                        fill="none"
                        stroke="#A5B49A"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                    </svg>
                  </span>
                </h2>

                <p className="me-body mt-4 lg:mt-5">
                  Bring your questions. Leave with a clearer plan, practical advice and a next
                  step you can take.
                </p>

                {/* Understated 3-option Goal Selector */}
                <div className="mt-6 lg:mt-7">
                  <div
                    ref={selectorRef}
                    role="tablist"
                    aria-label="Choose a sample mentorship goal"
                    className="me-selector"
                  >
                    {MENTOR_EFFECT_GOALS.map(g => {
                      const selected = g.id === goalId
                      return (
                        <button
                          key={g.id}
                          ref={el => {
                            selectorBtnsRef.current[g.id] = el
                          }}
                          type="button"
                          role="tab"
                          aria-selected={selected}
                          onClick={() => handleSelectGoal(g.id)}
                          className="me-selector-btn"
                        >
                          {g.label}
                        </button>
                      )
                    })}
                    <span
                      className="me-selector-underline"
                      style={{
                        width: `${underlineStyle.width}px`,
                        transform: `translateX(${underlineStyle.left}px)`,
                      }}
                      aria-hidden="true"
                    />
                  </div>
                </div>

                {/* Desktop CTAs (on mobile, CTAs sit below the artwork per art direction) */}
                <div className="hidden lg:flex items-center gap-6 mt-8">
                  <Link to={activeGoal.ctaHref} className="me-cta">
                    <span className="h-2 w-2 rounded-full bg-[#C8EF83]" aria-hidden="true" />
                    <span>{activeGoal.ctaLabel}</span>
                    <span ref={ctaArrowRef} className="me-cta-arrow" aria-hidden="true">
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </Link>
                  <button
                    ref={exampleBtnRef}
                    type="button"
                    onClick={() => setActiveDoc('plan')}
                    className="me-secondary-btn"
                  >
                    See an example
                  </button>
                </div>

                {/* Quiet scroll progress hairline (desktop only) */}
                <div className="hidden lg:flex items-center gap-3 mt-9" aria-hidden="true">
                  <div className="me-progress-track">
                    <div ref={progressFillRef} className="me-progress-fill" />
                  </div>
                  <span
                    ref={progressLabelRef}
                    className="text-[11px] font-medium tracking-[0.04em] text-[#565B53]"
                  >
                    Scattered thoughts
                  </span>
                </div>
              </div>

              {/* RIGHT SIDE (~58%): Layered Interactive 3D Editorial Workspace */}
              <div
                className="lg:col-span-7"
                onPointerMove={handlePointerMove}
                onPointerLeave={handlePointerLeave}
              >
                <WorkspacePapers
                  goal={activeGoal}
                  swapping={swapping}
                  activeDoc={activeDoc}
                  onInspect={setActiveDoc}
                  stageRef={stageRef}
                />

                {/* Mobile CTAs below artwork */}
                <div className="flex lg:hidden flex-wrap items-center gap-5 mt-6">
                  <Link to={activeGoal.ctaHref} className="me-cta">
                    <span className="h-2 w-2 rounded-full bg-[#C8EF83]" aria-hidden="true" />
                    <span>{activeGoal.ctaLabel}</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setActiveDoc('plan')}
                    className="me-secondary-btn"
                  >
                    See an example
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* In-place document inspection dialog (no forced scroll) */}
      {activeDoc && (
        <div
          className="me-inspect-drawer"
          role="dialog"
          aria-modal="true"
          aria-labelledby="me-inspect-title"
          onClick={e => {
            if (e.target === e.currentTarget) {
              setActiveDoc(null)
              exampleBtnRef.current?.focus()
            }
          }}
        >
          <div className="me-inspect-card">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#191B18]/12">
              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.15em] text-[#263D31]">
                  {activeDoc === 'plan'
                    ? activeGoal.plan.subtitle
                    : activeDoc === 'resume'
                      ? 'Sample resume'
                      : activeDoc === 'question'
                        ? activeGoal.questionTag
                        : activeDoc === 'portfolio'
                          ? 'Sample portfolio preview'
                          : activeGoal.mentorRole}
                </p>
                <h3
                  id="me-inspect-title"
                  className="mt-1 font-display text-2xl font-bold tracking-[-0.025em] text-[#191B18]"
                >
                  {activeDoc === 'plan'
                    ? activeGoal.plan.title
                    : activeDoc === 'resume'
                      ? activeGoal.resume.name
                      : activeDoc === 'question'
                        ? `“${activeGoal.question}”`
                        : activeDoc === 'portfolio'
                          ? activeGoal.portfolio.title
                          : `“${activeGoal.mentorFeedback}”`}
                </h3>
              </div>
              <button
                ref={closeInspectRef}
                type="button"
                onClick={() => {
                  setActiveDoc(null)
                  exampleBtnRef.current?.focus()
                }}
                aria-label="Close sample document"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#191B18]/16 text-[#191B18] hover:bg-[#F7F6F0] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 text-sm text-[#565B53] leading-relaxed">
              {activeDoc === 'plan' && (
                <>
                  <ol className="space-y-2.5 list-none p-0 m-0">
                    {activeGoal.plan.steps.map(step => (
                      <li
                        key={step.num}
                        className="flex items-start gap-3 pb-2.5 border-b border-[#191B18]/8 last:border-b-0 last:pb-0"
                      >
                        <span className="font-semibold tabular-nums text-[#263D31] w-6 shrink-0">
                          {step.num}
                        </span>
                        <span className="text-[#191B18] font-medium">{step.text}</span>
                      </li>
                    ))}
                  </ol>
                  <p className="mt-4 text-xs text-[#565B53] bg-[#F7F6F0] rounded-lg px-3 py-2.5 border border-[#191B18]/8">
                    {activeGoal.plan.note}
                  </p>
                </>
              )}

              {activeDoc === 'resume' && (
                <div className="space-y-3">
                  <p className="text-sm font-medium text-[#191B18]">{activeGoal.resume.subtitle}</p>
                  <div className="rounded-lg bg-[#DDE9D8]/55 border border-[#263D31]/15 p-3.5">
                    <p className="font-semibold text-[#191B18]">{activeGoal.resume.highlightLabel}</p>
                    <p className="mt-0.5 text-xs text-[#565B53]">{activeGoal.resume.highlightMeta}</p>
                    <p className="mt-2 font-serif italic text-base text-[#263D31]">
                      Mentor highlight: “{activeGoal.mentorFeedback}”
                    </p>
                  </div>
                  <p className="text-xs text-[#565B53]">{activeGoal.resume.experienceLine}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {activeGoal.resume.skills.map(skill => (
                      <span
                        key={skill}
                        className="px-2 py-0.5 rounded bg-[#F2F0E7] text-xs font-medium text-[#191B18]"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {activeDoc === 'question' && (
                <p>
                  Every focused Helpamart conversation starts from one real question like this —
                  giving your mentor the context to respond with practical next steps instead of
                  generic advice.
                </p>
              )}

              {activeDoc === 'portfolio' && (
                <div className="space-y-2.5">
                  <p className="text-[#191B18] font-medium">{activeGoal.portfolio.caption}</p>
                  <p className="text-xs">
                    Status: <strong className="text-[#263D31]">{activeGoal.portfolio.status}</strong>{' '}
                    · Bringing one concrete work sample helps mentors give sharper, actionable
                    feedback in a single session.
                  </p>
                </div>
              )}

              {activeDoc === 'feedback' && (
                <p>
                  Focused 1:1 sessions turn vague uncertainty into concrete feedback you can act on
                  the very same week.
                </p>
              )}
            </div>

            <div className="mt-5 pt-4 border-t border-[#191B18]/10 flex items-center justify-between gap-3">
              <span className="text-[11px] text-[#565B53]">Illustrative example</span>
              <Link
                to={activeGoal.ctaHref}
                onClick={() => setActiveDoc(null)}
                className="me-cta"
              >
                <span className="h-2 w-2 rounded-full bg-[#C8EF83]" aria-hidden="true" />
                <span>{activeGoal.ctaLabel}</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

export default MentorEffectSection
