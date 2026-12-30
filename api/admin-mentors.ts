import {dashboard} from './_dashboard.js'
import {handleAdminCareers} from './_adminCareers.js'
import {handleConciergeGet, handleConciergePost} from './_concierge.js'
import {dispatchMentorNotification, type MentorEmailKind} from './_mentorEmails.js'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { authorize } from './_auth.js'

const actions = ['start','approve','changes_requested','reject','suspend','reactivate','note','archive','restore']
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!['GET', 'POST'].includes(req.method ?? '')) return res.status(405).end()
  const auth = await authorize(req, res, true)
  if (!auth) return
  const { db, user } = auth
  try {
    if(req.query?.view==='careers') return await handleAdminCareers(db,user.id,req,res)
    if(req.query?.view==='concierge' || req.query?.view==='concierge-detail') return await handleConciergeGet(db,user.id,req,res)
    if(req.method==='POST' && typeof req.body?.conciergeAction==='string') return await handleConciergePost(db,user.id,req,res)
    if(req.query?.view) return await dashboard(db,user.id,req,res)
    if (req.method === 'GET') {
      const offset = Number(req.query?.offset || 0)
      if (!Number.isSafeInteger(offset) || offset < 0) return res.status(400).end()
      const state=String(req.query?.state || 'submitted')
      if(!['submitted','under_review','approved','changes_requested','rejected','suspended'].includes(state)) return res.status(400).end()
      const { data, error } = await db.from('hm_mentors')
        .select('id,user_id,slug,name,role,company,location,intro,about,skills,categories,education,companies,linkedin_url,website_url,years_experience,language_details,services,availability,timezone,review_requested_at,updated_at,photo_url,verification_state,status,archived_at,history:hm_review_history(actor_id,action,note,previous_state,next_state,created_at)')
        .eq('verification_state',state).neq('user_id', user.id)
        .order('review_requested_at',{nullsFirst:false}).order('id').range(offset,offset+24)
      if (error) throw error
      return res.json({ applications: data })
    }
    const { id, updatedAt, decision, note=null } = req.body ?? {}
    if (typeof id !== 'string' || typeof updatedAt !== 'string') return res.status(400).end()
    if (decision==='documents') {
      const {data:app,error} = await db.from('hm_mentors').select('user_id,verification_state')
        .eq('id',id).eq('updated_at',updatedAt).neq('user_id',user.id).neq('verification_state','draft').single()
      if(error) throw error
      const bucket = db.storage.from('mentor-credentials')
      const files = await bucket.list(app.user_id,{limit:101})
      if(files.error || files.data.length>100) throw Error()
      const paths = files.data.map(f=>app.user_id+'/'+f.name)
      if(!paths.length) return res.json({documents:[]})
      const audit = await db.from('hm_review_history').insert({mentor_id:id,actor_id:user.id,action:'view_documents',
        previous_state:app.verification_state,next_state:app.verification_state})
      if(audit.error) throw audit.error
      const urls = await bucket.createSignedUrls(paths,60,{download:true})
      if(urls.error || urls.data.some(f=>f.error)) throw Error()
      return res.json({documents:urls.data.map(f=>f.signedUrl)})
    }
    if (!actions.includes(decision) || (note!==null && (typeof note!=='string' || note.length>3000))) {
      return res.status(400).json({ error:'Invalid decision.' })
    }
    if (decision === 'archive' || decision === 'restore') {
      const rpcName = decision === 'archive' ? 'hm_archive_mentor' : 'hm_restore_mentor'
      const { data: ok, error: archErr } = await db.rpc(rpcName, { p_mentor_id: id, p_actor: user.id, p_reason: note })
      if (archErr) {
        console.error(`[ADMIN] ${rpcName} failed code=${archErr.code || 'n/a'}`)
        if (archErr.code === '42501') {
          return res.status(403).json({ error: 'Cannot archive or restore your own mentor profile, or administrator MFA verification is incomplete.' })
        }
        if (archErr.code === 'PGRST202' || archErr.code === '42883') {
          return res.status(503).json({ error: 'Archive/restore RPC is missing from the database schema.' })
        }
        return res.status(503).json({ error: 'Could not update mentor profile status. Refresh and verify before retrying.' })
      }
      if (!ok) return res.status(409).json({ error: 'Mentor profile state could not be updated. It may already be archived or restored.' })
      return res.json({ saved: true, notificationStatus: 'in_app_only' })
    }
    const {data,error} = await db.rpc('hm_review',{application:id,revision:updatedAt,actor:user.id,decision,memo:note})
    if (error) throw error
    if (!data) return res.status(409).json({error:'Invalid transition or application changed. Refresh and review again.'})

    // Non-blocking transactional notification dispatch (decision is never rolled back on SMTP failure).
    let notificationStatus: string | null = null
    const kindMap: Record<string, MentorEmailKind> = {
      approve: 'mentor_approved',
      changes_requested: 'mentor_changes_requested',
      reject: 'mentor_rejected',
      suspend: 'mentor_suspended',
      reactivate: 'mentor_reinstated',
    }
    const emailKind = kindMap[decision]
    if (emailKind) {
      try {
        const { data: mentorRow } = await db
          .from('hm_mentors')
          .select('id,user_id,name,slug')
          .eq('id', id)
          .maybeSingle()
        const mentorUserId = mentorRow?.user_id
        let mentorEmail: string | null = null
        if (mentorUserId) {
          const { data: prof } = await db.from('hm_profiles').select('email').eq('id', mentorUserId).maybeSingle()
          mentorEmail = prof?.email || null
        }
        const dispatch = await dispatchMentorNotification({
          db,
          payload: {
            kind: emailKind,
            mentorId: id,
            mentorName: mentorRow?.name || 'Mentor',
            mentorEmail,
            mentorSlug: mentorRow?.slug || null,
            reason: note || null,
            revisionId: updatedAt,
          },
        })
        notificationStatus = dispatch.status
      } catch {
        notificationStatus = 'failed'
      }
    }
    return res.json({saved:true, notificationStatus})
  } catch {
    return res.status(503).json({error:'Review service unavailable. Refresh to verify before retrying.'})
  }
}
