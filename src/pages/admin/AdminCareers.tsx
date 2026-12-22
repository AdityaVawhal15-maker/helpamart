import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'

const APP_STATUSES = [
  'received',
  'under_review',
  'shortlisted',
  'interview_scheduled',
  'selected',
  'rejected',
  'withdrawn',
] as const

type AdminJob = {
  id: string
  slug: string
  title: string
  status: 'draft' | 'published' | 'closed'
  work_mode: string
  location: string
  duration: string | null
  weekly_commitment: string | null
  department?: { slug: string; name: string }
}

type AdminApp = {
  id: string
  application_ref: string
  job_title: string
  department_name: string
  full_name: string
  email: string
  city: string
  education_status: string
  relevant_skills: string
  availability: string
  why_helpamart: string
  role_question_prompt: string
  role_question_answer: string
  resume_original_name: string
  resume_scan_status: string
  status: string
  review_notes: string | null
  created_at: string
}

async function adminCareersRequest(path: string, body?: object) {
  const { data } = await supabase.auth.getSession()
  if (!data.session) throw Error('Sign in with an administrator account.')
  const res = await fetch('/api/admin-careers' + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: 'Bearer ' + data.session.access_token,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw Error(json.error || 'Request failed.')
  return json
}

export default function AdminCareers() {
  const { user, loading } = useAuth()
  const [tab, setTab] = useState<'jobs' | 'applications'>('jobs')
  const [jobs, setJobs] = useState<AdminJob[]>([])
  const [apps, setApps] = useState<AdminApp[]>([])
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [sinceDate, setSinceDate] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [notes, setNotes] = useState<Record<string, string>>({})

  async function loadData() {
    setBusy(true)
    setMessage('')
    try {
      if (tab === 'jobs') {
        const res = await adminCareersRequest('?resource=jobs')
        setJobs(res.jobs || [])
      } else {
        const qs = new URLSearchParams({ resource: 'applications' })
        if (search.trim()) qs.set('q', search.trim())
        if (roleFilter) qs.set('jobSlug', roleFilter)
        if (sinceDate) qs.set('since', sinceDate)
        const res = await adminCareersRequest('?' + qs.toString())
        setApps(res.applications || [])
      }
    } catch (e) {
      setMessage((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (!loading && user) void loadData()
  }, [loading, user?.id, tab, roleFilter, sinceDate])

  async function updateJobStatus(id: string, status: 'draft' | 'published' | 'closed') {
    setBusy(true)
    try {
      await adminCareersRequest('', { action: 'job.status', id, status })
      setMessage(`Role updated to ${status}.`)
      await loadData()
    } catch (e) {
      setMessage((e as Error).message)
      setBusy(false)
    }
  }

  async function updateAppStatus(id: string, status: string) {
    setBusy(true)
    try {
      await adminCareersRequest('', {
        action: 'application.status',
        id,
        status,
        note: notes[id]?.trim() || null,
      })
      setMessage(`Application status updated to ${status.replaceAll('_', ' ')}.`)
      await loadData()
    } catch (e) {
      setMessage((e as Error).message)
      setBusy(false)
    }
  }

  async function saveNote(id: string) {
    const text = notes[id]?.trim()
    if (!text) return
    setBusy(true)
    try {
      await adminCareersRequest('', { action: 'application.note', id, note: text })
      setMessage('Private review note saved.')
      await loadData()
    } catch (e) {
      setMessage((e as Error).message)
      setBusy(false)
    }
  }

  async function openResume(id: string) {
    setBusy(true)
    try {
      const res = await adminCareersRequest('', { action: 'application.resume', id })
      if (res.url) {
        window.open(res.url, '_blank', 'noopener,noreferrer')
        setMessage(`Temporary link opened (expires in ${res.expiresInSeconds || 60}s, scan status: ${res.scanStatus}).`)
      }
    } catch (e) {
      setMessage((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main id="main-content" className="mx-auto min-h-screen max-w-5xl px-6 py-28 bg-ivory">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <Link to="/admin" className="text-sm text-secondary underline underline-offset-4">
            &larr; Admin Dashboard
          </Link>
          <h1 className="text-display-md font-display text-ink mt-2">Careers Administration</h1>
          <p className="text-sm text-secondary mt-1">
            Protected by administrator role and verified MFA. All selection decisions remain human-controlled.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('jobs')}
            className={tab === 'jobs' ? 'btn-ink' : 'btn-outline'}
          >
            Internship Roles
          </button>
          <button
            type="button"
            onClick={() => setTab('applications')}
            className={tab === 'applications' ? 'btn-ink' : 'btn-outline'}
          >
            Applications
          </button>
        </div>
      </div>

      {message && (
        <p role="status" className="mb-6 rounded-xl border border-ink/15 bg-white px-4 py-3 text-sm text-ink">
          {message}
        </p>
      )}

      {tab === 'jobs' ? (
        <div className="bg-white border border-warm-grey rounded-2xl divide-y divide-warm-grey">
          {jobs.length === 0 && !busy && (
            <p className="p-6 text-sm text-secondary">
              No database roles found. Confirm the Careers migration has been applied after backup verification.
            </p>
          )}
          {jobs.map(job => (
            <div key={job.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-wider text-secondary">
                  {job.department?.name || 'Department'} · {job.work_mode} · {job.location}
                </p>
                <h2 className="font-display text-lg font-medium text-ink">{job.title}</h2>
                <p className="text-xs text-secondary mt-0.5">
                  Status: <strong className="uppercase text-ink">{job.status}</strong> · /careers/jobs/{job.slug}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {job.status !== 'published' && (
                  <button type="button" disabled={busy} onClick={() => updateJobStatus(job.id, 'published')} className="btn-ink !min-h-[38px] !py-1.5 !px-4 text-xs">
                    Publish
                  </button>
                )}
                {job.status !== 'draft' && (
                  <button type="button" disabled={busy} onClick={() => updateJobStatus(job.id, 'draft')} className="btn-outline !min-h-[38px] !py-1.5 !px-4 text-xs">
                    Unpublish
                  </button>
                )}
                {job.status !== 'closed' && (
                  <button type="button" disabled={busy} onClick={() => updateJobStatus(job.id, 'closed')} className="btn-outline !min-h-[38px] !py-1.5 !px-4 text-xs">
                    Close
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="search"
              placeholder="Search name, email, ref…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="field-input"
            />
            <select value={roleFilter} onChange={e => setRoleFilter(e.target.value)} className="field-input">
              <option value="">All roles</option>
              {jobs.map(j => (
                <option key={j.slug} value={j.slug}>{j.title}</option>
              ))}
            </select>
            <input type="date" value={sinceDate} onChange={e => setSinceDate(e.target.value)} className="field-input" aria-label="Submitted since" />
            <button type="button" onClick={loadData} disabled={busy} className="btn-ink">
              Apply filters
            </button>
          </div>

          <div className="space-y-4">
            {apps.length === 0 && !busy && (
              <p className="rounded-2xl bg-white border border-warm-grey p-6 text-sm text-secondary">
                No matching applications found.
              </p>
            )}
            {apps.map(app => (
              <article key={app.id} className="rounded-2xl bg-white border border-warm-grey p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono text-secondary">{app.application_ref} · {new Date(app.created_at).toLocaleDateString('en-IN')}</p>
                    <h2 className="font-display text-xl font-medium text-ink">{app.full_name}</h2>
                    <p className="text-sm text-secondary">{app.job_title} · {app.department_name} · {app.city} · {app.email}</p>
                  </div>
                  <select
                    aria-label={`Status for ${app.full_name}`}
                    value={app.status}
                    disabled={busy}
                    onChange={e => updateAppStatus(app.id, e.target.value)}
                    className="field-input w-auto min-w-[180px]"
                  >
                    {APP_STATUSES.map(st => (
                      <option key={st} value={st}>{st.replaceAll('_', ' ')}</option>
                    ))}
                  </select>
                </div>

                <div className="text-sm text-secondary space-y-2 border-t border-warm-grey pt-3">
                  <p><strong className="text-ink">Education:</strong> {app.education_status}</p>
                  <p><strong className="text-ink">Skills:</strong> {app.relevant_skills}</p>
                  <p><strong className="text-ink">Availability:</strong> {app.availability}</p>
                  <p><strong className="text-ink">Why Helpamart:</strong> {app.why_helpamart}</p>
                  <p><strong className="text-ink">{app.role_question_prompt}:</strong> {app.role_question_answer}</p>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button type="button" disabled={busy} onClick={() => openResume(app.id)} className="btn-outline !min-h-[38px] !py-1.5 !px-4 text-xs">
                    Download PDF Resume ({app.resume_scan_status})
                  </button>
                </div>

                <div className="pt-2 space-y-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-secondary">
                    Private Review Notes
                    <textarea
                      rows={2}
                      value={notes[app.id] ?? app.review_notes ?? ''}
                      onChange={e => setNotes(prev => ({ ...prev, [app.id]: e.target.value }))}
                      className="field-input mt-1 text-sm font-normal"
                    />
                  </label>
                  <button type="button" disabled={busy} onClick={() => saveNote(app.id)} className="btn-outline !min-h-[38px] !py-1.5 !px-4 text-xs">
                    Save private note
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </main>
  )
}
