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
  if (active.length === 7) return 'Daily'
  const sorted = [...active].sort((a, b) => a.weekday - b.weekday)
  if (sorted.length <= 2) return sorted.map(r => SHORT_DAYS[r.weekday]).join(' & ')
  return `${active.length} days/wk`
}

function formatMiniPrice(cents: number, currency = 'INR') {
  if (!cents || cents <= 0) return null
  const amount = Math.round(cents / 100)
  return currency === 'INR' ? `₹${amount}` : `${currency} ${amount}`
}

/**
 * Live Profile Canvas matching the exact v5 full-bleed MentorDiscoveryCard
 * plus a discreet Card / Profile preview toggle. Zero private fields, zero
 * fake Verified badge, zero exposed theme names.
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
    <div className="rounded-[1.25rem] border border-[#E5E7E8] bg-white overflow-hidden shadow-[0_6px_22px_rgba(22,27,34,0.04)]">
      <FullBleedPortrait
        src={props.photoUrl || null}
        alt="Your profile portrait preview"
        name={props.name}
        variant="directory"
        emptyMode="user-icon"
        eager
      />
      <div className="p-4.5 space-y-3">
        <div>
          <p className="font-display font-bold text-[18px] text-[#161B22] leading-tight">
            {props.name.trim() || (
              <span className="text-[#59636E] italic font-medium">Your name</span>
            )}
          </p>
          <p className="mt-1 text-[13px] text-[#59636E]">
            {props.role.trim() || 'Your professional headline'}
            {props.company?.trim() ? ` · ${props.company.trim()}` : ''}
          </p>
        </div>

        <p className="text-[13px] leading-relaxed text-[#303741] line-clamp-3">
          {props.intro.trim() || 'Your short introduction appears here as you write it.'}
        </p>

        {(props.location?.trim() || props.languages.length > 0) && (
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-[#59636E] pt-2.5 border-t border-[#E5E7E8]">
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
        )}

        {displayServices.length > 0 && (
          <div className="rounded-xl border border-[#E5E7E8] bg-[#FAF9F6] p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[12.5px] font-display font-bold text-[#161B22] truncate">
                {displayServices[0].title || '1:1 Session'}
              </p>
              <p className="text-[11px] text-[#59636E] inline-flex items-center gap-1">
                <Clock className="h-3 w-3" aria-hidden="true" />
                {displayServices[0].durationMinutes} min · Google Meet
              </p>
            </div>
            <span className="font-display font-bold text-[13.5px] text-[#161B22] shrink-0 tabular-nums">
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
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#123D3B]">
            <Eye className="h-3.5 w-3.5 text-[#176B67]" aria-hidden="true" />
            Live preview
          </span>
          <span className="text-[11.5px] font-medium text-[#59636E] tabular-nums">
            {filledCount}/5 complete
          </span>
        </div>
      )}

      <div
        role="group"
        aria-label="Preview format"
        className="grid grid-cols-2 rounded-lg border border-[#E5E7E8] bg-[#F7F6F2] p-0.5"
      >
        <button
          type="button"
          onClick={() => setMode('card')}
          aria-pressed={mode === 'card'}
          className={`rounded-md py-1.5 text-[12px] font-semibold transition-all cursor-pointer ${
            mode === 'card'
              ? 'bg-white text-[#161B22] shadow-xs'
              : 'text-[#59636E] hover:text-[#161B22]'
          }`}
        >
          Card preview
        </button>
        <button
          type="button"
          onClick={() => setMode('profile')}
          aria-pressed={mode === 'profile'}
          className={`rounded-md py-1.5 text-[12px] font-semibold transition-all cursor-pointer ${
            mode === 'profile'
              ? 'bg-white text-[#161B22] shadow-xs'
              : 'text-[#59636E] hover:text-[#161B22]'
          }`}
        >
          Profile preview
        </button>
      </div>

      {mode === 'card' ? (
        <MentorDiscoveryCard
          mentor={previewMentor}
          variant="directory"
          previewMode
          availabilitySummary={availabilitySummary}
        />
      ) : (
        renderProfileMini()
      )}

      <p className="flex items-start gap-2 text-[11.5px] text-[#59636E] leading-relaxed px-1">
        <Lock className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#176B67]" aria-hidden="true" />
        <span>
          Email, credentials, payout details, and review status always stay private.
        </span>
      </p>
    </div>
  )

  return (
    <>
      <div className="lg:hidden mb-6 rounded-xl border border-[#E5E7E8] bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(v => !v)}
          aria-expanded={mobileOpen}
          className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-lg bg-[#E5F3EF] overflow-hidden shrink-0 flex items-center justify-center font-display font-bold text-sm text-[#123D3B]">
              {props.photoUrl ? (
                <img src={props.photoUrl} alt="" className="h-full w-full object-cover object-top" />
              ) : props.name?.trim() ? (
                props.name.trim().slice(0, 1).toUpperCase()
              ) : (
                <User className="h-4 w-4 text-[#123D3B]" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#161B22] truncate">
                Live preview · {filledCount}/5 complete
              </p>
              <p className="text-[11px] text-[#59636E] truncate">
                {props.name?.trim() || 'Your name'}
                {props.role?.trim() ? ` · ${props.role.trim()}` : ''}
              </p>
            </div>
          </div>
          {mobileOpen ? (
            <ChevronUp className="h-4 w-4 text-[#161B22] shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#161B22] shrink-0" aria-hidden="true" />
          )}
        </button>

        {mobileOpen && (
          <div className="border-t border-[#E5E7E8] bg-[#FAF9F6] p-4">
            {renderBody(true)}
          </div>
        )}
      </div>

      <div className="hidden lg:block">
        <div className="max-w-[310px] ml-auto">
          {renderBody(false)}
        </div>
      </div>
    </>
  )
}
