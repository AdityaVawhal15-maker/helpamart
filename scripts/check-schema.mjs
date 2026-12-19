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
const types = readFileSync(new URL('../src/database.generated.ts',import.meta.url),'utf8')
const tables = Array.from(types.matchAll(/^  (hm_\w+): \{\n([^}]+)\}/gm),m=>[m[1],Array.from(m[2].matchAll(/^    (\w+):/gm),f=>f[1]).join(',')])
if (tables.length!==17) throw Error('Missing database types')
for (const [name,columns] of tables) {
  const operations=process.env.HELPAMART_OPERATIONS==='enabled'
  if(!operations && ['hm_events','hm_deliveries','hm_limits','hm_moderation','hm_exceptions'].includes(name)) continue
  const active=operations?columns:columns.split(',').filter(c=>!['hidden','authorized_at','expires_at'].includes(c)).join(',')
  const path = name+'?select='+active+'&limit=0'
  if (['hm_languages','hm_mentors','hm_community_posts','hm_community_replies'].includes(name)) await check(path,key)
  if (server) await check(path,server)
}
if (server) await check(process.env.HELPAMART_OPERATIONS==='enabled'?'rpc/hm_operations_ready':'rpc/helpamart_release_ready',server,true)
console.log(server ? 'Checked public and server schema' : 'Checked public schema only')
