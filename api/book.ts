import type { VercelRequest, VercelResponse } from '@vercel/node'
import { authorize, serverDb } from './_auth.js'
import { finalize } from './_finalize.js'
import { GoogleMeetError } from './_googleMeet.js'
import { offer, openSlots, reserve } from './_reservation.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const requestId = crypto.randomUUID()
  res.setHeader('Cache-Control', 'no-store')
  try {
    if (req.method === 'GET') {
      const { mentorSlug, serviceId } = req.query
      if (typeof mentorSlug !== 'string') return res.status(400).end()
      const db = serverDb()
      const value = await offer(db, mentorSlug, typeof serviceId === 'string' ? serviceId : undefined)
      if (!value) return res.status(404).end()
      return res.json({ mentorId: value.mentor.id, mentorSlug, mentorName: value.mentor.name,
        isFirstSession: value.price === 0, priceCents: value.price, currency: 'INR',
        slots: serviceId ? await openSlots(db, value) : undefined })
    }
    if (req.method !== 'POST') return res.status(405).end()
    const auth = await authorize(req, res)
    if (!auth) return
    const { db, user } = auth
    const key = req.headers['x-idempotency-key']
    if (typeof key !== 'string' || !/^[a-zA-Z0-9_-]{8,100}$/.test(key)) return res.status(400).json({ error: 'Reload the booking page.' })
    const { data, error } = await db.from('bookings').select('id,start_at,service_id')
      .eq('mentee_id', user.id).eq('idempotency_key', key).eq('price_cents', 0)
      .in('status', ['pending','confirmed']).maybeSingle()
    if (error) throw error
    if (data && (Date.parse(data.start_at) !== Date.parse(req.body?.startAt) || data.service_id !== req.body?.serviceId)) {
      return res.status(409).json({ error: 'Start a new booking.' })
    }
    const saved = data || await reserve(db, user.id, req.body ?? {}, false, key)
    if ('error' in saved) return res.status(409).json(saved)
    return res.json(await finalize(db, user.id, saved.id, requestId))
  } catch (error) {
    const code = error instanceof GoogleMeetError ? error.code : 'BOOKING_UNAVAILABLE'
    console.error('[BOOK]', { requestId, code })
    return res.status(503).json({ requestId, code, error: 'Session unavailable. Check My Bookings before retrying.' })
  }
}
