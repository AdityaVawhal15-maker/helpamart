import type {SupabaseClient} from '@supabase/supabase-js'
import type {VercelRequest,VercelResponse} from '@vercel/node'

const views: Record<string,[string,string,string,boolean?]>={
  users:['hm_profiles','id,full_name,updated_at','updated_at'],
  bookings:['hm_bookings','id,service_title,status,start_at,end_at,payment_status','start_at'],
  payments:['hm_bookings','id,price_cents,currency,payment_status,paid_at,cashfree_order_id','created_at'],
  refunds:['hm_bookings','id,price_cents,currency,payment_status,status,cashfree_order_id','updated_at'],
  community:['hm_moderation','id,reason,state,created_at,post:hm_community_posts(title,body),reply:hm_community_replies(body)','created_at',true],
  udaan:['hm_udaan_enrollments','id,journey,payment_status,amount_cents,enrollment_status,mentor_id,ends_at','created_at'],
  notifications:['hm_deliveries','id,state,attempts,due_at,event:hm_events(kind)','updated_at',true],
  audit:['hm_review_history','id,mentor_id,actor_id,action,previous_state,next_state,note,created_at','created_at'],
  operations:['hm_events','id,kind,actor_id,subject_id,details,created_at','created_at',true],
}
export async function dashboard(db:SupabaseClient,userId:string,req:VercelRequest,res:VercelResponse){
  const enabled=process.env.HELPAMART_OPERATIONS==='enabled'
  if(req.method==='POST'){
    const {action,subject,value=''}=req.body||{}
    if(!enabled || typeof subject!=='string' || !/^[a-f0-9-]{36}$/.test(subject) ||
      typeof value!=='string' || value.length>400 || !['notify','udaan.assign','udaan.complete','booking.cancel','delivery.retry','hidden','dismissed'].includes(action)) return res.status(400).json({error:'Action unavailable.'})
    const result=['hidden','dismissed'].includes(action)?
      await db.rpc('hm_moderate',{report:subject,actor:userId,decision:action}):
      await db.rpc('hm_manage',{subject,actor:userId,action,value})
    if(result.error || !result.data) return res.status(409).json({error:'Action declined. Refresh the current record.'})
    return res.json({saved:true})
  }
  const view=String(req.query.view)
  if(view==='overview'){
    const counts=await Promise.all(['hm_profiles','hm_mentors','hm_bookings','hm_udaan_enrollments'].map(async table=>{
      const result=await db.from(table).select('id',{count:'exact',head:true})
      if(result.error) throw result.error
      return [table.slice(3),result.count]
    }))
    return res.json({counts:Object.fromEntries(counts),enabled})
  }
  const offset=Number(req.query.offset||0)
  if(!Object.hasOwn(views,view) || !Number.isSafeInteger(offset) || offset<0 || offset>100000) return res.status(400).end()
  const [table,fields,order,advanced]=views[view]
  if(advanced && !enabled) return res.status(503).json({error:'Operations migration pending.'})
  let query=db.from(table).select(fields).order(order,{ascending:false}).order('id').range(offset,offset+19)
  if(view==='payments') query=query.gt('price_cents',0)
  if(view==='refunds') query=query.or('payment_status.eq.refunded,and(status.eq.cancelled,payment_status.eq.completed)')
  const result=await query
  if(result.error) throw result.error
  return res.json({rows:result.data,enabled})
}
