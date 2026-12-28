import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Handshake, Loader2, X } from 'lucide-react'
import { submitAssistedOnboardingRequest } from '@/lib/studioApi'
import { ALL_MENTORSHIP_LANGUAGES } from '@/i18n/catalogue'

export interface AssistedOnboardingModalProps {
  open: boolean
  defaultName?: string
  defaultEmail?: string
  onClose: () => void
  onSwitchToExpress?: () => void
}

export function AssistedOnboardingModal({
  open,
  defaultName = '',
  defaultEmail = '',
  onClose,
  onSwitchToExpress,
}: AssistedOnboardingModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null)
  const firstInputRef = useRef<HTMLInputElement | null>(null)

  const [name, setName] = useState(defaultName)
  const [email, setEmail] = useState(defaultEmail)
  const [linkedinUrl, setLinkedinUrl] = useState('')
  const [expertise, setExpertise] = useState('')
  const [experienceSummary, setExperienceSummary] = useState('')
  const [preferredLanguage, setPreferredLanguage] = useState('English')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [confirmationRef, setConfirmationRef] = useState('')

  useEffect(() => {
    setName(prev => prev || defaultName)
    setEmail(prev => prev || defaultEmail)
  }, [defaultName, defaultEmail])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      requestAnimationFrame(() => firstInputRef.current?.focus())
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  function handleCancel(e: React.SyntheticEvent) {
    e.preventDefault()
    onClose()
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (name.trim().length < 2) {
      setError('Please enter your full name.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.')
      return
    }
    if (!expertise.trim()) {
      setError('Please share the primary area you would like to mentor on.')
      return
    }
    if (linkedinUrl.trim() && !linkedinUrl.trim().startsWith('https://')) {
      setError('LinkedIn or portfolio link must begin with https://')
      return
    }

    setSubmitting(true)
    try {
      const res = await submitAssistedOnboardingRequest({
        name: name.trim(),
        email: email.trim(),
        linkedinUrl: linkedinUrl.trim() || undefined,
        expertise: expertise.trim(),
        experienceSummary: experienceSummary.trim() || undefined,
        preferredLanguage,
        notes: notes.trim() || undefined,
      })
      setConfirmationRef(res.referenceId)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save request right now.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      onCancel={handleCancel}
      onClose={onClose}
      aria-labelledby="assisted-modal-title"
      className="m-auto w-[min(94vw,600px)] rounded-2xl border border-[#DCE1EC] bg-white p-0 text-[#151A24] shadow-2xl backdrop:bg-[#151A24]/55"
    >
      <div className="p-6 sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-[#EEF1F6] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E0F4EC] text-[#126B65]">
              <Handshake className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 id="assisted-modal-title" className="font-display text-lg font-semibold text-[#151A24]">
                Prefer a little help setting up?
              </h1>
              <p className="text-xs text-[#5C6678]">
                Our team prepares a private draft. Nothing goes live until you approve it.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close assisted onboarding dialog"
            className="flex h-9 w-9 items-center justify-center rounded-full text-[#5C6678] hover:bg-[#F3F5F8] hover:text-[#151A24]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {confirmationRef ? (
          <div className="py-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#E0F4EC] text-[#126B65]">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-xl font-semibold text-[#151A24]">
              Setup request received
            </h2>
            <p className="mt-2 text-sm text-[#4F596B]">
              Reference <strong className="text-[#151A24]">{confirmationRef}</strong>. We&apos;ll prepare your mentor draft and email a private, email-bound review link to{' '}
              <strong className="text-[#151A24]">{email}</strong>.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="min-h-11 rounded-full bg-[#172B4D] px-6 text-sm font-semibold text-white hover:bg-[#1E3A68]"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-[#364153]">
                Full name *
                <input
                  ref={firstInputRef}
                  type="text"
                  required
                  value={name}
                  onChange={e => {
                    setName(e.target.value)
                    if (error) setError('')
                  }}
                  placeholder="e.g. Meera Krishnan"
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-[#CBD3E1] bg-white px-3.5 text-base font-normal text-[#151A24] sm:text-sm"
                />
              </label>

              <label className="block text-xs font-semibold text-[#364153]">
                Email address *
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => {
                    setEmail(e.target.value)
                    if (error) setError('')
                  }}
                  placeholder="you@domain.com"
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-[#CBD3E1] bg-white px-3.5 text-base font-normal text-[#151A24] sm:text-sm"
                />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-[#364153]">
                Main area of expertise *
                <input
                  type="text"
                  required
                  value={expertise}
                  onChange={e => {
                    setExpertise(e.target.value)
                    if (error) setError('')
                  }}
                  placeholder="e.g. Product Management, Backend Engineering"
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-[#CBD3E1] bg-white px-3.5 text-base font-normal text-[#151A24] sm:text-sm"
                />
              </label>

              <label className="block text-xs font-semibold text-[#364153]">
                Preferred mentoring language
                <select
                  value={preferredLanguage}
                  onChange={e => setPreferredLanguage(e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-[#CBD3E1] bg-white px-3.5 text-base font-normal text-[#151A24] sm:text-sm"
                >
                  {ALL_MENTORSHIP_LANGUAGES.map(lang => (
                    <option key={lang.code} value={lang.english}>
                      {lang.english}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block text-xs font-semibold text-[#364153]">
              LinkedIn or portfolio link (optional)
              <input
                type="url"
                value={linkedinUrl}
                onChange={e => {
                  setLinkedinUrl(e.target.value)
                  if (error) setError('')
                }}
                placeholder="https://linkedin.com/in/..."
                className="mt-1.5 min-h-11 w-full rounded-xl border border-[#CBD3E1] bg-white px-3.5 text-base font-normal text-[#151A24] sm:text-sm"
              />
            </label>

            <label className="block text-xs font-semibold text-[#364153]">
              Brief background or what you want to help students with (optional)
              <textarea
                rows={3}
                value={experienceSummary}
                onChange={e => setExperienceSummary(e.target.value)}
                placeholder="Share your current role, years of work, or topics you enjoy guiding on."
                className="mt-1.5 w-full rounded-xl border border-[#CBD3E1] bg-white p-3.5 text-base font-normal text-[#151A24] sm:text-sm"
              />
            </label>

            <label className="block text-xs font-semibold text-[#364153]">
              Session ideas or timing preferences (optional)
              <input
                type="text"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="e.g. Weekend mornings, ₹299 for 30 min mock interviews"
                className="mt-1.5 min-h-11 w-full rounded-xl border border-[#CBD3E1] bg-white px-3.5 text-base font-normal text-[#151A24] sm:text-sm"
              />
            </label>

            {error && (
              <div role="alert" className="rounded-xl border border-[#F5C2C0] bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#991B1B]">
                {error}
                {onSwitchToExpress && error.toLowerCase().includes('migration') && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose()
                      onSwitchToExpress()
                    }}
                    className="ml-2 underline font-semibold"
                  >
                    Open 90s Express Onboarding instead
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#EEF1F6] pt-4">
              <button
                type="button"
                onClick={onClose}
                className="min-h-11 rounded-full border border-[#CBD3E1] px-5 text-sm font-medium text-[#364153] hover:bg-[#F7F9FC]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#172B4D] px-6 text-sm font-semibold text-white transition hover:bg-[#1E3A68] disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {submitting ? 'Sending...' : 'Request assisted setup'}
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  )
}
