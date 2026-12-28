import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowDown, ArrowUpRight, Calendar, IndianRupee, Sparkles } from 'lucide-react'
import { ConversationWave } from './ConversationWave'
import './mentorExperience.css'

gsap.registerPlugin(ScrollTrigger)

const TERMS = [
  {
    n: '01',
    title: 'Share what you know.',
    detail: 'Guide learners through real decisions using experience you already carry.',
    Icon: Sparkles,
  },
  {
    n: '02',
    title: "Choose when you're available.",
    detail: 'Open weekly windows that fit naturally around your work and life.',
    Icon: Calendar,
  },
  {
    n: '03',
    title: 'Set your own session price.',
    detail: 'Configure 1:1 conversations, reviews, or mock interviews on your terms.',
    Icon: IndianRupee,
  },
] as const

export interface MentorCinematicIntroProps {
  hasDraft: boolean
  onStart: () => void
  onHowItWorks: () => void
}

/**
 * "The Other Side of the Conversation" — signature dark-to-light scroll-driven
 * introduction for Become a Mentor. Features two bespoke dark-studio portraits,
 * The Conversation Wave SVG, 3 scroll-masked moments (0–30%, 30–65%, 65–100%),
 * and a seamless curved reveal into porcelain white.
 */
export function MentorCinematicIntro({
  hasDraft,
  onStart,
  onHowItWorks,
}: MentorCinematicIntroProps) {
  const trackRef = useRef<HTMLElement>(null)
  const [activeTerm, setActiveTerm] = useState(0)

  useEffect(() => {
    const track = trackRef.current
    if (!track) return

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion) return

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia()

      // Desktop continuous scroll transformation (168svh total track)
      mm.add('(min-width: 768px)', () => {
        const leftWave = track.querySelector<SVGPathElement>('[data-wave-left]')
        const rightWave = track.querySelector<SVGPathElement>('[data-wave-right]')
        const resolvedLine = track.querySelector<SVGPathElement>('[data-wave-resolved]')

        if (leftWave?.getTotalLength) {
          const l = leftWave.getTotalLength()
          gsap.set(leftWave, { strokeDasharray: l, strokeDashoffset: l * 0.72 })
        }
        if (rightWave?.getTotalLength) {
          const r = rightWave.getTotalLength()
          gsap.set(rightWave, { strokeDasharray: r, strokeDashoffset: r * 0.72 })
        }
        if (resolvedLine?.getTotalLength) {
          const s = resolvedLine.getTotalLength()
          gsap.set(resolvedLine, { strokeDasharray: s, strokeDashoffset: s, opacity: 0 })
        }

        // Initial Moment 1 visible immediately
        gsap.set('.mx-m1', { opacity: 1, y: 0 })
        gsap.set('.mx-m2', { opacity: 0, y: 22 })
        gsap.set('.mx-m3', { opacity: 0, y: 22 })
        gsap.set('.mx-thought', { opacity: 1, y: 0 })
        gsap.set('[data-wave-halo]', { scale: 0.65, transformOrigin: '400px 60px', opacity: 0.25 })
        gsap.set('[data-wave-node]', { scale: 0.7, transformOrigin: '400px 60px', opacity: 0.55 })

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: track,
            start: 'top 72px',
            end: 'bottom bottom',
            scrub: 0.55,
          },
        })

        // ── Moment 1 → Moment 2 (0–45%): Learner → Connection + Wave meets ──
        tl.to('.mx-thought', { opacity: 0, y: -14, stagger: 0.04, duration: 0.22, ease: 'none' }, 0.14)
          .to('.mx-m1', { opacity: 0, y: -22, duration: 0.2, ease: 'none' }, 0.22)
          .to('.mx-indigo-bloom', { opacity: 0.9, scale: 1.15, duration: 0.45, ease: 'none' }, 0.18)
          .to('.mx-learner-img', { opacity: 0.42, scale: 0.97, x: -16, duration: 0.42, ease: 'none' }, 0.22)
          .to('.mx-mentor-img', { opacity: 0.88, scale: 1.02, x: -8, duration: 0.42, ease: 'none' }, 0.2)
          .to(leftWave, { strokeDashoffset: 0, duration: 0.4, ease: 'none' }, 0.06)
          .to(rightWave, { strokeDashoffset: 0, duration: 0.4, ease: 'none' }, 0.12)
          .to('[data-wave-node]', { scale: 1.25, opacity: 1, duration: 0.28, ease: 'none' }, 0.34)
          .to('[data-wave-halo]', { scale: 1.5, opacity: 0.85, duration: 0.28, ease: 'none' }, 0.34)
          .to('.mx-m2', { opacity: 1, y: 0, duration: 0.22, ease: 'none' }, 0.34)

        // ── Moment 2 → Moment 3 (58–100%): Wave resolves → Mentor focus → Light reveal ──
          .to('.mx-m2', { opacity: 0, y: -20, duration: 0.18, ease: 'none' }, 0.58)
          .to([leftWave, rightWave], { opacity: 0.12, scaleY: 0.18, transformOrigin: '50% 50%', duration: 0.28, ease: 'none' }, 0.6)
          .to(resolvedLine, { strokeDashoffset: 0, opacity: 1, duration: 0.3, ease: 'none' }, 0.62)
          .to('.mx-learner-img', { opacity: 0.26, x: -24, duration: 0.32, ease: 'none' }, 0.62)
          .to('.mx-mentor-img', { opacity: 1, scale: 1.04, x: 0, duration: 0.32, ease: 'none' }, 0.62)
          .to('.mx-m3', { opacity: 1, y: 0, duration: 0.22, ease: 'none' }, 0.68)
          .to('.mx-curve-reveal', { yPercent: -24, duration: 0.28, ease: 'none' }, 0.72)
      })

      // Mobile simplified static-friendly motion
      mm.add('(max-width: 767px)', () => {
        gsap.set('.mx-m1', { opacity: 1, y: 0 })
        gsap.set('.mx-m2, .mx-m3', { opacity: 0 })
        const leftWave = track.querySelector<SVGPathElement>('[data-wave-left]')
        const rightWave = track.querySelector<SVGPathElement>('[data-wave-right]')
        if (leftWave?.getTotalLength) {
          const l = leftWave.getTotalLength()
          gsap.set(leftWave, { strokeDasharray: l, strokeDashoffset: l * 0.45 })
          gsap.to(leftWave, {
            strokeDashoffset: 0,
            ease: 'none',
            scrollTrigger: { trigger: track, start: 'top 72px', end: 'bottom top', scrub: 0.4 },
          })
        }
        if (rightWave?.getTotalLength) {
          const r = rightWave.getTotalLength()
          gsap.set(rightWave, { strokeDasharray: r, strokeDashoffset: r * 0.45 })
          gsap.to(rightWave, {
            strokeDashoffset: 0,
            ease: 'none',
            scrollTrigger: { trigger: track, start: 'top 72px', end: 'bottom top', scrub: 0.4 },
          })
        }
      })
    }, trackRef)

    return () => ctx.revert()
  }, [])

  return (
    <>
      <section
        ref={trackRef}
        aria-label="Become a mentor introduction"
        className="mx-cinematic relative md:h-[168svh] overflow-x-clip"
      >
        <div className="md:sticky md:top-[72px] md:h-[calc(100svh-72px)] relative flex flex-col justify-center py-12 md:py-0 overflow-hidden">
          {/* Restrained radial Electric Indigo bloom */}
          <div
            aria-hidden="true"
            className="mx-indigo-bloom pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[780px] h-[520px] rounded-full opacity-25"
            style={{
              background:
                'radial-gradient(circle, rgba(81, 70, 229, 0.34) 0%, rgba(25, 24, 46, 0.14) 52%, transparent 78%)',
            }}
          />

          {/* Seamless Opposing Portraits emerging from #0D1019 */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hidden md:flex items-center justify-between overflow-hidden"
          >
            <img
              src="/images/conversation-learner.webp"
              alt=""
              loading="eager"
              decoding="async"
              className="mx-learner-img mx-portrait-mask-left h-[92%] max-w-[42%] object-cover object-left opacity-92 -ml-14 lg:-ml-10"
            />
            <img
              src="/images/conversation-mentor.webp"
              alt=""
              loading="eager"
              decoding="async"
              className="mx-mentor-img mx-portrait-mask-right h-[92%] max-w-[42%] object-cover object-right opacity-50 -mr-14 lg:-mr-10"
            />
            {/* Soft dark editorial scrim keeping center typography razor-sharp */}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 42% 62% at 50% 48%, rgba(13, 16, 25, 0.84) 0%, rgba(13, 16, 25, 0.48) 54%, transparent 100%)',
              }}
            />
          </div>

          {/* Mobile compact dual portrait band */}
          <div className="md:hidden px-4 mb-6 grid grid-cols-2 gap-3" aria-hidden="true">
            <div className="overflow-hidden rounded-2xl border border-white/10 aspect-[4/3] bg-[#0D1019]">
              <img
                src="/images/conversation-learner.webp"
                alt=""
                loading="eager"
                className="h-full w-full object-cover object-[28%_20%]"
              />
            </div>
            <div className="overflow-hidden rounded-2xl border border-white/10 aspect-[4/3] bg-[#0D1019]">
              <img
                src="/images/conversation-mentor.webp"
                alt=""
                loading="eager"
                className="h-full w-full object-cover object-[72%_20%]"
              />
            </div>
          </div>

          {/* Center Editorial Stage (3 scroll-masked moments in ONE scene) */}
          <div className="relative z-10 mx-auto w-full max-w-[680px] px-5 text-center">
            {/* Moment 1 subtle thought whispers */}
            <div className="hidden md:flex items-center justify-center gap-6 mb-5 text-[13px] text-[#B9BED0]">
              <span className="mx-thought italic font-normal">&ldquo;Where do I begin?&rdquo;</span>
              <span className="mx-thought h-1 w-1 rounded-full bg-[#5146E5]" aria-hidden="true" />
              <span className="mx-thought italic font-normal">&ldquo;Am I choosing the right path?&rdquo;</span>
            </div>

            {/* Stacked Moment Headlines — cross-masked cleanly on scroll */}
            <div className="relative min-h-[168px] sm:min-h-[188px] flex items-center justify-center">
              {/* Moment 1: The Question */}
              <div className="mx-m1 md:absolute md:inset-x-0 space-y-4">
                <h1 className="font-display font-bold tracking-[-0.035em] leading-[1.04] text-[clamp(2.2rem,4.6vw,4rem)] text-[#FAFAF8]">
                  Remember when you
                  <span className="block text-[#D4D6E4]">needed a little guidance?</span>
                </h1>
                <p className="text-[16px] sm:text-[17.5px] text-[#B9BED0] max-w-md mx-auto">
                  Someone is standing where you once stood.
                </p>
              </div>

              {/* Moment 2: The Connection */}
              <div className="mx-m2 hidden md:block md:absolute md:inset-x-0 space-y-4">
                <p className="font-display font-bold tracking-[-0.035em] leading-[1.04] text-[clamp(2.3rem,4.6vw,4rem)] text-[#FAFAF8]">
                  You figured it out.
                </p>
                <p className="text-[16px] sm:text-[18px] text-[#D7DAF0] max-w-md mx-auto leading-relaxed">
                  Now your experience can make someone else&apos;s journey easier.
                </p>
              </div>

              {/* Moment 3: The Invitation */}
              <div className="mx-m3 hidden md:block md:absolute md:inset-x-0 space-y-4">
                <p className="font-display font-bold tracking-[-0.035em] leading-[1.04] text-[clamp(2.4rem,4.9vw,4.3rem)] text-[#FAFAF8]">
                  Now it&apos;s your turn.
                </p>
                <p className="text-[16px] sm:text-[18px] text-[#CDF58C] font-medium max-w-md mx-auto">
                  One conversation can change someone&apos;s direction.
                </p>
              </div>
            </div>

            {/* Signature Conversation Wave SVG */}
            <div className="mx-auto max-w-[460px] my-3 sm:my-4">
              <ConversationWave />
            </div>

            {/* Primary & Secondary Actions (always clickable at any scroll position) */}
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onStart}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#CDF58C] hover:bg-[#bce874] text-[#11131A] px-6 min-h-[50px] text-[14.5px] font-display font-bold active:scale-[0.98] transition-all cursor-pointer shadow-[0_12px_32px_rgba(205,245,140,0.2)]"
              >
                <span>{hasDraft ? 'Continue application' : 'Start mentoring'}</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onHowItWorks}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-white/20 bg-white/5 hover:bg-white/10 text-[#FAFAF8] px-5 min-h-[50px] text-[13.5px] font-display font-semibold transition-colors cursor-pointer"
              >
                <span>Discover how it works</span>
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Dark-to-Light Curved Porcelain Reveal Mask */}
          <div
            aria-hidden="true"
            className="mx-curve-reveal pointer-events-none absolute -bottom-16 left-1/2 -translate-x-1/2 w-[135%] h-24 rounded-t-[100%] bg-[#FAFAF8]"
          />
        </div>
      </section>

      {/* Compact single-scene interactive terms strip */}
      <section className="bg-[#FAFAF8] border-b border-[#E7E8EC] py-10 lg:py-12">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-4">
              <p className="text-[11.5px] font-bold uppercase tracking-[0.16em] text-[#5146E5] mb-1.5">
                How it works
              </p>
              <h2 className="font-display font-bold text-[26px] tracking-[-0.025em] text-[#11131A]">
                Mentoring, on your terms.
              </h2>
            </div>

            <div className="lg:col-span-8 divide-y divide-[#E7E8EC] border-y border-[#E7E8EC]">
              {TERMS.map((item, idx) => {
                const active = activeTerm === idx
                const Icon = item.Icon
                return (
                  <button
                    key={item.n}
                    type="button"
                    onMouseEnter={() => setActiveTerm(idx)}
                    onFocus={() => setActiveTerm(idx)}
                    className={`w-full py-4 px-3 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer ${
                      active ? 'bg-white' : 'bg-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <span
                        className="font-display text-[12px] font-bold tabular-nums w-6 shrink-0"
                        style={{ color: active ? '#5146E5' : '#596273' }}
                      >
                        {item.n}
                      </span>
                      <div className="min-w-0">
                        <p className="font-display font-bold text-[15.5px] text-[#11131A]">
                          {item.title}
                        </p>
                        <p className="text-[13.5px] text-[#596273] leading-snug">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors"
                      style={{
                        backgroundColor: active ? '#5146E5' : '#F3F2EF',
                        color: active ? '#FFFFFF' : '#11131A',
                      }}
                      aria-hidden="true"
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
