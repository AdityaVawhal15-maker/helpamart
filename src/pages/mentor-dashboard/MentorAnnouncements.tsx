import { useEffect, useState } from 'react'
import { Megaphone, Save } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { MentorStudioLayout } from '@/components/studio/MentorStudioLayout'
import {
  fetchMentorStudioSummary,
  loadLocalStudioSettings,
  saveMentorStudioSettings,
  type MentorStudioSettings,
} from '@/lib/studioApi'
import { useToast } from '@/components/ui/Toast'

export default function MentorAnnouncements() {
  const { mentor } = useAuth()
  const { toast } = useToast()

  const [settings, setSettings] = useState<MentorStudioSettings | null>(null)
  const [enabled, setEnabled] = useState(false)
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [ctaLabel, setCtaLabel] = useState('')
  const [ctaUrl, setCtaUrl] = useState('')
  const [startAt, setStartAt] = useState('')
  const [endAt, setEndAt] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!mentor?.id) return
    const local = loadLocalStudioSettings(mentor.id)
    void fetchMentorStudioSummary()
      .then(res => {
        const s = res.settingsPending && local ? ({ ...res.settings, ...local } as MentorStudioSettings) : res.settings
        setSettings(s)
        setEnabled(Boolean(s.announcement?.enabled))
        setTitle(s.announcement?.title || '')
        setMessage(s.announcement?.message || '')
        setCtaLabel(s.announcement?.ctaLabel || '')
        setCtaUrl(s.announcement?.ctaUrl || '')
        setStartAt(s.announcement?.startAt || '')
        setEndAt(s.announcement?.endAt || '')
      })
      .catch(() => null)
  }, [mentor?.id])

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!mentor?.id || !settings) return
    if (ctaUrl.trim() && !ctaUrl.trim().startsWith('https://')) {
      toast('Announcement link must start with https://', 'error')
      return
    }
    setSaving(true)
    try {
      const next: MentorStudioSettings = {
        ...settings,
        mentor_id: mentor.id,
        announcement: {
          enabled,
          title: title.trim(),
          message: message.trim(),
          ctaLabel: ctaLabel.trim(),
          ctaUrl: ctaUrl.trim(),
          startAt,
          endAt,
        },
      }
      const res = await saveMentorStudioSettings(next)
      setSettings(res.settings)
      toast(
        res.migrationPending
          ? 'Announcement preview saved locally (apply Studio migration for live sync).'
          : 'Profile announcement banner updated cleanly.',
        'success',
      )
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to save announcement.', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <MentorStudioLayout
      title="Profile Announcements"
      subtitle="Highlight temporary availability windows, cohort openings, or a timely note calmly at the top of your page—never fake urgency."
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_0.9fr]">
        <form onSubmit={handleSave} className="rounded-2xl border border-[#E2E6EF] bg-white p-6 space-y-4">
          <label className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF8F5] p-4 border border-[#E5E2DC] cursor-pointer">
            <div>
              <p className="text-sm font-semibold text-[#151A24]">Display banner on public profile</p>
              <p className="text-xs text-[#5C6678]">Shows cleanly inside your profile header without changing verification.</p>
            </div>
            <input
              type="checkbox"
              checked={enabled}
              onChange={e => setEnabled(e.target.checked)}
              className="h-5 w-5 accent-[#126B65]"
            />
          </label>

          <label className="block text-xs font-semibold text-[#364153]">
            Banner headline
            <input
              type="text"
              maxLength={120}
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="e.g. Open for August internship portfolio reviews"
              className="mt-1.5 min-h-11 w-full rounded-xl border border-[#CBD3E1] px-3.5 text-sm"
            />
          </label>

          <label className="block text-xs font-semibold text-[#364153]">
            Short supportive message
            <textarea
              rows={3}
              maxLength={320}
              value={message}
              onChange={e => setMessage(e.target.value)}
              placeholder="Share clear timing or preparation tips for visitors."
              className="mt-1.5 w-full rounded-xl border border-[#CBD3E1] p-3.5 text-sm"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-[#364153]">
              Start date (optional)
              <input type="date" value={startAt} onChange={e => setStartAt(e.target.value)} className="mt-1 min-h-10 w-full rounded-xl border border-[#CBD3E1] px-3 text-xs" />
            </label>
            <label className="block text-xs font-semibold text-[#364153]">
              End date (optional)
              <input type="date" value={endAt} onChange={e => setEndAt(e.target.value)} className="mt-1 min-h-10 w-full rounded-xl border border-[#CBD3E1] px-3 text-xs" />
            </label>
            <label className="block text-xs font-semibold text-[#364153]">
              Optional CTA label
              <input type="text" value={ctaLabel} onChange={e => setCtaLabel(e.target.value)} placeholder="e.g. Read prep guide" className="mt-1 min-h-10 w-full rounded-xl border border-[#CBD3E1] px-3 text-xs" />
            </label>
            <label className="block text-xs font-semibold text-[#364153]">
              Optional HTTPS link
              <input type="url" value={ctaUrl} onChange={e => setCtaUrl(e.target.value)} placeholder="https://..." className="mt-1 min-h-10 w-full rounded-xl border border-[#CBD3E1] px-3 text-xs" />
            </label>
          </div>

          <button type="submit" disabled={saving} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#172B4D] px-6 text-xs font-semibold text-white">
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Save announcement'}
          </button>
        </form>

        <div className="rounded-2xl border border-[#E2E6EF] bg-white p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#151A24]">Live Banner Preview</h2>
          {enabled && (title || message) ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CED9EC] bg-[#E7EFFC] p-4 text-xs text-[#172B4D]">
              <div className="flex items-start gap-2.5">
                <Megaphone className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  {title && <p className="font-semibold">{title}</p>}
                  {message && <p className="mt-0.5 opacity-90">{message}</p>}
                </div>
              </div>
              {ctaLabel && ctaUrl && <span className="font-semibold underline">{ctaLabel}</span>}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#CBD3E1] bg-[#FAFBFD] p-6 text-center text-xs text-[#5C6678]">
              Banner is off or empty. Enable it and add a headline to preview.
            </div>
          )}
        </div>
      </div>
    </MentorStudioLayout>
  )
}
