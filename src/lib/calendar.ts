/**
 * HELPAMART — Calendar & Countdown Helpers
 * Pure client-safe utilities for Add to Calendar (Google Calendar + .ics export)
 * and honest session countdown labels. Zero fabricated URLs.
 */

export interface CalendarEventInput {
  id?: string
  title: string
  description?: string
  startAt: string
  endAt: string
  meetUrl?: string | null
  timezone?: string
}

function toIcsTimestamp(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
}

function escapeIcsText(value: string): string {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll('\r\n', '\\n')
    .replaceAll('\n', '\\n')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,')
}

export function isRealMeetUrl(url: unknown): url is string {
  return (
    typeof url === 'string' &&
    /^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/i.test(url.trim())
  )
}

export function buildIcsContent(event: CalendarEventInput): string {
  const dtStart = toIcsTimestamp(event.startAt)
  const dtEnd = toIcsTimestamp(event.endAt)
  const dtStamp = toIcsTimestamp(new Date().toISOString())
  const uid = `${(event.id || 'session').replace(/[^a-zA-Z0-9_-]/g, '')}@helpamart.com`
  const meetUrl = isRealMeetUrl(event.meetUrl) ? event.meetUrl.trim() : null

  const descriptionParts: string[] = []
  if (event.description?.trim()) descriptionParts.push(event.description.trim())
  if (meetUrl) descriptionParts.push(`Google Meet: ${meetUrl}`)
  descriptionParts.push('Managed on Helpamart (https://helpamart.com/dashboard/bookings)')

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Helpamart//Mentorship Booking//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `DESCRIPTION:${escapeIcsText(descriptionParts.join('\n\n'))}`,
    ...(meetUrl ? [`LOCATION:${escapeIcsText(meetUrl)}`, `URL:${meetUrl}`] : []),
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ]

  return lines.join('\r\n') + '\r\n'
}

export function downloadIcsFile(event: CalendarEventInput, filename = 'helpamart-session.ics'): void {
  const content = buildIcsContent(event)
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function buildGoogleCalendarUrl(event: CalendarEventInput): string {
  const start = toIcsTimestamp(event.startAt)
  const end = toIcsTimestamp(event.endAt)
  const meetUrl = isRealMeetUrl(event.meetUrl) ? event.meetUrl.trim() : null
  const details = [
    event.description?.trim(),
    meetUrl ? `Join Google Meet: ${meetUrl}` : null,
    'Helpamart mentorship session — https://helpamart.com/dashboard/bookings',
  ]
    .filter(Boolean)
    .join('\n\n')

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${start}/${end}`,
    details,
  })
  if (meetUrl) params.set('location', meetUrl)
  if (event.timezone) params.set('ctz', event.timezone)
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

export function formatSessionCountdown(startIso: string, nowMs = Date.now()): string | null {
  const startMs = Date.parse(startIso)
  if (!Number.isFinite(startMs)) return null
  const diffMs = startMs - nowMs
  if (diffMs <= 0) return null
  const totalMinutes = Math.floor(diffMs / 60_000)
  const days = Math.floor(totalMinutes / (60 * 24))
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60)
  const minutes = totalMinutes % 60
  if (days >= 2) return `Starts in ${days} days`
  if (days === 1) return hours > 0 ? `Starts in 1 day, ${hours}h` : 'Starts tomorrow'
  if (hours >= 1) return minutes > 0 ? `Starts in ${hours}h ${minutes}m` : `Starts in ${hours}h`
  return `Starts in ${Math.max(1, minutes)}m`
}

export function formatTimezoneLabel(tz?: string | null): string {
  const zone = tz || 'Asia/Kolkata'
  if (zone === 'Asia/Kolkata' || zone === 'Asia/Calcutta') return 'IST (UTC+05:30)'
  return zone
}

/**
 * Picks a friendly display timezone without altering the mentor's canonical
 * timezone submitted to `reserve_helpamart_session`. When a mentor profile
 * still carries UTC/empty and the learner is in IST, display times in IST.
 */
export function preferredDisplayTimezone(
  mentorTz?: string | null,
  browserTz?: string | null,
): string {
  const normalized = (mentorTz || '').trim()
  if (normalized && !['UTC', 'Etc/UTC', 'GMT'].includes(normalized)) {
    return normalized
  }
  const detected =
    browserTz ??
    (() => {
      try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone
      } catch {
        return undefined
      }
    })()
  if (!normalized || detected === 'Asia/Kolkata' || detected === 'Asia/Calcutta') {
    return 'Asia/Kolkata'
  }
  return normalized
}

export function formatMentorStartingPrice(
  startingPriceCents: number | null | undefined,
  serviceCount: number,
  currency = 'INR',
): string | null {
  if (typeof startingPriceCents !== 'number' || Number.isNaN(startingPriceCents) || startingPriceCents <= 0) {
    return null
  }
  const amount = Math.round(startingPriceCents / 100)
  const symbol = currency === 'INR' ? '₹' : currency === 'USD' ? '$' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : `${currency} `
  return serviceCount > 1 ? `From ${symbol}${amount}` : `${symbol}${amount}`
}
