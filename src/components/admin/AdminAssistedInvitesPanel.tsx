import { useEffect, useState } from 'react'
import { Check, Copy, Handshake, Loader2, MailPlus, Send, Trash2 } from 'lucide-react'
import { fetchAdminInvites, postAdminInviteAction } from '@/lib/studioApi'
import { CATEGORIES } from '@/data/taxonomy'
import { useToast } from '@/components/ui/Toast'

export function AdminAssistedInvitesPanel() {
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [migrationPending, setMigrationPending] = useState(false)
  const [requests, setRequests] = useState<Array<Record<string, unknown>>>([])
  const [invitations, setInvitations] = useState<Array<Record<string, unknown>>>([])

  // Invite composer
  const [assistedRequestId, setAssistedRequestId] = useState<string>('')
  const [recipientName, setRecipientName] = useState('')
  const [recipientEmail, setRecipientEmail] = useState('')
  const [role, setRole] = useState('')
  const [category, setCategory] = useState('Career guidance')
  const [intro, setIntro] = useState('')
  const [serviceTitle, setServiceTitle] = useState('1:1 Guidance Session')
  const [priceInr, setPriceInr] = useState('299')
  const [sending, setSending] = useState(false)
  const [lastCreatedUrl, setLastCreatedUrl] = useState('')
  const [copied, setCopied] = useState(false)

  async function reload() {
    setLoading(true)
    try {
      const data = await fetchAdminInvites()
      setMigrationPending(data.migrationPending)
      setRequests(data.assistedRequests || [])
      setInvitations(data.invitations || [])
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to load invitations.', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void reload()
  }, [])

  function prefillFromRequest(reqRow: Record<string, unknown>) {
    setAssistedRequestId(String(reqRow.id || ''))
    setRecipientName(String(reqRow.name || ''))
    setRecipientEmail(String(reqRow.email || ''))
    const expertise = String(reqRow.expertise || '')
    setRole(expertise || 'Domain Mentor')
    setIntro(String(reqRow.experience_summary || `Experienced mentor specializing in ${expertise}.`).slice(0, 300))
    toast(`Loaded ${String(reqRow.name)} into draft invite builder.`, 'info')
  }

  async function createInvitation(e: React.FormEvent) {
    e.preventDefault()
    setSending(true)
    setLastCreatedUrl('')
    try {
      const priceCents = Math.max(4900, Math.round(Number(priceInr || 299) * 100))
      const res = await postAdminInviteAction({
        action: 'create_invitation',
        assistedRequestId: assistedRequestId || null,
        recipientName: recipientName.trim(),
        recipientEmail: recipientEmail.trim(),
        preparedDraft: {
          name: recipientName.trim(),
          role: role.trim(),
          intro: intro.trim(),
          categories: [category],
          languages: ['English'],
          service: {
            title: serviceTitle.trim() || '1:1 Guidance Session',
            durationMinutes: 30,
            priceCents,
          },
        },
      })
      setLastCreatedUrl(String(res.inviteUrl || ''))
      setRecipientName('')
      setRecipientEmail('')
      setRole('')
      setIntro('')
      setAssistedRequestId('')
      toast(res.emailSent ? 'Invitation created and emailed cleanly.' : 'Invitation created (email paused/queued).', 'success')
      await reload()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to create invitation.', 'error')
    } finally {
      setSending(false)
    }
  }

  async function updateRequestStatus(requestId: string, status: string) {
    await postAdminInviteAction({ action: 'update_assisted_status', requestId, status })
    await reload()
  }

  async function revokeInvitation(invitationId: string) {
    await postAdminInviteAction({ action: 'revoke_invitation', invitationId })
    toast('Invitation revoked.', 'info')
    await reload()
  }

  return (
    <div className="space-y-6">
      {migrationPending && (
        <div className="rounded-2xl border border-[#F3D19E] bg-[#FFFBEB] p-4 text-xs text-[#92400E]">
          <strong>Database migration required:</strong> Approve and apply{' '}
          <code>supabase/migrations/20261229000000_helpamart_mentor_studio.sql</code> before persisting assisted onboarding requests and mentor invitations in production.
        </div>
      )}

      {/* Composer Card */}
      <form onSubmit={createInvitation} className="rounded-2xl border border-[#E2E6EF] bg-white p-6 space-y-4">
        <div className="flex items-center gap-2 font-display text-lg font-semibold text-[#151A24]">
          <MailPlus className="h-5 w-5 text-[#126B65]" />
          Create Email-Bound Mentor Invitation
        </div>
        <p className="text-xs text-[#5C6678]">
          Prepares a private draft locked strictly to the recipient&apos;s email and expires in 14 days. The mentor reviews and chooses when to submit.
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-[#364153]">
            Mentor full name *
            <input type="text" required value={recipientName} onChange={e => setRecipientName(e.target.value)} className="mt-1 min-h-10 w-full rounded-xl border border-[#CBD3E1] px-3 text-xs" />
          </label>
          <label className="block text-xs font-semibold text-[#364153]">
            Exact invited email *
            <input type="email" required value={recipientEmail} onChange={e => setRecipientEmail(e.target.value)} className="mt-1 min-h-10 w-full rounded-xl border border-[#CBD3E1] px-3 text-xs" />
          </label>
          <label className="block text-xs font-semibold text-[#364153]">
            Prepared headline / role *
            <input type="text" required value={role} onChange={e => setRole(e.target.value)} placeholder="e.g. Staff ML Engineer" className="mt-1 min-h-10 w-full rounded-xl border border-[#CBD3E1] px-3 text-xs" />
          </label>
          <label className="block text-xs font-semibold text-[#364153]">
            Primary category
            <select value={category} onChange={e => setCategory(e.target.value)} className="mt-1 min-h-10 w-full rounded-xl border border-[#CBD3E1] bg-white px-3 text-xs">
              {CATEGORIES.filter(c => c !== 'All').map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
        </div>

        <label className="block text-xs font-semibold text-[#364153]">
          Prepared intro sentence
          <textarea rows={2} value={intro} onChange={e => setIntro(e.target.value)} className="mt-1 w-full rounded-xl border border-[#CBD3E1] p-3 text-xs" />
        </label>

        <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
          <label className="block text-xs font-semibold text-[#364153]">
            Suggested starter session title
            <input type="text" value={serviceTitle} onChange={e => setServiceTitle(e.target.value)} className="mt-1 min-h-10 w-full rounded-xl border border-[#CBD3E1] px-3 text-xs" />
          </label>
          <label className="block text-xs font-semibold text-[#364153]">
            Suggested fee (INR, min ₹49)
            <input type="number" min={49} max={50000} value={priceInr} onChange={e => setPriceInr(e.target.value)} className="mt-1 min-h-10 w-full rounded-xl border border-[#CBD3E1] px-3 text-xs" />
          </label>
        </div>

        <button
          type="submit"
          disabled={sending}
          className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#172B4D] px-6 text-xs font-semibold text-white hover:bg-[#1E3A68]"
        >
          {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          Generate &amp; Send Private Invitation
        </button>

        {lastCreatedUrl && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#E0F4EC] p-3 text-xs text-[#0E554F]">
            <span className="truncate font-mono">{lastCreatedUrl}</span>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(lastCreatedUrl)
                setCopied(true)
                setTimeout(() => setCopied(false), 1800)
              }}
              className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 font-semibold"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy private link'}
            </button>
          </div>
        )}
      </form>

      {/* Assisted Onboarding Intake Queue */}
      <section className="rounded-2xl border border-[#E2E6EF] bg-white p-6 space-y-4">
        <div className="flex items-center gap-2 font-display text-base font-semibold text-[#151A24]">
          <Handshake className="h-4 w-4 text-[#172B4D]" />
          Assisted Onboarding Requests ({requests.length})
        </div>

        {loading ? (
          <p className="text-xs text-[#5C6678]">Loading requests...</p>
        ) : requests.length === 0 ? (
          <p className="text-xs text-[#5C6678]">No assisted setup requests yet.</p>
        ) : (
          <div className="space-y-3">
            {requests.map(r => (
              <div key={String(r.id)} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E8EF] bg-[#FAF8F5] p-4 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-[#151A24]">{String(r.name)} · {String(r.email)}</p>
                  <p className="text-[#4F596B]">Expertise: {String(r.expertise)} · Status: <strong>{String(r.status)}</strong></p>
                  {r.linkedin_url ? (
                    <a href={String(r.linkedin_url)} target="_blank" rel="noreferrer" className="text-[#172B4D] underline">
                      LinkedIn profile
                    </a>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => prefillFromRequest(r)}
                    className="rounded-full bg-[#172B4D] px-3.5 py-1.5 font-semibold text-white"
                  >
                    Draft &amp; Invite
                  </button>
                  {r.status !== 'archived' && (
                    <button
                      type="button"
                      onClick={() => updateRequestStatus(String(r.id), 'archived')}
                      className="rounded-full border border-[#CBD3E1] bg-white px-3 py-1.5"
                    >
                      Archive
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Invitations Tracker */}
      <section className="rounded-2xl border border-[#E2E6EF] bg-white p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-[#151A24]">Sent Profile Invitations ({invitations.length})</h2>
        {invitations.length === 0 ? (
          <p className="text-xs text-[#5C6678]">No invitations sent yet.</p>
        ) : (
          <div className="space-y-2.5">
            {invitations.map(inv => (
              <div key={String(inv.id)} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E8EF] p-4 text-xs">
                <div>
                  <p className="font-semibold text-[#151A24]">{String(inv.recipient_name)} ({String(inv.recipient_email)})</p>
                  <p className="text-[#5C6678]">
                    Status: <strong className="uppercase">{String(inv.status)}</strong> · Expires{' '}
                    {new Date(String(inv.expires_at)).toLocaleDateString('en-IN')}
                  </p>
                  {inv.change_request_note ? (
                    <p className="mt-1 text-[#92400E]">Requested change: {String(inv.change_request_note)}</p>
                  ) : null}
                </div>
                {['pending', 'claimed', 'changes_requested'].includes(String(inv.status)) && (
                  <button
                    type="button"
                    onClick={() => revokeInvitation(String(inv.id))}
                    className="inline-flex items-center gap-1 rounded-full border border-[#F5C2C0] px-3 py-1.5 font-semibold text-[#991B1B]"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
