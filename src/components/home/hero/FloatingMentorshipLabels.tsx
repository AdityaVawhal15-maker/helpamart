import type { CSSProperties } from 'react'
import { motion, useTransform } from 'framer-motion'
import {
  BriefcaseBusiness,
  Building2,
  Cpu,
  GraduationCap,
  MessageCircle,
  Rocket,
  Sprout,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import type { HeroMotionState } from './useHeroMotion'

interface FloatingLabelConfig {
  id: string
  label: string
  Icon: LucideIcon
  tone?: 'default' | 'lavender' | 'porcelain'
  accentDot?: boolean
  size?: 'sm' | 'md' | 'lg'
  /** Parallax depth multiplier kept restrained inside safe right-side zones */
  depth: number
  /** Restrained ambient floating amplitude: 2-4px X, 4-8px Y, <=1deg rot, 6-10s dur */
  dx: number
  dy: number
  rot: number
  duration: number
  delay: number
  desktopPos: string
  visibilityTier: 'all' | 'tablet' | 'lg' | 'xl'
}

const FLOATING_LABELS: FloatingLabelConfig[] = [
  {
    id: 'career',
    label: 'Career',
    Icon: BriefcaseBusiness,
    tone: 'default',
    accentDot: true,
    size: 'lg',
    depth: 0.9,
    dx: 3,
    dy: 6,
    rot: 0.9,
    duration: 7.2,
    delay: 0.0,
    desktopPos: 'lg:top-[0%] lg:left-[0%]',
    visibilityTier: 'all',
  },
  {
    id: 'ai-tech',
    label: 'AI & Technology',
    Icon: Cpu,
    tone: 'lavender',
    size: 'md',
    depth: 0.45,
    dx: 3.5,
    dy: -5,
    rot: -0.8,
    duration: 8.4,
    delay: 0.7,
    desktopPos: 'lg:top-[1%] lg:left-[34%]',
    visibilityTier: 'all',
  },
  {
    id: 'academics',
    label: 'Academics',
    Icon: GraduationCap,
    tone: 'porcelain',
    size: 'sm',
    depth: 0.6,
    dx: -2.5,
    dy: 6,
    rot: 0.9,
    duration: 9.0,
    delay: 1.4,
    desktopPos: 'xl:top-[11%] xl:right-[6%]',
    visibilityTier: 'xl',
  },
  {
    id: 'communication',
    label: 'Communication',
    Icon: MessageCircle,
    tone: 'lavender',
    size: 'md',
    depth: 0.95,
    dx: 3,
    dy: 7,
    rot: -0.9,
    duration: 7.8,
    delay: 0.4,
    desktopPos: 'lg:top-[18%] lg:left-[-2%]',
    visibilityTier: 'all',
  },
  {
    id: 'skills',
    label: 'Skills',
    Icon: Zap,
    tone: 'default',
    accentDot: true,
    size: 'sm',
    depth: 0.45,
    dx: -3,
    dy: -6,
    rot: 0.8,
    duration: 6.8,
    delay: 1.1,
    desktopPos: 'lg:top-[28%] lg:right-[4%]',
    visibilityTier: 'tablet',
  },
  {
    id: 'personal-growth',
    label: 'Personal Growth',
    Icon: Sprout,
    tone: 'default',
    size: 'lg',
    depth: 0.7,
    dx: 2.5,
    dy: 7,
    rot: -0.7,
    duration: 8.8,
    delay: 0.9,
    desktopPos: 'lg:top-[38%] lg:left-[-3%]',
    visibilityTier: 'all',
  },
  {
    id: 'business',
    label: 'Business',
    Icon: Building2,
    tone: 'porcelain',
    size: 'md',
    depth: 0.85,
    dx: -3.5,
    dy: -6,
    rot: 0.95,
    duration: 7.5,
    delay: 1.6,
    desktopPos: 'xl:top-[48%] xl:right-[5%]',
    visibilityTier: 'xl',
  },
  {
    id: 'entrepreneurship',
    label: 'Entrepreneurship',
    Icon: Rocket,
    tone: 'lavender',
    size: 'sm',
    depth: 0.5,
    dx: 2.5,
    dy: 5.5,
    rot: -0.8,
    duration: 9.4,
    delay: 0.55,
    desktopPos: 'lg:top-[64%] lg:right-[6%]',
    visibilityTier: 'lg',
  },
]

interface FloatingPillItemProps {
  item: FloatingLabelConfig
  motionState: HeroMotionState
}

function FloatingPillItem({ item, motionState }: FloatingPillItemProps) {
  const maxShift = 3 + item.depth * 4.5 // ~5px distant up to ~7.5px foreground inside safe area
  const parallaxX = useTransform(motionState.pointerX, [-1, 1], [-maxShift, maxShift])
  const parallaxY = useTransform(motionState.pointerY, [-1, 1], [-maxShift * 0.8, maxShift * 0.8])

  const Icon = item.Icon

  const sizeCls =
    item.size === 'lg'
      ? 'px-4 py-2.5 text-[13.5px] xl:text-[14.5px] font-semibold'
      : item.size === 'sm'
        ? 'px-3.5 py-2 text-[13px] font-medium'
        : 'px-4 py-[9px] text-[13.5px] xl:text-[14px] font-medium'

  const toneCls =
    item.tone === 'lavender'
      ? 'hm-category-pill--lavender'
      : item.tone === 'porcelain'
        ? 'hm-category-pill--porcelain'
        : ''

  const visibilityCls =
    item.visibilityTier === 'all'
      ? 'inline-flex'
      : item.visibilityTier === 'tablet'
        ? 'hidden md:inline-flex'
        : item.visibilityTier === 'lg'
          ? 'hidden lg:inline-flex'
          : 'hidden xl:inline-flex'

  const cssVars = {
    '--hm-dx': `${item.dx}px`,
    '--hm-dy': `${item.dy}px`,
    '--hm-rot': `${item.rot}deg`,
    '--hm-dur': `${item.duration}s`,
    '--hm-delay': `${item.delay}s`,
  } as CSSProperties

  return (
    <motion.div
      initial={motionState.reducedMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.65, delay: 0.22 + item.delay * 0.12, ease: [0.16, 1, 0.3, 1] }}
      style={
        motionState.isTouchDevice || motionState.reducedMotion
          ? undefined
          : { x: parallaxX, y: parallaxY }
      }
      className={`${visibilityCls} lg:absolute ${item.desktopPos} pointer-events-none select-none`}
    >
      <div className="hm-float-pill-anim" style={cssVars}>
        <span className={`hm-category-pill ${toneCls} ${sizeCls}`}>
          <Icon className="h-4 w-4 shrink-0 text-[#211D25]" aria-hidden="true" />
          <span>{item.label}</span>
          {item.accentDot && (
            <span
              className="h-2 w-2 rounded-full bg-[#E4FF3B] border border-[#211D25]/25 shrink-0"
              aria-hidden="true"
            />
          )}
        </span>
      </div>
    </motion.div>
  )
}

