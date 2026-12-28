import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowDown, ArrowUpRight, Sparkles } from 'lucide-react'
import './mentorStudio.css'

gsap.registerPlugin(ScrollTrigger)

const THREAD_BEATS = [
  { id: 'beat-1', index: '01', text: 'Share your experience.' },
  { id: 'beat-2', index: '02', text: "Guide someone's next step." },
  { id: 'beat-3', index: '03', text: 'Create meaningful impact.' },
] as const

export interface MentorJourneyHeroProps {
  hasDraft: boolean
  onStart: () => void
  onHowItWorks: () => void
}

export function MentorJourneyHero({
  hasDraft,
  onStart,
  onHowItWorks,
}: MentorJourneyHeroProps) {
  const outerRef = useRef<HTMLElement>(null)
  const pathRef = useRef<SVGPathElement>(null)
  const connectorRef = useRef<SVGPathElement>(null)

  useEffect(() => {
    const outer = outerRef.current
    if (!outer) return

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion) return

    const ctx = gsap.context(() => {
      gsap.from('.bm3-mask-inner', {
        yPercent: 105,
        opacity: 0,
        duration: 0.78,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      })

      gsap.from('.bm3-fade-in', {
        y: 14,
        opacity: 0,
        duration: 0.65,
        stagger: 0.07,
        delay: 0.14,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      })

      const threadEl = pathRef.current
      const mm = gsap.matchMedia()

      mm.add('(min-width: 768px)', () => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: outer,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 0.55,
          },
        })

        if (threadEl && typeof threadEl.getTotalLength === 'function') {
          const len = threadEl.getTotalLength()
          gsap.set(threadEl, {
            strokeDasharray: len,
            strokeDashoffset: len * 0.88,
          })
          tl.to(threadEl, { strokeDashoffset: 0, ease: 'none', duration: 0.92 }, 0)
        }

        tl.to('.bm3-scene-wash', { opacity: 0.95, ease: 'none', duration: 0.65 }, 0.1)

        tl.to('.bm3-p-primary', { y: -18, rotate: -0.8, ease: 'none', duration: 0.55 }, 0)
          .to('.bm3-p-top', { y: 22, x: -6, rotate: 1.4, ease: 'none', duration: 0.55 }, 0)
          .to('.bm3-p-bottom', { y: -20, x: 6, rotate: -1.2, ease: 'none', duration: 0.55 }, 0)
          .to('.bm3-p-primary', { y: -6, scale: 0.99, rotate: 0, ease: 'none', duration: 0.45 }, 0.55)
          .to('.bm3-p-top', { y: 8, x: 0, rotate: 0, ease: 'none', duration: 0.45 }, 0.55)
          .to('.bm3-p-bottom', { y: -6, x: 0, rotate: 0, ease: 'none', duration: 0.45 }, 0.55)

        tl.fromTo('.bm3-beat-0', { opacity: 0.35, y: 6 }, { opacity: 1, y: 0, duration: 0.22, ease: 'none' }, 0.1)
          .fromTo('.bm3-beat-1', { opacity: 0.25, y: 8 }, { opacity: 1, y: 0, duration: 0.24, ease: 'none' }, 0.38)
          .fromTo('.bm3-beat-2', { opacity: 0.25, y: 8 }, { opacity: 1, y: 0, duration: 0.24, ease: 'none' }, 0.66)

        const conn = connectorRef.current
        if (conn && typeof conn.getTotalLength === 'function') {
          const clen = conn.getTotalLength()
          gsap.set(conn, { strokeDasharray: clen, strokeDashoffset: clen })
          tl.to(conn, { strokeDashoffset: 0, ease: 'none', duration: 0.28 }, 0.72)
        }
      })

      mm.add('(max-width: 767px)', () => {
        if (threadEl && typeof threadEl.getTotalLength === 'function') {
          const len = threadEl.getTotalLength()
          gsap.set(threadEl, { strokeDasharray: len, strokeDashoffset: len * 0.72 })
          gsap.to(threadEl, {
            strokeDashoffset: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: outer,
              start: 'top top',
              end: 'bottom top',
              scrub: 0.5,
            },
          })
        }
      })
    }, outerRef)

    return () => ctx.revert()
  }, [])

  return (
    <section
      ref={outerRef}
      aria-labelledby="bm3-hero-heading"
      className="bm3-hero relative md:min-h-[126vh]"
    >
      <div
        aria-hidden="true"
        className="bm3-scene-wash pointer-events-none absolute inset-0 opacity-0"
        style={{
          background:
            'radial-gradient(ellipse 70% 55% at 72% 42%, rgba(223, 234, 223, 0.85) 0%, rgba(232, 227, 250, 0.32) 48%, transparent 80%)',
        }}
      />

      <div className="md:sticky md:top-0 pt-24 pb-10 md:pt-24 md:pb-8 md:min-h-[82vh] flex flex-col justify-center">
        <div className="relative mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
            <div className="lg:col-span-6 space-y-5">
              <p className="bm3-fade-in inline-flex items-center gap-2 rounded-full border border-[#183C32]/16 bg-white px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#183C32]">
                <span className="h-2 w-2 rounded-full bg-[#CEF389] border border-[#183C32]/30" aria-hidden="true" />
                Become a Mentor
              </p>

              <h1
                id="bm3-hero-heading"
                className="font-display font-bold tracking-[-0.035em] leading-[1.02] text-[clamp(2.35rem,1.45rem+2.9vw,4rem)] text-[#171917]"
              >
                <span className="bm3-mask-line">
                  <span className="bm3-mask-inner block">Become the mentor</span>
                </span>
                <span className="bm3-mask-line">
                  <span className="bm3-mask-inner block italic-serif font-normal text-[#183C32]">
                    you once needed.
                  </span>
                </span>
              </h1>

              <p className="bm3-fade-in text-[16px] sm:text-[17px] leading-[1.62] text-[#5D625D] max-w-[46ch]">
                Someone is facing a challenge you&apos;ve already overcome. A single conversation
                could help them move forward.
              </p>

              <div className="bm3-fade-in pt-1 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onStart}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-[#183C32] px-6 min-h-[50px] text-[14.5px] font-display font-semibold text-white hover:bg-[#122e26] active:scale-[0.98] transition-all cursor-pointer shadow-[0_12px_28px_rgba(24,60,50,0.2)]"
                >
                  <span>{hasDraft ? 'Continue your application' : 'Become a mentor'}</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={onHowItWorks}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#171917]/20 bg-white px-5 min-h-[50px] text-[13.5px] font-display font-semibold text-[#171917] hover:border-[#171917]/50 transition-colors cursor-pointer"
                >
                  <span>How it works</span>
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <ol className="bm3-fade-in pt-4 border-t border-[#E5E5DE] grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-xl">
                {THREAD_BEATS.map((beat, i) => (
                  <li key={beat.id} className={`bm3-beat-${i} space-y-0.5`}>
                    <span className="block font-display text-[11px] font-bold text-[#183C32] tabular-nums">
                      {beat.index}
                    </span>
                    <span className="block text-[12.5px] font-medium text-[#171917] leading-snug">
                      {beat.text}
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            <div
              className="lg:col-span-6 relative h-[350px] sm:h-[410px] lg:h-[440px] max-w-[540px] w-full mx-auto"
              aria-hidden="true"
            >
              <svg
                viewBox="0 0 540 440"
                className="absolute inset-0 w-full h-full pointer-events-none"
                fill="none"
              >
                <path
                  d="M 48 310 C 125 360, 175 210, 260 218 C 340 226, 365 92, 468 112"
                  stroke="#D9DDD4"
                  strokeWidth="1.75"
                  strokeDasharray="4 6"
                />
                <path
                  ref={pathRef}
                  data-bm-guidance-thread="true"
                  d="M 48 310 C 125 360, 175 210, 260 218 C 340 226, 365 92, 468 112"
                  stroke="#183C32"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <circle cx="48" cy="310" r="5" fill="#CEF389" stroke="#183C32" strokeWidth="1.8" />
                <circle cx="260" cy="218" r="5" fill="#FFFFFF" stroke="#183C32" strokeWidth="1.8" />
                <circle cx="468" cy="112" r="5" fill="#183C32" />
              </svg>

              {/* Wrapper keeps CSS centering isolated from GSAP inline transform */}
              <div className="absolute left-1/2 top-1/2 -translate-x-[54%] -translate-y-[50%] w-[188px] sm:w-[228px] aspect-[4/4.5] z-10">
                <div className="bm3-p-primary h-full w-full rounded-[1.5rem] border border-[#C5D6C4] bg-[#DFEADF] p-2.5 shadow-[0_22px_50px_rgba(23,25,23,0.12)]">
                  <div className="h-full w-full overflow-hidden rounded-[1.1rem] bg-[#D8E5D7] flex items-center justify-center">
                    <img
                      src="/images/mentor-kavita.jpg"
                      alt=""
                      loading="eager"
                      decoding="async"
                      className="h-full w-full object-contain"
                    />
                  </div>
                </div>
              </div>

              <div className="bm3-p-top absolute top-3 right-1 sm:right-3 w-[124px] sm:w-[156px] aspect-square rounded-[1.25rem] border border-[#C3D7E8] bg-[#DDEAF5] p-2 shadow-[0_14px_34px_rgba(23,25,23,0.09)]">
                <div className="h-full w-full overflow-hidden rounded-[0.95rem] bg-[#D5E4F0] flex items-center justify-center">
                  <img
                    src="/images/mentor-rohan.jpg"
                    alt=""
                    loading="eager"
                    decoding="async"
                    className="h-full w-full object-contain"
                  />
                </div>
              </div>

              <div className="bm3-p-bottom absolute bottom-4 left-1 sm:left-4 w-[118px] sm:w-[148px] aspect-square rounded-[1.25rem] border border-[#DFCEB9] bg-[#F2E5D5] p-2 shadow-[0_14px_34px_rgba(23,25,23,0.09)]">
                <div className="h-full w-full overflow-hidden rounded-[0.95rem] bg-[#ECDDCC] flex items-center justify-center">
                  <img
                    src="/images/mentor-meera.jpg"
                    alt=""
                    loading="eager"
                    decoding="async"
                    className="h-full w-full object-contain"
                  />
                </div>
              </div>

              <div className="absolute right-3 sm:right-8 bottom-6 sm:bottom-10 z-20 inline-flex items-center gap-2 rounded-full border border-[#183C32]/14 bg-white px-3.5 py-2 shadow-[0_12px_28px_rgba(23,25,23,0.1)]">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#CEF389] text-[#183C32]">
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
                <span className="text-[12px] font-display font-bold text-[#171917] whitespace-nowrap">
                  Your story belongs here
                </span>
              </div>
            </div>
          </div>

          <div className="hidden md:flex justify-center mt-6" aria-hidden="true">
            <svg width="24" height="44" viewBox="0 0 24 44" fill="none">
              <path
                ref={connectorRef}
                d="M12 0V38M6 32L12 38L18 32"
                stroke="#183C32"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
      </div>
    </section>
  )
}
