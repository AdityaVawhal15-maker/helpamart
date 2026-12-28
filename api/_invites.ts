import { createHash, randomBytes } from 'node:crypto'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { authorize, serverDb } from './_auth.js'
import {
  isMissingTableError,
  isSafeEmailAddress,
  sanitizeHeaderValue,
  sendEmailSafe,
  takeRateLimit,
} from './_emailService.js'

const OWNER_INBOX =
  process.env.CONTACT_NOTIFICATION_EMAIL?.trim() ||
  process.env.OWNER_NOTIFICATION_EMAIL?.trim() ||
  'ourhelpatrust10@gmail.com'

const MIN_SESSION_PRICE_CENTS = 4900
const MAX_SESSION_PRICE_CENTS = 5_000_000

export function hashInviteToken(rawToken: string): string {
  return createHash('sha256').update(rawToken.trim()).digest('hex')
}

export function maskEmail(email: string): string {
  const clean = email.trim()
  const at = clean.indexOf('@')
  if (at <= 1) return '***' + (at >= 0 ? clean.slice(at) : '')
  return clean[0] + '***' + clean.slice(at)
}

export function safeHttpsUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  try {
    const u = new URL(trimmed)
    if (u.protocol !== 'https:') return null
    return u.toString().slice(0, 400)
  } catch {
    return null
  }
}

function getAppOrigin(req: VercelRequest): string {
  const configured = process.env.APP_URL?.trim()
  if (configured?.startsWith('https://')) return configured.replace(/\/$/, '')
  if (process.env.VERCEL_ENV === 'production') return 'https://helpamart.com'
  const host = String(req.headers.host || 'helpamart.com').trim()
  const proto = host.startsWith('127.0.0.1') || host.startsWith('localhost') ? 'http' : 'https'
  return `${proto}://${host}`
}

