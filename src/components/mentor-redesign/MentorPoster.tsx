import type { MouseEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowUpRight, BadgeCheck } from 'lucide-react'
import { MentorPortrait } from './MentorPortrait'
import {
  formatConciseIdentity,
  formatShortTopic,
  formatStartingPriceLabel,
  pickPortraitPalette,
  selectTwoExpertise,
} from './mentorPresentation'
import { navigateWithPortraitTransition, saveGalleryReturnState } from '@/components/mentor/mentorTransition'
import type { Mentor } from '@/types'

export interface MentorPosterProps {
  mentor: Partial<Mentor> & { id: string; name: string; slug?: string }
  index?: number
  eager?: boolean
  previewMode?: boolean
  wasDraggedRef?: React.RefObject<boolean>
  onFocusCard?: () => void
  className?: string
}

/**
 * Medium editorial portrait poster (350x465px desktop target) for Meet Our Mentors
 * and Find a Mentor's signature hero print stack.
 */
export function MentorPoster({
  mentor,
  index = 0,
  eager = false,
  previewMode = false,
  wasDraggedRef,
  onFocusCard,
  className = '',
}: MentorPosterProps) {
  const navigate = useNavigate()
  const palette = pickPortraitPalette(mentor.slug || mentor.id || mentor.name, index)

  const displayName = mentor.name?.trim() || 'Mentor'
  const identity = formatConciseIdentity(mentor.role, mentor.company)
  const topics = selectTwoExpertise(mentor.skills, mentor.categories)
  const expertiseLabel = topics[0] || formatShortTopic(mentor.categories?.[0])

  const services = Array.isArray(mentor.services) ? mentor.services : []
  const hasFree = services.some(s => s?.active !== false && s?.priceCents === 0)
  const priceLabel = formatStartingPriceLabel(
    mentor.startingPriceCents,
    services.length || 1,
    services[0]?.currency || 'INR',
    hasFree,
  )

  function handleNavigate(e: MouseEvent<HTMLAnchorElement>) {
    if (wasDraggedRef?.current) {
      e.preventDefault()
      return
    }
    if (
      previewMode ||
      !mentor.slug ||
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey
    ) {
      return
    }
    e.preventDefault()
    saveGalleryReturnState(window.location.search)
    navigateWithPortraitTransition(navigate, `/mentor/${mentor.slug}`)
  }

  return (
    <article
      className={`hm-poster-card group ${className}`}
      style={{ backgroundColor: palette.bg, color: '#201E20' }}
    >
      {/* Upper 33% Editorial Typographic Header */}
      <div className="relative z-[3] px-6 pt-6 pb-3 flex flex-col gap-1.5 shrink-0">
        <p className="text-[12.5px] font-medium tracking-[0.01em] text-[#3B3336] truncate">
          {expertiseLabel}
        </p>

        <h3 className="hm-ed-poster-name text-[#201E20] flex items-center gap-1.5 flex-wrap">
          {mentor.slug && !previewMode ? (
            <Link
              to={`/mentor/${mentor.slug}`}
              onClick={handleNavigate}
              onFocus={onFocusCard}
              className="focus:outline-none after:absolute after:inset-0 after:z-[4]"
            >
              <span>{displayName}</span>
            </Link>
          ) : (
            <span>{displayName}</span>
          )}
          {mentor.isVerified === true && !previewMode && (
            <BadgeCheck
              className="h-[20px] w-[20px] shrink-0 text-[#501C2B]"
              aria-label="Verified mentor"
              strokeWidth={2.2}
            />
          )}
        </h3>

        <p className="text-[14.5px] leading-[1.42] text-[#383335] line-clamp-2">
          {identity}
        </p>
      </div>

      {/* Lower 67% Human Portrait anchored smoothly along bottom edge */}
      <div className="relative flex-1 min-h-0 w-full mt-auto">
        <MentorPortrait
          src={mentor.photoUrl}
          name={displayName}
          alt={`${displayName}, ${identity}`}
          identifier={mentor.slug || mentor.id}
          indexHint={index}
          palette={palette}
          variant="poster"
          eager={eager}
        />

        {/* Expanding Bottom-Left Ivory Action Pill */}
        <span className="hm-poster-action pointer-events-none" aria-hidden="true">
          <ArrowUpRight className="h-[18px] w-[18px] hm-poster-action-arrow shrink-0" strokeWidth={2.1} />
          <span className="hm-poster-action-label">View profile</span>
        </span>

        {/* Subdued Bottom-Right Fee Badge when configured */}
        {priceLabel && (
          <span
            className="pointer-events-none absolute right-[18px] bottom-[20px] z-[5] rounded-full border px-3 py-1 text-[12px] font-semibold tabular-nums backdrop-blur-[2px]"
            style={{
              backgroundColor: 'rgba(250, 247, 242, 0.9)',
              borderColor: 'rgba(32, 30, 32, 0.12)',
              color: '#201E20',
            }}
          >
            {priceLabel === 'Free' ? 'Free session' : priceLabel}
          </span>
        )}
      </div>
    </article>
  )
}
