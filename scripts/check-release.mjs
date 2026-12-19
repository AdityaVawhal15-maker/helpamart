import { readdirSync, readFileSync } from 'node:fs'

const retiredProject = ['hesp', 'ppkftlslbcsizyur'].join('')
function rejectRetiredDatabase(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === 'history') continue
    const path = dir + '/' + entry.name
    if (entry.isDirectory()) rejectRetiredDatabase(path)
    else if (/\.(ts|tsx|js|mjs|json|toml|html)$/.test(entry.name) && readFileSync(path, 'utf8').includes(retiredProject)) {
      throw Error('Retired database reference in ' + path)
    }
  }
}
for (const dir of ['src', 'api', 'scripts', 'supabase', 'public']) rejectRetiredDatabase(dir)
for (const file of ['vercel.json', 'index.html', 'package.json']) {
  if (readFileSync(file, 'utf8').includes(retiredProject)) throw Error('Retired database reference in ' + file)
}

// This gate uses only read-only schema queries against the configured production project.
// Never expose a service key via a VITE_ variable, a redirect or a preview build.
if (process.env.VERCEL_ENV === 'production' || process.argv.includes('--production')) {
  const env = process.env
  const names = ['VITE_SUPABASE_URL','VITE_SUPABASE_PUBLISHABLE_KEY','SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY',
    'APP_URL','ADMIN_SECRET','GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','GOOGLE_MEET_ORGANIZER_EMAIL',
    'SMTP_HOST','SMTP_USER','SMTP_PASS','CASHFREE_APP_ID','CASHFREE_SECRET_KEY','CASHFREE_ENVIRONMENT']
  const missing = names.filter(name => !env[name]?.trim())
  if (missing.length) throw Error('Missing settings: '+missing.join(', '))
  const project = 'https://evprwbxuwrmevnutrfpj.supabase.co'
  if (Object.values(env).some(value => typeof value === 'string' && value.includes(retiredProject)) ||
    env.SUPABASE_URL !== project || env.VITE_SUPABASE_URL !== project ||
    env.APP_URL !== 'https://www.helpamart.com' ||
    (env.GOOGLE_MEET_REDIRECT_URI && env.GOOGLE_MEET_REDIRECT_URI !== env.APP_URL+'/api/admin-meet-callback') ||
    env.VITE_OPERATIONS!=='enabled' || env.HELPAMART_OPERATIONS!=='enabled' || !env.ADMIN_NOTIFICATION_EMAIL?.includes('@') || (env.CRON_SECRET?.length??0)<32 ||
    env.CASHFREE_ENVIRONMENT !== 'production' || env.ADMIN_SECRET.trim().length < 32 ||
    !env.GOOGLE_MEET_ORGANIZER_EMAIL.includes('@') ||
    !env.VITE_SUPABASE_PUBLISHABLE_KEY.startsWith('sb_publishable_') ||
    env.VITE_SUPABASE_PUBLISHABLE_KEY === env.SUPABASE_SERVICE_ROLE_KEY ||
    Object.keys(env).some(k=>k.startsWith('VITE_') && /SECRET|PASS|SERVICE_ROLE|REFRESH_TOKEN/.test(k))) {
    throw Error('Production project, public key, OAuth, secret or payment configuration mismatch.')
  }
  const key = env.SUPABASE_SERVICE_ROLE_KEY
  const res = await fetch(project+'/rest/v1/rpc/helpamart_release_ready', {
    headers: { apikey:key, ...(key.startsWith('eyJ') ? {Authorization:'Bearer '+key} : {}) },
    redirect:'error', signal:AbortSignal.timeout(9000),
  })
  if (!res.ok || await res.json() !== true) throw Error('Production access or database guard check failed.')
  await import('./check-schema.mjs')
}

if (process.env.VERCEL_ENV==='preview') {
  if(process.env.CASHFREE_ENVIRONMENT!=='sandbox' || Object.keys(process.env).some(k=>k.startsWith('VITE_') && /SECRET|PASS|SERVICE_ROLE|REFRESH_TOKEN/.test(k))) throw Error('Unsafe preview settings')
  await import('./check-schema.mjs')
}
