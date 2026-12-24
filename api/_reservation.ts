import type { DatabaseRows } from '../src/database.generated.js'
import type { SupabaseClient } from '@supabase/supabase-js'
import { availableSlots } from '../src/lib/slots.js'
import { LANGUAGE_CATALOGUE } from '../src/i18n/catalogue.js'
import type { MentorService } from '../src/types.js'

export async function offer(db: SupabaseClient, slug: string, serviceId?: string) {
  if (!slug || typeof slug !== 'string' || slug.length > 250) return null
  const { data: mentor, error } = await db.from('hm_mentors')
    .select('id,user_id,slug,name,services,availability,timezone,buffer_minutes,advance_days,min_notice_hours,max_bookings_per_day,languages,updated_at,archived_at')
    .eq('slug', slug).eq('status', 'published').eq('verification_state','approved').is('archived_at', null).maybeSingle()
  if (error) throw error
  if (!mentor) return null

  // Load the authoritative active service from hm_mentor_services (not JSON)
  let service: MentorService | null = null
  if (serviceId) {
    const { data: svc, error: svcError } = await db.from('hm_mentor_services')
      .select('id,title,description,duration_minutes,price_cents,currency,format,languages,active,sort_order')
      .eq('mentor_id', mentor.id).eq('active', true)
      .eq('id', serviceId).maybeSingle()
    if (svcError) throw svcError
    if (svc) service = {
      id: svc.id,
      title: svc.title,
      description: svc.description,
      durationMinutes: svc.duration_minutes,
      priceCents: svc.price_cents,
      currency: svc.currency,
      format: svc.format,
      active: svc.active,
    }
  }
  if (!service) return null

  return { mentor, service, price: service.priceCents }
}

export async function openSlots(db: SupabaseClient, offering: NonNullable<Awaited<ReturnType<typeof offer>>>, exclude?:string) {
  const { mentor, service } = offering
  if (!service) return []
  const now = Date.now()
  const query = db.from('hm_bookings').select('start_at,end_at')
    .eq('mentor_id', mentor.id).in('status', ['reserved','pending','payment_pending','paid_pending_meeting','confirmed','completed'])
    .gt('end_at', new Date(now - 86400000).toISOString())
    .lt('start_at', new Date(now + (mentor.advance_days + 1) * 86400000).toISOString()).limit(1000)
  if (exclude) query.neq('id',exclude)
  const {data,error} = await query
  if (error || data.length === 1000) throw Error('Availability unavailable')
  if(process.env.HELPAMART_OPERATIONS==='enabled') {
    const blocks=await db.from('hm_exceptions').select('starts_at,ends_at').eq('mentor_id',mentor.id)
      .gt('ends_at',new Date(now).toISOString()).limit(1000)
    if(blocks.error || blocks.data.length===1000) throw Error('Availability unavailable')
    const slots=availableSlots({timezone:mentor.timezone,availability:mentor.availability,bufferMinutes:mentor.buffer_minutes,
      advanceDays:mentor.advance_days,minNoticeHours:mentor.min_notice_hours,maxBookingsPerDay:mentor.max_bookings_per_day},service.durationMinutes,data,now)
    return slots.filter(s=>!blocks.data.some(b=>Date.parse(s.start)<Date.parse(b.ends_at) && Date.parse(s.end)>Date.parse(b.starts_at)))
  }
  return availableSlots({ timezone: mentor.timezone, availability: mentor.availability, bufferMinutes: mentor.buffer_minutes,
    advanceDays: mentor.advance_days, minNoticeHours: mentor.min_notice_hours, maxBookingsPerDay: mentor.max_bookings_per_day,
  }, service.durationMinutes, data, now)
}

export type RequestData = {
  mentorSlug: string
  serviceId: string
  expectedPriceCents?: number
  timezone: string
  startAt: string
  sessionLanguage?: string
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

export async function reserve(db: SupabaseClient, userId: string, body: RequestData, key?: string) {
  const offering = await offer(db, body.mentorSlug, body.serviceId)
  if (!offering?.service) return { error: 'This session is unavailable. Please choose another service.' }
  const { mentor, service, price } = offering
  if (mentor.user_id === userId) return { error: 'You cannot book a session with yourself. Choose a different mentor.' }
  // Every session must be paid — price is always positive from the service table
  if (!price || price <= 0) return { error: 'This service has no valid price. Please contact support.' }
  if (body.expectedPriceCents !== price) return {error:'Price changed. Refresh the service before checkout.'}
  if (body.timezone !== mentor.timezone || typeof body.startAt !== 'string') return { error: 'Please select a new slot.' }
  const slot = (await openSlots(db, offering)).find(s => s.start === body.startAt)
  if (!slot) return { error: 'This time is no longer available. Choose another slot.' }
  const languages: string[] = mentor.languages?.length ? mentor.languages : ['English']
  const selected = body.sessionLanguage || languages[0]
  if (typeof selected !== 'string' || !languages.includes(selected)) return { error: 'Choose a supported session language.' }
  const language = LANGUAGE_CATALOGUE.find(l => [l.code,l.english,l.native].includes(selected))
  const { data, error } = await db.from('hm_profiles').select('id,email,full_name').in('id', [mentor.user_id, userId])
  if (error) throw error
  const student = data.find(row => row.id === userId)
  const organizer = data.find(row => row.id === mentor.user_id)
  if (!student?.email || !organizer?.email) return { error: 'Participant contact information unavailable. Contact support.' }
  const id = crypto.randomUUID()
  const orderId = 'BOOK-' + id
  const sanitizedNotes = sanitizeGoalNotes(body.notes)
  const expiresAt = new Date(Date.now() + 20 * 60 * 1000).toISOString()
  const payload = {
    id, mentor_id: mentor.id, mentee_id: userId, mentor_email: organizer.email, student_email: student.email,
    service_title: service.title, service_id: service.id || service.title, start_at: slot.start, end_at: slot.end,
    timezone: mentor.timezone, price_cents: price, expires_at: expiresAt,
    session_language: language?.code ?? selected, idempotency_key: key, cashfree_order_id: orderId,
    service_price_cents: price,
    ...(sanitizedNotes ? { notes: sanitizedNotes } : {}),
  } satisfies Partial<DatabaseRows['hm_bookings']>
  const { error: writeError } = await db.rpc('reserve_helpamart_session', {
    payload, mentor_revision: mentor.updated_at,
  })
  if (writeError) {
    if (['23505','23P01','23514'].includes(writeError.code)) return { error: 'Someone just booked this time. Please choose another available slot.' }
    throw writeError
  }
  // Persist expires_at and optional student goal directly because the current reserve_helpamart_session
  // RPC inserts a fixed column subset. Best-effort so reservation is never lost.
  const patch: Record<string, string> = { expires_at: expiresAt, updated_at: new Date().toISOString() }
  if (sanitizedNotes) patch.notes = sanitizedNotes
  const { error: patchError } = await db
    .from('hm_bookings')
    .update(patch)
    .eq('id', id)
    .eq('mentee_id', userId)
  if (patchError) console.warn('[RESERVATION] metadata update skipped')
  return { id, student, orderId, price_cents: price, mentorId: mentor.id, serviceId: service.id || service.title, expiresAt }
}
