import { createHash, randomBytes } from 'node:crypto'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { serverDb } from './_auth.js'
import {
  dispatchCareerAndApplicantEmails,
  dispatchContactEnquiryEmail,
  isSafeEmailAddress,
  sanitizeHeaderValue,
} from './_careersEmail.js'
import {
  CONTACT_EMAIL_LIMIT,
  CONTACT_EMAIL_WINDOW_SECONDS,
  CONTACT_IP_LIMIT,
  CONTACT_IP_WINDOW_SECONDS,
  takeRateLimit,
} from './_emailService.js'

const MAX_PDF_BYTES = 5 * 1024 * 1024 // 5 MB strict limit
const RATE_WINDOW_MS = 10 * 60 * 1000 // 10 minutes
const MAX_APPLICATIONS_PER_WINDOW = 8
const MAX_CONTACT_BODY_BYTES = 16 * 1024

const rateBuckets = new Map<string, number[]>()

function checkRateLimit(bucket: string, limit: number): boolean {
  const now = Date.now()
  const history = (rateBuckets.get(bucket) || []).filter(ts => now - ts < RATE_WINDOW_MS)
  if (history.length >= limit) {
    rateBuckets.set(bucket, history)
    return false
  }
  history.push(now)
  rateBuckets.set(bucket, history)
  return true
}

function getClientIpHash(req: VercelRequest): string {
  const forwarded = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown')
  const firstIp = forwarded.split(',')[0].trim()
  return createHash('sha256').update(firstIp).digest('hex').slice(0, 16)
}

export function validatePdfResume(base64Data: string, originalName: string):
  | { ok: true; buffer: Buffer; sha256: string; safeName: string }
  | { ok: false; error: string } {
  if (!originalName || typeof originalName !== 'string') {
    return { ok: false, error: 'Please attach your resume as a PDF file.' }
  }
  const safeName = originalName.replace(/[^a-zA-Z0-9._ -]/g, '_').trim().slice(0, 120) || 'resume.pdf'
  if (!safeName.toLowerCase().endsWith('.pdf')) {
    return { ok: false, error: 'Only PDF resumes are accepted.' }
  }
  if (!base64Data || typeof base64Data !== 'string') {
    return { ok: false, error: 'Resume file content is missing.' }
  }

  const stripped = base64Data.includes(',') ? base64Data.split(',').pop() || '' : base64Data
  let buffer: Buffer
  try {
    buffer = Buffer.from(stripped, 'base64')
  } catch {
    return { ok: false, error: 'Could not read resume file. Please upload a valid PDF.' }
  }

  if (buffer.length < 100) {
    return { ok: false, error: 'Uploaded PDF appears empty or invalid.' }
  }
  if (buffer.length > MAX_PDF_BYTES) {
    return { ok: false, error: 'Resume file must be 5 MB or smaller.' }
  }
  // Strict PDF magic byte signature verification (%PDF-)
  const header = buffer.subarray(0, 5).toString('ascii')
  if (header !== '%PDF-') {
    return { ok: false, error: 'File signature is not a valid PDF document.' }
  }
  // Basic check rejecting active embedded JavaScript payloads before quarantine storage
  const tailText = buffer.subarray(0, Math.min(buffer.length, 250000)).toString('latin1')
  if (/\/JavaScript\b|\/JS\b|\/Launch\b/i.test(tailText)) {
    return { ok: false, error: 'PDF contains unsupported active scripts. Please export a plain PDF.' }
  }

  const sha256 = createHash('sha256').update(buffer).digest('hex')
  return { ok: true, buffer, sha256, safeName }
}

function cleanOptionalUrl(val: unknown): string | null {
  if (typeof val !== 'string') return null
  const trimmed = val.trim()
  if (!trimmed) return null
  if (trimmed.length > 300) throw Error('Links must be under 300 characters.')
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw Error('Links must start with https:// or http://')
    }
    return parsed.toString()
  } catch {
    throw Error('Please enter a valid web address starting with https://')
  }
}

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return ''
  return val.replace(/\0/g, '').trim().slice(0, maxLen)
}

