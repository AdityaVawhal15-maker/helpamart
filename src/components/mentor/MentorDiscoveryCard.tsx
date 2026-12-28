import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowUpRight,
  BadgeCheck,
  Clock,
  Globe,
  Grid3x3,
  LayoutGrid,
  Sparkles,
  X,
} from 'lucide-react'
import { formatMentorStartingPrice } from '@/lib/calendar'
import { MentorPortraitFrame } from './MentorPortraitFrame'
import { getMentorTheme, mentorThemeVars } from './mentorTheme'
import { navigateWithPortraitTransition, saveGalleryReturnState } from './mentorTransition'
import type { Mentor } from '@/types'
import './mentorStudio.css'

export type MentorGridDensity = 'comfortable' | 'compact'

const DENSITY_STORAGE_KEY = 'helpamart_mentor_grid_density_v3'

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
  const mode = density === 'compact' ? 'ms-grid--compact' : 'ms-grid--comfortable'
  const countClass =
    count <= 1
      ? 'ms-count-1'
      : count === 2
        ? 'ms-count-2'
        : count === 3
          ? 'ms-count-3'
          : 'ms-count-many'
  return `ms-grid ${mode} ${countClass}`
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
  placeholderIntro?: string
  eager?: boolean
  onBeforeNavigate?: (slug: string) => void
  selectedForTransition?: boolean
}

