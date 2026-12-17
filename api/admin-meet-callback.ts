/**
 * HELPAMART — GET /api/admin-meet-callback
 *
 * Receives the Google OAuth authorization code after the central HELPAMART
 * Google account grants consent for Google Meet.
 *
 * SECURITY:
 *   - Verifies HMAC-signed state parameter to prevent CSRF / forged redirects.
 *   - Stores the refresh token ONLY in the google_service_connections DB table
 *     (service-role client — never readable by the browser via the Data API).
 *   - Never exposes tokens in HTML or logs.
 */

import type { VercelRequest, VercelResponse } from '@vercel/node'
import { google } from 'googleapis'
import { createClient } from '@supabase/supabase-js'
import { createHmac } from 'crypto'
import { maskEmailForLog, resolveMeetRedirectUri } from './_googleMeet.js'

const APP_URL = (process.env.APP_URL || 'https://www.helpamart.com').replace(/\/+$/, '')

function adminSupabase() {
  return createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  )
}

function verifyState(encodedState: string): boolean {
  try {
    const secret = process.env.ADMIN_SECRET || process.env.GOOGLE_CLIENT_SECRET || 'helpamart-meet-admin-state'
    const { data, sig } = JSON.parse(Buffer.from(encodedState, 'base64url').toString('utf-8'))
    const expected = createHmac('sha256', secret).update(data).digest('hex')
    if (expected !== sig) {
      const fallbackSecret = process.env.ADMIN_SECRET || process.env.GOOGLE_CLIENT_SECRET || 'helpamart-admin-state'
      const fallbackExpected = createHmac('sha256', fallbackSecret).update(data).digest('hex')
      if (fallbackExpected !== sig) return false
    }
    const payload = JSON.parse(data) as { issued: number }
    if (Date.now() - payload.issued > 15 * 60 * 1000) return false
    return true
  } catch {
    return false
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const { code, state, error: oauthError } = req.query as Record<string, string>

  if (oauthError) {
    console.warn('[ADMIN MEET CB] Google OAuth error:', oauthError)
    return res.status(400).send(`Google OAuth error: ${oauthError}. Please try again from /admin/meet.`)
  }

  if (!code || !state) {
    return res.status(400).send('Missing authorization code or state parameter.')
  }

  if (!verifyState(state)) {
    console.error('[ADMIN MEET CB] State verification failed')
    return res
      .status(403)
      .send('Security check failed. The authorization request may have expired. Please start again from /admin/meet.')
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim()
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()

  if (!clientId || !clientSecret) {
    return res.status(500).send('Google credentials not configured on this server.')
  }

  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(500).send('Database credentials not configured on this server.')
  }

  try {
    const redirectUri = resolveMeetRedirectUri()
    const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri)

    const { tokens } = await oauth2Client.getToken(code)
    oauth2Client.setCredentials(tokens)

    const db = adminSupabase()
    let refreshTokenToSave = tokens.refresh_token || null

    const { data: existingConn } = await db
      .from('google_service_connections')
      .select('refresh_token, status, account_email')
      .eq('key', 'helpamart_meet')
      .maybeSingle()

    if (!refreshTokenToSave && existingConn?.refresh_token) {
      try {
        const testRes = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            client_id: clientId,
            client_secret: clientSecret,
            refresh_token: existingConn.refresh_token,
            grant_type: 'refresh_token',
          }),
        })
        if (testRes.ok) {
          refreshTokenToSave = existingConn.refresh_token
        }
      } catch {
        // Ignore network verification fallback failure
      }
    }

    if (!refreshTokenToSave) {
      console.error('[ADMIN MEET CB] Google did not return a refresh token and no valid existing refresh token is cached')
      return res.status(400).send(
        'Google did not return a refresh token. Please visit https://myaccount.google.com/permissions, remove access for HELPAMART, and reconnect from /admin/meet.',
      )
    }

    // Fetch account email for audit display (non-fatal if userinfo temporarily unavailable)
    let accountEmail: string | null = existingConn?.account_email ?? null
    try {
      const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client })
      const { data: userInfo } = await oauth2.userinfo.get()
      if (userInfo.email) accountEmail = userInfo.email
    } catch (infoErr: any) {
      console.warn('[ADMIN MEET CB] userinfo lookup warning (non-fatal):', infoErr?.message)
    }

    const expiry = tokens.expiry_date ? new Date(tokens.expiry_date).toISOString() : null
    const now = new Date().toISOString()

    const upsertPayload: Record<string, unknown> = {
      key: 'helpamart_meet',
      provider: 'google',
      account_email: accountEmail,
      access_token: tokens.access_token ?? null,
      refresh_token: refreshTokenToSave,
      expiry,
      status: 'connected',
      updated_at: now,
    }

    const { error: upsertErr1 } = await db
      .from('google_service_connections')
      .upsert(upsertPayload, { onConflict: 'key' })

    if (upsertErr1) {
      console.error('[ADMIN MEET CB] DB upsert failed:', upsertErr1.message)
      return res.status(500).send(`Failed to store connection in DB: ${upsertErr1.message}`)
    }

    try {
      await db
        .from('google_service_connections')
        .upsert({ ...upsertPayload, key: 'helpamart_organizer' }, { onConflict: 'key' })
    } catch {
      // Non-fatal compatibility upsert
    }

    console.log(`[ADMIN MEET CB] Central HELPAMART Google Meet connected (${maskEmailForLog(accountEmail)})`)

    return res.redirect(
      302,
      `${APP_URL}/admin/meet?status=connected&email=${encodeURIComponent(accountEmail || '')}`,
    )
  } catch (err: any) {
    console.error('[ADMIN MEET CB] Unexpected error:', err?.message)
    return res.status(500).send('Authorization failed. Check server logs for details.')
  }
}
