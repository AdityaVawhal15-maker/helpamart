import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowRight, Sparkles } from 'lucide-react'
import './becomeMentor.css'

gsap.registerPlugin(ScrollTrigger)

const PORTRAITS = [
  {
    src: '/images/mentor-kavita.jpg',
    label: 'Product',
    alt: 'Mentor portrait representing product leadership',
    className: 'w-[118px] h-[142px] sm:w-[136px] sm:h-[164px] top-4 left-2 lg:left-6',
    speedY: -22,
    speedRotate: -1.5,
  },
  {
    src: '/images/mentor-rohan.jpg',
    label: 'Tech & AI',
    alt: 'Mentor portrait representing engineering and AI',
    className: 'w-[124px] h-[150px] sm:w-[146px] sm:h-[176px] top-0 right-2 lg:right-8',
    speedY: 26,
    speedRotate: 1.5,
  },
  {
    src: '/images/mentor-meera.jpg',
    label: 'Business',
    alt: 'Mentor portrait representing startup strategy and finance',
    className: 'w-[112px] h-[134px] sm:w-[132px] sm:h-[158px] bottom-4 left-12 lg:left-16',
    speedY: 18,
    speedRotate: -1,
  },
  {
    src: '/images/mentor-tara.jpg',
    label: 'Design',
    alt: 'Mentor portrait representing design and personal growth',
    className: 'w-[108px] h-[130px] sm:w-[128px] sm:h-[154px] bottom-2 right-10 lg:right-14',
    speedY: -18,
    speedRotate: 1.2,
  },
] as const

export interface BecomeMentorIntroProps {
  hasDraft: boolean
  onStart: () => void
  onSkipToWorkspace: () => void
}

/**
 * Compact (~58–68vh) editorial introduction for Become a Mentor featuring real
 * GSAP ScrollTrigger parallax across approved portrait tiles and a progressive
 * SVG knowledge-flow line. Zero scroll hijacking, full reduced-motion safety.
 */
