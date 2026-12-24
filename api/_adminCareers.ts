import type { SupabaseClient } from '@supabase/supabase-js'
import type { VercelRequest, VercelResponse } from '@vercel/node'

const ALLOWED_JOB_STATUSES = ['draft', 'published', 'closed'] as const
const ALLOWED_WORK_MODES = ['Remote', 'Hybrid', 'On-site'] as const
const ALLOWED_APP_STATUSES = [
  'received',
  'under_review',
  'shortlisted',
  'interview_scheduled',
  'selected',
  'rejected',
  'withdrawn',
] as const

export async function handleAdminCareers(
  db: SupabaseClient,
  adminUserId: string,
  req: VercelRequest,
  res: VercelResponse,
) {
  res.setHeader('Cache-Control', 'private, no-store')

  try {
    if (req.method === 'GET') {
      const resource = String(req.query?.resource || 'overview')

      if (resource === 'jobs' || resource === 'overview') {
        const { data: departments, error: dErr } = await db
          .from('hm_career_departments')
          .select('id, slug, name, description, sort_order')
          .order('sort_order', { ascending: true })
        if (dErr) throw dErr

        const { data: jobs, error: jErr } = await db
          .from('hm_career_jobs')
          .select('*, department:hm_career_departments(slug, name)')
          .order('sort_order', { ascending: true })
        if (jErr) throw jErr

        if (resource === 'jobs') {
          return res.json({ departments, jobs })
        }

        const { count: appCount } = await db
          .from('hm_career_applications')
          .select('id', { count: 'exact', head: true })
        return res.json({
          departments,
          jobs,
          summary: {
            publishedCount: (jobs || []).filter(j => j.status === 'published').length,
            draftCount: (jobs || []).filter(j => j.status === 'draft').length,
            closedCount: (jobs || []).filter(j => j.status === 'closed').length,
            applicationCount: appCount || 0,
          },
        })
      }

      if (resource === 'applications') {
        const offset = Number(req.query?.offset || 0)
        if (!Number.isSafeInteger(offset) || offset < 0) return res.status(400).end()

        let query = db
          .from('hm_career_applications')
          .select(
            'id, application_ref, job_id, job_slug, job_title, department_name, full_name, email, phone, city, education_status, college_university, degree_specialization, graduation_year, relevant_skills, availability, linkedin_url, github_url, portfolio_url, project_links, previous_experience, why_helpamart, role_question_prompt, role_question_answer, additional_info, resume_object_path, resume_original_name, resume_size_bytes, resume_scan_status, status, review_notes, created_at, updated_at',
          )
          .order('created_at', { ascending: false })
          .range(offset, offset + 24)

        const statusFilter = typeof req.query?.status === 'string' ? req.query.status.trim() : ''
        if (statusFilter && ALLOWED_APP_STATUSES.includes(statusFilter as any)) {
          query = query.eq('status', statusFilter)
        }
        const jobFilter = typeof req.query?.jobSlug === 'string' ? req.query.jobSlug.trim() : ''
        if (jobFilter && /^[a-z0-9-]+$/.test(jobFilter)) {
          query = query.eq('job_slug', jobFilter)
        }
        const search = typeof req.query?.q === 'string' ? req.query.q.trim().slice(0, 80) : ''
        if (search) {
          const safe = search.replace(/[%,()]/g, '')
          query = query.or(`full_name.ilike.%${safe}%,email.ilike.%${safe}%,application_ref.ilike.%${safe}%,job_title.ilike.%${safe}%`)
        }
        const since = typeof req.query?.since === 'string' ? req.query.since.trim() : ''
        if (since && /^\d{4}-\d{2}-\d{2}$/.test(since)) {
          query = query.gte('created_at', `${since}T00:00:00.000Z`)
        }

        const { data, error } = await query
        if (error) throw error
        return res.json({ applications: data || [] })
      }

      return res.status(400).json({ error: 'Unknown resource.' })
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed.' })
    }

    const body = (req.body || {}) as Record<string, any>
    const action = String(body.action || '')

    if (action === 'job.save') {
      const id = typeof body.id === 'string' && body.id ? body.id : null
      const title = String(body.title || '').trim().slice(0, 140)
      const slug = String(body.slug || '').trim().toLowerCase()
      const departmentId = String(body.departmentId || '').trim()
      const status = String(body.status || 'draft')
      const workMode = String(body.workMode || 'Remote')

      if (!title || !/^[a-z0-9-]+$/.test(slug) || !departmentId) {
        return res.status(400).json({ error: 'Title, valid URL slug, and department are required.' })
      }
      if (!ALLOWED_JOB_STATUSES.includes(status as any) || !ALLOWED_WORK_MODES.includes(workMode as any)) {
        return res.status(400).json({ error: 'Invalid status or work mode.' })
      }

      const payload: Record<string, unknown> = {
        department_id: departmentId,
        slug,
        title,
        status,
        work_mode: workMode,
        location: String(body.location || 'Remote (India)').trim().slice(0, 120),
        duration: body.duration ? String(body.duration).trim().slice(0, 100) : null,
        weekly_commitment: body.weeklyCommitment ? String(body.weeklyCommitment).trim().slice(0, 100) : null,
        eligibility_notes: body.eligibilityNotes ? String(body.eligibilityNotes).trim().slice(0, 400) : null,
        application_deadline: body.applicationDeadline ? String(body.applicationDeadline).trim() : null,
        about_role: String(body.aboutRole || '').trim().slice(0, 2000),
        role_question: String(body.roleQuestion || '').trim().slice(0, 400),
        supervision_feedback: String(body.supervisionFeedback || '').trim().slice(0, 1000),
        published_at: status === 'published' ? new Date().toISOString() : null,
        closed_at: status === 'closed' ? new Date().toISOString() : null,
      }

      if (id) {
        const { data, error } = await db.from('hm_career_jobs').update(payload).eq('id', id).select('id, slug, status').single()
        if (error) throw error
        return res.json({ saved: true, job: data })
      }
      const { data, error } = await db.from('hm_career_jobs').insert(payload).select('id, slug, status').single()
      if (error) throw error
      return res.status(201).json({ saved: true, job: data })
    }

    if (action === 'job.status') {
      const id = String(body.id || '').trim()
      const status = String(body.status || '')
      if (!id || !ALLOWED_JOB_STATUSES.includes(status as any)) {
        return res.status(400).json({ error: 'Invalid job status update.' })
      }
      const now = new Date().toISOString()
      const { data, error } = await db
        .from('hm_career_jobs')
        .update({
          status,
          published_at: status === 'published' ? now : undefined,
          closed_at: status === 'closed' ? now : null,
        })
        .eq('id', id)
        .select('id, status')
        .single()
      if (error) throw error
      return res.json({ saved: true, job: data })
    }

    if (action === 'job.bulk_update') {
      const rawIds = Array.isArray(body.ids) ? body.ids : []
      const ids = rawIds
        .map(v => String(v || '').trim())
        .filter(id => /^[a-f0-9-]{36}$/.test(id))
        .slice(0, 100)
      if (!ids.length) {
        return res.status(400).json({ error: 'Select at least one role to update.' })
      }

      const patch: Record<string, unknown> = {}
      if (typeof body.status === 'string' && body.status) {
        if (!ALLOWED_JOB_STATUSES.includes(body.status as any)) {
          return res.status(400).json({ error: 'Invalid status value.' })
        }
        const now = new Date().toISOString()
        patch.status = body.status
        if (body.status === 'published') {
          patch.published_at = now
          patch.closed_at = null
        } else if (body.status === 'closed') {
          patch.closed_at = now
        }
      }
      if (typeof body.workMode === 'string' && body.workMode) {
        if (!ALLOWED_WORK_MODES.includes(body.workMode as any)) {
          return res.status(400).json({ error: 'Invalid work mode.' })
        }
        patch.work_mode = body.workMode
      }
      if (typeof body.location === 'string' && body.location.trim()) {
        patch.location = body.location.trim().slice(0, 120)
      }
      if (typeof body.duration === 'string' && body.duration.trim()) {
        patch.duration = body.duration.trim().slice(0, 100)
      }
      if (typeof body.weeklyCommitment === 'string' && body.weeklyCommitment.trim()) {
        patch.weekly_commitment = body.weeklyCommitment.trim().slice(0, 100)
      }
      if (typeof body.compensationSummary === 'string' && body.compensationSummary.trim()) {
        patch.compensation_summary = body.compensationSummary.trim().slice(0, 300)
      }
      if (body.openingsCount !== undefined && body.openingsCount !== null && body.openingsCount !== '') {
        const count = Number(body.openingsCount)
        if (!Number.isInteger(count) || count < 1 || count > 500) {
          return res.status(400).json({ error: 'Openings count must be a positive whole number.' })
        }
        patch.openings_count = count
      }
      if (typeof body.applicationDeadline === 'string' && body.applicationDeadline.trim()) {
        const rawDate = body.applicationDeadline.trim()
        const parsed = Date.parse(rawDate.length === 10 ? `${rawDate}T23:59:59.000Z` : rawDate)
        if (!Number.isFinite(parsed)) {
          return res.status(400).json({ error: 'Invalid application deadline date.' })
        }
        patch.application_deadline = new Date(parsed).toISOString()
      }

      if (!Object.keys(patch).length) {
        return res.status(400).json({ error: 'Provide at least one field or status to update.' })
      }

      const { data, error } = await db
        .from('hm_career_jobs')
        .update(patch)
        .in('id', ids)
        .select('id, status')
      if (error) throw error
      return res.json({ saved: true, updatedCount: (data || []).length })
    }

    if (action === 'application.status') {
      const id = String(body.id || '').trim()
      const status = String(body.status || '')
      const note = typeof body.note === 'string' ? body.note.trim().slice(0, 2000) : null
      if (!id || !ALLOWED_APP_STATUSES.includes(status as any)) {
        return res.status(400).json({ error: 'Invalid application status update.' })
      }
      const { data: current, error: cErr } = await db
        .from('hm_career_applications')
        .select('status')
        .eq('id', id)
        .single()
      if (cErr) throw cErr

      const updateFields: Record<string, unknown> = { status }
      if (note !== null) updateFields.review_notes = note

      const { error: uErr } = await db.from('hm_career_applications').update(updateFields).eq('id', id)
      if (uErr) throw uErr

      await db.from('hm_career_application_events').insert({
        application_id: id,
        actor_id: adminUserId,
        event_type: 'status_changed',
        previous_status: current.status,
        next_status: status,
        note,
      })
      return res.json({ saved: true })
    }

    if (action === 'application.note') {
      const id = String(body.id || '').trim()
      const note = typeof body.note === 'string' ? body.note.trim().slice(0, 2000) : ''
      if (!id || !note) return res.status(400).json({ error: 'Note text is required.' })

      const { error } = await db.from('hm_career_applications').update({ review_notes: note }).eq('id', id)
      if (error) throw error

      await db.from('hm_career_application_events').insert({
        application_id: id,
        actor_id: adminUserId,
        event_type: 'note_added',
        note,
      })
      return res.json({ saved: true })
    }

    if (action === 'application.resume') {
      const id = String(body.id || '').trim()
      if (!id) return res.status(400).json({ error: 'Application ID is required.' })

      const { data: app, error } = await db
        .from('hm_career_applications')
        .select('id, resume_object_path, resume_original_name, resume_scan_status')
        .eq('id', id)
        .single()
      if (error) throw error

      const signed = await db.storage
        .from('career-resumes')
        .createSignedUrl(app.resume_object_path, 60, { download: app.resume_original_name })
      if (signed.error || !signed.data?.signedUrl) {
        return res.status(503).json({ error: 'Could not generate temporary resume download link.' })
      }

      await db.from('hm_career_application_events').insert({
        application_id: id,
        actor_id: adminUserId,
        event_type: 'resume_accessed',
      })

      return res.json({
        url: signed.data.signedUrl,
        expiresInSeconds: 60,
        scanStatus: app.resume_scan_status,
      })
    }

    return res.status(400).json({ error: 'Unsupported action.' })
  } catch {
    return res.status(503).json({ error: 'Careers administration service is temporarily unavailable.' })
  }
}
