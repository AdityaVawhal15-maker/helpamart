import type { DatabaseRows } from '../src/database.generated.js'
import type { SupabaseClient } from '@supabase/supabase-js'
import { availableSlots, dayKey } from '../src/lib/slots.js'
import { LANGUAGE_CATALOGUE } from '../src/i18n/catalogue.js'
import type { MentorService } from '../src/types.js'

function isMissingConciergeColumnError(error: any): boolean {
  const code = String(error?.code || '')
  const msg = String(error?.message || '')
  return (
    code === '42703' ||
    code === '42P01' ||
    code === 'PGRST204' ||
    code === 'PGRST205' ||
    /column .* does not exist|could not find .* column/i.test(msg)
  )
}

export interface ConciergeOfferMeta {
  managementMode: 'self_service' | 'admin_managed'
  availabilityConfirmationMode: 'recurring' | 'weekly_confirmed'
  complimentaryEnabled: boolean
}

export async function offer(db: SupabaseClient, slug: string, serviceId?: string) {
  if (!slug || typeof slug !== 'string' || slug.length > 250) return null

  let mentor: any = null
  const richQuery = await db
    .from('hm_mentors')
    .select(
      'id,user_id,slug,name,services,availability,timezone,buffer_minutes,advance_days,min_notice_hours,max_bookings_per_day,languages,updated_at,archived_at,management_mode,availability_confirmation_mode,complimentary_enabled',
    )
    .eq('slug', slug)
    .eq('status', 'published')
    .eq('verification_state', 'approved')
    .is('archived_at', null)
    .maybeSingle()

  if (richQuery.error && isMissingConciergeColumnError(richQuery.error)) {
    const legacyQuery = await db
      .from('hm_mentors')
      .select(
        'id,user_id,slug,name,services,availability,timezone,buffer_minutes,advance_days,min_notice_hours,max_bookings_per_day,languages,updated_at,archived_at',
      )
      .eq('slug', slug)
      .eq('status', 'published')
      .eq('verification_state', 'approved')
      .is('archived_at', null)
      .maybeSingle()
    if (legacyQuery.error) throw legacyQuery.error
    mentor = legacyQuery.data
      ? {
          ...legacyQuery.data,
          management_mode: 'self_service',
          availability_confirmation_mode: 'recurring',
          complimentary_enabled: false,
        }
      : null
  } else {
    if (richQuery.error) throw richQuery.error
    mentor = richQuery.data
  }

  if (!mentor) return null

  // Load the authoritative active service from hm_mentor_services (not JSON)
  let service: MentorService | null = null
  if (serviceId) {
    const richSvc = await db
      .from('hm_mentor_services')
      .select(
        'id,title,description,duration_minutes,price_cents,currency,format,languages,active,sort_order,is_complimentary,discussion_topics,preparation_instructions',
      )
      .eq('mentor_id', mentor.id)
      .eq('active', true)
      .eq('id', serviceId)
      .maybeSingle()

    let svc: any = richSvc.data
    if (richSvc.error && isMissingConciergeColumnError(richSvc.error)) {
      const legacySvc = await db
        .from('hm_mentor_services')
        .select('id,title,description,duration_minutes,price_cents,currency,format,languages,active,sort_order,preparation_instructions')
        .eq('mentor_id', mentor.id)
        .eq('active', true)
        .eq('id', serviceId)
        .maybeSingle()
      if (legacySvc.error) throw legacySvc.error
      svc = legacySvc.data
    } else if (richSvc.error) {
      throw richSvc.error
    }

    if (svc) {
      service = {
        id: svc.id,
        title: svc.title,
        description: svc.description,
        durationMinutes: svc.duration_minutes,
        priceCents: svc.price_cents,
        currency: svc.currency,
        format: svc.format,
        active: svc.active,
        isComplimentary: svc.is_complimentary === true,
        discussionTopics: Array.isArray(svc.discussion_topics) ? svc.discussion_topics : [],
        preparationInstructions: svc.preparation_instructions ?? null,
      }
    }
  }
  if (!service) return null

  const conciergeMeta: ConciergeOfferMeta = {
    managementMode: mentor.management_mode === 'admin_managed' ? 'admin_managed' : 'self_service',
    availabilityConfirmationMode:
      mentor.availability_confirmation_mode === 'weekly_confirmed' ? 'weekly_confirmed' : 'recurring',
    complimentaryEnabled: mentor.complimentary_enabled === true,
  }

  return { mentor, service, price: service.priceCents, conciergeMeta }
}

