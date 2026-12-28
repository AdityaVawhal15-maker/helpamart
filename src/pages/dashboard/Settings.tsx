import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { StudentDashboardLayout } from '@/components/studio/StudentDashboardLayout'
import { fetchStudentWorkspace, postStudentWorkspace } from '@/lib/studioApi'
import { useToast } from '@/components/ui/Toast'

export default function Settings() {
  const { user, logout } = useAuth()
  const { toast } = useToast()
  const [prefs, setPrefs] = useState({ bookingEmails: true, reminderEmails: true, learningUpdates: false })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    void fetchStudentWorkspace()
      .then(ws => {
        if (ws.preferences?.notification_prefs) setPrefs(ws.preferences.notification_prefs)
      })
      .catch(() => null)
  }, [])

  async function savePreferences() {
    setSaving(true)
    try {
      await postStudentWorkspace({ action: 'save_preferences', notificationPrefs: prefs })
      toast('Notification settings saved.', 'success')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to save settings.', 'info')
    } finally {
      setSaving(false)
    }
  }

  return (
    <StudentDashboardLayout
      title="Account & Notification Settings"
      subtitle="Manage session confirmations, reminders, and security details."
    >
      <div className="max-w-2xl space-y-6">
        <section className="rounded-2xl border border-[#E2E6EF] bg-white p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#151A24]">Email &amp; Reminder Preferences</h2>
          {[
            ['bookingEmails', 'Booking receipts & Google Meet confirmations'],
            ['reminderEmails', 'Pre-session reminders (24h, 1h, and 10m before call)'],
            ['learningUpdates', 'Occasional updates on Udaan 30 & new Workshops'],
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
            onClick={savePreferences}
            className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#172B4D] px-5 text-xs font-semibold text-white"
          >
            <Save className="h-3.5 w-3.5" /> Save preferences
          </button>
        </section>

        <section className="rounded-2xl border border-[#E2E6EF] bg-white p-6 space-y-3 text-xs text-[#4F596B]">
          <p className="font-semibold text-[#151A24]">Account session</p>
          <p>Signed in as <strong className="text-[#151A24]">{user?.email}</strong></p>
          <button
            type="button"
            onClick={() => void logout()}
            className="min-h-9 rounded-full border border-[#F5C2C0] px-4 font-semibold text-[#991B1B] hover:bg-[#FEF2F2]"
          >
            Sign out
          </button>
        </section>
      </div>
    </StudentDashboardLayout>
  )
}