interface FloatingMentorshipLabelsProps {
  motionState: HeroMotionState
}

/**
 * Layers 3 & 4: Quiet muted Heather Purple arcs framed outside faces + balanced floating words.
 */
export function FloatingMentorshipLabels({ motionState }: FloatingMentorshipLabelsProps) {
  return (
    <div
      className="relative w-full pointer-events-none select-none"
      data-motion-paused={motionState.isMotionPaused ? 'true' : 'false'}
      aria-hidden="true"
    >
      {/* Subtle low-opacity SVG connection curve strictly above & peripheral to study faces */}
      <svg
        viewBox="0 0 520 480"
        fill="none"
        className="hidden xl:block absolute inset-0 h-full w-full pointer-events-none"
      >
        <path
          d="M 38 32 C 165 10, 315 24, 448 68"
          stroke="#987ED6"
          strokeWidth="1.1"
          strokeOpacity="0.16"
          strokeLinecap="round"
        />
        <path
          d="M 38 32 C 165 10, 315 24, 448 68"
          stroke="#987ED6"
          strokeWidth="1.75"
          strokeDasharray="34 250"
          strokeLinecap="round"
          className="hm-svg-pulse"
        />
      </svg>

      {/* Safe right clearance (lg:pr-6 xl:pr-8) adds to container padding to stay 40-64px clear */}
      <div className="relative z-[2] flex flex-wrap items-center gap-2.5 sm:gap-3 lg:block lg:h-[440px] xl:h-[470px] lg:pr-6 xl:pr-8">
        {FLOATING_LABELS.map(item => (
          <FloatingPillItem key={item.id} item={item} motionState={motionState} />
        ))}
      </div>
    </div>
  )
}
