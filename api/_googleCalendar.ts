/**
 * HELPAMART — Shared Google Calendar Events + Meet Conference Helper
 *
 * Underscore-prefixed so Vercel does NOT deploy it as an extra serverless function
 * (preserving the Vercel Hobby 12-function limit).
 *
 * Creates ONE organizer Google Calendar event on the official Helpamart account
 * with both mentor and student as attendees and conferenceData.createRequest for
 * Google Meet. Deterministic event IDs guarantee idempotency across retries.
 * Never fabricates Google Meet URLs or logs secrets / tokens / full emails.
 */

import { isValidMeetUrl, maskEmailForLog } from './_googleMeet.js'

export const CALENDAR_EVENTS_SCOPE = 'https://www.googleapis.com/auth/calendar.events'

export class CalendarApiError extends Error {
  readonly status: number
  readonly reason: string
  readonly apiDisabled: boolean

  constructor(opts: { message: string; status: number; reason: string; apiDisabled: boolean }) {
    super(opts.message)
    this.name = 'CalendarApiError'
    this.status = opts.status
    this.reason = opts.reason
    this.apiDisabled = opts.apiDisabled
  }
}

export interface CalendarBookingInput {
  bookingId: string
  serviceTitle: string
  mentorName: string
  mentorEmail: string
  studentName: string
  studentEmail: string
  startAt: string
  endAt: string
  timezone: string
  notes?: string | null
  sessionLanguage?: string | null
  discussionTopic?: string | null
  hideGuestEmails?: boolean
}

export interface CalendarEventOutcome {
  eventId: string
  meetUrl: string | null
  conferenceStatus: 'ready' | 'pending' | 'failed'
  htmlLink: string | null
  alreadyExisted: boolean
}

export interface CalendarRuntimeOptions {
  fetchImpl?: typeof fetch
  timeoutMs?: number
  requestId?: string
  logPrefix?: string
}

/**
 * Deterministic Google Calendar event ID strictly adhering to Google's base32hex
 * rule ([a-v0-9], 5..1024 chars). UUID hex chars (0-9a-f) are a strict subset.
 */
export function bookingCalendarEventId(bookingId: string): string {
  const hex = bookingId.replaceAll('-', '').toLowerCase()
  if (!/^[0-9a-f]{32}$/.test(hex)) {
    throw new Error('Booking ID must be a valid UUID for deterministic Calendar event creation.')
  }
  return `ab${hex}`
}

function extractMeetEntryPoint(event: Record<string, unknown>): {
  meetUrl: string | null
  conferenceStatus: 'ready' | 'pending' | 'failed'
} {
  const conf = event.conferenceData as Record<string, unknown> | undefined
  if (!conf || typeof conf !== 'object') {
    return { meetUrl: null, conferenceStatus: 'pending' }
  }
  const createRequest = conf.createRequest as Record<string, unknown> | undefined
  const statusObj = createRequest?.status as Record<string, unknown> | undefined
  const statusCode = typeof statusObj?.statusCode === 'string' ? statusObj.statusCode : ''

  const entryPoints = Array.isArray(conf.entryPoints) ? conf.entryPoints : []
  for (const ep of entryPoints) {
    if (ep && typeof ep === 'object') {
      const rec = ep as Record<string, unknown>
      if (rec.entryPointType === 'video' && isValidMeetUrl(rec.uri)) {
        return { meetUrl: rec.uri.trim(), conferenceStatus: 'ready' }
      }
    }
  }
  if (typeof event.hangoutLink === 'string' && isValidMeetUrl(event.hangoutLink)) {
    return { meetUrl: event.hangoutLink.trim(), conferenceStatus: 'ready' }
  }
  if (statusCode === 'failure') return { meetUrl: null, conferenceStatus: 'failed' }
  return { meetUrl: null, conferenceStatus: 'pending' }
}

function buildDescription(input: CalendarBookingInput): string {
  const shortRef = `HM-${input.bookingId.slice(0, 8).toUpperCase()}`
  const durationMinutes = Math.max(
    1,
    Math.round((Date.parse(input.endAt) - Date.parse(input.startAt)) / 60000),
  )
  const lines = [
    'Your Helpamart mentoring session is confirmed.',
    '',
    `Service: ${input.serviceTitle}`,
    `Mentor: ${input.mentorName}`,
    `Booking ID: ${shortRef}`,
    `Duration: ${durationMinutes} min`,
  ]
  if (input.sessionLanguage) lines.push(`Language: ${input.sessionLanguage}`)
  if (input.discussionTopic) lines.push(`Topic Focus: ${input.discussionTopic}`)
  lines.push('', 'Manage your booking:', 'https://helpamart.com/dashboard/bookings')
  return lines.join('\n')
}

async function fetchJsonWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<{ status: number; ok: boolean; data: Record<string, unknown> | null }> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetchImpl(url, { ...init, redirect: 'error', signal: controller.signal })
    const text = await res.text().catch(() => '')
    let data: Record<string, unknown> | null = null
    try {
      const parsed = JSON.parse(text)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        data = parsed as Record<string, unknown>
      }
    } catch {
      data = null
    }
    return { status: res.status, ok: res.ok, data }
  } finally {
    clearTimeout(timer)
  }
}