export function BecomeMentorIntro({
  hasDraft,
  onStart,
  onSkipToWorkspace,
}: BecomeMentorIntroProps) {
  const sectionRef = useRef<HTMLElement>(null)
  const pathRef = useRef<SVGPathElement>(null)

  useEffect(() => {
    const section = sectionRef.current
    if (!section) return

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion) return

    const ctx = gsap.context(() => {
      // Gentle text-mask entrance on mount (never waits on scroll)
      gsap.from('.bm-mask-inner', {
        yPercent: 100,
        opacity: 0,
        duration: 0.78,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      })

      gsap.from('.bm-intro-fade', {
        y: 14,
        opacity: 0,
        duration: 0.65,
        stagger: 0.07,
        delay: 0.16,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      })

      // Progressive SVG path draw tied directly to native scroll position
      const pathEl = pathRef.current
      if (pathEl && typeof pathEl.getTotalLength === 'function') {
        const len = pathEl.getTotalLength()
        gsap.set(pathEl, {
          strokeDasharray: len,
          strokeDashoffset: len * 0.72,
        })
        gsap.to(pathEl, {
          strokeDashoffset: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: 'bottom top',
            scrub: 0.55,
          },
        })
      }

      // Differential portrait parallax & gentle headline drift scrubbed by scroll
      gsap.utils.toArray<HTMLElement>('.bm-parallax-tile').forEach(tile => {
        const sy = Number(tile.dataset.speedY || 0)
        const sr = Number(tile.dataset.speedRotate || 0)
        gsap.to(tile, {
          y: sy,
          rotate: sr,
          scale: 0.985,
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: 'bottom top',
            scrub: 0.65,
          },
        })
      })

      gsap.to('.bm-intro-copy', {
        y: -18,
        opacity: 0.78,
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: 'bottom top',
          scrub: 0.6,
        },
      })

      gsap.to('.bm-center-badge', {
        scale: 1.07,
        y: -10,
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: 'bottom top',
          scrub: 0.6,
        },
      })
    }, sectionRef)

    return () => {
      ctx.revert()
    }
  }, [])

  return (
    <section
      ref={sectionRef}
      aria-labelledby="bm-intro-heading"
      className="bm-intro pt-24 pb-10 sm:pt-28 sm:pb-12 lg:pt-32 lg:pb-14 lg:min-h-[520px] lg:max-h-[650px] flex items-center"
    >
      <div className="mx-auto w-full max-w-[88rem] px-4 sm:px-6 lg:px-10">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
          {/* Left editorial headline & direct CTAs */}
          <div className="bm-intro-copy lg:col-span-6 space-y-5">
            <p className="bm-intro-fade inline-flex items-center gap-2 rounded-full border border-ink/12 bg-white px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink">
              <span className="h-2 w-2 rounded-full bg-coral" aria-hidden="true" />
              Become a Mentor
            </p>

            <h1
              id="bm-intro-heading"
              className="font-display font-bold tracking-[-0.035em] text-ink leading-[1.03] text-[clamp(2.25rem,1.4rem+2.9vw,3.9rem)] text-balance"
            >
              <span className="bm-mask-line">
                <span className="bm-mask-inner block">Someone is looking for</span>
              </span>
              <span className="bm-mask-line">
                <span className="bm-mask-inner block">
                  what you <span className="italic-serif font-normal text-[#263D31]">already know.</span>
                </span>
              </span>
            </h1>

            <p className="bm-intro-fade text-base sm:text-[17px] leading-relaxed text-secondary max-w-xl">
              Share your experience, guide someone&apos;s next decision, and make a difference
              through meaningful conversations.
            </p>

            <div className="bm-intro-fade pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onStart}
                className="btn-ink group !min-h-[48px]"
              >
                <span>{hasDraft ? 'Continue your application' : 'Start your mentor journey'}</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </button>

              {hasDraft && (
                <button
                  type="button"
                  onClick={onSkipToWorkspace}
                  className="text-xs font-semibold text-secondary hover:text-ink underline underline-offset-4 px-2 py-2 cursor-pointer"
                >
                  Jump to saved draft
                </button>
              )}
            </div>

            <div className="bm-intro-fade flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-secondary pt-1">
              <span>5 guided steps</span>
              <span aria-hidden="true">·</span>
              <span>Live profile preview</span>
              <span aria-hidden="true">·</span>
              <span>You set your pricing &amp; hours</span>
            </div>
          </div>

          {/* Right scroll-linked portrait composition & knowledge-flow line */}
          <div
            className="lg:col-span-6 relative h-[350px] sm:h-[365px] lg:h-[385px] max-w-[560px] w-full mx-auto"
            aria-hidden="true"
          >
            {/* Delicate curved SVG line representing knowledge passing from mentor to learner */}
            <svg
              viewBox="0 0 560 385"
              className="absolute inset-0 w-full h-full pointer-events-none"
              fill="none"
            >
              <path
                d="M 85 95 C 190 40, 265 215, 280 192 C 300 165, 385 60, 470 92 C 510 108, 455 280, 430 300 C 370 345, 210 295, 130 285"
                stroke="#EAE7E0"
                strokeWidth="1.5"
                strokeDasharray="4 6"
              />
              <path
                ref={pathRef}
                data-bm-flow-path="true"
                d="M 85 95 C 190 40, 265 215, 280 192 C 300 165, 385 60, 470 92 C 510 108, 455 280, 430 300 C 370 345, 210 295, 130 285"
                stroke="#263D31"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>

            {PORTRAITS.map(portrait => (
              <div
                key={portrait.src}
                data-speed-y={portrait.speedY}
                data-speed-rotate={portrait.speedRotate}
                className={`bm-portrait-tile bm-parallax-tile ${portrait.className}`}
              >
                <img
                  src={portrait.src}
                  alt={portrait.alt}
                  loading="eager"
                  decoding="async"
                />
                <span className="bm-portrait-label">
                  <span className="h-1.5 w-1.5 rounded-full bg-lime shrink-0" />
                  <span>{portrait.label}</span>
                </span>
              </div>
            ))}

            {/* Focal badge inviting the applicant's own card */}
            <div className="bm-center-badge absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-ink/15 bg-white px-4 py-2 shadow-[0_12px_30px_rgba(21,21,21,0.12)] flex items-center gap-2 z-10">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-lime text-ink">
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              <span className="text-xs font-display font-bold text-ink whitespace-nowrap">
                Your mentor profile
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