export function MentorDiscoveryCard({
  mentor,
  density = 'comfortable',
  previewMode = false,
  availabilitySummary,
  placeholderName = 'Your name',
  placeholderRole = 'Your professional headline',
  placeholderIntro = 'Your short introduction will appear here as you write it.',
  eager = false,
  onBeforeNavigate,
  selectedForTransition = false,
}: MentorDiscoveryCardProps) {
  const navigate = useNavigate()
  const [skillsExpanded, setSkillsExpanded] = useState(false)
  const cardRef = useRef<HTMLElement>(null)

  const isCompact = density === 'compact'
  const isDemo = Boolean(mentor.isDemo)
  const isVerified = !previewMode && !isDemo && mentor.isVerified === true
  const theme = getMentorTheme(mentor.slug || mentor.id || mentor.name)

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

  const openDaysCount = Array.isArray(mentor.availability)
    ? mentor.availability.filter(r => r.enabled).length
    : 0
  const availabilityLabel =
    availabilitySummary ??
    mentor.availabilityPreview ??
    (openDaysCount > 0 ? (previewMode ? `${openDaysCount} days open` : 'Open slots available') : null)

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

  function handlePointerMove(e: PointerEvent<HTMLElement>) {
    if (e.pointerType !== 'mouse' || !cardRef.current) return
    const rect = cardRef.current.getBoundingClientRect()
    cardRef.current.style.setProperty('--ms-mx', `${Math.round(e.clientX - rect.left)}px`)
    cardRef.current.style.setProperty('--ms-my', `${Math.round(e.clientY - rect.top)}px`)
  }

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

  const cardContent = (
    <>
      <span className="ms-accent-line" aria-hidden="true" />

      <MentorPortraitFrame
        src={mentor.photoUrl}
        alt={previewMode ? 'Your mentor portrait preview' : `${displayName}${displayRole ? `, ${displayRole}` : ''}`}
        name={mentor.name || ''}
        theme={theme}
        size={isCompact ? 'compact' : 'card'}
        transitionSlug={previewMode ? undefined : mentor.slug}
        eager={eager || previewMode}
        emptyMode={previewMode ? 'user-icon' : 'initial'}
      />

      <div className={`relative flex flex-1 flex-col ${isCompact ? 'p-4' : 'p-5'}`}>
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <h3
              className={`font-display font-bold tracking-[-0.02em] leading-[1.2] ${
                isCompact ? 'text-[17px]' : 'text-[20px]'
              } ${isPlaceholderName ? 'text-[#5D625D] italic font-medium' : 'text-[#171917]'}`}
            >
              {mentor.slug && !previewMode ? (
                <a
                  href={`/mentor/${mentor.slug}`}
                  onClick={handleLinkClick}
                  className="hover:underline decoration-[1.5px] underline-offset-4 focus:outline-none after:absolute after:inset-0 after:z-[1]"
                >
                  {displayName}
                </a>
              ) : (
                displayName
              )}
            </h3>
          </div>

          {previewMode ? (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold shrink-0 mt-0.5 border"
              style={{
                backgroundColor: theme.surfaceSoft,
                borderColor: theme.border,
                color: theme.deep,
              }}
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Draft
            </span>
          ) : isDemo ? (
            <span className="rounded-full bg-[#F8F7F2] border border-[#E5E5DE] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#5D625D] shrink-0 mt-0.5">
              Demo
            </span>
          ) : isVerified ? (
            <span
              title="Verified mentor"
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold shrink-0 mt-0.5 border"
              style={{
                backgroundColor: '#CEF389',
                borderColor: 'rgba(23, 25, 23, 0.14)',
                color: '#171917',
              }}
            >
              <BadgeCheck className="h-3 w-3" aria-hidden="true" />
              Verified
            </span>
          ) : null}
        </div>

        <p
          className={`mt-1 leading-[1.4] line-clamp-2 ${
            isCompact ? 'text-[12.5px]' : 'text-[13.5px]'
          } ${previewMode && !mentor.role?.trim() ? 'text-[#5D625D] italic' : 'text-[#3C413C] font-medium'}`}
        >
          {displayRole}
          {companyLabel ? ` · ${companyLabel}` : ''}
        </p>

        {displayIntro && !isCompact && (
          <p
            className={`mt-2.5 text-[13px] leading-[1.55] line-clamp-2 ${
              isPlaceholderIntro ? 'text-[#5D625D]/80 italic' : 'text-[#5D625D]'
            }`}
          >
            {displayIntro}
          </p>
        )}

        <div className={`relative z-[3] flex flex-wrap items-center gap-1.5 ${isCompact ? 'mt-2.5' : 'mt-3'}`}>
          {primaryTopics.length > 0 ? (
            <>
              {primaryTopics.map(topic => (
                <span
                  key={topic}
                  className="rounded-full border px-2.5 py-1 text-[11px] font-medium max-w-[165px] truncate"
                  style={{
                    backgroundColor: theme.surfaceSoft,
                    borderColor: theme.border,
                    color: '#171917',
                  }}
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
                  className="rounded-full border border-[#E5E5DE] bg-white hover:border-[#171917]/40 px-2.5 py-1 text-[11px] font-semibold text-[#171917] transition-colors cursor-pointer"
                >
                  +{extraTopics.length}
                </button>
              )}
            </>
          ) : previewMode ? (
            <span className="rounded-full border border-dashed border-[#171917]/20 bg-[#F8F7F2] px-2.5 py-1 text-[11px] text-[#5D625D] italic">
              Your expertise appears here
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
              className="absolute bottom-full left-0 mb-2 w-[min(100%,290px)] rounded-2xl border border-[#E5E5DE] bg-white p-3.5 shadow-[0_18px_40px_rgba(23,25,23,0.14)] z-20"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#5D625D]">
                  All topics ({allTopics.length})
                </span>
                <button
                  type="button"
                  onClick={() => setSkillsExpanded(false)}
                  aria-label="Close expertise list"
                  className="h-6 w-6 rounded-full hover:bg-[#F8F7F2] flex items-center justify-center cursor-pointer"
                >
                  <X className="h-3.5 w-3.5 text-[#171917]" />
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                {allTopics.map(topic => (
                  <span
                    key={topic}
                    className="rounded-full bg-[#F8F7F2] border border-[#E5E5DE] px-2.5 py-0.5 text-[11px] text-[#171917]"
                  >
                    {topic}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="mt-3 space-y-1 text-[11.5px] text-[#5D625D]">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {languages.length > 0 && (
              <span className="inline-flex items-center gap-1.5 truncate max-w-[205px]">
                <Globe className="h-3.5 w-3.5 shrink-0 text-[#5D625D]" aria-hidden="true" />
                <span>
                  {languages.slice(0, isCompact ? 1 : 2).join(', ')}
                  {languages.length > (isCompact ? 1 : 2)
                    ? ` +${languages.length - (isCompact ? 1 : 2)}`
                    : ''}
                </span>
              </span>
            )}
            {typeof mentor.yearsExperience === 'number' && mentor.yearsExperience > 0 && (
              <span className="shrink-0">· {mentor.yearsExperience}+ yrs exp</span>
            )}
            {hasRealRating && (
              <span className="shrink-0 font-semibold text-[#171917]">
                · ★ {mentor.rating!.toFixed(1)} ({mentor.reviewCount})
              </span>
            )}
          </div>

          {availabilityLabel && (
            <p className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#183C32]">
              <Clock className="h-3.5 w-3.5 shrink-0" style={{ color: theme.deep }} aria-hidden="true" />
              <span className="truncate max-w-[250px]">{availabilityLabel}</span>
            </p>
          )}
        </div>

        <div className="mt-auto pt-3 border-t border-[#E5E5DE] flex items-center justify-between gap-2">
          <span className="text-[13.5px] font-display font-bold text-[#171917] truncate">
            {configuredPrice ||
              (previewMode ? 'Set session price' : isDemo ? 'Sample profile' : 'Session options')}
          </span>

          <span className="ms-action-pill shrink-0">
            <span>{previewMode ? 'Preview' : 'View profile'}</span>
            <ArrowUpRight className="h-3.5 w-3.5 ms-action-arrow" aria-hidden="true" />
          </span>
        </div>
      </div>
    </>
  )

  return (
    <article
      ref={cardRef}
      onPointerMove={previewMode ? undefined : handlePointerMove}
      style={mentorThemeVars(theme)}
      className={`ms-card ${previewMode ? '' : 'ms-card-interactive'} ${
        selectedForTransition ? 'ms-card-selected' : ''
      }`}
      aria-label={previewMode ? 'Mentor profile preview card' : undefined}
    >
      {cardContent}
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
      className="inline-flex items-center rounded-full border border-[#E5E5DE] bg-[#F8F7F2] p-0.5 shrink-0"
    >
      <button
        type="button"
        onClick={() => onChange('comfortable')}
        aria-pressed={density === 'comfortable'}
        className={`inline-flex items-center gap-1.5 rounded-full px-3 min-h-[30px] text-[11.5px] font-semibold transition-all cursor-pointer ${
          density === 'comfortable'
            ? 'bg-white text-[#171917] shadow-sm'
            : 'text-[#5D625D] hover:text-[#171917]'
        }`}
      >
        <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Comfortable</span>
      </button>
      <button
        type="button"
        onClick={() => onChange('compact')}
        aria-pressed={density === 'compact'}
        className={`inline-flex items-center gap-1.5 rounded-full px-3 min-h-[30px] text-[11.5px] font-semibold transition-all cursor-pointer ${
          density === 'compact'
            ? 'bg-white text-[#171917] shadow-sm'
            : 'text-[#5D625D] hover:text-[#171917]'
        }`}
      >
        <Grid3x3 className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Compact</span>
      </button>
    </div>
  )
}
