import type { VercelRequest, VercelResponse } from '@vercel/node'
import { authorize } from './_auth.js'
import { finalize } from './_finalize.js'
import { GoogleMeetError } from './_googleMeet.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).end()
  const auth = await authorize(req, res)
  if (!auth) return
  const id = req.body?.bookingId
  if (typeof id !== 'string') return res.status(400).json({ error: 'Booking required.' })
  const requestId = crypto.randomUUID()
  try {
    return res.json(await finalize(auth.db, auth.user.id, id, requestId))
  } catch (error) {
    const code = error instanceof GoogleMeetError ? error.code : 'FINALIZE_UNAVAILABLE'
    console.error('[FINALIZE]', { code, requestId })
    return res.status(503).json({ requestId, error: 'Could not confirm your session. Retry from My Bookings. If you paid, do not pay again.' })
  }
}