function escHtml(v: string): string {
  return v
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function cleanPreparedDraft(raw: unknown): Record<string, unknown> {
  const d = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const name = typeof d.name === 'string' ? d.name.trim().slice(0, 120) : ''
  const role = typeof d.role === 'string' ? d.role.trim().slice(0, 140) : ''
  const headline = typeof d.headline === 'string' ? d.headline.trim().slice(0, 180) : ''
  const intro = typeof d.intro === 'string' ? d.intro.trim().slice(0, 400) : ''
  const about = typeof d.about === 'string' ? d.about.trim().slice(0, 4000) : ''
  const company = typeof d.company === 'string' ? d.company.trim().slice(0, 140) : ''
  const yearsExperience = Math.max(0, Math.min(60, Math.round(Number(d.yearsExperience || 0))))
  const categories = Array.isArray(d.categories)
    ? d.categories.map(x => String(x).trim()).filter(Boolean).slice(0, 6)
    : []
  const skills = Array.isArray(d.skills)
    ? d.skills.map(x => String(x).trim()).filter(Boolean).slice(0, 20)
    : []
  const languages = Array.isArray(d.languages) && d.languages.length
    ? d.languages.map(x => String(x).trim()).filter(Boolean).slice(0, 10)
    : ['English']
  const linkedinUrl = safeHttpsUrl(d.linkedinUrl) || ''
  const themeId = typeof d.themeId === 'string' && ['porcelain', 'ocean', 'midnight', 'lavender', 'terracotta', 'cobalt'].includes(d.themeId)
    ? d.themeId
    : 'porcelain'
  const rawSvc = (d.service && typeof d.service === 'object' ? d.service : {}) as Record<string, unknown>
  const priceCentsRaw = Math.round(Number(rawSvc.priceCents || 29900))
  const priceCents = Number.isFinite(priceCentsRaw)
    ? Math.max(MIN_SESSION_PRICE_CENTS, Math.min(MAX_SESSION_PRICE_CENTS, priceCentsRaw))
    : 29900
  const durationRaw = Math.round(Number(rawSvc.durationMinutes || 30))
  const durationMinutes = [15, 30, 45, 60].includes(durationRaw) ? durationRaw : 30
  const serviceTitle = typeof rawSvc.title === 'string' && rawSvc.title.trim()
    ? rawSvc.title.trim().slice(0, 120)
    : '1:1 Guidance Session'
  const serviceDescription = typeof rawSvc.description === 'string'
    ? rawSvc.description.trim().slice(0, 600)
    : 'Focused one-on-one session tailored to your goals and next steps.'

  return {
    name,
    role,
    headline,
    intro,
    about,
    company,
    yearsExperience,
    categories,
    skills,
    languages,
    linkedinUrl,
    themeId,
    service: {
      title: serviceTitle,
      description: serviceDescription,
      durationMinutes,
      priceCents,
      currency: 'INR',
      format: 'video',
      active: true,
    },
  }
}

export async function handleAssistedOnboardingRequest(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'private, no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' })

  const body = (req.body || {}) as Record<string, unknown>
  const name = sanitizeHeaderValue(String(body.name || ''), 120)
  const email = String(body.email || '').trim().toLowerCase().slice(0, 160)
  const linkedinUrl = safeHttpsUrl(body.linkedinUrl)
  const expertise = sanitizeHeaderValue(String(body.expertise || ''), 240)
  const experienceSummary = String(body.experienceSummary || '').trim().slice(0, 1200)
  const preferredLanguage = sanitizeHeaderValue(String(body.preferredLanguage || 'English'), 60)
  const notes = String(body.notes || '').trim().slice(0, 1200)

  if (name.length < 2) return res.status(400).json({ error: 'Please enter your full name.' })
  if (!isSafeEmailAddress(email)) return res.status(400).json({ error: 'Please enter a valid email address.' })
  if (body.linkedinUrl && !linkedinUrl) {
    return res.status(400).json({ error: 'LinkedIn or portfolio link must begin with https://' })
  }
  if (!expertise) return res.status(400).json({ error: 'Please mention your main area of expertise.' })

  const db = serverDb()
  const rate = await takeRateLimit({ db, scope: `assisted:${email}`, windowSeconds: 3600, ceiling: 4 })
  if (!rate.allowed) {
    return res.status(429).json({ error: 'Too many requests received for this email. Please try again later.' })
  }

  let callerUserId: string | null = null
  if (req.headers.authorization?.startsWith('Bearer ')) {
    const token = req.headers.authorization.slice(7).trim()
    if (token) {
      const { data } = await db.auth.getUser(token).catch(() => ({ data: { user: null } }))
      if (data?.user?.id) callerUserId = data.user.id
    }
  }

  const inserted = await db
    .from('hm_assisted_requests')
    .insert({
      user_id: callerUserId,
      name,
      email,
      linkedin_url: linkedinUrl,
      expertise,
      experience_summary: experienceSummary,
      preferred_language: preferredLanguage,
      notes,
      status: 'new',
    })
    .select('id, created_at')
    .single()

  if (inserted.error) {
    if (isMissingTableError(inserted.error)) {
      return res.status(503).json({
        migrationPending: true,
        error: 'Assisted onboarding requests are awaiting the upcoming database migration. You can still submit in ~90 seconds via Express Onboarding.',
      })
    }
    return res.status(500).json({ error: 'Could not save your assisted onboarding request.' })
  }

  const ref = `HM-AST-${inserted.data.id.slice(0, 8).toUpperCase()}`
  const origin = getAppOrigin(req)
  await Promise.all([
    sendEmailSafe({
      referenceId: ref,
      kind: 'assisted_onboarding_applicant',
      idempotencyKey: `assisted:applicant:${inserted.data.id}`,
      replyTo: 'hello@helpamart.com',
      to: email,
      subject: 'We received your Helpamart profile setup request',
      html: `<p>Hi ${escHtml(name)},</p><p>Thank you for asking Helpamart to help prepare your mentor profile. Our team will draft your profile cleanly and send you a private review link before anything goes public.</p><p>Reference: <strong>${ref}</strong></p><p><a href="${origin}/become-a-mentor">Return to Become a Mentor</a></p>`,
      text: `Hi ${name}, we received your Helpamart assisted profile setup request (${ref}). Our team will prepare a draft and send a private review link to this email.`,
      maxRetries: 0,
      db,
    }),
    sendEmailSafe({
      referenceId: ref,
      kind: 'assisted_onboarding_owner',
      idempotencyKey: `assisted:owner:${inserted.data.id}`,
      replyTo: email,
      to: OWNER_INBOX,
      subject: `Assisted mentor setup request from ${name} (${ref})`,
      html: `<p><strong>Name:</strong> ${escHtml(name)}</p><p><strong>Email:</strong> ${escHtml(email)}</p><p><strong>Expertise:</strong> ${escHtml(expertise)}</p><p><strong>Experience:</strong> ${escHtml(experienceSummary || 'Not specified')}</p><p><strong>LinkedIn/Link:</strong> ${escHtml(linkedinUrl || 'Not provided')}</p><p><a href="${origin}/admin">Open Admin Command Center</a></p>`,
      text: `Assisted mentor setup request (${ref}) from ${name} <${email}>. Expertise: ${expertise}. Open ${origin}/admin to prepare and invite.`,
      maxRetries: 0,
      db,
    }),
  ])

  return res.status(201).json({
    id: inserted.data.id,
    referenceId: ref,
    message: 'Your assisted setup request has been saved. Watch your inbox for your private review link.',
  })
}

