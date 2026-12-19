// Owner workstation only. Never expose an HTTP handler for this operation.
import {createClient} from '@supabase/supabase-js'
const env=process.env
const url='https://evprwbxuwrmevnutrfpj.supabase.co'
const id=env.ADMIN_AUTH_ID
const email=env.ADMIN_VERIFIED_EMAIL?.trim().toLowerCase()
if(env.VERCEL || env.CI || env.SUPABASE_URL!==url || !env.SUPABASE_SERVICE_ROLE_KEY ||
   !id || !/^[a-f0-9-]{36}$/.test(id) || !email) throw Error('Owner-only settings required')
const db=createClient(url,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{autoRefreshToken:false,persistSession:false}})
const {data:{user},error}=await db.auth.admin.getUserById(id)
if(error || !user || !user.email_confirmed_at || user.email?.toLowerCase()!==email || user.id!==id ||
    user.is_anonymous || (user.banned_until && Date.parse(user.banned_until)>Date.now())) throw Error('Verified account mismatch')
console.log('Confirmed Auth ID',id)
if(process.argv.includes('--apply')){
  if(env.OWNER_APPROVED_AUTH_ID!==id || user.app_metadata.role) throw Error('Separate owner approval required for this exact ID')
  const saved=await db.auth.admin.updateUserById(id,{app_metadata:{...user.app_metadata,role:'admin'}})
  if(saved.error || saved.data.user?.app_metadata.role!=='admin') throw Error('Provisioning could not be confirmed')
  console.log('Admin assigned. Sign in again and enroll a TOTP authenticator.')
}
