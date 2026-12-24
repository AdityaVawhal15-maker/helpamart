import type { VercelRequest, VercelResponse } from '@vercel/node'
import { authorize } from './_auth.js'
import { cookieName, cookieFlags, issueState } from './_meetState.js'
import { MEET_CALENDAR_SCOPE, MEET_REQUIRED_SCOPE, resolveMeetRedirectUri } from './_googleMeet.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).end()
  if (!await authorize(req, res, true)) return
  const client = process.env.GOOGLE_CLIENT_ID?.trim()
  const secret = process.env.ADMIN_SECRET?.trim()
  const redirect = resolveMeetRedirectUri()
  const organizer = process.env.GOOGLE_MEET_ORGANIZER_EMAIL?.trim()
  if (!client || !process.env.GOOGLE_CLIENT_SECRET?.trim() || !secret || !organizer ||
      redirect !== 'https://' + req.headers.host + '/api/admin-meet-callback') {
    return res.status(503).json({ error: 'Check the organizer, OAuth credentials, state secret and callback domain.' })
  }
  const { cookie, state } = issueState(secret)
  const params = new URLSearchParams({
    client_id: client, redirect_uri: redirect, response_type: 'code', state,
    access_type: 'offline', prompt: 'consent', login_hint: organizer,
    scope: MEET_REQUIRED_SCOPE + ' ' + MEET_CALENDAR_SCOPE + ' https://www.googleapis.com/auth/userinfo.email',
  })
  res.setHeader('Set-Cookie', cookieName + '=' + cookie + cookieFlags + '; Max-Age=600')
  return res.json({ url: 'https://accounts.google.com/o/oauth2/v2/auth?' + params })
}
