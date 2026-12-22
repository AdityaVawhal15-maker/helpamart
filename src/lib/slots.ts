type Availability = { weekday: number; startTime: string; endTime: string; enabled: boolean }
type Rules = { timezone: string; availability: Availability[]; bufferMinutes: number; minNoticeHours: number; advanceDays: number; maxBookingsPerDay: number }
type Occupied = { start_at: string; end_at: string }

export function dayKey(iso: string, timezone: string) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: timezone, dateStyle: 'short' }).format(new Date(iso))
}

export function availableSlots(rules: Rules, duration: number, occupied: Occupied[] = [], now = Date.now()) {
  const slots: { start: string; end: string; day: string }[] = []
  const { timezone, bufferMinutes, minNoticeHours, advanceDays, maxBookingsPerDay } = rules
  if (!Number.isInteger(duration) || duration < 15 || duration > 180 ||
      ![bufferMinutes, minNoticeHours, advanceDays, maxBookingsPerDay].every(v => Number.isInteger(v) && v >= 0) ||
      advanceDays > 366 || !Array.isArray(rules.availability)) return slots
  const clock = new Intl.DateTimeFormat('en-GB', { timeZone: timezone, year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  function wallTime(ms: number) {
    const p = Object.fromEntries(clock.formatToParts(ms).map(({ type, value }) => [type, Number(value)]))
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute)
  }
  const busy = occupied.map(b => ({ day: dayKey(b.start_at, timezone), start: Date.parse(b.start_at), end: Date.parse(b.end_at) }))
  const gap = bufferMinutes * 60_000
  const today = Date.parse(dayKey(new Date(now).toISOString(), timezone))
  const seen = new Set<number>()
  const minutes = (value: string) => {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return NaN
    return Number(value.slice(0, 2)) * 60 + Number(value.slice(3))
  }
  for (let d = 0; d <= advanceDays; d++) {
    const date = new Date(today + d * 86400000)
    const day = date.toISOString().slice(0, 10)
    if (busy.filter(b => b.day === day).length >= maxBookingsPerDay) continue
    for (const rule of rules.availability) {
      if (!rule?.enabled || rule.weekday !== date.getUTCDay()) continue
      for (let m = minutes(rule.startTime); m + duration <= minutes(rule.endTime); m += duration + bufferMinutes) {
        const local = date.getTime() + m * 60_000
        let start = local
        for (let i = 0; i < 2; i++) start += local - wallTime(start)
        const end = start + duration * 60_000
        if (seen.has(start) || start <= now || start < now + minNoticeHours * 3600000 || start > now + advanceDays * 86400000) continue
        // Skip nonexistent DST times and windows whose local and elapsed durations differ.
        if (wallTime(start) !== local || wallTime(end) !== local + duration * 60_000) continue
        if (busy.some(b => b.start < end + gap && b.end > start - gap)) continue
        seen.add(start)
        slots.push({ start: new Date(start).toISOString(), end: new Date(end).toISOString(), day })
      }
    }
  }
  return slots
}
