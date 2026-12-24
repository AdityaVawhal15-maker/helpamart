import { randomBytes } from 'node:crypto'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { serverDb } from './_auth.js'
import { enqueueEmailJob, isMissingTableError, isSafeEmailAddress, sanitizeHeaderValue, takeRateLimit } from './_emailService.js'

const AI_COURSE_SLUG = 'ai-development'
const AI_COURSE_TITLE = 'AI Development: From Curiosity to Creation'
const AI_COURSE_DATE = '25 January 2027'
const AI_COURSE_PRICE_CENTS = 900

export async function handlePublicCourses(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'private, no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' })

  const body = (req.body || {}) as Record<string, unknown>
  const courseSlug = String(body.courseSlug || '').trim()
  const fullName = sanitizeHeaderValue(String(body.fullName || ''), 120)
  const email = String(body.email || '').trim().toLowerCase().slice(0, 160)
  const phone = body.phone ? sanitizeHeaderValue(String(body.phone), 25) : null
  const currentStatus = sanitizeHeaderValue(String(body.currentStatus || 'Student'), 80)
  const institution = body.institution ? sanitizeHeaderValue(String(body.institution), 160) : null
  const aiLevel = sanitizeHeaderValue(String(body.aiLevel || 'Complete beginner'), 80)
  const codingExperience = sanitizeHeaderValue(String(body.codingExperience || 'No coding yet'), 100)
  const learningObjective = String(body.learningObjective || '').trim().slice(0, 800)
  const preferredLanguage = sanitizeHeaderValue(String(body.preferredLanguage || 'English'), 60)

  if (courseSlug !== AI_COURSE_SLUG) return res.status(400).json({ error: 'Invalid course selection.' })
  if (fullName.length < 2) return res.status(400).json({ error: 'Please enter your full name.' })
  if (!isSafeEmailAddress(email)) return res.status(400).json({ error: 'Please enter a valid email address.' })
  if (learningObjective.length < 10) return res.status(400).json({ error: 'Please share your learning objective.' })
  if (body.consentAccepted !== true) return res.status(400).json({ error: 'Please accept the terms and privacy notice.' })

  const db = serverDb()
  const rate = await takeRateLimit({ db, scope: `course:${email}`, windowSeconds: 3600, ceiling: 3 })
  if (!rate.allowed) return res.status(429).json({ error: 'Too many registration attempts. Please try again later.' })

  const referenceId = `HM-CRS-${new Date().getUTCFullYear()}-${randomBytes(3).toString('hex').toUpperCase()}`

  const { error: insertError } = await db.from('hm_course_registrations').insert({
    reference_id: referenceId,
    course_slug: AI_COURSE_SLUG,
    course_title: AI_COURSE_TITLE,
    amount_cents: AI_COURSE_PRICE_CENTS,
    currency: 'INR',
    full_name: fullName,
    email,
    phone,
    current_status: currentStatus,
    institution,
    ai_level: aiLevel,
    coding_experience: codingExperience,
    learning_objective: learningObjective,
    preferred_language: preferredLanguage,
    enrollment_status: 'interest_registered',
    payment_status: 'awaiting_payment',
  })

  if (insertError) {
    if ((insertError as { code?: string }).code === '23505') {
      return res.status(409).json({ error: 'You are already registered for this course with this email address.' })
    }
    if (isMissingTableError(insertError)) {
      return res.status(503).json({ error: 'Course registration database migration is pending owner approval.' })
    }
    return res.status(503).json({ error: 'Could not save your registration right now. Please retry.' })
  }

  // Queue owner & participant notifications durably (respects open SMTP circuit breaker).
  const ownerInbox = process.env.CONTACT_NOTIFICATION_EMAIL || process.env.CAREERS_NOTIFICATION_EMAIL || process.env.ADMIN_NOTIFICATION_EMAIL || ''
  if (isSafeEmailAddress(ownerInbox)) {
    await enqueueEmailJob(db, {
      referenceId,
      kind: 'course_owner',
      idempotencyKey: `course_owner:${referenceId}`,
      recipientEmail: ownerInbox,
      subject: `New AI Course Registration — ${referenceId}`,
      textBody: `New registration for ${AI_COURSE_TITLE} (${AI_COURSE_DATE}).\nReference: ${referenceId}\nName: ${fullName}\nEmail: ${email}\nStatus: ${currentStatus}\nAI Level: ${aiLevel}\nObjective: ${learningObjective}\nFee: ₹9 INR (awaiting payment)`,
      status: 'paused',
      lastErrorCode: 'CIRCUIT_OPEN',
      lastError: 'Queued safely while SMTP circuit breaker is paused',
    })
  }

  await enqueueEmailJob(db, {
    referenceId,
    kind: 'course_participant',
    idempotencyKey: `course_participant:${referenceId}`,
    recipientEmail: email,
    replyTo: 'hello@helpamart.com',
    subject: `Your Helpamart AI Learning Journey — ${referenceId}`,
    textBody: `Hi ${fullName},\n\nThank you for registering interest in ${AI_COURSE_TITLE} (${AI_COURSE_DATE}).\nReference: ${referenceId}\nFee: ₹9 INR\nStatus: Interest registered (awaiting payment)\n\nSupport: hello@helpamart.com`,
    status: 'paused',
    lastErrorCode: 'CIRCUIT_OPEN',
    lastError: 'Queued safely while SMTP circuit breaker is paused',
  })

  return res.status(201).json({
    saved: true,
    referenceId,
    enrollmentStatus: 'interest_registered',
    paymentStatus: 'awaiting_payment',
    amountCents: AI_COURSE_PRICE_CENTS,
  })
}
