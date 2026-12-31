import { createHash, randomBytes } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { isSafeEmailAddress, sendEmailSafe } from './_emailService.js'
import {
  buildConciergeEmailPreview,
  sendConciergeBookingChangeNotifications,
  sendConciergeBookingNotifications,
  type ConciergeEmailTemplateKey,
} from './_conciergeEmails.js'
import {
  cancelBookingCalendarEvent,
  updateBookingCalendarEvent,
} from './_googleCalendar.js'
import {
  MEET_CALENDAR_SCOPE,
  getGoogleAccessToken,
  resolveCentralMeetCredentials,
} from './_googleMeet.js'
import { finalize } from './_finalize.js'
import { cancelBookingReminders, enqueueBookingReminders } from './_reminders.js'
import { LANGUAGE_CATALOGUE } from '../src/i18n/catalogue.js'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const MAX_UPLOAD_BYTES = 4_500_000

function isMissingConciergeSchema(err: any): boolean {
  const code = String(err?.code || '')
  const msg = String(err?.message || '')
  return (
    code === '42P01' ||
    code === '42703' ||
    code === 'PGRST204' ||
    code === 'PGRST205' ||
    /hm_mentor_concierge_meta|hm_concierge_slots|management_mode|column .* does not exist/i.test(msg)
  )
}

function cleanStr(v: unknown, max = 500): string {
  if (typeof v !== 'string') return ''
  return Array.from(v)
    .filter(ch => {
      const code = ch.charCodeAt(0)
      return code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127)
    })
    .join('')
    .trim()
    .slice(0, max)
}

function cleanUrl(v: unknown): string | null {
  const s = cleanStr(v, 500)
  if (!s) return null
  try {
    const parsed = new URL(s)
    return parsed.protocol === 'https:' ? parsed.toString() : null
  } catch {
    return null
  }
}

function cleanArr(v: unknown, maxItems = 25, maxLen = 120): string[] {
  if (!Array.isArray(v)) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of v) {
    const item = cleanStr(raw, maxLen)
    if (!item) continue
    const key = item.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(item)
    if (out.length >= maxItems) break
  }
  return out
}

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return base || 'mentor'
}

function normalizeLanguageEntries(input: unknown): {
  languages: string[]
  languageDetails: Array<{ code: string; proficiency: 'native' | 'professional' | 'conversational' | 'basic'; mode: 'spoken' | 'written' | 'both' }>
} {
  const list = Array.isArray(input) ? input : ['English']
  const seen = new Set<string>()
  const languages: string[] = []
  const languageDetails: Array<{
    code: string
    proficiency: 'native' | 'professional' | 'conversational' | 'basic'
    mode: 'spoken' | 'written' | 'both'
  }> = []

  for (const item of list) {
    const rawName = typeof item === 'string' ? item : cleanStr((item as any)?.english || (item as any)?.code)
    const found = LANGUAGE_CATALOGUE.find(
      l =>
        l.english.toLowerCase() === rawName.toLowerCase() ||
        l.code.toLowerCase() === rawName.toLowerCase() ||
        l.native.toLowerCase() === rawName.toLowerCase(),
    )
    if (!found || seen.has(found.code)) continue
    seen.add(found.code)
    languages.push(found.english)
    languageDetails.push({
      code: found.code,
      proficiency: 'native',
      mode: 'both',
    })
  }
  if (!languages.length) {
    languages.push('English')
    languageDetails.push({ code: 'en', proficiency: 'native', mode: 'both' })
  }
  return { languages, languageDetails }
}

function decodeImageDataUrl(dataUrl: unknown): { buffer: Buffer; mime: string; ext: 'png' | 'jpg' | 'webp' } | null {
  if (typeof dataUrl !== 'string') return null
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/)
  if (!match) return null
  const declaredMime = match[1]
  const buffer = Buffer.from(match[2], 'base64')
  if (!buffer.length || buffer.length > MAX_UPLOAD_BYTES) return null

  const isPng =
    buffer.length > 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  const isJpeg =
    buffer.length > 4 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  const isWebp =
    buffer.length > 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'

  if (isPng && declaredMime === 'image/png') return { buffer, mime: 'image/png', ext: 'png' }
  if (isJpeg && declaredMime === 'image/jpeg') return { buffer, mime: 'image/jpeg', ext: 'jpg' }
  if (isWebp && declaredMime === 'image/webp') return { buffer, mime: 'image/webp', ext: 'webp' }
  return null
}

async function uploadPortraitAssets(
  db: SupabaseClient,
  mentorId: string,
  opts: { croppedDataUrl?: unknown; originalDataUrl?: unknown },
): Promise<{ photoUrl?: string; originalPath?: string }> {
  const result: { photoUrl?: string; originalPath?: string } = {}
  const orig = decodeImageDataUrl(opts.originalDataUrl)
  if (orig) {
    const path = `concierge-originals/${mentorId}/${crypto.randomUUID()}.${orig.ext}`
    const { error } = await db.storage
      .from('mentor-credentials')
      .upload(path, orig.buffer, { contentType: orig.mime, upsert: false })
    if (!error) result.originalPath = path
  }
  const cropped = decodeImageDataUrl(opts.croppedDataUrl)
  if (cropped) {
    const path = `concierge/${mentorId}/portrait-${crypto.randomUUID()}.${cropped.ext}`
    const { error } = await db.storage
      .from('avatars')
      .upload(path, cropped.buffer, { contentType: cropped.mime, upsert: false, cacheControl: '31536000' })
    if (error) throw new Error('Portrait upload failed: ' + error.message)
    const { data } = db.storage.from('avatars').getPublicUrl(path)
    result.photoUrl = data.publicUrl
  }
  return result
}

export function zonedLocalToIso(dateStr: string, hhmm: string, timezone: string): string | null {
  if (!DATE_RE.test(dateStr) || !TIME_RE.test(hhmm)) return null
  const [y, m, d] = dateStr.split('-').map(Number)
  const [hh, mm] = hhmm.split(':').map(Number)
  const targetMs = Date.UTC(y, m - 1, d, hh, mm, 0, 0)
  const clock = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone || 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
  const wallMs = (ms: number) => {
    const p = Object.fromEntries(clock.formatToParts(ms).map(({ type, value }) => [type, Number(value)]))
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, 0, 0)
  }
  let utc = targetMs
  for (let i = 0; i < 3; i++) utc += targetMs - wallMs(utc)
  if (wallMs(utc) !== targetMs) return null
  return new Date(utc).toISOString()
}

function buildServicesJson(rawServices: unknown, complimentaryEnabled: boolean) {
  const list = Array.isArray(rawServices) ? rawServices : []
  const cleaned = list
    .map((s: any) => {
      const title = cleanStr(s?.title, 180)
      if (!title) return null
      const durationMinutes = Math.min(180, Math.max(15, Number(s?.durationMinutes) || 30))
      const isComplimentary = complimentaryEnabled && (s?.isComplimentary === true || Number(s?.priceCents) === 0)
      const priceCents = isComplimentary ? 0 : Math.max(4900, Number(s?.priceCents) || 4900)
      const topics = cleanArr(s?.discussionTopics, 10, 60)
      const prep = cleanStr(s?.preparationInstructions, 500) || null
      return {
        ...(typeof s?.id === 'string' && UUID_RE.test(s.id) ? { id: s.id } : {}),
        title,
        description: cleanStr(s?.description, 600),
        durationMinutes,
        priceCents,
        currency: 'INR',
        format: ['online', 'in-person', 'both'].includes(s?.format) ? s.format : 'online',
        active: s?.active !== false,
        isComplimentary,
        discussionTopics: topics,
        ...(prep ? { preparationInstructions: prep } : {}),
      }
    })
    .filter(Boolean)
  return cleaned
}

function serializeCropMeta(raw: unknown) {
  const rec = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const zoom = Number(rec.zoom)
  const offsetX = Number(rec.offsetX)
  const offsetY = Number(rec.offsetY)
  return {
    zoom: Number.isFinite(zoom) ? Math.min(3, Math.max(1, Number(zoom.toFixed(2)))) : 1,
    offsetX: Number.isFinite(offsetX) ? Math.min(200, Math.max(-200, Math.round(offsetX))) : 0,
    offsetY: Number.isFinite(offsetY) ? Math.min(200, Math.max(-200, Math.round(offsetY))) : 0,
    backdrop: /^#[0-9a-fA-F]{6}$/.test(String(rec.backdrop || '')) ? String(rec.backdrop) : '#F1D1BB',
    shape: 'circle',
  }
}

async function writeAuditLog(
  db: SupabaseClient,
  actorId: string,
  action: string,
  subjectId: string,
  beforeState: unknown,
  afterState: unknown,
) {
  try {
    await db.from('hm_admin_audit_logs').insert({
      actor_id: actorId,
      action,
      subject_type: 'mentor_concierge',
      subject_id: subjectId,
      before_state: beforeState as any,
      after_state: afterState as any,
    })
  } catch {
    // non-fatal
  }
}

function resolvePublicOrigin(req: VercelRequest): string {
  const envOrigin = process.env.APP_URL?.trim()
  if (envOrigin && envOrigin.startsWith('https://')) return envOrigin.replace(/\/$/, '')
  const host = typeof req.headers.host === 'string' ? req.headers.host : 'helpamart.com'
  return `https://${host}`
}

