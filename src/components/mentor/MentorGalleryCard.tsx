import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Globe, LayoutGrid, Grid3x3, Sparkles, User } from 'lucide-react'
import { formatMentorStartingPrice } from '@/lib/calendar'
import type { Mentor } from '@/types'
import './mentorGallery.css'

export type MentorGridDensity = 'comfortable' | 'compact'

const DENSITY_STORAGE_KEY = 'helpamart_mentor_grid_density_v1'

export function readStoredMentorDensity(): MentorGridDensity {
  if (typeof window === 'undefined') return 'comfortable'
  try {
    const val = window.localStorage.getItem(DENSITY_STORAGE_KEY)
    return val === 'compact' ? 'compact' : 'comfortable'
  } catch {
    return 'comfortable'
  }
}

export function writeStoredMentorDensity(density: MentorGridDensity) {
  try {
    window.localStorage.setItem(DENSITY_STORAGE_KEY, density)
  } catch {
    // ignore storage errors
  }
}

/**
 * Returns a responsive CSS Grid class string that keeps 1–3 cards centered and
 * well-proportioned (~270–330px desktop) while filling 4–5 columns on wide screens.
 */
export function getMentorGridClass(count: number, density: MentorGridDensity = 'comfortable'): string {
  const gap = density === 'compact' ? 'gap-4' : 'gap-5 lg:gap-6'
  if (count === 1) return `mx-auto grid max-w-[330px] grid-cols-1 ${gap}`
  if (count === 2) return `mx-auto grid max-w-[680px] grid-cols-1 min-[520px]:grid-cols-2 ${gap}`
  if (count === 3) {
    return `mx-auto grid max-w-[1030px] grid-cols-1 min-[520px]:grid-cols-2 lg:grid-cols-3 ${gap}`
  }
  if (density === 'compact') {
    return `grid grid-cols-1 min-[480px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 ${gap}`
  }
  return `grid grid-cols-1 min-[520px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 ${gap}`
}

function formatConfiguredPrice(priceCents: number | null | undefined, currency = 'INR'): string | null {
  if (typeof priceCents !== 'number' || Number.isNaN(priceCents) || priceCents <= 0) return null
  const amount = Math.round(priceCents / 100)
  if (currency === 'INR') return `₹${amount}`
  if (currency === 'USD') return `$${amount}`
  if (currency === 'EUR') return `€${amount}`
  if (currency === 'GBP') return `£${amount}`
  return `${currency} ${amount}`
}

export interface MentorGalleryCardProps {
  mentor: Partial<Mentor> & {
    id: string
    name: string
    slug?: string
    isDemo?: boolean
  }
  density?: MentorGridDensity
  previewMode?: boolean
  availabilitySummary?: string | null
  placeholderName?: string
  placeholderRole?: string
  placeholderIntro?: string
}

/**
 * Compact, editorial Mentor Gallery card shared across Homepage discovery,
 * /find-mentor, and the Become a Mentor live profile preview.
 * Strictly renders only genuine fields — never fabricates badges, ratings, or counts.
 */
