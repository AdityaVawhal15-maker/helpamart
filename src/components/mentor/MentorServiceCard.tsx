import { ArrowUpRight, CheckCircle2, Clock, MessageSquareText, Sparkles, Video } from 'lucide-react'
import { mentorThemeVars, type MentorTheme } from './mentorTheme'
import type { MentorService } from '@/types'
import './mentorStudio.css'

export interface MentorServiceCardProps {
  index: number
  service: MentorService
  priceLabel: string | null
  active: boolean
  theme: MentorTheme
  onSelect: () => void
}

function serviceFormatLabel(format: string) {
  const lower = (format || 'online').toLowerCase()
  if (lower === 'in-person') return 'In-person session'
  if (lower === 'both') return 'Google Meet / In-person'
  return 'Google Meet'
}

export function MentorServiceCard({
  index,
  service,
  priceLabel,
  active,
  theme,
  onSelect,
}: MentorServiceCardProps) {
  const labelPrefix = String(index + 1).padStart(2, '0')
  const isMock = /mock|interview/i.test(service.title)
  const Icon = isMock ? MessageSquareText : Video
  const categoryLabel =
    service.format === 'in-person'
      ? 'IN-PERSON'
      : isMock
        ? 'PRACTICE & FEEDBACK'
        : 'ONE-TO-ONE'

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      style={mentorThemeVars(theme)}
      className={`ms-service-card cursor-pointer ${active ? 'ms-service-card--active' : ''}`}
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <span
          className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.14em]"
          style={{ color: theme.deep }}
        >
          <Sparkles className="h-3 w-3 opacity-80" aria-hidden="true" />
          {labelPrefix} / {categoryLabel}
        </span>

        {active ? (
          <span
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold shrink-0"
            style={{ backgroundColor: theme.deep, color: '#FFFFFF' }}
          >
            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            Selected
          </span>
        ) : (
          <span
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border shrink-0"
            style={{
              backgroundColor: theme.surfaceSoft,
              borderColor: theme.border,
              color: theme.deep,
            }}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        )}
      </div>

      <h3 className="font-display font-bold text-[18px] sm:text-[19px] tracking-[-0.015em] text-[#171917] leading-snug">
        {service.title}
      </h3>

      {service.description && (
        <p className="mt-2 text-[14px] leading-[1.58] text-[#5D625D] max-w-[54ch]">
          {service.description}
        </p>
      )}

      <div className="mt-4 pt-3.5 border-t border-[#E5E5DE]/85 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] font-medium text-[#5D625D]">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" style={{ color: theme.deep }} aria-hidden="true" />
            {service.durationMinutes} minutes
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5">
            <Video className="h-3.5 w-3.5" style={{ color: theme.deep }} aria-hidden="true" />
            {serviceFormatLabel(service.format)}
          </span>
        </div>

        <div className="flex items-center gap-3 ml-auto">
          {priceLabel && (
            <span
              className="rounded-full px-3 py-1 text-[13.5px] font-display font-bold"
              style={{
                backgroundColor: active ? theme.accent : '#F8F7F2',
                color: '#171917',
                border: `1px solid ${active ? 'rgba(23,25,23,0.12)' : '#E5E5DE'}`,
              }}
            >
              {priceLabel}
            </span>
          )}
          <span
            className="inline-flex items-center gap-1 text-[12.5px] font-display font-bold"
            style={{ color: theme.deep }}
          >
            {active ? 'Choose time' : 'Select session'}
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>
      </div>
    </button>
  )
}