function isConciergePublishComplete(
  mentor: any,
  meta: any,
  services: any[],
): { ok: boolean; missing: string[] } {
  const missing: string[] = []
  if (!cleanStr(mentor?.name)) missing.push('Mentor full name')
  if (!cleanStr(mentor?.role)) missing.push('Role / headline')
  if (!cleanStr(mentor?.intro)) missing.push('Short introduction card summary')
  if (!cleanStr(mentor?.about)) missing.push('Detailed about biography')
  if (!Array.isArray(mentor?.languages) || mentor.languages.length === 0) missing.push('Languages')
  if (!Array.isArray(services) || !services.some(s => s.active !== false)) {
    missing.push('At least one active mentorship session offering')
  }
  if (meta?.profile_approval_state !== 'approved') {
    missing.push('Mentor approval check recorded before publish')
  }
  return { ok: missing.length === 0, missing }
}

// ─── GET Handlers ────────────────────────────────────────────────────────────

export async function handleConciergeGet(
  db: SupabaseClient,
  _actorId: string,
  req: VercelRequest,
  res: VercelResponse,
) {
  const view = String(req.query?.view || '')
  try {
    if (view === 'concierge-detail') {
      const mentorId = String(req.query?.mentorId || '')
      if (!UUID_RE.test(mentorId)) return res.status(400).json({ error: 'Valid mentorId required.' })
      return await getMentorDetail(db, mentorId, res)
    }

    // Overview list
    const { data: mentors, error } = await db
      .from('hm_mentors')
      .select(
        'id,user_id,slug,name,role,company,location,intro,about,photo_url,languages,categories,skills,years_experience,linkedin_url,website_url,timezone,status,verification_state,is_verified,archived_at,published_at,updated_at,created_at,management_mode,availability_confirmation_mode,complimentary_enabled,starting_price_cents,buffer_minutes,min_notice_hours,max_bookings_per_day,services,availability',
      )
      .eq('management_mode', 'admin_managed')
      .order('updated_at', { ascending: false })

    if (error) {
      if (isMissingConciergeSchema(error)) {
        return res.status(503).json({
          migrationPending: true,
          error: 'Mentor Concierge database migration is not applied on this database yet.',
        })
      }
      throw error
    }

    const list = mentors || []
    const ids = list.map(m => m.id)
    const [metasRes, servicesRes, slotsRes, bookingsRes] = await Promise.all([
      ids.length
        ? db.from('hm_mentor_concierge_meta').select('*').in('mentor_id', ids)
        : Promise.resolve({ data: [] as any[], error: null }),
      ids.length
        ? db.from('hm_mentor_services').select('*').in('mentor_id', ids).eq('active', true).order('sort_order')
        : Promise.resolve({ data: [] as any[], error: null }),
      ids.length
        ? db
            .from('hm_concierge_slots')
            .select('id,mentor_id,slot_date,start_at,end_at,status')
            .in('mentor_id', ids)
            .gte('start_at', new Date(Date.now() - 86400_000).toISOString())
            .order('start_at', { ascending: true })
        : Promise.resolve({ data: [] as any[], error: null }),
      ids.length
        ? db
            .from('hm_bookings')
            .select('id,mentor_id,status,start_at,is_complimentary')
            .in('mentor_id', ids)
        : Promise.resolve({ data: [] as any[], error: null }),
    ])

    const metaMap = new Map((metasRes.data || []).map((r: any) => [r.mentor_id, r]))
    const svcMap = new Map<string, any[]>()
    for (const s of servicesRes.data || []) {
      const arr = svcMap.get(s.mentor_id) || []
      arr.push(s)
      svcMap.set(s.mentor_id, arr)
    }

    const nowMs = Date.now()
    const items = list.map(m => {
      const meta = metaMap.get(m.id) || null
      const svcs = svcMap.get(m.id) || []
      const slots = (slotsRes.data || []).filter((s: any) => s.mentor_id === m.id)
      const bookings = (bookingsRes.data || []).filter((b: any) => b.mentor_id === m.id)
      const availableSlotsCount = slots.filter(
        (s: any) => s.status === 'available' && Date.parse(s.start_at) > nowMs,
      ).length
      const unconfirmedSlotsCount = slots.filter(
        (s: any) => s.status === 'unconfirmed' && Date.parse(s.start_at) > nowMs,
      ).length
      const nextSlot = slots.find((s: any) => s.status === 'available' && Date.parse(s.start_at) > nowMs) || null
      const upcomingBookings = bookings.filter(
        (b: any) => b.status === 'confirmed' && Date.parse(b.start_at) > nowMs - 15 * 60_000,
      ).length
      const completedBookings = bookings.filter((b: any) => b.status === 'completed').length

      return {
        ...m,
        services: svcs,
        conciergeMeta: meta
          ? {
              notificationEmail: meta.notification_email || null,
              claimStatus: meta.claim_status,
              claimInvitedAt: meta.claim_invited_at,
              claimedAt: meta.claimed_at,
              profileApprovalState: meta.profile_approval_state,
              profileApprovedAt: meta.profile_approved_at,
              profileApprovalChannel: meta.profile_approval_channel,
              profileApprovalNote: meta.profile_approval_note,
              portraitCrop: meta.portrait_crop,
              hasOriginalPhoto: Boolean(meta.original_photo_path),
              hasPreviewToken:
                Boolean(meta.preview_token_hash) &&
                !meta.preview_token_revoked_at &&
                (!meta.preview_token_expires_at || Date.parse(meta.preview_token_expires_at) > nowMs),
              previewTokenExpiresAt: meta.preview_token_expires_at,
              preferences: meta.preferences || {},
              internalNotes: meta.internal_notes || '',
            }
          : null,
        metrics: {
          availableSlotsCount,
          unconfirmedSlotsCount,
          nextSlotAt: nextSlot?.start_at || null,
          upcomingBookings,
          completedBookings,
        },
      }
    })

    const summary = {
      totalMentors: items.filter(i => !i.archived_at).length,
      publishedMentors: items.filter(i => i.status === 'published' && !i.archived_at).length,
      pendingApproval: items.filter(
        i => !i.archived_at && i.conciergeMeta?.profileApprovalState !== 'approved',
      ).length,
      unclaimedMentors: items.filter(
        i => !i.archived_at && i.conciergeMeta?.claimStatus !== 'claimed',
      ).length,
      upcomingSessions: items.reduce((a, b) => a + b.metrics.upcomingBookings, 0),
      completedSessions: items.reduce((a, b) => a + b.metrics.completedBookings, 0),
      openConfirmedSlots: items.reduce((a, b) => a + b.metrics.availableSlotsCount, 0),
    }

    return res.json({ mentors: items, summary })
  } catch (err: any) {
    if (isMissingConciergeSchema(err)) {
      return res.status(503).json({
        migrationPending: true,
        error: 'Mentor Concierge database migration is not applied yet.',
      })
    }
    throw err
  }
}

