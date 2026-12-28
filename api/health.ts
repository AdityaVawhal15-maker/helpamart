import type {VercelRequest,VercelResponse} from '@vercel/node'
import {timingSafeEqual} from 'node:crypto'
import {serverDb} from './_auth.js'
import {processJobs} from './_operations.js'
import {processEmailQueue, resolveEmailProvider} from './_emailService.js'
import {handleContactEnquiry, handlePublicCareers} from './_careers.js'
import {handlePublicCourses} from './_courses.js'
import {handleAssistedOnboardingRequest, handleMentorInviteClaim} from './_invites.js'
import {handleMentorStudio} from './_studio.js'
import {handleStudentWorkspace} from './_student.js'
import {handleResendWebhook} from './_resendWebhook.js'
import {resolvePaymentsMode} from './_cashfree.js'

export default async function handler(req:VercelRequest,res:VercelResponse) {
  const route=typeof req.query?.route==='string'?req.query.route:''
  if(route==='careers') return await handlePublicCareers(req,res)
  if(route==='contact') return await handleContactEnquiry(req,res)
  if(route==='courses') return await handlePublicCourses(req,res)
  if(route==='assisted') return await handleAssistedOnboardingRequest(req,res)
  if(route==='invites') return await handleMentorInviteClaim(req,res)
  if(route==='studio') return await handleMentorStudio(req,res)
  if(route==='student') return await handleStudentWorkspace(req,res)
  if(route==='resend-webhook') return await handleResendWebhook(req,res)
  res.setHeader('Cache-Control','no-store')
  const requestId=crypto.randomUUID()
  const url='https://evprwbxuwrmevnutrfpj.supabase.co'
  const matched=process.env.SUPABASE_URL===url && process.env.VITE_SUPABASE_URL===url
  const operations=process.env.HELPAMART_OPERATIONS==='enabled'
  const emailProvider=resolveEmailProvider(process.env)
  const paymentsMode=resolvePaymentsMode(process.env)
  const releaseSha=process.env.VERCEL_GIT_COMMIT_SHA?.trim().slice(0,7)||null
  const releaseEnv=process.env.VERCEL_ENV||null
  const summary={requestId,project:matched?'evprwbxuwrmevnutrfpj':null,matched,operations,emailProvider,paymentsMode,paymentsAvailable:paymentsMode!=='disabled',releaseSha,releaseEnv,publicSchema:false,serverSchema:false}
  if(req.method!=='GET') return res.status(405).end()
  try{
    if(!matched || !process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_')) throw Error()
    if(req.query.worker==='1'){
      const secret=process.env.CRON_SECRET?.trim()
      const expected=Buffer.from('Bearer '+secret)
      const received=Buffer.from(req.headers.authorization || '')
      if(!operations || !secret || secret.length<32 || received.length!==expected.length || !timingSafeEqual(expected,received)) return res.status(403).end()
      const db=serverDb()
      const opsResult=await processJobs(db)
      const emailQueue=await processEmailQueue(db)
      return res.json({ok:true,...opsResult,emailQueue})
    }
    const publicCheck=await fetch(url+'/rest/v1/hm_mentors?select=id,verification_state,language_details&limit=0',{
      headers:{apikey:process.env.VITE_SUPABASE_PUBLISHABLE_KEY},redirect:'error',signal:AbortSignal.timeout(5000)})
    const rows:unknown=await publicCheck.json()
    summary.publicSchema=publicCheck.ok && Array.isArray(rows) && rows.length===0
    const result=await serverDb().rpc(operations?'hm_operations_ready':'helpamart_release_ready')
    summary.serverSchema=!result.error && result.data===true
    if(!summary.publicSchema || !summary.serverSchema) throw Error()
    return res.json(summary)
  } catch {
    console.warn('[HEALTH]',{requestId,matched,operations})
    return res.status(503).json(summary)
  }
}
