import { useEffect, useState, type ReactNode } from 'react'
import { Navigate, useLocation, Link } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { supabase, getProductionRedirectUrl } from '@/lib/supabase'

export function Protected({children, admin=false}: {children: ReactNode; admin?:boolean}) {
  const {user,loading} = useAuth()
  const {pathname,search} = useLocation()
  if (loading) return <main className="min-h-screen pt-32 text-center">Checking session…</main>
  if (!user) return <Navigate replace to={'/login?next='+encodeURIComponent(pathname+search)} />
  return admin ? <AdminChallenge key={user.id}>{children}</AdminChallenge> : children
}

function AdminChallenge({children}: {children:ReactNode}) {
  const [access,setAccess] = useState<'checking'|'denied'|'enroll'|'verify'|'verified'>('checking')
  const [factor,setFactor] = useState('')
  const [qr,setQr] = useState('')
  const [code,setCode] = useState('')
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  useEffect(()=>{
    let live = true
    async function check() {
      const {data:{user}} = await supabase.auth.getUser()
      if (!user || !['admin','super_admin'].includes(user.app_metadata.role)) throw Error()
      const {data,error} = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
      if (error) throw error
      const totp = user.factors?.find(f=>f.factor_type==='totp' && f.status==='verified')
      if (!live) return
      setFactor(totp?.id || '')
      setAccess(!totp ? 'enroll' : data.currentLevel==='aal2' ? 'verified' : 'verify')
    }
    check().catch(()=>{ if(live) setAccess('denied') })
    return ()=>{live=false}
  },[])
  async function startEnroll(){
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const {data:{user}} = await supabase.auth.getUser()
      if (!user || !['admin','super_admin'].includes(user.app_metadata.role)) throw Error()
      const existing = user.factors?.find(f=>f.factor_type==='totp' && f.status==='verified')
      if (existing) {
        setFactor(existing.id)
        setAccess('verify')
        return
      }
      // Never remove another device's factor when enrollment is retried.
      const {data,error} = await supabase.auth.mfa.enroll({
        factorType:'totp', issuer:'Helpamart', friendlyName:'Helpamart '+crypto.randomUUID().slice(0,8),
      })
      if (error) throw error
      const image = data.totp.qr_code
      if (!image.startsWith('data:image/svg+xml;utf-8,')) throw Error()
      setQr('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(image.slice(image.indexOf(',')+1)))
      setFactor(data.id)
      setAccess('verify')
    } catch {
      setError('Could not start enrollment. Retry or contact the account administrator.')
    } finally { setBusy(false) }
  }
  async function verify(){
    if (busy) return
    if (!/^\d{6}$/.test(code)) { setError('Enter the 6-digit code from your authenticator app.'); return }
    setBusy(true)
    setError('')
    try {
      const {error} = await supabase.auth.mfa.challengeAndVerify({factorId:factor,code})
      if (error) throw error
      setQr('')
      const assurance = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
      const {data:{user}} = await supabase.auth.getUser()
      if (assurance.error || assurance.data.currentLevel !== 'aal2' || !user ||
          !['admin','super_admin'].includes(user.app_metadata.role) ||
          !user.factors?.some(f=>f.id===factor && f.factor_type==='totp' && f.status==='verified')) throw Error()
      setAccess('verified')
    } catch {
      setError('Verification failed. Check your code and device clock, then retry.')
    } finally { setCode(''); setBusy(false) }
  }
  if(access==='verified') return children
  return <main className="max-w-lg mx-auto px-6 py-32 min-h-screen">
    <h1 className="text-display-md mb-4">Administrator access</h1>
    {access==='checking' && 'Checking permissions…'}
    {access==='denied' && 'Unable to verify administrator permissions.'}
    {access==='enroll' && <button className="btn-ink" disabled={busy} onClick={()=>void startEnroll()}>Set up authenticator</button>}
    {access==='verify' && <>
      {qr && <><p>Scan this private code with your authenticator.</p><img alt="Authenticator enrollment QR code" className="w-52" src={qr}/></>}
      <form onSubmit={e=>{e.preventDefault();void verify()}}>
        <label className="field-label">Authenticator code<input className="field-input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} disabled={busy} onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,6))}/></label>
        <button className="btn-ink" type="submit" disabled={busy || !/^\d{6}$/.test(code)}>Verify code</button>
      </form>
    </>}
    <p role="alert">{error}</p>
  </main>
}

export default function AccountSecurity() {
  const {user, loading} = useAuth()
  const [email,setEmail] = useState('')
  const [password,setPassword] = useState('')
  const [busy,setBusy] = useState(false)
  const [message,setMessage] = useState('')
  const recovery = useLocation().pathname==='/recover'
  async function submit() {
    if (loading || busy) return
    setBusy(true)
    try {
      if (recovery && !user) {
        const {error} = await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:getProductionRedirectUrl('/recover')})
        if (error) throw error
        setMessage('If the account exists, check your inbox for a recovery link.')
      } else if (recovery) {
        const {error} = await supabase.auth.updateUser({password})
        if(error) throw error
        setPassword('')
        setMessage('Your password has been updated.')
      } else {
        const {error} = await supabase.auth.signInWithPassword({email:email.trim(),password})
        if(error) throw error
        setPassword('')
      }
    } catch { setMessage('Could not complete the request. Check your details or request a new link.') }
    finally {setBusy(false)}
  }
  if(!recovery && user) return <Navigate to="/dashboard" replace/>
  return <main className="max-w-lg mx-auto px-6 py-32 min-h-screen">
    <h1 className="text-display-md mb-6">{recovery?'Reset password':'Sign in with password'}</h1>
    <form className="space-y-4" onSubmit={e=>{e.preventDefault();void submit()}}>
      {!user && <label className="field-label">Email<input className="field-input" required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>}
      {(user || !recovery) && <label className="field-label">{recovery?'New password (12 or more characters)':'Password'}<input className="field-input" required minLength={recovery?12:1} type="password" autoComplete={recovery?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)}/></label>}
      <button className="btn-ink" disabled={busy || loading}>{recovery ? (user?'Save password':'Send recovery link') : 'Sign in'}</button>
      <p role="status">{message}</p><Link className="underline" to={recovery?'/login':'/recover'}>{recovery?'Back to sign in':'Forgot password?'}</Link>
    </form>
  </main>
}
