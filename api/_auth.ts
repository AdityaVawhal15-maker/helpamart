import { createClient, type User } from '@supabase/supabase-js'
import type { VercelRequest, VercelResponse } from '@vercel/node'

export function serverDb() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (url !== 'https://evprwbxuwrmevnutrfpj.supabase.co' || !key ||
    (process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_URL !== url) ||
    key.startsWith('sb_publishable_')) throw Error('Database unavailable')
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

export function isAdmin(user: Pick<User, 'id' | 'app_metadata'>, ids = process.env.ADMIN_USER_IDS) {
  return !!user.id && (['admin','super_admin'].includes(user.app_metadata?.role) || !!ids?.split(',').some(id => id.trim() === user.id))
}

export async function authorize(req: VercelRequest, res: VercelResponse, admin = false) {
  res.setHeader('Cache-Control', 'private, no-store')
  const token = req.headers.authorization?.match(/^Bearer ([^\s]+)$/i)?.[1]
  try {
    if (token) {
      const db = serverDb()
      const { data, error } = await db.auth.getUser(token)
      if (!error && data.user?.id) {
        if (!admin || (isAdmin(data.user) && hasMfa(token, data.user))) return { db, user: data.user }
        res.status(403).json({ error: 'Administrator access with MFA required.' })
        return null
      }
    }
    res.status(401).json({ error: 'Please sign in again.' })
  } catch {
    res.status(503).json({ error: 'Unable to verify your session. Please retry.' })
  }
  return null
}

// Only evaluate claims after getUser has authenticated this exact bearer with the project.
export function hasMfa(token: string, user: Pick<User,'factors'>) {
  try {
    return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).aal==='aal2' &&
      user.factors?.some(f=>f.factor_type==='totp' && f.status==='verified')===true
  } catch { return false }
}
