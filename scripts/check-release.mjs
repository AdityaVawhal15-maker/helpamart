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
// Never expose a service key or Cashfree credential via a VITE_ variable, redirect or preview build.
if (process.env.VERCEL_ENV === 'production' || process.argv.includes('--production')) {
  const env = process.env
  const names = [
    'VITE_SUPABASE_URL','VITE_SUPABASE_PUBLISHABLE_KEY','SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY',
    'APP_URL','ADMIN_SECRET','GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','GOOGLE_MEET_ORGANIZER_EMAIL',
    'SMTP_HOST','SMTP_PORT','SMTP_USER','SMTP_PASS','SMTP_FROM','GOOGLE_MEET_REDIRECT_URI','ADMIN_NOTIFICATION_EMAIL','CRON_SECRET',
    'CASHFREE_APP_ID','CASHFREE_SECRET_KEY','CASHFREE_ENVIRONMENT',
  ]
  const missing = names.filter(name => !env[name]?.trim())
  if (missing.length) throw Error('Missing settings: '+missing.join(', '))
  const project = 'https://evprwbxuwrmevnutrfpj.supabase.co'
  const liveEnabled = env.CASHFREE_LIVE_ENABLED === 'true'
  const validCashfreeEnv = liveEnabled
    ? env.CASHFREE_ENVIRONMENT === 'production'
    : env.CASHFREE_ENVIRONMENT === 'sandbox'
  // Report only fixed check names. Never print a value or a credential fragment.
  const checks = {
    'retired project': !Object.values(env).some(value => value?.includes(retiredProject)),
    SUPABASE_URL: env.SUPABASE_URL === project,
    VITE_SUPABASE_URL: env.VITE_SUPABASE_URL === project,
    APP_URL: env.APP_URL === 'https://helpamart.com',
    GOOGLE_MEET_REDIRECT_URI: env.GOOGLE_MEET_REDIRECT_URI === 'https://helpamart.com/api/admin-meet-callback',
    'operations flags': (env.VITE_OPERATIONS === 'enabled') === (env.HELPAMART_OPERATIONS === 'enabled'),
    ADMIN_NOTIFICATION_EMAIL: env.ADMIN_NOTIFICATION_EMAIL.includes('@'),
    CRON_SECRET: env.CRON_SECRET.trim().length >= 32,
    CASHFREE_ENVIRONMENT: validCashfreeEnv,
    ADMIN_SECRET: env.ADMIN_SECRET.trim().length >= 32,
    GOOGLE_MEET_ORGANIZER_EMAIL: env.GOOGLE_MEET_ORGANIZER_EMAIL.includes('@'),
    VITE_SUPABASE_PUBLISHABLE_KEY: env.VITE_SUPABASE_PUBLISHABLE_KEY.startsWith('sb_publishable_'),
    'key separation': env.VITE_SUPABASE_PUBLISHABLE_KEY !== env.SUPABASE_SERVICE_ROLE_KEY,
    'browser variable exposure': !Object.keys(env).some(k => k.startsWith('VITE_') && /SECRET|PASS|SERVICE_ROLE|REFRESH_TOKEN|RESEND_API_KEY|CASHFREE/.test(k)),
    'email provider': !env.EMAIL_PROVIDER || ['resend', 'smtp'].includes(env.EMAIL_PROVIDER.trim().toLowerCase()),
    'resend key': env.EMAIL_PROVIDER?.trim().toLowerCase() !== 'resend' || !!env.RESEND_API_KEY?.trim(),
  }
  const failed = Object.keys(checks).filter(name => !checks[name])
  if (failed.length) throw Error('Production checks failed: '+failed.join(', '))
  const key = env.SUPABASE_SERVICE_ROLE_KEY
  const res = await fetch(project+'/rest/v1/rpc/helpamart_release_ready', {
    headers: { apikey:key, ...(key.startsWith('eyJ') ? {Authorization:'Bearer '+key} : {}) },
    redirect:'error', signal:AbortSignal.timeout(9000),
  })
  if (!res.ok || await res.json() !== true) throw Error('Production access or database guard check failed.')
  await import('./check-schema.mjs')
}

if (process.env.VERCEL_ENV === 'preview') {
  if (
    process.env.CASHFREE_ENVIRONMENT !== 'sandbox' ||
    process.env.CASHFREE_LIVE_ENABLED === 'true' ||
    Object.keys(process.env).some(k => k.startsWith('VITE_') && /SECRET|PASS|SERVICE_ROLE|REFRESH_TOKEN|RESEND_API_KEY|CASHFREE/.test(k))
  ) {
    throw Error('Unsafe preview settings')
  }
  await import('./check-schema.mjs')
}
