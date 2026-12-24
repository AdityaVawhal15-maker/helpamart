import { registerHooks } from 'node:module'
import { createHmac } from 'node:crypto'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { availableSlots, dayKey } from '../src/lib/slots.ts'
import { draftColumns, validService } from '../src/lib/mentorDraft.ts'
import { returnPath } from '../src/lib/returnPath.ts'

// Resolve the server's emitted .js paths directly to the source under Node 24.
registerHooks({resolve(specifier, context, next) {
  if (context.parentURL?.includes('/api/') && specifier.startsWith('.') && specifier.endsWith('.js')) {
    return next(specifier.slice(0,-3)+'.ts', context)
  }
  return next(specifier,context)
}})
const { authorize, isAdmin } = await import('../api/_auth.ts')
const { matchesPayment, validWebhook, validOrderId, paymentConfiguration } = await import('../api/_cashfree.ts')
const { settleBooking } = await import('../api/_settle.ts')
const { finalize } = await import('../api/_finalize.ts')
const { reserve } = await import('../api/_reservation.ts')
const { POST } = await import('../api/cashfree-webhook.ts')
const { resolveCentralMeetCredentials } = await import('../api/_googleMeet.ts')

test('only protected Auth metadata qualifies, signed-out requests are denied', async () => {
  const user = { id:'alice', user_metadata:{role:'admin'}, app_metadata:{} }
  assert.equal(isAdmin(user,'alice2,bob'),false)
  assert.equal(isAdmin(user,'bob, alice'),false)
  assert.ok(isAdmin({...user,app_metadata:{role:'admin'}},''))
  let code
  assert.equal(await authorize({headers:{}},{setHeader(){},status(c){code=c;return this},json(){}},true),null)
  assert.equal(code,401)
})

test('account return paths keep internal queries and avoid auth loops', () => {
  for (const path of [null,'//example.invalid','https://example.invalid','/login?next=/login','/signup','/api/book','/\\foo']) {
    assert.equal(returnPath(path),'/dashboard')
  }
  assert.equal(returnPath('/mentor/sample?date=tomorrow'),'/mentor/sample?date=tomorrow')
})

test('first step preserves languages and cannot submit privileged fields', () => {
  assert.deepEqual(draftColumns({name:'Example',status:'published',user_id:'other'},'now'),{name:'Example',updated_at:'now'})
  const entries = [{code:'hi',mode:'both',proficiency:'professional'}]
  assert.deepEqual(draftColumns({languageDetails:entries},'now').language_details,entries)
  assert.deepEqual(draftColumns({reviewRequestedAt:'old'},'now'),{updated_at:'now',review_requested_at:'now'})
})

test('service duration and price require finite bounded integers', () => {
  const base = {title:'Help',durationMinutes:30,priceCents:12500}
  assert.ok(validService(base))
  for(const change of [{title:' '},{durationMinutes:0},{durationMinutes:181},{priceCents:0},{priceCents:-1},{priceCents:NaN}]) {
    assert.ok(!validService({...base,...change}))
  }
})

const rules = { timezone:'Asia/Kolkata', advanceDays:2, bufferMinutes:15, minNoticeHours:0, maxBookingsPerDay:2,
  availability:[{weekday:5,startTime:'10:00',endTime:'12:00',enabled:true}] }
const now = Date.parse('2026-12-17T13:00:00Z')
test('Kolkata session timing enforces buffer, notice, past times and daily maximum', () => {
  const slots = availableSlots(rules,30,[],now)
  assert.deepEqual(slots.map(s=>s.start),['2026-12-18T04:30:00.000Z','2026-12-18T05:15:00.000Z','2026-12-18T06:00:00.000Z'])
  assert.equal(dayKey('2026-12-17T20:15:00Z',rules.timezone),'2026-12-18')
  const busy = [{start_at:slots[0].start,end_at:slots[0].end}]
  assert.equal(availableSlots(rules,30,busy,now).length,2)
  assert.equal(availableSlots({...rules,maxBookingsPerDay:1},30,busy,now).length,0)
  assert.equal(availableSlots({...rules,minNoticeHours:24},30,[],now).length,0)
  assert.equal(availableSlots(rules,30,[],Date.parse(slots[1].start)).length,1)
})
test('DST gap never offers a nonexistent New York session', () => {
  const slots = availableSlots({...rules,bufferMinutes:0,timezone:'America/New_York',availability:[
    {weekday:0,startTime:'02:00',endTime:'03:30',enabled:true},
  ]},30,[],Date.parse('2026-03-07T14:00:00Z'))
  assert.deepEqual(slots.map(s=>s.start),['2026-03-08T07:00:00.000Z'])
})

