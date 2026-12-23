import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {registerHooks} from 'node:module'
import {pageMetadata,productionOrigin,publicPages} from '../src/lib/publicPages.ts'
import {resolveMeetRedirectUri} from '../api/_googleMeet.ts'
import {paymentConfiguration,sandboxPaymentsAllowed} from '../api/_cashfree.ts'
const routing = JSON.parse(readFileSync('vercel.json','utf8'))
const apex = 'https://helpamart.com'

test('apex, private previews and API endpoints are outside the host redirect',()=>{
  const rules=routing.redirects
  assert.deepEqual(rules.map(r=>r.has[0].value).sort(),['helpamart.vercel.app','www.helpamart.com'])
  for(const rule of rules) {
    assert.equal(rule.has[0].type,'host')
    assert.equal(rule.destination,apex+'/:path')
    assert.equal(rule.permanent,false)
    const pattern=new RegExp('^/'+rule.source.slice('/:path'.length)+'$')
    for (const url of ['/api','/api/health','/api/admin-meet-callback','/api/cashfree-webhook']) assert.ok(!pattern.test(url))
    for (const url of ['/','/recover','/terms','/mentor/sample']) assert.equal(pattern.exec(url)?.[1],url.slice(1))
  }
})
test('every sitemap route has an apex canonical, real app route and compiled HTML mapping',()=>{
  assert.equal(productionOrigin,apex)
  const sitemap=readFileSync('public/sitemap.xml','utf8')
  const app=readFileSync('src/App.tsx','utf8')
  const urls=Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g),m=>m[1])
  assert.deepEqual(urls.sort(),[...publicPages.keys()].map(p=>apex+p).sort())
  const rewrite=routing.rewrites.find(r=>r.source.startsWith('/:page('))
  const pages=new RegExp('^/'+rewrite.source.slice('/:page'.length)+'$')
  for(const path of publicPages.keys()) {
    assert.ok(app.includes('path="'+path+'"'))
    if(path!=='/') assert.ok(pages.test(path) || routing.rewrites.some(r=>r.source===path && r.destination===path+'.html'))
    assert.equal(pageMetadata(path).url,apex+path)
  }
  assert.equal(pageMetadata('/mentor/sample').url,apex+'/mentor/sample')
  for(const route of ['/admin','/recover','/dashboard','/mentor/sample/book','/login','/unknown']) assert.equal(pageMetadata(route).url,null)
  assert.ok(readFileSync('public/robots.txt','utf8').includes('Sitemap: '+apex+'/sitemap.xml'))
})
test('new production Meet authorizations use apex and approved previews keep their callback',()=>{
  assert.equal(resolveMeetRedirectUri({VERCEL_ENV:'production',VERCEL_URL:'deployment.invalid'}),apex+'/api/admin-meet-callback')
  const preview='https://preview.invalid/api/admin-meet-callback'
  assert.equal(resolveMeetRedirectUri({VERCEL_ENV:'preview',GOOGLE_MEET_REDIRECT_URI:preview}),preview)
})
test('production never starts Cashfree even with credentials and an explicit environment',()=>{
  process.env.CASHFREE_APP_ID='fixture'
  process.env.CASHFREE_SECRET_KEY='fixture'
  for(const env of ['sandbox','production']){
    process.env.VERCEL_ENV='production'
    process.env.CASHFREE_ENVIRONMENT=env
    assert.equal(sandboxPaymentsAllowed(),false)
    assert.throws(paymentConfiguration)
  }
  process.env.VERCEL_ENV='preview'
  assert.throws(paymentConfiguration)
  process.env.CASHFREE_ENVIRONMENT='sandbox'
  assert.equal(paymentConfiguration().env,'sandbox')
  delete process.env.CASHFREE_SECRET_KEY
  assert.equal(sandboxPaymentsAllowed(),false)
  assert.throws(paymentConfiguration)
})

test('only the two concrete Auth return paths are required on the apex',()=>{
  const config=readFileSync('supabase/config.toml','utf8')
  assert.ok(config.includes('site_url = "'+apex+'"'))
  assert.deepEqual([...config.matchAll(/"(https:\/\/helpamart\.com\/[^"]+)"/g)].map(m=>m[1]),
    [apex+'/dashboard',apex+'/recover'])
})