async function getMentorDetail(db: SupabaseClient, mentorId: string, res: VercelResponse) {
  const { data: mentor, error } = await db
    .from('hm_mentors')
    .select('*')
    .eq('id', mentorId)
    .maybeSingle()
  if (error) {
    if (isMissingConciergeSchema(error)) {
      return res.status(503).json({ migrationPending: true, error: 'Migration pending.' })
    }
    throw error
  }
  if (!mentor) return res.status(404).json({ error: 'Mentor profile not found.' })

  const [metaRes, svcRes, slotsRes, bookingsRes, histRes, auditRes] = await Promise.all([
    db.from('hm_mentor_concierge_meta').select('*').eq('mentor_id', mentorId).maybeSingle(),
    db.from('hm_mentor_services').select('*').eq('mentor_id', mentorId).eq('active', true).order('sort_order'),
    db
      .from('hm_concierge_slots')
      .select('*')
      .eq('mentor_id', mentorId)
      .gte('start_at', new Date(Date.now() - 14 * 86400_000).toISOString())
      .order('start_at', { ascending: true })
      .limit(500),
    db
      .from('hm_bookings')
      .select('id,mentee_id,service_id,service_title,start_at,end_at,timezone,status,payment_status,price_cents,currency,meet_link,calendar_event_id,calendar_status,session_language,discussion_topic,notes,student_email,created_at,updated_at,completed_at,is_complimentary')
      .eq('mentor_id', mentorId)
      .order('start_at', { ascending: false })
      .limit(200),
    db
      .from('hm_review_history')
      .select('id,actor_id,action,previous_state,next_state,note,created_at')
      .eq('mentor_id', mentorId)
      .order('created_at', { ascending: false })
      .limit(40),
    db
      .from('hm_admin_audit_logs')
      .select('id,actor_id,action,subject_type,before_state,after_state,created_at')
      .eq('subject_id', mentorId)
      .order('created_at', { ascending: false })
      .limit(40),
  ])

  const meta = metaRes.data || null
  let originalPhotoSignedUrl: string | null = null
  if (meta?.original_photo_path) {
    try {
      const signed = await db.storage
        .from('mentor-credentials')
        .createSignedUrl(meta.original_photo_path, 300)
      if (!signed.error) originalPhotoSignedUrl = signed.data?.signedUrl || null
    } catch {
      originalPhotoSignedUrl = null
    }
  }

  const bookings = bookingsRes.data || []
  const menteeIds = [...new Set(bookings.map((b: any) => b.mentee_id).filter(Boolean))]
  const bookingIds = bookings.map((b: any) => b.id)

  const [profilesRes, emailsRes] = await Promise.all([
    menteeIds.length
      ? db.from('hm_profiles').select('id,full_name,avatar_url').in('id', menteeIds)
      : Promise.resolve({ data: [] as any[] }),
    bookingIds.length
      ? db
          .from('hm_email_queue')
          .select('id,reference_id,kind,recipient_email,subject,status,attempts,last_error_code,last_error,next_retry_at,sent_at,created_at')
          .in('reference_id', [...bookingIds, mentorId])
          .order('created_at', { ascending: false })
          .limit(120)
      : db
          .from('hm_email_queue')
          .select('id,reference_id,kind,recipient_email,subject,status,attempts,last_error_code,last_error,next_retry_at,sent_at,created_at')
          .eq('reference_id', mentorId)
          .order('created_at', { ascending: false })
          .limit(40),
  ])

  const profileMap = new Map((profilesRes.data || []).map((p: any) => [p.id, p]))
  const enrichedBookings = bookings.map((b: any) => {
    const profile = profileMap.get(b.mentee_id)
    return {
      ...b,
      menteeName: profile?.full_name || 'Learner',
      menteeAvatar: profile?.avatar_url || null,
    }
  })

  return res.json({
    mentor: {
      ...mentor,
      services: svcRes.data || [],
    },
    conciergeMeta: meta
      ? {
          notificationEmail: meta.notification_email || null,
          claimStatus: meta.claim_status,
          claimInvitedAt: meta.claim_invited_at,
          claimedAt: meta.claimed_at,
          claimedUserId: meta.claimed_user_id,
          profileApprovalState: meta.profile_approval_state,
          profileApprovedAt: meta.profile_approved_at,
          profileApprovalChannel: meta.profile_approval_channel,
          profileApprovalNote: meta.profile_approval_note,
          portraitCrop: meta.portrait_crop,
          originalPhotoSignedUrl,
          hasPreviewToken:
            Boolean(meta.preview_token_hash) &&
            !meta.preview_token_revoked_at &&
            (!meta.preview_token_expires_at || Date.parse(meta.preview_token_expires_at) > Date.now()),
          previewTokenExpiresAt: meta.preview_token_expires_at,
          preferences: meta.preferences || {},
          internalNotes: meta.internal_notes || '',
        }
      : null,
    slots: slotsRes.data || [],
    bookings: enrichedBookings,
    emailLogs: emailsRes.data || [],
    history: histRes.data || [],
    auditLogs: auditRes.data || [],
  })
}

// ─── POST Handlers ───────────────────────────────────────────────────────────

export async function handleConciergePost(
  db: SupabaseClient,
  actorId: string,
  req: VercelRequest,
  res: VercelResponse,
) {
  const action = cleanStr(req.body?.conciergeAction, 60)
  if (!action) return res.status(400).json({ error: 'Missing conciergeAction.' })

  try {
    switch (action) {
      case 'create':
        return await createConciergeMentor(db, actorId, req.body, res)
      case 'update':
        return await updateConciergeMentor(db, actorId, req.body, res)
      case 'save-crop':
        return await saveConciergeCrop(db, actorId, req.body, res)
      case 'record-approval':
        return await recordProfileApproval(db, actorId, req.body, res)
      case 'toggle-publish':
        return await togglePublishConcierge(db, actorId, req.body, res)
      case 'generate-slots':
        return await manageWeeklySlots(db, actorId, req.body, res)
      case 'manage-booking':
        return await manageConciergeBooking(db, actorId, req.body, res)
      case 'create-preview-link':
        return await createPreviewLink(db, actorId, req, res)
      case 'revoke-preview-link':
        return await revokePreviewLink(db, actorId, req.body, res)
      case 'send-claim-invite':
        return await sendClaimInvite(db, actorId, req, res)
      case 'send-weekly-check':
        return await sendWeeklyCheck(db, actorId, req.body, res)
      case 'email-preview':
        return previewEmailTemplate(req.body, res)
      default:
        return res.status(400).json({ error: 'Unsupported concierge action.' })
    }
  } catch (err: any) {
    if (isMissingConciergeSchema(err)) {
      return res.status(503).json({
        migrationPending: true,
        error: 'Mentor Concierge database migration has not been applied yet.',
      })
    }
    const msg = cleanStr(err?.message, 220) || 'Concierge request failed.'
    return res.status(400).json({ error: msg })
  }
}

async function ensureUniqueSlug(db: SupabaseClient, baseSlug: string, excludeId?: string): Promise<string> {
  const clean = slugify(baseSlug)
  let candidate = clean
  for (let i = 0; i < 6; i++) {
    const q = db.from('hm_mentors').select('id').eq('slug', candidate)
    const { data } = excludeId ? await q.neq('id', excludeId).maybeSingle() : await q.maybeSingle()
    if (!data) return candidate
    candidate = `${clean}-${randomBytes(2).toString('hex')}`
  }
  return `${clean}-${randomBytes(3).toString('hex')}`
}

async function createConciergeMentor(
  db: SupabaseClient,
  actorId: string,
  body: any,
  res: VercelResponse,
) {
  const name = cleanStr(body?.name, 120)
  const role = cleanStr(body?.role, 180)
  const intro = cleanStr(body?.intro, 500)
  const about = cleanStr(body?.about, 3500)
  const notificationEmail = cleanStr(body?.notificationEmail, 160).toLowerCase()
  if (!name || !role || !intro) {
    return res.status(400).json({ error: 'Name, headline role, and short intro are required.' })
  }
  if (notificationEmail && !isSafeEmailAddress(notificationEmail)) {
    return res.status(400).json({ error: 'Provide a valid mentor notification email address.' })
  }

  const mentorId = crypto.randomUUID()
  const slug = await ensureUniqueSlug(db, body?.slug ? cleanStr(body.slug, 80) : name)
  const { languages, languageDetails } = normalizeLanguageEntries(body?.languages)
  const complimentaryEnabled = body?.complimentaryEnabled !== false
  const availabilityMode =
    body?.availabilityConfirmationMode === 'recurring' ? 'recurring' : 'weekly_confirmed'

  const defaultServices = Array.isArray(body?.services) && body.services.length > 0
    ? body.services
    : [
        {
          title: '1:1 Guidance & Perspective Session',
          description: 'A focused 30-minute conversation covering decisions, strategy, startups, or personal growth.',
          durationMinutes: 30,
          priceCents: complimentaryEnabled ? 0 : 9900,
          format: 'online',
          isComplimentary: complimentaryEnabled,
          discussionTopics: cleanArr(body?.skills || ['Business', 'Startups', 'Personal Growth'], 6, 40),
        },
      ]
  const servicesJson = buildServicesJson(defaultServices, complimentaryEnabled)
  if (!servicesJson.length) {
    return res.status(400).json({ error: 'Configure at least one valid mentoring session.' })
  }

  const uploaded = await uploadPortraitAssets(db, mentorId, {
    croppedDataUrl: body?.croppedPhotoDataUrl,
    originalDataUrl: body?.originalPhotoDataUrl,
  })
  const fallbackPhotoUrl = uploaded.photoUrl || cleanUrl(body?.photoUrl) || null

  const startingPriceCents = Math.min(...servicesJson.map((s: any) => s.priceCents))
  const insertRow = {
    id: mentorId,
    user_id: null,
    slug,
    name,
    role,
    company: cleanStr(body?.company, 140),
    location: cleanStr(body?.location, 120) || 'India',
    intro,
    about: about || intro,
    photo_url: fallbackPhotoUrl,
    languages,
    language_details: languageDetails,
    categories: cleanArr(body?.categories, 12, 80),
    skills: cleanArr(body?.skills, 20, 60),
    education: cleanArr(body?.education, 10, 140),
    companies: cleanArr(body?.companies, 10, 120),
    achievements: cleanArr(body?.achievements, 10, 160),
    years_experience:
      body?.yearsExperience !== undefined && body?.yearsExperience !== null && body?.yearsExperience !== ''
        ? Math.min(60, Math.max(0, Number(body.yearsExperience) || 0))
        : null,
    linkedin_url: cleanUrl(body?.linkedinUrl),
    website_url: cleanUrl(body?.websiteUrl),
    timezone: cleanStr(body?.timezone, 60) || 'Asia/Kolkata',
    status: 'draft',
    verification_state: 'draft',
    is_verified: false,
    management_mode: 'admin_managed',
    availability_confirmation_mode: availabilityMode,
    complimentary_enabled: complimentaryEnabled,
    buffer_minutes:
      body?.bufferMinutes !== undefined ? Math.min(60, Math.max(0, Number(body.bufferMinutes) || 0)) : 0,
    min_notice_hours:
      body?.minNoticeHours !== undefined ? Math.min(168, Math.max(0, Number(body.minNoticeHours) || 0)) : 4,
    max_bookings_per_day:
      body?.maxBookingsPerDay !== undefined ? Math.min(20, Math.max(1, Number(body.maxBookingsPerDay) || 4)) : 4,
    advance_days:
      body?.advanceDays !== undefined ? Math.min(120, Math.max(7, Number(body.advanceDays) || 30)) : 30,
    services: servicesJson,
    starting_price_cents: startingPriceCents,
    availability: Array.isArray(body?.availability) ? body.availability : [],
    availability_preview:
      cleanStr(body?.availabilityPreview, 60) ||
      (availabilityMode === 'weekly_confirmed' ? 'Weekly confirmed' : 'Weekends'),
  }

  const { error: insErr } = await db.from('hm_mentors').insert(insertRow as any)
  if (insErr) throw insErr

  const approvalState =
    body?.profileApprovalState === 'approved'
      ? 'approved'
      : body?.profileApprovalState === 'revision_requested'
        ? 'revision_requested'
        : 'pending_approval'

  const { error: metaErr } = await db.from('hm_mentor_concierge_meta').insert({
    mentor_id: mentorId,
    notification_email: notificationEmail || null,
    profile_approval_state: approvalState,
    profile_approved_at: approvalState === 'approved' ? new Date().toISOString() : null,
    profile_approved_by: approvalState === 'approved' ? actorId : null,
    profile_approval_channel: cleanStr(body?.profileApprovalChannel, 40) || null,
    profile_approval_note: cleanStr(body?.profileApprovalNote, 1000) || null,
    original_photo_path: uploaded.originalPath || null,
    portrait_crop: serializeCropMeta(body?.portraitCrop),
    preferences: body?.preferences && typeof body.preferences === 'object' ? body.preferences : {},
    internal_notes: cleanStr(body?.internalNotes, 3000) || null,
    created_by: actorId,
    updated_by: actorId,
  })
  if (metaErr) throw metaErr

  await writeAuditLog(db, actorId, 'concierge.mentor_created', mentorId, null, {
    slug,
    complimentaryEnabled,
    availabilityMode,
    approvalState,
  })

  // Optionally pre-generate initial candidate slots if supplied (never confirms automatically unless requested)
  if (Array.isArray(body?.initialSlotDates) && body.initialSlotDates.length > 0) {
    const startTime = TIME_RE.test(String(body?.initialStartTime || '')) ? String(body.initialStartTime) : '11:00'
    const endTime = TIME_RE.test(String(body?.initialEndTime || '')) ? String(body.initialEndTime) : '13:00'
    const tz = insertRow.timezone
    const dur = (servicesJson[0] as any)?.durationMinutes || 30
    const explicitSvcId = UUID_RE.test(String(body?.serviceId || '')) ? String(body.serviceId) : null
    await insertSlotsFromDateList(db, {
      mentorId,
      serviceId: explicitSvcId,
      dates: body.initialSlotDates,
      startTime,
      endTime,
      durationMinutes: dur,
      timezone: tz,
      status: body?.confirmInitialSlots === true ? 'available' : 'unconfirmed',
      actorId,
      channel: cleanStr(body?.confirmationChannel, 40) || null,
    })
  }

  return res.json({ created: true, mentorId, slug })
}

