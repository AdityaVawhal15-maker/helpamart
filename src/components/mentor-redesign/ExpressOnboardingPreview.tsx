import { useState } from 'react'
import { ChevronDown, ChevronUp, Eye, Lock, User } from 'lucide-react'
import { MentorPoster } from './MentorPoster'
import { MentorHorizontalCard } from './MentorHorizontalCard'
import { formatConciseIdentity } from './mentorPresentation'
import type { MentorService } from '@/types'

export interface ExpressOnboardingPreviewProps {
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
    description?: string
    durationMinutes: number
    priceCents: number
    currency: string
    format: string
    active?: boolean
  }>
  availability: Array<{ weekday: number; startTime: string; endTime: string; enabled: boolean }>
}

export function ExpressOnboardingPreview(props: ExpressOnboardingPreviewProps) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [mode, setMode] = useState<'poster' | 'discovery'>('poster')

  const priced = props.services.filter(
    s => s.active !== false && typeof s.priceCents === 'number' && s.priceCents > 0,
  )
  const startingPriceCents =
    priced.length > 0 ? Math.min(...priced.map(s => s.priceCents)) : null

  const normalizedServices: MentorService[] = props.services
    .filter(s => s.active !== false)
    .map(s => ({
      title: s.title || '1:1 Mentorship Session',
      description: s.description || '',
      durationMinutes: s.durationMinutes,
      priceCents: s.priceCents,
      currency: s.currency || 'INR',
      format: s.format || 'online',
    }))

  const previewMentor = {
    id: props.name.trim() || 'express-preview',
    name: props.name.trim() || 'Your Name',
    role: props.role.trim() || 'Your Professional Headline',
    company: props.company,
    intro: props.intro.trim() || 'Share a concise summary of how you help learners move forward.',
    photoUrl: props.photoUrl || null,
    categories: props.categories,
    skills: props.skills,
    languages: props.languages,
    yearsExperience: props.yearsExperience,
    services: normalizedServices,
    availability: props.availability,
    startingPriceCents,
    isVerified: false,
  }

  const filledCount = [
    Boolean(props.name.trim()),
    Boolean(props.role.trim()),
    props.categories.length > 0,
    priced.length > 0,
    Boolean(props.intro.trim()),
  ].filter(Boolean).length

  const previewBody = (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.14em] text-[#722F42]">
          <Eye className="h-4 w-4" aria-hidden="true" />
          Live draft preview
        </span>
        <span className="rounded-lg bg-[#F3EDE6] border border-[#E6DFDA] px-2.5 py-0.5 text-[12px] font-semibold text-[#501C2B] tabular-nums">
          {filledCount}/5 ready
        </span>
      </div>

      <div
        role="group"
        aria-label="Preview format"
        className="grid grid-cols-2 rounded-xl border border-[#E6DFDA] bg-[#F3EDE6] p-1"
      >
        <button
          type="button"
          onClick={() => setMode('poster')}
          aria-pressed={mode === 'poster'}
          className={`rounded-lg min-h-[36px] text-[13px] font-semibold transition-colors cursor-pointer ${
            mode === 'poster'
              ? 'bg-[#FFFFFF] text-[#201E20] shadow-2xs'
              : 'text-[#615D60] hover:text-[#201E20]'
          }`}
        >
          Poster card
        </button>
        <button
          type="button"
          onClick={() => setMode('discovery')}
          aria-pressed={mode === 'discovery'}
          className={`rounded-lg min-h-[36px] text-[13px] font-semibold transition-colors cursor-pointer ${
            mode === 'discovery'
              ? 'bg-[#FFFFFF] text-[#201E20] shadow-2xs'
              : 'text-[#615D60] hover:text-[#201E20]'
          }`}
        >
          Search card
        </button>
      </div>

      <div className="flex justify-center">
        {mode === 'poster' ? (
          <MentorPoster
            mentor={previewMentor}
            previewMode
            className="max-w-[350px] !h-[420px]"
          />
        ) : (
          <div className="w-full">
            <MentorHorizontalCard
              mentor={previewMentor}
              previewMode
              layout="grid"
              className="!min-h-[260px]"
            />
          </div>
        )}
      </div>

      <p className="flex items-start gap-2 rounded-xl border border-[#E6DFDA] bg-[#FAF7F2] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#615D60]">
        <Lock className="h-4 w-4 text-[#722F42] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          Your email stays private. Profiles stay in draft until reviewed and approved by
          Helpamart.
        </span>
      </p>
    </div>
  )

  return (
    <>
      {/* Mobile Expandable Preview (never obstructs keyboard/form) */}
      <div className="lg:hidden mb-6 rounded-2xl border border-[#E6DFDA] bg-[#FFFFFF] overflow-hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(v => !v)}
          aria-expanded={mobileOpen}
          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-[#F3EDE6] overflow-hidden shrink-0 flex items-center justify-center font-display font-bold text-sm text-[#501C2B]">
              {props.photoUrl ? (
                <img src={props.photoUrl} alt="" className="h-full w-full object-cover object-top" />
              ) : props.name.trim() ? (
                props.name.trim().slice(0, 1).toUpperCase()
              ) : (
                <User className="h-4 w-4 text-[#501C2B]" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <p className="font-display font-bold text-[14.5px] text-[#201E20] truncate">
                {props.name.trim() || 'Live profile preview'}
              </p>
              <p className="text-[12.5px] text-[#615D60] truncate">
                {props.role.trim()
                  ? formatConciseIdentity(props.role, props.company)
                  : `${filledCount}/5 complete · Tap to inspect`}
              </p>
            </div>
          </div>
          {mobileOpen ? (
            <ChevronUp className="h-4 w-4 text-[#615D60] shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#615D60] shrink-0" aria-hidden="true" />
          )}
        </button>

        {mobileOpen && (
          <div className="border-t border-[#E6DFDA] bg-[#FAF7F2] p-4">{previewBody}</div>
        )}
      </div>

      {/* Desktop Sticky Preview */}
      <aside className="hidden lg:block sticky top-24">
        <div className="rounded-[24px] border border-[#E6DFDA] bg-[#FFFFFF] p-6 shadow-[0_12px_34px_rgba(32,30,32,0.04)]">
          {previewBody}
        </div>
      </aside>
    </>
  )
}
