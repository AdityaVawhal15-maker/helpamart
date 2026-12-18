import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

export default function CredentialUpload({owner, onBusy}:{owner:string; onBusy:(busy:boolean)=>void}) {
  const [count,setCount]=useState(0)
  const [message,setMessage]=useState('')
  const [busy,setBusy]=useState(false)
  useEffect(()=>{
    let current=true
    supabase.storage.from('mentor-credentials').list(owner).then(({data,error})=>{
      if(!current) return
      if(error) setMessage('Could not check your previous uploads.')
      else setCount(data.length)
    })
    return ()=>{current=false}
  },[owner])
  async function upload(file:File){
    const ext = new Map([['image/jpeg','jpg'],['image/png','png'],['application/pdf','pdf']]).get(file.type)
    if(!ext || !file.size || file.size>5242880) return setMessage('Choose a JPG, PNG or PDF up to 5 MB.')
    setBusy(true)
    onBusy(true)
    try {
      const {error}=await supabase.storage.from('mentor-credentials').upload(owner+'/'+crypto.randomUUID()+'.'+ext,file,{upsert:false})
      if(error) throw error
      setCount(c=>c+1)
      setMessage('Credential uploaded privately.')
    } catch { setMessage('Upload failed. Retry before submitting.') }
    finally {setBusy(false);onBusy(false)}
  }
  return <div className="my-5 rounded-xl border border-warm-grey p-4 text-sm">
    <label>Professional credentials (optional, private to you and reviewers)
      <input className="block my-3 max-w-full" type="file" accept="application/pdf,image/jpeg,image/png" disabled={busy}
        onChange={e=>{const f=e.target.files?.[0]; if(f) void upload(f);e.target.value=''}}/>
    </label>
    <p role="status">{busy?'Uploading…':message} {count>0 && count+' on file'}</p>
  </div>
}