async function updateConciergeMentor(
  db: SupabaseClient,
  actorId: string,
  body: any,
  res: VercelResponse,
) {
  const mentorId = String(body?.mentorId || '')
  if (!UUID_RE.test(mentorId)) return res.status(400).json({ error: 'Valid mentorId required.' })

  const { data: existing, error: fetchErr } = await db
    .from('hm_mentors')
    .select('*')
    .eq('id', mentorId)
    .maybeSingle()
  if (fetchErr) throw fetchErr
  if (!existing) return res.status(404).json({ error: 'Mentor profile not found.' })

  const complimentaryEnabled =
    body?.complimentaryEnabled !== undefined
      ? Boolean(body.complimentaryEnabled)
      : existing.complimentary_enabled === true

  const availabilityMode =
    body?.availabilityConfirmationMode === 'recurring' || body?.availabilityConfirmationMode === 'weekly_confirmed'
      ? body.availabilityConfirmationMode
      : existing.availability_confirmation_mode || 'weekly_confirmed'

  const { languages, languageDetails } =
    body?.languages !== undefined
      ? normalizeLanguageEntries(body.languages)
      : { languages: existing.languages, languageDetails: existing.language_details }

  const servicesJson =
    body?.services !== undefined
      ? buildServicesJson(body.services, complimentaryEnabled)
      : existing.services

  if (Array.isArray(servicesJson) && servicesJson.length === 0) {
    return res.status(400).json({ error: 'At least one active mentoring session is required.' })
  }

  const uploaded = await uploadPortraitAssets(db, mentorId, {
    croppedDataUrl: body?.croppedPhotoDataUrl,
    originalDataUrl: body?.originalPhotoDataUrl,
  })

  const nextSlug =
    body?.slug && cleanStr(body.slug, 80) && cleanStr(body.slug, 80) !== existing.slug
      ? await ensureUniqueSlug(db, cleanStr(body.slug, 80), mentorId)
      : existing.slug

  const notificationEmail =
    body?.notificationEmail !== undefined
      ? cleanStr(body.notificationEmail, 160).toLowerCase()
      : undefined
  if (notificationEmail && !isSafeEmailAddress(notificationEmail)) {
    return res.status(400).json({ error: 'Invalid notification email address.' })
  }

  const nextServicesArr = Array.isArray(servicesJson) ? servicesJson : []
  const startingPriceCents =
    nextServicesArr.length > 0
      ? Math.min(...nextServicesArr.map((s: any) => Number(s.priceCents ?? 0)))
      : existing.starting_price_cents

  const patch: Record<string, any> = {
    slug: nextSlug,
    name: body?.name !== undefined ? cleanStr(body.name, 120) : existing.name,
    role: body?.role !== undefined ? cleanStr(body.role, 180) : existing.role,
    company: body?.company !== undefined ? cleanStr(body.company, 140) : existing.company,
    location: body?.location !== undefined ? cleanStr(body.location, 120) : existing.location,
    intro: body?.intro !== undefined ? cleanStr(body.intro, 500) : existing.intro,
    about: body?.about !== undefined ? cleanStr(body.about, 3500) : existing.about,
    languages,
    language_details: languageDetails,
    categories: body?.categories !== undefined ? cleanArr(body.categories, 12, 80) : existing.categories,
    skills: body?.skills !== undefined ? cleanArr(body.skills, 20, 60) : existing.skills,
    education: body?.education !== undefined ? cleanArr(body.education, 10, 140) : existing.education,
    companies: body?.companies !== undefined ? cleanArr(body.companies, 10, 120) : existing.companies,
    achievements: body?.achievements !== undefined ? cleanArr(body.achievements, 10, 160) : existing.achievements,
    years_experience:
      body?.yearsExperience !== undefined
        ? body.yearsExperience === null || body.yearsExperience === ''
          ? null
          : Math.min(60, Math.max(0, Number(body.yearsExperience) || 0))
        : existing.years_experience,
    linkedin_url: body?.linkedinUrl !== undefined ? cleanUrl(body.linkedinUrl) : existing.linkedin_url,
    website_url: body?.websiteUrl !== undefined ? cleanUrl(body.websiteUrl) : existing.website_url,
    timezone: body?.timezone !== undefined ? cleanStr(body.timezone, 60) || 'Asia/Kolkata' : existing.timezone,
    availability_confirmation_mode: availabilityMode,
    complimentary_enabled: complimentaryEnabled,
    buffer_minutes:
      body?.bufferMinutes !== undefined
        ? Math.min(60, Math.max(0, Number(body.bufferMinutes) || 0))
        : existing.buffer_minutes,
    min_notice_hours:
      body?.minNoticeHours !== undefined
        ? Math.min(168, Math.max(0, Number(body.minNoticeHours) || 0))
        : existing.min_notice_hours,
    max_bookings_per_day:
      body?.maxBookingsPerDay !== undefined
        ? Math.min(20, Math.max(1, Number(body.maxBookingsPerDay) || 4))
        : existing.max_bookings_per_day,
    services: servicesJson,
    starting_price_cents: startingPriceCents,
    availability: body?.availability !== undefined ? body.availability : existing.availability,
    availability_preview:
      body?.availabilityPreview !== undefined
        ? cleanStr(body.availabilityPreview, 60)
        : existing.availability_preview,
    ...(uploaded.photoUrl ? { photo_url: uploaded.photoUrl } : {}),
  }

  const { error: upErr } = await db.from('hm_mentors').update(patch).eq('id', mentorId)
  if (upErr) throw upErr

  const metaPatch: Record<string, any> = {
    updated_by: actorId,
    updated_at: new Date().toISOString(),
  }
  if (notificationEmail !== undefined) metaPatch.notification_email = notificationEmail || null
  if (body?.portraitCrop) metaPatch.portrait_crop = serializeCropMeta(body.portraitCrop)
  if (uploaded.originalPath) metaPatch.original_photo_path = uploaded.originalPath
  if (body?.preferences && typeof body.preferences === 'object') metaPatch.preferences = body.preferences
  if (body?.internalNotes !== undefined) metaPatch.internal_notes = cleanStr(body.internalNotes, 3000) || null

  const { error: metaErr } = await db
    .from('hm_mentor_concierge_meta')
    .upsert({ mentor_id: mentorId, ...metaPatch }, { onConflict: 'mentor_id' })
  if (metaErr) throw metaErr

  await writeAuditLog(db, actorId, 'concierge.mentor_updated', mentorId, { slug: existing.slug }, { slug: nextSlug })
  return res.json({ saved: true, mentorId, slug: nextSlug, photoUrl: uploaded.photoUrl || existing.photo_url })
}

