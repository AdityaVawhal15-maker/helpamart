import type { RefObject } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  Settings,
  UserCheck,
} from 'lucide-react'
import { CalendarSkeleton } from '@/components/ui/LoadingSkeleton'
import { formatTimezoneLabel } from '@/lib/calendar'
import type { MentorTheme } from './mentorTheme'
import type { MentorService } from '@/types'

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]
const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

export interface MentorBookingPanelProps {
  panelRef: RefObject<HTMLDivElement | null>
  mentorName: string
  theme: MentorTheme
  isDemo: boolean
  isOwnProfile: boolean
  selectedService: MentorService | null
  priceLabel: string | null
  displayTimezone: string
  slotLoading: boolean
  slots: { start: string; end: string; day: string }[] | null
  today: string
  calMonth: Date
  onPrevMonth: () => void
  onNextMonth: () => void
  selectedDate: string | null
  onSelectDate: (dateStr: string) => void
  selectedSlot: string | null
  onSelectSlot: (iso: string) => void
  formatTime: (iso: string) => string
  demoBookingConfirm: boolean
  onResetDemoConfirm: () => void
  onBook: () => void
}

export function MentorBookingPanel({
  panelRef,
  mentorName,
  theme,
  isDemo,
  isOwnProfile,
  selectedService,
  priceLabel,
  displayTimezone,
  slotLoading,
  slots,
  today,
  calMonth,
  onPrevMonth,
  onNextMonth,
  selectedDate,
  onSelectDate,
  selectedSlot,
  onSelectSlot,
  formatTime,
  demoBookingConfirm,
  onResetDemoConfirm,
  onBook,
}: MentorBookingPanelProps) {
  const availableDates = new Set(slots?.map(s => s.day) ?? [])
  const calYear = calMonth.getFullYear()
  const calMon = calMonth.getMonth()
  const firstDay = new Date(calYear, calMon, 1).getDay()
  const daysInMonth = new Date(calYear, calMon + 1, 0).getDate()
  const slotsForDate = selectedDate ? slots?.filter(s => s.day === selectedDate) ?? [] : []

  return (
    <div
      ref={panelRef}
      style={{ borderColor: theme.border }}
      className="lg:sticky lg:top-24 rounded-[1.75rem] border bg-white p-5 sm:p-6 shadow-[0_14px_40px_rgba(23,25,23,0.06)] scroll-mt-24"
    >
      <div
        className="rounded-2xl p-4 mb-5 border"
        style={{ backgroundColor: theme.surfaceSoft, borderColor: theme.border }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p
              className="text-[10.5px] font-bold uppercase tracking-[0.14em] mb-1"
              style={{ color: theme.deep }}
            >
              {isDemo ? 'Booking prototype' : 'Book a session'}
            </p>
            <h2 className="font-display font-bold text-[17px] text-[#171917] leading-snug">
              {selectedService ? selectedService.title : 'Select a session'}
            </h2>
          </div>
          {priceLabel && (
            <span
              className="rounded-full px-3 py-1 text-[13px] font-display font-bold shrink-0 border border-[#171917]/12"
              style={{ backgroundColor: theme.accent, color: theme.accentInk }}
            >
              {priceLabel}
            </span>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#5D625D]">
          {selectedService && (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" style={{ color: theme.deep }} aria-hidden="true" />
              {selectedService.durationMinutes} min
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Globe className="h-3.5 w-3.5" style={{ color: theme.deep }} aria-hidden="true" />
            {formatTimezoneLabel(displayTimezone)}
          </span>
        </div>
      </div>

      {isOwnProfile ? (
        <div className="rounded-2xl border border-[#E5E5DE] bg-[#F8F7F2] p-5 space-y-4">
          <div className="flex items-start gap-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
              style={{ backgroundColor: theme.surface, borderColor: theme.border, color: theme.deep }}
            >
              <UserCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="font-display font-bold text-[15.5px] text-[#171917]">
                You&apos;re viewing your public mentor profile.
              </h3>
              <p className="mt-1 text-[13px] leading-relaxed text-[#5D625D]">
                Self-booking is disabled so your calendar stays clean for learners. Update your
                offerings or availability anytime from your dashboard.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <Link
              to="/mentor-dashboard/services"
              style={{ backgroundColor: theme.deep }}
              className="inline-flex items-center gap-1.5 rounded-full px-4 min-h-[40px] text-[12.5px] font-display font-semibold text-white hover:opacity-92 transition-opacity"
            >
              <Settings className="h-3.5 w-3.5" aria-hidden="true" />
              Manage services
            </Link>
            <Link
              to="/mentor-dashboard"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#171917]/20 bg-white px-4 min-h-[40px] text-[12.5px] font-display font-semibold text-[#171917] hover:border-[#171917]/50 transition-colors"
            >
              Mentor dashboard
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      ) : demoBookingConfirm ? (
        <div className="rounded-2xl border border-[#E5E5DE] bg-[#F8F7F2] p-5 space-y-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: theme.deep }}>
            Booking Prototype Preview
          </p>
          <h3 className="font-display font-bold text-[17px] text-[#171917]">
            Sample slot selected with {mentorName}
          </h3>
          <p className="text-[13px] leading-relaxed text-[#5D625D]">
            {selectedService?.title} at{' '}
            <strong className="text-[#171917]">{selectedSlot ? formatTime(selectedSlot) : ''}</strong> on{' '}
            {selectedDate}. Because this is a demonstration profile, no live payment or calendar
            booking was submitted.
          </p>
          <div className="pt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onResetDemoConfirm}
              className="btn-outline !min-h-[38px] !py-1.5 !px-4 text-xs"
            >
              Choose another time
            </button>
            <Link to="/find-mentor" className="btn-ink !min-h-[38px] !py-1.5 !px-4 text-xs">
              Browse mentors
            </Link>
          </div>
        </div>
      ) : slotLoading ? (
        <div className="py-4">
          <CalendarSkeleton />
        </div>
      ) : !slots || slots.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E5DE] bg-[#F8F7F2] p-7 text-center">
          <Calendar className="h-7 w-7 text-[#5D625D] mx-auto mb-2.5" aria-hidden="true" />
          <p className="text-[14px] font-semibold text-[#171917]">
            {slots ? 'No open slots right now.' : 'Could not load availability.'}
          </p>
          <p className="mt-1 text-[12.5px] text-[#5D625D]">
            {slots
              ? 'This mentor has not opened booking windows for the selected period.'
              : 'Please refresh the page to try again.'}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-[14.5px] text-[#171917]">
              {MONTHS[calMon]} {calYear}
            </span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={onPrevMonth}
                className="w-8 h-8 flex items-center justify-center rounded-full border border-[#E5E5DE] hover:bg-[#F8F7F2] transition-colors cursor-pointer"
                aria-label="Previous month"
              >
                <ChevronLeft className="h-4 w-4 text-[#171917]" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onNextMonth}
                className="w-8 h-8 flex items-center justify-center rounded-full border border-[#E5E5DE] hover:bg-[#F8F7F2] transition-colors cursor-pointer"
                aria-label="Next month"
              >
                <ChevronRight className="h-4 w-4 text-[#171917]" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div>
            <div className="grid grid-cols-7 mb-1.5">
              {DAYS.map(d => (
                <div key={d} className="text-center text-[11px] font-semibold text-[#5D625D] py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: firstDay }).map((_, i) => (
                <div key={`empty-${i}`} />
              ))}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const dayNum = i + 1
                const dateStr = `${calYear}-${String(calMon + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`
                const isAvail = availableDates.has(dateStr)
                const isPast = dateStr < today
                const isSelected = selectedDate === dateStr
                const isToday = today === dateStr

                return (
                  <button
                    key={dayNum}
                    type="button"
                    disabled={!isAvail || isPast}
                    onClick={() => onSelectDate(dateStr)}
                    style={
                      isSelected
                        ? { backgroundColor: theme.deep, color: '#FFFFFF', borderColor: theme.deep }
                        : isAvail && !isPast
                          ? { backgroundColor: theme.surfaceSoft, borderColor: theme.border, color: '#171917' }
                          : undefined
                    }
                    className={`mx-auto flex h-9 w-9 items-center justify-center rounded-full text-[12px] font-semibold border border-transparent transition-all cursor-pointer disabled:opacity-28 disabled:cursor-not-allowed ${
                      isToday && !isSelected ? 'ring-1 ring-[#171917]/40' : ''
                    } ${isAvail && !isPast && !isSelected ? 'hover:border-[#171917]/40' : ''} ${
                      !isAvail || isPast ? 'text-[#5D625D]' : ''
                    }`}
                    aria-label={`${dateStr}${isAvail ? ' — available' : ''}${isToday ? ' — today' : ''}`}
                    aria-pressed={isSelected}
                  >
                    {dayNum}
                  </button>
                )
              })}
            </div>

            <div className="mt-3 flex items-center gap-4 text-[10.5px] text-[#5D625D]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full border" style={{ backgroundColor: theme.surfaceSoft, borderColor: theme.border }} />
                Available
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: theme.deep }} />
                Selected
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full ring-1 ring-[#171917]/40" />
                Today
              </span>
            </div>
          </div>

          {selectedDate && (
            <div className="pt-4 border-t border-[#E5E5DE]">
              <p className="text-[12px] font-display font-bold text-[#171917] mb-2.5">
                Available times · {selectedDate}
              </p>
              {slotsForDate.length === 0 ? (
                <p className="text-xs text-[#5D625D]">No slots open on this day.</p>
              ) : (
                <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                  {slotsForDate.map(slot => {
                    const active = selectedSlot === slot.start
                    return (
                      <button
                        key={slot.start}
                        type="button"
                        onClick={() => onSelectSlot(slot.start)}
                        style={
                          active
                            ? { backgroundColor: theme.deep, borderColor: theme.deep, color: '#FFFFFF' }
                            : undefined
                        }
                        className={`py-2.5 px-3 rounded-xl text-[12px] font-semibold border transition-all cursor-pointer ${
                          active
                            ? 'shadow-sm'
                            : 'border-[#E5E5DE] bg-[#F8F7F2] text-[#171917] hover:border-[#171917]/40'
                        }`}
                        aria-pressed={active}
                      >
                        {formatTime(slot.start)}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onBook}
            disabled={!selectedSlot || !selectedService}
            style={{ backgroundColor: selectedSlot ? theme.deep : '#171917' }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full min-h-[50px] px-5 text-[14px] font-display font-semibold text-white transition-all cursor-pointer hover:opacity-92 active:scale-[0.99] disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <span>
              {selectedSlot
                ? isDemo
                  ? `Preview Booking · ${formatTime(selectedSlot)}`
                  : `Continue to Book · ${formatTime(selectedSlot)}`
                : selectedDate
                  ? 'Select a time slot'
                  : 'Select a date & time'}
            </span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}