test('Cashfree signature uses unmodified bytes and fails closed without a signature', async () => {
  const raw = Buffer.from('{"amount":99.00}')
  const timestamp = '1760000000000'
  const secret = crypto.randomUUID()
  const sig = createHmac('sha256',secret).update(timestamp).update(raw).digest('base64')
  assert.ok(validWebhook(raw,timestamp,sig,secret))
  assert.ok(!validWebhook(Buffer.from('{"amount":99}'),timestamp,sig,secret))
  assert.ok(!validWebhook(raw,timestamp,null,secret))
  assert.equal((await POST(new Request('https://example.invalid/',{method:'POST',body:raw}))).status,403)
  assert.ok(!validOrderId('../orders'))
})

const payment = {order_id:'BOOK-synthetic',payment_status:'SUCCESS',cf_payment_id:1,payment_currency:'INR',payment_amount:'99.00'}
test('gateway fixture must match amount, currency, status and order', () => {
  const paidPrice=9900
  assert.ok(matchesPayment(payment,payment.order_id,paidPrice,'INR'))
  for (const change of [{payment_amount:1},{payment_amount:'99.001'},{payment_currency:'USD'},{payment_status:'FAILED'},{order_id:'other'},{cf_payment_id:null}]) {
    assert.ok(!matchesPayment({...payment,...change},payment.order_id,paidPrice,'INR'))
  }
})

function bookingDb(row, winner=true) {
  const writes=[]
  return {writes, from(table) {
    let write
    const q = {
      select(){return q},eq(){return q},in(){return q},is(){return q},
      update(data){write=data;if(table==='hm_bookings')writes.push(data);return q},
      maybeSingle(){
        if (table==='hm_mentors') return {data:{name:'Mentor'}}
        if (write) return {data:winner ? {id:row.id}:null}
        return {data:{...row}}
      },
      // oxlint-disable-next-line unicorn/no-thenable -- mirrors PostgREST query builders in this fixture
      then(fn){ if(table==='hm_bookings')Object.assign(row,write);fn({error:null}) },
    }
    return q
  }}
}
const pending = {id:'local',status:'pending',price_cents:0,payment_status:'not_required',start_at:'2100-12-10T10:30:00Z'}
test('missing payment configuration fails before checkout', () => {
  delete process.env.CASHFREE_APP_ID
  assert.throws(paymentConfiguration,/configuration/)
})
test('concurrent finalizer losing its claim cannot create a room', async t => {
  process.env.CASHFREE_APP_ID='fixture'
  process.env.CASHFREE_SECRET_KEY='fixture'
  process.env.CASHFREE_ENVIRONMENT='sandbox'
  t.mock.method(globalThis,'fetch',async()=>Response.json([payment]))
  const db=bookingDb({...pending,status:'paid_pending_meeting',price_cents:9900,currency:'INR',payment_status:'completed',cashfree_payment_id:'1',payment_provider:'cashfree',cashfree_order_id:payment.order_id},false)
  await assert.rejects(finalize(db,'owner','local','test'),/processing/)
  assert.equal(db.writes.length,1)
})
test('unpaid and past reservations cannot be confirmed',async()=>{
  for(const change of [{price_cents:9900,payment_status:'pending'},{start_at:'2000-01-01T00:00:00Z'}]) {
    const db=bookingDb({...pending,...change})
    await assert.rejects(finalize(db,'owner','local','test'))
    assert.equal(db.writes.length,0)
  }
})
test('historical free reservations cannot create unpaid meetings', async () => {
  delete process.env.GOOGLE_CLIENT_ID
  const row={...pending}
  await assert.rejects(finalize(bookingDb(row),'owner','local','test'),/Unverified/)
  assert.equal(row.status,'pending')
  assert.equal(row.meet_claim,undefined)
})
test('duplicate settlement writes once and Meet failure keeps paid reservation recoverable', async t => {
  process.env.CASHFREE_APP_ID='fixture'
  process.env.CASHFREE_SECRET_KEY='fixture'
  process.env.CASHFREE_ENVIRONMENT='sandbox'
  delete process.env.GOOGLE_CLIENT_ID
  const network=t.mock.method(globalThis,'fetch',async () => Response.json([payment]))
  const row={...pending,payment_provider:'cashfree',cashfree_order_id:payment.order_id,price_cents:9900,currency:'INR',payment_status:'pending'}
  const db=bookingDb(row)
  await settleBooking(db,payment.order_id)
  await settleBooking(db,payment.order_id)
  assert.equal(db.writes.length,1)
  assert.equal(network.mock.callCount(),1)
  await assert.rejects(finalize(db,'owner','local','test'),/MISSING_CLIENT/)
  assert.equal(row.status,'paid_pending_meeting')
  assert.equal(row.payment_status,'completed')
  assert.equal(row.meet_claim,null)
})
test('pinned organizer cannot silently fall back to an unidentified grant',async()=>{
  const result=await resolveCentralMeetCredentials({from(){throw Error()}},{env:{
    GOOGLE_CLIENT_ID:'fixture',GOOGLE_CLIENT_SECRET:'fixture',GOOGLE_REFRESH_TOKEN:'fixture',
    GOOGLE_MEET_ORGANIZER_EMAIL:'owner@example.invalid',
  }})
  assert.equal(result.ok,false)
})
test('database errors stop a reservation before any privileged write',async()=>{
  const q={select(){return q},eq(){return q},is(){return q},maybeSingle(){return {error:Error('database offline')}}}
  await assert.rejects(reserve({from:()=>q},'owner',{mentorSlug:'fixture'},false),/database offline/)
})

