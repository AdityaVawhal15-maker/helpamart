import { useState } from 'react'
import { BadgeCheck, Calendar, CheckCircle2, Circle, Globe, Sparkles } from 'lucide-react'
import '@/components/mentor-redesign/editorialMentor.css'
import { MentorPoster } from '@/components/mentor-redesign/MentorPoster'
import { MentorHorizontalCard } from '@/components/mentor-redesign/MentorHorizontalCard'
import { formatConciseIdentity } from '@/components/mentor-redesign/mentorPresentation'
import type { ConciergeApprovalState, ConciergePortraitCrop } from '@/lib/conciergeApi'
import type { Mentor } from '@/types'

export type PreviewSurface = 'directory' | 'poster' | 'profile'

export interface ConciergeLivePreviewProps {
  mentor: Partial<Mentor> & { id: string; name: string; slug?: string }
  portraitCrop?: ConciergePortraitCrop
  approvalState?: ConciergeApprovalState
  notificationEmail?: string
  weeklyMode?: boolean
  complimentary?: boolean
}

export function ConciergeLivePreview({
  mentor,
  portraitCrop,
  approvalState = 'pending_approval',
  notificationEmail,
  weeklyMode = true,
  complimentary = true,
}: ConciergeLivePreviewProps) {
  const [surface, setSurface] = useState<PreviewSurface>('directory')

  const checks = [
    { label: 'Name, headline & intro card summary', done: Boolean(mentor.name?.trim() && mentor.role?.trim() && mentor.intro?.trim()) },
    { label: 'Full biography & expertise topics', done: Boolean(mentor.about?.trim() && ((mentor.skills?.length || 0) > 0 || (mentor.categories?.length || 0) > 0)) },
    { label: 'Circular portrait framed', done: Boolean(mentor.photoUrl) },
    { label: 'Mentorship offering configured', done: Boolean(mentor.services && mentor.services.length > 0) },
    { label: 'Explicit mentor approval recorded', done: approvalState === 'approved' },
  ]
  const doneCount = checks.filter(c => c.done).length

  const previewMentor: Partial<Mentor> & { id: string; name: string; slug?: string } = {
    ...mentor,
    id: mentor.id || 'concierge-preview-id',
    slug: mentor.slug || 'concierge-preview',
    name: mentor.name?.trim() || 'Executive Mentor',
    availabilityPreview: weeklyMode ? 'Weekly confirmed' : mentor.availabilityPreview || 'Weekends',
    isVerified: approvalState === 'approved',
  }

  return (
    <div className="hmc-preview-well p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#E9D5BE]">
            Live Public Preview
          </p>
          <p className="text-xs text-[#EAD8DC] mt-0.5">
            Exact Helpamart public card appearance before publishing.
          </p>
        </div>

        <div
          className="inline-flex rounded-full bg-white/10 p-1 border border-white/15 text-[11.5px] font-semibold"
          role="tablist"
          aria-label="Preview surface switcher"
        >
          {(
            [
              { id: 'directory', label: 'Directory Card' },
              { id: 'poster', label: 'Homepage Poster' },
              { id: 'profile', label: 'Public Profile' },
            ] as const
          ).map(tab => {
            const active = surface === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSurface(tab.id)}
                className={`px-3 py-1.5 rounded-full transition-colors cursor-pointer ${
                  active ? 'bg-[#FAF7F2] text-[#30121C]' : 'text-[#EAD8DC] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Rendered Surface Canvas */}
      <div className="rounded-2xl bg-[#FAF7F2] p-3 sm:p-4 text-[#201E20] overflow-hidden">
        {surface === 'directory' && (
          <div className="pointer-events-none select-none [&_.hm-discovery-card]:!flex-col [&_.hm-discovery-card>div:first-child]:!w-full [&_.hm-discovery-card>div:first-child]:!h-[185px]">
            <MentorHorizontalCard mentor={previewMentor} layout="grid" previewMode eager />
          </div>
        )}

        {surface === 'poster' && (
          <div className="flex justify-center pointer-events-none select-none">
            <div className="w-full max-w-[330px]">
              <MentorPoster mentor={previewMentor} previewMode eager />
            </div>
          </div>
        )}

        {surface === 'profile' && (
          <div className="rounded-xl border border-[#E5DDD5] bg-white p-4 sm:p-5 space-y-4">
            <div className="flex items-start gap-3.5">
              <div
                className="w-16 h-16 rounded-full flex items-center justify-center overflow-hidden shrink-0 border border-[#E5DDD5]"
                style={{ backgroundColor: portraitCrop?.backdrop || '#F1D1BB' }}
              >
                {previewMentor.photoUrl ? (
                  <img
                    src={previewMentor.photoUrl}
                    alt={previewMentor.name}
                    className="w-full h-full object-cover rounded-full"
                  />
                ) : (
                  <span className="font-display font-bold text-lg text-[#501C2B]">
                    {previewMentor.name.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h3 className="font-display font-bold text-lg text-[#201E20] leading-tight">
                    {previewMentor.name}
                  </h3>
                  {approvalState === 'approved' && (
                    <BadgeCheck className="w-4 h-4 text-[#166534]" aria-hidden="true" />
                  )}
                </div>
                <p className="text-xs text-[#615D60] mt-0.5">
                  {formatConciseIdentity(previewMentor.role, previewMentor.company)}
                </p>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF7F2] border border-[#E5DDD5] px-2.5 py-0.5 text-[11px] font-semibold text-[#501C2B]">
                    <Calendar className="w-3 h-3" aria-hidden="true" />
                    {weeklyMode ? 'Weekly confirmed slots' : 'Recurring schedule'}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E9D5BE]/60 px-2.5 py-0.5 text-[11px] font-bold text-[#30121C]">
                    {complimentary ? 'Complimentary (₹0)' : 'Paid session'}
                  </span>
                </div>
              </div>
            </div>

            {previewMentor.intro && (
              <p className="text-[13.5px] font-medium text-[#201E20] leading-snug">
                {previewMentor.intro}
              </p>
            )}

            {previewMentor.about && (
              <p className="text-xs text-[#615D60] leading-relaxed line-clamp-4 whitespace-pre-line">
                {previewMentor.about}
              </p>
            )}

            {previewMentor.services?.[0] && (
              <div className="rounded-xl border border-[#E5DDD5] bg-[#FAF7F2] p-3.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#201E20] truncate">{previewMentor.services[0].title}</p>
                  <p className="text-[11px] text-[#615D60]">
                    {previewMentor.services[0].durationMinutes} min · Google Meet
                  </p>
                </div>
                <span className="rounded-full bg-[#501C2B] text-[#FAF7F2] px-3 py-1 text-[11px] font-semibold shrink-0">
                  {previewMentor.services[0].priceCents === 0 ? 'Complimentary' : `₹${Math.round(previewMentor.services[0].priceCents / 100)}`}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#615D60] pt-1 border-t border-[#E5DDD5]">
              <span className="inline-flex items-center gap-1">
                <Globe className="w-3 h-3" aria-hidden="true" />
                {(previewMentor.languages || ['English']).join(' · ')}
              </span>
              <span>Private email never shown publicly</span>
            </div>
          </div>
        )}
      </div>

      {/* Publication Readiness Checklist */}
      <div className="rounded-2xl bg-white/8 border border-white/12 p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#E9D5BE]">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" /> Publish Gate ({doneCount}/{checks.length})
          </span>
          {notificationEmail && (
            <span className="text-[11px] text-[#EAD8DC] truncate max-w-[180px]">
              Private inbox saved
            </span>
          )}
        </div>
        <ul className="space-y-1.5">
          {checks.map(item => (
            <li key={item.label} className="flex items-center gap-2 text-xs text-[#FAF7F2]/90">
              {item.done ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-[#C9EE8B] shrink-0" aria-hidden="true" />
              ) : (
                <Circle className="w-3.5 h-3.5 text-[#EAD8DC]/45 shrink-0" aria-hidden="true" />
              )}
              <span className={item.done ? 'text-[#FAF7F2]' : 'text-[#EAD8DC]/75'}>{item.label}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
