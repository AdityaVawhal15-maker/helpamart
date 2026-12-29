import type { MouseEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowUpRight, BadgeCheck, Clock, Globe } from 'lucide-react'
import { MentorPortrait } from './MentorPortrait'
import {
  deriveAvailabilityBadge,
  formatConciseIdentity,
  formatConciseSummary,
  formatStartingPriceLabel,
  pickPortraitPalette,
  selectTwoExpertise,
} from './mentorPresentation'
import { navigateWithPortraitTransition, saveGalleryReturnState } from '@/components/mentor/mentorTransition'
import type { Mentor } from '@/types'

export interface MentorHorizontalCardProps {
  mentor: Partial<Mentor> & { id: string; name: string; slug?: string }
  index?: number
  layout?: 'grid' | 'list'
  eager?: boolean
  previewMode?: boolean
  onBeforeNavigate?: (slug: string) => void
  className?: string
}

/**
 * Substantial editorial comparison card for /find-mentor (2-column generous
 * desktop grid ~560–640px wide, or full-width list row).
 * 36–40% left pastel portrait panel · 60–64% clean structured guidance brief.
 */
export function MentorHorizontalCard({
  mentor,
  index = 0,
  layout = 'grid',
  eager = false,
  previewMode = false,
  onBeforeNavigate,
  className = '',
}: MentorHorizontalCardProps) {
  const navigate = useNavigate()
  const palette = pickPortraitPalette(mentor.slug || mentor.id || mentor.name, index)

  const displayName = mentor.name?.trim() || 'Mentor'
  const identity = formatConciseIdentity(mentor.role, mentor.company)
  const summary = formatConciseSummary(mentor.intro, mentor.about, mentor.role)
  const expertisePair = selectTwoExpertise(mentor.skills, mentor.categories)

  const languages = Array.isArray(mentor.languages) ? mentor.languages.filter(Boolean) : []
  const availabilityLabel = deriveAvailabilityBadge(mentor)

  const services = Array.isArray(mentor.services) ? mentor.services : []
  const hasFree = services.some(s => s?.active !== false && s?.priceCents === 0)
  const priceLabel = formatStartingPriceLabel(
    mentor.startingPriceCents,
    services.length || 1,
    services[0]?.currency || 'INR',
    hasFree,
  )

  function handleNavigate(e: MouseEvent<HTMLAnchorElement>) {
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
    navigateWithPortraitTransition(navigate, `/mentor/${mentor.slug}`, () => {
      onBeforeNavigate?.(mentor.slug!)
    })
  }

  return (
    <article
      className={`hm-discovery-card group relative flex flex-col ${
        layout === 'list' ? 'md:flex-row md:min-h-[248px]' : 'sm:flex-row sm:min-h-[300px]'
      } ${className}`}
    >
      {/* Left 36–40%: Colored Portrait Panel */}
      <div
        className={`relative shrink-0 overflow-hidden ${
          layout === 'list'
            ? 'h-[240px] md:h-auto md:w-[260px]'
            : 'h-[248px] sm:h-auto sm:w-[38%]'
        }`}
        style={{ backgroundColor: palette.bg }}
      >
        <MentorPortrait
          src={mentor.photoUrl}
          name={displayName}
          alt={`${displayName}, ${identity}`}
          identifier={mentor.slug || mentor.id}
          indexHint={index}
          palette={palette}
          variant="discovery"
          eager={eager}
        />
      </div>

      {/* Right 60–64%: Structured Readable Content */}
      <div className="relative flex flex-1 flex-col justify-between p-5 sm:p-6 lg:p-7 min-w-0">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="hm-ed-discovery-name text-[#201E20]">
              {mentor.slug && !previewMode ? (
                <Link
                  to={`/mentor/${mentor.slug}`}
                  onClick={handleNavigate}
                  className="focus:outline-none after:absolute after:inset-0 after:z-[1]"
                >
                  {displayName}
                </Link>
              ) : (
                displayName
              )}
              {mentor.isVerified === true && !previewMode && (
                <BadgeCheck
                  className="inline-block ml-1.5 -mt-0.5 h-[19px] w-[19px] text-[#501C2B]"
                  aria-label="Verified mentor"
                  strokeWidth={2.2}
                />
              )}
            </h3>
          </div>

          <p className="mt-1 text-[15px] font-medium leading-[1.38] text-[#501C2B] line-clamp-2">
            {identity}
          </p>

          <p
            className={`mt-2.5 text-[15.5px] leading-[1.52] text-[#615D60] ${
              layout === 'list' ? 'line-clamp-2 max-w-[68ch]' : 'line-clamp-3'
            }`}
          >
            {summary}
          </p>

          {/* Up to Two Meaningful Expertise Categories */}
          {expertisePair.length > 0 && (
            <div className="mt-3.5 flex flex-wrap gap-2">
              {expertisePair.map(topic => (
                <span
                  key={topic}
                  className="inline-flex items-center rounded-lg bg-[#F3EDE6] border border-[#E6DFDA] px-2.5 py-1 text-[12.5px] font-semibold text-[#201E20]"
                >
                  {topic}
                </span>
              ))}
            </div>
          )}

          {/* Genuine Experience, Languages, and Availability */}
          <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13.5px] text-[#615D60]">
            {typeof mentor.yearsExperience === 'number' && mentor.yearsExperience > 0 && (
              <span className="font-medium text-[#201E20] tabular-nums">
                {mentor.yearsExperience}+ yrs experience
              </span>
            )}
            {languages.length > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5 text-[#722F42] shrink-0" aria-hidden="true" />
                <span>
                  {languages.slice(0, 3).join(', ')}
                  {languages.length > 3 ? ` +${languages.length - 3}` : ''}
                </span>
              </span>
            )}
            {availabilityLabel && (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#501C2B]">
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{availabilityLabel}</span>
              </span>
            )}
          </div>
        </div>

        {/* Hairline Divider & Starting Price + View Profile Action */}
        <div className="mt-5 pt-4 border-t border-[#E6DFDA] flex items-center justify-between gap-3">
          <div>
            {priceLabel ? (
              <p className="font-display font-bold text-[17px] text-[#201E20] tabular-nums">
                {priceLabel === 'Free' ? 'Free session' : priceLabel}
              </p>
            ) : (
              <p className="text-[14px] font-medium text-[#615D60]">
                1:1 guidance sessions
              </p>
            )}
          </div>

          <span className="hm-discovery-cta relative z-[2] inline-flex items-center gap-2 rounded-xl bg-[#501C2B] text-[#FAF7F2] px-4 min-h-[44px] text-[14.5px] font-display font-semibold pointer-events-none shrink-0">
            <span>View profile</span>
            <ArrowUpRight className="h-4 w-4 hm-discovery-arrow" aria-hidden="true" />
          </span>
        </div>
      </div>
    </article>
  )
}