function mapJobRow(row: any) {
  return {
    id: row.id,
    departmentSlug: row.department?.slug || '',
    departmentName: row.department?.name || '',
    slug: row.slug,
    title: row.title,
    status: row.status,
    workMode: row.work_mode,
    location: row.location,
    duration: row.duration,
    weeklyCommitment: row.weekly_commitment,
    internshipType: row.internship_type,
    compensationSummary: row.compensation_summary,
    eligibilityNotes: row.eligibility_notes,
    applicationDeadline: row.application_deadline,
    openingsCount: row.openings_count,
    aboutRole: row.about_role,
    whatYouWillLearn: Array.isArray(row.what_you_will_learn) ? row.what_you_will_learn : [],
    whatYouWillWorkOn: Array.isArray(row.what_you_will_work_on) ? row.what_you_will_work_on : [],
    helpfulSkills: Array.isArray(row.helpful_skills) ? row.helpful_skills : [],
    whoShouldApply: Array.isArray(row.who_should_apply) ? row.who_should_apply : [],
    sampleProjects: Array.isArray(row.sample_projects) ? row.sample_projects : [],
    supervisionFeedback: row.supervision_feedback || '',
    roleQuestion: row.role_question,
    applicationProcess: Array.isArray(row.application_process) ? row.application_process : [],
    faqs: Array.isArray(row.faqs) ? row.faqs : [],
    sortOrder: row.sort_order ?? 0,
    publishedAt: row.published_at,
    closedAt: row.closed_at,
  }
}

