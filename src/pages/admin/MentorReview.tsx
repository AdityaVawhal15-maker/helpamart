import { useEffect, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'
import { Link } from 'react-router-dom'

type Application = { id: string; updated_at: string; name: string; role: string; photo_url?: string; [key: string]: unknown }

async function reviewRequest(body?: object) {
  const { data } = await supabase.auth.getSession()
  if (!data.session) throw Error('Sign in with an administrator account.')
  const response = await fetch('/api/admin-mentors', {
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
  useEffect(() => {
    let current = true
    setRows([])
    if (!loading) {
      setBusy(true)
      reviewRequest().then(data => { if (current) setRows(data.applications) })
        .catch(error => { if (current) setMessage(error.message) })
        .finally(() => { if (current) setBusy(false) })
    }
    return () => { current = false }
  }, [loading, user?.id])
  async function decide(row: Application, decision: string) {
    setBusy(true)
    try {
      await reviewRequest({ id: row.id, updatedAt: row.updated_at, decision })
      setRows(old => old.filter(r => r.id !== row.id))
      setMessage('Decision saved.')
    } catch (error) {
      setMessage((error as Error).message)
    } finally { setBusy(false) }
  }
  return <main className="mx-auto min-h-screen max-w-3xl px-6 py-32">
    <Link to="/admin/meet" className="underline">Google Meet setup</Link>
    <h1 className="text-display-md font-display my-6">Mentor applications</h1>
    <p role="status">{busy || loading ? 'Loading…' : message || (!rows.length && 'No applications awaiting review.')}</p>
    {rows.map(row => <article key={row.id} className="bg-white rounded-2xl p-6 my-6">
      <h2 className="font-semibold">{row.name} · {row.role}</h2>
      {row.photo_url?.startsWith(import.meta.env.VITE_SUPABASE_URL + '/storage/v1/object/public/avatars/') &&
        <img src={row.photo_url} alt="" className="h-20 w-20 rounded-full" />}
      <dl className="my-4 text-sm">{Object.entries(row).filter(([key]) => !['id','updated_at','photo_url','name','role'].includes(key)).map(([key,value]) =>
        <div key={key} className="mb-3"><dt className="font-semibold capitalize">{key.replaceAll('_',' ')}</dt>
          <dd className="whitespace-pre-wrap break-words">{typeof value === 'string' ? value : JSON.stringify(value,null,2)}</dd></div>)}</dl>
      <div className="flex gap-3 flex-wrap">
        <button disabled={busy} onClick={() => decide(row,'approve')} className="btn-ink">Approve and publish</button>
        <button disabled={busy} onClick={() => decide(row,'return')} className="btn-outline">Return to draft</button>
      </div>
    </article>)}
    <button className="btn-outline mt-6" onClick={() => location.reload()}>Refresh applications</button>
  </main>
}
