import type { VercelRequest, VercelResponse } from '@vercel/node'
import { authorize } from './_auth.js'
import { MEET_CALENDAR_SCOPE, getGoogleAccessToken, GoogleMeetError, resolveCentralMeetCredentials } from './_googleMeet.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') return res.status(405).end()
  const auth = await authorize(req, res, true)
  if (!auth) return
  const requestId = crypto.randomUUID()
  const db=auth.db
  const [connection,meeting]=await Promise.all([
    process.env.HELPAMART_OPERATIONS==='enabled'?db.from('hm_google_service_connections').select('authorized_at').eq('key','helpamart_meet').maybeSingle():Promise.resolve({data:null}),
    process.env.HELPAMART_OPERATIONS==='enabled'?db.from('hm_events').select('created_at').eq('kind','booking.confirmed').order('created_at',{ascending:false}).limit(1).maybeSingle():Promise.resolve({data:null}),
  ])
  const history={authorizedAt:connection.data?.authorized_at,lastMeeting:meeting.data?.created_at}
  const result = await resolveCentralMeetCredentials(auth.db, { requestId })
  if (result.ok === false) return res.json({...history,
    configured: false, reason: result.reason, code: result.code, requestId,
    detail: result.reason === 'db_lookup_error' ? 'Check database connectivity and permissions.' : result.detail,
  })
  try {
    const token = await getGoogleAccessToken(result.credentials, auth.db, { requestId, forceRefresh: true })
    const scopes = token.grantedScope ? token.grantedScope.split(/\s+/) : []
    return res.json({
      ...history,
      configured: true,
      scopeVerified: !!token.grantedScope,
      calendarScopeVerified: scopes.includes(MEET_CALENDAR_SCOPE),
      requestId,
    })
  } catch (error) {
    const known = error instanceof GoogleMeetError
    return res.json({...history, configured: false, requestId, reason: known ? error.code : 'verification_failed',
      detail: known ? error.hint : 'Could not verify the current grant. Try again.' })
  }
}
