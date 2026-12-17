import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion'
import { ArrowRight, Pause, Play } from 'lucide-react'
import { ease } from '@/lib/motion'
import './guidance-section.css'

interface GuidanceStage {
  number: string
  label: string
  tone: 'lavender' | 'ivory' | 'lime'
}

interface ValuePillar {
  number: string
  label: string
  sub: string
  stageIndex: number
}

const GUIDANCE_STAGES: GuidanceStage[] = [
  { number: '01', label: 'Perspective', tone: 'lavender' },
  { number: '02', label: 'Clarity', tone: 'ivory' },
  { number: '03', label: 'Confidence', tone: 'lime' },
]

const VALUE_PILLARS: ValuePillar[] = [
  {
    number: '01',
    label: 'Lived perspective',
    sub: 'Learn from people who walked the path',
    stageIndex: 0,
  },
  {
    number: '02',
    label: 'Honest dialogue',
    sub: 'Ask questions tailored to your context',
    stageIndex: 1,
  },
  {
    number: '03',
    label: 'Clearer direction',
    sub: 'Replace overwhelm with next steps',
    stageIndex: 2,
  },
]

function stageDotColor(tone: GuidanceStage['tone']): string {
  if (tone === 'lavender') return '#DCD6F5'
  if (tone === 'lime') return '#C9EE8B'
  return '#FAF7F0'
}

/**
 * Isolated editorial section: "THE POWER OF GUIDANCE — THE RIPPLE OF GUIDANCE".
 * Transforms the storytelling section into a coordinated atmospheric experience with:
 * - Architectural radial ripples and ambient lighting in warm dark charcoal
 * - Choreographed headline & underline reveal
 * - Living 4:3 mentor-student photographic plate with compositor parallax & subtle pointer depth
 * - Signature SVG guidance arc connecting 01 Perspective -> 02 Clarity -> 03 Confidence
 * - Connected horizontal (desktop) / vertical (mobile) editorial sequence of the three value props
 * - Editorial signature quote & refined Find Your Mentor CTA
 */
