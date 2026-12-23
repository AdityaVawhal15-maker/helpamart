import Operations from './Operations'
import { useEffect, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'
import { Link } from 'react-router-dom'

const transitions: Record<string,string[]> = {
  submitted:['start','approve','changes_requested','reject'], under_review:['approve','changes_requested','reject'],
  approved:['suspend'], suspended:['reactivate'],
}
type Application = { verification_state:string; id: string; updated_at: string; name: string; role: string; photo_url?: string; [key: string]: unknown }

async function reviewRequest(body?: object,offset=0,state="submitted") {
  const { data } = await supabase.auth.getSession()
  if (!data.session) throw Error('Sign in with an administrator account.')
  const response = await fetch('/api/admin-mentors?offset='+offset+'&state='+state, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + data.session.access_token, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  })
  const result = await response.json()
  if (!response.ok) throw Error(result.error)
  return result
}

export default function MentorReview() {
  const { loading, user } = useAuth()
  const [rows, setRows] = useState<Application[]>([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [notes,setNotes]=useState<Record<string,string>>({})
  const [docs,setDocs]=useState<Record<string,string[]>>({})
  const [filter,changeFilter]=useState("submitted")
  const [offset,setOffset]=useState(0)
  const [revision,refresh]=useState(0)
  useEffect(() => {
    let current = true
    setRows([])
    if (!loading) {
      setBusy(true)
      reviewRequest(undefined,offset,filter).then(data => { if (current) setRows(data.applications) })
        .catch(error => { if (current) setMessage(error.message) })
        .finally(() => { if (current) setBusy(false) })
    }
    return () => { current = false }
  }, [loading, user?.id,offset,revision,filter])
  async function decide(row: Application, decision: string) {
    setBusy(true)
    try {
      const result = await reviewRequest({ id: row.id, updatedAt: row.updated_at, decision, note:notes[row.id]?.trim() || null })
      if(decision==='documents'){
        setDocs({[row.id]:result.documents})
        setMessage(result.documents.length?'Private links expire in 60 seconds.':'No credentials uploaded.')
        return
      }
      setDocs({})
      setNotes(prev=>({...prev,[row.id]:''}))
      refresh(r=>r+1)
      setMessage('Decision saved.')
    } catch (error) {
      setMessage((error as Error).message)
    } finally { setBusy(false) }
  }
  return <main className="mx-auto min-h-screen max-w-3xl px-6 py-32">
    <Operations/>
    <div className="flex flex-wrap gap-5"><Link to="/admin/meet" className="underline">Google Meet setup</Link><Link to="/admin/careers" className="underline">Careers administration</Link></div>
    <h1 className="text-display-md font-display my-6">Mentor applications</h1>
    <select className="field-input" aria-label="Application status" value={filter} onChange={e=>{changeFilter(e.target.value);setOffset(0);setDocs({});setMessage('')}}>
      {['submitted','under_review','changes_requested','approved','rejected','suspended'].map(f=><option key={f} value={f}>{f.replaceAll('_',' ')}</option>)}
    </select>
    <p role="status">{busy || loading ? 'Loading…' : message || (!rows.length && 'No matching applications.')}</p>
    {rows.map(row => <article key={row.id} className="bg-white rounded-2xl p-6 my-6">
      <p className="text-xs break-all">{row.id}</p><h2 className="font-semibold">{row.name} · {row.role}</h2>
      {row.photo_url?.startsWith(import.meta.env.VITE_SUPABASE_URL + '/storage/v1/object/public/avatars/') &&
        <img src={row.photo_url} alt="" className="h-20 w-20 rounded-full" />}
      <dl className="my-4 text-sm">{Object.entries(row).filter(([key]) => !['id','updated_at','photo_url','name','role'].includes(key)).map(([key,value]) =>
        <div key={key} className="mb-3"><dt className="font-semibold capitalize">{key.replaceAll('_',' ')}</dt>
          <dd className="whitespace-pre-wrap break-words">{typeof value === 'string' ? value : JSON.stringify(value,null,2)}</dd></div>)}</dl>
      <label>Internal note<textarea className="block border rounded-xl w-full my-3 p-2" maxLength={3000} value={notes[row.id]||''}
        onChange={e=>setNotes({...notes,[row.id]:e.target.value})}/></label>
      <div className="flex gap-3 flex-wrap">
        {[...(transitions[row.verification_state]||[]),'note','documents'].map(action=>
          <button key={action} disabled={busy || (action==='note' && !notes[row.id]?.trim())}
            onClick={()=>decide(row,action)} className="btn-outline capitalize">
            {action==='approve'?'Approve and publish':action==='note'?'Save note':action==='documents'?'View credentials':action.replaceAll('_',' ')}
          </button>)}
        {docs[row.id]?.map((url,i)=><a key={i} href={url} target="_blank" rel="noreferrer" className="underline">Credential {i+1}</a>)}
      </div>
    </article>)}
    <button className="btn-outline" disabled={busy || offset===0} onClick={()=>setOffset(offset-25)}>Previous</button>
    <button className="btn-outline" disabled={busy || rows.length<25} onClick={()=>setOffset(offset+25)}>Next</button>
    <button className="btn-outline mt-6"  onClick={() => location.reload()}>Refresh applications</button>
  </main>
}