export async function upsertBookingCalendarEvent(
  accessToken: string,
  input: CalendarBookingInput,
  opts: CalendarRuntimeOptions = {},
): Promise<CalendarEventOutcome> {
  const fetchImpl = opts.fetchImpl ?? globalThis.fetch
  const timeoutMs = opts.timeoutMs ?? 9000
  const prefix = opts.logPrefix ?? '[CALENDAR]'
  const reqTag = opts.requestId ? ` req=${opts.requestId}` : ''
  const eventId = bookingCalendarEventId(input.bookingId)
  const timeZone = input.timezone === 'Asia/Calcutta' ? 'Asia/Kolkata' : input.timezone || 'Asia/Kolkata'

  const baseUrl = 'https://www.googleapis.com/calendar/v3/calendars/primary/events'
  const insertUrl = `${baseUrl}?conferenceDataVersion=1&sendUpdates=all`
  const payload = {
    id: eventId,
    summary: `1:1 Mentorship — ${input.mentorName} | Helpamart`,
    description: buildDescription(input),
    start: { dateTime: new Date(input.startAt).toISOString(), timeZone },
    end: { dateTime: new Date(input.endAt).toISOString(), timeZone },
    attendees: [
      { email: input.mentorEmail, displayName: input.mentorName },
      { email: input.studentEmail, displayName: input.studentName },
    ],
    conferenceData: {
      createRequest: {
        requestId: input.bookingId,
        conferenceSolutionKey: { type: 'hangoutsMeet' },
      },
    },
    guestsCanInviteOthers: false,
    guestsCanModify: false,
    guestsCanSeeOtherGuests: input.hideGuestEmails === false,
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'email', minutes: 24 * 60 },
        { method: 'popup', minutes: 60 },
        { method: 'popup', minutes: 10 },
      ],
    },
  }

  let alreadyExisted = false
  let res = await fetchJsonWithTimeout(
    fetchImpl,
    insertUrl,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    },
    timeoutMs,
  )

  // Idempotent recovery: if this deterministic event already exists, read it instead of duplicating.
  if (res.status === 409) {
    alreadyExisted = true
    res = await fetchJsonWithTimeout(
      fetchImpl,
      `${baseUrl}/${encodeURIComponent(eventId)}`,
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
      timeoutMs,
    )
  }

  if (!res.ok || !res.data) {
    const errObj =
      res.data?.error && typeof res.data.error === 'object'
        ? (res.data.error as Record<string, unknown>)
        : null
    const firstErr =
      Array.isArray(errObj?.errors) && errObj.errors[0] && typeof errObj.errors[0] === 'object'
        ? (errObj.errors[0] as Record<string, unknown>)
        : null
    const detailWithReason = Array.isArray(errObj?.details)
      ? (errObj.details.find((d: unknown) => d && typeof d === 'object' && 'reason' in d) as
          | Record<string, unknown>
          | undefined)
      : undefined
    const reason = String(
      detailWithReason?.reason || firstErr?.reason || errObj?.status || `HTTP_${res.status}`,
    )
    const errMsg = String(errObj?.message || '')
    const apiDisabled =
      res.status === 403 &&
      (reason === 'SERVICE_DISABLED' ||
        reason === 'accessNotConfigured' ||
        /has not been used in project|is disabled/i.test(errMsg))

    console.error(
      `${prefix}${reqTag} event upsert failed status=${res.status} reason=${reason} mentor=${maskEmailForLog(input.mentorEmail)}`,
    )
    throw new CalendarApiError({
      message: `Calendar event provisioning failed (HTTP ${res.status} ${reason}).`,
      status: res.status,
      reason,
      apiDisabled,
    })
  }

  const extracted = extractMeetEntryPoint(res.data)
  console.log(
    `${prefix}${reqTag} event=${eventId} existed=${alreadyExisted} conference=${extracted.conferenceStatus}`,
  )
  return {
    eventId: typeof res.data.id === 'string' ? res.data.id : eventId,
    meetUrl: extracted.meetUrl,
    conferenceStatus: extracted.conferenceStatus,
    htmlLink: typeof res.data.htmlLink === 'string' ? res.data.htmlLink : null,
    alreadyExisted,
  }
}

export async function updateBookingCalendarEvent(
  accessToken: string,
  eventId: string,
  update: { startAt: string; endAt: string; timezone: string },
  opts: CalendarRuntimeOptions = {},
): Promise<boolean> {
  const fetchImpl = opts.fetchImpl ?? globalThis.fetch
  const timeoutMs = opts.timeoutMs ?? 8000
  const timeZone = update.timezone === 'Asia/Calcutta' ? 'Asia/Kolkata' : update.timezone || 'Asia/Kolkata'
  const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}?sendUpdates=all`
  const res = await fetchJsonWithTimeout(
    fetchImpl,
    url,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        start: { dateTime: new Date(update.startAt).toISOString(), timeZone },
        end: { dateTime: new Date(update.endAt).toISOString(), timeZone },
      }),
    },
    timeoutMs,
  )
  return res.ok
}

export async function cancelBookingCalendarEvent(
  accessToken: string,
  eventId: string,
  opts: CalendarRuntimeOptions = {},
): Promise<boolean> {
  const fetchImpl = opts.fetchImpl ?? globalThis.fetch
  const timeoutMs = opts.timeoutMs ?? 8000
  const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}?sendUpdates=all`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetchImpl(url, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
      redirect: 'error',
      signal: controller.signal,
    })
    return res.ok || res.status === 404 || res.status === 410
  } finally {
    clearTimeout(timer)
  }
}
