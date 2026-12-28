import { useState } from 'react'
import { ChevronDown, ChevronUp, Eye, Lock, User } from 'lucide-react'
import { MentorGalleryCard } from './MentorGalleryCard'
import type { MentorService } from '@/types'

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export interface LiveMentorPreviewProps {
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
  if (active.length === 7) return 'Daily availability'
  const sorted = [...active].sort((a, b) => a.weekday - b.weekday)
  if (sorted.length <= 2) {
    return sorted.map(r => SHORT_DAYS[r.weekday]).join(' & ')
  }
  return `${active.length} days open`
}

/**
 * Sticky public-facing Live Mentor Profile Preview powered exclusively by local
 * form state. Zero database calls on keystroke. Strictly excludes private fields
 * (email, credentials, verification docs, payout info) and never shows a fake Verified badge.
 */
export function LiveMentorPreview(props: LiveMentorPreviewProps) {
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

  const previewMentor = {
    id: 'live-preview',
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

  const renderPreviewBody = (hideHeader = false) => (
    <div className="space-y-4">
      {!hideHeader && (
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-ink">
            <Eye className="h-3.5 w-3.5 text-[#263D31]" aria-hidden="true" />
            Your profile preview
          </span>
          <span className="rounded-full bg-lavender/65 border border-ink/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-ink">
            {filledCount}/5 essentials
          </span>
        </div>
      )}

      <MentorGalleryCard
        mentor={previewMentor}
        density="comfortable"
        previewMode
        availabilitySummary={availabilitySummary}
      />

      <div className="rounded-2xl border border-warm-grey bg-white p-3.5 text-[11.5px] text-secondary space-y-1.5">
        <p className="inline-flex items-center gap-1.5 font-semibold text-ink">
          <Lock className="h-3 w-3 text-[#263D31]" aria-hidden="true" />
          Always kept private
        </p>
        <p className="leading-relaxed">
          Your email address, verification documents, payout details, and internal review status
          never appear on your public card.
        </p>
      </div>
    </div>
  )

  return (
    <>
      {/* Mobile / tablet expandable preview bar (keeps form fields unobstructed) */}
      <div className="lg:hidden mb-6 rounded-2xl border border-ink/12 bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(v => !v)}
          aria-expanded={mobileOpen}
          className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-lavender/60 overflow-hidden shrink-0 flex items-center justify-center font-display font-bold text-sm text-ink">
              {props.photoUrl ? (
                <img src={props.photoUrl} alt="" className="h-full w-full object-cover object-top" />
              ) : props.name?.trim() ? (
                props.name.trim().slice(0, 1).toUpperCase()
              ) : (
                <User className="h-4 w-4 text-ink/55" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-ink truncate">
                Your profile preview · {filledCount}/5 essentials
              </p>
              <p className="text-[11px] text-secondary truncate">
                {props.name?.trim() || 'Your name'}
                {props.role?.trim() ? ` · ${props.role.trim()}` : ''}
              </p>
            </div>
          </div>
          {mobileOpen ? (
            <ChevronUp className="h-4 w-4 text-ink shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-ink shrink-0" aria-hidden="true" />
          )}
        </button>

        {mobileOpen && (
          <div className="border-t border-warm-grey bg-ivory p-4">
            {renderPreviewBody(true)}
          </div>
        )}
      </div>

      {/* Desktop sticky sidebar preview (no nested scroll container; parent aside handles sticky) */}
      <div className="hidden lg:block">
        <div className="max-w-[336px] ml-auto">
          {renderPreviewBody(false)}
        </div>
      </div>
    </>
  )
}
