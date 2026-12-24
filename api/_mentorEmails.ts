import type { SupabaseClient } from '@supabase/supabase-js'
import {
  enqueueEmailJob,
  isSafeEmailAddress,
  resolveFromAddress,
  sanitizeHeaderValue,
  sendEmailSafe,
  type SmtpTransportLike,
} from './_emailService.js'

export type MentorEmailKind =
  | 'mentor_application_received'
  | 'mentor_application_owner'
  | 'mentor_changes_requested'
  | 'mentor_resubmitted'
  | 'mentor_approved'
  | 'mentor_rejected'
  | 'mentor_suspended'
  | 'mentor_reinstated'

export interface MentorEmailPayload {
  kind: MentorEmailKind
  mentorId: string
  mentorName: string
  mentorEmail?: string | null
  mentorSlug?: string | null
  reason?: string | null
  sections?: string[]
  revisionId?: string
}

function escapeHtml(value: string | null | undefined): string {
  if (!value) return ''
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function wrapEmail(title: string, badge: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px 16px;background:#FAF7F0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#151515;">
  <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #EAE7E0;border-radius:16px;overflow:hidden;">
    <div style="background:#151515;padding:28px;color:#FFFFFF;">
      <p style="margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#C9EE8B;">${escapeHtml(badge)}</p>
      <h1 style="margin:0;font-size:22px;font-weight:600;line-height:1.25;">${escapeHtml(title)}</h1>
    </div>
    <div style="padding:28px;font-size:15px;line-height:1.65;color:#151515;">
      ${bodyHtml}
      <div style="margin-top:28px;padding-top:18px;border-top:1px solid #EAE7E0;font-size:13px;color:#5E5B56;">
        <p style="margin:0;">Need help? Contact <a href="mailto:hello@helpamart.com" style="color:#151515;font-weight:600;text-decoration:underline;">hello@helpamart.com</a></p>
        <p style="margin:6px 0 0;">Helpamart · Learn. Grow. Belong. · <a href="https://helpamart.com" style="color:#5E5B56;text-decoration:none;">helpamart.com</a></p>
      </div>
    </div>
  </div>
</body>
</html>`
}

function actionButton(label: string, href: string, variant: 'ink' | 'outline' = 'ink'): string {
  const style =
    variant === 'ink'
      ? 'display:inline-block;padding:11px 20px;background:#151515;color:#FFFFFF;text-decoration:none;border-radius:9999px;font-size:13px;font-weight:600;margin-right:10px;margin-top:8px;'
      : 'display:inline-block;padding:10px 18px;border:1px solid #151515;color:#151515;text-decoration:none;border-radius:9999px;font-size:13px;font-weight:600;margin-right:10px;margin-top:8px;'
  return `<a href="${escapeHtml(href)}" style="${style}">${escapeHtml(label)}</a>`
}

export function buildMentorEmail(payload: MentorEmailPayload): { subject: string; html: string; text: string } {
  const name = sanitizeHeaderValue(payload.mentorName || 'Mentor', 80)
  const profileUrl = payload.mentorSlug ? `https://helpamart.com/mentor/${encodeURIComponent(payload.mentorSlug)}` : 'https://helpamart.com/find-mentor'
  const dashboardUrl = 'https://helpamart.com/mentor-dashboard'
  const onboardingUrl = 'https://helpamart.com/become-a-mentor'
  const adminUrl = 'https://helpamart.com/admin'
  const reason = payload.reason?.trim() || ''
  const sections = (payload.sections || []).filter(Boolean).map(s => sanitizeHeaderValue(s, 60))

  switch (payload.kind) {
    case 'mentor_approved': {
      const subject = 'Welcome to Helpamart — Your Mentor Profile Is Approved!'
      const body = `
        <p style="margin:0 0 16px;">Congratulations, <strong>${escapeHtml(name)}</strong>!</p>
        <p style="margin:0 0 16px;">We are delighted to welcome you to the Helpamart mentor community.</p>
        <p style="margin:0 0 16px;">Your mentor profile has been reviewed and approved by our team. Your profile is now live on Helpamart, and students can discover your expertise and book mentorship sessions with you.</p>
        <p style="margin:0 0 16px;">Your knowledge, experience and guidance have the power to make a meaningful difference in someone's journey.</p>
        <p style="margin:0 0 20px;">We are excited to have you as part of our mission to make quality mentorship accessible to everyone.</p>
        <p style="margin:0 0 20px;">Welcome aboard!<br><strong>Team Helpamart</strong></p>
        <div>
          ${actionButton('View My Profile', profileUrl, 'ink')}
          ${actionButton('Mentor Dashboard', dashboardUrl, 'outline')}
        </div>`
      const text = [
        `Congratulations, ${name}!`,
        '',
        'We are delighted to welcome you to the Helpamart mentor community.',
        '',
        'Your mentor profile has been reviewed and approved by our team. Your profile is now live on Helpamart, and students can discover your expertise and book mentorship sessions with you.',
        '',
        "Your knowledge, experience and guidance have the power to make a meaningful difference in someone's journey.",
        '',
        'We are excited to have you as part of our mission to make quality mentorship accessible to everyone.',
        '',
        'Welcome aboard!',
        'Team Helpamart',
        '',
        `View My Profile: ${profileUrl}`,
        `Mentor Dashboard: ${dashboardUrl}`,
        'Support: hello@helpamart.com',
      ].join('\n')
      return { subject, html: wrapEmail('Your Mentor Profile Is Live', 'Helpamart Mentors', body), text }
    }

    case 'mentor_changes_requested': {
      const subject = 'Action needed — Updates requested on your Helpamart mentor application'
      const sectionList = sections.length
        ? `<ul style="margin:12px 0;padding-left:20px;">${sections.map(s => `<li>${escapeHtml(s)}</li>`).join('')}</ul>`
        : ''
      const body = `
        <p style="margin:0 0 16px;">Hi ${escapeHtml(name)},</p>
        <p style="margin:0 0 16px;">Thank you for applying to mentor on Helpamart. Before we publish your profile, please review and update the following details:</p>
        ${sectionList}
        ${reason ? `<div style="margin:16px 0;padding:16px;background:#FAF7F0;border:1px solid #EAE7E0;border-radius:12px;"><p style="margin:0;white-space:pre-wrap;">${escapeHtml(reason)}</p></div>` : ''}
        <p style="margin:0 0 20px;">Once you update and resubmit your application, our team will review it again.</p>
        <div>${actionButton('Update My Application', onboardingUrl, 'ink')}${actionButton('Mentor Dashboard', dashboardUrl, 'outline')}</div>`
      const text = [
        `Hi ${name},`,
        '',
        'Before we publish your Helpamart mentor profile, please update the following:',
        sections.length ? `Sections: ${sections.join(', ')}` : '',
        reason ? `\nFeedback:\n${reason}` : '',
        '',
        `Update your application: ${onboardingUrl}`,
        `Mentor Dashboard: ${dashboardUrl}`,
      ].filter(Boolean).join('\n')
      return { subject, html: wrapEmail('Updates requested on your application', 'Helpamart Mentors', body), text }
    }

    case 'mentor_rejected': {
      const subject = 'Update on your Helpamart mentor application'
      const body = `
        <p style="margin:0 0 16px;">Hi ${escapeHtml(name)},</p>
        <p style="margin:0 0 16px;">Thank you for taking the time to apply to become a mentor on Helpamart.</p>
        <p style="margin:0 0 16px;">After carefully reviewing your application, we are unable to approve it at this time.</p>
        ${reason ? `<div style="margin:16px 0;padding:16px;background:#FAF7F0;border:1px solid #EAE7E0;border-radius:12px;"><p style="margin:0;white-space:pre-wrap;">${escapeHtml(reason)}</p></div>` : ''}
        <p style="margin:0 0 16px;">If you have questions or updated information to share, feel free to reach out to <a href="mailto:hello@helpamart.com">hello@helpamart.com</a>.</p>`
      const text = `Hi ${name},\n\nThank you for applying to become a mentor on Helpamart. After review, we are unable to approve your application at this time.\n${reason ? `\nReason: ${reason}\n` : ''}\nSupport: hello@helpamart.com`
      return { subject, html: wrapEmail('Application decision', 'Helpamart Mentors', body), text }
    }

    case 'mentor_suspended': {
      const subject = 'Important — Your Helpamart mentor profile has been paused'
      const body = `
        <p style="margin:0 0 16px;">Hi ${escapeHtml(name)},</p>
        <p style="margin:0 0 16px;">Your Helpamart mentor profile has been temporarily suspended and is no longer visible for new bookings. Existing confirmed bookings and historical records remain preserved.</p>
        ${reason ? `<div style="margin:16px 0;padding:16px;background:#FAF7F0;border:1px solid #EAE7E0;border-radius:12px;"><p style="margin:0;white-space:pre-wrap;">${escapeHtml(reason)}</p></div>` : ''}
        <div>${actionButton('View Mentor Dashboard', dashboardUrl, 'ink')}</div>`
      const text = `Hi ${name},\n\nYour Helpamart mentor profile has been suspended and paused from new bookings. Existing records remain preserved.\n${reason ? `\nReason: ${reason}\n` : ''}\nDashboard: ${dashboardUrl}`
      return { subject, html: wrapEmail('Mentor profile suspended', 'Helpamart Mentors', body), text }
    }

    case 'mentor_reinstated': {
      const subject = 'Good news — Your Helpamart mentor profile is active again'
      const body = `
        <p style="margin:0 0 16px;">Hi ${escapeHtml(name)},</p>
        <p style="margin:0 0 16px;">Your Helpamart mentor profile has been reinstated and is now visible to learners again.</p>
        <div>${actionButton('View My Profile', profileUrl, 'ink')}${actionButton('Mentor Dashboard', dashboardUrl, 'outline')}</div>`
      const text = `Hi ${name},\n\nYour Helpamart mentor profile has been reinstated and is live again.\nProfile: ${profileUrl}\nDashboard: ${dashboardUrl}`
      return { subject, html: wrapEmail('Mentor profile reinstated', 'Helpamart Mentors', body), text }
    }

    case 'mentor_application_owner': {
      const subject = `New Mentor Application | ${name}`
      const body = `
        <p style="margin:0 0 16px;">A mentor application is ready for review in the Helpamart Admin Command Center.</p>
        <p style="margin:0 0 16px;"><strong>Applicant:</strong> ${escapeHtml(name)}<br><strong>Mentor ID:</strong> ${escapeHtml(payload.mentorId)}</p>
        <div>${actionButton('Review Application', adminUrl, 'ink')}</div>`
      const text = `New Mentor Application ready for review.\nApplicant: ${name}\nMentor ID: ${payload.mentorId}\nReview: ${adminUrl}`
      return { subject, html: wrapEmail('New mentor application', 'Helpamart Admin', body), text }
    }

    case 'mentor_resubmitted': {
      const subject = `Mentor Application Resubmitted | ${name}`
      const body = `
        <p style="margin:0 0 16px;"><strong>${escapeHtml(name)}</strong> has updated and resubmitted their mentor application for review.</p>
        <div>${actionButton('Review Resubmission', adminUrl, 'ink')}</div>`
      const text = `Mentor application resubmitted by ${name} (${payload.mentorId}).\nReview: ${adminUrl}`
      return { subject, html: wrapEmail('Application resubmitted', 'Helpamart Admin', body), text }
    }

    default: {
      const subject = 'We received your Helpamart mentor application'
      const body = `
        <p style="margin:0 0 16px;">Hi ${escapeHtml(name)},</p>
        <p style="margin:0 0 16px;">Your mentor application has been submitted successfully! Our team will carefully review your profile before publishing it on Helpamart.</p>
        <p style="margin:0 0 20px;">We'll notify you when your application status changes.</p>
        <div>${actionButton('View Application Status', dashboardUrl, 'ink')}</div>`
      const text = `Hi ${name},\n\nYour mentor application has been submitted successfully. Our team will carefully review your profile and notify you when your status changes.\nDashboard: ${dashboardUrl}`
      return { subject, html: wrapEmail('Application received', 'Helpamart Mentors', body), text }
    }
  }
}

export async function dispatchMentorNotification(opts: {
  db: SupabaseClient
  payload: MentorEmailPayload
  env?: Record<string, string | undefined>
  transport?: SmtpTransportLike | null
}): Promise<{ status: 'sent' | 'queued' | 'paused' | 'failed'; errorClass?: string }> {
  const env = opts.env ?? process.env
  const isOwnerTarget = opts.payload.kind === 'mentor_application_owner' || opts.payload.kind === 'mentor_resubmitted'
  const rawRecipient = isOwnerTarget
    ? env.CONTACT_NOTIFICATION_EMAIL || env.CAREERS_NOTIFICATION_EMAIL || env.ADMIN_NOTIFICATION_EMAIL
    : opts.payload.mentorEmail
  const recipient = rawRecipient?.trim() || ''

  if (!isSafeEmailAddress(recipient)) {
    return { status: 'failed', errorClass: 'invalid_recipient' }
  }

  const msg = buildMentorEmail(opts.payload)
  const from = resolveFromAddress('Helpamart', env)
  const ref = `${opts.payload.kind}:${opts.payload.mentorId.slice(0, 8)}`
  const idempotencyKey = `${opts.payload.kind}:${opts.payload.mentorId}:${opts.payload.revisionId || 'latest'}`

  const sendRes = await sendEmailSafe({
    referenceId: ref,
    kind: opts.payload.kind,
    idempotencyKey,
    to: recipient,
    from,
    replyTo: 'hello@helpamart.com',
    subject: msg.subject,
    html: msg.html,
    text: msg.text,
    maxRetries: 1,
    db: opts.db,
    env,
    transport: opts.transport,
  })

  if (sendRes.sent) return { status: 'sent' }

  const shouldPause = Boolean(
    sendRes.circuitOpened ||
      sendRes.errorClass === 'auth_failed' ||
      sendRes.errorClass === 'account_suspended' ||
      sendRes.errorClass === 'circuit_open' ||
      sendRes.errorClass === 'config_missing',
  )

  const queued = await enqueueEmailJob(opts.db, {
    referenceId: ref,
    kind: opts.payload.kind,
    idempotencyKey,
    recipientEmail: recipient,
    replyTo: 'hello@helpamart.com',
    subject: msg.subject,
    htmlBody: msg.html,
    textBody: msg.text,
    status: shouldPause ? 'paused' : 'queued',
    lastErrorCode: sendRes.errorCode,
    lastError: sendRes.errorSummary,
  })

  if (queued.ok) return { status: shouldPause ? 'paused' : 'queued', errorClass: sendRes.errorClass }
  return { status: 'failed', errorClass: sendRes.errorClass }
}
