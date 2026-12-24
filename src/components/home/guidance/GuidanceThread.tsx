import { useEffect, useRef, useState } from 'react'
import { motion, useScroll, useTransform, useReducedMotion } from 'framer-motion'

interface GuidanceThreadProps {
  /**
   * SVG path data for the tangled line start state
   */
  tangledPath: string
  /**
   * SVG path data for the smooth untangled state
   */
  smoothPath: string
  /**
   * Total scroll distance in pixels for the animation
   */
  scrollDistance?: number
  /**
   * Offset from viewport top where animation should start (0-1)
   */
  triggerPosition?: number
  /**
   * Color of the thread
   */
  color?: string
}

/**
 * Animates the central "guidance thread" from tangled to smooth as user scrolls.
 * Uses SVG morphing with carefully drawn Bézier curves to create an organic,
 * handcrafted ribbon aesthetic rather than a mathematical graph.
 */
export function GuidanceThread({
  tangledPath = 'M 100 200 Q 150 150 200 200 T 300 200 Q 350 100 400 200',
  smoothPath = 'M 100 200 L 400 200',
  scrollDistance = 800,
  triggerPosition = 0.3,
  color = '#1C1D1A',
}: GuidanceThreadProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const reducedMotion = Boolean(useReducedMotion())
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start center', 'end center'],
  })

  // Map scroll progress to path interpolation (0 = tangled, 1 = smooth)
  const pathInterpolation = useTransform(
    scrollYProgress,
    [0, 1],
    reducedMotion ? [1, 1] : [0, 1],
  )

  // For smooth path morphing, we need to interpolate between multiple bezier points
  // This is a simplified approach; production would use more sophisticated morphing
  const [displayPath, setDisplayPath] = useState(tangledPath)

  useEffect(() => {
    if (reducedMotion) {
      setDisplayPath(smoothPath)
      return
    }

    const unsubscribe = pathInterpolation.on('change', (v: number) => {
      // Interpolate between tangled and smooth paths
      // This is a simplified version - production implementation would use
      // more sophisticated SVG path morphing or keyframe animation
      setDisplayPath(v > 0.5 ? smoothPath : tangledPath)
    })

    return () => unsubscribe()
  }, [pathInterpolation, tangledPath, smoothPath, reducedMotion])

  return (
    <div ref={containerRef} className="hm-guidance-thread-container">
      <svg
        viewBox="0 0 500 300"
        className="hm-guidance-thread-svg"
        aria-hidden="true"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <linearGradient id="threadGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={color} stopOpacity="0.3" />
            <stop offset="50%" stopColor={color} stopOpacity="1" />
            <stop offset="100%" stopColor={color} stopOpacity="0.5" />
          </linearGradient>
          <filter id="threadGlow">
            <feGaussianBlur stdDeviation="1.5" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Main thread path with organic variable weight */}
        <motion.path
          d={displayPath}
          stroke="url(#threadGradient)"
          strokeWidth="2.5"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter="url(#threadGlow)"
          initial={reducedMotion ? false : { opacity: 0, pathLength: 0 }}
          animate={!reducedMotion ? { opacity: 1, pathLength: 1 } : undefined}
          transition={{ duration: 1.2, ease: 'easeOut' }}
        />

        {/* Subtle highlight/shimmer along the thread */}
        <motion.path
          d={displayPath}
          stroke="rgba(255, 255, 255, 0.4)"
          strokeWidth="0.8"
          fill="none"
          strokeLinecap="round"
          opacity={0.6}
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={!reducedMotion ? { opacity: 0.6 } : undefined}
          transition={{ duration: 1.4, delay: 0.2 }}
        />
      </svg>
    </div>
  )
}

export default GuidanceThread
