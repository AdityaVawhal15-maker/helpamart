import {useState,useEffect} from 'react'
import {supabase} from '@/lib/supabase'

const sections=['overview','users','bookings','payments','refunds','community','udaan','notifications','audit','operations']
type Row=Record<string,unknown>&{id:string}

export default function Operations(){
  const [view,select]=useState('overview')
  const [offset,page]=useState(0)
  const [pending,setPending]=useState(true)
  const [enabled,setEnabled]=useState(false)
  const [message,notice]=useState('')
  const [rows,show]=useState<Row[]>([])
  const [counts,stats]=useState<Record<string,number>>({})
  const [epoch,refresh]=useState(0)
  async function request(body?:object){
    const session=(await supabase.auth.getSession()).data.session
    if(!session) throw Error()
    const r=await fetch('/api/admin-mentors?view='+view+'&offset='+offset,{
      method:body?'POST':'GET',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined})
    if(!r.ok) throw Error()
    return r.json()
  }
  useEffect(()=>{
    let live=true
    setPending(true);notice('');show([]);stats({})
    request().then(data=>{
      if(live){show(data.rows||[]);stats(data.counts||{});setEnabled(data.enabled)}
    }).catch(()=>{if(live) notice('This view is unavailable. Check authorization and database readiness.')})
      .finally(()=>{if(live)setPending(false)})
    return ()=>{live=false}
  },[view,offset,epoch])
  async function change(row:Row,action:string){
    const value=action==='notify'?window.prompt('In-app message') : action==='udaan.assign'?window.prompt('Approved mentor ID'):''
    if(value===null || !window.confirm('Apply '+action+' to '+row.id+'?')) return
    setPending(true)
    try {await request({subject:row.id,action,value});refresh(v=>v+1)}
    catch {notice('Change could not be confirmed. Refresh before retrying.');setPending(false)}
  }
  function actions(row:Row){
    if(!enabled)return []
    if(view==='users')return ['notify']
    if(view==='community' && row.state==='open')return ['hidden','dismissed']
    if(view==='bookings' && row.status==='confirmed')return ['booking.cancel']
    if(view==='udaan' && row.enrollment_status==='active')return ['udaan.assign','udaan.complete']
    if(view==='notifications' && row.state==='dead')return ['delivery.retry']
    return []
  }
  return <section className="mb-12">
    <h1 className="text-display-md font-display my-6">Admin Dashboard</h1>
    <div className="flex flex-wrap gap-2">{sections.map(label=><button key={label} disabled={pending}
      aria-pressed={label===view} className={'capitalize '+(label===view?'btn-ink':'btn-outline')}
      onClick={()=>{select(label);page(0)}}>{label}</button>)}</div>
    <p className="text-sm my-4" role="status">{pending?'Loading…':message || (!enabled?'Advanced workflows await database activation.':'')}</p>
    <div className="grid grid-cols-2 gap-3">{Object.entries(counts).map(([name,n])=>
      <div key={name} className="rounded-xl bg-white p-4 capitalize">{name.replaceAll('_',' ')}<strong className="block text-xl">{n}</strong></div>)}</div>
    {view==='refunds' && <p>Includes cancelled paid bookings awaiting refund review. No funds move here.</p>}
    {rows.map(row=><article className="my-3 rounded-2xl bg-white p-4 text-sm break-words" key={row.id}>
      {Object.entries(row).map(([key,v])=><div key={key}><strong className="capitalize">{key.replaceAll('_',' ')} </strong>
        {v===null?'—':typeof v==='object'?JSON.stringify(v):String(v)}</div>)}
      {actions(row).map(action=><button key={action} className="btn-outline mt-3 mr-2 capitalize" disabled={pending}
        onClick={()=>change(row,action)}>{action.replace('.',' ')}</button>)}
    </article>)}
    {view!=='overview' && <div className="flex flex-wrap gap-3">
      <button className="btn-outline" disabled={pending||offset===0} onClick={()=>page(offset-20)}>Previous</button>
      <button className="btn-outline" disabled={pending||rows.length!==20} onClick={()=>page(offset+20)}>Next</button>
    </div>}
  </section>
}
