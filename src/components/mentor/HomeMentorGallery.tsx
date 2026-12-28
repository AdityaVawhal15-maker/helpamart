import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import './mentorExperience.css'

export interface HomeMentorGalleryProps {
  count: number
  label?: string
  children: ReactNode
}

/**
 * Horizontal mentor showcase gallery for the homepage.
 * - 1–3 mentors: centered balanced cards without stretching.
 * - Exactly 4 mentors on desktop: clean 4×1 balanced row with controls hidden.
 * - >4 mentors (or mobile overflow): native scroll-snap track with prev/next
 *   buttons, keyboard navigation, polite live announcements, and progress bar.
 * Zero fake infinite looping. Zero auto-rotation.
 */
export function HomeMentorGallery({
  count,
  label = 'Featured mentors',
  children,
}: HomeMentorGalleryProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const prevBtnRef = useRef<HTMLButtonElement>(null)
  const nextBtnRef = useRef<HTMLButtonElement>(null)
  const [overflows, setOverflows] = useState(false)
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(false)
  const [progress, setProgress] = useState(0)
  const [thumbPct, setThumbPct] = useState(40)
  const [announcement, setAnnouncement] = useState('')
  const prevIndexRef = useRef(0)

  const measure = useCallback(() => {
    const el = trackRef.current
    if (!el) return
    const maxScroll = el.scrollWidth - el.clientWidth
    const hasOverflow = maxScroll > 8
    setOverflows(hasOverflow)
    setCanPrev(el.scrollLeft > 4)
    setCanNext(hasOverflow && el.scrollLeft < maxScroll - 4)
    setThumbPct(
      hasOverflow
        ? Math.min(82, Math.max(22, Math.round((el.clientWidth / el.scrollWidth) * 100)))
        : 100,
    )
    setProgress(hasOverflow ? Math.min(1, Math.max(0, el.scrollLeft / maxScroll)) : 0)
  }, [])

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
  }, [measure, count])

  useEffect(() => {
    const el = trackRef.current
    if (!el) return
    let rafId = 0
    let settleTimer = 0

    const updateLive = () => {
      if (rafId) return
      rafId = window.requestAnimationFrame(() => {
        rafId = 0
        measure()
      })
    }

    const onSettled = () => {
      measure()
      const firstSlide = el.querySelector<HTMLElement>('.hc-home-slide')
      if (!firstSlide) return
      const step = firstSlide.offsetWidth + 20
      const idx = Math.min(count - 1, Math.max(0, Math.round(el.scrollLeft / step)))
      if (idx !== prevIndexRef.current) {
        prevIndexRef.current = idx
        setAnnouncement(`Showing mentor ${idx + 1} of ${count}`)
      }
    }

    const onScroll = () => {
      updateLive()
      if (!supportsScrollEnd) {
        globalThis.clearTimeout(settleTimer)
        settleTimer = Number(globalThis.setTimeout(onSettled, 160))
      }
    }

    const supportsScrollEnd = typeof window !== 'undefined' && 'onscrollend' in window
    el.addEventListener('scroll', onScroll, { passive: true })
    if (supportsScrollEnd) {
      el.addEventListener('scrollend', onSettled)
    }
    return () => {
      el.removeEventListener('scroll', onScroll)
      if (supportsScrollEnd) {
        el.removeEventListener('scrollend', onSettled)
      }
      if (rafId) window.cancelAnimationFrame(rafId)
      globalThis.clearTimeout(settleTimer)
    }
  }, [measure, count])

  function scrollByCard(dir: -1 | 1) {
    const el = trackRef.current
    if (!el) return
    const slide = el.querySelector<HTMLElement>('.hc-home-slide')
    const distance = slide ? slide.offsetWidth + 20 : 284
    el.scrollBy({
      left: dir * distance,
      behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    })
  }

  // Redirect focus cleanly if the focused boundary control disables itself
  useEffect(() => {
    if (!canPrev && document.activeElement === prevBtnRef.current) {
      nextBtnRef.current?.focus({ preventScroll: true })
    } else if (!canNext && document.activeElement === nextBtnRef.current) {
      prevBtnRef.current?.focus({ preventScroll: true })
    }
  }, [canPrev, canNext])

  const trackLayoutClass =
    count <= 3
      ? 'hc-home-track--fits-few'
      : count === 4
        ? 'hc-home-track--fits-4'
        : 'hc-home-track--scroll'

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      className="relative"
    >
      <div
        ref={trackRef}
        tabIndex={overflows ? 0 : undefined}
        onKeyDown={e => {
          if (!overflows) return
          if (e.target !== e.currentTarget) return
          if (e.key === 'ArrowRight') {
            e.preventDefault()
            scrollByCard(1)
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault()
            scrollByCard(-1)
          }
        }}
        className={`hc-home-track ${trackLayoutClass} outline-none focus-visible:ring-2 focus-visible:ring-[#123D3B]/40 rounded-2xl`}
      >
        {children}
      </div>

      {overflows && (
        <div className="mt-5 flex items-center justify-between gap-4">
          {/* Continuous subtle progress indicator */}
          <div
            className="h-[2.5px] flex-1 max-w-[180px] rounded-full bg-[#E5E7E8] overflow-hidden"
            aria-hidden="true"
          >
            <div
              className="h-full rounded-full bg-[#123D3B] transition-transform duration-150 origin-left"
              style={{
                width: `${thumbPct}%`,
                transform: `translateX(${progress * (((100 - thumbPct) / Math.max(1, thumbPct)) * 100)}%)`,
              }}
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              ref={prevBtnRef}
              type="button"
              onClick={() => scrollByCard(-1)}
              disabled={!canPrev}
              aria-label="Previous mentors"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E7E8] bg-white text-[#161B22] hover:border-[#123D3B] hover:text-[#123D3B] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              ref={nextBtnRef}
              type="button"
              onClick={() => scrollByCard(1)}
              disabled={!canNext}
              aria-label="Next mentors"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E7E8] bg-white text-[#161B22] hover:border-[#123D3B] hover:text-[#123D3B] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <p className="visually-hidden" role="status" aria-live="polite">
        {announcement}
      </p>
    </div>
  )
}
