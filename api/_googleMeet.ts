/**
 * HELPAMART — Shared Google Meet OAuth2 & Spaces API Helper
 *
 * Underscore-prefixed so Vercel does NOT deploy it as an extra serverless function
 * (preserving the Vercel Hobby 12-function limit).
 *
 * Handles:
 *   - Central credential resolution (DB `google_service_connections` + env fallbacks)
 *   - Distinguishing `never_connected` vs `disconnected` (revoked/expired refresh token)
 *   - Safe OAuth2 access token refresh + DB cache + rotated refresh_token persistence
 *   - Automatic 401 cached-token recovery (force-refreshes and retries once)
 *   - Bounded retries on 429 / 5xx / transient network timeouts
 *   - Sanitized error classification without ever logging secrets or tokens
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import type { DatabaseRows } from '../src/database.generated.js'

export type MeetErrorCode =
  | 'MISSING_CLIENT_CREDENTIALS'
  | 'NO_REFRESH_TOKEN'
  | 'CONNECTION_DISCONNECTED'
  | 'INVALID_CLIENT_CREDENTIALS'
  | 'TOKEN_REVOKED_OR_EXPIRED'
  | 'INSUFFICIENT_SCOPE'
  | 'MEET_API_DISABLED'
  | 'MEET_PERMISSION_DENIED'
  | 'MEET_TRANSIENT_FAILURE'
  | 'MEET_INVALID_RESPONSE'

export interface CentralMeetCredentials {
  clientId: string
  clientSecret: string
  refreshToken: string
  updatedAt?: string
  cachedAccessToken: string | null
  connectionKey: string
  accountEmail: string | null
  source: 'db' | 'env_var'
}

export interface CredentialResolutionResult {
  ok: true
  credentials: CentralMeetCredentials
}

export interface CredentialResolutionFailure {
  ok: false
  code: 'MISSING_CLIENT_CREDENTIALS' | 'NO_REFRESH_TOKEN' | 'CONNECTION_DISCONNECTED' | 'DB_LOOKUP_ERROR'
  reason: 'missing_client_credentials' | 'no_token' | 'disconnected' | 'db_lookup_error'
  userMessage: string
  detail: string
  accountEmail: string | null
}

export type ResolveMeetCredentialsOutput =
  | CredentialResolutionResult
  | CredentialResolutionFailure

export interface MeetSpaceResult {
  meetingUri: string
  spaceName: string
  meetingCode: string
}

export type MeetDbClient = Pick<SupabaseClient, 'from'>
type GrantRow = Pick<DatabaseRows['hm_google_service_connections'],
  'key' | 'status' | 'refresh_token' | 'access_token' | 'expiry' | 'account_email' | 'updated_at'>

export interface MeetRuntimeOptions {
  fetchImpl?: typeof fetch
  requestId?: string
  logPrefix?: string
  retryDelaysMs?: number[]
  timeoutMs?: number
  nowMs?: () => number
  env?: Record<string, string | undefined>
}

export class GoogleMeetError extends Error {
  readonly code: MeetErrorCode
  readonly httpStatus: number
  readonly userMessage: string
  readonly hint: string
  readonly retryable: boolean
  readonly uncertainCreation: boolean
  readonly details: string | undefined

  constructor(opts: {
    message: string
    code: MeetErrorCode
    httpStatus?: number
    userMessage: string
    hint: string
    retryable?: boolean
    uncertainCreation?: boolean
    details?: string
  }) {
    super(opts.message)
    this.name = 'GoogleMeetError'
    this.code = opts.code
    this.httpStatus = opts.httpStatus ?? 503
    this.userMessage = opts.userMessage
    this.hint = opts.hint
    this.retryable = Boolean(opts.retryable)
    this.uncertainCreation = !!opts.uncertainCreation
    this.details = opts.details
  }
}

export const MEET_CONNECTION_KEYS = ['helpamart_meet', 'helpamart_organizer'] as const
export const MEET_REQUIRED_SCOPE = 'https://www.googleapis.com/auth/meetings.space.created'
export const MEET_CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events'

const DEFAULT_RETRY_DELAYS = [250, 600]
const DEFAULT_TIMEOUT_MS = 8500
const ACCESS_TOKEN_BUFFER_MS = 5 * 60 * 1000

const ALLOWED_CORS_ORIGINS = new Set([
  'https://www.helpamart.com',
  'https://helpamart.com',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
])

export function maskEmailForLog(email: string | null | undefined): string {
  if (!email) return 'unknown'
  const atIdx = email.indexOf('@')
  if (atIdx <= 1) return '***'
  return `${email.slice(0, 2)}***${email.slice(atIdx)}`
}

export function isValidMeetUrl(url: unknown): url is string {
  return typeof url === 'string' && /^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/i.test(url.trim())
}

export function applyCorsHeaders(
  req: { headers?: Record<string, string | string[] | undefined> },
  res: { setHeader: (name: string, value: string) => void },
  methods: string,
  headers: string,
) {
  const originHeader = req.headers?.origin
  const origin = Array.isArray(originHeader) ? originHeader[0] : originHeader
  const configuredAppUrl = process.env.APP_URL || (process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'https://helpamart.com')
  const previewOrigin = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : ''

  let allowedOrigin = configuredAppUrl
  if (origin && (ALLOWED_CORS_ORIGINS.has(origin) || origin === configuredAppUrl || (previewOrigin && origin === previewOrigin))) {
    allowedOrigin = origin
  }

  res.setHeader('Access-Control-Allow-Origin', allowedOrigin)
  res.setHeader('Vary', 'Origin')
  res.setHeader('Access-Control-Allow-Methods', methods)
  res.setHeader('Access-Control-Allow-Headers', headers)
}

export function resolveMeetRedirectUri(env: Record<string, string | undefined> = process.env): string {
  if (env.VERCEL_ENV === 'production') return 'https://helpamart.com/api/admin-meet-callback'
  if (env.GOOGLE_MEET_REDIRECT_URI) {
    return env.GOOGLE_MEET_REDIRECT_URI.trim()
  }
  const appUrl = (env.APP_URL || (env.VERCEL_ENV === 'preview' && env.VERCEL_URL ? `https://${env.VERCEL_URL}` : 'https://helpamart.com')).replace(/\/+$/, '')
  return `${appUrl}/api/admin-meet-callback`
}

function getEnvRefreshToken(env: Record<string, string | undefined>): string | null {
  const candidate =
    env.GOOGLE_MEET_REFRESH_TOKEN ||
    env.GOOGLE_REFRESH_TOKEN ||
    env.HELPAMART_GOOGLE_REFRESH_TOKEN ||
    ''
  const trimmed = candidate.trim()
  return trimmed.length > 0 ? trimmed : null
}

function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve()
  return new Promise(resolve => setTimeout(resolve, ms))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isGrantRow(value: unknown): value is GrantRow {
  return isRecord(value) && typeof value.key === 'string' && typeof value.status === 'string' &&
    typeof value.updated_at === 'string' &&
    ['access_token', 'refresh_token', 'expiry', 'account_email'].every(
      key => value[key] === null || typeof value[key] === 'string',
    )
}

function safeParseJson(text: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(text)
    return isRecord(parsed) ? parsed : null
  } catch {
    return null
  }
}

async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetchImpl(url, { ...init, redirect: 'error', signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

export async function resolveCentralMeetCredentials(
  db: MeetDbClient,
  opts: MeetRuntimeOptions = {},
): Promise<ResolveMeetCredentialsOutput> {
  const env = opts.env ?? process.env
  const prefix = opts.logPrefix ?? '[MEET]'
  const reqTag = opts.requestId ? ` req=${opts.requestId}` : ''
  const now = opts.nowMs ?? Date.now

  const clientId = env.GOOGLE_CLIENT_ID?.trim() || ''
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim() || ''

  if (!clientId || !clientSecret) {
    console.error(`${prefix}${reqTag} CRITICAL: GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET is missing`)
    return {
      ok: false,
      code: 'MISSING_CLIENT_CREDENTIALS',
      reason: 'missing_client_credentials',
      userMessage: 'Google Meet is not connected on this server. Please contact support.',
      detail: 'GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET is not configured in the server environment.',
      accountEmail: null,
    }
  }

  let disconnected = false
  let disconnectedEmail: string | null = null
  let dbLookupError: string | null = null

  // 1. Authoritative DB lookup: inspect all central Meet rows so we distinguish never-connected vs disconnected
  try {
    const { data, error: dbErr } = await db
      .from('hm_google_service_connections')
      .select('key, refresh_token, access_token, expiry, status, account_email, updated_at')
      .in('key', [...MEET_CONNECTION_KEYS])
      .order('updated_at', { ascending: false })

    const rows: unknown = data
    if (dbErr) {
      dbLookupError = dbErr.message
      console.warn(`${prefix}${reqTag} google_service_connections query error`)
    } else if (!Array.isArray(rows) || !rows.every(isGrantRow)) {
      dbLookupError = 'Invalid organizer grant response.'
    } else if (rows.length > 0) {
      // A revoked canonical grant must not resurrect a stale legacy row.
      const candidates = rows.some(r => r.key === 'helpamart_meet')
        ? rows.filter(r => r.key === 'helpamart_meet') : rows
      const connectedRow = candidates.find(
        r => r.status === 'connected' && r.refresh_token?.trim(),
      )

      if (connectedRow?.refresh_token) {
        const expected = env.GOOGLE_MEET_ORGANIZER_EMAIL?.trim().toLowerCase()
        if (expected && expected !== connectedRow.account_email?.toLowerCase()) {
          return { ok: false, code: 'CONNECTION_DISCONNECTED', reason: 'disconnected',
            detail: 'Reconnect the designated organizer.', accountEmail: null,
            userMessage: 'Google Meet is unavailable. Please contact support.' }
        }
        let cachedAccessToken: string | null = null
        if (connectedRow.access_token && connectedRow.expiry) {
          const expiryMs = new Date(connectedRow.expiry).getTime()
          if (!Number.isNaN(expiryMs) && expiryMs > now() + ACCESS_TOKEN_BUFFER_MS) {
            cachedAccessToken = connectedRow.access_token
          }
        }

        console.log(
          `${prefix}${reqTag} Resolved Meet credentials from DB (key=${connectedRow.key}, cachedToken=${Boolean(cachedAccessToken)})`,
        )

        return {
          ok: true,
          credentials: {
            clientId,
            clientSecret,
            refreshToken: connectedRow.refresh_token.trim(),
            cachedAccessToken,
            updatedAt: connectedRow.updated_at,
            connectionKey: connectedRow.key || 'helpamart_meet',
            accountEmail: connectedRow.account_email ?? null,
            source: 'db',
          },
        }
      }

      const disconnectedRow = candidates.find(r => r.status === 'disconnected' || r.account_email)
      if (disconnectedRow) {
        disconnected = true
        disconnectedEmail = disconnectedRow.account_email ?? null
      }
    }
  } catch {
    dbLookupError = 'Unexpected DB lookup failure'
    console.error(`${prefix}${reqTag} google_service_connections lookup failed`)
  }

  // Legacy deployments only. An unverified fallback cannot identify a pinned organizer.
  const envRefreshToken = getEnvRefreshToken(env)
  if (envRefreshToken && !env.GOOGLE_MEET_ORGANIZER_EMAIL?.trim()) {
    console.log(`${prefix}${reqTag} Resolved Meet credentials from server environment variable fallback`)
    return {
      ok: true,
      credentials: {
        clientId,
        clientSecret,
        refreshToken: envRefreshToken,
        cachedAccessToken: null,
        connectionKey: 'helpamart_meet',
        accountEmail: disconnectedEmail,
        source: 'env_var',
      },
    }
  }

  if (disconnected || dbLookupError === null) {
    if (disconnected) {
      console.error(`${prefix}${reqTag} Central Google Meet connection is marked disconnected`)
      return {
        ok: false,
        code: 'CONNECTION_DISCONNECTED',
        reason: 'disconnected',
        userMessage: 'Google Meet authorization has expired or been revoked. Please contact support.',
        detail: `Previously authorized Google Meet account (${maskEmailForLog(disconnectedEmail)}) is disconnected. Re-authorize at /admin/meet and ensure the Google Cloud OAuth app is Published (not Testing mode).`,
        accountEmail: disconnectedEmail,
      }
    }

    console.error(`${prefix}${reqTag} No Google Meet refresh token configured in DB or environment variables`)
    return {
      ok: false,
      code: 'NO_REFRESH_TOKEN',
      reason: 'no_token',
      userMessage: 'Google Meet is not connected on this server. Please contact support.',
      detail: 'No central Google Meet account authorized yet. Visit /admin/meet to connect.',
      accountEmail: null,
    }
  }

  return {
    ok: false,
    code: 'DB_LOOKUP_ERROR',
    reason: 'db_lookup_error',
    userMessage: 'Google Meet is temporarily unavailable. Please contact support.',
    detail: dbLookupError || 'Could not query google_service_connections table.',
    accountEmail: null,
  }
}

async function updateGrant(db: MeetDbClient, creds: CentralMeetCredentials, patch: Record<string, string | null>) {
  // Protect a newer reconnect from an in-flight refresh of the old connection.
  let query = db.from('hm_google_service_connections').update(patch).eq('key', creds.connectionKey)
  if (creds.updatedAt) query = query.eq('updated_at', creds.updatedAt)
  const { data, error } = await query.select('updated_at').maybeSingle()
  if (error || !data) throw Error('Connection changed or unavailable')
  creds.updatedAt = data.updated_at
}

async function markConnectionDisconnected(db: MeetDbClient | undefined, creds: CentralMeetCredentials, prefix: string, reqTag: string) {
  if (!db) return
  try {
    await updateGrant(db, creds, {
        status: 'disconnected',
        access_token: null,
        expiry: null,
        updated_at: new Date().toISOString(),
      })
    console.warn(`${prefix}${reqTag} Marked central google_service_connections row as disconnected`)
  } catch {
    console.error(`${prefix}${reqTag} Failed to mark connection disconnected`)
  }
}

async function clearCachedAccessToken(db: MeetDbClient | undefined, creds: CentralMeetCredentials, prefix: string, reqTag: string) {
  if (!db) return
  try {
    await updateGrant(db, creds, {
        access_token: null,
        expiry: null,
        updated_at: new Date().toISOString(),
      })
  } catch {
    console.warn(`${prefix}${reqTag} Non-fatal failure clearing cached access_token`)
  }
}

export async function getGoogleAccessToken(
  creds: CentralMeetCredentials,
  db?: MeetDbClient,
  opts: MeetRuntimeOptions & { forceRefresh?: boolean } = {},
): Promise<{ accessToken: string; fromCache: boolean; grantedScope?: string }> {
  const fetchImpl = opts.fetchImpl ?? globalThis.fetch
  const prefix = opts.logPrefix ?? '[MEET]'
  const reqTag = opts.requestId ? ` req=${opts.requestId}` : ''
  const retryDelays = opts.retryDelaysMs ?? DEFAULT_RETRY_DELAYS
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const now = opts.nowMs ?? Date.now

  if (!opts.forceRefresh && creds.cachedAccessToken) {
    return { accessToken: creds.cachedAccessToken, fromCache: true }
  }

  let lastNetworkError: string | null = null

  for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
    let tokenRes: Response
    try {
      tokenRes = await fetchWithTimeout(
        fetchImpl,
        'https://oauth2.googleapis.com/token',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            client_id: creds.clientId,
            client_secret: creds.clientSecret,
            refresh_token: creds.refreshToken,
            grant_type: 'refresh_token',
          }),
        },
        timeoutMs,
      )
    } catch {
      lastNetworkError = 'Network request failed'
      console.warn(`${prefix}${reqTag} OAuth token refresh attempt ${attempt + 1} failed: ${lastNetworkError}`)
      if (attempt < retryDelays.length) {
        await sleep(retryDelays[attempt])
        continue
      }
      throw new GoogleMeetError({
        code: 'MEET_TRANSIENT_FAILURE',
        httpStatus: 503,
        message: `Google OAuth token endpoint unreachable: ${lastNetworkError}`,
        userMessage: 'We could not reach Google Meet right now. Please try again in a few moments.',
        hint: 'Temporary network timeout reaching oauth2.googleapis.com/token.',
        retryable: true,
      })
    }

    if (tokenRes.ok) {
      const tokenData = safeParseJson(await tokenRes.text().catch(() => ''))

      if (tokenData?.error) {
        throw new GoogleMeetError({
          code: 'TOKEN_REVOKED_OR_EXPIRED',
          httpStatus: 503,
          message: 'Google OAuth returned an error instead of an access token.',
          userMessage: 'Google Meet authorization failed. Please contact support.',
          hint: 'Reconnect the central Google Meet account at /admin/meet.',
          retryable: false,
        })
      }

      if (typeof tokenData?.access_token !== 'string' || !tokenData.access_token.trim() ||
          (tokenData.scope !== undefined && typeof tokenData.scope !== 'string') ||
          (tokenData.refresh_token !== undefined && typeof tokenData.refresh_token !== 'string')) {
        throw new GoogleMeetError({
          code: 'MEET_INVALID_RESPONSE',
          httpStatus: 503,
          message: 'Google OAuth refresh response missing access_token.',
          userMessage: 'We could not generate the Google Meet room right now. Please try again.',
          hint: 'OAuth token endpoint did not include access_token.',
          retryable: true,
        })
      }

      if (tokenData.scope) {
        const scopes = tokenData.scope.split(/\s+/)
        if (!scopes.includes(MEET_REQUIRED_SCOPE)) {
          console.error(`${prefix}${reqTag} OAuth token is missing required scope (${MEET_REQUIRED_SCOPE})`)
          throw new GoogleMeetError({
            code: 'INSUFFICIENT_SCOPE',
            httpStatus: 503,
            message: `Google OAuth token missing required scope ${MEET_REQUIRED_SCOPE}`,
            userMessage: 'Google Meet permission is incomplete on this server. Please contact support.',
            hint: `Re-authorize at /admin/meet and grant "${MEET_REQUIRED_SCOPE}".`,
            retryable: false,
          })
        }
      }

      // Cache fresh access token + optional rotated refresh token in DB when DB is used
      if (db && creds.source === 'db') {
        try {
          const expiresInSec = typeof tokenData.expires_in === 'number' ? tokenData.expires_in : 3600
          const expiryDate = new Date(now() + Math.max(0, expiresInSec - 60) * 1000).toISOString()
          const updatePayload: Record<string, string> = {
            access_token: tokenData.access_token,
            expiry: expiryDate,
            status: 'connected',
            updated_at: new Date(now()).toISOString(),
          }
          if (tokenData.refresh_token?.trim()) {
            updatePayload.refresh_token = tokenData.refresh_token
          }
          await updateGrant(db, creds, updatePayload)
        } catch {
          console.warn(`${prefix}${reqTag} Non-fatal error caching refreshed token`)
        }
      }

      creds.cachedAccessToken = tokenData.access_token
      return {
        accessToken: tokenData.access_token,
        fromCache: false,
        grantedScope: tokenData.scope,
      }
    }

    const errText = await tokenRes.text()
    const parsed = safeParseJson(errText)
    const oauthErr = String(parsed?.error || '')
    const oauthDesc = String(parsed?.error_description || errText)

    // Retry transient 429 or 5xx from Google OAuth server
    if ((tokenRes.status === 429 || tokenRes.status >= 500) && attempt < retryDelays.length) {
      console.warn(`${prefix}${reqTag} Transient OAuth HTTP ${tokenRes.status}; retrying`)
      await sleep(retryDelays[attempt])
      continue
    }

    if (oauthErr === 'invalid_client' || oauthErr === 'unauthorized_client') {
      console.error(`${prefix}${reqTag} OAuth client credential error: ${oauthErr}`)
      throw new GoogleMeetError({
        code: 'INVALID_CLIENT_CREDENTIALS',
        httpStatus: 503,
        message: `Google OAuth client rejected (${oauthErr})`,
        userMessage: 'Google Meet is misconfigured on this server. Please contact support.',
        hint: 'Verify GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET match in Google Cloud Console and Vercel.',
        retryable: false,
        details: oauthDesc,
      })
    }

    const isInvalidGrant =
      oauthErr === 'invalid_grant' ||
      oauthDesc.toLowerCase().includes('revoked') ||
      oauthDesc.toLowerCase().includes('expired')

    if (isInvalidGrant) {
      console.error(`${prefix}${reqTag} OAuth refresh token invalid_grant`)
      if (creds.source === 'db') {
        await markConnectionDisconnected(db, creds, prefix, reqTag)
      }
      throw new GoogleMeetError({
        code: 'TOKEN_REVOKED_OR_EXPIRED',
        httpStatus: 503,
        message: 'Google Meet authorization expired or revoked.',
        userMessage: 'Google Meet authorization expired or revoked. Please contact support.',
        hint: 'Reconnect the central Google Meet account at /admin/meet and confirm the OAuth app is Published.',
        retryable: false,
        details: oauthDesc,
      })
    }

    console.error(`${prefix}${reqTag} OAuth token refresh failed HTTP ${tokenRes.status}`)
    throw new GoogleMeetError({
      code: tokenRes.status >= 500 || tokenRes.status === 429 ? 'MEET_TRANSIENT_FAILURE' : 'TOKEN_REVOKED_OR_EXPIRED',
      httpStatus: 503,
      message: `Google token refresh failed (HTTP ${tokenRes.status})`,
      userMessage: 'We could not connect to Google Meet right now. Please try again in a few moments.',
      hint: 'Check /admin/meet connection and Google Cloud OAuth credentials.',
      retryable: tokenRes.status >= 500 || tokenRes.status === 429,
      details: oauthDesc,
    })
  }

  throw new GoogleMeetError({
    code: 'MEET_TRANSIENT_FAILURE',
    httpStatus: 503,
    message: lastNetworkError || 'OAuth refresh failed after retries.',
    userMessage: 'We could not connect to Google Meet right now. Please try again in a few moments.',
    hint: 'Retry booking shortly.',
    retryable: true,
  })
}

async function callMeetSpacesApi(
  accessToken: string,
  opts: MeetRuntimeOptions = {},
): Promise<MeetSpaceResult> {
  const fetchImpl = opts.fetchImpl ?? globalThis.fetch
  const prefix = opts.logPrefix ?? '[MEET]'
  const reqTag = opts.requestId ? ` req=${opts.requestId}` : ''
  const retryDelays = opts.retryDelaysMs ?? DEFAULT_RETRY_DELAYS
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS

  for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
    let meetRes: Response
    try {
      meetRes = await fetchWithTimeout(
        fetchImpl,
        'https://meet.googleapis.com/v2/spaces',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            config: {
              accessType: 'OPEN',
              entryPointAccess: 'ALL',
            },
          }),
        },
        timeoutMs,
      )
    } catch {
      const msg = 'Network timeout'
      console.warn(`${prefix}${reqTag} Meet spaces.create attempt ${attempt + 1} network error: ${msg}`)
      // A lost response can mean the space was created. Never blindly replay this POST.
      throw new GoogleMeetError({
        code: 'MEET_TRANSIENT_FAILURE',
        httpStatus: 503,
        uncertainCreation: true,
        message: `Google Meet API unreachable: ${msg}`,
        userMessage: 'We could not reach Google Meet right now. Please try again in a few moments.',
        hint: 'Temporary network failure calling meet.googleapis.com/v2/spaces.',
        retryable: true,
      })
    }

    if (meetRes.ok) {
      // An interrupted response may still correspond to a created room.
      const meetData = safeParseJson(await meetRes.text().catch(() => ''))

      if (!meetData || !isValidMeetUrl(meetData.meetingUri)) {
        console.error(`${prefix}${reqTag} Google Meet returned unexpected payload (no valid meetingUri)`)
        throw new GoogleMeetError({
          code: 'MEET_INVALID_RESPONSE',
          httpStatus: 503,
          uncertainCreation: true,
          message: 'Google Meet API returned an unexpected payload without a meeting URL.',
          userMessage: 'We could not generate the Google Meet room for this session. Please try again.',
          hint: 'Invalid meetingUri returned by Google Meet REST API v2.',
          retryable: true,
        })
      }

      console.log(`${prefix}${reqTag} Google Meet space created successfully`)
      return {
        meetingUri: meetData.meetingUri.trim(),
        spaceName: typeof meetData.name === 'string' ? meetData.name : '',
        meetingCode: typeof meetData.meetingCode === 'string' ? meetData.meetingCode : '',
      }
    }

    const errText = await meetRes.text()
    const parsedErr = safeParseJson(errText)
    const nested = isRecord(parsedErr?.error) ? parsedErr.error : null
    const googleErrMsg = String(nested?.message || parsedErr?.message || errText)
    const googleErrStatus = String(nested?.status || parsedErr?.status || 'UNKNOWN')
    const lowerMsg = googleErrMsg.toLowerCase()

    if (meetRes.status === 429 && attempt < retryDelays.length) {
      console.warn(`${prefix}${reqTag} Meet API HTTP ${meetRes.status} (${googleErrStatus}); retrying`)
      await sleep(retryDelays[attempt])
      continue
    }

    console.error(`${prefix}${reqTag} Google Meet spaces.create FAILED HTTP ${meetRes.status} status=${googleErrStatus}`)

    if (meetRes.status === 401) {
      throw new GoogleMeetError({
        code: 'TOKEN_REVOKED_OR_EXPIRED',
        httpStatus: 503,
        message: `Google Meet API HTTP 401: ${googleErrMsg}`,
        userMessage: 'Google Meet authorization expired or was rejected. Please contact support.',
        hint: 'Re-authorize the central Google Meet account at /admin/meet.',
        retryable: false,
        details: googleErrMsg,
      })
    }

    if (
      meetRes.status === 403 &&
      (lowerMsg.includes('has not been used in project') ||
        lowerMsg.includes('is disabled') ||
        lowerMsg.includes('service_disabled'))
    ) {
      throw new GoogleMeetError({
        code: 'MEET_API_DISABLED',
        httpStatus: 503,
        message: `Google Meet API disabled in Google Cloud project: ${googleErrMsg}`,
        userMessage: 'Google Meet service is currently disabled on the server configuration. Please contact support.',
        hint: 'Enable "Google Meet REST API" (meet.googleapis.com) in Google Cloud Console.',
        retryable: false,
        details: googleErrMsg,
      })
    }

    if (
      meetRes.status === 403 &&
      (lowerMsg.includes('insufficient') || lowerMsg.includes('scope'))
    ) {
      throw new GoogleMeetError({
        code: 'INSUFFICIENT_SCOPE',
        httpStatus: 503,
        message: `Google Meet API insufficient scope: ${googleErrMsg}`,
        userMessage: 'Google Meet authorization is missing required permissions. Please contact support.',
        hint: 'Re-authorize at /admin/meet and accept Google Meet permissions.',
        retryable: false,
        details: googleErrMsg,
      })
    }

    if (meetRes.status === 403) {
      throw new GoogleMeetError({
        code: 'MEET_PERMISSION_DENIED',
        httpStatus: 503,
        message: `Google Meet permission denied: ${googleErrMsg}`,
        userMessage: 'Google Meet access was denied by the configured Google account. Please contact support.',
        hint: 'Verify the central Google account is allowed to create Google Meet spaces.',
        retryable: false,
        details: googleErrMsg,
      })
    }

    throw new GoogleMeetError({
      code: 'MEET_TRANSIENT_FAILURE',
      httpStatus: 503,
      message: `Google Meet API error (HTTP ${meetRes.status} ${googleErrStatus}): ${googleErrMsg}`,
      userMessage: 'We could not generate the Google Meet room for this session. Please try again in a few moments.',
      hint: 'Temporary Google Meet API error.',
      uncertainCreation: meetRes.status >= 500,
      retryable: meetRes.status === 429 || meetRes.status >= 500,
      details: googleErrMsg,
    })
  }

  throw new GoogleMeetError({
    code: 'MEET_TRANSIENT_FAILURE',
    httpStatus: 503,
    message: 'Google Meet API failed after bounded retries.',
    userMessage: 'We could not generate the Google Meet room right now. Please try again shortly.',
    hint: 'Retry booking shortly.',
    retryable: true,
  })
}

/**
 * Generates a legitimate Google Meet space, automatically recovering if a cached
 * access token in DB was revoked or expired before refreshing via refresh_token.
 */