export async function handlePublicCareers(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', req.method === 'GET' ? 'public, max-age=60, s-maxage=120' : 'private, no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')

  if (req.method === 'GET') {
    const slug = typeof req.query?.slug === 'string' ? req.query.slug.trim() : ''
    try {
      const db = serverDb()
      const { data: departments, error: dErr } = await db
        .from('hm_career_departments')
        .select('id, slug, name, description, sort_order')
        .order('sort_order', { ascending: true })
      if (dErr) throw dErr

      if (slug) {
        const { data: job, error: jErr } = await db
          .from('hm_career_jobs')
          .select('*, department:hm_career_departments(slug, name)')
          .eq('slug', slug)
          .in('status', ['published', 'closed'])
          .maybeSingle()
        if (jErr) throw jErr
        if (!job) return res.status(404).json({ error: 'Position not found or not currently published.' })
        return res.json({ job: mapJobRow(job), departments })
      }

      const { data: jobs, error: jErr } = await db
        .from('hm_career_jobs')
        .select('*, department:hm_career_departments(slug, name)')
        .eq('status', 'published')
        .order('sort_order', { ascending: true })
      if (jErr) throw jErr

      return res.json({
        departments: (departments || []).map(d => ({
          id: d.id,
          slug: d.slug,
          name: d.name,
          description: d.description,
          sortOrder: d.sort_order,
        })),
        jobs: (jobs || []).map(mapJobRow),
      })
    } catch {
      return res.status(503).json({
        error: 'Careers directory is temporarily unavailable.',
        departments: [],
        jobs: [],
      })
    }
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed.' })
  }

  const body = (req.body || {}) as Record<string, unknown>

  // Honeypot spam defense (silent success without persisting spam)
  if (typeof body.companyWebsite === 'string' && body.companyWebsite.trim().length > 0) {
    return res.status(200).json({ saved: true, applicationRef: 'HM-INT-RECEIVED', confirmationEmailSent: false })
  }

  const ipHash = getClientIpHash(req)
  if (!checkRateLimit(`career-apply:${ipHash}`, MAX_APPLICATIONS_PER_WINDOW)) {
    return res.status(429).json({ error: 'Too many submissions from this connection. Please wait a few minutes and retry.' })
  }

  const jobSlug = cleanText(body.jobSlug, 120)
  const fullName = cleanText(body.fullName, 120)
  const email = cleanText(body.email, 160).toLowerCase()
  const city = cleanText(body.city, 100)
  const educationStatus = cleanText(body.educationStatus, 140)
  const relevantSkills = cleanText(body.relevantSkills, 1200)
  const availability = cleanText(body.availability, 240)
  const whyHelpamart = cleanText(body.whyHelpamart, 2500)
  const roleQuestionAnswer = cleanText(body.roleQuestionAnswer, 2500)
  const idempotencyKey = cleanText(body.idempotencyKey, 120)

  if (!jobSlug || !/^[a-z0-9-]+$/.test(jobSlug)) return res.status(400).json({ error: 'Please select a valid internship role.' })
  if (fullName.length < 2) return res.status(400).json({ error: 'Please enter your full name.' })
  if (!isSafeEmailAddress(email)) return res.status(400).json({ error: 'Please enter a valid email address.' })
  if (city.length < 2) return res.status(400).json({ error: 'Please enter your current city.' })
  if (educationStatus.length < 2) return res.status(400).json({ error: 'Please share your current education or professional status.' })
  if (relevantSkills.length < 3) return res.status(400).json({ error: 'Please list your relevant skills.' })
  if (availability.length < 2) return res.status(400).json({ error: 'Please enter your availability.' })
  if (whyHelpamart.length < 20) return res.status(400).json({ error: 'Please share at least a sentence on why you want to join Helpamart.' })
  if (roleQuestionAnswer.length < 15) return res.status(400).json({ error: 'Please answer the role-specific question.' })
  if (body.unpaidAcknowledged !== true) return res.status(400).json({ error: 'Please acknowledge that this is an unpaid internship.' })
  if (body.privacyAcknowledged !== true) return res.status(400).json({ error: 'Please agree to the privacy acknowledgement to apply.' })

  const resumeCheck = validatePdfResume(
    typeof body.resumeBase64 === 'string' ? body.resumeBase64 : '',
    typeof body.resumeFileName === 'string' ? body.resumeFileName : '',
  )
  if (!resumeCheck.ok) {
    return res.status(400).json({ error: resumeCheck.error })
  }

  let linkedinUrl: string | null = null
  let githubUrl: string | null = null
  let portfolioUrl: string | null = null
  try {
    linkedinUrl = cleanOptionalUrl(body.linkedinUrl)
    githubUrl = cleanOptionalUrl(body.githubUrl)
    portfolioUrl = cleanOptionalUrl(body.portfolioUrl)
  } catch (urlErr: any) {
    return res.status(400).json({ error: urlErr?.message || 'Please check your submitted URLs.' })
  }

  const phone = cleanText(body.phone, 30) || null
  if (phone && !/^[+0-9 ()-]{7,25}$/.test(phone)) {
    return res.status(400).json({ error: 'Please enter a valid phone number or leave it blank.' })
  }
  const collegeUniversity = cleanText(body.collegeUniversity, 180) || null
  const degreeSpecialization = cleanText(body.degreeSpecialization, 180) || null
  const graduationYear = cleanText(body.graduationYear, 20) || null
  const projectLinks = cleanText(body.projectLinks, 1000) || null
  const previousExperience = cleanText(body.previousExperience, 2000) || null
  const additionalInfo = cleanText(body.additionalInfo, 1500) || null

  const safeIdem = idempotencyKey.length >= 12
    ? idempotencyKey
    : createHash('sha256').update(`${jobSlug}:${email}:${resumeCheck.sha256}`).digest('hex')

  try {
    const db = serverDb()

    // Idempotent retry check
    const { data: existingIdem } = await db
      .from('hm_career_applications')
      .select('id, application_ref, job_title')
      .eq('idempotency_key', safeIdem)
      .maybeSingle()
    if (existingIdem) {
      return res.json({
        saved: true,
        duplicate: true,
        applicationRef: existingIdem.application_ref,
        jobTitle: existingIdem.job_title,
        confirmationEmailSent: false,
      })
    }

    // Verify target role is currently published (never accept applications for draft/closed roles)
    const { data: job, error: jErr } = await db
      .from('hm_career_jobs')
      .select('id, slug, title, role_question, status, department:hm_career_departments(name)')
      .eq('slug', jobSlug)
      .maybeSingle()
    if (jErr) throw jErr
    if (!job || job.status !== 'published') {
      return res.status(400).json({ error: 'This position is not currently accepting applications.' })
    }

    const departmentName = (job.department as any)?.name || 'General'

    // Upload resume strictly to private quarantine prefix with randomized filename
    const objectPath = `quarantine/${randomBytes(16).toString('hex')}.pdf`
    const upload = await db.storage.from('career-resumes').upload(objectPath, resumeCheck.buffer, {
      contentType: 'application/pdf',
      upsert: false,
    })
    if (upload.error) {
      return res.status(503).json({ error: 'Could not securely store your resume. Please retry.' })
    }

    const refCode = `HM-INT-${new Date().getUTCFullYear()}-${randomBytes(3).toString('hex').toUpperCase()}`
    const submittedAt = new Date().toISOString()

    const { data: inserted, error: iErr } = await db
      .from('hm_career_applications')
      .insert({
        application_ref: refCode,
        job_id: job.id,
        job_slug: job.slug,
        job_title: job.title,
        department_name: departmentName,
        idempotency_key: safeIdem,
        full_name: fullName,
        email,
        email_normalized: email,
        city,
        education_status: educationStatus,
        relevant_skills: relevantSkills,
        availability,
        why_helpamart: whyHelpamart,
        role_question_prompt: job.role_question,
        role_question_answer: roleQuestionAnswer,
        phone,
        college_university: collegeUniversity,
        degree_specialization: degreeSpecialization,
        graduation_year: graduationYear,
        linkedin_url: linkedinUrl,
        github_url: githubUrl,
        portfolio_url: portfolioUrl,
        project_links: projectLinks,
        previous_experience: previousExperience,
        additional_info: additionalInfo,
        resume_object_path: objectPath,
        resume_original_name: resumeCheck.safeName,
        resume_size_bytes: resumeCheck.buffer.length,
        resume_sha256: resumeCheck.sha256,
        resume_scan_status: 'quarantined',
        unpaid_acknowledged: true,
        privacy_acknowledged: true,
        status: 'received',
      })
      .select('id, application_ref, job_title')
      .single()

    if (iErr) {
      // Remove orphaned resume object on DB failure
      await db.storage.from('career-resumes').remove([objectPath]).catch(() => {})
      if (iErr.code === '23505') {
        return res.status(409).json({
          error: 'You have already submitted an active application for this role using this email address.',
        })
      }
      throw iErr
    }

    await db.from('hm_career_application_events').insert({
      application_id: inserted.id,
      event_type: 'submitted',
      next_status: 'received',
      metadata: { job_slug: job.slug },
    })

    // Generate short-lived signed download link only for the private internal notification email
    let signedUrl: string | null = null
    try {
      const signed = await db.storage.from('career-resumes').createSignedUrl(objectPath, 3600, { download: resumeCheck.safeName })
      if (!signed.error && signed.data?.signedUrl) signedUrl = signed.data.signedUrl
    } catch {
      signedUrl = null
    }

    const emailResult = await dispatchCareerAndApplicantEmails({
      db,
      applicationId: inserted.id,
      data: {
        applicationRef: inserted.application_ref,
        jobTitle: job.title,
        departmentName,
        fullName,
        email,
        phone,
        city,
        educationStatus,
        collegeUniversity,
        degreeSpecialization,
        graduationYear,
        relevantSkills,
        availability,
        linkedinUrl,
        githubUrl,
        portfolioUrl,
        projectLinks,
        previousExperience,
        whyHelpamart,
        roleQuestionPrompt: job.role_question,
        roleQuestionAnswer,
        additionalInfo,
        resumeFileName: resumeCheck.safeName,
        resumeSizeBytes: resumeCheck.buffer.length,
        resumeSignedUrl: signedUrl,
        submittedAt,
        adminReviewUrl: 'https://helpamart.com/admin/careers',
      },
    })

    return res.status(201).json({
      saved: true,
      applicationRef: inserted.application_ref,
      jobTitle: inserted.job_title,
      confirmationEmailSent: emailResult.applicantSent,
      notificationQueued: emailResult.queued,
    })
  } catch {
    return res.status(503).json({
      error: 'We could not save your application right now. Your form is still here—please try again shortly.',
    })
  }
}

