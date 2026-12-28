import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Compass,
  FileText,
  MessageSquareText,
  Video,
} from 'lucide-react'
import { mentorAccentVars, type MentorAccent } from './mentorTheme'
import type { MentorService } from '@/types'
import './mentorExperience.css'

export interface MentorServiceCardProps {
  index: number
  service: MentorService
  priceLabel: string | null
  active: boolean
  accent: MentorAccent
  onSelect: () => void
}

function serviceVisual(title: string) {
  if (/portfolio|resume|cv|review/i.test(title)) {
    return { Icon: FileText, typeLabel: 'Review' }
  }
  if (/mock|interview/i.test(title)) {
    return { Icon: MessageSquareText, typeLabel: 'Practice' }
  }
  if (/strategy|idea|roadmap|sounding/i.test(title)) {
    return { Icon: Compass, typeLabel: 'Strategy' }
  }
  return { Icon: Video, typeLabel: '1:1 Session' }
}

function serviceFormatLabel(format: string) {
  const lower = (format || 'online').toLowerCase()
  if (lower === 'in-person') return 'In-person'
  if (lower === 'both') return 'Google Meet / In-person'
  return 'Google Meet'
}

export function MentorServiceCard({
  index,
  service,
  priceLabel,
  active,
  accent,
  onSelect,
}: MentorServiceCardProps) {
  const num = String(index + 1).padStart(2, '0')
  const { Icon, typeLabel } = serviceVisual(service.title)

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      style={mentorAccentVars(accent)}
      className={`mx-service-card flex flex-col cursor-pointer group ${active ? 'mx-service-card--active' : ''}`}
    >
      <div className="flex items-start justify-between gap-3 w-full mb-3">
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-9 w-9 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105"
            style={{
              backgroundColor: active ? accent.primary : '#F3F2EF',
              color: active ? '#FFFFFF' : accent.primary,
            }}
          >
            <Icon className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
          </span>
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#596273]">
            {num} · {typeLabel}
          </span>
        </div>

        {active && (
          <CheckCircle2
            className="h-4.5 w-4.5 shrink-0 mt-1"
            style={{ color: accent.primary }}
            aria-label="Selected session"
          />
        )}
      </div>

      <h3 className="font-display font-bold text-[17px] leading-[1.3] text-[#11131A]">
        {service.title}
      </h3>

      {service.description && (
        <p className="mt-1.5 text-[13.5px] leading-[1.52] text-[#596273] line-clamp-2">
          {service.description}
        </p>
      )}

      <div className="mt-auto pt-4 flex flex-wrap items-center justify-between gap-2 w-full">
        <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#596273]">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          {service.durationMinutes} min · {serviceFormatLabel(service.format)}
        </span>

        <div className="flex items-center gap-2.5 ml-auto">
          {priceLabel && (
            <span className="font-display font-bold text-[15px] text-[#11131A]">
              {priceLabel}
            </span>
          )}
          <span
            className="inline-flex items-center gap-0.5 text-[12px] font-display font-semibold"
            style={{ color: active ? accent.primary : '#11131A' }}
          >
            {active ? 'Selected' : 'Choose time'}
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
          </span>
        </div>
      </div>
    </button>
  )
}
