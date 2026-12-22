// Optional interactive smoke fixture. No external APIs, accounts, payments or email.
import { createServer } from 'vite'
import { availableSlots } from '../src/lib/slots.ts'
const base = 'http://127.0.0.1:5198'
process.env.VITE_SUPABASE_URL = base
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'local-fixture'
const user = { id: crypto.randomUUID(), email: 'fixture@example.invalid', app_metadata: {},
  user_metadata: { name: 'Test Applicant' }, role: 'authenticated', aud: 'authenticated' }
const profile = { full_name: user.user_metadata.name, ui_language: 'en', student_lang_primary: 'hi' }
let draft
const availability = Array.from({length:7}, (_,weekday) => ({ weekday, enabled:true, startTime:'10:00', endTime:'13:00' }))
const sample = { id: crypto.randomUUID(), user_id: crypto.randomUUID(), slug:'fixture', name:'Fixture Mentor',
  status:'published', timezone:'Asia/Kolkata', role:'Local preview', company:'Synthetic', languages:['English','Hindi'],
  services:[{ title: 'Local test session', durationMinutes:30, currency:'INR', priceCents:9900 }], availability }
const server = await createServer({server:{host:'127.0.0.1',port:5198,strictPort:true}, plugins: [{
  name:'local-fixture',
  configureServer(server) {
    server.middlewares.use(async (req,res,next) => {
      const { pathname, searchParams } = new URL(req.url,base)
      if (!/^\/(api|rest|auth|storage)\//.test(pathname)) return next()
      res.setHeader('Content-Type','application/json')
      const send = (data, status=200) => { res.statusCode=status; res.end(JSON.stringify(data)) }
      let raw=''
      for await (const chunk of req) raw+=chunk
      const one = req.headers.accept?.includes('vnd.pgrst.object')
      const rows = data => send(one ? data : data ? [data] : [])
      if (pathname === '/auth/v1/otp') {
        if(JSON.parse(raw).create_user) draft=undefined
        return send({})
      }
      if (pathname === '/auth/v1/verify') return send({user, token_type:'bearer', expires_in:3600,
        access_token: 'local-fixture',refresh_token:'local-fixture'})
      if (pathname === '/auth/v1/recover') return send({})
      if (pathname === '/auth/v1/user') return send(user)
      if (pathname === '/rest/v1/rpc/record_mentor_profile_view') return send([{success:true}])
      if (pathname === '/rest/v1/rpc/my_helpamart_profile') return rows(profile)
      if (pathname === '/rest/v1/hm_profiles') {
        if (req.method==='PATCH') Object.assign(profile,JSON.parse(raw))
        return rows(profile)
      }
      if (pathname === '/rest/v1/hm_mentors') {
        if (req.method==='GET') return rows(searchParams.has('user_id') ? draft : sample)
        const changes=JSON.parse(raw)
        if (req.method==='POST' && draft) return send({code:'23505'},409)
        draft={id:crypto.randomUUID(),status:'draft',...draft,...changes,verification_state:changes.review_requested_at?'submitted':'draft'}
        console.log('Saved fields',Object.keys(changes), 'review',!!draft.review_requested_at, 'language entries', draft.language_details?.length)
        return rows(draft)
      }
      if (pathname === '/api/book' && req.method==='GET') return send({isFirstSession:true,priceCents:0,
        slots:availableSlots({availability,timezone:sample.timezone,minNoticeHours:0,advanceDays:15,bufferMinutes:15,maxBookingsPerDay:4},30)})
      if (pathname.startsWith('/api/') || pathname.startsWith('/storage/')) return send({error:'Unavailable in local fixture'},503)
      return send([])
    })
  }
}]})
await server.listen()
server.printUrls()