test('raw-body webhook rejects missing or modified events and accepts duplicate non-success without side effects',async t=>{
  process.env.CASHFREE_WEBHOOK_SECRET=crypto.randomUUID()
  const network=t.mock.method(globalThis,'fetch',async()=>{throw Error('Unexpected external call')})
  const stamp=String(Date.now())
  const body=JSON.stringify({type:'PAYMENT_FAILED_WEBHOOK',data:{order:{order_id:'BOOK-fixture'}}})
  const headers={'x-webhook-timestamp':stamp,'x-webhook-signature':createHmac('sha256',process.env.CASHFREE_WEBHOOK_SECRET).update(stamp).update(body).digest('base64')}
  for(const [text,expected] of [[body+' ',403],[body,200],[body,200]]) {
    const response=await POST(new Request('https://example.invalid/',{method:'POST',headers,body:text}))
    assert.equal(response.status,expected)
  }
  assert.equal(network.mock.callCount(),0)
})

test('administrator review endpoint refuses a signed-in applicant before reading drafts', async t => {
  const {default:review}=await import('../api/admin-mentors.ts')
  process.env.SUPABASE_URL='https://evprwbxuwrmevnutrfpj.supabase.co'
  process.env.SUPABASE_SERVICE_ROLE_KEY='fixture'
  process.env.ADMIN_USER_IDS='admin-fixture'
  let queries=0,code
  t.mock.method(globalThis,'fetch',async url=>{
    if (String(url).includes('/auth/v1/user')) return Response.json({id:'applicant',user_metadata:{role:'admin'},app_metadata:{}})
    queries++
    return Response.json([])
  })
  await review({method:'GET',headers:{authorization:'Bearer fixture'}},{setHeader(){},status(c){code=c;return this},json(){}})
  assert.equal(code,403)
  assert.equal(queries,0)
})

test('OAuth callback preserves an existing grant when Google omits offline access',async t => {
  const {default:callback}=await import('../api/admin-meet-callback.ts')
  const {issueState,cookieName}=await import('../api/_meetState.ts')
  process.env.GOOGLE_CLIENT_ID='fixture'
  process.env.GOOGLE_CLIENT_SECRET='fixture'
  process.env.ADMIN_SECRET=crypto.randomUUID()
  process.env.GOOGLE_MEET_ORGANIZER_EMAIL='organizer@example.invalid'
  const {cookie,state}=issueState(process.env.ADMIN_SECRET)
  const requests=t.mock.method(globalThis,'fetch',async()=>Response.json({access_token:'fixture'}))
  let code
  await callback({method:'GET',cookies:{[cookieName]:cookie},query:{state,code:'fixture'}},{setHeader(){},status(c){code=c;return this},send(){}})
  assert.equal(code,400)
  assert.equal(requests.mock.callCount(),1)
})

