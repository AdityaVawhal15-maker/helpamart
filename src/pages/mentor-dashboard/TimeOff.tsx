import {useEffect,useState} from 'react'
import {supabase} from '@/lib/supabase'
import {useToast} from '@/components/ui/Toast'

type Block={id:string;starts_at:string;ends_at:string}
export default function TimeOff({mentor}:{mentor:string}){
  const [blocks,setBlocks]=useState<Block[]>([])
  const [revision,reload]=useState(0)
  const {toast}=useToast()
  useEffect(()=>{
    let live=true
    supabase.from('hm_exceptions').select('id,starts_at,ends_at').eq('mentor_id',mentor)
      .gt('ends_at',new Date().toISOString()).order('starts_at').limit(50).then(({data,error})=>{
        if(!live)return
        if(error) toast('Unable to load time off.','error')
        else setBlocks(data)
      })
    return ()=>{live=false}
  },[mentor,revision])
  async function update(form:FormData|string){
    const table=supabase.from('hm_exceptions')
    const {error}=typeof form==='string' ? await table.delete().eq('id',form).eq('mentor_id',mentor).select('id').single()
      : await table.insert({mentor_id:mentor,starts_at:new Date(String(form.get('start'))).toISOString(),
          ends_at:new Date(String(form.get('end'))).toISOString()}).select('id').single()
    if(error)toast('Check the time range and any existing reservations.','error')
    else reload(n=>n+1)
  }
  return <section className="bg-white p-6 mt-5 rounded-2xl">
    <h2 className="font-semibold">Time off</h2>
    <p>Times use this device’s timezone ({Intl.DateTimeFormat().resolvedOptions().timeZone}).</p>
    <form className="my-3 space-y-3" onSubmit={e=>{e.preventDefault();void update(new FormData(e.currentTarget))}}>
      <label>Start<input className="field-input" type="datetime-local" required name="start"/></label>
      <label>End<input className="field-input" type="datetime-local" required name="end"/></label>
      <button className="btn-outline">Block time</button>
    </form>
    {blocks.map(b=><p key={b.id}>{new Date(b.starts_at).toLocaleString()} – {new Date(b.ends_at).toLocaleString()}
      <button className="ml-2 underline" onClick={()=>update(b.id)}>Remove</button></p>)}
  </section>
}