async function saveConciergeCrop(
  db: SupabaseClient,
  actorId: string,
  body: any,
  res: VercelResponse,
) {
  const mentorId = String(body?.mentorId || '')
  if (!UUID_RE.test(mentorId)) return res.status(400).json({ error: 'Valid mentorId required.' })
  const uploaded = await uploadPortraitAssets(db, mentorId, {
    croppedDataUrl: body?.croppedPhotoDataUrl,
    originalDataUrl: body?.originalPhotoDataUrl,
  })
  if (!uploaded.photoUrl && !body?.portraitCrop) {
    return res.status(400).json({ error: 'Provide portrait crop data or an updated image.' })
  }
  if (uploaded.photoUrl) {
    const { error } = await db.from('hm_mentors').update({ photo_url: uploaded.photoUrl }).eq('id', mentorId)
    if (error) throw error
  }
  const crop = serializeCropMeta(body?.portraitCrop)
  const { error: metaErr } = await db
    .from('hm_mentor_concierge_meta')
    .upsert(
      {
        mentor_id: mentorId,
        portrait_crop: crop,
        ...(uploaded.originalPath ? { original_photo_path: uploaded.originalPath } : {}),
        updated_by: actorId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'mentor_id' },
    )
  if (metaErr) throw metaErr
  await writeAuditLog(db, actorId, 'concierge.portrait_updated', mentorId, null, { crop })
  return res.json({ saved: true, photoUrl: uploaded.photoUrl || null, portraitCrop: crop })
}

async function recordProfileApproval(
  db: SupabaseClient,
  actorId: string,
  body: any,
  res: VercelResponse,
) {
  const mentorId = String(body?.mentorId || '')
  const state = cleanStr(body?.state, 40)
  if (!UUID_RE.test(mentorId)) return res.status(400).json({ error: 'Valid mentorId required.' })
  if (!['pending_approval', 'approved', 'revision_requested'].includes(state)) {
    return res.status(400).json({ error: 'Invalid approval state.' })
  }
  const channel = cleanStr(body?.channel, 40) || 'email'
  const note = cleanStr(body?.note, 1000) || null
  const approvedAt = state === 'approved' ? new Date().toISOString() : null

  const { error } = await db.from('hm_mentor_concierge_meta').upsert(
    {
      mentor_id: mentorId,
      profile_approval_state: state,
      profile_approved_at: approvedAt,
      profile_approved_by: state === 'approved' ? actorId : null,
      profile_approval_channel: channel,
      profile_approval_note: note,
      updated_by: actorId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'mentor_id' },
  )
  if (error) throw error

  await db.from('hm_review_history').insert({
    mentor_id: mentorId,
    actor_id: actorId,
    action: `concierge_profile_${state}`,
    previous_state: 'draft',
    next_state: state,
    note: `${channel}: ${note || 'Updated in Mentor Concierge'}`,
  })
  await writeAuditLog(db, actorId, 'concierge.approval_recorded', mentorId, null, { state, channel })
  return res.json({ saved: true, profileApprovalState: state, profileApprovedAt: approvedAt })
}

async function togglePublishConcierge(
  db: SupabaseClient,
  actorId: string,
  body: any,
  res: VercelResponse,
) {
  const mentorId = String(body?.mentorId || '')
  const targetStatus = body?.targetStatus === 'published' ? 'published' : 'paused'
  if (!UUID_RE.test(mentorId)) return res.status(400).json({ error: 'Valid mentorId required.' })

  const [{ data: mentor, error: mErr }, { data: meta }, { data: svcs }] = await Promise.all([
    db.from('hm_mentors').select('*').eq('id', mentorId).maybeSingle(),
    db.from('hm_mentor_concierge_meta').select('*').eq('mentor_id', mentorId).maybeSingle(),
    db.from('hm_mentor_services').select('*').eq('mentor_id', mentorId).eq('active', true),
  ])
  if (mErr) throw mErr
  if (!mentor) return res.status(404).json({ error: 'Mentor not found.' })
  if (mentor.archived_at) return res.status(409).json({ error: 'Restore archived mentor before publishing.' })

  if (targetStatus === 'published') {
    const check = isConciergePublishComplete(mentor, meta, svcs || [])
    if (!check.ok) {
      return res.status(422).json({
        error: `Cannot publish yet: ${check.missing.join('; ')}.`,
        missing: check.missing,
      })
    }
    const { error: pubErr } = await db
      .from('hm_mentors')
      .update({
        status: 'published',
        verification_state: 'approved',
        is_verified: true,
        published_at: mentor.published_at || new Date().toISOString(),
      })
      .eq('id', mentorId)
    if (pubErr) throw pubErr
  } else {
    const { error: pauseErr } = await db
      .from('hm_mentors')
      .update({ status: 'paused', is_verified: false })
      .eq('id', mentorId)
    if (pauseErr) throw pauseErr
  }

  await db.from('hm_review_history').insert({
    mentor_id: mentorId,
    actor_id: actorId,
    action: targetStatus === 'published' ? 'concierge_publish' : 'concierge_pause',
    previous_state: mentor.status,
    next_state: targetStatus,
    note: cleanStr(body?.note, 400) || null,
  })
  await writeAuditLog(db, actorId, 'concierge.publish_changed', mentorId, { status: mentor.status }, { status: targetStatus })
  return res.json({ saved: true, status: targetStatus })
}

async function insertSlotsFromDateList(
  db: SupabaseClient,
  opts: {
    mentorId: string
    serviceId: string | null
    dates: string[]
    startTime: string
    endTime: string
    durationMinutes: number
    timezone: string
    status: 'unconfirmed' | 'available'
    actorId: string
    channel?: string | null
    note?: string | null
  },
) {
  const [sh, sm] = opts.startTime.split(':').map(Number)
  const [eh, em] = opts.endTime.split(':').map(Number)
  const startMin = sh * 60 + sm
  const endMin = eh * 60 + em
  if (endMin - startMin < opts.durationMinutes) return { inserted: 0 }

  const rows: any[] = []
  const nowMs = Date.now()
  for (const dateStr of opts.dates) {
    if (!DATE_RE.test(dateStr)) continue
    for (let m = startMin; m + opts.durationMinutes <= endMin; m += opts.durationMinutes) {
      const sH = String(Math.floor(m / 60)).padStart(2, '0')
      const sM = String(m % 60).padStart(2, '0')
      const eMin = m + opts.durationMinutes
      const eH = String(Math.floor(eMin / 60)).padStart(2, '0')
      const eM = String(eMin % 60).padStart(2, '0')
      const startIso = zonedLocalToIso(dateStr, `${sH}:${sM}`, opts.timezone)
      const endIso = zonedLocalToIso(dateStr, `${eH}:${eM}`, opts.timezone)
      if (!startIso || !endIso || Date.parse(startIso) <= nowMs) continue
      rows.push({
        mentor_id: opts.mentorId,
        service_id: opts.serviceId,
        slot_date: dateStr,
        start_at: startIso,
        end_at: endIso,
        timezone: opts.timezone,
        status: opts.status,
        confirmed_at: opts.status === 'available' ? new Date().toISOString() : null,
        confirmed_by: opts.status === 'available' ? opts.actorId : null,
        confirmation_channel: opts.channel || null,
        note: opts.note || null,
      })
    }
  }
  if (!rows.length) return { inserted: 0 }
  const { error } = await db
    .from('hm_concierge_slots')
    .upsert(rows, { onConflict: 'mentor_id,start_at', ignoreDuplicates: true })
  if (error) throw error
  return { inserted: rows.length }
}

