import { useState } from 'react'
import { ChevronDown, ChevronUp, Clock, Eye, Globe, Lock, MapPin, User } from 'lucide-react'
import { MentorDiscoveryCard } from './MentorDiscoveryCard'
import { FullBleedPortrait } from './FullBleedPortrait'
import { getMentorAccent } from './mentorTheme'
import type { MentorService } from '@/types'

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export interface MentorLivePreviewProps {
  name: string
  role: string
  company: string
  location?: string
  intro: string
  photoUrl: string
  categories: string[]
  skills: string[]
  languages: string[]
  yearsExperience: number
  services: Array<{
    title: string
    durationMinutes: number
    priceCents: number
    currency: string
    format: string
    active?: boolean
  }>
  availability: Array<{ weekday: number; startTime: string; endTime: string; enabled: boolean }>
}

function summarizeAvailability(
  rules: Array<{ weekday: number; startTime: string; endTime: string; enabled: boolean }>,
): string | null {
  const active = rules.filter(r => r.enabled)
  if (active.length === 0) return null
  if (active.length === 7) return 'Available daily'
  const sorted = [...active].sort((a, b) => a.weekday - b.weekday)
  if (sorted.length <= 2) return sorted.map(r => SHORT_DAYS[r.weekday]).join(' & ')
  return `${active.length} days open`
}

function formatMiniPrice(cents: number, currency = 'INR') {
  if (!cents || cents <= 0) return null
  const amount = Math.round(cents / 100)
  return currency === 'INR' ? `₹${amount}` : `${currency} ${amount}`
}

/**
 * Live Profile Canvas using the EXACT full-bleed MentorDiscoveryCard plus a
 * discreet [Card preview] / [Profile preview] toggle. Zero colored photo
 * surrounds, zero theme labels, zero private fields, zero fake Verified badge.
 */
