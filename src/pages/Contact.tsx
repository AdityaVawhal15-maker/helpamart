import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Mail, MessageSquare, ShieldQuestion } from 'lucide-react'

const TOPICS = [
  'Finding a mentor',
  'Becoming a mentor',
  'Udaan 30 program',
  'Booking & payments',
  'Partnerships & institutions',
  'Other',
]

export default function Contact() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [topic, setTopic] = useState(TOPICS[0])
  const [message, setMessage] = useState('')
  const [companyWebsite, setCompanyWebsite] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submittedRef, setSubmittedRef] = useState<string | null>(null)
  const [submittedDelayed, setSubmittedDelayed] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      setError('Please enter your name so we know how to address you.')
      return
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.')
      return
    }
    if (message.trim().length < 10) {
      setError('Please share a few words about how we can help (at least 10 characters).')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          topic,
          message: message.trim(),
          companyWebsite,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.saved) {
        setError(data.error || 'Could not send your message right now. Please email hello@helpamart.com.')
        return
      }
      setSubmittedRef(data.referenceId || 'HM-MSG')
      setSubmittedDelayed(Boolean(data.queued) && !data.emailSent)
    } catch {
      setError('Network error while sending your message. Please retry or email hello@helpamart.com.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main id="main-content" className="min-h-screen bg-ivory pt-10 sm:pt-14 pb-24">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Left Editorial Column */}
          <div className="lg:col-span-5 space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-lavender px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-ink">
              Contact Helpamart
            </span>
            <h1 className="text-editorial-lg text-ink">
              Questions, ideas, or feedback — we&apos;re listening.
            </h1>
            <p className="text-base text-secondary leading-relaxed">
              Reach out for support with mentor bookings, mentor onboarding, Udaan 30 tracks, or
              collaborations. We aim to keep every interaction clear and human.
            </p>

            <div className="space-y-4 pt-2">
              <div className="bg-white border border-warm-grey rounded-2xl p-5 flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-ivory flex items-center justify-center shrink-0 text-ink">
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">Direct email</p>
                  <p className="text-sm text-secondary mt-0.5">
                    <a href="mailto:hello@helpamart.com" className="underline underline-offset-4 hover:text-ink">
                      hello@helpamart.com
                    </a>
                  </p>
                </div>
              </div>

              <div className="bg-white border border-warm-grey rounded-2xl p-5 flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-ivory flex items-center justify-center shrink-0 text-ink">
                  <ShieldQuestion className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">Looking for quick answers?</p>
                  <p className="text-sm text-secondary mt-0.5 mb-2">
                    Explore common questions on sessions, pricing, and mentor onboarding.
                  </p>
                  <Link
                    to="/help"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink underline underline-offset-4 hover:text-lavender-deep"
                  >
                    Visit Help &amp; Support
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Right Form Surface */}
          <div className="lg:col-span-7 bg-white border border-warm-grey rounded-3xl p-6 sm:p-10 shadow-[var(--shadow-soft)]">
            {submittedRef ? (
              <div className="py-8 text-center space-y-5" role="status" aria-live="polite">
                <div className="w-14 h-14 rounded-2xl bg-lime text-ink flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h2 className="text-display-md text-ink">
                  {submittedDelayed ? 'Enquiry saved' : 'Message received'}
                </h2>
                <p className="text-sm sm:text-base text-secondary max-w-md mx-auto leading-relaxed">
                  Thank you, <span className="font-semibold text-ink">{name}</span>. Your note
                  regarding <span className="font-semibold text-ink">{topic}</span> has been{' '}
                  {submittedDelayed
                    ? 'saved securely (email confirmation may be delayed)'
                    : 'saved securely and queued for our team'}{' '}
                  (reference{' '}
                  <span className="font-mono font-semibold text-ink">{submittedRef}</span>). For
                  follow-ups, email{' '}
                  <a
                    href="mailto:hello@helpamart.com"
                    className="font-semibold text-ink underline underline-offset-4"
                  >
                    hello@helpamart.com
                  </a>
                  .
                </p>
                <div className="pt-2 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSubmittedRef(null)
                      setSubmittedDelayed(false)
                      setMessage('')
                    }}
                    className="btn-outline"
                  >
                    Send another note
                  </button>
                  <Link to="/find-mentor" className="btn-ink">
                    Explore Mentors
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-5">
                <div className="visually-hidden" aria-hidden="true">
                  <label htmlFor="contact-website-hp">Leave blank</label>
                  <input
                    id="contact-website-hp"
                    name="companyWebsite"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={companyWebsite}
                    onChange={(e) => setCompanyWebsite(e.target.value)}
                  />
                </div>
                <div className="flex items-center gap-2.5 mb-2">
                  <MessageSquare className="w-5 h-5 text-ink" />
                  <h2 className="text-card-title text-ink">Send us a note</h2>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-2xl bg-coral/15 border border-coral px-4 py-3 text-sm font-medium text-ink"
                  >
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="contact-name" className="field-label">
                      Your name
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Aarav Kulkarni"
                      autoComplete="name"
                      className="field-input"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-email" className="field-label">
                      Email address
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      className="field-input"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-topic" className="field-label">
                    Topic
                  </label>
                  <select
                    id="contact-topic"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className="field-input"
                  >
                    {TOPICS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="contact-message" className="field-label">
                    How can we help?
                  </label>
                  <textarea
                    id="contact-message"
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Share the details of your question or request..."
                    className="field-input py-3 resize-y min-h-[140px]"
                    required
                  />
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                  <p className="text-xs text-secondary">
                    No automated spam. Real replies from the Helpamart team.
                  </p>
                  <button type="submit" disabled={submitting} className="btn-ink disabled:opacity-60">
                    {submitting ? 'Sending…' : 'Send message'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </main>
  )
}