export type OpenSlotItem = { start: string; end: string; day: string; slotId?: string }

export async function openSlots(
  db: SupabaseClient,
  offering: NonNullable<Awaited<ReturnType<typeof offer>>>,
  exclude?: string,
): Promise<OpenSlotItem[]> {
  const { mentor, service, conciergeMeta } = offering
  if (!service) return []
  const now = Date.now()

  const query = db
    .from('hm_bookings')
    .select('start_at,end_at')
    .eq('mentor_id', mentor.id)
    .in('status', ['reserved', 'pending', 'payment_pending', 'paid_pending_meeting', 'confirmed', 'completed'])
    .gt('end_at', new Date(now - 86400000).toISOString())
    .lt('start_at', new Date(now + (mentor.advance_days + 1) * 86400000).toISOString())
    .limit(1000)
  if (exclude) query.neq('id', exclude)
  const { data: bookingRows, error } = await query
  if (error || bookingRows.length === 1000) throw Error('Availability unavailable')

  let blocksData: { starts_at: string; ends_at: string }[] = []
  if (process.env.HELPAMART_OPERATIONS === 'enabled') {
    const blocks = await db
      .from('hm_exceptions')
      .select('starts_at,ends_at')
      .eq('mentor_id', mentor.id)
      .gt('ends_at', new Date(now).toISOString())
      .limit(1000)
    if (blocks.error || blocks.data.length === 1000) throw Error('Availability unavailable')
    blocksData = blocks.data
  }

  // Weekly confirmed Concierge schedule reads ONLY explicitly approved future hm_concierge_slots
  if (conciergeMeta.availabilityConfirmationMode === 'weekly_confirmed') {
    const minStartIso = new Date(now + Math.max(0, mentor.min_notice_hours || 0) * 3600_000).toISOString()
    const maxEndIso = new Date(now + (mentor.advance_days + 1) * 86400_000).toISOString()
    const { data: confirmedRows, error: slotErr } = await db
      .from('hm_concierge_slots')
      .select('id,service_id,start_at,end_at,status')
      .eq('mentor_id', mentor.id)
      .eq('status', 'available')
      .gt('start_at', minStartIso)
      .lt('start_at', maxEndIso)
      .order('start_at', { ascending: true })
      .limit(500)

    if (slotErr) {
      if (isMissingConciergeColumnError(slotErr)) return []
      throw Error('Availability unavailable')
    }

    const tz = mentor.timezone || 'Asia/Kolkata'
    const durationMs = service.durationMinutes * 60_000
    const bufferMs = Math.max(0, mentor.buffer_minutes || 0) * 60_000
    const dailyBookingCounts = new Map<string, number>()
    for (const b of bookingRows) {
      const k = dayKey(b.start_at, tz)
      dailyBookingCounts.set(k, (dailyBookingCounts.get(k) || 0) + 1)
    }

    const maxPerDay = mentor.max_bookings_per_day || 4
    const out: OpenSlotItem[] = []

    for (const row of confirmedRows || []) {
      if (row.service_id && service.id && row.service_id !== service.id) continue
      const sMs = Date.parse(row.start_at)
      const eMs = Date.parse(row.end_at)
      if (!Number.isFinite(sMs) || !Number.isFinite(eMs) || eMs - sMs !== durationMs) continue

      const overlapsBooking = bookingRows.some(
        b => sMs < Date.parse(b.end_at) + bufferMs && eMs > Date.parse(b.start_at) - bufferMs,
      )
      if (overlapsBooking) continue

      const overlapsException = blocksData.some(
        b => sMs < Date.parse(b.ends_at) && eMs > Date.parse(b.starts_at),
      )
      if (overlapsException) continue

      const slotDay = dayKey(row.start_at, tz)
      if ((dailyBookingCounts.get(slotDay) || 0) >= maxPerDay) continue

      out.push({
        start: new Date(sMs).toISOString(),
        end: new Date(eMs).toISOString(),
        day: slotDay,
        slotId: row.id,
      })
    }
    return out
  }

  const slots = availableSlots(
    {
      timezone: mentor.timezone,
      availability: mentor.availability,
      bufferMinutes: mentor.buffer_minutes,
      advanceDays: mentor.advance_days,
      minNoticeHours: mentor.min_notice_hours,
      maxBookingsPerDay: mentor.max_bookings_per_day,
    },
    service.durationMinutes,
    bookingRows,
    now,
  )
  if (!blocksData.length) return slots
  return slots.filter(
    s => !blocksData.some(b => Date.parse(s.start) < Date.parse(b.ends_at) && Date.parse(s.end) > Date.parse(b.starts_at)),
  )
}

