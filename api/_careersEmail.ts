import nodemailer from 'nodemailer'
import type { SupabaseClient } from '@supabase/supabase-js'

export type CareerEmailKind = 'career_internal' | 'career_applicant' | 'contact_enquiry'

export interface CareerApplicationEmailData {
  applicationRef: string
  jobTitle: string
  departmentName: string
  fullName: string
  email: string
  phone?: string | null
  city: string
  educationStatus: string
  collegeUniversity?: string | null
  degreeSpecialization?: string | null
  graduationYear?: string | null
  relevantSkills: string
  availability: string
  linkedinUrl?: string | null
  githubUrl?: string | null
  portfolioUrl?: string | null
  projectLinks?: string | null
  previousExperience?: string | null
  whyHelpamart: string
  roleQuestionPrompt: string
  roleQuestionAnswer: string
  additionalInfo?: string | null
  resumeFileName: string
  resumeSizeBytes: number
  resumeSignedUrl?: string | null
  submittedAt: string
  adminReviewUrl?: string | null
}

export interface ContactEnquiryEmailData {
  referenceId: string
  name: string
  email: string
  topic: string
  message: string
  submittedAt: string
}

export function sanitizeHeaderValue(value: string, maxLen = 180): string {
  return String(value ?? '')
    .replace(/[\r\n\0]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen)
}

export function escapeHtml(value: string | null | undefined): string {
  if (!value) return ''
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export function isSafeEmailAddress(email: string): boolean {
  const clean = email.trim()
  if (clean.length < 5 || clean.length > 160) return false
  if (/[\r\n\0,;<>]/.test(clean)) return false
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)
}

// Safe diagnostic mask: never print a full private recipient in logs.
export function maskRecipient(address: string): string {
  const clean = String(address ?? '').trim()
  const at = clean.lastIndexOf('@')
  if (at <= 0) return clean ? '***' : ''
  const local = clean.slice(0, at)
  const domain = clean.slice(at + 1)
  return `${local.slice(0, 1)}${'*'.repeat(Math.max(local.length - 1, 1))}@${domain}`
}

function getTransporter() {
  const host = process.env.SMTP_HOST?.trim()
  const user = process.env.SMTP_USER?.trim()
  const pass = process.env.SMTP_PASS?.trim()
  if (!host || !user || !pass) return null
  const port = Number(process.env.SMTP_PORT || 587)
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    connectionTimeout: 5000,
    socketTimeout: 8000,
    greetingTimeout: 5000,
    auth: { user, pass },
  })
}

function formatIst(iso: string): string {
  try {
    return (
      new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(iso)) + ' IST'
    )
  } catch {
    return iso
  }
}

export function resolvePrivateInbox(kind: 'careers' | 'contact', env: Record<string, string | undefined> = process.env): string | null {
  const raw =
    kind === 'careers'
      ? env.CAREERS_NOTIFICATION_EMAIL || env.CONTACT_NOTIFICATION_EMAIL || env.ADMIN_NOTIFICATION_EMAIL
      : env.CONTACT_NOTIFICATION_EMAIL || env.CAREERS_NOTIFICATION_EMAIL || env.ADMIN_NOTIFICATION_EMAIL
  const cleaned = raw?.trim() || ''
  return isSafeEmailAddress(cleaned) ? cleaned : null
}

function resolveFromAddress(label: string, env: Record<string, string | undefined> = process.env): string {
  const configured = env.SMTP_FROM?.trim()
  if (configured) {
    const angleMatch = configured.match(/<([^>]+)>/)
    const addr = (angleMatch ? angleMatch[1] : configured).trim()
    if (isSafeEmailAddress(addr)) return `${sanitizeHeaderValue(label, 60)} <${addr}>`
  }
  return `${sanitizeHeaderValue(label, 60)} <hello@helpamart.com>`
}

