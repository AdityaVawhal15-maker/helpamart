import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Download, Layers, RefreshCw } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { formatInr } from '@/lib/revenue'

type CourseRow = {
  id: string
  slug: string
  title: string
  course_date: string | null
  price_cents: number
  currency: string
  level: string
  status: string
  instructor_name?: string | null
  delivery_mode?: string | null
  capacity?: number | null
}

type RegistrationRow = {
  id: string
  reference_id: string
  course_slug: string
  course_title: string
  amount_cents: number
  full_name: string
  email: string
  phone?: string | null
  current_status: string
  institution?: string | null
  ai_level: string
  coding_experience: string
  learning_objective: string
  preferred_language: string
  enrollment_status: string
  payment_status: string
  created_at: string
}

function safeCsvCell(value: unknown): string {
  const raw = String(value ?? '')
  // Guard against spreadsheet formula injection (=, +, -, @, tab, CR)
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
  return `"${neutralized.replaceAll('"', '""')}"`
}

async function fetchAdminView(view: string) {
  const { data } = await supabase.auth.getSession()
  if (!data.session) throw Error('Sign in with an administrator account.')
  const res = await fetch(`/api/admin-mentors?view=${view}&offset=0`, {
    headers: { Authorization: 'Bearer ' + data.session.access_token },
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw Error(json.error || 'Could not load Learning Studio data.')
  return json
}

export default function AdminCourses() {
  const [courses, setCourses] = useState<CourseRow[]>([])
  const [registrations, setRegistrations] = useState<RegistrationRow[]>([])
  const [search, setSearch] = useState('')
  const [migrationPending, setMigrationPending] = useState(false)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    setBusy(true)
    setError('')
    try {
      const [cRes, rRes] = await Promise.all([
        fetchAdminView('courses'),
        fetchAdminView('course_registrations'),
      ])
      setCourses(cRes.rows || [])
      setRegistrations(rRes.rows || [])
      setMigrationPending(Boolean(cRes.migrationPending || rRes.migrationPending))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const filtered = registrations.filter(r => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return [r.reference_id, r.full_name, r.email, r.current_status, r.ai_level, r.learning_objective]
      .join(' ')
      .toLowerCase()
      .includes(q)
  })

  const confirmedCount = registrations.filter(r => r.payment_status === 'completed').length
  const awaitingCount = registrations.filter(r => r.payment_status === 'awaiting_payment').length
  const verifiedRevenueCents = registrations
    .filter(r => r.payment_status === 'completed')
    .reduce((sum, r) => sum + (Number(r.amount_cents) || 0), 0)

  function exportCsv() {
    if (!filtered.length) return
    const headers = ['Reference', 'Course', 'Name', 'Email', 'Phone', 'Status', 'Institution', 'AI Level', 'Coding Exp', 'Objective', 'Language', 'Enrollment Status', 'Payment Status', 'Fee (INR)', 'Created At']
    const lines = [
      headers.map(safeCsvCell).join(','),
      ...filtered.map(r =>
        [
          r.reference_id,
          r.course_title,
          r.full_name,
          r.email,
          r.phone || '',
          r.current_status,
          r.institution || '',
          r.ai_level,
          r.coding_experience,
          r.learning_objective,
          r.preferred_language,
          r.enrollment_status,
          r.payment_status,
          Math.round((Number(r.amount_cents) || 0) / 100),
          r.created_at,
        ]
          .map(safeCsvCell)
          .join(','),
      ),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `helpamart-course-registrations-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <main id="main-content" className="min-h-screen bg-[#F7F5EF] text-[#171715] px-5 sm:px-8 py-24">
      <div className="mx-auto max-w-6xl space-y-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link to="/admin" className="inline-flex items-center gap-1.5 text-sm text-[#171715]/65 hover:text-[#171715]">
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Admin Command Center
            </Link>
            <h1 className="font-display text-3xl font-semibold text-[#171715] mt-2 flex items-center gap-2.5">
              <Layers className="w-6 h-6 text-[#65538D]" aria-hidden="true" />
              Learning Studio Administration
            </h1>
            <p className="text-sm text-[#171715]/65 mt-1">
              Manage Helpamart courses, review registrations, and track notification queue status (protected by role + TOTP MFA).
            </p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => void load()} disabled={busy} className="btn-outline !py-2 !px-4 text-xs">
              <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh
            </button>
            <button type="button" onClick={exportCsv} disabled={!filtered.length} className="btn-ink !py-2 !px-4 text-xs disabled:opacity-40">
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export CSV
            </button>
          </div>
        </div>

        {migrationPending && (
          <div role="status" className="rounded-2xl bg-[#DED8F5]/50 border border-[#DED8F5] px-5 py-4 text-sm text-[#171715]">
            Learning Studio migration (<code>20261224160000_helpamart_learning_studio.sql</code>) is pending owner approval before database records appear here.
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-2xl bg-coral/15 border border-coral px-5 py-3 text-sm text-[#171715]">
            {error}
          </div>
        )}

        {/* Real DB-backed KPI strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Registrations', value: registrations.length },
            { label: 'Awaiting Payment', value: awaitingCount },
            { label: 'Confirmed Paid', value: confirmedCount },
            { label: 'Verified Revenue', value: formatInr(verifiedRevenueCents) },
          ].map(kpi => (
            <div key={kpi.label} className="rounded-2xl bg-white border border-[#E8DFD0] p-5">
              <p className="text-xs text-[#171715]/60">{kpi.label}</p>
              <p className="font-display text-2xl font-semibold text-[#171715] mt-1 tabular-nums">{kpi.value}</p>
            </div>
          ))}
        </div>

        {/* Courses */}
        <section className="space-y-3">
          <h2 className="font-display text-xl font-semibold text-[#171715]">Courses</h2>
          <div className="rounded-2xl bg-white border border-[#E8DFD0] divide-y divide-[#E8DFD0]">
            {!courses.length && !busy && (
              <p className="p-6 text-sm text-[#171715]/60">No courses found yet.</p>
            )}
            {courses.map(course => (
              <div key={course.id} className="p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-mono uppercase text-[#65538D]">
                    {course.status} · {course.course_date || 'Date TBA'} · {formatInr(course.price_cents)}
                  </p>
                  <h3 className="font-display text-lg font-semibold text-[#171715] mt-0.5">{course.title}</h3>
                  <p className="text-xs text-[#171715]/60">
                    Instructor: {course.instructor_name || 'To be announced'} · Delivery: {course.delivery_mode || 'To be announced'}
                  </p>
                </div>
                <Link to={`/courses/${course.slug}`} target="_blank" className="btn-outline !py-1.5 !px-4 text-xs">
                  View public page
                </Link>
              </div>
            ))}
          </div>
        </section>

        {/* Registrations */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-semibold text-[#171715]">Registrations</h2>
            <input
              type="search"
              placeholder="Search name, email, ref, objective…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="field-input max-w-xs text-xs"
            />
          </div>
          <div className="rounded-2xl bg-white border border-[#E8DFD0] overflow-x-auto">
            {!filtered.length && !busy ? (
              <p className="p-8 text-center text-sm text-[#171715]/60">No registrations yet.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F7F5EF] border-b border-[#E8DFD0] text-[#171715]/60 uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Reference</th>
                    <th className="px-4 py-3 font-semibold">Participant</th>
                    <th className="px-4 py-3 font-semibold">Level / Status</th>
                    <th className="px-4 py-3 font-semibold">Objective</th>
                    <th className="px-4 py-3 font-semibold">Payment</th>
                    <th className="px-4 py-3 font-semibold">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DFD0]">
                  {filtered.map(reg => (
                    <tr key={reg.id} className="hover:bg-[#F7F5EF]/50">
                      <td className="px-4 py-3 font-mono font-semibold whitespace-nowrap">{reg.reference_id}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#171715]">{reg.full_name}</p>
                        <p className="text-[#171715]/60">{reg.email}</p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {reg.ai_level} · {reg.current_status}
                      </td>
                      <td className="px-4 py-3 max-w-xs truncate">{reg.learning_objective}</td>
                      <td className="px-4 py-3 whitespace-nowrap capitalize">{reg.payment_status.replaceAll('_', ' ')}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{new Date(reg.created_at).toLocaleDateString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}