export function MentorLivePreview(props: MentorLivePreviewProps) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [mode, setMode] = useState<'card' | 'profile'>('card')

  const pricedServices = props.services.filter(
    s => s.active !== false && typeof s.priceCents === 'number' && s.priceCents > 0,
  )
  const startingPriceCents =
    pricedServices.length > 0 ? Math.min(...pricedServices.map(s => s.priceCents)) : null
  const displayServices: MentorService[] = props.services
    .filter(s => s.active !== false)
    .map(s => ({
      title: s.title,
      description: '',
      durationMinutes: s.durationMinutes,
      priceCents: s.priceCents,
      currency: s.currency || 'INR',
      format: s.format || 'online',
    }))

  const previewKey = props.name?.trim() || 'live-preview'
  const accent = getMentorAccent(previewKey)

  const previewMentor = {
    id: previewKey,
    name: props.name,
    role: props.role,
    company: props.company,
    intro: props.intro,
    photoUrl: props.photoUrl || null,
    categories: props.categories,
    skills: props.skills,
    languages: props.languages,
    yearsExperience: props.yearsExperience,
    services: displayServices,
    availability: props.availability,
    startingPriceCents,
    isVerified: false,
  }

  const essentials = [
    Boolean(props.name.trim()),
    Boolean(props.role.trim()),
    Boolean(props.photoUrl),
    props.categories.length > 0 || props.skills.length > 0,
    pricedServices.length > 0,
  ]
  const filledCount = essentials.filter(Boolean).length
  const availabilitySummary = summarizeAvailability(props.availability)

  const renderProfileMini = () => (
    <div className="rounded-3xl border border-[#E7E8EC] bg-white overflow-hidden shadow-[0_8px_28px_rgba(17,19,26,0.05)]">
      <FullBleedPortrait
        src={props.photoUrl || null}
        alt="Your profile portrait preview"
        name={props.name}
        variant="compact"
        emptyMode="user-icon"
        eager
      />
      <div className="p-5 space-y-3.5">
        <div>
          <p className="font-display font-bold text-[19px] text-[#11131A] leading-tight">
            {props.name.trim() || <span className="text-[#596273] italic font-medium">Your name</span>}
          </p>
          <p className="mt-1 text-[13px] text-[#596273]">
            {props.role.trim() || 'Your professional headline'}
            {props.company?.trim() ? ` · ${props.company.trim()}` : ''}
          </p>
        </div>

        <p className="text-[13px] leading-relaxed text-[#343842] line-clamp-3">
          {props.intro.trim() || 'Your short introduction appears here as you write it.'}
        </p>

        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-[#596273] pt-2 border-t border-[#E7E8EC]">
          {props.location?.trim() && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" style={{ color: accent.primary }} aria-hidden="true" />
              {props.location}
            </span>
          )}
          {props.languages.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <Globe className="h-3.5 w-3.5" style={{ color: accent.primary }} aria-hidden="true" />
              {props.languages.slice(0, 2).join(' · ')}
            </span>
          )}
        </div>

        {displayServices.length > 0 && (
          <div className="rounded-2xl border border-[#E7E8EC] bg-[#FAFAF8] p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[12.5px] font-display font-bold text-[#11131A] truncate">
                {displayServices[0].title || '1:1 Session'}
              </p>
              <p className="text-[11px] text-[#596273] inline-flex items-center gap-1">
                <Clock className="h-3 w-3" aria-hidden="true" />
                {displayServices[0].durationMinutes} min · Google Meet
              </p>
            </div>
            <span className="font-display font-bold text-[13.5px] text-[#11131A] shrink-0">
              {formatMiniPrice(displayServices[0].priceCents, displayServices[0].currency) || 'Set price'}
            </span>
          </div>
        )}
      </div>
    </div>
  )

  const renderBody = (hideTopRow: boolean) => (
    <div className="space-y-3.5">
      {!hideTopRow && (
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#11131A]">
            <Eye className="h-3.5 w-3.5 text-[#5146E5]" aria-hidden="true" />
            Live preview
          </span>
          <span className="text-[11.5px] font-semibold text-[#596273] tabular-nums">
            {filledCount}/5 essentials
          </span>
        </div>
      )}

      {/* Discreet Card / Profile toggle */}
      <div
        role="group"
        aria-label="Preview format"
        className="grid grid-cols-2 rounded-full border border-[#E7E8EC] bg-[#F3F2EF] p-0.5"
      >
        <button
          type="button"
          onClick={() => setMode('card')}
          aria-pressed={mode === 'card'}
          className={`rounded-full py-1.5 text-[12px] font-semibold transition-all cursor-pointer ${
            mode === 'card'
              ? 'bg-white text-[#11131A] shadow-sm'
              : 'text-[#596273] hover:text-[#11131A]'
          }`}
        >
          Card preview
        </button>
        <button
          type="button"
          onClick={() => setMode('profile')}
          aria-pressed={mode === 'profile'}
          className={`rounded-full py-1.5 text-[12px] font-semibold transition-all cursor-pointer ${
            mode === 'profile'
              ? 'bg-white text-[#11131A] shadow-sm'
              : 'text-[#596273] hover:text-[#11131A]'
          }`}
        >
          Profile preview
        </button>
      </div>

      {mode === 'card' ? (
        <MentorDiscoveryCard
          mentor={previewMentor}
          density="comfortable"
          previewMode
          availabilitySummary={availabilitySummary}
        />
      ) : (
        renderProfileMini()
      )}

      <p className="flex items-start gap-2 rounded-2xl border border-[#E7E8EC] bg-white px-3.5 py-3 text-[11.5px] text-[#596273] leading-relaxed">
        <Lock className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#123C32]" aria-hidden="true" />
        <span>
          Email, credentials, payout details, and review status always stay strictly private.
        </span>
      </p>
    </div>
  )

  return (
    <>
      <div className="lg:hidden mb-6 rounded-2xl border border-[#E7E8EC] bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(v => !v)}
          aria-expanded={mobileOpen}
          className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-[#F3F2EF] overflow-hidden shrink-0 flex items-center justify-center font-display font-bold text-sm text-[#11131A]">
              {props.photoUrl ? (
                <img src={props.photoUrl} alt="" className="h-full w-full object-cover object-top" />
              ) : props.name?.trim() ? (
                props.name.trim().slice(0, 1).toUpperCase()
              ) : (
                <User className="h-4 w-4 text-[#596273]" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#11131A] truncate">
                Live preview · {filledCount}/5 essentials
              </p>
              <p className="text-[11px] text-[#596273] truncate">
                {props.name?.trim() || 'Your name'}
                {props.role?.trim() ? ` · ${props.role.trim()}` : ''}
              </p>
            </div>
          </div>
          {mobileOpen ? (
            <ChevronUp className="h-4 w-4 text-[#11131A] shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#11131A] shrink-0" aria-hidden="true" />
          )}
        </button>

        {mobileOpen && (
          <div className="border-t border-[#E7E8EC] bg-[#FAFAF8] p-4">
            {renderBody(true)}
          </div>
        )}
      </div>

      <div className="hidden lg:block">
        <div className="max-w-[356px] ml-auto">
          {renderBody(false)}
        </div>
      </div>
    </>
  )
}
