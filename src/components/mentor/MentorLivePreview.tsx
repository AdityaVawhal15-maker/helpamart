import { useState } from 'react'
import { ChevronDown, ChevronUp, Eye, Lock, User } from 'lucide-react'
import { MentorDiscoveryCard } from './MentorDiscoveryCard'
import { getMentorTheme } from './mentorTheme'
import type { MentorService } from '@/types'

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export interface MentorLivePreviewProps {
  name: string
  role: string
  company: string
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

export function MentorLivePreview(props: MentorLivePreviewProps) {
  const [mobileOpen, setMobileOpen] = useState(false)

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
  const theme = getMentorTheme(previewKey)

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

  const renderBody = (hideHeader: boolean) => (
    <div className="space-y-4">
      {!hideHeader && (
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#171917]">
            <Eye className="h-3.5 w-3.5" style={{ color: theme.deep }} aria-hidden="true" />
            Live profile preview
          </span>
          <span
            className="rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold"
            style={{
              backgroundColor: theme.surfaceSoft,
              borderColor: theme.border,
              color: theme.deep,
            }}
          >
            {filledCount}/5 essentials
          </span>
        </div>
      )}

      <MentorDiscoveryCard
        mentor={previewMentor}
        density="comfortable"
        previewMode
        availabilitySummary={availabilitySummary}
      />

      <div className="rounded-2xl border border-[#E5E5DE] bg-white p-3.5 text-[11.5px] text-[#5D625D] space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#171917]">
            <Lock className="h-3 w-3 text-[#183C32]" aria-hidden="true" />
            Always kept private
          </span>
          <span
            className="inline-flex items-center gap-1 text-[10.5px] font-semibold"
            style={{ color: theme.deep }}
          >
            <span className="h-2 w-2 rounded-full border border-[#171917]/15" style={{ backgroundColor: theme.surface }} />
            {theme.name}
          </span>
        </div>
        <p className="leading-relaxed">
          Your email, credentials, payout details, and review status never appear on your public
          mentor card.
        </p>
      </div>
    </div>
  )

  return (
    <>
      <div className="lg:hidden mb-6 rounded-2xl border border-[#E5E5DE] bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(v => !v)}
          aria-expanded={mobileOpen}
          className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="h-9 w-9 rounded-xl overflow-hidden shrink-0 flex items-center justify-center font-display font-bold text-sm border"
              style={{
                backgroundColor: theme.surface,
                borderColor: theme.border,
                color: theme.deep,
              }}
            >
              {props.photoUrl ? (
                <img src={props.photoUrl} alt="" className="h-full w-full object-contain" />
              ) : props.name?.trim() ? (
                props.name.trim().slice(0, 1).toUpperCase()
              ) : (
                <User className="h-4 w-4 opacity-60" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#171917] truncate">
                Live profile preview · {filledCount}/5 essentials
              </p>
              <p className="text-[11px] text-[#5D625D] truncate">
                {props.name?.trim() || 'Your name'}
                {props.role?.trim() ? ` · ${props.role.trim()}` : ''}
              </p>
            </div>
          </div>
          {mobileOpen ? (
            <ChevronUp className="h-4 w-4 text-[#171917] shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#171917] shrink-0" aria-hidden="true" />
          )}
        </button>

        {mobileOpen && (
          <div className="border-t border-[#E5E5DE] bg-[#F8F7F2] p-4">
            {renderBody(true)}
          </div>
        )}
      </div>

      <div className="hidden lg:block">
        <div className="max-w-[366px] ml-auto">
          {renderBody(false)}
        </div>
      </div>
    </>
  )
}
