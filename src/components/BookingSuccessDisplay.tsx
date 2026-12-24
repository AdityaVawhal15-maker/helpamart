/**
 * BookingSuccessDisplay
 *
 * Dedicated confirmation display for Helpamart bookings ("Your next chapter begins.").
 * Shows honest Google Meet status (never fabricates a URL), booking reference,
 * copy meeting link, session countdown, Add to Calendar (Google Calendar + .ics export),
 * and honest email queue status.
 */

import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Globe,
  IndianRupee,
  Sparkles,
  VideoIcon,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import {
  buildGoogleCalendarUrl,
  downloadIcsFile,
  formatSessionCountdown,
  formatTimezoneLabel,
  isRealMeetUrl,
} from '@/lib/calendar'

interface BookingSuccessDisplayProps {
  bookingId?: string
  mentorName: string
  serviceTitle?: string
  studentName?: string
  startAt: string
  endAt: string
  timezone: string
  meetUrl?: string | null
  priceCents: number
  currency: string
  isFirstSession?: boolean
  notes?: string | null
  calendarStatus?: string | null
  emailStatus?: 'queued' | 'pending' | 'sent' | 'delayed'
}

function formatPrice(cents: number, curr = 'INR') {
  if (cents === 0) return 'Complimentary'
  const amount = Math.round(cents / 100)
  if (curr === 'INR') return `₹${amount}`
  if (curr === 'USD') return `$${amount}`
  if (curr === 'EUR') return `€${amount}`
  if (curr === 'GBP') return `£${amount}`
  return `${curr} ${amount}`
}