export function MentorGalleryCard({
  mentor,
  density = 'comfortable',
  previewMode = false,
  availabilitySummary,
  placeholderName = 'Your name',
  placeholderRole = 'Your professional headline',
  placeholderIntro = 'Your short introduction will appear here as you write it.',
}: MentorGalleryCardProps) {
  const [imgFailed, setImgFailed] = useState(false)
  const isCompact = density === 'compact'
  const isDemo = Boolean(mentor.isDemo)
  const isVerified = !previewMode && !isDemo && mentor.isVerified === true
  const hasPhoto = Boolean(mentor.photoUrl) && !imgFailed

  const displayName = mentor.name?.trim() || (previewMode ? placeholderName : 'Mentor')
  const isPlaceholderName = previewMode && !mentor.name?.trim()
  const displayRole = mentor.role?.trim() || (previewMode ? placeholderRole : '')
  const companyLabel =
    mentor.company && mentor.company !== 'Sample Preview' ? mentor.company.trim() : ''
  const displayIntro = mentor.intro?.trim() || (previewMode ? placeholderIntro : '')
  const isPlaceholderIntro = previewMode && !mentor.intro?.trim()

  const services = Array.isArray(mentor.services) ? mentor.services : []
  const configuredPrice =
    formatMentorStartingPrice(
      mentor.startingPriceCents,
      services.length || 1,
      services[0]?.currency || 'INR',
    ) ?? formatConfiguredPrice(mentor.startingPriceCents, services[0]?.currency || 'INR')

  const firstServiceDuration =
    previewMode && services[0]?.durationMinutes ? `${services[0].durationMinutes} min` : null

  const openDaysCount = Array.isArray(mentor.availability)
    ? mentor.availability.filter(r => r.enabled).length
    : 0
  const availabilityLabel =
    availabilitySummary ??
    mentor.availabilityPreview ??
    (openDaysCount > 0 ? (previewMode ? `${openDaysCount} days open` : 'Open slots') : null)

  const skills = Array.isArray(mentor.skills) && mentor.skills.length > 0
    ? mentor.skills
    : Array.isArray(mentor.categories)
      ? mentor.categories
      : []
  const maxChips = isCompact ? 2 : 3
  const visibleSkills = skills.slice(0, maxChips)
  const extraSkills = Math.max(0, skills.length - maxChips)

  const languages = Array.isArray(mentor.languages) ? mentor.languages.filter(Boolean) : []
  const hasRealRating =
    !previewMode &&
    !isDemo &&
    typeof mentor.rating === 'number' &&
    typeof mentor.reviewCount === 'number'

  const insightText =
    mentor.intro?.trim() ||
    (skills.length > 0 ? `Guides on ${skills.slice(0, 3).join(' · ')}` : '')

  const cardInner = (
    <>
      {/* Editorial Portrait Area */}
      <div className={`mg-photo-wrap ${isCompact ? 'mg-photo-wrap--compact' : 'mg-photo-wrap--comfortable'}`}>
        {hasPhoto ? (
          <img
            key={mentor.photoUrl}
            src={mentor.photoUrl!}
            alt={previewMode ? 'Your mentor portrait preview' : `${displayName}, ${displayRole}`}
            loading={previewMode ? 'eager' : 'lazy'}
            decoding="async"
            className={`mg-photo ${previewMode ? 'mg-photo-reveal' : ''}`}
            onError={() => setImgFailed(true)}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#F2EDE3] via-[#EAE7F8] to-[#E6EFE0]">
            {isPlaceholderName ? (
              <User
                className={`text-ink/40 ${isCompact ? 'h-10 w-10' : 'h-12 w-12'}`}
                strokeWidth={1.5}
                aria-hidden="true"
              />
            ) : (
              <span className={`font-display font-bold text-ink/75 ${isCompact ? 'text-4xl' : 'text-5xl'}`}>
                {(displayName || '?').slice(0, 1).toUpperCase()}
              </span>
            )}
          </div>
        )}

        <div className="mg-photo-scrim" aria-hidden="true" />

        {/* Top Badge — Verified ONLY when genuinely verified */}
        {previewMode ? (
          <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-white/92 backdrop-blur-sm border border-ink/12 px-2.5 py-0.5 text-[10.5px] font-semibold text-ink">
            <Sparkles className="h-3 w-3 text-[#4A3B8C]" aria-hidden="true" />
            Live draft
          </span>
        ) : isDemo ? (
          <span className="absolute top-2.5 left-2.5 rounded-full bg-white/92 backdrop-blur-sm border border-ink/12 px-2.5 py-0.5 text-[10.5px] font-semibold text-ink">
            Demo Preview
          </span>
        ) : isVerified ? (
          <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-lime border border-ink/15 px-2.5 py-0.5 text-[10.5px] font-bold text-ink shadow-sm">
            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            Verified
          </span>
        ) : null}

        {/* Availability Pill (tucks out cleanly on spotlight hover) */}
        {availabilityLabel && (
          <span className="mg-availability absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full bg-ink/82 backdrop-blur-sm px-2.5 py-0.5 text-[10.5px] font-medium text-white">
            <span className="h-1.5 w-1.5 rounded-full bg-lime" aria-hidden="true" />
            {availabilityLabel}
          </span>
        )}

        {/* Quick-Insight Spotlight Overlay (hover & focus-visible only, zero layout shift) */}
        {!previewMode && insightText && (
          <div className="mg-insight" aria-hidden="true">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-lime mb-1">
              Focus preview
            </p>
            <p className="text-[11.5px] leading-snug text-white/95 line-clamp-2">
              {insightText}
            </p>
          </div>
        )}
      </div>

      {/* Structured Information Area */}
      <div className={`flex flex-1 flex-col ${isCompact ? 'p-4' : 'p-4 sm:p-5'}`}>
        <div className="flex items-start justify-between gap-2">
          <h3
            className={`font-display font-bold tracking-[-0.015em] leading-snug truncate ${
              isCompact ? 'text-[15px]' : 'text-[16.5px]'
            } ${isPlaceholderName ? 'text-muted italic font-medium' : 'text-ink'}`}
          >
            {displayName}
          </h3>
          {hasRealRating && (
            <span className="text-[11px] font-semibold text-ink shrink-0 pt-0.5">
              ★ {mentor.rating!.toFixed(1)}
              <span className="text-secondary font-normal"> ({mentor.reviewCount})</span>
            </span>
          )}
        </div>

        <p
          className={`mt-0.5 truncate ${
            isCompact ? 'text-[12px]' : 'text-[12.5px]'
          } ${previewMode && !mentor.role?.trim() ? 'text-muted italic' : 'text-secondary'}`}
        >
          {displayRole}
          {companyLabel ? ` · ${companyLabel}` : ''}
        </p>

        {displayIntro && (
          <p
            className={`mt-2.5 leading-relaxed ${
              isCompact ? 'text-[12px] line-clamp-1' : 'text-[12.5px] line-clamp-2'
            } ${isPlaceholderIntro ? 'text-muted italic' : 'text-secondary'}`}
          >
            {displayIntro}
          </p>
        )}

        {/* Expertise Chips (max 2–3 + tasteful +N) */}
        <div className={`mt-3 flex flex-wrap gap-1.5 ${isCompact ? 'min-h-[24px]' : 'min-h-[26px]'}`}>
          {visibleSkills.length > 0 ? (
            <>
              {visibleSkills.map(skill => (
                <span
                  key={skill}
                  className={`rounded-full bg-ivory border border-warm-grey px-2.5 py-0.5 text-[10.5px] font-medium text-ink truncate max-w-[140px] ${
                    previewMode ? 'mg-chip-in' : ''
                  }`}
                >
                  {skill}
                </span>
              ))}
              {extraSkills > 0 && (
                <span className="rounded-full bg-lavender/55 border border-ink/10 px-2 py-0.5 text-[10.5px] font-semibold text-ink">
                  +{extraSkills}
                </span>
              )}
            </>
          ) : previewMode ? (
            <span className="rounded-full border border-dashed border-ink/20 bg-ivory/70 px-2.5 py-0.5 text-[10.5px] text-muted italic">
              Your expertise will appear here
            </span>
          ) : null}
        </div>

        {/* Compact Meta Row: Experience & Languages */}
        <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-secondary">
          {languages.length > 0 && (
            <span className="inline-flex items-center gap-1 truncate max-w-[175px]">
              <Globe className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>
                {languages.slice(0, isCompact ? 1 : 2).join(', ')}
                {languages.length > (isCompact ? 1 : 2)
                  ? ` +${languages.length - (isCompact ? 1 : 2)}`
                  : ''}
              </span>
            </span>
          )}
          {typeof mentor.yearsExperience === 'number' && mentor.yearsExperience > 0 && (
            <span className="shrink-0">· {mentor.yearsExperience}+ yrs</span>
          )}
          {firstServiceDuration && (
            <span className="shrink-0">· {firstServiceDuration}</span>
          )}
        </div>

        {/* Footer Action Bar — Consistently aligned via mt-auto */}
        <div className="mt-auto pt-3.5 border-t border-warm-grey/85 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="block text-[12px] font-bold text-ink truncate">
              {configuredPrice || (previewMode ? 'Set session price' : isDemo ? 'Sample profile' : 'Session options')}
            </span>
          </div>

          <span className="mg-action-pill shrink-0">
            <span>{previewMode ? 'Preview' : 'View'}</span>
            <ArrowRight className="h-3 w-3 mg-action-arrow" aria-hidden="true" />
          </span>
        </div>
      </div>
    </>
  )

  if (previewMode || !mentor.slug) {
    return (
      <article className="mg-card shadow-[0_12px_32px_rgba(21,21,21,0.06)]" aria-label="Mentor profile preview card">
        {cardInner}
      </article>
    )
  }

  return (
    <article className="h-full">
      <Link
        to={`/mentor/${mentor.slug}`}
        aria-label={`View profile for ${displayName}${displayRole ? `, ${displayRole}` : ''}`}
        className="mg-card mg-card-interactive"
      >
        {cardInner}
      </Link>
    </article>
  )
}

export function MentorDensityToggle({
  density,
  onChange,
}: {
  density: MentorGridDensity
  onChange: (next: MentorGridDensity) => void
}) {
  return (
    <div
      role="group"
      aria-label="Card display density"
      className="inline-flex items-center rounded-full border border-ink/12 bg-ivory p-0.5 shrink-0"
    >
      <button
        type="button"
        onClick={() => onChange('comfortable')}
        aria-pressed={density === 'comfortable'}
        title="Comfortable grid"
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 min-h-[34px] text-[11.5px] font-semibold transition-colors cursor-pointer ${
          density === 'comfortable'
            ? 'bg-white text-ink shadow-sm'
            : 'text-secondary hover:text-ink'
        }`}
      >
        <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Comfortable</span>
      </button>
      <button
        type="button"
        onClick={() => onChange('compact')}
        aria-pressed={density === 'compact'}
        title="Compact grid"
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 min-h-[34px] text-[11.5px] font-semibold transition-colors cursor-pointer ${
          density === 'compact'
            ? 'bg-white text-ink shadow-sm'
            : 'text-secondary hover:text-ink'
        }`}
      >
        <Grid3x3 className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Compact</span>
      </button>
    </div>
  )
}
