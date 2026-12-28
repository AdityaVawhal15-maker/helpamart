import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, CheckCircle2, HelpCircle, Save, Shield } from 'lucide-react'
import { REVENUE_AGREEMENT_VERSION } from '@/lib/revenue'
import { useAuth } from '@/context/AuthContext'
import { MentorStudioLayout } from '@/components/studio/MentorStudioLayout'
import {
  fetchMentorStudioSummary,
  saveMentorStudioSettings,
  type MentorStudioSettings,
} from '@/lib/studioApi'
import { useToast } from '@/components/ui/Toast'

export function MentorResources() {
  const guides = [
    {
      title: 'Running an impactful first 30 minutes',
      points: [
        'Spend the first 3 minutes clarifying the single most urgent outcome for the learner.',
        'Ask what options they already considered instead of lecturing generically.',
        'Close with 2 concrete actions for the next 7–14 days.',
      ],
    },
    {
      title: 'Pricing sessions fairly in INR',
      points: [
        'Offer a crisp 30-minute starter option (₹199–₹399) alongside deeper 45–60 min portfolio/mock sessions.',
        'You always keep 70% of session revenue while Helpamart handles checkout, GST ops, and Meet links.',
      ],
    },
    {
      title: 'Google Meet & Calendar reliability',
      points: [
        'Every confirmed session generates a private Google Meet space and sends reminders at 24h, 1h, and 10m.',
        'Need to step away? Block dates anytime in Calendar & Hours to protect upcoming commitments.',
      ],
    },
  ]

  return (
    <MentorStudioLayout
      title="Mentor Playbooks & Resources"
      subtitle="Practical field notes for running high-trust, unhurried mentoring conversations."
    >
      <div className="grid gap-5 md:grid-cols-3">
        {guides.map(g => (
          <div key={g.title} className="rounded-2xl border border-[#E2E6EF] bg-white p-6 space-y-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E0F4EC] text-[#126B65]">
              <BookOpen className="h-4 w-4" />
            </div>
            <h2 className="font-display text-base font-semibold text-[#151A24]">{g.title}</h2>
            <ul className="space-y-2 text-xs leading-relaxed text-[#4F596B]">
              {g.points.map(p => (
                <li key={p} className="flex items-start gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#126B65]" />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </MentorStudioLayout>
  )
}

export function MentorSettings() {
  const { user, mentor } = useAuth()
  const { toast } = useToast()
  const [settings, setSettings] = useState<MentorStudioSettings | null>(null)
  const [prefs, setPrefs] = useState({ bookingEmails: true, reminderEmails: true, reviewEmails: true })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    void fetchMentorStudioSummary()
      .then(res => {
        setSettings(res.settings)
        if (res.settings.notification_prefs) setPrefs(res.settings.notification_prefs)
      })
      .catch(() => null)
  }, [])

  async function savePrefs() {
    if (!mentor?.id || !settings) return
    setSaving(true)
    try {
      const res = await saveMentorStudioSettings({ ...settings, mentor_id: mentor.id, notification_prefs: prefs })
      toast(res.migrationPending ? 'Notification preferences cached locally.' : 'Studio notification preferences saved.', 'success')
    } finally {
      setSaving(false)
    }
  }

  return (
    <MentorStudioLayout
      title="Studio Settings & Notifications"
      subtitle="Control mentor email updates and verify your account protection details."
    >
      <div className="max-w-2xl space-y-6">
        <section className="rounded-2xl border border-[#E2E6EF] bg-white p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#151A24]">Email Notifications</h2>
          {[
            ['bookingEmails', 'Instant email when a learner confirms a new session'],
            ['reminderEmails', 'Pre-session reminders (24 hours, 1 hour, and 10 minutes prior)'],
            ['reviewEmails', 'Notify when a learner submits a verified session review'],
          ].map(([key, label]) => (
            <label key={key} className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF8F5] p-3.5 text-xs cursor-pointer">
              <span className="font-medium text-[#151A24]">{label}</span>
              <input
                type="checkbox"
                checked={prefs[key as keyof typeof prefs]}
                onChange={e => setPrefs(prev => ({ ...prev, [key]: e.target.checked }))}
                className="h-4 w-4 accent-[#126B65]"
              />
            </label>
          ))}
          <button
            type="button"
            disabled={saving}
            onClick={savePrefs}
            className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#172B4D] px-5 text-xs font-semibold text-white"
          >
            <Save className="h-3.5 w-3.5" /> Save preferences
          </button>
        </section>

        <section className="rounded-2xl border border-[#E2E6EF] bg-white p-6 space-y-2 text-xs text-[#4F596B]">
          <div className="flex items-center gap-2 font-semibold text-[#151A24]">
            <Shield className="h-4 w-4 text-[#126B65]" /> Account &amp; Privacy
          </div>
          <p>Signed in email: <strong className="text-[#151A24]">{user?.email}</strong> (kept strictly private from public visitor pages)</p>
          <p>Revenue agreement policy version: <strong className="text-[#151A24]">{REVENUE_AGREEMENT_VERSION}</strong></p>
        </section>
      </div>
    </MentorStudioLayout>
  )
}

export function MentorHelp() {
  return (
    <MentorStudioLayout
      title="Help & Support"
      subtitle="Need assistance with bookings, Google Meet rooms, or your mentor profile?"
    >
      <div className="max-w-2xl rounded-2xl border border-[#E2E6EF] bg-white p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#151A24]">
          <HelpCircle className="h-5 w-5 text-[#172B4D]" /> Direct Helpamart Mentor Support
        </div>
        <p className="text-xs leading-relaxed text-[#4F596B]">
          Our team responds cleanly to mentor inquiries at{' '}
          <a href="mailto:hello@helpamart.com" className="font-semibold text-[#172B4D] underline">hello@helpamart.com</a>{' '}
          or via our Contact form. You can also launch the guided Studio Tour from the top bar anytime.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link to="/contact" className="inline-flex min-h-10 items-center rounded-full bg-[#172B4D] px-5 text-xs font-semibold text-white">
            Contact Helpamart Support
          </Link>
          <Link to="/help" className="inline-flex min-h-10 items-center rounded-full border border-[#CBD3E1] px-5 text-xs font-semibold text-[#151A24]">
            Browse Help Center
          </Link>
        </div>
      </div>
    </MentorStudioLayout>
  )
}
