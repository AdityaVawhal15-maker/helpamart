import { useEffect, useState, type MouseEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowUpRight,
  BadgeCheck,
  Clock,
  Globe,
  LayoutGrid,
  List,
  X,
} from 'lucide-react'
import { formatMentorStartingPrice } from '@/lib/calendar'
import { FullBleedPortrait } from './FullBleedPortrait'
import { getMentorAccent, mentorAccentVars } from './mentorTheme'
import { navigateWithPortraitTransition, saveGalleryReturnState } from './mentorTransition'
import type { Mentor } from '@/types'
import { MentorPoster } from '@/components/mentor-redesign/MentorPoster'
import { MentorHorizontalCard } from '@/components/mentor-redesign/MentorHorizontalCard'
import './mentorExperience.css'

export type MentorGridDensity = 'comfortable' | 'compact'
export type MentorCardVariant = 'home' | 'directory' | 'compact-row' | 'poster' | 'editorial-horizontal'

const DENSITY_STORAGE_KEY = 'helpamart_mentor_grid_density_v5'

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

export function getDiscoveryGridClass(
  count: number,
  density: MentorGridDensity = 'comfortable',
): string {
  if (density === 'compact') {
    return 'hc-dir-grid hc-dir-grid--compact'
  }
  const countClass =
    count <= 1
      ? 'hc-count-1'
      : count === 2
        ? 'hc-count-2'
        : count === 3
          ? 'hc-count-3'
          : 'hc-count-many'
  return `hc-dir-grid hc-dir-grid--comfortable ${countClass}`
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

function deriveAvailabilityLabel(
  mentor: Partial<Mentor>,
  override?: string | null,
): string | null {
  if (override) return override
  const enabled = Array.isArray(mentor.availability)
    ? mentor.availability.filter(r => r.enabled).map(r => r.weekday).sort((a, b) => a - b)
    : []
  if (enabled.length > 0) {
    const key = enabled.join(',')
    if (key === '1,2,3,4,5') return 'Mon–Fri'
    if (key === '0,6') return 'Weekends'
    if (key === '0,1,2,3,4,5,6') return 'Daily'
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    if (enabled.length <= 2) return enabled.map(d => dayNames[d]).join(' & ')
    return `${enabled.length} days/wk`
  }
  if (mentor.availabilityPreview) {
    const raw = mentor.availabilityPreview.trim()
    return raw.length > 26 ? `${raw.slice(0, 24).trimEnd()}…` : raw
  }
  return null
}

export interface MentorDiscoveryCardProps {
  mentor: Partial<Mentor> & {
    id: string
    name: string
    slug?: string
    isDemo?: boolean
  }
  variant?: MentorCardVariant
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
 * "The Human Connection" (v5) Mentor Card.
 * - home: Compact showcase card (245–285px wide, ~195px photo, concise info, single CTA).
 * - directory: Medium discovery card (4-col on 1440px, 2 topics + +N popover, exp/lang/avail).
 * - compact-row: True horizontal row comparison layout (84–98px photo, aligned price + CTA).
 */
export function MentorDiscoveryCard({
  mentor,
  variant,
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

  const resolvedVariant: MentorCardVariant =
    variant ?? (density === 'compact' ? 'compact-row' : 'directory')

  if (resolvedVariant === 'poster') {
    return (
      <MentorPoster
        mentor={mentor}
        eager={eager}
        previewMode={previewMode}
      />
    )
  }

  if (resolvedVariant === 'editorial-horizontal') {
    return (
      <MentorHorizontalCard
        mentor={mentor}
        layout={density === 'compact' ? 'list' : 'grid'}
        eager={eager}
        previewMode={previewMode}
        onBeforeNavigate={onBeforeNavigate}
      />
    )
  }

  const isDemo = Boolean(mentor.isDemo)
  const isVerified = !previewMode && !isDemo && mentor.isVerified === true
  const accent = getMentorAccent(mentor.slug || mentor.id || mentor.name)

  const displayName = mentor.name?.trim() || (previewMode ? placeholderName : 'Mentor')
  const isPlaceholderName = previewMode && !mentor.name?.trim()
  const displayRole = mentor.role?.trim() || (previewMode ? placeholderRole : '')
  const companyLabel =
    mentor.company && mentor.company !== 'Sample Preview' ? mentor.company.trim() : ''

  const services = Array.isArray(mentor.services) ? mentor.services : []
  const hasGenuineFree = services.some(s => s?.active !== false && s?.priceCents === 0)
  const rawPrice =
    hasGenuineFree && mentor.startingPriceCents === 0
      ? 'Complimentary'
      : formatMentorStartingPrice(
          mentor.startingPriceCents,
          services.length || 1,
          services[0]?.currency || 'INR',
        ) ?? formatConfiguredPrice(mentor.startingPriceCents, services[0]?.currency || 'INR')
  const priceLabel =
    rawPrice || (previewMode ? 'Set price' : isDemo ? 'Sample' : 'View sessions')

  const allTopics = dedupeExpertise(mentor.skills, mentor.categories)
  const primaryTopics = allTopics.slice(0, 2)
  const extraTopics = allTopics.slice(2)

  const languages = Array.isArray(mentor.languages) ? mentor.languages.filter(Boolean) : []
  const availabilityLabel = deriveAvailabilityLabel(mentor, availabilitySummary)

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

  /* ── COMPACT HORIZONTAL COMPARISON ROW ── */
  if (resolvedVariant === 'compact-row') {
    return (
      <article
        style={mentorAccentVars(accent)}
        className={`hc-card hc-card--row ${previewMode ? '' : 'hc-card-interactive'} ${
          selectedForTransition ? 'hc-card-selected' : ''
        }`}
      >
        <FullBleedPortrait
          src={mentor.photoUrl}
          alt={`${displayName}${displayRole ? `, ${displayRole}` : ''}`}
          name={mentor.name || ''}
          variant="compact-row"
          transitionSlug={previewMode ? undefined : mentor.slug}
          eager={eager}
          emptyMode={previewMode ? 'user-icon' : 'initial'}
        />

        <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3 className="font-display font-bold text-[16.5px] sm:text-[17.5px] tracking-[-0.02em] leading-snug text-[#161B22] truncate">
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
              </h3>
              {isVerified && (
                <BadgeCheck
                  className="h-[16px] w-[16px] shrink-0 text-[#123D3B]"
                  aria-label="Verified mentor"
                  strokeWidth={2}
                />
              )}
              {isDemo && (
                <span className="rounded bg-[#F7F6F2] border border-[#E5E7E8] px-1.5 py-0.5 text-[10px] font-semibold text-[#59636E]">
                  Demo
                </span>
              )}
            </div>

            <p className="mt-0.5 text-[13px] text-[#59636E] line-clamp-1">
              {displayRole}
              {companyLabel ? ` · ${companyLabel}` : ''}
            </p>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-[#303741]">
              {primaryTopics.length > 0 && (
                <span className="font-medium text-[#123D3B] truncate max-w-[260px]">
                  {primaryTopics.join(' · ')}
                  {extraTopics.length > 0 ? ` +${extraTopics.length}` : ''}
                </span>
              )}
              {typeof mentor.yearsExperience === 'number' && mentor.yearsExperience > 0 && (
                <span className="text-[#59636E]">{mentor.yearsExperience}+ yrs</span>
              )}
              {languages.length > 0 && (
                <span className="hidden md:inline-flex items-center gap-1 text-[#59636E]">
                  <Globe className="h-3 w-3 shrink-0" aria-hidden="true" />
                  {languages.slice(0, 2).join(', ')}
                </span>
              )}
              {availabilityLabel && (
                <span className="hidden lg:inline-flex items-center gap-1 text-[#176B67]">
                  <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                  {availabilityLabel}
                </span>
              )}
            </div>
          </div>

          <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0 pt-0.5 sm:pt-0 sm:pl-4 sm:border-l sm:border-[#E5E7E8]/80">
            <span className="font-display font-bold text-[15px] text-[#161B22] tabular-nums whitespace-nowrap">
              {priceLabel}
            </span>
            <span className="hc-card-cta">
              <span>View profile</span>
              <ArrowUpRight className="h-3.5 w-3.5 hc-card-cta-arrow" aria-hidden="true" />
            </span>
          </div>
        </div>

        <span className="hc-card-accent-bar" aria-hidden="true" />
      </article>
    )
  }

  /* ── HOMEPAGE COMPACT GALLERY CARD ── */
  if (resolvedVariant === 'home') {
    return (
      <article
        style={mentorAccentVars(accent)}
        className={`hc-card ${previewMode ? '' : 'hc-card-interactive'} ${
          selectedForTransition ? 'hc-card-selected' : ''
        }`}
      >
        <FullBleedPortrait
          src={mentor.photoUrl}
          alt={`${displayName}${displayRole ? `, ${displayRole}` : ''}`}
          name={mentor.name || ''}
          variant="home"
          transitionSlug={previewMode ? undefined : mentor.slug}
          eager={eager}
          emptyMode="initial"
        />

        <div className="relative flex flex-1 flex-col p-[17px]">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-display font-bold tracking-[-0.02em] leading-[1.22] text-[18.5px] text-[#161B22]">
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
                  className="inline-block ml-1.5 -mt-0.5 h-[16px] w-[16px] shrink-0 text-[#123D3B]"
                  aria-label="Verified mentor"
                  strokeWidth={2}
                />
              )}
            </h3>
            {isDemo && (
              <span className="rounded bg-[#F7F6F2] border border-[#E5E7E8] px-1.5 py-0.5 text-[10px] font-semibold text-[#59636E] shrink-0">
                Demo
              </span>
            )}
          </div>

          <p className="mt-1 text-[13.5px] leading-[1.4] text-[#59636E] line-clamp-1">
            {displayRole}
          </p>

          {primaryTopics.length > 0 && (
            <p className="mt-2.5 text-[12px] font-medium text-[#176B67] truncate">
              {primaryTopics.join(' · ')}
            </p>
          )}

          <div className="mt-auto pt-3.5 border-t border-[#E5E7E8]/70 flex items-center justify-between gap-2">
            <span className="font-display font-bold text-[14px] text-[#161B22] tabular-nums whitespace-nowrap">
              {priceLabel}
            </span>
            <span className="hc-card-cta">
              <span>View profile</span>
              <ArrowUpRight className="h-3.5 w-3.5 hc-card-cta-arrow" aria-hidden="true" />
            </span>
          </div>
        </div>

        <span className="hc-card-accent-bar" aria-hidden="true" />
      </article>
    )
  }

  /* ── FIND A MENTOR DIRECTORY CARD (4-col desktop medium card) ── */
  return (
    <article
      style={mentorAccentVars(accent)}
      className={`hc-card ${previewMode ? '' : 'hc-card-interactive'} ${
        selectedForTransition ? 'hc-card-selected' : ''
      }`}
      aria-label={previewMode ? 'Mentor profile preview card' : undefined}
    >
      <FullBleedPortrait
        src={mentor.photoUrl}
        alt={previewMode ? 'Your portrait preview' : `${displayName}${displayRole ? `, ${displayRole}` : ''}`}
        name={mentor.name || ''}
        variant="directory"
        transitionSlug={previewMode ? undefined : mentor.slug}
        eager={eager || previewMode}
        emptyMode={previewMode ? 'user-icon' : 'initial'}
      />

      <div className="relative flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3
            className={`font-display font-bold tracking-[-0.02em] leading-[1.22] text-[18.5px] ${
              isPlaceholderName ? 'text-[#59636E] italic font-medium' : 'text-[#161B22]'
            }`}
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
                className="inline-block ml-1.5 -mt-0.5 h-[16px] w-[16px] shrink-0 text-[#123D3B]"
                aria-label="Verified mentor"
                strokeWidth={2}
              />
            )}
          </h3>

          {previewMode ? (
            <span className="rounded bg-[#F7F6F2] border border-[#E5E7E8] px-2 py-0.5 text-[10.5px] font-semibold text-[#59636E] shrink-0">
              Draft
            </span>
          ) : isDemo ? (
            <span className="rounded bg-[#F7F6F2] border border-[#E5E7E8] px-2 py-0.5 text-[10.5px] font-semibold text-[#59636E] shrink-0">
              Demo
            </span>
          ) : null}
        </div>

        <p
          className={`mt-1 text-[13.5px] leading-[1.42] line-clamp-2 min-h-[2.45rem] ${
            previewMode && !mentor.role?.trim() ? 'text-[#59636E] italic' : 'text-[#59636E]'
          }`}
        >
          {displayRole}
          {companyLabel ? ` · ${companyLabel}` : ''}
        </p>

        {/* Single crisp row: up to 2 concise expertise tags + inline +N popover */}
        <div className="relative z-[3] mt-2 flex items-center gap-1.5 flex-nowrap min-w-0">
          {primaryTopics.length > 0 ? (
            <>
              {primaryTopics.map(topic => (
                <span
                  key={topic}
                  className="rounded-md bg-[#F7F6F2] px-2 py-0.5 text-[11px] font-medium text-[#303741] min-w-0 truncate"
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
                  className="shrink-0 rounded-md border border-[#E5E7E8] bg-white hover:border-[#123D3B] hover:text-[#123D3B] px-1.5 py-0.5 text-[11px] font-semibold text-[#161B22] transition-colors cursor-pointer"
                >
                  +{extraTopics.length}
                </button>
              )}
            </>
          ) : previewMode ? (
            <span className="rounded-md border border-dashed border-[#E5E7E8] px-2 py-0.5 text-[11px] text-[#59636E] italic">
              Add expertise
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
              className="absolute bottom-full left-0 mb-2 w-[min(100%,260px)] rounded-xl border border-[#E5E7E8] bg-white p-3 shadow-[0_14px_34px_rgba(22,27,34,0.14)] z-20"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#59636E]">
                  All topics ({allTopics.length})
                </span>
                <button
                  type="button"
                  onClick={() => setSkillsExpanded(false)}
                  aria-label="Close expertise list"
                  className="h-6 w-6 rounded-full hover:bg-[#F7F6F2] flex items-center justify-center cursor-pointer"
                >
                  <X className="h-3.5 w-3.5 text-[#161B22]" />
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                {allTopics.map(topic => (
                  <span
                    key={topic}
                    className="rounded-md bg-[#F7F6F2] px-2 py-0.5 text-[11.5px] text-[#303741]"
                  >
                    {topic}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Supporting Details: Experience, Languages, Real Availability */}
        <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-[#59636E]">
          {typeof mentor.yearsExperience === 'number' && mentor.yearsExperience > 0 && (
            <span>{mentor.yearsExperience}+ yrs</span>
          )}
          {languages.length > 0 && (
            <span className="inline-flex items-center gap-1 truncate max-w-[165px]">
              <Globe className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>
                {languages.slice(0, 2).join(', ')}
                {languages.length > 2 ? ` +${languages.length - 2}` : ''}
              </span>
            </span>
          )}
          {availabilityLabel && (
            <span className="inline-flex items-center gap-1 text-[#176B67] font-medium">
              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-[140px]">{availabilityLabel}</span>
            </span>
          )}
        </div>

        {/* Aligned Footer */}
        <div className="mt-auto pt-3 border-t border-[#E5E7E8]/70 flex items-center justify-between gap-2">
          <span className="font-display font-bold text-[14.5px] text-[#161B22] tabular-nums whitespace-nowrap">
            {priceLabel}
          </span>
          <span className="hc-card-cta">
            <span>{previewMode ? 'Preview' : 'View profile'}</span>
            <ArrowUpRight className="h-3.5 w-3.5 hc-card-cta-arrow" aria-hidden="true" />
          </span>
        </div>
      </div>

      <span className="hc-card-accent-bar" aria-hidden="true" />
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
      aria-label="Layout view"
      className="inline-flex items-center rounded-lg border border-[#E5E7E8] bg-[#F7F6F2] p-0.5 shrink-0"
    >
      <button
        type="button"
        onClick={() => onChange('comfortable')}
        aria-pressed={density === 'comfortable'}
        aria-label="Grid view"
        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 min-h-[30px] text-[12px] font-semibold transition-all cursor-pointer ${
          density === 'comfortable'
            ? 'bg-white text-[#161B22] shadow-xs'
            : 'text-[#59636E] hover:text-[#161B22]'
        }`}
      >
        <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Grid</span>
      </button>
      <button
        type="button"
        onClick={() => onChange('compact')}
        aria-pressed={density === 'compact'}
        aria-label="Compact list view"
        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 min-h-[30px] text-[12px] font-semibold transition-all cursor-pointer ${
          density === 'compact'
            ? 'bg-white text-[#161B22] shadow-xs'
            : 'text-[#59636E] hover:text-[#161B22]'
        }`}
      >
        <List className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Compact</span>
      </button>
    </div>
  )
}
