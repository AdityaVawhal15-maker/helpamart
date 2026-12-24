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
  const { logout } = useAuth()
  const [access,setAccess] = useState<'checking'|'denied'|'enroll'|'verify'|'verified'>('checking')
  const [factor,setFactor] = useState('')
  const [qr,setQr] = useState('')
  const [manualKey,setManualKey] = useState('')
  const [copiedKey,setCopiedKey] = useState(false)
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
      setManualKey(data.totp.secret || '')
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
      setManualKey('')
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
  async function copyManualKey() {
    if (!manualKey) return
    try {
      await navigator.clipboard.writeText(manualKey)
      setCopiedKey(true)
      setTimeout(() => setCopiedKey(false), 2000)
    } catch {
      setCopiedKey(false)
    }
  }
  if(access==='verified') return children
  return (
    <main className="min-h-screen bg-ivory flex items-center justify-center px-5 py-24">
      <div className="w-full max-w-md bg-white border border-warm-grey rounded-3xl p-8 sm:p-10 shadow-[var(--shadow-soft)] space-y-6">
        <div className="flex flex-col items-center text-center gap-3">
          <img
            src="/brand/helpamart-monogram.svg"
            alt="Helpamart"
            width={40}
            height={39}
            className="h-10 w-auto"
          />
          <span className="inline-flex items-center rounded-full bg-lavender px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink">
            Security Verification
          </span>
          <h1 className="text-display-md text-ink">Administrator access</h1>
        </div>

        {access==='checking' && (
          <div className="py-6 text-center space-y-3" role="status" aria-live="polite">
            <div className="w-7 h-7 rounded-full border-2 border-ink border-t-transparent animate-spin mx-auto" />
            <p className="text-sm text-secondary">Checking permissions…</p>
          </div>
        )}

        {access==='denied' && (
          <div className="space-y-4 text-center" role="alert">
            <p className="text-sm font-medium text-ink">Unable to verify administrator permissions.</p>
            <p className="text-xs text-secondary leading-relaxed">
              This workspace requires a verified owner administrator account with authenticator MFA enabled.
            </p>
            <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
              <button
                type="button"
                className="btn-outline"
                onClick={() => { void logout() }}
              >
                Switch account
              </button>
              <Link to="/" className="btn-ink">
                Return home
              </Link>
            </div>
          </div>
        )}

        {access==='enroll' && (
          <div className="space-y-4 text-center">
            <p className="text-sm text-secondary leading-relaxed">
              Protect the Helpamart Admin Command Center by enrolling a TOTP authenticator app such as Google Authenticator or Microsoft Authenticator.
            </p>
            <button className="btn-ink w-full justify-center" disabled={busy} onClick={()=>void startEnroll()}>
              {busy ? 'Generating setup code…' : 'Set up authenticator'}
            </button>
          </div>
        )}

        {access==='verify' && (
          <div className="space-y-5">
            {qr ? (
              <div className="space-y-4 text-center">
                <p className="text-sm text-secondary">
                  Scan this private QR code with Google Authenticator or Microsoft Authenticator, then enter the 6-digit code below.
                </p>
                <div className="inline-flex p-3 bg-white border border-warm-grey rounded-2xl mx-auto">
                  <img alt="Authenticator enrollment QR code" className="w-48 h-48" src={qr}/>
                </div>
                {manualKey && (
                  <div className="bg-ivory border border-warm-grey rounded-xl p-3 text-left">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary mb-1">Manual setup key</p>
                    <div className="flex items-center justify-between gap-2">
                      <code className="text-xs font-mono text-ink break-all">{manualKey}</code>
                      <button
                        type="button"
                        onClick={() => void copyManualKey()}
                        className="text-xs font-semibold text-ink underline underline-offset-2 shrink-0"
                      >
                        {copiedKey ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-secondary text-center">
                Enter the current 6-digit code from your authenticator app to unlock this session.
              </p>
            )}

            <form className="space-y-4" onSubmit={e=>{e.preventDefault();void verify()}}>
              <label className="field-label block text-center">
                Authenticator code
                <input
                  className="field-input mt-2 text-center font-mono text-2xl tracking-[0.45em]"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="000000"
                  value={code}
                  disabled={busy}
                  autoFocus
                  onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,6))}
                />
              </label>
              <button className="btn-ink w-full justify-center" type="submit" disabled={busy || !/^\d{6}$/.test(code)}>
                {busy ? 'Verifying…' : 'Verify code'}
              </button>
            </form>
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-xl bg-coral/15 border border-coral px-3.5 py-2.5 text-xs font-medium text-ink text-center">
            {error}
          </p>
        )}

        {access !== 'checking' && access !== 'denied' && (
          <div className="pt-2 border-t border-warm-grey text-center">
            <button type="button" onClick={() => { void logout() }} className="text-xs text-secondary hover:text-ink underline underline-offset-4">
              Sign out
            </button>
          </div>
        )}
      </div>
    </main>
  )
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