test('administrator requires an authenticated AAL2 token and verified TOTP', async()=>{
  const {hasMfa}=await import('../api/_auth.ts')
  const token=aal=>'header.'+Buffer.from(JSON.stringify({aal})).toString('base64url')+'.signature'
  const verified={factors:[{factor_type:'totp',status:'verified'}]}
  assert.equal(hasMfa(token('aal1'),verified),false)
  assert.equal(hasMfa(token('aal2'),{factors:[]}),false)
  assert.equal(hasMfa(token('aal2'),verified),true)
  assert.equal(hasMfa('invalid',verified),false)
  assert.ok(isAdmin({id:'owner',app_metadata:{role:'super_admin'}}))
})

test('refund reconciliation checks currency, order, payment, status and duplicate IDs', async()=>{
  const {refundedCents}=await import('../api/_settle.ts')
  const row={cf_refund_id:1,order_id:'BOOK-a',cf_payment_id:12,refund_status:'SUCCESS',refund_amount:'49.50',refund_currency:'INR'}
  const total=rows=>refundedCents(rows,'BOOK-a','12')
  assert.equal(total([row,row]),4950)
  assert.equal(total([row,{...row,cf_refund_id:2}]),9900)
  assert.equal(total([{...row,refund_status:'PENDING'}]),0)
  for(const change of [{refund_currency:'USD'},{order_id:'BOOK-b'},{cf_payment_id:24},{refund_amount:-1}])
    assert.throws(()=>total([{...row,...change}]))
})

test('server refuses other projects and refuses live payment credentials on preview', async t=>{
  const {serverDb}=await import('../api/_auth.ts')
  const original={...process.env}
  t.after(()=>{process.env=original})
  process.env.SUPABASE_URL='https://wrong.invalid'
  process.env.SUPABASE_SERVICE_ROLE_KEY='fixture'
  assert.throws(()=>serverDb())
  process.env.VERCEL_ENV='preview'
  process.env.CASHFREE_ENVIRONMENT='production'
  process.env.CASHFREE_APP_ID='fixture'
  process.env.CASHFREE_SECRET_KEY='fixture'
  assert.throws(()=>paymentConfiguration())
})

test('minor units use decimal digits and reject non-currency inputs',async()=>{
  const {minorUnits}=await import('../api/_cashfree.ts')
  assert.equal(minorUnits('10.01'),1001)
  assert.equal(minorUnits(99),9900)
  assert.equal(minorUnits('12.1'),1210)
  for(const value of ['1.999','1e4',Infinity,null,{},'-7']) assert.equal(minorUnits(value),null)
})
test('outbox retries known failures only and stops at five attempts',async()=>{
  const {nextDelivery}=await import('../api/_operations.ts')
  assert.equal(nextDelivery(2,true),'queued')
  assert.equal(nextDelivery(5,true),'dead')
  assert.equal(nextDelivery(1,false),'uncertain')
})
test('health refuses a mismatched server before performing any network requests',async t=>{
  const {default:handler}=await import('../api/health.ts')
  const network=t.mock.method(globalThis,'fetch',()=>{throw Error()})
  const old=process.env.SUPABASE_URL
  process.env.SUPABASE_URL='https://invalid.example'
  try{
    let status,body
    await handler({method:'GET',query:{}},{setHeader(){},status(s){status=s;return this},json(value){body=value}})
    assert.equal(status,503)
    assert.equal(body.matched,false)
    assert.equal(network.mock.callCount(),0)
  } finally {process.env.SUPABASE_URL=old}
})

test('booking refund limits reject partial, excess and conflicting provider totals without a write',async t=>{
  const {reconcileRefund}=await import('../api/_settle.ts')
  process.env.VERCEL_ENV='preview'
  process.env.CASHFREE_ENVIRONMENT='sandbox'
  process.env.CASHFREE_APP_ID='fixture'
  process.env.CASHFREE_SECRET_KEY='fixture'
  const refund={cf_refund_id:1,order_id:'BOOK-refund',cf_payment_id:1,refund_status:'SUCCESS',refund_currency:'INR',refund_amount:'1.00'}
  let rows=[]
  t.mock.method(globalThis,'fetch',async()=>Response.json(rows))
  for(const sample of [[refund],[{...refund,refund_amount:'100.00'}],[refund,{...refund,refund_amount:'99.00'}]]) {
    rows=sample
    const db=bookingDb({id:'booking',payment_status:'completed',cashfree_payment_id:'1',price_cents:9900,currency:'INR',status:'confirmed'})
    await assert.rejects(reconcileRefund(db,'BOOK-refund'),/refund/i)
    assert.equal(db.writes.length,0)
  }
})
