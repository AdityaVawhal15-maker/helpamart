// Default to public projections. Use the privileged key only after validating the production target.
const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = process.env
if (!key || !url || !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)) throw Error('Missing public Supabase configuration')
if (process.env.SUPABASE_URL && process.env.SUPABASE_URL !== url) throw Error('Supabase project mismatch')
const release = process.env.VERCEL_ENV === 'production' || process.argv.includes('--production')
if (release && (url !== 'https://hespppkftlslbcsizyur.supabase.co' || url !== process.env.SUPABASE_URL)) throw Error('Invalid project')
const apikey = release ? process.env.SUPABASE_SERVICE_ROLE_KEY : key
if (!apikey) throw Error('Database access unavailable')
const tables = {
  mentors: 'id,user_id,slug,name,role,company,location,intro,about,photo_url,languages,categories,skills,education,companies,achievements,years_experience,linkedin_url,website_url,timezone,status,buffer_minutes,advance_days,min_notice_hours,max_bookings_per_day,services,availability,starting_price_cents,availability_preview,published_at,created_at,updated_at,profile_view_count',
  profiles: 'id,full_name,avatar_url' + (release ? ',email' : ''),
  bookings: 'id,mentor_id,mentee_id,service_id,service_title,mentor_email,student_email,start_at,end_at,timezone,status,payment_status,price_cents,currency,meet_link,created_at,updated_at,idempotency_key,cashfree_order_id,payment_provider,paid_at,completed_at',
  notifications: 'id,user_id,title,message,link,read,created_at,updated_at',
  community_posts: 'id,created_at', community_replies: 'id,created_at', community_likes: 'post_id,user_id',
  udaan_enrollments: 'id,amount_cents,cashfree_order_id,payment_status,enrollment_status',
  ...(release ? {
    google_service_connections:'key,provider,account_email,status,refresh_token,access_token,expiry,updated_at',
    profile_views:'id,visitor_id,visitor_avatar_url,visitor_name,mentor_id,viewed_at',
  } : {}),
}
for (const [table, fields] of [...Object.entries(tables), ['bookings','meet_space_name'], ['mentors','language_details'], ['profiles','student_lang_primary'], ['profiles','student_lang_additional'], ['profiles','ui_language'], ['bookings','session_language'], ['mentors','review_requested_at'], ['bookings','meet_claim'], ['bookings','meet_claimed_at']]) {
  const result = await fetch(url+'/rest/v1/'+table+'?select='+fields+'&limit=0', {
    headers: {apikey, ...(release && apikey.startsWith('eyJ') ? { Authorization:'Bearer '+apikey } : {})}, redirect:'error', signal:AbortSignal.timeout(8000),
  })
  const body = await result.json()
  const field = fields.includes(',') ? 'base projection' : fields
  console.log(table,field,result.status,body.code ?? '',body.code === '42703' ? body.message?.match(/column [\w.]+/)?.[0] : '')
  if (!result.ok || !Array.isArray(body) || body.length) process.exitCode=1
}
