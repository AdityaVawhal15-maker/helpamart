import { useEffect, useState, type MouseEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowUpRight,
  BadgeCheck,
  Clock,
  Globe,
  Grid3x3,
  LayoutGrid,
  X,
} from 'lucide-react'
import { formatMentorStartingPrice } from '@/lib/calendar'
import { FullBleedPortrait } from './FullBleedPortrait'
import { getMentorAccent, mentorAccentVars } from './mentorTheme'
import { navigateWithPortraitTransition, saveGalleryReturnState } from './mentorTransition'
import type { Mentor } from '@/types'
import './mentorExperience.css'

export type MentorGridDensity = 'comfortable' | 'compact'

const DENSITY_STORAGE_KEY = 'helpamart_mentor_grid_density_v4'

export function readStoredMentorDensity(): MentorGridDensity {
  if (typeof window === 'undefined') return 'comfortable'
  try {
    return window.localStorage.getItem(DENSITY_STORAGE_KEY) === 'compact'
      ? 'compact'
      : 'comfortable'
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

export function getDiscoveryGridClass(count: number, density: MentorGridDensity = 'comfortable'): string {
  const mode = density === 'compact' ? 'mx-grid--compact' : 'mx-grid--comfortable'
  const countClass =
    count <= 1
      ? 'mx-count-1'
      : count === 2
        ? 'mx-count-2'
        : count === 3
          ? 'mx-count-3'
          : 'mx-count-many'
  return `mx-grid ${mode} ${countClass}`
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

function dedupeExpertise(skills?: string[], categories?: string[]): string[] {
  const seen = new Set<string>()
  const merged: string[] = []
  const normalize = (val: string) =>
    val.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim()
  for (const item of [...(skills || []), ...(categories || [])]) {
    const clean = (item || '').trim()
    if (!clean) continue
    const key = normalize(clean)
    if (!key || seen.has(key)) continue
    const isDuplicateAlias =
      (key === 'ai and ml' && seen.has('ai and machine learning')) ||
      (key === 'ai and machine learning' && seen.has('ai and ml')) ||
      (key === 'career' && merged.some(m => normalize(m).startsWith('career '))) ||
      (key === 'design' && merged.some(m => normalize(m).startsWith('design '))) ||
      (key === 'business' && merged.some(m => normalize(m).startsWith('business '))) ||
      (key === 'education' && merged.some(m => normalize(m).startsWith('education '))) ||
      (key === 'technology' && merged.some(m => normalize(m).startsWith('technology ')))
    if (isDuplicateAlias) continue
    seen.add(key)
    merged.push(clean)
  }
  return merged
}

export interface MentorDiscoveryCardProps {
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
  eager?: boolean
  onBeforeNavigate?: (slug: string) => void
  selectedForTransition?: boolean
}

/**
 * Full-Bleed Portrait Discovery Card ("Portrait Focus").
 * Zero colored matte, zero duplicated biography, quiet editorial hierarchy,
 * subtle verification check, two primary topics + interactive +N popover.
 */
export function MentorDiscoveryCard({
  mentor,
  density = 'comfortable',
  previewMode = false,
  availabilitySummary,
  placeholderName = 'Your name',
  placeholderRole = 'Your professional headline',
  eager = false,
  onBeforeNavigate,
  selectedForTransition = false,
}: MentorDiscoveryCardProps) {
  const navigate = useNavigate()
  const [skillsExpanded, setSkillsExpanded] = useState(false)

  const isCompact = density === 'compact'
  const isDemo = Boolean(mentor.isDemo)
  const isVerified = !previewMode && !isDemo && mentor.isVerified === true
  const accent = getMentorAccent(mentor.slug || mentor.id || mentor.name)

  const displayName = mentor.name?.trim() || (previewMode ? placeholderName : 'Mentor')
  const isPlaceholderName = previewMode && !mentor.name?.trim()
  const displayRole = mentor.role?.trim() || (previewMode ? placeholderRole : '')
  const companyLabel =
    mentor.company && mentor.company !== 'Sample Preview' ? mentor.company.trim() : ''

  const services = Array.isArray(mentor.services) ? mentor.services : []
  const configuredPrice =
    formatMentorStartingPrice(
      mentor.startingPriceCents,
      services.length || 1,
      services[0]?.currency || 'INR',
    ) ?? formatConfiguredPrice(mentor.startingPriceCents, services[0]?.currency || 'INR')

  const openDaysCount = Array.isArray(mentor.availability)
    ? mentor.availability.filter(r => r.enabled).length
    : 0
  const availabilityLabel =
    availabilitySummary ??
    mentor.availabilityPreview ??
    (openDaysCount > 0 ? (previewMode ? `${openDaysCount} days open` : 'Open slots') : null)

  const allTopics = dedupeExpertise(mentor.skills, mentor.categories)
  const primaryTopics = allTopics.slice(0, 2)
  const extraTopics = allTopics.slice(2)

  const languages = Array.isArray(mentor.languages) ? mentor.languages.filter(Boolean) : []
  const hasRealRating =
    !previewMode &&
    !isDemo &&
    typeof mentor.rating === 'number' &&
    typeof mentor.reviewCount === 'number'

  useEffect(() => {
    if (!skillsExpanded) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSkillsExpanded(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [skillsExpanded])

  function handleLinkClick(e: MouseEvent<HTMLAnchorElement>) {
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
      style={mentorAccentVars(accent)}
      className={`mx-card ${previewMode ? '' : 'mx-card-interactive'} ${
        selectedForTransition ? 'mx-card-selected' : ''
      }`}
      aria-label={previewMode ? 'Mentor profile preview card' : undefined}
    >
      {/* 1. Edge-to-edge Full-Bleed Portrait (zero colored background, zero padding) */}
      <FullBleedPortrait
        src={mentor.photoUrl}
        alt={previewMode ? 'Your portrait preview' : `${displayName}${displayRole ? `, ${displayRole}` : ''}`}
        name={mentor.name || ''}
        variant={isCompact ? 'compact' : 'card'}
        transitionSlug={previewMode ? undefined : mentor.slug}
        eager={eager || previewMode}
        showHoverArrow={!previewMode}
        emptyMode={previewMode ? 'user-icon' : 'initial'}
      />

      {/* 2–9. Quiet Editorial Content Area */}
      <div className={`relative flex flex-1 flex-col ${isCompact ? 'p-4' : 'p-4 sm:p-5'}`}>
        <div className="flex items-start justify-between gap-2">
          <h3
            className={`font-display font-bold tracking-[-0.02em] leading-[1.2] ${
              isCompact ? 'text-[18px]' : 'text-[20px]'
            } ${isPlaceholderName ? 'text-[#596273] italic font-medium' : 'text-[#11131A]'}`}
          >
            {mentor.slug && !previewMode ? (
              <a
                href={`/mentor/${mentor.slug}`}
                onClick={handleLinkClick}
                className="focus:outline-none after:absolute after:inset-0 after:z-[1]"
              >
                {displayName}
              </a>
            ) : (
              displayName
            )}
            {isVerified && (
              <BadgeCheck
                className="inline-block ml-1.5 -mt-0.5 h-[18px] w-[18px] shrink-0 text-[#5146E5]"
                aria-label="Verified mentor"
                strokeWidth={2}
              />
            )}
          </h3>

          {previewMode ? (
            <span className="rounded-full bg-[#F3F2EF] border border-[#E7E8EC] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#596273] shrink-0">
              Draft
            </span>
          ) : isDemo ? (
            <span className="rounded-full bg-[#F3F2EF] border border-[#E7E8EC] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#596273] shrink-0">
              Demo
            </span>
          ) : hasRealRating ? (
            <span className="text-[12px] font-semibold text-[#11131A] shrink-0 pt-0.5">
              ★ {mentor.rating!.toFixed(1)}
            </span>
          ) : null}
        </div>

        <p
          className={`mt-1 leading-[1.42] line-clamp-2 ${
            isCompact ? 'text-[13px]' : 'text-[14px]'
          } ${previewMode && !mentor.role?.trim() ? 'text-[#596273] italic' : 'text-[#596273]'}`}
        >
          {displayRole}
          {companyLabel ? ` · ${companyLabel}` : ''}
        </p>

        {/* Two curated expertise areas + accessible +N popover */}
        <div className={`relative z-[3] flex flex-wrap items-center gap-1.5 ${isCompact ? 'mt-2.5' : 'mt-3'}`}>
          {primaryTopics.length > 0 ? (
            <>
              {primaryTopics.map(topic => (
                <span
                  key={topic}
                  className="rounded-full bg-[#F3F2EF] px-2.5 py-1 text-[11.5px] font-medium text-[#343842] max-w-[158px] truncate"
                >
                  {topic}
                </span>
              ))}
              {extraTopics.length > 0 && (
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation()
                    e.preventDefault()
                    setSkillsExpanded(v => !v)
                  }}
                  aria-expanded={skillsExpanded}
                  aria-label={`Show ${extraTopics.length} more expertise topics for ${displayName}`}
                  className="rounded-full border border-[#E7E8EC] bg-white hover:border-[#5146E5] hover:text-[#5146E5] px-2.5 py-1 text-[11.5px] font-semibold text-[#11131A] transition-colors cursor-pointer"
                >
                  +{extraTopics.length}
                </button>
              )}
            </>
          ) : previewMode ? (
            <span className="rounded-full border border-dashed border-[#E7E8EC] px-2.5 py-1 text-[11.5px] text-[#596273] italic">
              Add your expertise
            </span>
          ) : null}

          {skillsExpanded && extraTopics.length > 0 && (
            <div
              role="dialog"
              aria-label={`Additional expertise for ${displayName}`}
              onClick={e => {
                e.stopPropagation()
                e.preventDefault()
              }}
              className="absolute bottom-full left-0 mb-2 w-[min(100%,285px)] rounded-2xl border border-[#E7E8EC] bg-white p-3.5 shadow-[0_18px_40px_rgba(17,19,26,0.14)] z-20"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#596273]">
                  All topics ({allTopics.length})
                </span>
                <button
                  type="button"
                  onClick={() => setSkillsExpanded(false)}
                  aria-label="Close expertise list"
                  className="h-6 w-6 rounded-full hover:bg-[#F3F2EF] flex items-center justify-center cursor-pointer"
                >
                  <X className="h-3.5 w-3.5 text-[#11131A]" />
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                {allTopics.map(topic => (
                  <span
                    key={topic}
                    className="rounded-full bg-[#F3F2EF] px-2.5 py-0.5 text-[11.5px] text-[#343842]"
                  >
                    {topic}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Languages, Experience & Real Availability */}
        <div className={`space-y-1 text-[12.5px] text-[#596273] ${isCompact ? 'mt-2.5' : 'mt-3'}`}>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            {languages.length > 0 && (
              <span className="inline-flex items-center gap-1.5 truncate max-w-[195px]">
                <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {languages.slice(0, 2).join(', ')}
                  {languages.length > 2 ? ` +${languages.length - 2}` : ''}
                </span>
              </span>
            )}
            {typeof mentor.yearsExperience === 'number' && mentor.yearsExperience > 0 && (
              <span className="shrink-0">· {mentor.yearsExperience}+ yrs</span>
            )}
          </div>

          {availabilityLabel && (
            <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#123C32]">
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-[240px]">{availabilityLabel}</span>
            </p>
          )}
        </div>

        {/* Consistent bottom footer bar */}
        <div className="mt-auto pt-3 flex items-center justify-between gap-3">
          <span className="font-display font-bold text-[15px] text-[#11131A] truncate">
            {configuredPrice ||
              (previewMode ? 'Set price' : isDemo ? 'Sample' : 'Sessions')}
          </span>

          <span className="mx-action-btn shrink-0">
            <span>{previewMode ? 'Preview' : 'View profile'}</span>
            <ArrowUpRight className="h-3.5 w-3.5 mx-action-arrow" aria-hidden="true" />
          </span>
        </div>
      </div>

      <span className="mx-card-bottom-line" aria-hidden="true" />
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
      className="inline-flex items-center rounded-full border border-[#E7E8EC] bg-[#F3F2EF] p-0.5 shrink-0"
    >
      <button
        type="button"
        onClick={() => onChange('comfortable')}
        aria-pressed={density === 'comfortable'}
        className={`inline-flex items-center gap-1.5 rounded-full px-3 min-h-[30px] text-[12px] font-semibold transition-all cursor-pointer ${
          density === 'comfortable'
            ? 'bg-white text-[#11131A] shadow-sm'
            : 'text-[#596273] hover:text-[#11131A]'
        }`}
      >
        <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Comfortable</span>
      </button>
      <button
        type="button"
        onClick={() => onChange('compact')}
        aria-pressed={density === 'compact'}
        className={`inline-flex items-center gap-1.5 rounded-full px-3 min-h-[30px] text-[12px] font-semibold transition-all cursor-pointer ${
          density === 'compact'
            ? 'bg-white text-[#11131A] shadow-sm'
            : 'text-[#596273] hover:text-[#11131A]'
        }`}
      >
        <Grid3x3 className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Compact</span>
      </button>
    </div>
  )
}
