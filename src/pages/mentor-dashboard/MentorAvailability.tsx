import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Calendar, Check, Clock, Globe, Loader2, Sparkles, X } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/components/ui/Toast'
import { MentorStudioShell } from '@/components/mentor-redesign/MentorStudioShell'
import { availableSlots } from '@/lib/slots'
import { getMentorAvailability, updateMentorAvailability, type AvailabilityRule } from '@/lib/mentor'
import { preferredDisplayTimezone } from '@/lib/calendar'
import TimeOff from './TimeOff'

const WEEKDAYS_ORDERED = [
  { weekday: 1, short: 'Mon', label: 'Monday' },
  { weekday: 2, short: 'Tue', label: 'Tuesday' },
  { weekday: 3, short: 'Wed', label: 'Wednesday' },
  { weekday: 4, short: 'Thu', label: 'Thursday' },
  { weekday: 5, short: 'Fri', label: 'Friday' },
  { weekday: 6, short: 'Sat', label: 'Saturday' },
  { weekday: 0, short: 'Sun', label: 'Sunday' },
] as const

const TIMEZONE_OPTIONS = [
  'Asia/Kolkata',
  'UTC',
  'Asia/Singapore',
  'Asia/Dubai',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles',
  'Australia/Sydney',
] as const

function defaultWeeklyRules(): AvailabilityRule[] {
  return [0, 1, 2, 3, 4, 5, 6].map(weekday => ({
    weekday,
    startTime: weekday >= 1 && weekday <= 5 ? '18:00' : '10:00',
    endTime: weekday >= 1 && weekday <= 5 ? '21:00' : '13:00',
    enabled: false,
  }))
}

