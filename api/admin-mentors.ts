import type { VercelRequest, VercelResponse } from '@vercel/node'
import { authorize } from './_auth.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!['GET', 'POST'].includes(req.method ?? '')) return res.status(405).end()
  const auth = await authorize(req, res, true)
  if (!auth) return
  const { db, user } = auth
  try {
    if (req.method === 'GET') {
      const { data, error } = await db.from('mentors')
        .select('id,name,role,company,location,intro,about,skills,categories,education,years_experience,language_details,services,availability,timezone,review_requested_at,updated_at,photo_url')
        .eq('status', 'draft').not('review_requested_at', 'is', null).neq('user_id', user.id)
        .order('review_requested_at').limit(25)
      if (error) throw error
      return res.json({ applications: data })
    }
    const { id, updatedAt, decision } = req.body ?? {}
    if (typeof id !== 'string' || typeof updatedAt !== 'string' || !['approve','return'].includes(decision)) {
      return res.status(400).json({ error: 'Invalid review decision.' })
    }
    const now = new Date().toISOString()
    const approved = decision === 'approve'
    const { data, error } = await db.from('mentors').update({
      ...(approved ? { status: 'published', published_at: now } : {}),
      updated_at: now, review_requested_at: null,
    }).eq('id', id).eq('status', 'draft').eq('updated_at', updatedAt)
      .not('review_requested_at', 'is', null).neq('user_id', user.id).select('user_id').maybeSingle()
    if (error) throw error
    if (!data) return res.status(409).json({ error: 'Application changed. Reload before reviewing.' })
    const notification = await db.from('notifications').insert({
      user_id: data.user_id, title: 'Mentor profile review',
      message: approved ? 'Your mentor profile is now published.' : 'Please review your details and resubmit your mentor profile.',
      link: approved ? '/mentor-dashboard' : '/become-a-mentor',
    })
    if (notification.error) console.warn('[REVIEW] notification failed')
    return res.json({ saved: true })
  } catch {
    return res.status(503).json({ error: 'Review service unavailable. Refresh to check the current application.' })
  }
}
