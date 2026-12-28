import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CheckCircle2, Loader2, Lock, MailCheck, Send } from 'lucide-react'
import { actOnMentorInvite, fetchMentorInvite } from '@/lib/studioApi'
import { formatInr } from '@/lib/revenue'

interface InviteClaimViewProps {
  token: string
  userEmail: string | null
  onClaimComplete: () => void
}

export function InviteClaimView({ token, userEmail, onClaimComplete }: InviteClaimViewProps) {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [inviteInfo, setInviteInfo] = useState<{
    id: string
    recipientName: string
    maskedEmail: string
    status: string
    expiresAt: string
    signedIn: boolean
    emailMatched: boolean
    preparedDraft: Record<string, unknown> | null
  } | null>(null)

  const [name, setName] = useState('')
  const [role, setRole] = useState('')
  const [intro, setIntro] = useState('')
  const [serviceTitle, setServiceTitle] = useState('')
  const [servicePriceInr, setServicePriceInr] = useState('299')
  const [requestNote, setRequestNote] = useState('')
  const [showChangesBox, setShowChangesBox] = useState(false)
  const [busy, setBusy] = useState(false)
  const [doneMsg, setDoneMsg] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    fetchMentorInvite(token)
      .then(data => {
        if (!active) return
        setInviteInfo(data)
        const d = data.preparedDraft
        if (d) {
          setName(String(d.name || data.recipientName || ''))
          setRole(String(d.role || ''))
          setIntro(String(d.intro || ''))
          const svc = (d.service && typeof d.service === 'object' ? d.service : {}) as Record<string, unknown>
          setServiceTitle(String(svc.title || '1:1 Guidance Session'))
          setServicePriceInr(String(Math.round(Number(svc.priceCents || 29900) / 100)))
        }
      })
      .catch(err => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load invitation.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [token, userEmail])

  async function submitAction(action: 'accept_and_submit' | 'save_draft' | 'request_changes') {
    setBusy(true)
    setError('')
    try {
      const priceCents = Math.max(4900, Math.round(Number(servicePriceInr || 299) * 100))
      const baseDraft = (inviteInfo?.preparedDraft || {}) as Record<string, unknown>
      const baseSvc = (baseDraft.service && typeof baseDraft.service === 'object' ? baseDraft.service : {}) as Record<string, unknown>

      if (action === 'request_changes') {
        await actOnMentorInvite({ token, action, note: requestNote })
        setDoneMsg('We let our team know which updates you would like before submission.')
        return
      }

      await actOnMentorInvite({
        token,
        action,
        draft: {
          ...baseDraft,
          name: name.trim(),
          role: role.trim(),
          intro: intro.trim(),
          service: {
            ...baseSvc,
            title: serviceTitle.trim() || '1:1 Guidance Session',
            priceCents,
          },
        },
      })
      onClaimComplete()
      if (action === 'accept_and_submit') {
        setDoneMsg('Your mentor profile draft has been submitted for final activation.')
        setTimeout(() => navigate('/mentor-dashboard'), 1200)
      } else {
        setDoneMsg('Saved to your account draft. Opening Mentor Studio...')
        setTimeout(() => navigate('/mentor-dashboard'), 1000)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="invite-claim-heading" className="border-b border-[#DCE1EC] bg-[#EEF4FC] py-10">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-[#CED9EC] bg-white p-6 shadow-sm sm:p-8">
          {loading ? (
            <div className="flex items-center gap-3 text-sm text-[#4F596B]">
              <Loader2 className="h-5 w-5 animate-spin text-[#172B4D]" aria-hidden="true" />
              Checking your private mentor invitation link...
            </div>
          ) : error && !inviteInfo ? (
            <div role="alert" className="space-y-3">
              <p className="font-display text-lg font-semibold text-[#151A24]">Invitation unavailable</p>
              <p className="text-sm text-[#991B1B]">{error}</p>
              <Link
                to="/become-a-mentor"
                className="inline-flex min-h-10 items-center rounded-full bg-[#172B4D] px-5 text-xs font-semibold text-white"
              >
                Create your mentor profile directly
              </Link>
            </div>
          ) : doneMsg ? (
            <div className="py-4 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[#126B65]" aria-hidden="true" />
              <h1 id="invite-claim-heading" className="mt-3 font-display text-xl font-semibold text-[#151A24]">
                {doneMsg}
              </h1>
            </div>
          ) : inviteInfo && !inviteInfo.emailMatched ? (
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#E7EFFC] px-3 py-1 text-xs font-semibold text-[#172B4D]">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Private email-bound invitation
              </div>
              <h1 id="invite-claim-heading" className="font-display text-2xl font-semibold text-[#151A24]">
                A Helpamart profile draft is waiting for {inviteInfo.recipientName}
              </h1>
              <p className="text-sm text-[#4F596B]">
                For security, prepared drafts can only be viewed and approved by the person matching{' '}
                <strong className="text-[#151A24]">{inviteInfo.maskedEmail}</strong>.
                {userEmail ? ` You are currently signed in as ${userEmail}.` : ''}
              </p>
              <Link
                to={`/login?next=${encodeURIComponent('/become-a-mentor?invite=' + token)}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#172B4D] px-6 text-sm font-semibold text-white hover:bg-[#1E3A68]"
              >
                <MailCheck className="h-4 w-4" aria-hidden="true" />
                Sign in with {inviteInfo.maskedEmail} to review
              </Link>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E0F4EC] px-3 py-1 text-xs font-semibold text-[#126B65]">
                  Prepared for you · Expires {inviteInfo ? new Date(inviteInfo.expiresAt).toLocaleDateString('en-IN') : ''}
                </span>
                <h1 id="invite-claim-heading" className="mt-3 font-display text-2xl font-semibold text-[#151A24]">
                  Your HELPamart profile is ready to review.
                </h1>
                <p className="mt-1.5 text-sm text-[#4F596B]">
                  Adjust any detail below before submitting. Nothing becomes publicly visible until you confirm and our team finishes final verification.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-[#364153]">
                  Display name
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-[#CBD3E1] px-3.5 text-sm text-[#151A24]"
                  />
                </label>
                <label className="block text-xs font-semibold text-[#364153]">
                  Role / Headline
                  <input
                    type="text"
                    value={role}
                    onChange={e => setRole(e.target.value)}
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-[#CBD3E1] px-3.5 text-sm text-[#151A24]"
                  />
                </label>
              </div>

              <label className="block text-xs font-semibold text-[#364153]">
                Short intro shown to learners
                <textarea
                  rows={3}
                  value={intro}
                  onChange={e => setIntro(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#CBD3E1] p-3.5 text-sm text-[#151A24]"
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
                <label className="block text-xs font-semibold text-[#364153]">
                  Starter session title
                  <input
                    type="text"
                    value={serviceTitle}
                    onChange={e => setServiceTitle(e.target.value)}
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-[#CBD3E1] px-3.5 text-sm text-[#151A24]"
                  />
                </label>
                <label className="block text-xs font-semibold text-[#364153]">
                  Price (INR, min ₹49)
                  <input
                    type="number"
                    min={49}
                    max={50000}
                    value={servicePriceInr}
                    onChange={e => setServicePriceInr(e.target.value)}
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-[#CBD3E1] px-3.5 text-sm text-[#151A24]"
                  />
                </label>
              </div>
              <p className="text-xs text-[#5C6678]">
                Mentor share at {formatInr(Math.max(49, Number(servicePriceInr || 299)) * 100)}: 70% ({formatInr(Math.round(Math.max(49, Number(servicePriceInr || 299)) * 70))}) · Helpamart share: 30%.
              </p>

              {error && (
                <p role="alert" className="rounded-xl bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#991B1B]">
                  {error}
                </p>
              )}

              {showChangesBox && (
                <div className="rounded-xl border border-[#DCE1EC] bg-[#F8FAFC] p-4 space-y-3">
                  <label className="block text-xs font-semibold text-[#364153]">
                    What would you like our team to revise?
                    <textarea
                      rows={2}
                      value={requestNote}
                      onChange={e => setRequestNote(e.target.value)}
                      placeholder="e.g. Change my role title and adjust evening timings..."
                      className="mt-1.5 w-full rounded-xl border border-[#CBD3E1] bg-white p-3 text-sm"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={busy || requestNote.trim().length < 5}
                    onClick={() => submitAction('request_changes')}
                    className="min-h-10 rounded-full bg-[#151A24] px-4 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    Send edit request
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 border-t border-[#EEF1F6] pt-4">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => submitAction('accept_and_submit')}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#172B4D] px-6 text-sm font-semibold text-white hover:bg-[#1E3A68] disabled:opacity-60"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
                  Accept &amp; submit for activation
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => submitAction('save_draft')}
                  className="min-h-11 rounded-full border border-[#CBD3E1] px-5 text-sm font-medium text-[#151A24] hover:bg-[#F7F9FC]"
                >
                  Save draft &amp; edit later
                </button>
                <button
                  type="button"
                  onClick={() => setShowChangesBox(v => !v)}
                  className="text-xs font-medium text-[#5C6678] underline hover:text-[#151A24]"
                >
                  {showChangesBox ? 'Hide change note' : 'Request changes'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
