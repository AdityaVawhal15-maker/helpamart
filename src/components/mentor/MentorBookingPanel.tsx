import type { RefObject } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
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
import type { MentorAccent } from './mentorTheme'
import type { MentorService } from '@/types'

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]
const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

export interface MentorBookingPanelProps {
  panelRef: RefObject<HTMLDivElement | null>
  mentorName: string
  accent: MentorAccent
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
  weeklyConfirmedMode?: boolean
}

/**
 * Integrated progressive-disclosure schedule panel placed seamlessly beneath
 * "Choose your session". Preserves all availability, timezone, slot, and
 * self-booking restrictions.
 */
export function MentorBookingPanel({
  panelRef,
  mentorName,
  accent,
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
  weeklyConfirmedMode = false,
}: MentorBookingPanelProps) {
  const reduceMotion = useReducedMotion()
  const availableDates = new Set(slots?.map(s => s.day) ?? [])
  const calYear = calMonth.getFullYear()
  const calMon = calMonth.getMonth()
  const firstDay = new Date(calYear, calMon, 1).getDay()
  const daysInMonth = new Date(calYear, calMon + 1, 0).getDate()
  const slotsForDate = selectedDate ? slots?.filter(s => s.day === selectedDate) ?? [] : []

  if (isOwnProfile) {
    return (
      <div
        ref={panelRef}
        className="rounded-2xl border border-[#E5E7E8] bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 scroll-mt-24"
      >
        <div className="flex items-start gap-3.5">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: accent.soft, color: accent.primary }}
          >
            <UserCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h3 className="font-display font-bold text-[15.5px] text-[#161B22]">
              You&apos;re viewing your public mentor profile.
            </h3>
            <p className="mt-1 text-[13.5px] text-[#59636E]">
              Self-booking is paused on your own profile. Manage your offerings or availability anytime.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <Link
            to="/mentor-dashboard/services"
            style={{ backgroundColor: accent.primary }}
            className="inline-flex items-center gap-1.5 rounded-full px-4 min-h-[40px] text-[12.5px] font-display font-semibold text-white hover:opacity-92 transition-opacity"
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            Manage services
          </Link>
          <Link
            to="/mentor-dashboard"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7E8] bg-white hover:border-[#161B22] px-4 min-h-[40px] text-[12.5px] font-display font-semibold text-[#161B22] transition-colors"
          >
            Dashboard
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    )
  }

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={selectedService?.id || selectedService?.title || 'schedule'}
        ref={panelRef}
        initial={reduceMotion ? false : { opacity: 0.4, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="rounded-2xl border border-[#E5E7E8] bg-white p-5 sm:p-6 shadow-[0_6px_22px_rgba(22,27,34,0.035)] scroll-mt-24"
      >
        {/* Header bar summarizing active service context */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-[#E5E7E8]">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: accent.primary }}>
              {isDemo ? 'Availability preview' : 'Pick a date & time'}
            </p>
            <h3 className="font-display font-bold text-[18px] text-[#161B22] mt-0.5 truncate">
              {selectedService ? selectedService.title : 'Select a session above'}
            </h3>
          </div>

          <div className="flex items-center gap-3 text-[12.5px] text-[#59636E]">
            {selectedService && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {selectedService.durationMinutes} min
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              {formatTimezoneLabel(displayTimezone)}
            </span>
            {priceLabel && (
              <span
                className="rounded-full px-3 py-1 font-display font-bold text-[13.5px] text-[#161B22]"
                style={{ backgroundColor: accent.soft }}
              >
                {priceLabel}
              </span>
            )}
          </div>
        </div>

        {demoBookingConfirm ? (
          <div className="rounded-xl bg-[#FAF9F6] border border-[#E5E7E8] p-5 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: accent.primary }}>
              Prototype Preview
            </p>
            <h4 className="font-display font-bold text-[17px] text-[#161B22]">
              Sample slot selected with {mentorName}
            </h4>
            <p className="text-[13.5px] leading-relaxed text-[#59636E]">
              {selectedService?.title} at{' '}
              <strong className="text-[#161B22]">{selectedSlot ? formatTime(selectedSlot) : ''}</strong> on{' '}
              {selectedDate}. No live payment or calendar booking was created.
            </p>
            <div className="pt-1 flex flex-wrap gap-2">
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
          <CalendarSkeleton />
        ) : !slots || slots.length === 0 ? (
          <div className="rounded-xl bg-[#FAF9F6] border border-[#E5E7E8] p-7 text-center">
            <Calendar className="h-7 w-7 text-[#59636E] mx-auto mb-2.5" aria-hidden="true" />
            <p className="text-[14px] font-semibold text-[#161B22]">
              {slots
                ? weeklyConfirmedMode
                  ? 'New slots will be announced soon.'
                  : 'No open slots right now.'
                : 'Could not load availability.'}
            </p>
            <p className="mt-1 text-[12.5px] text-[#59636E]">
              {slots
                ? weeklyConfirmedMode
                  ? 'Dates open weekly as confirmed with the mentor. Please check back shortly.'
                  : 'This mentor has not opened booking windows for the selected period.'
                : 'Please refresh the page to try again.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            {/* Calendar Grid */}
            <div className="md:col-span-7">
              <div className="flex items-center justify-between mb-3">
                <span className="font-display font-bold text-[14.5px] text-[#161B22]">
                  {MONTHS[calMon]} {calYear}
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={onPrevMonth}
                    className="w-8 h-8 flex items-center justify-center rounded-full border border-[#E5E7E8] hover:border-[#161B22] transition-colors cursor-pointer"
                    aria-label="Previous month"
                  >
                    <ChevronLeft className="h-4 w-4 text-[#161B22]" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={onNextMonth}
                    className="w-8 h-8 flex items-center justify-center rounded-full border border-[#E5E7E8] hover:border-[#161B22] transition-colors cursor-pointer"
                    aria-label="Next month"
                  >
                    <ChevronRight className="h-4 w-4 text-[#161B22]" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 mb-1">
                {DAYS.map(d => (
                  <div key={d} className="text-center text-[11px] font-semibold text-[#59636E] py-1">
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
                          ? { backgroundColor: accent.primary, color: '#FFFFFF', borderColor: accent.primary }
                          : isAvail && !isPast
                            ? { backgroundColor: accent.tint, borderColor: accent.border, color: '#161B22' }
                            : undefined
                      }
                      className={`mx-auto flex h-9 w-9 items-center justify-center rounded-full text-[12.5px] font-semibold border border-transparent transition-all cursor-pointer disabled:opacity-28 disabled:cursor-not-allowed ${
                        isToday && !isSelected ? 'ring-1 ring-[#161B22]/40' : ''
                      } ${!isAvail || isPast ? 'text-[#59636E]' : ''}`}
                      aria-label={`${dateStr}${isAvail ? ' — available' : ''}${isToday ? ' — today' : ''}`}
                      aria-pressed={isSelected}
                    >
                      {dayNum}
                    </button>
                  )
                })}
              </div>

              <div className="mt-3 flex items-center gap-4 text-[11px] text-[#59636E]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full border" style={{ backgroundColor: accent.tint, borderColor: accent.border }} />
                  Available
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: accent.primary }} />
                  Selected
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full ring-1 ring-[#161B22]/40" />
                  Today
                </span>
              </div>
            </div>

            {/* Time Slots & Booking CTA */}
            <div className="md:col-span-5 flex flex-col justify-between space-y-4 md:pl-4 md:border-l md:border-[#E5E7E8]">
              <div>
                <p className="text-[12.5px] font-display font-bold text-[#161B22] mb-2.5">
                  {selectedDate ? `Times · ${selectedDate}` : 'Select an available date'}
                </p>

                {!selectedDate ? (
                  <p className="text-[13px] text-[#59636E] leading-relaxed">
                    Choose a highlighted date on the calendar to view open conversation times.
                  </p>
                ) : slotsForDate.length === 0 ? (
                  <p className="text-[13px] text-[#59636E]">No slots open on this day.</p>
                ) : (
                  <div className="grid grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
                    {slotsForDate.map(slot => {
                      const active = selectedSlot === slot.start
                      return (
                        <button
                          key={slot.start}
                          type="button"
                          onClick={() => onSelectSlot(slot.start)}
                          style={
                            active
                              ? { backgroundColor: accent.primary, borderColor: accent.primary, color: '#FFFFFF' }
                              : undefined
                          }
                          className={`py-2.5 px-2.5 rounded-xl text-[12px] font-semibold border transition-all cursor-pointer ${
                            active
                              ? 'shadow-sm'
                              : 'border-[#E5E7E8] bg-[#FAF9F6] text-[#161B22] hover:border-[#161B22]'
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

              <button
                type="button"
                onClick={onBook}
                disabled={!selectedSlot || !selectedService}
                style={{ backgroundColor: selectedSlot ? accent.primary : '#161B22' }}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full min-h-[48px] px-5 text-[13.5px] font-display font-semibold text-white transition-all cursor-pointer hover:opacity-92 active:scale-[0.99] disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <span>
                  {selectedSlot
                    ? isDemo
                      ? `Preview · ${formatTime(selectedSlot)}`
                      : `Continue · ${formatTime(selectedSlot)}`
                    : selectedDate
                      ? 'Pick a time'
                      : 'Select date & time'}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  )
}