export async function handleContactEnquiry(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' })

  const contentLength = Number(req.headers['content-length'] || 0)
  if (contentLength > MAX_CONTACT_BODY_BYTES) {
    return res.status(413).json({ error: 'Message payload is too large.' })
  }

  const body = (req.body || {}) as Record<string, unknown>
  if (typeof body.companyWebsite === 'string' && body.companyWebsite.trim().length > 0) {
    return res.status(200).json({ saved: true, referenceId: 'HM-MSG-RECEIVED', emailSent: false, queued: false })
  }

  let db = null
  try {
    db = serverDb()
  } catch {
    db = null
  }

  const ipHash = getClientIpHash(req)
  const ipLimit = await takeRateLimit({
    db,
    scope: `contact:ip:${ipHash}`,
    windowSeconds: CONTACT_IP_WINDOW_SECONDS,
    ceiling: CONTACT_IP_LIMIT,
  })
  if (!ipLimit.allowed) {
    return res.status(429).json({ error: 'Too many messages sent recently. Please try again in a few minutes.' })
  }

  const name = sanitizeHeaderValue(cleanText(body.name, 120), 120)
  const email = cleanText(body.email, 160).toLowerCase()
  const topic = sanitizeHeaderValue(cleanText(body.topic, 120) || 'General enquiry', 120)
  const message = cleanText(body.message, 4000)

  if (name.length < 2) return res.status(400).json({ error: 'Please enter your name.' })
  if (!isSafeEmailAddress(email)) return res.status(400).json({ error: 'Please enter a valid email address.' })
  if (message.length < 10) return res.status(400).json({ error: 'Please share at least a few words about how we can help.' })

  const emailHash = createHash('sha256').update(email).digest('hex').slice(0, 16)
  const emailLimit = await takeRateLimit({
    db,
    scope: `contact:email:${emailHash}`,
    windowSeconds: CONTACT_EMAIL_WINDOW_SECONDS,
    ceiling: CONTACT_EMAIL_LIMIT,
  })
  if (!emailLimit.allowed) {
    return res.status(429).json({ error: 'We have already received several recent messages from this email address. Please try again later.' })
  }

  // Deterministic short-window duplicate protection (same email + message within 1 hour)
  const dedupeKey = createHash('sha256').update(`${email}:${topic}:${message}`).digest('hex').slice(0, 16)
  const dedupe = await takeRateLimit({
    db,
    scope: `contact:dedupe:${dedupeKey}`,
    windowSeconds: 60 * 60,
    ceiling: 1,
  })
  if (!dedupe.allowed) {
    return res.status(409).json({ error: 'This exact message was already submitted recently. Please check your inbox or wait before resending.' })
  }

  const referenceId = `HM-MSG-${new Date().getUTCFullYear()}-${randomBytes(3).toString('hex').toUpperCase()}`

  const result = await dispatchContactEnquiryEmail({
    db,
    ipHash,
    data: {
      referenceId,
      name,
      email,
      topic,
      message,
      submittedAt: new Date().toISOString(),
    },
  })

  // Report success only when the enquiry was durably stored or accepted by SMTP.
  // Never show a false confirmation or pretend queued emails were already delivered.
  if (!result.saved) {
    return res.status(503).json({
      error: 'Message delivery is temporarily unavailable. Please email hello@helpamart.com directly.',
    })
  }

  return res.status(200).json({
    saved: true,
    referenceId,
    emailSent: result.sent,
    queued: result.queued,
    acknowledged: result.acknowledged,
  })
}