export async function createGoogleMeetRoomWithRecovery(
  creds: CentralMeetCredentials,
  db?: MeetDbClient,
  opts: MeetRuntimeOptions = {},
): Promise<MeetSpaceResult> {
  const prefix = opts.logPrefix ?? '[MEET]'
  const reqTag = opts.requestId ? ` req=${opts.requestId}` : ''

  const tokenResult = await getGoogleAccessToken(creds, db, opts)

  try {
    return await callMeetSpacesApi(tokenResult.accessToken, opts)
  } catch (err) {
    if (
      err instanceof GoogleMeetError &&
      err.code === 'TOKEN_REVOKED_OR_EXPIRED' &&
      tokenResult.fromCache
    ) {
      console.warn(`${prefix}${reqTag} Cached access token rejected with 401; clearing cache and force-refreshing`)
      creds.cachedAccessToken = null
      if (creds.source === 'db') {
        await clearCachedAccessToken(db, creds, prefix, reqTag)
      }
      const freshToken = await getGoogleAccessToken(creds, db, { ...opts, forceRefresh: true })
      return await callMeetSpacesApi(freshToken.accessToken, opts)
    }
    throw err
  }
}

export interface MeetOpenAccessOutcome {
  configuredOpen: boolean
  spaceName: string | null
  accessType: 'OPEN' | 'TRUSTED_OR_POLICY_LIMITED' | 'SKIPPED'
  detail?: string
}

