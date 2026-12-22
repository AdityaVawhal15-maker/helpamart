import type { VercelRequest, VercelResponse } from '@vercel/node'
import { serverDb } from './_auth.js'
import { cookieName, cookieFlags, validState } from './_meetState.js'
import { MEET_REQUIRED_SCOPE, resolveMeetRedirectUri } from './_googleMeet.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Referrer-Policy', 'no-referrer')
  if (req.method !== 'GET') return res.status(405).end()
  const { code, state } = req.query
  if (!validState(state, req.cookies[cookieName], process.env.ADMIN_SECRET?.trim())) {
    return res.status(403).send('Authorization expired or invalid. Restart from /admin/meet.')
  }
  res.setHeader('Set-Cookie', cookieName + '=' + cookieFlags + '; Max-Age=0')
  if (req.query.error || typeof code !== 'string' || !code) return res.status(400).send('Consent incomplete. Restart from /admin/meet.')
  const client = process.env.GOOGLE_CLIENT_ID?.trim()
  const secret = process.env.GOOGLE_CLIENT_SECRET?.trim()
  const organizer = process.env.GOOGLE_MEET_ORGANIZER_EMAIL?.trim().toLowerCase()
  if (!client || !secret || !organizer) return res.status(503).send('Check the organizer and OAuth configuration.')
  try {
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', signal: AbortSignal.timeout(8000),
      body: new URLSearchParams({ grant_type: 'authorization_code', code, client_id: client,
        client_secret: secret, redirect_uri: resolveMeetRedirectUri() }),
    })
    if (!response.ok) throw Error()
    const tokens = await response.json() as { access_token?: string; refresh_token?: string; scope?: string }
    if (!tokens.access_token || !tokens.refresh_token?.trim() || !tokens.scope?.split(/\s+/).includes(MEET_REQUIRED_SCOPE)) {
      return res.status(400).send('Missing offline grant or Meet permission. Existing credentials unchanged. Retry from /admin/meet.')
    }
    const identity = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: 'Bearer ' + tokens.access_token }, signal: AbortSignal.timeout(8000),
    })
    if (!identity.ok) throw Error()
    const account = await identity.json() as { email?: string; verified_email?: boolean }
    if (account.verified_email !== true || account.email?.toLowerCase() !== organizer) {
      return res.status(403).send('Select the designated verified organizer. Existing credentials unchanged.')
    }
    // Store only the canonical connection. Force the first status check to test offline refresh.
    const { error } = await serverDb().from('hm_google_service_connections').upsert({
      key: 'helpamart_meet', provider: 'google', account_email: organizer,
      refresh_token: tokens.refresh_token, status: 'connected', access_token: null,
      ...(process.env.HELPAMART_OPERATIONS==='enabled'?{authorized_at:new Date().toISOString()}:{}),
      expiry: null, updated_at: new Date().toISOString(),
    }, { onConflict: 'key' })
    if (error) throw Error()
    return res.redirect(303, '/admin/meet')
  } catch {
    console.error('[MEET] callback failed', { requestId: crypto.randomUUID() })
    return res.status(502).send('Could not complete authorization. Check the connection at /admin/meet.')
  }
}
