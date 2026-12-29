import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowUpRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { MentorPoster } from './MentorPoster'
import type { Mentor } from '@/types'
import './editorialMentor.css'

const EASE = [0.22, 1, 0.36, 1] as const

export interface MeetOurMentorsSectionProps {
  mentors: Mentor[]
  loading: boolean
  exploreCtaLabel?: string
}

export function MeetOurMentorsSection({
  mentors,
  loading,
  exploreCtaLabel = 'Explore all mentors',
}: MeetOurMentorsSectionProps) {
  const reduceMotion = useReducedMotion()
  const sectionRef = useRef<HTMLElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const dragStateRef = useRef({ active: false, startX: 0, startScroll: 0, moved: false })
  const wasDraggedRef = useRef(false)
  const prevBtnRef = useRef<HTMLButtonElement>(null)
  const nextBtnRef = useRef<HTMLButtonElement>(null)

  const [inView, setInView] = useState(false)
  const [headerRevealed, setHeaderRevealed] = useState(false)
  const [userPaused, setUserPaused] = useState(false)
  const [pointerHovering, setPointerHovering] = useState(false)
  const [focusInside, setFocusInside] = useState(false)
  const [tabHidden, setTabHidden] = useState(false)
  const [dragging, setDragging] = useState(false)

  const [overflows, setOverflows] = useState(false)
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const measure = useCallback(() => {
    const el = trackRef.current
    if (!el) return
    const maxScroll = el.scrollWidth - el.clientWidth
    const hasOverflow = maxScroll > 10
    setOverflows(hasOverflow)
    setCanPrev(el.scrollLeft > 8)
    setCanNext(hasOverflow && el.scrollLeft < maxScroll - 8)

    const slide = el.querySelector<HTMLElement>('.hm-poster-slide')
    if (slide) {
      const gap = window.innerWidth >= 768 ? 24 : 20
      const step = slide.offsetWidth + gap
      const idx = Math.min(Math.max(0, mentors.length - 1), Math.round(el.scrollLeft / step))
      setActiveIndex(idx)
    }
  }, [mentors.length])

  useEffect(() => {
    measure()
    const el = trackRef.current
    if (!el) return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    window.addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [measure, loading])

  useEffect(() => {
    const sec = sectionRef.current
    if (!sec) return
    const io = new IntersectionObserver(
      entries => {
        if (entries[0]) {
          setInView(entries[0].isIntersecting)
          if (entries[0].isIntersecting) setHeaderRevealed(true)
        }
      },
      { threshold: 0.08 },
    )
    io.observe(sec)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  useEffect(() => {
    const el = trackRef.current
    if (!el) return
    let raf = 0
    let settleTimer: number | undefined
    const onScroll = () => {
      if (!raf) {
        raf = window.requestAnimationFrame(() => {
          raf = 0
          measure()
        })
      }
      window.clearTimeout(settleTimer)
      settleTimer = window.setTimeout(() => {
        measure()
      }, 140)
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      el.removeEventListener('scroll', onScroll)
      if (raf) window.cancelAnimationFrame(raf)
      window.clearTimeout(settleTimer)
    }
  }, [measure])

  const scrollStep = useCallback(
    (dir: -1 | 1, source: 'auto' | 'manual' = 'manual') => {
      const el = trackRef.current
      if (!el || mentors.length <= 1) return
      const slide = el.querySelector<HTMLElement>('.hm-poster-slide')
      const gap = window.innerWidth >= 768 ? 24 : 20
      const dist = slide ? slide.offsetWidth + gap : 374
      const maxScroll = el.scrollWidth - el.clientWidth
      const behavior: ScrollBehavior = reduceMotion ? 'auto' : 'smooth'

      if (dir === 1 && el.scrollLeft >= maxScroll - 12) {
        el.scrollTo({ left: 0, behavior })
        if (source === 'manual') setAnnouncement(`Showing mentor 1 of ${mentors.length}`)
      } else if (dir === -1 && el.scrollLeft <= 12) {
        el.scrollTo({ left: maxScroll, behavior })
        if (source === 'manual') setAnnouncement(`Showing mentor ${mentors.length} of ${mentors.length}`)
      } else {
        const nextLeft = Math.max(0, Math.min(maxScroll, el.scrollLeft + dir * dist))
        el.scrollTo({ left: nextLeft, behavior })
        if (source === 'manual') {
          const nextIdx = Math.min(mentors.length, Math.max(1, Math.round(nextLeft / dist) + 1))
          setAnnouncement(`Showing mentor ${nextIdx} of ${mentors.length}`)
        }
      }
    },
    [mentors.length, reduceMotion],
  )

  const canAutoAdvance =
    !loading &&
    mentors.length >= 2 &&
    overflows &&
    inView &&
    !userPaused &&
    !pointerHovering &&
    !focusInside &&
    !dragging &&
    !tabHidden &&
    !reduceMotion

  // Graceful interval stepping (5.2s per poster) or subtle drift for larger pools without duplicating DOM slides
  useEffect(() => {
    if (!canAutoAdvance) return
    const timer = window.setInterval(() => {
      scrollStep(1, 'auto')
    }, 5200)
    return () => window.clearInterval(timer)
  }, [canAutoAdvance, scrollStep])

  // Redirect focus cleanly if a button disables (keeps keyboard focus alive)
  useEffect(() => {
    if (!canPrev && document.activeElement === prevBtnRef.current) {
      nextBtnRef.current?.focus({ preventScroll: true })
    } else if (!canNext && document.activeElement === nextBtnRef.current) {
      prevBtnRef.current?.focus({ preventScroll: true })
    }
  }, [canPrev, canNext])

  const shouldCenterFew = !loading && mentors.length > 0 && mentors.length <= 2

  return (
    <section
      ref={sectionRef}
      aria-labelledby="meet-mentors-heading"
      className="hm-ed-scope hm-ed-burgundy hm-gallery-section py-16 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-[1360px] px-4 sm:px-7 lg:px-12 xl:px-16">
        {/* Compact Balanced Header */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0.92, y: 12 }}
          animate={headerRevealed ? { opacity: 1, y: 0 } : undefined}
          transition={{ duration: 0.55, ease: EASE }}
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10 lg:mb-12"
        >
          <div className="max-w-2xl">
            <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#E9D5BE] mb-3">
              THE PEOPLE BEHIND HELPAMART
            </p>
            <h2
              id="meet-mentors-heading"
              className="hm-ed-section-title text-[#FAF7F2]"
            >
              Meet our mentors.
            </h2>
            <p className="mt-3 text-[17px] sm:text-[18px] leading-[1.55] text-[#E8CDD0]/95 max-w-[46ch]">
              People who&apos;ve been where you are and can help you move forward.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {overflows && mentors.length >= 2 && (
              <div className="flex items-center gap-2 mr-1">
                <button
                  ref={prevBtnRef}
                  type="button"
                  onClick={() => scrollStep(-1)}
                  aria-label="Previous mentor"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#E9D5BE]/35 text-[#FAF7F2] hover:bg-[#FAF7F2]/10 hover:border-[#FAF7F2]/75 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setUserPaused(p => !p)}
                  aria-label={userPaused ? 'Play mentor gallery rotation' : 'Pause mentor gallery rotation'}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#E9D5BE]/35 text-[#FAF7F2] hover:bg-[#FAF7F2]/10 hover:border-[#FAF7F2]/75 transition-colors cursor-pointer"
                >
                  {userPaused ? (
                    <Play className="h-4 w-4 ml-0.5" aria-hidden="true" />
                  ) : (
                    <Pause className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
                <button
                  ref={nextBtnRef}
                  type="button"
                  onClick={() => scrollStep(1)}
                  aria-label="Next mentor"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#E9D5BE]/35 text-[#FAF7F2] hover:bg-[#FAF7F2]/10 hover:border-[#FAF7F2]/75 transition-colors cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            )}

            <Link
              to="/find-mentor"
              className="hm-ed-btn-ivory group"
            >
              <span>{exploreCtaLabel}</span>
              <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
            </Link>
          </div>
        </motion.div>

        {/* Portrait Gallery Track or Honest Empty State */}
        {loading ? (
          <div className="hm-gallery-track" aria-label="Loading mentors">
            {[0, 1, 2, 3].map(idx => (
              <div key={idx} className="hm-poster-slide">
                <div
                  className="h-[446px] md:h-[465px] rounded-[26px] animate-pulse bg-[#5C2535]/70 border border-[#FAF7F2]/10"
                  aria-hidden="true"
                />
              </div>
            ))}
          </div>
        ) : mentors.length === 0 ? (
          <div className="rounded-[24px] border border-[#E9D5BE]/25 bg-[#30121C]/70 px-6 py-12 sm:px-10 text-center max-w-2xl">
            <h3 className="hm-ed-display text-2xl font-bold text-[#FAF7F2]">
              Mentors are onboarding right now.
            </h3>
            <p className="mt-2.5 text-[16px] leading-relaxed text-[#E8CDD0]">
              Published profiles appear here automatically once reviewed. Explore current
              domains or start your own mentor application.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/become-a-mentor" className="hm-ed-btn-ivory">
                Become a mentor
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : (
          <div
            role="region"
            aria-roledescription="carousel"
            aria-label="Featured Helpamart mentors"
            onPointerEnter={() => setPointerHovering(true)}
            onPointerLeave={() => {
              setPointerHovering(false)
              setDragging(false)
            }}
            onFocusCapture={() => setFocusInside(true)}
            onBlurCapture={e => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setFocusInside(false)
              }
            }}
            className="relative"
          >
            <div
              ref={trackRef}
              tabIndex={overflows ? 0 : undefined}
              aria-label="Mentors portrait gallery. Use left and right arrow keys to browse."
              onKeyDown={e => {
                if (!overflows || e.target !== e.currentTarget) return
                if (e.key === 'ArrowRight') {
                  e.preventDefault()
                  scrollStep(1)
                } else if (e.key === 'ArrowLeft') {
                  e.preventDefault()
                  scrollStep(-1)
                }
              }}
              onPointerDown={e => {
                if (e.pointerType !== 'mouse' || e.button !== 0 || !trackRef.current) return
                dragStateRef.current = {
                  active: true,
                  startX: e.clientX,
                  startScroll: trackRef.current.scrollLeft,
                  moved: false,
                }
                wasDraggedRef.current = false
                setDragging(true)
              }}
              onPointerMove={e => {
                if (!dragStateRef.current.active || !trackRef.current) return
                const dx = e.clientX - dragStateRef.current.startX
                if (Math.abs(dx) > 6) {
                  dragStateRef.current.moved = true
                  wasDraggedRef.current = true
                }
                if (dragStateRef.current.moved) {
                  trackRef.current.scrollLeft = dragStateRef.current.startScroll - dx
                }
              }}
              onPointerUp={() => {
                dragStateRef.current.active = false
                setDragging(false)
                window.setTimeout(() => {
                  wasDraggedRef.current = false
                }, 60)
              }}
              onPointerCancel={() => {
                dragStateRef.current.active = false
                setDragging(false)
                wasDraggedRef.current = false
              }}
              className={`hm-gallery-track outline-none ${
                shouldCenterFew ? 'hm-gallery-track--centered' : ''
              } ${dragging ? 'cursor-grabbing' : ''}`}
            >
              {mentors.map((mentor, idx) => (
                <motion.div
                  key={mentor.id}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${idx + 1} of ${mentors.length}`}
                  initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                  animate={inView ? { opacity: 1, y: 0 } : undefined}
                  transition={{
                    duration: 0.48,
                    delay: reduceMotion ? 0 : Math.min(idx * 0.075, 0.35),
                    ease: EASE,
                  }}
                  className="hm-poster-slide"
                >
                  <MentorPoster
                    mentor={mentor}
                    index={idx}
                    eager={idx < 4}
                    wasDraggedRef={wasDraggedRef}
                  />
                </motion.div>
              ))}
            </div>

            {overflows && mentors.length > 1 && (
              <div className="mt-5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2" aria-hidden="true">
                  {mentors.map((m, idx) => (
                    <span
                      key={m.id}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        idx === activeIndex ? 'w-7 bg-[#FAF7F2]' : 'w-1.5 bg-[#FAF7F2]/30'
                      }`}
                    />
                  ))}
                </div>
                <p className="text-[12.5px] font-medium text-[#E8CDD0]/85 tabular-nums">
                  {activeIndex + 1} / {mentors.length}
                </p>
              </div>
            )}

            <p className="visually-hidden" role="status" aria-live="polite">
              {announcement}
            </p>
          </div>
        )}
      </div>
    </section>
  )
}
