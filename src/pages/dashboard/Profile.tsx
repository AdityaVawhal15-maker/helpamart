import { useState } from 'react'
import { Save } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { StudentDashboardLayout } from '@/components/studio/StudentDashboardLayout'
import { useToast } from '@/components/ui/Toast'

export default function Profile() {
  const { user, updateUserProfile } = useAuth()
  const { toast } = useToast()
  const [fullName, setFullName] = useState(user?.name || '')
  const [saving, setSaving] = useState(false)

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!fullName.trim()) return
    setSaving(true)
    try {
      await updateUserProfile({ name: fullName.trim() })
      toast('Profile name updated.', 'success')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to update profile.', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <StudentDashboardLayout
      title="Your Learner Profile"
      subtitle="Update the display name shown on your session bookings."
    >
      <form onSubmit={handleSave} className="max-w-xl rounded-2xl border border-[#E2E6EF] bg-white p-6 space-y-4">
        <label className="block text-xs font-semibold text-[#364153]">
          Full name
          <input
            type="text"
            required
            value={fullName}
            onChange={e => setFullName(e.target.value)}
            className="mt-1.5 min-h-11 w-full rounded-xl border border-[#CBD3E1] px-3.5 text-sm"
          />
        </label>
        <label className="block text-xs font-semibold text-[#364153]">
          Email address (managed via authentication)
          <input
            type="email"
            disabled
            value={user?.email || ''}
            className="mt-1.5 min-h-11 w-full rounded-xl border border-[#E2E6EF] bg-[#F6F8FB] px-3.5 text-sm text-[#5C6678]"
          />
        </label>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#172B4D] px-5 text-xs font-semibold text-white"
        >
          <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save profile'}
        </button>
      </form>
    </StudentDashboardLayout>
  )
}