/**
 * Best-effort enforcement of OPEN knock-free admission on a created Google Meet link
 * so both mentor and learner can join smoothly if the organizer account's host/domain policy allows it.
 * Never fabricates URLs and never breaks booking confirmation if the Workspace policy disallows OPEN.
 */
export async function ensureMeetSpaceOpenAccess(
  accessToken: string,
  meetUrlOrCode: string | null | undefined,
  opts: MeetRuntimeOptions = {},
): Promise<MeetOpenAccessOutcome> {
  if (typeof meetUrlOrCode !== 'string') {
    return { configuredOpen: false, spaceName: null, accessType: 'SKIPPED', detail: 'Missing meeting URL' }
  }
  const match = meetUrlOrCode.trim().match(/(?:https:\/\/meet\.google\.com\/)?([a-z]{3}-[a-z]{4}-[a-z]{3})$/i)
  if (!match) {
    return { configuredOpen: false, spaceName: null, accessType: 'SKIPPED', detail: 'Invalid meeting code format' }
  }
  const code = match[1].toLowerCase()
  const fetchImpl = opts.fetchImpl ?? globalThis.fetch
  const timeoutMs = opts.timeoutMs ?? 6000
  const prefix = opts.logPrefix ?? '[MEET]'
  const reqTag = opts.requestId ? ` req=${opts.requestId}` : ''

  try {
    const getRes = await fetchWithTimeout(
      fetchImpl,
      `https://meet.googleapis.com/v2/spaces/${encodeURIComponent(code)}`,
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
      timeoutMs,
    )
    if (!getRes.ok) {
      return {
        configuredOpen: false,
        spaceName: null,
        accessType: 'TRUSTED_OR_POLICY_LIMITED',
        detail: `Meet space lookup returned HTTP ${getRes.status}.`,
      }
    }
    const spaceObj = safeParseJson(await getRes.text().catch(() => ''))
    const spaceName = typeof spaceObj?.name === 'string' ? spaceObj.name : null
    if (!spaceName) {
      return { configuredOpen: false, spaceName: null, accessType: 'TRUSTED_OR_POLICY_LIMITED', detail: 'Missing space resource name.' }
    }

    const patchRes = await fetchWithTimeout(
      fetchImpl,
      `https://meet.googleapis.com/v2/${spaceName}?updateMask=config.accessType,config.entryPointAccess`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          config: {
            accessType: 'OPEN',
            entryPointAccess: 'ALL',
          },
        }),
      },
      timeoutMs,
    )
    if (patchRes.ok) {
      console.log(`${prefix}${reqTag} configured Meet accessType=OPEN`)
      return { configuredOpen: true, spaceName, accessType: 'OPEN' }
    }
    return {
      configuredOpen: false,
      spaceName,
      accessType: 'TRUSTED_OR_POLICY_LIMITED',
      detail: `Organizer policy restricted open join (HTTP ${patchRes.status}).`,
    }
  } catch {
    return {
      configuredOpen: false,
      spaceName: null,
      accessType: 'TRUSTED_OR_POLICY_LIMITED',
      detail: 'Meet space access configuration skipped on transient error.',
    }
  }
}