test('Production blocks orders, retries, diagnostics, Udaan and webhooks before side effects',async t=>{
  const hook=registerHooks({resolve(specifier,context,next){
    if (context.parentURL?.includes('/api/') && specifier.startsWith('.') && specifier.endsWith('.js')) {
      return next(specifier.slice(0,-3)+'.ts',context)
    }
    return next(specifier,context)
  }})
  t.after(()=>hook.deregister())
  const network=t.mock.method(globalThis,'fetch',async()=>{throw Error('Unexpected external call')})
  process.env.VERCEL_ENV='production'
  process.env.CASHFREE_ENVIRONMENT='sandbox'
  process.env.CASHFREE_APP_ID='fixture'
  process.env.CASHFREE_SECRET_KEY='fixture'
  for(const name of ['cashfree','cashfree-verify-payment','cashfree-diagnostic','udaan']){
    const {default:handler}=await import('../api/'+name+'.ts')
    let status
    await handler({method:'POST',headers:{},body:{}},{setHeader(){},status(n){status=n;return this},json(){}})
    assert.equal(status,503,name)
  }
  const {POST}=await import('../api/cashfree-webhook.ts')
  assert.equal((await POST(new Request('https://example.invalid',{method:'POST'}))).status,503)
  assert.equal(network.mock.callCount(),0)
})

test('release gate rejects unsafe inputs by name, before any database request',()=>{
  const db='https://evprwbxuwrmevnutrfpj.supabase.co'
  const hidden=crypto.randomUUID()
  const env={
    VERCEL_ENV:'production',VITE_SUPABASE_URL:db,SUPABASE_URL:db,
    VITE_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture',SUPABASE_SERVICE_ROLE_KEY:hidden,
    APP_URL:apex,ADMIN_SECRET:hidden,CRON_SECRET:hidden,GOOGLE_CLIENT_ID:'fixture',GOOGLE_CLIENT_SECRET:hidden,
    GOOGLE_MEET_ORGANIZER_EMAIL:'owner@example.invalid',ADMIN_NOTIFICATION_EMAIL:'admin@example.invalid',
    GOOGLE_MEET_REDIRECT_URI:apex+'/api/admin-meet-callback',SMTP_HOST:'example.invalid',SMTP_PORT:'587',
    SMTP_USER:'fixture',SMTP_PASS:hidden,SMTP_FROM:'fixture@example.invalid',
    CASHFREE_APP_ID:'fixture',CASHFREE_SECRET_KEY:hidden,CASHFREE_ENVIRONMENT:'sandbox',
  }
  const run=overrides=>spawnSync(process.execPath,['--input-type=module','-e',
    'globalThis.fetch=async()=>{throw Error("fixture reached database check")};await import("./scripts/check-release.mjs")'],
    {encoding:'utf8',env:{...env,...overrides}})
  const accepted=run({})
  assert.match(accepted.stderr,/fixture reached database check/)
  const rejected=run({APP_URL:'https://www.helpamart.com',GOOGLE_MEET_REDIRECT_URI:apex,
    SUPABASE_URL:apex,VITE_SUPABASE_URL:apex,ADMIN_SECRET:'short',CRON_SECRET:'short',
    VITE_OPERATIONS:'enabled',VITE_BAD_SECRET:hidden,CASHFREE_ENVIRONMENT:'production',
    VITE_SUPABASE_PUBLISHABLE_KEY:hidden,GOOGLE_MEET_ORGANIZER_EMAIL:'bad',ADMIN_NOTIFICATION_EMAIL:'bad',
    BAD_REF:['hesp','ppkftlslbcsizyur'].join('')})
  assert.notEqual(rejected.status,0)
  const message=rejected.stderr.split('\n').find(line=>line.startsWith('Error: Production checks failed:'))
  assert.ok(message)
  for(const name of ['APP_URL','GOOGLE_MEET_REDIRECT_URI','SUPABASE_URL','VITE_SUPABASE_URL',
    'ADMIN_SECRET','CRON_SECRET','operations flags','browser variable exposure','CASHFREE_ENVIRONMENT',
    'VITE_SUPABASE_PUBLISHABLE_KEY','key separation','GOOGLE_MEET_ORGANIZER_EMAIL','ADMIN_NOTIFICATION_EMAIL','retired project']){
    assert.ok(message.includes(name),name)
  }
  assert.ok(!rejected.stderr.includes(hidden))
  const missing=run({GOOGLE_CLIENT_SECRET:' ',CASHFREE_SECRET_KEY:'',CASHFREE_APP_ID:'',CASHFREE_ENVIRONMENT:''})
  assert.match(missing.stderr,/Missing settings: GOOGLE_CLIENT_SECRET, CASHFREE_APP_ID, CASHFREE_SECRET_KEY, CASHFREE_ENVIRONMENT/)
})
