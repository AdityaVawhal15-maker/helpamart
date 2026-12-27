/**
 * BookingSuccessDisplay — Premium Editorial Digital Session Pass
 *
 * Renders an authentic confirmation invitation with Helpamart branding, mentor photo,
 * dotted ticket divider, verified payment status, honest Google Meet status (never fabricates
 * URLs), copy link, Google Calendar + .ics export, and downloadable printable receipt.
 */

import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  CalendarPlus,
  Check,
  Copy,
  Download,
  FileText,
  VideoIcon,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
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
  mentorPhoto?: string | null
  mentorVerified?: boolean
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
  sessionLanguage?: string | null
  calendarStatus?: string | null
  emailStatus?: 'queued' | 'pending' | 'sent' | 'delayed'
}

function formatPrice(cents: number, curr = 'INR') {
  if (cents === 0) return 'Complimentary'
  const amount = cents / 100
  const hasDecimals = cents % 100 !== 0
  if (curr === 'INR') {
    return `₹${new Intl.NumberFormat('en-IN', {
      minimumFractionDigits: hasDecimals ? 2 : 0,
      maximumFractionDigits: hasDecimals ? 2 : 0,
    }).format(amount)}`
  }
  return `${curr} ${amount.toFixed(hasDecimals ? 2 : 0)}`
}