export type RequestData = {
  mentorSlug: string
  serviceId: string
  expectedPriceCents?: number
  timezone: string
  startAt: string
  sessionLanguage?: string
  discussionTopic?: string
  notes?: string
}

function sanitizeGoalNotes(input: unknown): string | null {
  if (typeof input !== 'string') return null
  const cleaned = Array.from(input)
    .filter(ch => {
      const code = ch.charCodeAt(0)
      return code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127)
    })
    .join('')
    .trim()
  if (!cleaned) return null
  return cleaned.slice(0, 1000)
}

function sanitizeTopic(input: unknown): string | null {
  if (typeof input !== 'string') return null
  const cleaned = input.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim()
  return cleaned ? cleaned.slice(0, 80) : null
}

async function resolveMentorEmail(db: SupabaseClient, mentor: { id: string; user_id: string | null }): Promise<string | null> {
  if (mentor.user_id) {
    const { data } = await db.from('hm_profiles').select('email').eq('id', mentor.user_id).maybeSingle()
    if (data?.email) return data.email
  }
  const { data: meta, error } = await db
    .from('hm_mentor_concierge_meta')
    .select('notification_email')
    .eq('mentor_id', mentor.id)
    .maybeSingle()
  if (!error && meta?.notification_email) return meta.notification_email
  return null
}

export async function reserve(db: SupabaseClient, userId: string, body: RequestData, key?: string) {
  const offering = await offer(db, body.mentorSlug, body.serviceId)
  if (!offering?.service) return { error: 'This session is unavailable. Please choose another service.' }
  const { mentor, service, price } = offering
  if (mentor.user_id && mentor.user_id === userId) {
    return { error: 'You cannot book a session with yourself. Choose a different mentor.' }
  }
  // Paid path requires positive price
  if (!price || price <= 0 || service.isComplimentary) {
    return { error: 'This service has no valid paid price. Please contact support.' }
  }
  if (body.expectedPriceCents !== price) return { error: 'Price changed. Refresh the service before checkout.' }
  if (body.timezone !== mentor.timezone || typeof body.startAt !== 'string') {
    return { error: 'Please select a new slot.' }
  }
  const slot = (await openSlots(db, offering)).find(s => s.start === body.startAt)
  if (!slot) return { error: 'This time is no longer available. Choose another slot.' }

  const languages: string[] = mentor.languages?.length ? mentor.languages : ['English']
  const selected = body.sessionLanguage || languages[0]
  if (typeof selected !== 'string' || !languages.includes(selected)) {
    return { error: 'Choose a supported session language.' }
  }
  const language = LANGUAGE_CATALOGUE.find(l => [l.code, l.english, l.native].includes(selected))

  const [{ data: student, error: stuErr }, mentorEmail] = await Promise.all([
    db.from('hm_profiles').select('id,email,full_name').eq('id', userId).maybeSingle(),
    resolveMentorEmail(db, mentor),
  ])
  if (stuErr) throw stuErr
  if (!student?.email || !mentorEmail) {
    return { error: 'Participant contact information unavailable. Contact support.' }
  }

  const id = crypto.randomUUID()
  const orderId = 'BOOK-' + id
  const sanitizedNotes = sanitizeGoalNotes(body.notes)
  const topic = sanitizeTopic(body.discussionTopic)
  const expiresAt = new Date(Date.now() + 20 * 60 * 1000).toISOString()
  const payload = {
    id,
    mentor_id: mentor.id,
    mentee_id: userId,
    mentor_email: mentorEmail,
    student_email: student.email,
    service_title: service.title,
    service_id: service.id || service.title,
    start_at: slot.start,
    end_at: slot.end,
    timezone: mentor.timezone,
    price_cents: price,
    expires_at: expiresAt,
    session_language: language?.code ?? selected,
    idempotency_key: key,
    cashfree_order_id: orderId,
    service_price_cents: price,
    ...(sanitizedNotes ? { notes: sanitizedNotes } : {}),
  } satisfies Partial<DatabaseRows['hm_bookings']>

  const { error: writeError } = await db.rpc('reserve_helpamart_session', {
    payload,
    mentor_revision: mentor.updated_at,
  })
  if (writeError) {
    if (['23505', '23P01', '23514'].includes(writeError.code)) {
      return { error: 'Someone just booked this time. Please choose another available slot.' }
    }
    throw writeError
  }

  const patch: Record<string, string> = { expires_at: expiresAt, updated_at: new Date().toISOString() }
  if (sanitizedNotes) patch.notes = sanitizedNotes
  if (topic) patch.discussion_topic = topic
  const { error: patchError } = await db.from('hm_bookings').update(patch).eq('id', id).eq('mentee_id', userId)
  if (patchError) console.warn('[RESERVATION] metadata update skipped')
  return {
    id,
    student,
    orderId,
    price_cents: price,
    mentorId: mentor.id,
    serviceId: service.id || service.title,
    expiresAt,
  }
}