async function manageWeeklySlots(
  db: SupabaseClient,
  actorId: string,
  body: any,
  res: VercelResponse,
) {
  const mentorId = String(body?.mentorId || '')
  const mode = cleanStr(body?.mode, 40)
  if (!UUID_RE.test(mentorId)) return res.status(400).json({ error: 'Valid mentorId required.' })

  const [{ data: mentor }, { data: svc }] = await Promise.all([
    db.from('hm_mentors').select('id,timezone').eq('id', mentorId).maybeSingle(),
    db.from('hm_mentor_services').select('id,duration_minutes').eq('mentor_id', mentorId).eq('active', true).order('sort_order').limit(1).maybeSingle(),
  ])
  if (!mentor) return res.status(404).json({ error: 'Mentor not found.' })
  const tz = mentor.timezone || 'Asia/Kolkata'
  const dur = Math.min(180, Math.max(15, Number(body?.durationMinutes) || svc?.duration_minutes || 30))
  const sharedServiceId = UUID_RE.test(String(body?.serviceId || '')) ? String(body.serviceId) : null

  if (mode === 'add_range') {
    const startDate = cleanStr(body?.startDate, 10)
    const endDate = cleanStr(body?.endDate, 10)
    const startTime = cleanStr(body?.startTime, 5) || '11:00'
    const endTime = cleanStr(body?.endTime, 5) || '13:00'
    if (!DATE_RE.test(startDate) || !DATE_RE.test(endDate) || !TIME_RE.test(startTime) || !TIME_RE.test(endTime)) {
      return res.status(400).json({ error: 'Provide valid date range and start/end times.' })
    }
    const weekdays = Array.isArray(body?.weekdays) && body.weekdays.length > 0 ? body.weekdays.map(Number) : [6, 0]
    const dates: string[] = []
    let cursor = Date.parse(`${startDate}T12:00:00Z`)
    const limit = Math.min(cursor + 35 * 86400_000, Date.parse(`${endDate}T12:00:00Z`))
    while (cursor <= limit) {
      const dt = new Date(cursor)
      if (weekdays.includes(dt.getUTCDay())) dates.push(dt.toISOString().slice(0, 10))
      cursor += 86400_000
    }
    const status = body?.confirmImmediately === true ? 'available' : 'unconfirmed'
    const out = await insertSlotsFromDateList(db, {
      mentorId,
      serviceId: sharedServiceId,
      dates,
      startTime,
      endTime,
      durationMinutes: dur,
      timezone: tz,
      status,
      actorId,
      channel: cleanStr(body?.channel, 40) || null,
      note: cleanStr(body?.note, 300) || null,
    })
    await writeAuditLog(db, actorId, 'concierge.slots_generated', mentorId, null, { mode, status, ...out })
    return res.json({ ok: true, ...out })
  }

  if (mode === 'add_single') {
    const slotDate = cleanStr(body?.slotDate, 10)
    const startTime = cleanStr(body?.startTime, 5)
    const endTime = cleanStr(body?.endTime, 5)
    const startIso = zonedLocalToIso(slotDate, startTime, tz)
    const endIso = zonedLocalToIso(slotDate, endTime, tz)
    if (!startIso || !endIso || Date.parse(endIso) <= Date.parse(startIso) || Date.parse(startIso) <= Date.now()) {
      return res.status(400).json({ error: 'Slot must be a valid future window.' })
    }
    const status = body?.confirmImmediately === true ? 'available' : 'unconfirmed'
    const { error } = await db.from('hm_concierge_slots').insert({
      mentor_id: mentorId,
      service_id: sharedServiceId,
      slot_date: slotDate,
      start_at: startIso,
      end_at: endIso,
      timezone: tz,
      status,
      confirmed_at: status === 'available' ? new Date().toISOString() : null,
      confirmed_by: status === 'available' ? actorId : null,
      confirmation_channel: cleanStr(body?.channel, 40) || null,
      note: cleanStr(body?.note, 300) || null,
    })
    if (error) {
      if (error.code === '23505') return res.status(409).json({ error: 'A slot already exists at that time.' })
      throw error
    }
    await writeAuditLog(db, actorId, 'concierge.slot_added', mentorId, null, { slotDate, startTime, status })
    return res.json({ ok: true, inserted: 1 })
  }

  if (mode === 'copy_previous_week') {
    const targetStartDate = cleanStr(body?.targetWeekStartDate, 10)
    if (!DATE_RE.test(targetStartDate)) return res.status(400).json({ error: 'Provide targetWeekStartDate.' })
    const targetStartMs = Date.parse(`${targetStartDate}T00:00:00Z`)
    const prevStartIso = new Date(targetStartMs - 7 * 86400_000).toISOString()
    const prevEndIso = new Date(targetStartMs).toISOString()

    const { data: prevSlots, error } = await db
      .from('hm_concierge_slots')
      .select('start_at,end_at,service_id')
      .eq('mentor_id', mentorId)
      .gte('start_at', prevStartIso)
      .lt('start_at', prevEndIso)
      .neq('status', 'blocked')
    if (error) throw error
    const nowMs = Date.now()
    const nextRows = (prevSlots || [])
      .map((s: any) => {
        const sMs = Date.parse(s.start_at) + 7 * 86400_000
        const eMs = Date.parse(s.end_at) + 7 * 86400_000
        if (sMs <= nowMs) return null
        const slotDate = new Intl.DateTimeFormat('sv-SE', { timeZone: tz, dateStyle: 'short' }).format(new Date(sMs))
        return {
          mentor_id: mentorId,
          service_id: s.service_id || null,
          slot_date: slotDate,
          start_at: new Date(sMs).toISOString(),
          end_at: new Date(eMs).toISOString(),
          timezone: tz,
          // Always copy as unconfirmed — admin must explicitly confirm before public learners see it
          status: 'unconfirmed',
          note: 'Copied from previous week — awaiting mentor confirmation',
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)

    if (nextRows.length) {
      const { error: upErr } = await db
        .from('hm_concierge_slots')
        .upsert(nextRows, { onConflict: 'mentor_id,start_at', ignoreDuplicates: true })
      if (upErr) throw upErr
    }
    await writeAuditLog(db, actorId, 'concierge.week_copied_unconfirmed', mentorId, null, { count: nextRows.length })
    return res.json({ ok: true, copied: nextRows.length })
  }

  if (mode === 'skip_week') {
    const startDate = cleanStr(body?.weekStartDate, 10)
    const endDate = cleanStr(body?.weekEndDate, 10)
    if (!DATE_RE.test(startDate) || !DATE_RE.test(endDate)) return res.status(400).json({ error: 'Provide week date range.' })
    const { data, error } = await db
      .from('hm_concierge_slots')
      .update({
        status: 'blocked',
        note: cleanStr(body?.note, 300) || 'Week paused via Concierge',
        updated_at: new Date().toISOString(),
      })
      .eq('mentor_id', mentorId)
      .gte('slot_date', startDate)
      .lte('slot_date', endDate)
      .in('status', ['unconfirmed', 'available'])
      .select('id')
    if (error) throw error
    await writeAuditLog(db, actorId, 'concierge.week_skipped', mentorId, null, { startDate, endDate, blocked: data?.length || 0 })
    return res.json({ ok: true, blocked: data?.length || 0 })
  }

  if (mode === 'set_slot_status') {
    const slotIds = Array.isArray(body?.slotIds) ? body.slotIds.filter((x: unknown) => UUID_RE.test(String(x))) : []
    const nextStatus = cleanStr(body?.status, 30)
    if (!slotIds.length || !['available', 'unconfirmed', 'blocked'].includes(nextStatus)) {
      return res.status(400).json({ error: 'Provide valid slotIds and target status (available | unconfirmed | blocked).' })
    }
    const { data, error } = await db
      .from('hm_concierge_slots')
      .update({
        status: nextStatus,
        confirmed_at: nextStatus === 'available' ? new Date().toISOString() : null,
        confirmed_by: nextStatus === 'available' ? actorId : null,
        confirmation_channel: cleanStr(body?.channel, 40) || null,
        note: body?.note !== undefined ? cleanStr(body.note, 300) || null : undefined,
        updated_at: new Date().toISOString(),
      })
      .eq('mentor_id', mentorId)
      .in('id', slotIds)
      .in('status', ['unconfirmed', 'available', 'blocked'])
      .select('id')
    if (error) throw error
    await writeAuditLog(db, actorId, 'concierge.slots_status_updated', mentorId, null, { nextStatus, count: data?.length || 0 })
    return res.json({ ok: true, updated: data?.length || 0 })
  }

  return res.status(400).json({ error: 'Unsupported slot action mode.' })
}

async function manageConciergeBooking(
  db: SupabaseClient,
  actorId: string,
  body: any,
  res: VercelResponse,
) {
  const mentorId = String(body?.mentorId || '')
  const bookingId = String(body?.bookingId || '')
  const op = cleanStr(body?.operation, 40)
  if (!UUID_RE.test(mentorId) || !UUID_RE.test(bookingId)) {
    return res.status(400).json({ error: 'Valid mentorId and bookingId required.' })
  }

  const [{ data: booking, error: bErr }, { data: mentor }, { data: meta }] = await Promise.all([
    db.from('hm_bookings').select('*').eq('id', bookingId).eq('mentor_id', mentorId).maybeSingle(),
    db.from('hm_mentors').select('name,role,user_id,timezone,availability_confirmation_mode').eq('id', mentorId).maybeSingle(),
    db.from('hm_mentor_concierge_meta').select('notification_email').eq('mentor_id', mentorId).maybeSingle(),
  ])
  if (bErr) throw bErr
  if (!booking || !mentor) return res.status(404).json({ error: 'Booking not found.' })

  const { data: studentProfile } = await db.from('hm_profiles').select('full_name,email').eq('id', booking.mentee_id).maybeSingle()
  const mentorEmail = booking.mentor_email || meta?.notification_email || null
  const studentEmail = booking.student_email || studentProfile?.email || null
  const menteeName = studentProfile?.full_name || 'Learner'

  if (op === 'cancel') {
    if (['cancelled', 'completed', 'expired'].includes(booking.status)) {
      return res.status(409).json({ error: 'This booking is already finalized or cancelled.' })
    }
    const reason = cleanStr(body?.reason, 300) || 'Cancelled via Helpamart Concierge'
    const nextStatus = booking.payment_status === 'completed' ? 'refund_pending' : 'cancelled'
    const { error: updErr } = await db
      .from('hm_bookings')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('id', bookingId)
      .eq('mentor_id', mentorId)
    if (updErr) throw updErr

    let calendarSynced = false
    if (booking.calendar_event_id) {
      try {
        const creds = await resolveCentralMeetCredentials(db, { requestId: bookingId })
        if (creds.ok) {
          const tok = await getGoogleAccessToken(creds.credentials, db, { requestId: bookingId })
          if (tok.grantedScope?.split(/\s+/).includes(MEET_CALENDAR_SCOPE)) {
            calendarSynced = await cancelBookingCalendarEvent(tok.accessToken, booking.calendar_event_id, {
              requestId: bookingId,
            })
          }
        }
      } catch {
        calendarSynced = false
      }
    }

    await cancelBookingReminders(db, bookingId)
    await sendConciergeBookingChangeNotifications(db, {
      mode: 'cancelled',
      bookingId,
      mentorName: mentor.name,
      mentorEmail,
      menteeName,
      menteeEmail: studentEmail,
      serviceTitle: booking.service_title || '1:1 Mentorship Session',
      startAt: booking.start_at,
      endAt: booking.end_at,
      timezone: booking.timezone,
      reason,
    })
    await writeAuditLog(db, actorId, 'concierge.booking_cancelled', mentorId, { bookingId, status: booking.status }, { nextStatus, reason, calendarSynced })
    return res.json({ ok: true, status: nextStatus, calendarSynced })
  }

  if (op === 'reschedule') {
    const newStartAt = cleanStr(body?.newStartAt, 60)
    const durationMs = Date.parse(booking.end_at) - Date.parse(booking.start_at)
    const newStartMs = Date.parse(newStartAt)
    if (!Number.isFinite(newStartMs) || newStartMs <= Date.now()) {
      return res.status(400).json({ error: 'Choose a valid future start time.' })
    }
    const newEndAt = new Date(newStartMs + durationMs).toISOString()

    if (mentor.availability_confirmation_mode === 'weekly_confirmed') {
      const { data: targetSlot } = await db
        .from('hm_concierge_slots')
        .select('id,status')
        .eq('mentor_id', mentorId)
        .eq('start_at', new Date(newStartMs).toISOString())
        .maybeSingle()
      if (!targetSlot || targetSlot.status !== 'available') {
        return res.status(409).json({ error: 'Destination slot is not confirmed available.' })
      }
    }

    const prevStart = booking.start_at
    const prevEnd = booking.end_at
    const { error: resErr } = await db
      .from('hm_bookings')
      .update({
        start_at: new Date(newStartMs).toISOString(),
        end_at: newEndAt,
        reminder_60_sent_at: null,
        reminder_30_sent_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', bookingId)
      .eq('mentor_id', mentorId)
      .eq('status', 'confirmed')
    if (resErr) throw resErr

    let calendarSynced = false
    if (booking.calendar_event_id) {
      try {
        const creds = await resolveCentralMeetCredentials(db, { requestId: bookingId })
        if (creds.ok) {
          const tok = await getGoogleAccessToken(creds.credentials, db, { requestId: bookingId })
          if (tok.grantedScope?.split(/\s+/).includes(MEET_CALENDAR_SCOPE)) {
            calendarSynced = await updateBookingCalendarEvent(
              tok.accessToken,
              booking.calendar_event_id,
              { startAt: new Date(newStartMs).toISOString(), endAt: newEndAt, timezone: booking.timezone },
              { requestId: bookingId },
            )
          }
        }
      } catch {
        calendarSynced = false
      }
    }

    await cancelBookingReminders(db, bookingId)
    await enqueueBookingReminders(db, {
      bookingId,
      mentorName: mentor.name,
      mentorEmail,
      menteeName,
      menteeEmail: studentEmail,
      serviceTitle: booking.service_title || '1:1 Mentorship Session',
      startAt: new Date(newStartMs).toISOString(),
      endAt: newEndAt,
      timezone: booking.timezone,
      meetUrl: booking.meet_link || null,
    })

    await sendConciergeBookingChangeNotifications(db, {
      mode: 'rescheduled',
      bookingId,
      mentorName: mentor.name,
      mentorEmail,
      menteeName,
      menteeEmail: studentEmail,
      serviceTitle: booking.service_title || '1:1 Mentorship Session',
      startAt: new Date(newStartMs).toISOString(),
      endAt: newEndAt,
      previousStartAt: prevStart,
      previousEndAt: prevEnd,
      timezone: booking.timezone,
      meetUrl: booking.meet_link || null,
      reason: cleanStr(body?.reason, 300) || null,
    })
    await writeAuditLog(db, actorId, 'concierge.booking_rescheduled', mentorId, { bookingId, prevStart }, { newStartAt, calendarSynced })
    return res.json({ ok: true, startAt: newStartAt, endAt: newEndAt, calendarSynced })
  }

  if (op === 'retry-notifications') {
    if (!booking.meet_link) {
      const outcome = await finalize(db, null, bookingId, crypto.randomUUID(), { allowAdminRetry: true })
      await writeAuditLog(db, actorId, 'concierge.booking_meet_retried', mentorId, null, { bookingId })
      return res.json({ ok: true, outcome })
    }
    const dispatched = await sendConciergeBookingNotifications(db, {
      bookingId,
      mentorName: mentor.name,
      mentorRole: mentor.role || undefined,
      mentorEmail,
      menteeName,
      menteeEmail: studentEmail,
      serviceTitle: booking.service_title || '1:1 Mentorship Session',
      startAt: booking.start_at,
      endAt: booking.end_at,
      timezone: booking.timezone,
      meetUrl: booking.meet_link,
      discussionTopic: booking.discussion_topic || null,
      sessionLanguage: booking.session_language || null,
      notes: booking.notes || null,
    })
    await writeAuditLog(db, actorId, 'concierge.booking_emails_resent', mentorId, null, { bookingId, dispatched })
    return res.json({ ok: true, dispatched })
  }

  return res.status(400).json({ error: 'Unsupported booking operation.' })
}

async function createPreviewLink(
  db: SupabaseClient,
  actorId: string,
  req: VercelRequest,
  res: VercelResponse,
) {
  const mentorId = String(req.body?.mentorId || '')
  if (!UUID_RE.test(mentorId)) return res.status(400).json({ error: 'Valid mentorId required.' })
  const daysValid = Math.min(30, Math.max(1, Number(req.body?.daysValid) || 7))
  const token = randomBytes(24).toString('base64url')
  const tokenHash = createHash('sha256').update(token).digest('hex')
  const expiresAt = new Date(Date.now() + daysValid * 86400_000).toISOString()

  const { error } = await db.from('hm_mentor_concierge_meta').upsert(
    {
      mentor_id: mentorId,
      preview_token_hash: tokenHash,
      preview_token_expires_at: expiresAt,
      preview_token_revoked_at: null,
      updated_by: actorId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'mentor_id' },
  )
  if (error) throw error

  const previewPath = `/concierge-review/${mentorId}?token=${encodeURIComponent(token)}`
  const previewUrl = `${resolvePublicOrigin(req)}${previewPath}`
  await writeAuditLog(db, actorId, 'concierge.preview_link_created', mentorId, null, { expiresAt })
  return res.json({ previewPath, previewUrl, expiresAt })
}

async function revokePreviewLink(
  db: SupabaseClient,
  actorId: string,
  body: any,
  res: VercelResponse,
) {
  const mentorId = String(body?.mentorId || '')
  if (!UUID_RE.test(mentorId)) return res.status(400).json({ error: 'Valid mentorId required.' })
  const { error } = await db
    .from('hm_mentor_concierge_meta')
    .update({
      preview_token_hash: null,
      preview_token_revoked_at: new Date().toISOString(),
      updated_by: actorId,
      updated_at: new Date().toISOString(),
    })
    .eq('mentor_id', mentorId)
  if (error) throw error
  await writeAuditLog(db, actorId, 'concierge.preview_link_revoked', mentorId, null, { revoked: true })
  return res.json({ revoked: true })
}

async function sendClaimInvite(
  db: SupabaseClient,
  actorId: string,
  req: VercelRequest,
  res: VercelResponse,
) {
  const mentorId = String(req.body?.mentorId || '')
  if (!UUID_RE.test(mentorId)) return res.status(400).json({ error: 'Valid mentorId required.' })

  const [{ data: mentor }, { data: meta }, { data: svcs }] = await Promise.all([
    db.from('hm_mentors').select('id,user_id,name,role,slug,complimentary_enabled,availability_confirmation_mode').eq('id', mentorId).maybeSingle(),
    db.from('hm_mentor_concierge_meta').select('*').eq('mentor_id', mentorId).maybeSingle(),
    db.from('hm_mentor_services').select('title').eq('mentor_id', mentorId).eq('active', true).order('sort_order').limit(1),
  ])
  if (!mentor || !meta?.notification_email || !isSafeEmailAddress(meta.notification_email)) {
    return res.status(400).json({ error: 'Save a valid mentor notification email before sending a claim invite.' })
  }
  if (mentor.user_id || meta.claim_status === 'claimed') {
    return res.status(409).json({ error: 'This mentor profile has already been claimed.' })
  }

  const origin = resolvePublicOrigin(req)
  let claimUrl = `${origin}/login?next=${encodeURIComponent('/mentor-dashboard')}`

  if (req.body?.includeMagicLink !== false && typeof (db.auth as any)?.admin?.generateLink === 'function') {
    try {
      const linkRes = await (db.auth as any).admin.generateLink({
        type: 'magiclink',
        email: meta.notification_email.trim().toLowerCase(),
        options: { redirectTo: `${origin}/mentor-dashboard` },
      })
      const actionLink = linkRes?.data?.properties?.action_link
      if (typeof actionLink === 'string' && actionLink.startsWith('https://')) {
        claimUrl = actionLink
      }
    } catch {
      // Fallback cleanly to standard passwordless OTP/Google login URL
    }
  }

  // Generate fresh private preview link alongside claim invite when requested
  let previewUrl: string | null = null
  if (req.body?.includePreviewLink === true) {
    const token = randomBytes(24).toString('base64url')
    const tokenHash = createHash('sha256').update(token).digest('hex')
    await db
      .from('hm_mentor_concierge_meta')
      .update({
        preview_token_hash: tokenHash,
        preview_token_expires_at: new Date(Date.now() + 7 * 86400_000).toISOString(),
        preview_token_revoked_at: null,
      })
      .eq('mentor_id', mentorId)
    previewUrl = `${origin}/concierge-review/${mentorId}?token=${encodeURIComponent(token)}`
  }

  const mail = buildConciergeEmailPreview('mentor_claim_invite', {
    mentorName: mentor.name,
    mentorRole: mentor.role,
    serviceTitle: svcs?.[0]?.title || '1:1 Guidance Session',
    defaultScheduleLabel:
      mentor.availability_confirmation_mode === 'weekly_confirmed'
        ? 'Confirmed weekly via Concierge or Mentor Studio'
        : 'Configured weekly schedule',
    claimUrl,
    previewUrl,
  })

  const sent = await sendEmailSafe({
    referenceId: mentorId,
    kind: 'concierge_claim_invite',
    idempotencyKey: `concierge_claim:${mentorId}:${Date.now()}`,
    to: meta.notification_email.trim().toLowerCase(),
    replyTo: 'hello@helpamart.com',
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
    db,
  })

  if (!sent.sent) {
    return res.status(503).json({
      error: `Email delivery unavailable right now (${sent.errorClass || 'provider_error'}).`,
      emailStatus: sent.errorClass || 'failed',
    })
  }

  await db
    .from('hm_mentor_concierge_meta')
    .update({
      claim_status: 'invited',
      claim_invited_at: new Date().toISOString(),
      claim_invited_by: actorId,
      updated_by: actorId,
      updated_at: new Date().toISOString(),
    })
    .eq('mentor_id', mentorId)

  await writeAuditLog(db, actorId, 'concierge.claim_invite_sent', mentorId, null, { sent: true })
  return res.json({ sent: true, claimStatus: 'invited' })
}

async function sendWeeklyCheck(
  db: SupabaseClient,
  actorId: string,
  body: any,
  res: VercelResponse,
) {
  const mentorId = String(body?.mentorId || '')
  if (!UUID_RE.test(mentorId)) return res.status(400).json({ error: 'Valid mentorId required.' })
  const [{ data: mentor }, { data: meta }] = await Promise.all([
    db.from('hm_mentors').select('name').eq('id', mentorId).maybeSingle(),
    db.from('hm_mentor_concierge_meta').select('notification_email,preferences').eq('mentor_id', mentorId).maybeSingle(),
  ])
  if (!mentor || !meta?.notification_email || !isSafeEmailAddress(meta.notification_email)) {
    return res.status(400).json({ error: 'Save a valid mentor notification email first.' })
  }

  const weekRangeLabel = cleanStr(body?.weekRangeLabel, 80) || 'this upcoming weekend'
  const defaultScheduleLabel =
    cleanStr(body?.defaultScheduleLabel, 140) ||
    'Saturday & Sunday · 11:00 AM – 1:00 PM IST (30-min 1:1 sessions)'

  const mail = buildConciergeEmailPreview('weekly_availability_check', {
    mentorName: mentor.name,
    weekRangeLabel,
    defaultScheduleLabel,
  })

  const sent = await sendEmailSafe({
    referenceId: mentorId,
    kind: 'concierge_weekly_check',
    idempotencyKey: `concierge_weekly:${mentorId}:${Date.now()}`,
    to: meta.notification_email.trim().toLowerCase(),
    replyTo: 'hello@helpamart.com',
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
    db,
  })

  if (!sent.sent) {
    return res.status(503).json({ error: `Could not send weekly check email (${sent.errorClass || 'error'}).` })
  }

  const prefs = {
    ...(meta.preferences && typeof meta.preferences === 'object' ? meta.preferences : {}),
    lastWeeklyCheckAt: new Date().toISOString(),
    lastWeeklyCheckRange: weekRangeLabel,
  }
  await db
    .from('hm_mentor_concierge_meta')
    .update({ preferences: prefs, updated_by: actorId, updated_at: new Date().toISOString() })
    .eq('mentor_id', mentorId)

  await writeAuditLog(db, actorId, 'concierge.weekly_check_sent', mentorId, null, { weekRangeLabel })
  return res.json({ sent: true })
}

function previewEmailTemplate(body: any, res: VercelResponse) {
  const kind = String(body?.kind || 'mentor_claim_invite') as ConciergeEmailTemplateKey
  const allowed: ConciergeEmailTemplateKey[] = [
    'mentor_claim_invite',
    'weekly_availability_check',
    'concierge_booking_mentor',
    'concierge_booking_learner',
    'concierge_booking_rescheduled',
    'concierge_booking_cancelled',
    'concierge_reminder_24h',
    'concierge_reminder_1h',
  ]
  if (!allowed.includes(kind)) return res.status(400).json({ error: 'Invalid email template key.' })
  const ctx = body?.context && typeof body.context === 'object' ? body.context : {}
  const preview = buildConciergeEmailPreview(kind, {
    mentorName: cleanStr(ctx.mentorName, 80) || 'Mentor Name',
    mentorRole: cleanStr(ctx.mentorRole, 120) || 'Executive Advisor',
    menteeName: cleanStr(ctx.menteeName, 80) || 'Learner Name',
    serviceTitle: cleanStr(ctx.serviceTitle, 120) || '1:1 Guidance & Strategy Conversation',
    discussionTopic: cleanStr(ctx.discussionTopic, 60) || 'Decision-Making',
    sessionLanguage: cleanStr(ctx.sessionLanguage, 40) || 'English',
    notes: cleanStr(ctx.notes, 400) || 'Seeking clarity on career priorities.',
    dateLabel: cleanStr(ctx.dateLabel, 80) || 'Saturday, 2 January 2027',
    timeLabel: cleanStr(ctx.timeLabel, 80) || '11:00 AM – 11:30 AM IST',
    weekRangeLabel: cleanStr(ctx.weekRangeLabel, 60) || 'Sat 2 – Sun 3 Jan 2027',
    meetUrl: 'https://meet.google.com/abc-defg-hij',
    bookingRef: 'HM-CONCIERGE',
    claimUrl: 'https://helpamart.com/login?next=/mentor-dashboard',
    previewUrl: 'https://helpamart.com/concierge-review/sample?token=preview',
  })
  return res.json(preview)
}

// ─── Public Tokenized Profile Review Preview (Zero PII, Revocable, Noindex) ─

export async function handlePublicConciergePreview(
  db: SupabaseClient,
  req: VercelRequest,
  res: VercelResponse,
) {
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('X-Robots-Tag', 'noindex, nofollow')
  const mentorId = String(req.query?.mentorId || '')
  const token = String(req.query?.token || '')
  if (!UUID_RE.test(mentorId) || token.length < 16 || token.length > 120) {
    return res.status(400).json({ error: 'Invalid preview request.' })
  }

  const hash = createHash('sha256').update(token).digest('hex')
  const [{ data: meta, error: metaErr }, { data: mentor, error: mErr }, { data: svcs }] = await Promise.all([
    db
      .from('hm_mentor_concierge_meta')
      .select('preview_token_hash,preview_token_expires_at,preview_token_revoked_at,profile_approval_state,profile_approved_at')
      .eq('mentor_id', mentorId)
      .maybeSingle(),
    db
      .from('hm_mentors')
      .select('id,slug,name,role,company,location,intro,about,photo_url,languages,categories,skills,education,companies,achievements,years_experience,linkedin_url,website_url,timezone,availability_confirmation_mode,complimentary_enabled,archived_at')
      .eq('id', mentorId)
      .maybeSingle(),
    db
      .from('hm_mentor_services')
      .select('id,title,description,duration_minutes,price_cents,currency,format,is_complimentary,discussion_topics,preparation_instructions')
      .eq('mentor_id', mentorId)
      .eq('active', true)
      .order('sort_order'),
  ])

  if (metaErr) {
    if (isMissingConciergeSchema(metaErr)) {
      return res.status(503).json({ migrationPending: true, error: 'Preview unavailable before database setup.' })
    }
    throw metaErr
  }
  if (mErr || !mentor || mentor.archived_at || !meta?.preview_token_hash) {
    return res.status(404).json({ error: 'Preview link expired or revoked.' })
  }
  if (meta.preview_token_revoked_at || (meta.preview_token_expires_at && Date.parse(meta.preview_token_expires_at) <= Date.now())) {
    return res.status(410).json({ error: 'This private preview link has expired or been revoked.' })
  }
  if (meta.preview_token_hash !== hash) {
    return res.status(403).json({ error: 'Preview token is invalid.' })
  }

  return res.json({
    mentor,
    services: svcs || [],
    approvalState: meta.profile_approval_state,
    approvedAt: meta.profile_approved_at,
    expiresAt: meta.preview_token_expires_at,
  })
}