export default function BookingSuccessDisplay({
  bookingId,
  mentorName,
  mentorPhoto,
  mentorVerified,
  serviceTitle,
  studentName,
  startAt,
  endAt,
  timezone,
  meetUrl,
  priceCents,
  currency,
  notes,
  sessionLanguage,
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
  const shortRef = bookingId ? `HM-${bookingId.slice(0, 8).toUpperCase()}` : 'HM-BOOKING'
  const durationMinutes = Math.max(
    1,
    Math.round((Date.parse(endAt) - Date.parse(startAt)) / 60000),
  )

  const calendarEvent = {
    id: bookingId,
    title: `Helpamart | 1:1 Mentorship with ${mentorName}`,
    description: serviceTitle ? `Session: ${serviceTitle}` : undefined,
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
      hour12: true,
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

  function downloadReceipt() {
    const safe = (v: string) =>
      v.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Receipt ${safe(shortRef)}</title>
<style>body{font-family:Inter,-apple-system,sans-serif;background:#F8F7F2;color:#191B18;padding:40px}
.card{max-width:520px;margin:0 auto;background:#fff;border:1px solid #E5E2D9;border-radius:16px;padding:32px}
h1{font-size:22px;margin:0 0 4px}.meta{font-size:12px;color:#60665F;margin:0 0 24px}
table{width:100%;border-collapse:collapse;font-size:14px}td{padding:10px 0;border-bottom:1px solid #EEECE5}
td:last-child{text-align:right;font-weight:600}.total td{border-bottom:0;font-size:16px;padding-top:16px}</style></head>
<body><div class="card"><h1>Helpamart Payment Receipt</h1>
<p class="meta">Booking Reference: ${safe(shortRef)} · ${safe(formatTimezoneLabel(timezone))}</p>
<table>
<tr><td>Mentor</td><td>${safe(mentorName)}</td></tr>
<tr><td>Session</td><td>${safe(serviceTitle || '1:1 Mentorship')} (${durationMinutes} min)</td></tr>
<tr><td>Date</td><td>${safe(formatDate(startAt))}</td></tr>
<tr><td>Time</td><td>${safe(formatTime(startAt))} – ${safe(formatTime(endAt))}</td></tr>
<tr><td>Status</td><td>${isPaid ? 'Paid &amp; Verified' : 'Confirmed'}</td></tr>
<tr class="total"><td>Total Amount</td><td>${safe(displayPrice)}</td></tr>
</table>
<p style="margin-top:24px;font-size:12px;color:#60665F">Official support: hello@helpamart.com · https://helpamart.com</p>
</div></body></html>`
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `helpamart-receipt-${shortRef}.html`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="relative z-10 text-left">
      {/* Pass header with Helpamart monogram + animated check */}
      <div className="flex items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#191B18] font-display text-[11px] font-extrabold text-[#C8EF83]">
            HM
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#263D31]">
            Session Pass
          </span>
        </div>
        {countdown && (
          <span className="rounded-full bg-[#EAE7F8] px-3 py-1 text-[11px] font-semibold text-[#191B18]">
            {countdown}
          </span>
        )}
      </div>

      {/* Confirmation hero */}
      <div className="flex items-start gap-4">
        <motion.div
          initial={reduce ? false : { scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#C8EF83] border border-[#263D31]/15"
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
            <motion.path
              d="M5 12.5 L10 17.5 L19 7"
              fill="none"
              stroke="#191B18"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={reduce ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ delay: 0.15, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            />
          </svg>
        </motion.div>
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[#191B18] leading-tight">
            Congratulations, you&apos;re booked!
          </h1>
          <p className="mt-1 text-sm text-[#60665F] leading-relaxed">
            {hasRealMeet && calendarStatus === 'created'
              ? 'Your next step starts with a conversation. Your invite is on the calendar.'
              : 'Your next step starts with a conversation.'}
          </p>
        </div>
      </div>

      {/* Dotted ticket divider */}
      <div className="my-6 border-t border-dashed border-[#191B18]/18" aria-hidden="true" />

      {/* Mentor row */}
      <div className="flex items-center gap-3.5 mb-5">
        {mentorPhoto ? (
          <img
            src={mentorPhoto}
            alt={mentorName}
            className="h-12 w-12 rounded-2xl object-cover object-top border border-[#191B18]/10 shrink-0"
          />
        ) : (
          <div className="h-12 w-12 rounded-2xl bg-[#EAE7F8] flex items-center justify-center font-display font-bold text-lg text-[#191B18] shrink-0">
            {mentorName.slice(0, 1)}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-display font-bold text-base text-[#191B18] truncate">{mentorName}</p>
            {mentorVerified && (
              <span className="rounded-full bg-[#C8EF83] border border-[#263D31]/15 px-2 py-0.5 text-[10px] font-bold text-[#191B18]">
                Verified
              </span>
            )}
          </div>
          <p className="text-xs text-[#60665F] truncate">{serviceTitle || '1:1 Mentorship Session'}</p>
        </div>
        <span className="font-mono text-[11px] font-semibold text-[#263D31] bg-[#F8F7F2] border border-[#191B18]/10 rounded-lg px-2.5 py-1 shrink-0">
          {shortRef}
        </span>
      </div>

      {/* Structured schedule grid */}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5 rounded-2xl bg-[#F8F7F2] border border-[#191B18]/8 p-4 text-sm mb-5">
        <div>
          <dt className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#60665F]">Date</dt>
          <dd className="mt-0.5 font-semibold text-[#191B18]">{formatDate(startAt)}</dd>
        </div>
        <div>
          <dt className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#60665F]">Time</dt>
          <dd className="mt-0.5 font-semibold text-[#191B18]">
            {formatTime(startAt)} – {formatTime(endAt)}
          </dd>
        </div>
        <div>
          <dt className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#60665F]">Duration · Zone</dt>
          <dd className="mt-0.5 text-xs font-medium text-[#191B18]">
            {durationMinutes} min · {formatTimezoneLabel(timezone)}
          </dd>
        </div>
        <div>
          <dt className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#60665F]">Payment</dt>
          <dd className="mt-0.5 text-xs font-semibold text-[#217A50]">
            {displayPrice}{isPaid ? ' · Paid & verified' : ''}
          </dd>
        </div>
        {(firstName || sessionLanguage) && (
          <>
            {firstName && (
              <div>
                <dt className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#60665F]">Learner</dt>
                <dd className="mt-0.5 text-xs font-semibold text-[#191B18]">{studentName || firstName}</dd>
              </div>
            )}
            {sessionLanguage && (
              <div>
                <dt className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#60665F]">Language</dt>
                <dd className="mt-0.5 text-xs font-semibold text-[#191B18]">{sessionLanguage}</dd>
              </div>
            )}
          </>
        )}
        {notes && (
          <div className="col-span-2 pt-2 border-t border-[#191B18]/8">
            <dt className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#60665F]">Your agenda</dt>
            <dd className="mt-0.5 text-xs text-[#191B18]/85 whitespace-pre-line">{notes}</dd>
          </div>
        )}
      </dl>

      {/* Primary Meet action or truthful pending recovery notice */}
      {hasRealMeet ? (
        <div className="space-y-2.5 mb-4">
          <a
            href={meetUrl!}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-ink w-full text-sm !bg-[#191B18] hover:!bg-[#263D31]"
          >
            <VideoIcon className="h-4 w-4 text-[#C8EF83]" aria-hidden="true" />
            Join Google Meet →
          </a>
          <button
            type="button"
            onClick={() => void copyMeetLink()}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-full border border-[#191B18]/14 bg-white px-4 py-2 text-xs font-semibold text-[#191B18] hover:border-[#191B18] transition-colors cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#217A50]" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
            {copied ? 'Meeting link copied' : 'Copy Meeting Link'}
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#263D31]/16 bg-[#EAE7F8]/55 px-4 py-3.5 text-xs text-[#191B18] mb-4 leading-relaxed">
          <p className="font-semibold text-[#263D31]">Payment successful! Your session is secured.</p>
          <p className="mt-1">
            We&apos;re preparing your Google Meet link. You won&apos;t need to pay again.
          </p>
        </div>
      )}

      {/* Calendar + Receipt utility row */}
      <div className="flex flex-wrap items-center justify-center gap-2 mb-4">
        <a
          href={buildGoogleCalendarUrl(calendarEvent)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 min-w-[138px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#191B18]/14 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#191B18] hover:border-[#191B18] transition-colors"
        >
          <CalendarPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Add to Calendar
        </a>
        <button
          type="button"
          onClick={() => downloadIcsFile(calendarEvent, `helpamart-${shortRef}.ics`)}
          className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#191B18]/14 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#191B18] hover:border-[#191B18] transition-colors cursor-pointer"
        >
          <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          .ics file
        </button>
        <button
          type="button"
          onClick={downloadReceipt}
          className="flex-1 min-w-[138px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#191B18]/14 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#191B18] hover:border-[#191B18] transition-colors cursor-pointer"
        >
          <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Download Receipt
        </button>
      </div>

      {/* Status footer strip */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#60665F] pb-4 border-b border-[#191B18]/10">
        <span>{calendarStatus === 'created' ? 'Calendar invite sent' : 'Use Add to Calendar above'}</span>
        <span>·</span>
        <span>{emailStatus === 'sent' ? 'Confirmation email sent' : 'Email confirmation queued'}</span>
      </div>

      {/* Bottom navigation actions */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/dashboard/bookings')}
          className="btn-outline text-xs !min-h-[42px]"
        >
          View My Bookings
        </button>
        <Link to="/contact" className="text-xs font-semibold text-[#263D31] hover:underline">
          Contact support
        </Link>
      </div>
    </div>
  )
}