export async function reserveComplimentary(db: SupabaseClient, userId: string, body: RequestData, key?: string) {
  const offering = await offer(db, body.mentorSlug, body.serviceId)
  if (!offering?.service) return { error: 'This session is unavailable. Please choose another service.' }
  const { mentor, service, price, conciergeMeta } = offering
  if (mentor.user_id && mentor.user_id === userId) {
    return { error: 'You cannot book a session with yourself. Choose a different mentor.' }
  }
  if (!conciergeMeta.complimentaryEnabled || !service.isComplimentary || price !== 0) {
    return { error: 'Complimentary booking is not enabled for this service.' }
  }
  if (body.expectedPriceCents !== undefined && body.expectedPriceCents !== 0) {
    return { error: 'Session pricing changed. Please refresh before confirming.' }
  }
  if (body.timezone !== mentor.timezone || typeof body.startAt !== 'string') {
    return { error: 'Please select an available slot.' }
  }

  const slot = (await openSlots(db, offering)).find(s => s.start === body.startAt)
  if (!slot) return { error: 'This time is no longer available. Choose another confirmed slot.' }

  const languages: string[] = mentor.languages?.length ? mentor.languages : ['English']
  const selected = body.sessionLanguage || languages[0]
  if (typeof selected !== 'string' || !languages.includes(selected)) {
    return { error: 'Choose a supported session language.' }
  }
  const language = LANGUAGE_CATALOGUE.find(l => [l.code, l.english, l.native].includes(selected))

  const [{ data: student, error: stuErr }, mentorEmail] = await Promise.all([
    db.from('hm_profiles').select('id,email,full_name').eq('id', userId).maybeSingle(),
    resolveMentorEmail(db, mentor),
  ])
  if (stuErr) throw stuErr
  if (!student?.email || !mentorEmail) {
    return { error: 'Participant contact information unavailable. Please contact Concierge support.' }
  }

  const id = crypto.randomUUID()
  const sanitizedNotes = sanitizeGoalNotes(body.notes)
  const topic = sanitizeTopic(body.discussionTopic)

  const payload = {
    id,
    mentor_id: mentor.id,
    mentee_id: userId,
    mentor_email: mentorEmail,
    student_email: student.email,
    service_title: service.title,
    service_id: service.id || service.title,
    start_at: slot.start,
    end_at: slot.end,
    timezone: mentor.timezone,
    price_cents: 0,
    service_price_cents: 0,
    session_language: language?.code ?? selected,
    idempotency_key: key,
    ...(topic ? { discussion_topic: topic } : {}),
    ...(sanitizedNotes ? { notes: sanitizedNotes } : {}),
  }

  const { error: writeError } = await db.rpc('reserve_complimentary_session', {
    payload,
    mentor_revision: mentor.updated_at,
    p_slot_id: slot.slotId ?? null,
  })
  if (writeError) {
    if (['23505', '23P01', '23514'].includes(writeError.code)) {
      return { error: 'This slot was just taken. Please pick another available time.' }
    }
    throw writeError
  }

  return {
    id,
    student,
    price_cents: 0,
    mentorId: mentor.id,
    serviceId: service.id || service.title,
    slotId: slot.slotId || null,
  }
}
