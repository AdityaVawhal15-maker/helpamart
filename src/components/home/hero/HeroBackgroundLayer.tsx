import { motion, useTransform } from 'framer-motion'
import type { HeroMotionState } from './useHeroMotion'

interface HeroBackgroundLayerProps {
  motionState: HeroMotionState
}

/**
 * Layers 1 & 2 of the homepage hero:
 * - Complete 16:9 study photograph fitted via aspect-preserving `contain` composition so both
 *   learner and mentor remain recognizable with balanced opacity and smooth edge blending
 * - Localized Warm Ivory wash behind left headline copy while leaving the learner visible
 */
export function HeroBackgroundLayer({ motionState }: HeroBackgroundLayerProps) {
  // Subtle cursor parallax (max 3px horizontal, 2px vertical) prevents edge reveal or cropping
  const bgX = useTransform(motionState.pointerX, [-1, 1], [-3, 3])
  const bgY = useTransform(motionState.pointerY, [-1, 1], [-2, 2])

  return (
    <div
      className="hm-hero-bg-layer"
      data-motion-paused={motionState.isMotionPaused ? 'true' : 'false'}
      aria-hidden="true"
    >
      <div className="hm-hero-photo-track">
        <motion.div
          style={
            motionState.isTouchDevice || motionState.reducedMotion
              ? undefined
              : { x: bgX, y: bgY }
          }
          className="h-full w-full"
        >
          <img
            src="/helpamart-mentorship-hero.webp"
            alt=""
            width={1024}
            height={576}
            loading="eager"
            decoding="async"
            fetchPriority="high"
            className="hm-hero-photo-breathe"
          />
        </motion.div>
      </div>

      {/* Subtle Warm Ivory wash localized strictly behind left hero headline */}
      <div className="hm-hero-headline-wash" />
    </div>
  )
}
