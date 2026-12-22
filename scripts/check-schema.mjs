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
const careerTables = [
  'hm_career_departments',
  'hm_career_jobs',
  'hm_career_applications',
  'hm_career_application_events',
  'hm_career_email_queue',
]
const types = readFileSync(new URL('../src/database.generated.ts',import.meta.url),'utf8')
const tables = Array.from(types.matchAll(/^  (hm_\w+): \{\n([^}]+)\}/gm),m=>[m[1],Array.from(m[2].matchAll(/^    (\w+):/gm),f=>f[1]).join(',')])
if (tables.length!==32) throw Error('Missing database types')
for (const [name,columns] of tables) {
  if (!careers && careerTables.includes(name)) continue
  const path = name+'?select='+columns+'&limit=0'
  if (['hm_languages','hm_mentors','hm_community_posts','hm_community_replies', ...(careers ? ['hm_career_departments','hm_career_jobs'] : [])].includes(name)) await check(path,key)
  if (server) await check(path,server)
}
if (server) await check('rpc/hm_operations_ready',server,true)
if (server && careers) await check('rpc/hm_careers_ready',server,true)
console.log(server ? 'Checked public and server schema' : 'Checked public schema only')