export async function handleAdminInvites(
  req: VercelRequest,
  res: VercelResponse,
  adminUser: { id: string; email?: string | null },
) {
  res.setHeader('Cache-Control', 'private, no-store')
  const db = serverDb()

  if (req.method === 'GET') {
    const [reqRes, invRes] = await Promise.all([
      db.from('hm_assisted_requests').select('*').order('created_at', { ascending: false }).limit(80),
      db
        .from('hm_mentor_invitations')
        .select('id, recipient_name, recipient_email, prepared_draft, status, mentor_id, change_request_note, expires_at, claimed_at, approved_at, revoked_at, created_at, updated_at')
        .order('created_at', { ascending: false })
        .limit(80),
    ])
    if (isMissingTableError(reqRes.error) || isMissingTableError(invRes.error)) {
      return res.status(200).json({ migrationPending: true, assistedRequests: [], invitations: [] })
    }
    if (reqRes.error || invRes.error) {
      return res.status(500).json({ error: 'Unable to load assisted onboarding queue.' })
    }
    return res.status(200).json({
      migrationPending: false,
      assistedRequests: reqRes.data || [],
      invitations: invRes.data || [],
    })
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' })
  const body = (req.body || {}) as Record<string, unknown>
  const action = String(body.action || '')

  if (action === 'update_assisted_status') {
    const requestId = String(body.requestId || '').trim()
    const status = String(body.status || '').trim()
    const adminNotes = String(body.adminNotes || '').trim().slice(0, 1000)
    if (!requestId || !['new', 'in_progress', 'invited', 'completed', 'archived'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status update.' })
    }
    const updated = await db
      .from('hm_assisted_requests')
      .update({
        status,
        admin_notes: adminNotes,
        assigned_admin_id: adminUser.id,
        updated_at: new Date().toISOString(),
      })
      .eq('id', requestId)
      .select('*')
      .single()
    if (updated.error) {
      if (isMissingTableError(updated.error)) {
        return res.status(503).json({ error: 'Apply Mentor Studio database migration before modifying assisted requests.' })
      }
      return res.status(400).json({ error: updated.error.message })
    }
    await db.from('hm_admin_audit_logs').insert({
      actor_id: adminUser.id,
      action: 'assisted_request.updated',
      subject_type: 'assisted_request',
      subject_id: requestId,
      after_state: { status },
    })
    return res.status(200).json({ request: updated.data })
  }

  if (action === 'create_invitation') {
    const recipientName = sanitizeHeaderValue(String(body.recipientName || ''), 120)
    const recipientEmail = String(body.recipientEmail || '').trim().toLowerCase().slice(0, 160)
    const assistedRequestId = typeof body.assistedRequestId === 'string' && body.assistedRequestId ? body.assistedRequestId : null
    if (recipientName.length < 2) return res.status(400).json({ error: 'Recipient name is required.' })
    if (!isSafeEmailAddress(recipientEmail)) return res.status(400).json({ error: 'Valid recipient email is required.' })

    const preparedDraft = cleanPreparedDraft(body.preparedDraft)
    if (!String(preparedDraft.name || '').trim()) preparedDraft.name = recipientName
    if (!String(preparedDraft.role || '').trim()) return res.status(400).json({ error: 'Role / headline is required in the draft.' })

    const rawToken = randomBytes(24).toString('base64url')
    const tokenHash = hashInviteToken(rawToken)
    const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60_000).toISOString()

    const inserted = await db
      .from('hm_mentor_invitations')
      .insert({
        token_hash: tokenHash,
        recipient_name: recipientName,
        recipient_email: recipientEmail,
        prepared_draft: preparedDraft,
        status: 'pending',
        invited_by: adminUser.id,
        expires_at: expiresAt,
      })
      .select('id, recipient_name, recipient_email, status, expires_at, created_at')
      .single()

    if (inserted.error) {
      if (isMissingTableError(inserted.error)) {
        return res.status(503).json({ error: 'Mentor Studio migration must be approved and applied before creating invitations.' })
      }
      return res.status(400).json({ error: inserted.error.message })
    }

    if (assistedRequestId) {
      await db
        .from('hm_assisted_requests')
        .update({ status: 'invited', invitation_id: inserted.data.id, assigned_admin_id: adminUser.id, updated_at: new Date().toISOString() })
        .eq('id', assistedRequestId)
    }

    const origin = getAppOrigin(req)
    const inviteUrl = `${origin}/become-a-mentor?invite=${encodeURIComponent(rawToken)}`
    const ref = `HM-INV-${inserted.data.id.slice(0, 8).toUpperCase()}`

    const emailResult = await sendEmailSafe({
      referenceId: ref,
      kind: 'mentor_invitation',
      idempotencyKey: `invite:${inserted.data.id}`,
      replyTo: 'hello@helpamart.com',
      to: recipientEmail,
      subject: 'Your Helpamart mentor profile draft is ready to review',
      html: `<p>Hi ${escHtml(recipientName)},</p><p>We prepared your Helpamart mentor profile draft based on your background. Only you can review, edit, and choose when to submit it.</p><p><a href="${inviteUrl}" style="display:inline-block;padding:12px 20px;background:#172B4D;color:#ffffff;text-decoration:none;border-radius:999px;font-weight:600;">Review &amp; Claim Your Profile</a></p><p>Note: Sign in using <strong>${escHtml(recipientEmail)}</strong>. This private link expires in 14 days.</p>`,
      text: `Hi ${recipientName}, your Helpamart mentor profile draft is ready to review: ${inviteUrl}. Sign in with ${recipientEmail}. Expires in 14 days.`,
      maxRetries: 0,
      db,
    })

    await db.from('hm_admin_audit_logs').insert({
      actor_id: adminUser.id,
      action: 'mentor_invitation.created',
      subject_type: 'mentor_invitation',
      subject_id: inserted.data.id,
      after_state: { recipientEmail: maskEmail(recipientEmail), expiresAt, emailSent: emailResult.sent },
    })

    return res.status(201).json({
      invitation: inserted.data,
      inviteUrl,
      emailSent: emailResult.sent,
    })
  }

  if (action === 'revoke_invitation') {
    const invitationId = String(body.invitationId || '').trim()
    if (!invitationId) return res.status(400).json({ error: 'Invitation id required.' })
    const revoked = await db
      .from('hm_mentor_invitations')
      .update({ status: 'revoked', revoked_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq('id', invitationId)
      .in('status', ['pending', 'claimed', 'changes_requested'])
      .select('id, status')
      .maybeSingle()
    if (revoked.error) return res.status(400).json({ error: revoked.error.message })
    if (!revoked.data) return res.status(404).json({ error: 'Active invitation not found.' })
    await db.from('hm_admin_audit_logs').insert({
      actor_id: adminUser.id,
      action: 'mentor_invitation.revoked',
      subject_type: 'mentor_invitation',
      subject_id: invitationId,
    })
    return res.status(200).json({ ok: true })
  }

  return res.status(400).json({ error: 'Unknown invitation action.' })
}

export async function handleMentorInviteClaim(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'private, no-store')
  const db = serverDb()

  const rawToken = req.method === 'GET' ? String(req.query.token || '') : String((req.body as Record<string, unknown>)?.token || '')
  if (!rawToken || rawToken.length < 16) {
    return res.status(400).json({ error: 'Invalid invitation link.' })
  }

  const tokenHash = hashInviteToken(rawToken)
  const inviteRes = await db.from('hm_mentor_invitations').select('*').eq('token_hash', tokenHash).maybeSingle()
  if (inviteRes.error) {
    if (isMissingTableError(inviteRes.error)) {
      return res.status(503).json({ migrationPending: true, error: 'Invitation claiming awaits database migration.' })
    }
    return res.status(500).json({ error: 'Unable to verify invitation.' })
  }

  const invite = inviteRes.data
  if (!invite) return res.status(404).json({ error: 'Invitation link not found.' })
  if (invite.status === 'revoked' || invite.revoked_at) {
    return res.status(410).json({ error: 'This invitation has been revoked by an administrator.' })
  }
  if (invite.status === 'approved') {
    return res.status(410).json({ error: 'This profile invitation has already been claimed and submitted.' })
  }
  if (Date.parse(invite.expires_at) <= Date.now()) {
    await db.from('hm_mentor_invitations').update({ status: 'expired' }).eq('id', invite.id)
    return res.status(410).json({ error: 'This invitation link has expired. Ask Helpamart support for a fresh invitation.' })
  }

  if (req.method === 'GET') {
    let caller: { user: { id: string; email?: string | null } } | null = null
    if (req.headers.authorization?.startsWith('Bearer ')) {
      const token = req.headers.authorization.slice(7).trim()
      if (token) {
        const { data } = await db.auth.getUser(token).catch(() => ({ data: { user: null } }))
        if (data?.user) caller = { user: data.user }
      }
    }
    const callerEmail = caller?.user?.email?.trim().toLowerCase() || ''
    const emailMatched = Boolean(callerEmail && callerEmail === invite.email_normalized)
    return res.status(200).json({
      id: invite.id,
      recipientName: invite.recipient_name,
      maskedEmail: maskEmail(invite.recipient_email),
      status: invite.status,
      expiresAt: invite.expires_at,
      signedIn: Boolean(caller?.user),
      emailMatched,
      preparedDraft: emailMatched ? invite.prepared_draft : null,
    })
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' })
  const caller = await authorize(req, res)
  if (!caller) return
  const callerEmail = caller.user.email?.trim().toLowerCase() || ''
  const emailMatched = Boolean(callerEmail && callerEmail === invite.email_normalized)
  if (!emailMatched) {
    return res.status(403).json({
      error: `This invitation was issued for ${maskEmail(invite.recipient_email)}. Sign in with that exact email address to claim it.`,
    })
  }

  const body = (req.body || {}) as Record<string, unknown>
  const action = String(body.action || '')

  if (action === 'request_changes') {
    const note = String(body.note || '').trim().slice(0, 1200)
    if (note.length < 5) return res.status(400).json({ error: 'Please explain what changes you would like.' })
    await db
      .from('hm_mentor_invitations')
      .update({ status: 'changes_requested', change_request_note: note, claimed_by: caller.user.id, updated_at: new Date().toISOString() })
      .eq('id', invite.id)
    await sendEmailSafe({
      referenceId: `HM-INV-${invite.id.slice(0, 8)}`,
      kind: 'invitation_changes_requested',
      idempotencyKey: `invite:changes:${invite.id}:${Date.now()}`,
      replyTo: invite.recipient_email,
      to: OWNER_INBOX,
      subject: `Invited mentor requested changes: ${invite.recipient_name}`,
      text: `${invite.recipient_name} (${invite.recipient_email}) requested changes to their prepared profile draft:\n\n${note}`,
      maxRetries: 0,
      db,
    })
    return res.status(200).json({ ok: true, status: 'changes_requested' })
  }

  if (action === 'accept_and_submit' || action === 'save_draft') {
    const edited = cleanPreparedDraft(body.draft || invite.prepared_draft)
    const submitForReview = action === 'accept_and_submit'
    const existingMentor = await db.from('hm_mentors').select('id').eq('user_id', caller.user.id).maybeSingle()
    const slugBase = String(edited.name || invite.recipient_name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'mentor'
    const uniqueSlug = `${slugBase}-${caller.user.id.slice(0, 8)}`
    const defaultAvailability = [1, 2, 3, 4, 5].map(weekday => ({
      weekday,
      enabled: true,
      startTime: '18:00',
      endTime: '20:30',
    }))

    const now = new Date().toISOString()
    const languages = (edited.languages as string[]) || ['English']
    const mentorPayload: Record<string, unknown> = {
      user_id: caller.user.id,
      name: String(edited.name || invite.recipient_name),
      role: String(edited.role || 'Mentor'),
      intro: String(edited.intro || `Guidance on ${((edited.categories as string[]) || ['Career guidance'])[0]}.`),
      about: String(edited.about || edited.intro || ''),
      company: String(edited.company || ''),
      years_experience: Number(edited.yearsExperience || 0),
      categories: (edited.categories as string[]).length ? edited.categories : ['Career guidance'],
      skills: (edited.skills as string[]) || [],
      languages,
      language_details: languages.map(language => ({
        language,
        proficiency: 'Fluent',
        teachingReady: true,
      })),
      linkedin_url: edited.linkedinUrl || null,
      services: [edited.service],
      availability: defaultAvailability,
      status: 'draft',
      verification_state: submitForReview ? 'submitted' : 'draft',
      review_requested_at: submitForReview ? now : null,
      updated_at: now,
    }

    let mentorId = existingMentor.data?.id || null
    if (mentorId) {
      const upd = await db.from('hm_mentors').update(mentorPayload).eq('id', mentorId).select('id').single()
      if (upd.error) return res.status(400).json({ error: upd.error.message })
    } else {
      const ins = await db
        .from('hm_mentors')
        .insert({ ...mentorPayload, slug: uniqueSlug })
        .select('id')
        .single()
      if (ins.error) return res.status(400).json({ error: ins.error.message })
      mentorId = ins.data.id
    }

    if (mentorId && edited.themeId) {
      await db.from('hm_mentor_studio_settings').upsert({ mentor_id: mentorId, theme_id: edited.themeId }, { onConflict: 'mentor_id' })
    }

    await db
      .from('hm_mentor_invitations')
      .update({
        status: submitForReview ? 'approved' : 'claimed',
        claimed_by: caller.user.id,
        claimed_at: invite.claimed_at || now,
        approved_at: submitForReview ? now : null,
        mentor_id: mentorId,
        updated_at: now,
      })
      .eq('id', invite.id)

    await db
      .from('hm_assisted_requests')
      .update({ status: 'completed', updated_at: now })
      .eq('invitation_id', invite.id)

    return res.status(200).json({
      ok: true,
      mentorId,
      status: submitForReview ? 'submitted' : 'claimed',
    })
  }

  return res.status(400).json({ error: 'Unknown claim action.' })
}