function row(label: string, value: string | null | undefined): string {
  if (!value || !String(value).trim()) return ''
  return `<tr>
    <td style="padding:8px 12px 8px 0;color:#5E5B56;font-size:13px;vertical-align:top;width:165px;border-bottom:1px solid #EAE7E0;">${escapeHtml(label)}</td>
    <td style="padding:8px 0;color:#151515;font-size:13px;line-height:1.5;border-bottom:1px solid #EAE7E0;white-space:pre-wrap;word-break:break-word;">${escapeHtml(value)}</td>
  </tr>`
}

function linkRow(label: string, url: string | null | undefined): string {
  if (!url || !/^https?:\/\//i.test(url.trim())) return ''
  const safe = escapeHtml(url.trim())
  return `<tr>
    <td style="padding:8px 12px 8px 0;color:#5E5B56;font-size:13px;vertical-align:top;width:165px;border-bottom:1px solid #EAE7E0;">${escapeHtml(label)}</td>
    <td style="padding:8px 0;font-size:13px;border-bottom:1px solid #EAE7E0;word-break:break-all;"><a href="${safe}" style="color:#4A3B8C;text-decoration:underline;">${safe}</a></td>
  </tr>`
}

export function buildInternalApplicationEmail(data: CareerApplicationEmailData) {
  const safeRole = sanitizeHeaderValue(data.jobTitle, 90)
  const safeName = sanitizeHeaderValue(data.fullName, 90)
  const subject = `New Internship Application | ${safeRole} | ${safeName}`
  const educationLine = [data.educationStatus, data.collegeUniversity, data.degreeSpecialization, data.graduationYear]
    .filter(Boolean)
    .join(' · ')
  const resumeSizeKb = Math.max(1, Math.round(data.resumeSizeBytes / 1024))

  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px 16px;background:#FAF7F0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#151515;">
  <div style="max-width:640px;margin:0 auto;background:#FFFFFF;border:1px solid #EAE7E0;border-radius:16px;overflow:hidden;">
    <div style="background:#151515;padding:28px 28px 24px;color:#FFFFFF;">
      <p style="margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#C9EE8B;">Helpamart Careers</p>
      <h1 style="margin:0;font-size:22px;font-weight:600;line-height:1.25;">New Internship Application</h1>
      <p style="margin:8px 0 0;font-size:14px;color:#D4D0C8;">${escapeHtml(data.jobTitle)} &middot; ${escapeHtml(data.departmentName)}</p>
    </div>
    <div style="padding:24px 28px;">
      <table role="presentation" style="width:100%;border-collapse:collapse;">
        ${row('Application ID', data.applicationRef)}
        ${row('Role', data.jobTitle)}
        ${row('Department', data.departmentName)}
        ${row('Applicant name', data.fullName)}
        ${row('Email', data.email)}
        ${row('Phone', data.phone)}
        ${row('City', data.city)}
        ${row('Education', educationLine)}
        ${row('Skills', data.relevantSkills)}
        ${row('Availability', data.availability)}
        ${row('Previous experience', data.previousExperience)}
        ${linkRow('LinkedIn', data.linkedinUrl)}
        ${linkRow('GitHub', data.githubUrl)}
        ${linkRow('Portfolio', data.portfolioUrl)}
        ${row('Project links', data.projectLinks)}
        ${row('Submitted at', formatIst(data.submittedAt))}
      </table>

      <div style="margin-top:22px;padding:16px 18px;background:#FAF7F0;border:1px solid #EAE7E0;border-radius:12px;">
        <p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#5E5B56;">Why Helpamart?</p>
        <p style="margin:0;font-size:14px;line-height:1.6;white-space:pre-wrap;color:#151515;">${escapeHtml(data.whyHelpamart)}</p>
      </div>

      <div style="margin-top:14px;padding:16px 18px;background:#FAF7F0;border:1px solid #EAE7E0;border-radius:12px;">
        <p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#5E5B56;">Role Question: ${escapeHtml(data.roleQuestionPrompt)}</p>
        <p style="margin:0;font-size:14px;line-height:1.6;white-space:pre-wrap;color:#151515;">${escapeHtml(data.roleQuestionAnswer)}</p>
      </div>

      ${data.additionalInfo ? `<div style="margin-top:14px;padding:16px 18px;background:#FAF7F0;border:1px solid #EAE7E0;border-radius:12px;">
        <p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#5E5B56;">Additional Information</p>
        <p style="margin:0;font-size:14px;line-height:1.6;white-space:pre-wrap;color:#151515;">${escapeHtml(data.additionalInfo)}</p>
      </div>` : ''}

      <div style="margin-top:22px;padding:16px 18px;border:1px solid #DCD6F5;background:#F7F5FD;border-radius:12px;">
        <p style="margin:0 0 8px;font-size:13px;font-weight:600;color:#151515;">Resume (Private Storage — ${escapeHtml(data.resumeFileName)}, ${resumeSizeKb} KB)</p>
        ${data.resumeSignedUrl ? `<a href="${escapeHtml(data.resumeSignedUrl)}" style="display:inline-block;padding:10px 16px;background:#151515;color:#FFFFFF;text-decoration:none;border-radius:9999px;font-size:13px;font-weight:600;">Download Resume (temporary link)</a>` : `<p style="margin:0;font-size:13px;color:#5E5B56;">Access this resume securely from the Helpamart Admin Careers panel.</p>`}
        ${data.adminReviewUrl ? `<p style="margin:12px 0 0;font-size:12px;"><a href="${escapeHtml(data.adminReviewUrl)}" style="color:#4A3B8C;font-weight:600;text-decoration:underline;">Open Admin Careers Review &rarr;</a></p>` : ''}
      </div>
    </div>
  </div>
</body>
</html>`

  const text = [
    `New Internship Application | ${safeRole} | ${safeName}`,
    `Application ID: ${data.applicationRef}`,
    `Department: ${data.departmentName}`,
    `Applicant: ${data.fullName}`,
    `Email: ${data.email}`,
    data.phone ? `Phone: ${data.phone}` : '',
    `City: ${data.city}`,
    `Education: ${educationLine}`,
    `Skills: ${data.relevantSkills}`,
    `Availability: ${data.availability}`,
    `Submitted: ${formatIst(data.submittedAt)}`,
    '',
    `Why Helpamart:\n${data.whyHelpamart}`,
    '',
    `Role Question (${data.roleQuestionPrompt}):\n${data.roleQuestionAnswer}`,
    data.additionalInfo ? `\nAdditional info:\n${data.additionalInfo}` : '',
    '',
    `Resume: ${data.resumeFileName} (${resumeSizeKb} KB) — stored privately.`,
    data.adminReviewUrl ? `Admin Review: ${data.adminReviewUrl}` : '',
  ]
    .filter(Boolean)
    .join('\n')

  return { subject, html, text }
}

export function buildApplicantConfirmationEmail(data: {
  applicationRef: string
  jobTitle: string
  fullName: string
}) {
  const firstName = sanitizeHeaderValue(data.fullName.trim().split(/\s+/)[0] || 'there', 60)
  const safeRole = sanitizeHeaderValue(data.jobTitle, 90)
  const subject = "We've received your application | Helpamart"

  const text = [
    `Hi ${firstName},`,
    '',
    `Thank you for applying for the ${safeRole} internship at Helpamart.`,
    '',
    'We appreciate the time and effort you have put into your application.',
    '',
    'Our team will review your application and contact you if your profile is shortlisted for the next stage.',
    '',
    `Application ID: ${data.applicationRef}`,
    `Position: ${safeRole}`,
    '',
    'Please remember that this is an unpaid internship with a certificate available upon successful completion. Future paid opportunities depend on performance and available positions.',
    '',
    'If you have any questions, feel free to contact hello@helpamart.com.',
    '',
    'Warm regards,',
    'Helpamart Careers Team',
    'https://helpamart.com',
  ].join('\n')

  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px 16px;background:#FAF7F0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#151515;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #EAE7E0;border-radius:16px;overflow:hidden;">
    <div style="background:#151515;padding:26px 28px;color:#FFFFFF;">
      <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#C9EE8B;">Helpamart Careers</p>
      <h1 style="margin:0;font-size:21px;font-weight:600;">Application received</h1>
    </div>
    <div style="padding:28px;font-size:15px;line-height:1.65;color:#151515;">
      <p style="margin:0 0 16px;">Hi ${escapeHtml(firstName)},</p>
      <p style="margin:0 0 16px;">Thank you for applying for the <strong>${escapeHtml(safeRole)}</strong> internship at Helpamart.</p>
      <p style="margin:0 0 16px;">We appreciate the time and effort you have put into your application.</p>
      <p style="margin:0 0 20px;">Our team will review your application and contact you if your profile is shortlisted for the next stage.</p>
      <div style="margin:0 0 20px;padding:16px 18px;background:#FAF7F0;border:1px solid #EAE7E0;border-radius:12px;font-size:14px;">
        <p style="margin:0 0 6px;"><span style="color:#5E5B56;">Application ID:</span> <strong>${escapeHtml(data.applicationRef)}</strong></p>
        <p style="margin:0;"><span style="color:#5E5B56;">Position:</span> <strong>${escapeHtml(safeRole)}</strong></p>
      </div>
      <p style="margin:0 0 16px;font-size:13px;color:#5E5B56;">Please remember that this is an unpaid internship with a certificate available upon successful completion. Future paid opportunities depend on performance and available positions.</p>
      <p style="margin:0 0 20px;font-size:14px;">If you have any questions, feel free to contact <a href="mailto:hello@helpamart.com" style="color:#151515;font-weight:600;text-decoration:underline;">hello@helpamart.com</a>.</p>
      <p style="margin:0;font-size:14px;">Warm regards,<br><strong>Helpamart Careers Team</strong><br><a href="https://helpamart.com" style="color:#5E5B56;text-decoration:none;">https://helpamart.com</a></p>
    </div>
  </div>
</body>
</html>`

  return { subject, html, text }
}

export function buildContactEnquiryEmail(data: ContactEnquiryEmailData) {
  const safeTopic = sanitizeHeaderValue(data.topic, 80)
  const subject = `New Helpamart Enquiry | ${sanitizeHeaderValue(data.referenceId, 64)}`

  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px 16px;background:#FAF7F0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#151515;">
  <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #EAE7E0;border-radius:16px;overflow:hidden;">
    <div style="background:#151515;padding:24px 28px;color:#FFFFFF;">
      <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#DCD6F5;">Helpamart Website Enquiry</p>
      <h1 style="margin:0;font-size:20px;font-weight:600;">${escapeHtml(safeTopic)}</h1>
    </div>
    <div style="padding:24px 28px;">
      <table role="presentation" style="width:100%;border-collapse:collapse;">
        ${row('Reference ID', data.referenceId)}
        ${row('Name', data.name)}
        ${row('Email', data.email)}
        ${row('Topic', data.topic)}
        ${row('Submitted at', formatIst(data.submittedAt))}
      </table>
      <div style="margin-top:20px;padding:16px 18px;background:#FAF7F0;border:1px solid #EAE7E0;border-radius:12px;">
        <p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#5E5B56;">Message</p>
        <p style="margin:0;font-size:14px;line-height:1.6;white-space:pre-wrap;color:#151515;">${escapeHtml(data.message)}</p>
      </div>
    </div>
  </div>
</body>
</html>`

  const text = [
    `Helpamart Website Enquiry | ${safeTopic}`,
    `Reference ID: ${data.referenceId}`,
    `Name: ${data.name}`,
    `Email: ${data.email}`,
    `Submitted: ${formatIst(data.submittedAt)}`,
    '',
    data.message,
  ].join('\n')

  return { subject, html, text }
}

export function buildContactAcknowledgementEmail(data: ContactEnquiryEmailData) {
  const firstName = sanitizeHeaderValue(data.name.trim().split(/\s+/)[0] || 'there', 60)
  const safeTopic = sanitizeHeaderValue(data.topic, 80)
  const subject = "We've received your message | Helpamart"

  const text = [
    `Hi ${firstName},`,
    '',
    'Thank you for reaching out to Helpamart. This is a confirmation that your message has reached our team.',
    '',
    `Reference ID: ${data.referenceId}`,
    `Topic: ${safeTopic}`,
    '',
    'Your message:',
    data.message,
    '',
    'A member of the Helpamart team will review your note and respond as soon as possible, usually within 2 working days.',
    '',
    'You can reply directly to this email, or write to hello@helpamart.com at any time.',
    '',
    'Warm regards,',
    'Helpamart Team',
    'https://helpamart.com',
  ].join('\n')

  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px 16px;background:#FAF7F0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#151515;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #EAE7E0;border-radius:16px;overflow:hidden;">
    <div style="background:#151515;padding:26px 28px;color:#FFFFFF;">
      <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#DCD6F5;">Helpamart</p>
      <h1 style="margin:0;font-size:21px;font-weight:600;">We&#39;ve received your message</h1>
    </div>
    <div style="padding:28px;font-size:15px;line-height:1.65;color:#151515;">
      <p style="margin:0 0 16px;">Hi ${escapeHtml(firstName)},</p>
      <p style="margin:0 0 16px;">Thank you for reaching out to Helpamart. This is a confirmation that your message has reached our team.</p>
      <div style="margin:0 0 20px;padding:16px 18px;background:#FAF7F0;border:1px solid #EAE7E0;border-radius:12px;font-size:14px;">
        <p style="margin:0 0 6px;"><span style="color:#5E5B56;">Reference ID:</span> <strong>${escapeHtml(data.referenceId)}</strong></p>
        <p style="margin:0;"><span style="color:#5E5B56;">Topic:</span> <strong>${escapeHtml(safeTopic)}</strong></p>
      </div>
      <div style="margin:0 0 20px;padding:16px 18px;background:#FAF7F0;border:1px solid #EAE7E0;border-radius:12px;">
        <p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#5E5B56;">Your message</p>
        <p style="margin:0;font-size:14px;line-height:1.6;white-space:pre-wrap;color:#151515;">${escapeHtml(data.message)}</p>
      </div>
      <p style="margin:0 0 16px;">A member of the Helpamart team will review your note and respond as soon as possible, usually within 2 working days.</p>
      <p style="margin:0 0 20px;font-size:14px;">You can reply directly to this email, or write to <a href="mailto:hello@helpamart.com" style="color:#151515;font-weight:600;text-decoration:underline;">hello@helpamart.com</a> at any time.</p>
      <p style="margin:0;font-size:14px;">Warm regards,<br><strong>Helpamart Team</strong><br><a href="https://helpamart.com" style="color:#5E5B56;text-decoration:none;">https://helpamart.com</a></p>
    </div>
  </div>
</body>
</html>`

  return { subject, html, text }
}

export async function dispatchCareerAndApplicantEmails(opts: {
  db: SupabaseClient
  applicationId: string
  data: CareerApplicationEmailData
  env?: Record<string, string | undefined>
}): Promise<{ internalSent: boolean; applicantSent: boolean; queued: boolean }> {
  const env = opts.env ?? process.env
  const transporter = getTransporter()
  const privateInbox = resolvePrivateInbox('careers', env)
  const from = resolveFromAddress('Helpamart Careers', env)

  let internalSent = false
  let applicantSent = false
  let queued = false

  // Queue helper for retry safety if SMTP or inbox config is temporarily unavailable
  const queueJob = async (kind: CareerEmailKind, errorMsg: string) => {
    try {
      const { error: queueError } = await opts.db.from('hm_career_email_queue').insert({
        kind,
        reference_id: opts.data.applicationRef,
        application_id: opts.applicationId,
        payload: {
          applicationRef: opts.data.applicationRef,
          jobTitle: opts.data.jobTitle,
          departmentName: opts.data.departmentName,
          fullName: opts.data.fullName,
          email: opts.data.email,
        },
        status: 'queued',
        attempts: 1,
        last_error: errorMsg.slice(0, 240),
        next_retry_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
      })
      // Supabase resolves with { error } rather than throwing; a missing table must never be
      // reported as a durable queue write.
      if (queueError) throw queueError
      queued = true
      await opts.db.from('hm_career_application_events').insert({
        application_id: opts.applicationId,
        event_type: 'email_queued',
        metadata: { kind },
      })
    } catch (error) {
      // Do not fail a safely persisted application, but never swallow the queue failure.
      console.error(
        `[career:${opts.data.applicationRef}] could not persist ${kind} notification to retry queue: ${String(
          (error as Error)?.message || '',
        )
          .replace(/\s+/g, ' ')
          .slice(0, 160)}`,
      )
    }
  }

  // 1. Internal notification (private inbox ONLY; Reply-To validated applicant email)
  if (transporter && privateInbox) {
    try {
      const msg = buildInternalApplicationEmail(opts.data)
      await transporter.sendMail({
        from,
        to: privateInbox,
        replyTo: isSafeEmailAddress(opts.data.email) ? sanitizeHeaderValue(opts.data.email, 160) : undefined,
        subject: msg.subject,
        html: msg.html,
        text: msg.text,
      })
      internalSent = true
      await opts.db.from('hm_career_application_events').insert({
        application_id: opts.applicationId,
        event_type: 'email_sent',
        metadata: { kind: 'career_internal' },
      })
    } catch {
      await queueJob('career_internal', 'smtp_delivery_failed')
    }
  } else {
    await queueJob('career_internal', privateInbox ? 'smtp_not_configured' : 'notification_inbox_not_configured')
  }

  // 2. Automatic applicant acknowledgement (never includes private inbox address)
  if (transporter && isSafeEmailAddress(opts.data.email)) {
    try {
      const confirm = buildApplicantConfirmationEmail({
        applicationRef: opts.data.applicationRef,
        jobTitle: opts.data.jobTitle,
        fullName: opts.data.fullName,
      })
      await transporter.sendMail({
        from,
        to: sanitizeHeaderValue(opts.data.email, 160),
        replyTo: 'hello@helpamart.com',
        subject: confirm.subject,
        html: confirm.html,
        text: confirm.text,
      })
      applicantSent = true
      await opts.db.from('hm_career_application_events').insert({
        application_id: opts.applicationId,
        event_type: 'email_sent',
        metadata: { kind: 'career_applicant' },
      })
    } catch {
      await queueJob('career_applicant', 'smtp_delivery_failed')
    }
  } else {
    await queueJob('career_applicant', 'smtp_not_configured')
  }

  return { internalSent, applicantSent, queued }
}

export async function dispatchContactEnquiryEmail(opts: {
  data: ContactEnquiryEmailData
  db?: SupabaseClient | null
  env?: Record<string, string | undefined>
}): Promise<{ sent: boolean; queued: boolean; acknowledged: boolean }> {
  const env = opts.env ?? process.env
  const transporter = getTransporter()
  const privateInbox = resolvePrivateInbox('contact', env)
  const from = resolveFromAddress('Helpamart Enquiries', env)
  const ref = opts.data.referenceId

  // Never fail silently: record exactly why the internal notification could not be attempted.
  if (!transporter) {
    console.error(`[contact:${ref}] SMTP transport unavailable — check SMTP_HOST/SMTP_USER/SMTP_PASS`)
  } else if (!privateInbox) {
    console.error(
      `[contact:${ref}] No valid internal notification inbox — set CONTACT_NOTIFICATION_EMAIL (or CAREERS_NOTIFICATION_EMAIL) to the owner inbox`,
    )
  }

  // 1. Internal owner notification FIRST. Transport acceptance alone is not proof of
  //    delivery, so we also inspect accepted/rejected envelopes before reporting success.
  let internalState: 'sent' | 'queued' | 'failed' = 'failed'
  if (transporter && privateInbox) {
    const msg = buildContactEnquiryEmail(opts.data)
    const message = {
      from,
      to: privateInbox,
      replyTo: isSafeEmailAddress(opts.data.email) ? sanitizeHeaderValue(opts.data.email, 160) : undefined,
      subject: msg.subject,
      html: msg.html,
      text: msg.text,
    }
    for (let attempt = 1; attempt <= 2 && internalState !== 'sent'; attempt++) {
      try {
        const info = await transporter.sendMail(message)
        const accepted = (info.accepted ?? []).map(String)
        const rejected = (info.rejected ?? []).map(String)
        const response = String(info.response ?? '').replace(/\s+/g, ' ').trim().slice(0, 160)
        console.info(
          `[contact:${ref}] owner attempt=${attempt} to=${maskRecipient(privateInbox)} accepted=[${accepted
            .map(maskRecipient)
            .join(',')}] rejected=[${rejected.map(maskRecipient).join(',')}] response="${response}"`,
        )
        if (accepted.length > 0 && rejected.length === 0) {
          internalState = 'sent'
        } else {
          console.error(
            `[contact:${ref}] owner recipient not accepted (accepted=${accepted.length} rejected=${rejected.length})`,
          )
        }
      } catch (error) {
        const err = error as { code?: string; message?: string }
        console.error(
          `[contact:${ref}] owner attempt=${attempt} failed code=${err?.code || 'n/a'} message=${String(err?.message || '')
            .replace(/\s+/g, ' ')
            .slice(0, 160)}`,
        )
      }
      if (internalState !== 'sent' && attempt < 2) await new Promise(resolve => setTimeout(resolve, 400))
    }
  }

  // 2. Durably persist the enquiry for retry if the transport did not accept it.
  if (internalState !== 'sent' && opts.db) {
    try {
      const { error: queueError } = await opts.db.from('hm_career_email_queue').insert({
        kind: 'contact_enquiry',
        reference_id: ref,
        payload: { referenceId: ref, topic: opts.data.topic, name: opts.data.name },
        status: 'queued',
        attempts: 1,
        last_error: privateInbox ? 'smtp_not_accepted' : 'inbox_not_configured',
        next_retry_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
      })
      // Supabase resolves with { error } rather than throwing; only treat the enquiry as
      // safely persisted when the insert actually succeeded.
      if (queueError) throw queueError
      internalState = 'queued'
    } catch (error) {
      console.error(
        `[contact:${ref}] could not persist enquiry to retry queue: ${String((error as Error)?.message || '')
          .replace(/\s+/g, ' ')
          .slice(0, 160)}`,
      )
    }
  }

  // 3. Visitor acknowledgement — only after the owner notification was accepted by the
  //    transport or safely persisted. Public sender/reply identity, never the private inbox.
  let acknowledged = false
  if (internalState !== 'failed' && transporter && isSafeEmailAddress(opts.data.email)) {
    try {
      const ack = buildContactAcknowledgementEmail(opts.data)
      const info = await transporter.sendMail({
        from,
        to: sanitizeHeaderValue(opts.data.email, 160),
        replyTo: 'hello@helpamart.com',
        subject: ack.subject,
        html: ack.html,
        text: ack.text,
      })
      acknowledged = (info.rejected ?? []).length === 0
      console.info(`[contact:${ref}] acknowledgement to=${maskRecipient(opts.data.email)} acknowledged=${acknowledged}`)
    } catch (error) {
      console.error(
        `[contact:${ref}] acknowledgement failed: ${String((error as Error)?.message || '')
          .replace(/\s+/g, ' ')
          .slice(0, 160)}`,
      )
    }
  }

  return { sent: internalState === 'sent', queued: internalState === 'queued', acknowledged }
}
