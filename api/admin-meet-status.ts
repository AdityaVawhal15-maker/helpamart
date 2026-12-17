/**
 * HELPAMART — GET /api/admin-meet-status
 *
 * Verifies whether the central HELPAMART Google Meet connection is present,
 * refreshes an access token live to confirm grant + required scope validity,
 * and distinguishes `no_token`, `disconnected`, `token_invalid`, `insufficient_scope`,
 * and `missing_client_credentials` — without ever exposing tokens or secrets.
 */

import type { VercelRequest, VercelResponse } from '@vercel/node'
import { createClient } from '@supabase/supabase-js'
import {
  applyCorsHeaders,
  getGoogleAccessToken,
  GoogleMeetError,
  resolveCentralMeetCredentials,
} from './_googleMeet.js'

function adminSupabase() {
  const url = process.env.SUPABASE_URL!
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!
  if (!url || !key) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured in Vercel.')
  }
  return createClient(url, key, { auth: { persistSession: false } })
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  applyCorsHeaders(req, res, 'GET, OPTIONS', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only.' })

  const requestId = crypto.randomUUID().slice(0, 8)

  let db: ReturnType<typeof adminSupabase>
  try {
    db = adminSupabase()
  } catch (err: any) {
    return res.status(503).json({
      configured: false,
      reason: 'server_misconfigured',
      detail: err?.message || 'Supabase server configuration missing.',
      requestId,
    })
  }

  const credResult = await resolveCentralMeetCredentials(db, {
    requestId,
    logPrefix: '[ADMIN-MEET-STATUS]',
  })

  if (!credResult.ok) {
    return res.json({
      configured: false,
      reason: credResult.reason,
      code: credResult.code,
      detail: credResult.detail,
      accountEmail: credResult.accountEmail,
      requestId,
    })
  }

  const creds = credResult.credentials

  try {
    const tokenResult = await getGoogleAccessToken(creds, db, {
      requestId,
      logPrefix: '[ADMIN-MEET-STATUS]',
      forceRefresh: true,
    })

    return res.json({
      configured: true,
      accountEmail: creds.accountEmail || 'Connected Account',
      source: creds.source,
      scopeVerified: Boolean(tokenResult.grantedScope),
      requestId,
    })
  } catch (err: any) {
    if (err instanceof GoogleMeetError) {
      return res.json({
        configured: false,
        reason: err.code === 'INSUFFICIENT_SCOPE' ? 'insufficient_scope' : 'token_invalid',
        code: err.code,
        detail: `${err.message} ${err.hint}`.trim(),
        accountEmail: creds.accountEmail,
        source: creds.source,
        requestId,
      })
    }

    return res.json({
      configured: false,
      reason: 'verification_failed',
      detail: err?.message || 'Could not verify token with Google.',
      source: creds.source,
      requestId,
    })
  }
}
