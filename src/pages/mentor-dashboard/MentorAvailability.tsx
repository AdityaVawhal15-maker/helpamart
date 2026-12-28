import { useEffect, useMemo, useState } from 'react'
import { Calendar, CheckCircle2, Clock, Plus, Trash2 } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { MentorStudioLayout } from '@/components/studio/MentorStudioLayout'
import { getMentorAvailability, updateMentorAvailability } from '@/lib/mentor'
import { QUICK_AVAILABILITY_PRESETS } from '@/data/mentorStudioPresets'
import { availableSlots } from '@/lib/slots'
import { supabase } from '@/lib/supabase'
import { useToast } from '@/components/ui/Toast'
import type { AvailabilityRule } from '@/types'

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

interface ExceptionBlock {
  id: string
  starts_at: string
  ends_at: string
}

export default function MentorAvailability() {
  const { mentor, saveMentorProfile } = useAuth()
  const { toast } = useToast()

  const [rules, setRules] = useState<AvailabilityRule[]>(() =>
    WEEKDAYS.map((_, idx) => ({ weekday: idx, enabled: idx >= 1 && idx <= 5, startTime: '18:00', endTime: '21:00' })),
  )
  const [timezone, setTimezone] = useState(mentor?.timezone || 'Asia/Kolkata')
  const [minNoticeHours, setMinNoticeHours] = useState(mentor?.minNoticeHours ?? 12)
  const [advanceDays, setAdvanceDays] = useState(mentor?.advanceDays ?? 21)
  const [bufferMinutes, setBufferMinutes] = useState(mentor?.bufferMinutes ?? 15)
  const [maxBookingsPerDay, setMaxBookingsPerDay] = useState(mentor?.maxBookingsPerDay ?? 4)
  const [exceptions, setExceptions] = useState<ExceptionBlock[]>([])
  const [offStart, setOffStart] = useState('')
  const [offEnd, setOffEnd] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!mentor?.id) return
    void getMentorAvailability(mentor.id).then(data => {
      if (!data) return
      const merged = WEEKDAYS.map((_, idx) => {
        const hit = data.rules?.find(r => r.weekday === idx)
        return hit || { weekday: idx, enabled: false, startTime: '18:00', endTime: '21:00' }
      })
      setRules(merged)
      if (data.timezone) setTimezone(data.timezone)
    })
    if (typeof mentor.minNoticeHours === 'number') setMinNoticeHours(mentor.minNoticeHours)
    if (typeof mentor.advanceDays === 'number') setAdvanceDays(mentor.advanceDays)
    if (typeof mentor.bufferMinutes === 'number') setBufferMinutes(mentor.bufferMinutes)
    if (typeof mentor.maxBookingsPerDay === 'number') setMaxBookingsPerDay(mentor.maxBookingsPerDay)
    void supabase
      .from('hm_exceptions')
      .select('id, starts_at, ends_at')
      .eq('mentor_id', mentor.id)
      .order('starts_at', { ascending: true })
      .then(({ data }) => {
        if (data) setExceptions(data as ExceptionBlock[])
      })
  }, [mentor?.id, mentor?.advanceDays, mentor?.bufferMinutes, mentor?.maxBookingsPerDay, mentor?.minNoticeHours])

  function applyPreset(presetId: string) {
    const preset = QUICK_AVAILABILITY_PRESETS.find(p => p.id === presetId)
    if (!preset) return
    setRules(
      WEEKDAYS.map((_, idx) => {
        const hit = preset.rules.find(r => r.weekday === idx)
        return hit ? { ...hit } : { weekday: idx, enabled: false, startTime: '18:00', endTime: '21:00' }
      }),
    )
    toast(`Loaded "${preset.label}" schedule — click Save schedule to apply.`, 'info')
  }

  async function handleSave() {
    if (!mentor?.id) return
    for (const r of rules) {
      if (r.enabled && r.startTime >= r.endTime) {
        toast(`${WEEKDAYS[r.weekday]} start time must be earlier than end time.`, 'error')
        return
      }
    }
    setSaving(true)
    try {
      await updateMentorAvailability(mentor.id, rules, timezone)
      await saveMentorProfile({
        timezone,
        minNoticeHours,
        advanceDays,
        bufferMinutes,
        maxBookingsPerDay,
      })
      toast('Calendar hours & booking rules saved cleanly without changing verification.', 'success')
    } catch {
      toast('Unable to save availability right now.', 'error')
    } finally {
      setSaving(false)
    }
  }

  async function addTimeOff(e: React.FormEvent) {
    e.preventDefault()
    if (!mentor?.id || !offStart || !offEnd) return
    if (Date.parse(offStart) >= Date.parse(offEnd)) {
      toast('End date/time must be after start date/time.', 'error')
      return
    }
    const { data, error } = await supabase
      .from('hm_exceptions')
      .insert({ mentor_id: mentor.id, starts_at: new Date(offStart).toISOString(), ends_at: new Date(offEnd).toISOString() })
      .select('id, starts_at, ends_at')
      .single()
    if (error) {
      toast(error.message, 'error')
      return
    }
    setExceptions(prev => [...prev, data as ExceptionBlock])
    setOffStart('')
    setOffEnd('')
    toast('Time-off block added.', 'success')
  }

  async function removeException(id: string) {
    await supabase.from('hm_exceptions').delete().eq('id', id)
    setExceptions(prev => prev.filter(x => x.id !== id))
    toast('Date block removed.', 'info')
  }

  const previewSlots = useMemo(() => {
    return availableSlots(
      {
        timezone,
        availability: rules,
        bufferMinutes,
        minNoticeHours,
        advanceDays: Math.min(10, advanceDays),
        maxBookingsPerDay,
      },
      mentor?.services?.[0]?.durationMinutes || 30,
      exceptions.map(x => ({ start_at: x.starts_at, end_at: x.ends_at })),
    ).slice(0, 8)
  }, [timezone, rules, bufferMinutes, minNoticeHours, advanceDays, maxBookingsPerDay, mentor?.services, exceptions])

  return (
    <MentorStudioLayout
      title="Calendar & Availability"
      subtitle="Control weekly hours, buffer gaps, minimum notice, and blocked dates—changes apply live with your verified status intact."
      actions={
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#172B4D] px-5 text-xs font-semibold text-white hover:bg-[#1E3A68]"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          {saving ? 'Saving...' : 'Save schedule'}
        </button>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-6">
          {/* Quick Presets */}
          <section className="rounded-2xl border border-[#E2E6EF] bg-white p-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-[#151A24]">One-click schedule templates</h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {QUICK_AVAILABILITY_PRESETS.map(p => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id)}
                  className="rounded-xl border border-[#DCE1EC] bg-[#FAFBFD] p-3 text-left hover:border-[#126B65] hover:bg-[#E8F5EF]/40 transition"
                >
                  <p className="text-xs font-semibold text-[#151A24]">{p.label}</p>
                  <p className="text-[11px] text-[#5C6678]">{p.summary}</p>
                </button>
              ))}
            </div>
          </section>

          {/* Visual Weekly Grid */}
          <section className="rounded-2xl border border-[#E2E6EF] bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-[#151A24]">Weekly Recurring Hours</h2>
              <select
                aria-label="Timezone"
                value={timezone}
                onChange={e => setTimezone(e.target.value)}
                className="rounded-xl border border-[#CBD3E1] bg-white px-3 py-1.5 text-xs font-medium"
              >
                <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                <option value="UTC">UTC</option>
                <option value="America/New_York">America/New_York</option>
                <option value="Europe/London">Europe/London</option>
              </select>
            </div>

            <div className="space-y-2">
              {rules.map((r, idx) => (
                <div
                  key={r.weekday}
                  className={`grid grid-cols-[120px_1fr_1fr] items-center gap-3 rounded-xl border p-3 text-xs ${
                    r.enabled ? 'border-[#DCE1EC] bg-white' : 'border-[#EFF1F6] bg-[#F8F9FB] text-[#8E96A4]'
                  }`}
                >
                  <label className="flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={r.enabled}
                      onChange={e =>
                        setRules(prev => prev.map((x, i) => (i === idx ? { ...x, enabled: e.target.checked } : x)))
                      }
                      className="accent-[#126B65]"
                    />
                    {WEEKDAYS[r.weekday]}
                  </label>
                  <input
                    type="time"
                    disabled={!r.enabled}
                    aria-label={`${WEEKDAYS[r.weekday]} start time`}
                    value={r.startTime}
                    onChange={e =>
                      setRules(prev => prev.map((x, i) => (i === idx ? { ...x, startTime: e.target.value } : x)))
                    }
                    className="rounded-lg border border-[#CBD3E1] px-2.5 py-1.5"
                  />
                  <input
                    type="time"
                    disabled={!r.enabled}
                    aria-label={`${WEEKDAYS[r.weekday]} end time`}
                    value={r.endTime}
                    onChange={e =>
                      setRules(prev => prev.map((x, i) => (i === idx ? { ...x, endTime: e.target.value } : x)))
                    }
                    className="rounded-lg border border-[#CBD3E1] px-2.5 py-1.5"
                  />
                </div>
              ))}
            </div>
          </section>

          {/* Booking Pacing Rules */}
          <section className="rounded-2xl border border-[#E2E6EF] bg-white p-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#151A24]">Notice, Buffers &amp; Daily Limit</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-[#364153]">
                Minimum notice before booking (hours)
                <input
                  type="number"
                  min={0}
                  max={168}
                  value={minNoticeHours}
                  onChange={e => setMinNoticeHours(Math.max(0, Number(e.target.value || 0)))}
                  className="mt-1.5 min-h-10 w-full rounded-xl border border-[#CBD3E1] px-3 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-[#364153]">
                Buffer between calls (minutes)
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={bufferMinutes}
                  onChange={e => setBufferMinutes(Math.max(0, Number(e.target.value || 0)))}
                  className="mt-1.5 min-h-10 w-full rounded-xl border border-[#CBD3E1] px-3 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-[#364153]">
                Booking window ahead (days)
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={advanceDays}
                  onChange={e => setAdvanceDays(Math.max(1, Number(e.target.value || 1)))}
                  className="mt-1.5 min-h-10 w-full rounded-xl border border-[#CBD3E1] px-3 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-[#364153]">
                Max sessions per day
                <input
                  type="number"
                  min={1}
                  max={16}
                  value={maxBookingsPerDay}
                  onChange={e => setMaxBookingsPerDay(Math.max(1, Number(e.target.value || 1)))}
                  className="mt-1.5 min-h-10 w-full rounded-xl border border-[#CBD3E1] px-3 text-sm"
                />
              </label>
            </div>
          </section>
        </div>

        {/* Right sidebar: Time Off Exceptions + Real Live Slot Preview */}
        <div className="space-y-6">
          <section className="rounded-2xl border border-[#CED9EC] bg-white p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#126B65]" />
              <h2 className="font-display text-base font-semibold text-[#151A24]">Live Learner Slot Preview</h2>
            </div>
            <p className="text-xs text-[#5C6678]">
              Calculated from the real Helpamart booking engine using your weekly hours and blocked dates:
            </p>
            {previewSlots.length === 0 ? (
              <p className="rounded-xl bg-[#FAFBFD] p-4 text-xs text-[#5C6678] border border-dashed border-[#DCE1EC]">
                No upcoming slots available with current settings.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {previewSlots.map(s => (
                  <div key={s.start} className="rounded-xl border border-[#DCE6F5] bg-[#F4F8FF] p-2.5 text-xs">
                    <p className="font-semibold text-[#172B4D]">
                      {new Date(s.start).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: timezone })}
                    </p>
                    <p className="text-[#4F596B]">
                      {new Date(s.start).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: timezone })}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-[#E2E6EF] bg-white p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#172B4D]" />
              <h2 className="font-display text-base font-semibold text-[#151A24]">Blocked Dates &amp; Time Off</h2>
            </div>
            <form onSubmit={addTimeOff} className="space-y-2.5">
              <label className="block text-xs font-medium text-[#364153]">
                Block starts
                <input
                  type="datetime-local"
                  value={offStart}
                  onChange={e => setOffStart(e.target.value)}
                  className="mt-1 min-h-10 w-full rounded-xl border border-[#CBD3E1] px-3 text-xs"
                />
              </label>
              <label className="block text-xs font-medium text-[#364153]">
                Block ends
                <input
                  type="datetime-local"
                  value={offEnd}
                  onChange={e => setOffEnd(e.target.value)}
                  className="mt-1 min-h-10 w-full rounded-xl border border-[#CBD3E1] px-3 text-xs"
                />
              </label>
              <button type="submit" className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-full bg-[#151A24] text-xs font-semibold text-white">
                <Plus className="h-3.5 w-3.5" /> Add date block
              </button>
            </form>

            {exceptions.length > 0 && (
              <ul className="divide-y divide-[#EEF1F6] pt-2 text-xs">
                {exceptions.map(ex => (
                  <li key={ex.id} className="flex items-center justify-between gap-2 py-2">
                    <span className="text-[#4F596B]">
                      {new Date(ex.starts_at).toLocaleDateString('en-IN')} → {new Date(ex.ends_at).toLocaleDateString('en-IN')}
                    </span>
                    <button type="button" onClick={() => removeException(ex.id)} aria-label="Remove block" className="text-[#991B1B]">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </MentorStudioLayout>
  )
}