export default function MentorAvailability() {
  const { user, mentor, refresh, loading } = useAuth()
  const navigate = useNavigate()
  const { toast } = useToast()

  const [rules, setRules] = useState<AvailabilityRule[]>(defaultWeeklyRules)
  const [savedEnabledWeekdays, setSavedEnabledWeekdays] = useState<number[]>([])
  const [timezone, setTimezone] = useState<string>(mentor?.timezone || preferredDisplayTimezone())
  const [fetching, setFetching] = useState(true)
  const [saving, setSaving] = useState(false)
  const [confirmDisableWeekday, setConfirmDisableWeekday] = useState<number | null>(null)

  const confirmDialogRef = useRef<HTMLDialogElement>(null)
  const pressedOutsideRef = useRef(false)

  useEffect(() => {
    const dialog = confirmDialogRef.current
    if (!dialog) return
    if (confirmDisableWeekday !== null) {
      if (!dialog.open) dialog.showModal()
    } else if (dialog.open) {
      dialog.close()
    }
  }, [confirmDisableWeekday])

  useEffect(() => {
    if (loading) return
    if (!user) {
      navigate('/login?next=/mentor-dashboard/availability')
      return
    }
    if (!mentor) {
      navigate('/become-a-mentor')
      return
    }

    let active = true
    setFetching(true)
    getMentorAvailability(mentor.id)
      .then(res => {
        if (!active) return
        const base = defaultWeeklyRules()
        const byDay = new Map(res.rules.map(r => [r.weekday, r]))
        const merged = base.map(b => byDay.get(b.weekday) || b)
        setRules(merged)
        setSavedEnabledWeekdays(merged.filter(r => r.enabled).map(r => r.weekday))
        setTimezone(res.timezone || mentor.timezone || preferredDisplayTimezone())
      })
      .finally(() => {
        if (active) setFetching(false)
      })

    return () => {
      active = false
    }
  }, [user, mentor, loading, navigate])

  const invalidDays = useMemo(() => {
    const bad = new Set<number>()
    for (const r of rules) {
      if (r.enabled && r.startTime >= r.endTime) {
        bad.add(r.weekday)
      }
    }
    return bad
  }, [rules])

  const previewDuration = useMemo(() => {
    const d = mentor?.services?.[0]?.durationMinutes
    return typeof d === 'number' && Number.isInteger(d) && d >= 15 && d <= 180 ? d : 45
  }, [mentor?.services])

  const computedPreview = useMemo(() => {
    return availableSlots(
      {
        timezone,
        availability: rules,
        bufferMinutes: mentor?.bufferMinutes ?? 15,
        minNoticeHours: mentor?.minNoticeHours ?? 24,
        advanceDays: 7,
        maxBookingsPerDay: mentor?.maxBookingsPerDay ?? 4,
      },
      previewDuration,
    ).slice(0, 8)
  }, [rules, timezone, mentor?.bufferMinutes, mentor?.minNoticeHours, mentor?.maxBookingsPerDay, previewDuration])

  function applyToggle(weekday: number, enabled: boolean) {
    if (!enabled && savedEnabledWeekdays.includes(weekday)) {
      setConfirmDisableWeekday(weekday)
      return
    }
    setRules(prev => prev.map(r => (r.weekday === weekday ? { ...r, enabled } : r)))
  }

  function applyPreset(preset: 'evenings' | 'weekends' | 'weekdays') {
    setRules(prev =>
      prev.map(r => {
        if (preset === 'evenings') {
          return r.weekday >= 1 && r.weekday <= 5
            ? { ...r, enabled: true, startTime: '18:00', endTime: '21:00' }
            : { ...r, enabled: false }
        }
        if (preset === 'weekends') {
          return r.weekday === 0 || r.weekday === 6
            ? { ...r, enabled: true, startTime: '10:00', endTime: '14:00' }
            : { ...r, enabled: false }
        }
        return r.weekday >= 1 && r.weekday <= 5
          ? { ...r, enabled: true, startTime: '09:00', endTime: '17:00' }
          : { ...r, enabled: false }
      }),
    )
  }

  async function handleSave() {
    if (!mentor) return
    if (invalidDays.size > 0) {
      toast('Please make sure every active day ends after its start time.', 'error')
      return
    }
    setSaving(true)
    try {
      await updateMentorAvailability(mentor.id, rules, timezone)
      setSavedEnabledWeekdays(rules.filter(r => r.enabled).map(r => r.weekday))
      await refresh()
      toast('Weekly availability updated.', 'success')
    } catch (err: any) {
      toast(err?.message || 'Unable to save availability.', 'error')
    } finally {
      setSaving(false)
    }
  }

  if (loading || !user || !mentor) return null

  const tzOptions = TIMEZONE_OPTIONS.includes(timezone as any)
    ? TIMEZONE_OPTIONS
    : [timezone, ...TIMEZONE_OPTIONS]

  return (
    <MentorStudioShell
      mentor={mentor}
      title="Calendar & Availability"
      summaryLine="Set recurring weekly windows and block specific time off. Learners book only inside these active hours."
    >
      <div className="space-y-6">
        {/* Weekly Schedule Panel */}
        <section className="rounded-[24px] border border-[#E6DFDA] bg-[#FFFFFF] p-5 sm:p-7 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E6DFDA] pb-5">
            <div>
              <h2 className="font-display text-[20px] font-bold text-[#201E20]">Weekly Mentoring Hours</h2>
              <p className="text-[13.5px] text-[#615D60] mt-0.5">
                Quick presets or custom day-by-day intervals.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex items-center gap-2 rounded-xl border border-[#E6DFDA] bg-[#FAF7F2] px-3 py-2 text-[13px] font-medium text-[#201E20]">
                <Globe className="h-4 w-4 text-[#501C2B]" aria-hidden="true" />
                <span className="sr-only">Timezone</span>
                <select
                  value={timezone}
                  onChange={e => setTimezone(e.target.value)}
                  aria-label="Mentor timezone"
                  className="bg-transparent font-semibold text-[#201E20] focus:outline-none cursor-pointer"
                >
                  {tzOptions.map(tz => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={handleSave}
                disabled={saving || fetching}
                className="hm-ed-btn-primary !min-h-[42px]"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                {saving ? 'Saving…' : 'Save Schedule'}
              </button>
            </div>
          </div>

          {/* One-tap schedule presets */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#615D60] mr-1">
              Quick Presets:
            </span>
            <button
              type="button"
              onClick={() => applyPreset('evenings')}
              className="rounded-full border border-[#E6DFDA] bg-[#FAF7F2] px-3.5 py-1.5 text-[12.5px] font-medium text-[#201E20] hover:border-[#501C2B] cursor-pointer"
            >
              Weekday Evenings (6–9 PM)
            </button>
            <button
              type="button"
              onClick={() => applyPreset('weekends')}
              className="rounded-full border border-[#E6DFDA] bg-[#FAF7F2] px-3.5 py-1.5 text-[12.5px] font-medium text-[#201E20] hover:border-[#501C2B] cursor-pointer"
            >
              Weekends (10 AM–2 PM)
            </button>
            <button
              type="button"
              onClick={() => applyPreset('weekdays')}
              className="rounded-full border border-[#E6DFDA] bg-[#FAF7F2] px-3.5 py-1.5 text-[12.5px] font-medium text-[#201E20] hover:border-[#501C2B] cursor-pointer"
            >
              Mon–Fri Daytime
            </button>
          </div>

          {/* Day Cards */}
          {fetching ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4].map(n => (
                <div key={n} className="h-16 rounded-2xl bg-[#FAF7F2] animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="space-y-2.5">
              {WEEKDAYS_ORDERED.map(day => {
                const rule = rules.find(r => r.weekday === day.weekday) || {
                  weekday: day.weekday,
                  startTime: '18:00',
                  endTime: '21:00',
                  enabled: false,
                }
                const badRange = invalidDays.has(day.weekday)

                return (
                  <div
                    key={day.weekday}
                    className={`rounded-2xl border p-4 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      badRange
                        ? 'border-[#9E2A2B] bg-[#FFF8F8]'
                        : rule.enabled
                          ? 'border-[#E6DFDA] bg-[#FAF7F2]'
                          : 'border-[#E6DFDA] bg-[#FFFFFF] opacity-80'
                    }`}
                  >
                    <label className="flex items-center gap-3 cursor-pointer min-w-[140px]">
                      <input
                        type="checkbox"
                        checked={rule.enabled}
                        onChange={e => applyToggle(day.weekday, e.target.checked)}
                        className="h-5 w-5 accent-[#501C2B] rounded cursor-pointer"
                      />
                      <span className="font-display text-[15.5px] font-bold text-[#201E20]">
                        {day.label}
                      </span>
                    </label>

                    {rule.enabled ? (
                      <div className="flex flex-wrap items-center gap-2.5">
                        <input
                          type="time"
                          aria-label={`${day.label} start time`}
                          aria-invalid={badRange}
                          value={rule.startTime}
                          onChange={e =>
                            setRules(prev =>
                              prev.map(r =>
                                r.weekday === day.weekday ? { ...r, startTime: e.target.value } : r,
                              ),
                            )
                          }
                          className="hm-ed-input !w-auto !min-h-[42px] !py-1.5 tabular-nums"
                        />
                        <span className="text-[13px] text-[#615D60]">to</span>
                        <input
                          type="time"
                          aria-label={`${day.label} end time`}
                          aria-invalid={badRange}
                          value={rule.endTime}
                          onChange={e =>
                            setRules(prev =>
                              prev.map(r =>
                                r.weekday === day.weekday ? { ...r, endTime: e.target.value } : r,
                              ),
                            )
                          }
                          className="hm-ed-input !w-auto !min-h-[42px] !py-1.5 tabular-nums"
                        />
                        {badRange && (
                          <span className="text-[12px] font-medium text-[#9E2A2B]">
                            End must be after start
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-[13px] text-[#615D60]">Unavailable</span>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* Live Learner Slot Preview */}
        <section className="rounded-[24px] border border-[#E6DFDA] bg-[#FAF7F2] p-5 sm:p-7 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#501C2B]" aria-hidden="true" />
              <h2 className="font-display text-[18px] font-bold text-[#201E20]">
                Live Learner Slot Preview ({previewDuration} min)
              </h2>
            </div>
            <span className="text-[12.5px] text-[#615D60]">
              Includes your {mentor.minNoticeHours ?? 24}h notice & {mentor.bufferMinutes ?? 15}m buffer rules
            </span>
          </div>

          {computedPreview.length === 0 ? (
            <p className="text-[13.5px] text-[#615D60] rounded-2xl border border-[#E6DFDA] bg-[#FFFFFF] p-4">
              Enable at least one upcoming weekly window above to preview the next bookable timestamps.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {computedPreview.map(slot => (
                <div
                  key={slot.start}
                  className="rounded-2xl border border-[#E6DFDA] bg-[#FFFFFF] px-3.5 py-3 text-[13px]"
                >
                  <p className="font-semibold text-[#501C2B] flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    {new Intl.DateTimeFormat('en-IN', {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                      timeZone: timezone,
                    }).format(new Date(slot.start))}
                  </p>
                  <p className="text-[#201E20] font-medium mt-1 tabular-nums flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#615D60]" aria-hidden="true" />
                    {new Intl.DateTimeFormat('en-IN', {
                      hour: 'numeric',
                      minute: '2-digit',
                      timeZone: timezone,
                    }).format(new Date(slot.start))}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Date-specific Time Off */}
        <TimeOff mentor={mentor.id} />
      </div>

      {/* Confirmation Dialog before Disabling a Saved Active Weekday */}
      <dialog
        ref={confirmDialogRef}
        aria-labelledby="disable-day-title"
        onCancel={e => {
          e.preventDefault()
          setConfirmDisableWeekday(null)
        }}
        onPointerDown={e => {
          const r = e.currentTarget.getBoundingClientRect()
          pressedOutsideRef.current =
            e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
        }}
        onPointerUp={e => {
          const r = e.currentTarget.getBoundingClientRect()
          const out =
            e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
          if (pressedOutsideRef.current && out) setConfirmDisableWeekday(null)
          pressedOutsideRef.current = false
        }}
        className="hm-modal-dialog"
      >
        <div className="p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <h2 id="disable-day-title" className="font-display text-[20px] font-bold text-[#201E20]">
              Pause bookings for{' '}
              {WEEKDAYS_ORDERED.find(d => d.weekday === confirmDisableWeekday)?.label || 'this day'}?
            </h2>
            <button
              type="button"
              onClick={() => setConfirmDisableWeekday(null)}
              aria-label="Cancel"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E6DFDA] text-[#201E20] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <p className="text-[13.5px] text-[#615D60] leading-relaxed">
            New learners will stop seeing recurring slots on this day once you click Save Schedule. Existing confirmed sessions are unaffected.
          </p>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setConfirmDisableWeekday(null)}
              className="hm-ed-btn-secondary !min-h-[40px]"
            >
              Keep active
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirmDisableWeekday !== null) {
                  setRules(prev =>
                    prev.map(r => (r.weekday === confirmDisableWeekday ? { ...r, enabled: false } : r)),
                  )
                }
                setConfirmDisableWeekday(null)
              }}
              className="hm-ed-btn-primary !min-h-[40px]"
            >
              Disable day
            </button>
          </div>
        </div>
      </dialog>
    </MentorStudioShell>
  )
}