export default function BookingSuccessDisplay({
  bookingId,
  mentorName,
  serviceTitle,
  studentName,
  startAt,
  endAt,
  timezone,
  meetUrl,
  priceCents,
  currency,
  isFirstSession,
  notes,
  calendarStatus,
  emailStatus = 'pending',
}: BookingSuccessDisplayProps) {
  const navigate = useNavigate()
  const reduce = useReducedMotion()
  const [copied, setCopied] = useState(false)

  const firstName = studentName?.trim().split(/\s+/)[0] || ''
  const hasRealMeet = isRealMeetUrl(meetUrl)
  const countdown = formatSessionCountdown(startAt)
  const displayPrice = formatPrice(priceCents, currency)
  const isPaid = priceCents > 0
  const shortRef = bookingId ? `HM-${bookingId.slice(0, 8).toUpperCase()}` : null

  const calendarEvent = {
    id: bookingId,
    title: `${serviceTitle || '1:1 Mentorship'} with ${mentorName}`,
    description: notes ? `Your goal for this session:\n${notes}` : undefined,
    startAt,
    endAt,
    meetUrl: hasRealMeet ? meetUrl : null,
    timezone,
  }

  function formatDate(iso: string) {
    return new Date(iso).toLocaleDateString('en-IN', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      timeZone: timezone || 'Asia/Kolkata',
    })
  }

  function formatTime(iso: string) {
    return new Date(iso).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: timezone || 'Asia/Kolkata',
    })
  }

  async function copyMeetLink() {
    if (!hasRealMeet || !meetUrl) return
    try {
      await navigator.clipboard.writeText(meetUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  const emailLabel =
    emailStatus === 'sent'
      ? 'Confirmation email sent'
      : 'Email confirmation pending'

  return (
    <div className="relative z-10 text-center">
      {/* Animated icon */}
      <motion.div
        initial={reduce ? false : { scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.1, duration: 0.45, ease: [0.34, 1.56, 0.64, 1] }}
        className="w-16 h-16 rounded-2xl bg-lime border border-ink/15 flex items-center justify-center mx-auto mb-5"
      >
        <CheckCircle2 className="h-8 w-8 text-ink" aria-hidden="true" />
      </motion.div>

      <div className="flex flex-wrap items-center justify-center gap-2 mb-4">
        {countdown && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-lavender/70 border border-ink/10 px-3.5 py-1 text-xs font-semibold text-ink">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {countdown}
          </span>
        )}
        {shortRef && (
          <span className="inline-flex items-center rounded-full bg-ivory border border-warm-grey px-3 py-1 font-mono text-[11px] font-semibold text-ink">
            Ref: {shortRef}
          </span>
        )}
      </div>

      {/* Title */}
      <motion.h1
        initial={reduce ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.24, duration: 0.45 }}
        className="text-display-md font-display text-ink mb-2"
      >
        {firstName ? `Congratulations, ${firstName}!` : 'Your next chapter begins.'}
      </motion.h1>

      {/* Subtitle */}
      <motion.p
        initial={reduce ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.45 }}
        className="text-secondary text-sm mb-6 leading-relaxed"
      >
        Your next chapter with <strong className="text-ink">{mentorName}</strong> is officially booked.
        {serviceTitle ? ` (${serviceTitle})` : ''}
      </motion.p>

      {isFirstSession && !isPaid && (
        <p className="inline-flex items-center rounded-full bg-lavender px-3 py-1 text-xs text-ink font-semibold mb-5">
          First session with this mentor — complimentary
        </p>
      )}

      {/* Session details card */}
      <div className="bg-ivory border border-warm-grey rounded-2xl p-5 text-left space-y-3.5 mb-5">
        <div className="flex items-start gap-3">
          <Calendar className="h-4 w-4 text-ink mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-[11px] uppercase tracking-wider text-secondary">Date</p>
            <p className="text-sm font-semibold text-ink">{formatDate(startAt)}</p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <Clock className="h-4 w-4 text-ink mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-[11px] uppercase tracking-wider text-secondary">Time</p>
            <p className="text-sm font-semibold text-ink">
              {formatTime(startAt)} – {formatTime(endAt)}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <Globe className="h-4 w-4 text-ink mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-[11px] uppercase tracking-wider text-secondary">Timezone</p>
            <p className="text-sm font-semibold text-ink">{formatTimezoneLabel(timezone)}</p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <IndianRupee className="h-4 w-4 text-ink mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-[11px] uppercase tracking-wider text-secondary">Amount</p>
            <p className="text-sm font-semibold text-ink">
              {displayPrice}
              {isPaid ? ' — Verified & Paid' : ''}
            </p>
          </div>
        </div>

        {notes && (
          <div className="pt-2 border-t border-warm-grey">
            <p className="text-[11px] uppercase tracking-wider text-secondary mb-1">Your goal</p>
            <p className="text-xs text-ink/85 leading-relaxed whitespace-pre-line">{notes}</p>
          </div>
        )}

        <div className="pt-2 border-t border-warm-grey grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
          <div className="flex items-center gap-1.5 text-ink">
            <span className={`h-2 w-2 rounded-full ${hasRealMeet ? 'bg-lime border border-ink/25' : 'bg-coral'}`} aria-hidden="true" />
            <span>{hasRealMeet ? 'Meeting link ready' : 'Meeting link pending'}</span>
          </div>
          <div className="flex items-center gap-1.5 text-ink">
            <span className={`h-2 w-2 rounded-full ${calendarStatus === 'created' ? 'bg-lime border border-ink/25' : 'bg-lavender-deep'}`} aria-hidden="true" />
            <span>{calendarStatus === 'created' ? 'Calendar invite sent' : 'Add to calendar below'}</span>
          </div>
          <div className="flex items-center gap-1.5 text-secondary sm:col-span-2">
            <span className={`h-2 w-2 rounded-full ${emailStatus === 'sent' ? 'bg-lime border border-ink/25' : 'bg-coral/70'}`} aria-hidden="true" />
            <span>{emailLabel}</span>
          </div>
        </div>
      </div>

      {/* Google Meet Status */}
      {hasRealMeet ? (
        <div className="space-y-2.5 mb-3">
          <a
            href={meetUrl!}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-ink w-full text-sm"
          >
            <VideoIcon className="h-4 w-4" aria-hidden="true" />
            Open Google Meet
          </a>
          <button
            type="button"
            onClick={() => void copyMeetLink()}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-full border border-warm-grey bg-ivory px-4 py-2 text-xs font-semibold text-ink hover:border-ink transition-colors cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
            {copied ? 'Meeting link copied' : 'Copy Meeting Link'}
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-lavender-deep/25 bg-lavender/35 px-4 py-3 text-xs text-ink mb-3 text-left leading-relaxed">
          <strong className="font-semibold">Your payment is confirmed.</strong> We&apos;re preparing your Google Meet link — do not pay again. You can safely close this page and check My Bookings.
        </div>
      )}

      {/* Add to Calendar Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-4">
        <a
          href={buildGoogleCalendarUrl(calendarEvent)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 rounded-full border border-warm-grey bg-white px-4 py-2.5 text-xs font-semibold text-ink hover:border-ink transition-colors"
        >
          <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
          Add to Calendar
        </a>
        <button
          type="button"
          onClick={() => downloadIcsFile(calendarEvent, `helpamart-${bookingId || 'session'}.ics`)}
          className="inline-flex items-center justify-center gap-1.5 rounded-full border border-warm-grey bg-white px-4 py-2.5 text-xs font-semibold text-ink hover:border-ink transition-colors cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Download .ics
        </button>
      </div>

      {/* Secondary Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => navigate('/dashboard/bookings')}
          className="btn-outline w-full text-xs !min-h-[42px]"
        >
          View My Bookings
        </button>
        <button
          type="button"
          onClick={() => navigate('/dashboard/bookings')}
          className="inline-flex items-center justify-center rounded-full bg-ivory border border-warm-grey px-4 py-2.5 text-xs font-semibold text-ink hover:border-ink transition-colors cursor-pointer"
        >
          Prepare for conversation
        </button>
      </div>
    </div>
  )
}
