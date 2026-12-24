import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Bell, X, ExternalLink } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import clsx from 'clsx'

interface Notification {
  id: string
  user_id: string
  title: string
  message: string
  link: string | null
  read: boolean
  created_at: string
}

function dedupeNotifications(items: Notification[]): Notification[] {
  const seenIds = new Set<string>()
  const seenContent = new Set<string>()
  const result: Notification[] = []
  for (const item of items) {
    if (seenIds.has(item.id)) continue
    seenIds.add(item.id)
    const bucket = Math.floor(Date.parse(item.created_at || '') / 120_000)
    const contentKey = `${item.title}|${item.message}|${item.link || ''}|${Number.isFinite(bucket) ? bucket : ''}`
    if (seenContent.has(contentKey)) continue
    seenContent.add(contentKey)
    result.push(item)
  }
  return result
}

export function NotificationBell() {
  const { user } = useAuth()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [bellOpen, setBellOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const bellRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!user?.id) {
      setLoading(false)
      return
    }
    const userId = user.id
    let cancelled = false

    async function loadNotifications() {
      try {
        const { data, error } = await supabase
          .from('hm_notifications')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(20)
        if (!error && !cancelled) setNotifications(dedupeNotifications(data || []))
      } catch (err) {
        console.error('[NotificationBell] load error:', err)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadNotifications()
    return () => {
      cancelled = true
    }
  }, [user?.id])

  useEffect(() => {
    if (!user?.id) return
    const interval = setInterval(async () => {
      try {
        const { data, error } = await supabase
          .from('hm_notifications')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(20)
        if (!error && data) setNotifications(dedupeNotifications(data))
      } catch {
        // silent
      }
    }, 12000)
    return () => clearInterval(interval)
  }, [user?.id])

  useEffect(() => {
    if (!user?.id) return
    const userId = user.id
    const channel = supabase
      .channel(`notifications:user_id=eq.${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'hm_notifications', filter: `user_id=eq.${userId}` },
        (payload: any) => {
          const newNotif = payload.new as Notification
          setNotifications(prev => dedupeNotifications([newNotif, ...prev]))
        },
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'hm_notifications', filter: `user_id=eq.${userId}` },
        (payload: any) => {
          const updated = payload.new as Notification
          setNotifications(prev => prev.map(n => (n.id === updated.id ? updated : n)))
        },
      )
      .subscribe()

    return () => {
      channel.unsubscribe()
    }
  }, [user?.id])

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) setBellOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const unreadCount = notifications.filter(n => !n.read).length
  if (!user) return null

  async function markAsRead(notificationId: string) {
    try {
      const { error } = await supabase
        .from('hm_notifications')
        .update({ read: true })
        .eq('id', notificationId)
        .select('id')
        .single()
      if (error) throw error
      setNotifications(prev => prev.map(n => (n.id === notificationId ? { ...n, read: true } : n)))
    } catch (err) {
      console.error('[NotificationBell] mark as read error:', err)
    }
  }

  async function markAllAsRead() {
    if (!user?.id || unreadCount === 0) return
    try {
      const { error } = await supabase
        .from('hm_notifications')
        .update({ read: true })
        .eq('user_id', user.id)
        .eq('read', false)
      if (error) throw error
      setNotifications(prev => prev.map(n => ({ ...n, read: true })))
    } catch (err) {
      console.error('[NotificationBell] mark all as read error:', err)
    }
  }

  return (
    <div className="relative" ref={bellRef}>
      <button
        type="button"
        onClick={() => setBellOpen(v => !v)}
        className="relative h-10 w-10 flex items-center justify-center rounded-full border border-ink/12 bg-white/80 hover:bg-white hover:border-ink/30 transition-all cursor-pointer"
        aria-label="Notifications"
        aria-expanded={bellOpen}
      >
        <Bell className="h-4 w-4 text-ink/75" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 h-5 w-5 bg-coral text-ink text-[0.625rem] font-bold flex items-center justify-center rounded-full border border-ink/15">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {bellOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="absolute right-0 top-full mt-2 w-96 max-w-[90vw] bg-white rounded-3xl shadow-[0_20px_50px_rgba(21,21,21,0.14)] border border-warm-grey overflow-hidden z-50 max-h-[540px] flex flex-col"
          >
            <div className="px-5 py-3.5 border-b border-warm-grey flex items-center justify-between gap-2">
              <h3 className="text-sm font-display font-semibold text-ink">Notifications</h3>
              <div className="flex items-center gap-3">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void markAllAsRead()}
                    className="text-[11px] font-semibold text-secondary hover:text-ink underline underline-offset-2 cursor-pointer"
                  >
                    Mark all as read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setBellOpen(false)}
                  aria-label="Close notifications"
                  className="text-secondary hover:text-ink transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              {loading ? (
                <div className="p-6 text-center">
                  <div className="inline-block w-5 h-5 rounded-full border-2 border-ink border-t-transparent animate-spin" />
                </div>
              ) : notifications.length === 0 ? (
                <div className="p-8 text-center">
                  <Bell className="h-7 w-7 text-muted mx-auto mb-2 opacity-60" aria-hidden="true" />
                  <p className="text-sm text-secondary">No notifications yet</p>
                </div>
              ) : (
                <div className="divide-y divide-warm-grey">
                  {notifications.map(notif => (
                    <div
                      key={notif.id}
                      className={clsx(
                        'p-4 transition-colors cursor-pointer hover:bg-ivory',
                        !notif.read ? 'bg-lime/20' : 'bg-transparent',
                      )}
                      onClick={() => {
                        if (!notif.read) void markAsRead(notif.id)
                        if (notif.link?.startsWith('https://meet.google.com/')) {
                          window.open(notif.link, '_blank', 'noopener,noreferrer')
                        } else if (notif.link && /^\/(admin|mentor-dashboard|dashboard|become-a-mentor)(\/|$)/.test(notif.link)) {
                          window.location.assign(notif.link)
                        }
                      }}
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-ink truncate">{notif.title}</p>
                          <p className="text-xs text-secondary mt-1 line-clamp-2 leading-relaxed">
                            {notif.message}
                          </p>
                          {notif.link?.startsWith('https://meet.google.com/') && (
                            <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-ink underline">
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                              Join Google Meet
                            </span>
                          )}
                          <p className="text-[0.7rem] text-secondary mt-1.5">{formatTime(notif.created_at)}</p>
                        </div>
                        {!notif.read && (
                          <div className="mt-1.5 h-2.5 w-2.5 rounded-full bg-coral shrink-0" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function formatTime(isoString: string): string {
  const date = new Date(isoString)
  const diffSecs = Math.floor((Date.now() - date.getTime()) / 1000)
  const diffMins = Math.floor(diffSecs / 60)
  const diffHours = Math.floor(diffMins / 60)
  const diffDays = Math.floor(diffHours / 24)
  if (diffSecs < 60) return 'Just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  return date.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })
}
