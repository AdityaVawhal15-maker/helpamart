/**
 * HELPAMART — GET /api/admin-meet-connect
 *
 * ONE-TIME admin endpoint to authorize the CENTRAL HELPAMART Google account
 * specifically for the Google Meet REST API (v2 spaces.create).
 *
 * Scope requested:
 *   - https://www.googleapis.com/auth/meetings.space.created
 *   - https://www.googleapis.com/auth/userinfo.email
 */

import type { VercelRequest, VercelResponse } from '@vercel/node'
import { google } from 'googleapis'
import { createHmac, randomBytes } from 'crypto'
import { MEET_REQUIRED_SCOPE, resolveMeetRedirectUri } from './_googleMeet.js'

// ─── HMAC-sign the OAuth state ────────────────────────────────────────────────
function buildState(): string {
  const secret = process.env.ADMIN_SECRET || process.env.GOOGLE_CLIENT_SECRET || 'helpamart-meet-admin-state'
  const nonce = randomBytes(16).toString('hex')
  const issued = Date.now()
  const data = JSON.stringify({ nonce, issued, type: 'meet_auth' })
  const sig = createHmac('sha256', secret).update(data).digest('hex')
  return Buffer.from(JSON.stringify({ data, sig })).toString('base64url')
}

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim()
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()

  if (!clientId || !clientSecret) {
    return res
      .status(501)
      .send('GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be configured in Vercel environment variables.')
  }

  const redirectUri = resolveMeetRedirectUri()

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri)

  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent', // always request refresh_token
    scope: [
      MEET_REQUIRED_SCOPE,
      'https://www.googleapis.com/auth/userinfo.email',
    ],
    state: buildState(),
  })

  return res.redirect(302, authUrl)
}
