import type { VercelRequest, VercelResponse } from '@vercel/node'
import { authorize } from './_auth.js'
import { getGoogleAccessToken, GoogleMeetError, resolveCentralMeetCredentials } from './_googleMeet.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') return res.status(405).end()
  const auth = await authorize(req, res, true)
  if (!auth) return
  const requestId = crypto.randomUUID()
  const result = await resolveCentralMeetCredentials(auth.db, { requestId })
  if (!result.ok) return res.json({
    configured: false, reason: result.reason, code: result.code, requestId,
    detail: result.reason === 'db_lookup_error' ? 'Check database connectivity and permissions.' : result.detail,
  })
  try {
    const token = await getGoogleAccessToken(result.credentials, auth.db, { requestId, forceRefresh: true })
    return res.json({ configured: true, scopeVerified: !!token.grantedScope, requestId })
  } catch (error) {
    const known = error instanceof GoogleMeetError
    return res.json({ configured: false, requestId, reason: known ? error.code : 'verification_failed',
      detail: known ? error.hint : 'Could not verify the current grant. Try again.' })
  }
}
