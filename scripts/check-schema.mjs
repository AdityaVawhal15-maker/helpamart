// Limit zero checks projection permissions and the REST schema cache without downloading rows.
import { readFileSync } from 'node:fs'
const { VITE_SUPABASE_URL:url, VITE_SUPABASE_PUBLISHABLE_KEY:key, SUPABASE_SERVICE_ROLE_KEY:server } = process.env
if (url !== 'https://evprwbxuwrmevnutrfpj.supabase.co' || process.env.SUPABASE_URL !== url || !key?.startsWith('sb_publishable_')) throw Error('Unexpected database configuration')
async function check(path, apikey, rpc=false) {
  const result = await fetch(url+'/rest/v1/'+path, {
    headers: {apikey, ...(apikey.startsWith('eyJ') ? {Authorization:'Bearer '+apikey} : {})},
    redirect:'error', signal:AbortSignal.timeout(10000),
  })
  if (!result.ok) throw Error('Schema access failed for '+path.split('?')[0]+' ('+result.status+')')
  const body = await result.json()
  if (rpc ? body!==true : !Array.isArray(body) || body.length) throw Error('Schema guard failed')
}
const careers = process.env.HELPAMART_CAREERS === 'enabled'
const concierge = process.env.HELPAMART_MENTOR_CONCIERGE === 'enabled'
const extended20261224 = process.env.HELPAMART_CHECK_EXTENDED_SCHEMA === 'enabled'
const careerTables = [
  'hm_career_departments',
  'hm_career_jobs',
  'hm_career_applications',
  'hm_career_application_events',
  'hm_career_email_queue',
]
const conciergeTables = [
  'hm_concierge_slots',
  'hm_mentor_concierge_meta',
]
const extended20261224Tables = [
  'hm_contact_enquiries',
  'hm_course_registrations',
  'hm_courses',
  'hm_email_circuit_breaker',
  'hm_email_queue',
  'hm_email_rate_limits',
  'hm_email_send_log',
  'hm_platform_settings',
]
const gatedColumnsByTable = {
  hm_mentors: [
    ...(concierge ? [] : ['management_mode', 'availability_confirmation_mode', 'complimentary_enabled']),
    ...(extended20261224 ? [] : [
      'change_request_sections',
      'policy_version',
      'rejection_reason',
      'revenue_agreement_accepted_at',
      'revenue_agreement_rate_bps',
      'revenue_agreement_version',
    ]),
  ],
  hm_mentor_services: concierge ? [] : ['is_complimentary', 'discussion_topics'],
  hm_bookings: [
    ...(concierge ? [] : ['is_complimentary', 'discussion_topic']),
    ...(extended20261224 ? [] : [
      'commission_rate_bps',
      'mentor_share_cents',
      'platform_share_cents',
      'pricing_version',
    ]),
  ],
}
const types = readFileSync(new URL('../src/database.generated.ts',import.meta.url),'utf8')
const tables = Array.from(types.matchAll(/^  (hm_\w+): \{\n([^}]+)\}/gm),m=>[m[1],Array.from(m[2].matchAll(/^    (\w+):/gm),f=>f[1])])
if (tables.length!==42) throw Error('Missing database types')
for (const [name,rawCols] of tables) {
  if (!careers && careerTables.includes(name)) continue
  if (!concierge && conciergeTables.includes(name)) continue
  if (!extended20261224 && extended20261224Tables.includes(name)) continue
  const excluded = new Set(gatedColumnsByTable[name] || [])
  const columns = rawCols.filter(c => !excluded.has(c)).join(',')
  const path = name+'?select='+columns+'&limit=0'
  if (['hm_languages','hm_mentors','hm_community_posts','hm_community_replies', ...(careers ? ['hm_career_departments','hm_career_jobs'] : [])].includes(name)) await check(path,key)
  if (server) await check(path,server)
}
if (server) await check('rpc/hm_operations_ready',server,true)
if (server && careers) await check('rpc/hm_careers_ready',server,true)
if (server && concierge) await check('rpc/hm_concierge_ready',server,true)
console.log(server ? 'Checked public and server schema' : 'Checked public schema only')
