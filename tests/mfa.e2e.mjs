// Browser integration with the local Auth fixture only. No actual factor, QR or provider request.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
const base='http://127.0.0.1:5198'
const browser=await chromium.launch({channel:'chrome',headless:true})
try {
  const page=await browser.newPage({viewport:{width:390,height:844}})
  page.setDefaultTimeout(8000)
  const user={id:crypto.randomUUID(),email:'local@example.invalid',app_metadata:{role:'admin'},user_metadata:{},factors:[]}
  const session=level=>{
    const encode=object=>Buffer.from(JSON.stringify(object)).toString('base64url')
    return {user,expires_in:3600,token_type:'bearer',refresh_token:'fixture',
      access_token:[encode({typ:'JWT',alg:'HS256'}),encode({sub:user.id,aal:level,exp:Math.floor(Date.now()/1000)+3600}),'fixture'].join('.')}
  }
  let attempts=0, enrollments=0, adminCalls=0, removals=0
  await page.route('**/*',async route=>{
    const req=route.request()
    const url=new URL(req.url())
    if(url.origin!==base) return route.abort()
    const respond=(json,status=200)=>route.fulfill({json,status})
    if(url.pathname==='/auth/v1/otp') {
      assert.equal(url.searchParams.get('redirect_to'),base+'/dashboard')
      return respond({})
    }
    if(url.pathname==='/auth/v1/verify') return respond(session('aal1'))
    if(url.pathname==='/auth/v1/user') return respond(user)
    if(url.pathname==='/auth/v1/factors'){
      enrollments++
      assert.equal(req.postDataJSON().factor_type,'totp')
      return respond({id:'f-local',type:'totp',totp:{qr_code:'<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"><rect fill="#000" width="4" height="4"/></svg>',secret:'not-for-display'}})
    }
    if(url.pathname.endsWith('/challenge')) return respond({id:'challenge',expires_at:Math.floor(Date.now()/1000)+60})
    if(url.pathname.endsWith('/f-local/verify')){
      attempts++
      if(attempts===1) return respond({msg:'Internal detail must be hidden'},400)
      user.factors=[{id:'f-local',factor_type:'totp',status:'verified'}]
      return respond(session('aal2'))
    }
    if(req.method()==='DELETE'){removals++;return respond({},405)}
    if(url.pathname==='/api/admin-mentors'){adminCalls++;return respond({applications:[]})}
    return route.continue()
  })
  await page.goto(base+'/login?next=/admin')
  await page.getByPlaceholder('name@example.com').fill(user.email)
  await page.getByRole('button',{name:'Send verification code'}).click()
  for(let d=1;d<=6;d++) await page.getByLabel('Verification code digit '+d).fill(String(d))
  await page.getByRole('button',{name:'Set up authenticator'}).click()
  const qr=page.getByAltText('Authenticator enrollment QR code')
  await qr.waitFor()
  assert.ok(await qr.evaluate(async image=>{await image.decode();return image.naturalWidth>0}))
  assert.equal(await page.getByText('not-for-display').count(),0)
  const input=page.getByLabel('Authenticator code')
  assert.ok(await input.isVisible(),'Authenticator code input must be visible')
  await input.fill('010203')
  await page.getByRole('button',{name:'Verify code'}).click()
  await page.getByText(/Verification failed/).waitFor()
  assert.equal(await input.inputValue(),'')
  assert.equal(adminCalls,0)
  assert.equal(await page.getByText(/Internal detail/).count(),0)
  await input.fill('001234')
  await page.getByRole('button',{name:'Verify code'}).click()
  await page.getByRole('heading',{name:'Mentor applications'}).waitFor()
  assert.equal(await qr.count(),0)
  assert.equal(enrollments,1)
  assert.equal(removals,0)
  assert.equal(attempts,2)
  console.log('Local MFA fixture passed enrollment, QR rendering, failure, retry, AAL2 and no automatic removal')

  // Drive the installed Supabase client through a same-tab simulated Google round trip.
  const login = await browser.newPage()
  login.setDefaultTimeout(8000)
  let callback
  await login.route('**/*',async route=>{
    const url = new URL(route.request().url())
    if (url.origin !== base) return route.abort()
    if (url.pathname === '/auth/v1/recover') {
      assert.equal(url.searchParams.get('redirect_to'),base+'/recover')
      return route.fulfill({json:{}})
    }
    if (url.pathname === '/auth/v1/authorize') {
      callback = url.searchParams.get('redirect_to')
      return route.fulfill({status:200,contentType:'text/html',body:'Local OAuth fixture'})
    }
    if (url.pathname === '/auth/v1/user') return route.fulfill({json:user})
    return route.continue()
  })
  await login.goto(base+'/recover')
  await login.getByRole('textbox',{name:'Email'}).fill('fixture@example.invalid')
  await login.getByRole('button',{name:'Send recovery link'}).click()
  await login.getByText(/check your inbox/i).waitFor()
  const next='/dashboard/profile?from=login'
  await login.goto(base+'/login?next='+encodeURIComponent(next))
  await login.getByRole('button',{name:'Continue with Google'}).click()
  await login.waitForURL('**/auth/v1/authorize?**')
  assert.equal(callback,base+'/dashboard')
  const fragment=new URLSearchParams({access_token:session('aal1').access_token,refresh_token:'fixture',
    expires_in:'3600',token_type:'bearer',provider_token:'fixture'})
  await login.goto(callback+'#'+fragment)
  await login.waitForURL(base+next)
  assert.equal(await login.evaluate(()=>sessionStorage.getItem('helpamart.google.next')),null)
  await login.goto(base+'/dashboard')
  await login.getByRole('main').first().waitFor()
  assert.equal(login.url(),base+'/dashboard')
  console.log('Local OAuth fixture passed fixed return URL, same-tab destination and one-time consumption')
} finally {await browser.close()}
