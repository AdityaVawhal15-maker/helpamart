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
  const [tab, setTab] = useState<'jobs' | 'applications' | 'pipeline'>('jobs')
  const [jobs, setJobs] = useState<AdminJob[]>([])
  const [apps, setApps] = useState<AdminApp[]>([])
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [sinceDate, setSinceDate] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [selectedJobIds, setSelectedJobIds] = useState<string[]>([])
  const [bulkMode, setBulkMode] = useState('')
  const [bulkLocation, setBulkLocation] = useState('')
  const [bulkDuration, setBulkDuration] = useState('')
  const [bulkWeekly, setBulkWeekly] = useState('')
  const [bulkOpenings, setBulkOpenings] = useState('')
  const [bulkDeadline, setBulkDeadline] = useState('')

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

  function toggleJobSelection(id: string) {
    setSelectedJobIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))
  }

  function toggleAllJobs() {
    setSelectedJobIds(prev => (prev.length === jobs.length ? [] : jobs.map(j => j.id)))
  }

  async function applyBulkUpdate(status?: 'draft' | 'published' | 'closed') {
    if (!selectedJobIds.length) {
      setMessage('Select at least one role first.')
      return
    }
    const label = status ? `${status} ${selectedJobIds.length} role(s)` : `update details on ${selectedJobIds.length} role(s)`
    if (status === 'published' && !window.confirm(`Publish ${selectedJobIds.length} selected role(s) live on /careers/jobs? Confirm work mode, location, duration, and disclosures are approved.`)) {
      return
    }
    if (status !== 'published' && !window.confirm(`Proceed to ${label}?`)) {
      return
    }
    setBusy(true)
    try {
      const payload: Record<string, unknown> = {
        action: 'job.bulk_update',
        ids: selectedJobIds,
      }
      if (status) payload.status = status
      if (bulkMode) payload.workMode = bulkMode
      if (bulkLocation.trim()) payload.location = bulkLocation.trim()
      if (bulkDuration.trim()) payload.duration = bulkDuration.trim()
      if (bulkWeekly.trim()) payload.weeklyCommitment = bulkWeekly.trim()
      if (bulkOpenings.trim()) payload.openingsCount = Number(bulkOpenings.trim())
      if (bulkDeadline) payload.applicationDeadline = bulkDeadline

      const res = await adminCareersRequest('', payload)
      setMessage(`Updated ${res.updatedCount || selectedJobIds.length} role(s).`)
      setSelectedJobIds([])
      await loadData()
    } catch (e) {
      setMessage((e as Error).message)
      setBusy(false)
    }
  }

  async function updateJobStatus(id: string, status: 'draft' | 'published' | 'closed') {
    if (status === 'published' && !window.confirm('Publish this internship role live on /careers/jobs? Confirm work mode, location, duration, and disclosures are verified.')) {
      return
    }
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
    if (['selected', 'rejected', 'withdrawn'].includes(status) && !window.confirm(`Change this candidate's status to "${status.replaceAll('_', ' ')}"?`)) {
      return
    }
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

  function exportApplicationsCsv() {
    if (!apps.length) return
    const csvCell = (val: unknown) => `"${String(val ?? '').replaceAll('"', '""')}"`
    const headers = ['Reference', 'Name', 'Email', 'City', 'Role', 'Department', 'Status', 'Education', 'Availability', 'Submitted']
    const lines = [
      headers.map(csvCell).join(','),
      ...apps.map(a =>
        [a.application_ref, a.full_name, a.email, a.city, a.job_title, a.department_name, a.status, a.education_status, a.availability, a.created_at]
          .map(csvCell)
          .join(','),
      ),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `helpamart-applications-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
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
        <div className="flex flex-wrap gap-2">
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
          <button
            type="button"
            onClick={() => setTab('pipeline')}
            className={tab === 'pipeline' ? 'btn-ink' : 'btn-outline'}
          >
            Hiring Pipeline
          </button>
        </div>
      </div>

      {/* Real-time Recruitment KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
        {[
          { label: 'Published Roles', value: jobs.filter(j => j.status === 'published').length },
          { label: 'Draft Roles', value: jobs.filter(j => j.status === 'draft').length },
          { label: 'Loaded Applications', value: apps.length },
          { label: 'Shortlisted / Selected', value: apps.filter(a => ['shortlisted', 'interview_scheduled', 'selected'].includes(a.status)).length },
        ].map(kpi => (
          <div key={kpi.label} className="rounded-2xl bg-white border border-warm-grey p-4">
            <p className="text-xs text-secondary">{kpi.label}</p>
            <p className="text-2xl font-semibold text-ink mt-1 tabular-nums">{kpi.value}</p>
          </div>
        ))}
      </div>

      {message && (
        <p role="status" className="mb-6 rounded-xl border border-ink/15 bg-white px-4 py-3 text-sm text-ink">
          {message}
        </p>
      )}

      {tab === 'jobs' ? (
        <div className="space-y-4">
          {/* Bulk Configuration & Publication Controls */}
          {jobs.length > 0 && (
            <div className="bg-white border border-warm-grey rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-sm font-semibold text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={jobs.length > 0 && selectedJobIds.length === jobs.length}
                    onChange={toggleAllJobs}
                    className="h-4 w-4 accent-ink"
                  />
                  <span>Select all ({selectedJobIds.length}/{jobs.length} selected)</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy || !selectedJobIds.length} onClick={() => void applyBulkUpdate()} className="btn-outline !min-h-[36px] !py-1 !px-3.5 text-xs">
                    Apply details
                  </button>
                  <button type="button" disabled={busy || !selectedJobIds.length} onClick={() => void applyBulkUpdate('published')} className="btn-ink !min-h-[36px] !py-1 !px-3.5 text-xs">
                    Bulk publish
                  </button>
                  <button type="button" disabled={busy || !selectedJobIds.length} onClick={() => void applyBulkUpdate('draft')} className="btn-outline !min-h-[36px] !py-1 !px-3.5 text-xs">
                    Bulk draft
                  </button>
                  <button type="button" disabled={busy || !selectedJobIds.length} onClick={() => void applyBulkUpdate('closed')} className="btn-outline !min-h-[36px] !py-1 !px-3.5 text-xs">
                    Bulk close
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                <select value={bulkMode} onChange={e => setBulkMode(e.target.value)} className="field-input text-xs" aria-label="Bulk work mode">
                  <option value="">Work mode…</option>
                  <option value="Remote">Remote</option>
                  <option value="Hybrid">Hybrid</option>
                  <option value="On-site">On-site</option>
                </select>
                <input type="text" placeholder="Location" value={bulkLocation} onChange={e => setBulkLocation(e.target.value)} className="field-input text-xs" />
                <input type="text" placeholder="Duration (e.g. 8 weeks)" value={bulkDuration} onChange={e => setBulkDuration(e.target.value)} className="field-input text-xs" />
                <input type="text" placeholder="Weekly hrs (e.g. 15 hrs/wk)" value={bulkWeekly} onChange={e => setBulkWeekly(e.target.value)} className="field-input text-xs" />
                <input type="number" min={1} max={500} placeholder="Openings" value={bulkOpenings} onChange={e => setBulkOpenings(e.target.value)} className="field-input text-xs" />
                <input type="date" value={bulkDeadline} onChange={e => setBulkDeadline(e.target.value)} className="field-input text-xs" aria-label="Bulk deadline" />
              </div>
            </div>
          )}

          <div className="bg-white border border-warm-grey rounded-2xl divide-y divide-warm-grey">
            {jobs.length === 0 && !busy && (
              <p className="p-6 text-sm text-secondary">
                No database roles found. Confirm the Careers migration has been applied after backup verification.
              </p>
            )}
            {jobs.map(job => (
              <div key={job.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    aria-label={`Select ${job.title}`}
                    checked={selectedJobIds.includes(job.id)}
                    onChange={() => toggleJobSelection(job.id)}
                    className="mt-1.5 h-4 w-4 accent-ink shrink-0"
                  />
                  <div>
                    <p className="text-xs uppercase tracking-wider text-secondary">
                      {job.department?.name || 'Department'} · {job.work_mode} · {job.location}
                      {job.duration ? ` · ${job.duration}` : ''}
                    </p>
                    <h2 className="font-display text-lg font-medium text-ink">{job.title}</h2>
                    <p className="text-xs text-secondary mt-0.5">
                      Status: <strong className="uppercase text-ink">{job.status}</strong> · /careers/jobs/{job.slug}
                    </p>
                  </div>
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
        </div>
      ) : tab === 'pipeline' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {APP_STATUSES.map(stage => {
            const stageApps = apps.filter(a => a.status === stage)
            return (
              <section key={stage} className="rounded-2xl bg-white border border-warm-grey p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-warm-grey pb-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-ink">
                    {stage.replaceAll('_', ' ')}
                  </h2>
                  <span className="rounded-full bg-ivory px-2.5 py-0.5 text-xs font-semibold text-ink tabular-nums">
                    {stageApps.length}
                  </span>
                </div>
                {stageApps.length === 0 ? (
                  <p className="text-xs text-secondary py-3">No candidates in this stage.</p>
                ) : (
                  <div className="space-y-2.5">
                    {stageApps.map(app => (
                      <div key={app.id} className="rounded-xl border border-warm-grey bg-ivory p-3 space-y-2">
                        <div>
                          <p className="text-sm font-semibold text-ink">{app.full_name}</p>
                          <p className="text-xs text-secondary">{app.job_title}</p>
                        </div>
                        <select
                          aria-label={`Move ${app.full_name}`}
                          value={app.status}
                          disabled={busy}
                          onChange={e => updateAppStatus(app.id, e.target.value)}
                          className="field-input !py-1.5 text-xs"
                        >
                          {APP_STATUSES.map(st => (
                            <option key={st} value={st}>{st.replaceAll('_', ' ')}</option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )
          })}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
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
            <button type="button" onClick={exportApplicationsCsv} disabled={!apps.length} className="btn-outline">
              Export CSV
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