export function PowerOfGuidanceSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const photoScrollRef = useRef<HTMLDivElement>(null)
  const reducedMotion = Boolean(useReducedMotion())
  const [userPaused, setUserPaused] = useState(false)
  const [activeStage, setActiveStage] = useState<number | null>(null)
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return window.matchMedia('(pointer: coarse)').matches
  })

  const isInView = useInView(sectionRef, { once: true, amount: 0.08 })
  const motionPaused = reducedMotion || userPaused

  // Smooth spring-damped pointer depth strictly for the photographic plate on fine pointers
  const rawX = useMotionValue(0)
  const rawY = useMotionValue(0)
  const springX = useSpring(rawX, { stiffness: 75, damping: 24, mass: 0.9 })
  const springY = useSpring(rawY, { stiffness: 75, damping: 24, mass: 0.9 })
  const photoShiftX = useTransform(springX, [-1, 1], [-5, 5])
  const photoShiftY = useTransform(springY, [-1, 1], [-4, 4])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia('(pointer: coarse)')
    const sync = () => {
      setIsTouchDevice(mq.matches)
      if (mq.matches) {
        rawX.set(0)
        rawY.set(0)
      }
    }
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [rawX, rawY])

  useEffect(() => {
    if (motionPaused || isTouchDevice) {
      rawX.set(0)
      rawY.set(0)
    }
  }, [motionPaused, isTouchDevice, rawX, rawY])

  // Lightweight fallback parallax only on browsers without CSS scroll-driven animation-timeline support
  useEffect(() => {
    if (typeof window === 'undefined' || motionPaused) return
    const el = photoScrollRef.current
    const sectionEl = sectionRef.current
    if (!el || !sectionEl) return

    const supportsScrollDriven =
      typeof CSS !== 'undefined' &&
      CSS.supports('(animation-timeline: view()) and (animation-range: entry)')
    if (supportsScrollDriven) return

    let ticking = false
    let active = false

    const updateParallax = () => {
      ticking = false
      const rect = sectionEl.getBoundingClientRect()
      const vh = window.innerHeight || 1
      const progress = Math.max(0, Math.min(1, (vh - rect.top) / (rect.height + vh)))
      const offsetY = (progress - 0.5) * 18
      el.style.transform = `scale(1.045) translateY(${offsetY.toFixed(2)}px)`
    }

    const onScroll = () => {
      if (!active || ticking) return
      ticking = true
      window.requestAnimationFrame(updateParallax)
    }

    const observer = new IntersectionObserver(
      entries => {
        active = Boolean(entries[0]?.isIntersecting)
        if (active) {
          window.addEventListener('scroll', onScroll, { passive: true })
          updateParallax()
        } else {
          window.removeEventListener('scroll', onScroll)
        }
      },
      { threshold: 0 },
    )
    observer.observe(sectionEl)

    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', onScroll)
    }
  }, [motionPaused])

  const handlePhotoPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (motionPaused || isTouchDevice) return
    const rect = e.currentTarget.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1))
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1))
    rawX.set(nx)
    rawY.set(ny)
  }

  const handlePhotoPointerLeave = () => {
    rawX.set(0)
    rawY.set(0)
  }

  const reveal = (delay: number, y = 16) =>
    reducedMotion
      ? { initial: false as const, animate: { opacity: 1, y: 0 } }
      : {
          initial: { opacity: 0, y },
          animate: isInView ? { opacity: 1, y: 0 } : { opacity: 0, y },
          transition: { duration: 0.75, delay, ease },
        }

  return (
    <section
      ref={sectionRef}
      aria-labelledby="power-of-guidance-heading"
      data-motion-paused={motionPaused ? 'true' : 'false'}
      className="hm-guidance-section py-20 sm:py-24 lg:py-28"
    >
      {/* Background Texture & Concentric Light Ripples */}
      <div className="hm-guidance-grain" aria-hidden="true" />
      <div className="hm-guidance-atmosphere" aria-hidden="true">
        <svg
          className="hm-guidance-ripple-svg"
          viewBox="0 0 900 900"
          fill="none"
        >
          <defs>
            <radialGradient id="hmGuidanceCenterGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#DCD6F5" stopOpacity="0.16" />
              <stop offset="55%" stopColor="#C9EE8B" stopOpacity="0.05" />
              <stop offset="100%" stopColor="#161413" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="450" cy="450" r="340" fill="url(#hmGuidanceCenterGlow)" />
          <circle
            className="hm-guidance-ripple-ring hm-guidance-ripple-ring--1"
            cx="450"
            cy="450"
            r="175"
            stroke="#DCD6F5"
            strokeOpacity="0.24"
            strokeWidth="0.75"
          />
          <circle
            className="hm-guidance-ripple-ring hm-guidance-ripple-ring--2"
            cx="450"
            cy="450"
            r="275"
            stroke="#FAF7F0"
            strokeOpacity="0.16"
            strokeWidth="0.75"
          />
          <circle
            className="hm-guidance-ripple-ring hm-guidance-ripple-ring--3"
            cx="450"
            cy="450"
            r="385"
            stroke="#C9EE8B"
            strokeOpacity="0.14"
            strokeWidth="0.75"
          />
        </svg>
      </div>

      <div className="relative z-10 mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10">
        {/* Top Eyebrow Row + Discreet Ambient Motion Control */}
        <motion.div
          {...reveal(0.04, 10)}
          className="flex items-center justify-between gap-4 mb-6 lg:mb-8"
        >
          <p className="inline-flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-coral">
            <span className="h-2 w-2 rounded-full bg-coral" aria-hidden="true" />
            <span>The Power of Guidance</span>
          </p>

          {!reducedMotion && (
            <button
              type="button"
              onClick={() => setUserPaused(prev => !prev)}
              aria-label={
                userPaused
                  ? 'Play subtle ambient motion'
                  : 'Pause subtle ambient motion'
              }
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/12 bg-white/[0.03] text-[#FAF7F0]/65 transition-colors hover:border-lavender/45 hover:text-white cursor-pointer shrink-0"
            >
              {userPaused ? (
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          )}
        </motion.div>

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
            UPPER EDITORIAL STAGE: NARRATIVE + PHOTO PLATE
        ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center lg:gap-14">
          {/* Left Narrative */}
          <div className="lg:col-span-6 lg:pr-4">
            <h2
              id="power-of-guidance-heading"
              className="text-editorial-xl font-display text-white"
            >
              <motion.span {...reveal(0.12, 16)} className="block">
                Sometimes, one conversation
              </motion.span>
              <motion.span
                {...reveal(0.24, 16)}
                className="hm-guidance-phrase-wrap italic-serif font-normal text-lavender mt-1"
              >
                changes everything.
                <motion.span
                  aria-hidden="true"
                  className="hm-guidance-underline"
                  initial={reducedMotion ? false : { scaleX: 0, opacity: 0 }}
                  animate={
                    reducedMotion || isInView
                      ? { scaleX: 1, opacity: 1 }
                      : { scaleX: 0, opacity: 0 }
                  }
                  transition={{ duration: 0.9, delay: 0.52, ease }}
                />
              </motion.span>
            </h2>

            <motion.p
              {...reveal(0.32, 14)}
              className="mt-8 text-editorial-body text-[#FAF7F0]/80 max-w-[52ch]"
            >
              Whether you are weighing a career shift, choosing an academic direction,
              sharpening a new skill, building a business, or navigating personal growth,
              articles and tutorials rarely answer your exact situation.
            </motion.p>

            <motion.p
              {...reveal(0.42, 14)}
              className="mt-5 text-editorial-body text-[#FAF7F0]/72 max-w-[52ch]"
            >
              Helpamart connects you directly with people who hold lived experience—so
              you can ask honest questions, see blind spots early, and move forward with
              calm conviction.
            </motion.p>
          </div>

          {/* Right Living Cinematic Photographic Composition */}
          <motion.div {...reveal(0.22, 18)} className="lg:col-span-6">
            <div
              className="hm-guidance-photo-stage"
              onPointerMove={handlePhotoPointerMove}
              onPointerLeave={handlePhotoPointerLeave}
            >
              <div className="hm-guidance-photo-halo" aria-hidden="true" />
              <span className="hm-guidance-corner-tick hm-guidance-corner-tick--tl" aria-hidden="true" />
              <span className="hm-guidance-corner-tick hm-guidance-corner-tick--br" aria-hidden="true" />

              <div className="hm-guidance-photo-aperture">
                <motion.div
                  className="hm-guidance-photo-depth"
                  style={
                    motionPaused || isTouchDevice
                      ? { x: 0, y: 0 }
                      : { x: photoShiftX, y: photoShiftY }
                  }
                >
                  <div ref={photoScrollRef} className="hm-guidance-photo-scroll">
                    <img
                      src="/home-how-02.jpg"
                      alt="An experienced mentor speaking thoughtfully with a younger professional at a sunlit cafe table"
                      loading="lazy"
                      decoding="async"
                      width={1024}
                      height={768}
                      className="hm-guidance-photo-img"
                    />
                  </div>
                </motion.div>
                <div className="hm-guidance-photo-vignette" aria-hidden="true" />
              </div>
            </div>
          </motion.div>
        </div>

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
            SIGNATURE INTERACTION: THE GUIDANCE RIPPLE ARC
            Connects 01 Perspective -> 02 Clarity -> 03 Confidence
        ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        <div className="relative mt-12 sm:mt-14 lg:mt-16 pt-2">
          {/* Desktop Flowing SVG Curve anchored above nodal beads (left-aligned with 3-col tracks: x=12, 412, 812) */}
          <div className="hidden md:block relative">
            <svg
              aria-hidden="true"
              className="w-full h-12 overflow-visible"
              viewBox="0 0 1200 48"
              preserveAspectRatio="none"
              fill="none"
            >
              <defs>
                <linearGradient id="hmGuidanceArcGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#DCD6F5" stopOpacity="0.45" />
                  <stop offset="18%" stopColor="#DCD6F5" stopOpacity="0.92" />
                  <stop offset="48%" stopColor="#FAF7F0" stopOpacity="0.92" />
                  <stop offset="82%" stopColor="#C9EE8B" stopOpacity="0.96" />
                  <stop offset="100%" stopColor="#C9EE8B" stopOpacity="0.35" />
                </linearGradient>
              </defs>

              {/* Base quiet track */}
              <path
                d="M 12 44 C 150 10, 285 10, 420 44 C 560 12, 695 12, 830 44 C 975 18, 1095 18, 1192 28"
                stroke="rgba(250, 247, 240, 0.1)"
                strokeWidth="1"
              />

              {/* Illuminated drawn guidance arc */}
              <motion.path
                d="M 12 44 C 150 10, 285 10, 420 44 C 560 12, 695 12, 830 44 C 975 18, 1095 18, 1192 28"
                stroke="url(#hmGuidanceArcGradient)"
                strokeWidth="1.5"
                strokeLinecap="round"
                initial={reducedMotion ? false : { pathLength: 0, opacity: 0.2 }}
                animate={
                  reducedMotion || isInView
                    ? { pathLength: 1, opacity: 1 }
                    : { pathLength: 0, opacity: 0.2 }
                }
                transition={{ duration: 1.45, delay: 0.36, ease }}
              />
            </svg>

            <ol role="list" className="grid grid-cols-3 gap-8 -mt-3.5" aria-label="Stages of guidance">
              {GUIDANCE_STAGES.map((stage, idx) => {
                const isLast = idx === GUIDANCE_STAGES.length - 1
                const stageDelay = 0.54 + idx * 0.22
                return (
                  <motion.li
                    key={stage.number}
                    initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                    animate={
                      reducedMotion || isInView
                        ? { opacity: 1, y: 0 }
                        : { opacity: 0, y: 10 }
                    }
                    transition={{ duration: 0.6, delay: stageDelay, ease }}
                    onMouseEnter={() => setActiveStage(idx)}
                    onMouseLeave={() => setActiveStage(null)}
                    data-active={activeStage === idx ? 'true' : 'false'}
                    className="hm-guidance-stage-node"
                  >
                    <div className="flex items-center gap-3.5">
                      <span className="hm-guidance-bead-shell bg-[#151312] rounded-full" aria-hidden="true">
                        <span className="hm-guidance-bead-ring" />
                        {isLast && <span className="hm-guidance-beacon-pulse" />}
                        <span
                          className="hm-guidance-bead-core"
                          style={{
                            backgroundColor: stageDotColor(stage.tone),
                            boxShadow: `0 0 14px ${stageDotColor(stage.tone)}80`,
                          }}
                        />
                      </span>
                      <div className="flex items-baseline gap-2.5">
                        <span className="text-[0.6875rem] font-semibold tabular-nums tracking-[0.18em] text-[#FAF7F0]/55">
                          {stage.number}
                        </span>
                        <span className="text-[#FAF7F0]/35" aria-hidden="true">
                          &mdash;
                        </span>
                        <span
                          className="font-display text-sm sm:text-base font-medium tracking-tight transition-colors"
                          style={{
                            color: stageDotColor(stage.tone),
                          }}
                        >
                          {stage.label}
                        </span>
                      </div>
                    </div>
                  </motion.li>
                )
              })}
            </ol>
          </div>

          {/* Mobile Vertical Guidance Thread */}
          <div className="md:hidden relative pl-7">
            <motion.div
              aria-hidden="true"
              className="absolute left-[11px] top-3 bottom-3 w-px origin-top"
              style={{
                background:
                  'linear-gradient(180deg, rgba(220,214,245,0.85) 0%, rgba(250,247,240,0.65) 50%, rgba(201,238,139,0.9) 100%)',
              }}
              initial={reducedMotion ? false : { scaleY: 0, opacity: 0.25 }}
              animate={
                reducedMotion || isInView
                  ? { scaleY: 1, opacity: 1 }
                  : { scaleY: 0, opacity: 0.25 }
              }
              transition={{ duration: 1.05, delay: 0.35, ease }}
            />
            <ol role="list" className="space-y-4" aria-label="Stages of guidance">
              {GUIDANCE_STAGES.map((stage, idx) => (
                <motion.li
                  key={stage.number}
                  initial={reducedMotion ? false : { opacity: 0, x: -8 }}
                  animate={
                    reducedMotion || isInView
                      ? { opacity: 1, x: 0 }
                      : { opacity: 0, x: -8 }
                  }
                  transition={{ duration: 0.5, delay: 0.45 + idx * 0.14, ease }}
                  className="relative flex items-center gap-3"
                >
                  <span
                    aria-hidden="true"
                    className="absolute -left-7 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#161413] border border-white/20"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: stageDotColor(stage.tone) }}
                    />
                  </span>
                  <span className="text-[0.6875rem] font-semibold tabular-nums tracking-[0.18em] text-[#FAF7F0]/60">
                    {stage.number}
                  </span>
                  <span className="text-[#FAF7F0]/35" aria-hidden="true">
                    &mdash;
                  </span>
                  <span
                    className="font-display text-sm font-medium"
                    style={{ color: stageDotColor(stage.tone) }}
                  >
                    {stage.label}
                  </span>
                </motion.li>
              ))}
            </ol>
          </div>
        </div>

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
            THREE VALUE PROPOSITIONS — CONNECTED SEQUENCE
        ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        <ul
          role="list"
          className="mt-8 sm:mt-10 grid grid-cols-1 md:grid-cols-3 gap-7 md:gap-8"
          aria-label="What happens in one meaningful conversation"
        >
          {VALUE_PILLARS.map((item, idx) => {
            const stageColor = stageDotColor(GUIDANCE_STAGES[item.stageIndex].tone)
            return (
              <motion.li
                key={item.label}
                initial={reducedMotion ? false : { opacity: 0, y: 14 }}
                animate={
                  reducedMotion || isInView
                    ? { opacity: 1, y: 0 }
                    : { opacity: 0, y: 14 }
                }
                transition={{ duration: 0.65, delay: 0.68 + idx * 0.12, ease }}
                onMouseEnter={() => setActiveStage(item.stageIndex)}
                onMouseLeave={() => setActiveStage(null)}
                data-active={activeStage === item.stageIndex ? 'true' : 'false'}
                className="hm-guidance-pillar"
              >
                <div className="hm-guidance-pillar-trace" aria-hidden="true">
                  <div className="hm-guidance-pillar-glow" />
                </div>

                <div className="flex items-baseline justify-between gap-4">
                  <h3
                    className="font-display text-lg sm:text-xl font-semibold tracking-tight transition-colors"
                    style={{ color: stageColor }}
                  >
                    {item.label}
                  </h3>
                  <span
                    aria-hidden="true"
                    className="text-[0.6875rem] tabular-nums tracking-[0.2em] text-[#FAF7F0]/45"
                  >
                    {item.number}
                  </span>
                </div>

                <p className="mt-2.5 text-sm sm:text-[0.9375rem] leading-relaxed text-[#FAF7F0]/72 max-w-[34ch]">
                  {item.sub}
                </p>
              </motion.li>
            )
          })}
        </ul>

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
            EDITORIAL SIGNATURE: QUOTE & FIND YOUR MENTOR CTA
        ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        <motion.div
          {...reveal(0.88, 12)}
          className="mt-10 sm:mt-12 pt-8 sm:pt-10 border-t border-white/10 flex flex-col lg:flex-row lg:items-end justify-between gap-8"
        >
          <blockquote className="max-w-3xl">
            <p className="font-serif-accent italic text-2xl sm:text-3xl lg:text-[2.125rem] leading-[1.24] text-[#FAF7F0]/94 tracking-[-0.01em]">
              &ldquo;The right perspective turns hesitation into momentum.&rdquo;
            </p>
          </blockquote>

          <div className="shrink-0">
            <Link to="/find-mentor" className="hm-guidance-cta">
              <span>Find Your Mentor</span>
              <span className="hm-guidance-cta-arrow" aria-hidden="true">
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  )
}

export default PowerOfGuidanceSection
