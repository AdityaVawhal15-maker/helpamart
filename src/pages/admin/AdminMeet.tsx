import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { motion } from 'framer-motion'
import { CheckCircle2, AlertCircle, Video, ShieldCheck, RefreshCw } from 'lucide-react'

type StatusResponse = {
  authorizedAt?:string
  lastMeeting?:string
  configured: boolean
  scopeVerified?: boolean
  calendarScopeVerified?: boolean
  reason?: string
  detail?: string
  source?: string
}

export default function AdminMeet() {
  const { loading: authLoading, user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState<StatusResponse | null>(null)

  async function adminRequest(action: 'status' | 'connect') {
    const { data } = await supabase.auth.getSession()
    if (!data.session) throw Error()
    return fetch('/api/admin-meet-' + action, {
      method: action === 'connect' ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + data.session.access_token },
    })
  }

  async function checkStatus() {
    setLoading(true)
    try {
      const res = await adminRequest('status')
      const data = await res.json()
      setStatus(res.ok ? data : { configured: false, reason: [401,403].includes(res.status) ? 'denied' : 'unavailable', detail: data.error })
    } catch {
      setStatus({ configured: false, reason: 'network_error', detail: 'Could not contact status endpoint' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!authLoading && user) void checkStatus()
  }, [authLoading, user?.id])

  const isConnected = status?.configured === true
  async function handleConnect() {
    setLoading(true)
    try {
      const res = await adminRequest('connect')
      const data = await res.json()
      if (res.ok && new URL(data.url).origin === 'https://accounts.google.com') {
        window.location.assign(data.url)
        return
      }
      setStatus({ configured: false, detail: data.error })
    } catch {
      setStatus({ configured: false, detail: 'Unable to start authorization. Retry shortly.' })
    }
    setLoading(false)
  }
  if (authLoading) return null
  if (!user || status?.reason === 'denied') return <main className="py-32 text-center">Sign in with an administrator account.</main>

  return (
    <div className="min-h-screen bg-ivory flex items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-lg w-full bg-white rounded-3xl shadow-soft p-8 text-center border border-grey-soft relative overflow-hidden"
      >
        <p className="text-sm mb-4">Last authorization {status?.authorizedAt?new Date(status.authorizedAt).toLocaleString():'unavailable'}<br/>
          Last confirmed meeting {status?.lastMeeting?new Date(status.lastMeeting).toLocaleString():'unavailable'}</p>
        <div className="w-16 h-16 rounded-2xl bg-gold/10 flex items-center justify-center mx-auto mb-6">
          <Video className="h-8 w-8 text-gold" />
        </div>

        <h1 className="text-display-md font-display text-navy mb-2">
          Central Google Meet Setup
        </h1>
        <p className="text-sm text-grey mb-8 leading-relaxed">
          Manage authorization for the central HELPAMART Google account.
          Check the offline authorization before enabling bookings.
        </p>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3">
            <RefreshCw className="h-6 w-6 text-gold animate-spin" />
            <span className="text-xs text-grey">Checking connection status…</span>
          </div>
        ) : isConnected ? (
          <div className="space-y-6">
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 text-left">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-sm font-semibold text-emerald-900">
                    Google Meet Connected
                  </h3>
                  <p className="text-xs text-emerald-700 mt-1 leading-relaxed">
                    Google accepted the offline grant. {status?.scopeVerified ? 'Meet permission verified.' : 'Check Meet permission before booking.'}{' '}
                    {status?.calendarScopeVerified
                      ? 'Calendar invite permission verified.'
                      : 'Reconnect once to enable Google Calendar attendee invitations (calendar.events).'}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-ivory-light rounded-2xl p-4 text-left space-y-2 text-xs text-navy/70">
              <div className="flex items-center gap-2 text-navy font-semibold">
                <ShieldCheck className="h-4 w-4 text-gold" />
                <span>Connection details</span>
              </div>
              <ul className="list-disc list-inside space-y-1 text-grey pl-1">
                <li>Direct Meet API: <code className="text-navy font-mono">meetings.space.created</code></li>
                <li>Calendar invites: <code className="text-navy font-mono">calendar.events</code> ({status?.calendarScopeVerified ? 'verified' : 'reconnect required'})</li>
                <li>Callback URL: <code className="text-navy font-mono">https://helpamart.com/api/admin-meet-callback</code></li>
                <li>Refresh token stored securely server-side</li>
              </ul>
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={handleConnect}
                className="px-5 py-2.5 border border-grey-soft text-navy rounded-xl text-xs font-semibold hover:border-gold/40 hover:bg-ivory-light transition-colors"
              >
                Reconnect Google Meet
              </button>
              <button
                onClick={checkStatus}
                className="px-5 py-2.5 bg-navy text-white rounded-xl text-xs font-semibold hover:bg-navy-mid transition-colors flex items-center gap-1.5"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Re-check Status
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 text-left">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-sm font-semibold text-amber-900">
                    Google Meet Not Connected
                  </h3>
                  <p className="text-xs text-amber-700 mt-1 leading-relaxed">
                    Authorization is required before bookings can create Google Meet conferences. Click below to sign in with your central HELPAMART Google account.
                  </p>
                  {status?.detail && (
                    <p className="text-[11px] text-amber-800/80 mt-2 font-mono">
                      {status.detail}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <button
              onClick={handleConnect}
              className="w-full py-4 bg-navy text-white rounded-xl font-semibold hover:bg-navy-mid transition-all hover:shadow-[0_6px_24px_rgba(7,26,53,0.2)] flex items-center justify-center gap-2"
            >
              <Video className="h-4 w-4" />
              Connect HELPAMART Google Meet
            </button>

            <div className="text-left text-xs text-grey space-y-1.5 bg-ivory-light p-4 rounded-2xl">
              <p className="font-semibold text-navy">Authorization details</p>
              <p>• Reconnect if the organizer revokes access.</p>
              <p>• Requests Meet space creation and verified email.</p>
              <p>• Refresh token is stored server-side and never exposed to any browser.</p>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  )
}
