import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Pause, Play, Sparkles } from 'lucide-react'
import { MentorPoster } from './MentorPoster'
import type { Mentor } from '@/types'

const EASE = [0.22, 1, 0.36, 1] as const

export interface FeaturedMentorStackProps {
  mentors: Mentor[]
  isFiltering?: boolean
  loading?: boolean
}

/**
 * Interactive layered collection of 3 mentor portrait prints in the Find a Mentor hero.
 * - Left tilted -7deg, right tilted +7deg, centre sitting slightly forward (0deg).
 * - Staggered rise entry (~850ms total), subtle pointer parallax (<=2.5deg / 8px),
 *   soft automatic rotation every 6s (paused on hover, focus, filtering, or reduced-motion).
 */
export function FeaturedMentorStack({
  mentors,
  isFiltering = false,
  loading = false,
}: FeaturedMentorStackProps) {
  const reduceMotion = useReducedMotion()
  const wrapRef = useRef<HTMLDivElement>(null)
  const [rotationIdx, setRotationIdx] = useState(0)
  const [paused, setPaused] = useState(false)
  const [hovering, setHovering] = useState(false)
  const [pointer, setPointer] = useState({ x: 0, y: 0 })

  useEffect(() => {
    setRotationIdx(0)
  }, [mentors.length, isFiltering])

  const shouldRotate =
    !loading &&
    mentors.length > 3 &&
    !isFiltering &&
    !paused &&
    !hovering &&
    !reduceMotion

  useEffect(() => {
    if (!shouldRotate) return
    const timer = window.setInterval(() => {
      setRotationIdx(idx => (idx + 1) % mentors.length)
    }, 6000)
    return () => window.clearInterval(timer)
  }, [shouldRotate, mentors.length])

  if (loading) {
    return (
      <div className="relative mx-auto h-[350px] w-full max-w-[440px] flex items-center justify-center">
        <div className="h-[310px] w-[235px] rounded-[24px] bg-[#E7E7E5]/80 animate-pulse border border-[#E6DFDA]" />
      </div>
    )
  }

  if (mentors.length === 0) {
    return (
      <div className="mx-auto w-full max-w-[420px] rounded-[26px] border border-[#E6DFDA] bg-[#F3EDE6] p-8 text-left shadow-[0_14px_34px_rgba(32,30,32,0.06)]">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#501C2B] text-[#FAF7F2] mb-5">
          <Sparkles className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="font-display text-[13px] font-semibold uppercase tracking-[0.14em] text-[#722F42]">
          Discovery Archive
        </p>
        <h2 className="hm-ed-display mt-2 text-2xl font-bold text-[#201E20]">
          Real guidance from verified mentors.
        </h2>
        <p className="mt-2.5 text-[15px] leading-relaxed text-[#615D60]">
          Refine your search term or clear active filters to browse every available conversation
          format across Helpamart.
        </p>
      </div>
    )
  }

  // Build up to 3 distinct mentors without duplicating when pool < 3
  const visibleMentors: Mentor[] = []
  const total = mentors.length
  const take = Math.min(3, total)
  for (let i = 0; i < take; i += 1) {
    visibleMentors.push(mentors[(rotationIdx + i) % total])
  }

  // Slot ordering: [left (-7deg), right (+7deg), center (forward)]
  const slots =
    visibleMentors.length === 1
      ? [{ mentor: visibleMentors[0], role: 'center' as const }]
      : visibleMentors.length === 2
        ? [
            { mentor: visibleMentors[0], role: 'left' as const },
            { mentor: visibleMentors[1], role: 'right' as const },
          ]
        : [
            { mentor: visibleMentors[0], role: 'left' as const },
            { mentor: visibleMentors[2], role: 'right' as const },
            { mentor: visibleMentors[1], role: 'center' as const },
          ]

  return (
    <div
      ref={wrapRef}
      onPointerMove={e => {
        if (reduceMotion || !wrapRef.current) return
        const r = wrapRef.current.getBoundingClientRect()
        const nx = (e.clientX - r.left) / r.width - 0.5
        const ny = (e.clientY - r.top) / r.height - 0.5
        setPointer({ x: nx, y: ny })
      }}
      onPointerEnter={() => setHovering(true)}
      onPointerLeave={() => {
        setHovering(false)
        setPointer({ x: 0, y: 0 })
      }}
      className="relative mx-auto w-full max-w-[470px] h-[350px] lg:h-[385px] select-none"
      aria-label="Featured mentor portrait collection"
    >
      {slots.map(({ mentor, role }, stackPos) => {
        const isCenter = role === 'center'
        const isLeft = role === 'left'
        const baseRotate = isCenter ? 0 : isLeft ? -7 : 7
        const baseX = isCenter ? 0 : isLeft ? -96 : 96
        const baseY = isCenter ? -6 : 16
        const depthMul = isCenter ? 1 : 0.6
        const parallaxX = reduceMotion ? 0 : pointer.x * 12 * depthMul
        const parallaxY = reduceMotion ? 0 : pointer.y * 8 * depthMul
        const parallaxRot = reduceMotion ? 0 : pointer.x * 2.4 * depthMul

        return (
          <motion.div
            key={`${mentor.id}-${role}`}
            initial={
              reduceMotion
                ? false
                : { opacity: 0, y: 40, x: '-50%', rotate: 0, scale: 0.94 }
            }
            animate={{
              opacity: 1,
              x: `calc(-50% + ${baseX + parallaxX}px)`,
              y: baseY + parallaxY,
              rotate: baseRotate + parallaxRot,
              scale: isCenter ? 1 : 0.91,
            }}
            transition={{
              opacity: { duration: 0.55, delay: stackPos * 0.14, ease: EASE },
              y: { duration: 0.65, delay: stackPos * 0.14, ease: EASE },
              rotate: { duration: 0.45, ease: EASE },
              x: { duration: 0.35, ease: EASE },
            }}
            style={{
              left: '50%',
              top: '14px',
              zIndex: isCenter ? 3 : isLeft ? 1 : 2,
              width: isCenter ? 248 : 226,
            }}
            className="absolute origin-bottom"
          >
            <div className="hm-hero-stack-card rounded-[24px] overflow-hidden shadow-[0_20px_44px_rgba(32,30,32,0.16)]">
              <MentorPoster
                mentor={mentor}
                index={stackPos}
                eager
                className="!h-[330px] lg:!h-[346px] !rounded-[24px]"
              />
            </div>
          </motion.div>
        )
      })}

      {mentors.length > 3 && !isFiltering && (
        <button
          type="button"
          onClick={() => setPaused(p => !p)}
          aria-label={paused ? 'Resume featured mentor rotation' : 'Pause featured mentor rotation'}
          className="absolute right-2 bottom-2 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E6DFDA] bg-[#FAF7F2]/95 text-[#201E20] shadow-sm hover:border-[#501C2B] hover:text-[#501C2B] transition-colors cursor-pointer"
        >
          {paused ? (
            <Play className="h-4 w-4 ml-0.5" aria-hidden="true" />
          ) : (
            <Pause className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      )}
    </div>
  )
}
