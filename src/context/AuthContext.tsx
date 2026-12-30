import { draftColumns } from '@/lib/mentorDraft'
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { User as SupabaseUser } from '@supabase/supabase-js'
import { supabase, signOutSupabase } from '@/lib/supabase'
import type { Mentor, User } from '@/types'

export type AuthContextValue = {
  user: User | null
  mentor: Mentor | null
  /** True only when the signed session's app metadata grants an administrator role. */
  administrator: boolean
  calendar: { configured: boolean; status: string; email: string | null } | null
  loading: boolean
  refresh: () => Promise<void>
  logout: () => Promise<void>
  syncSupabaseSession: () => Promise<void>
  updateUserProfile: (data: Partial<User>) => Promise<User>
  saveMentorProfile: (data: Partial<Mentor>) => Promise<Mentor>
}

function safeParseArray(val: unknown): any[] {
  if (Array.isArray(val)) return val
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

const AuthCtx = createContext<AuthContextValue | null>(null)

/**
 * Storage keys
 */
const PROFILE_KEY_PREFIX = 'helpa_profile_'
const PENDING_SIGNUP_NAME_KEY = 'helpa_pending_signup_name'

/**
 * Construct an application User from Supabase auth user,
 * DB profile, and metadata.
 */
function buildUserFromAuth(sbUser: SupabaseUser, storedProfile?: Partial<User> | null): User {
  const meta = sbUser.user_metadata || {}

  let pendingName: string | null = null
  if (typeof window !== 'undefined') {
    try {
      pendingName = localStorage.getItem(PENDING_SIGNUP_NAME_KEY)
      if (pendingName) {
        localStorage.removeItem(PENDING_SIGNUP_NAME_KEY)
      }
    } catch {}
  }

  const name =
    storedProfile?.name?.trim() ||
    meta.full_name?.trim() ||
    meta.name?.trim() ||
    pendingName?.trim() ||
    (sbUser.email ? sbUser.email.split('@')[0] : 'User')

  const photoUrl =
    storedProfile?.photoUrl ||
    meta.avatar_url ||
    meta.picture ||
    null

  return {
    id: sbUser.id,
    email: sbUser.email || null,
    phone: sbUser.phone || null,
    name,
    photoUrl,
    bio: storedProfile?.bio || meta.bio || null,
    location: storedProfile?.location || meta.location || null,
    timezone:
      storedProfile?.timezone ||
      meta.timezone ||
      Intl.DateTimeFormat().resolvedOptions().timeZone ||
      'UTC',
    languages:
      storedProfile?.languages ||
      (Array.isArray(meta.languages) ? meta.languages : ['English']),
    interests:
      storedProfile?.interests ||
      (Array.isArray(meta.interests) ? meta.interests : []),
    title: storedProfile?.title || meta.title || '',
    company: storedProfile?.company || meta.company || '',
    uiLanguage: storedProfile?.uiLanguage || meta.ui_language || null,
    preferredMentorshipLanguages:
      storedProfile?.preferredMentorshipLanguages ||
      (Array.isArray(meta.preferred_mentorship_languages) ? meta.preferred_mentorship_languages : []),
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [mentor, setMentor] = useState<Mentor | null>(null)
  const [administrator, setAdministrator] = useState(false)
  const [calendar, setCalendar] = useState<AuthContextValue['calendar']>(null)
  const [loading, setLoading] = useState(true)

  // Track the currently resolved user ID to prevent race conditions & duplicate loads
  const currentUserIdRef = useRef<string | null>(null)
  const inFlightSyncRef = useRef<Promise<void> | null>(null)
  const claimAttemptedRef = useRef<string | null>(null)

  /**
   * Load user profile and associated mentor from Supabase DB, metadata, and local cache.
   */
  async function loadUserAndProfile(sbUser: SupabaseUser, force = false): Promise<void> {
    if (!force && currentUserIdRef.current === sbUser.id && user?.id === sbUser.id) {
      return
    }

    if (currentUserIdRef.current !== sbUser.id) return

    // 1. Check local device cache
    let cachedProfile: Partial<User> | null = null
    try {
      const pRaw = localStorage.getItem(`${PROFILE_KEY_PREFIX}${sbUser.id}`)
      if (pRaw) cachedProfile = JSON.parse(pRaw)
    } catch {}

    // 2. Try fetching public.hm_profiles table from Supabase DB
    let dbProfile: any = null
    try {
      const { data, error } = await supabase
        .rpc('my_helpamart_profile')
        .maybeSingle()
      if (error || !data) throw Error()
      dbProfile = data
    } catch {
      console.warn('[AUTH] Profile unavailable. Account changes may require a retry.')
    }

    // 3. Assemble unified user object
    const resolvedUser: User = buildUserFromAuth(sbUser, {
      ...cachedProfile,
      name: dbProfile?.full_name || cachedProfile?.name,
      photoUrl: dbProfile?.avatar_url || cachedProfile?.photoUrl,
      uiLanguage: dbProfile?.ui_language || cachedProfile?.uiLanguage,
      preferredMentorshipLanguages: dbProfile
        ? [dbProfile.student_lang_primary, ...(dbProfile.student_lang_additional ?? [])].filter(Boolean)
        : cachedProfile?.preferredMentorshipLanguages,
    })

    // The account-scoped cache is for presentation only.
    try {
      localStorage.setItem(`${PROFILE_KEY_PREFIX}${sbUser.id}`, JSON.stringify(resolvedUser))
    } catch {}

    // 5. Mentor profile lookup - ALWAYS prefer Supabase DB over cache
    let resolvedMentor: Mentor | null = null

    // Try Supabase DB mentors table (source of truth for all mentors)
    const mapMentorRow = (data: any): Mentor => ({
      id: data.id,
      slug: data.slug,
      name: data.name || resolvedUser.name,
      role: data.role || '',
      company: data.company || '',
      location: data.location || '',
      intro: data.intro || '',
      about: data.about || '',
      photoUrl: data.photo_url || resolvedUser.photoUrl,
      languages: safeParseArray(data.languages).length > 0 ? safeParseArray(data.languages) : ['English'],
      languageDetails: Array.isArray(data.language_details) ? data.language_details : undefined,
      yearsExperience: data.years_experience ?? null,
      linkedinUrl: data.linkedin_url || null,
      websiteUrl: data.website_url || null,
      education: safeParseArray(data.education),
      companies: safeParseArray(data.companies),
      achievements: safeParseArray(data.achievements),
      verificationState: data.verification_state,
      isVerified: data.is_verified === true,
      status: data.status || 'draft',
      updatedAt: data.updated_at,
      reviewRequestedAt: data.review_requested_at,
      timezone: data.timezone || resolvedUser.timezone,
      bufferMinutes: data.buffer_minutes ?? 15,
      advanceDays: data.advance_days ?? 30,
      minNoticeHours: data.min_notice_hours ?? 24,
      maxBookingsPerDay: data.max_bookings_per_day ?? 4,
      categories: safeParseArray(data.categories),
      skills: safeParseArray(data.skills),
      services: safeParseArray(data.services),
      availability: safeParseArray(data.availability),
      startingPriceCents: data.starting_price_cents ?? null,
      availabilityPreview: data.availability_preview ?? null,
      managementMode: data.management_mode || 'self_service',
      availabilityConfirmationMode: data.availability_confirmation_mode || 'recurring',
      complimentaryEnabled: data.complimentary_enabled === true,
    })

    try {
      const { data, error } = await supabase
        .from('hm_mentors')
        .select('*')
        .eq('user_id', sbUser.id)
        .maybeSingle()
      if (!error && data) {
        resolvedMentor = mapMentorRow(data)
      } else if (!error && !data && sbUser.email_confirmed_at && claimAttemptedRef.current !== sbUser.id) {
        claimAttemptedRef.current = sbUser.id
        try {
          const { data: sessData } = await supabase.auth.getSession()
          const accessToken = sessData?.session?.access_token
          if (accessToken) {
            const claimRes = await fetch('/api/book', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${accessToken}`,
              },
              body: JSON.stringify({ action: 'claim-mentor' }),
            })
            if (claimRes.ok) {
              const claimJson = await claimRes.json().catch(() => ({}))
              if (claimJson?.claimed) {
                const { data: claimedRow } = await supabase
                  .from('hm_mentors')
                  .select('*')
                  .eq('user_id', sbUser.id)
                  .maybeSingle()
                if (claimedRow) resolvedMentor = mapMentorRow(claimedRow)
              }
            }
          }
        } catch {
          // Ignore network claim failures during offline/fixture tests
        }
      }
    } catch {}

    if (currentUserIdRef.current !== sbUser.id) return
    setUser(resolvedUser)
    setMentor(resolvedMentor)
  }

  /**
   * Synchronize active Supabase session safely without race conditions.
   */
  async function syncSession(sbUser: SupabaseUser | null): Promise<void> {
    while (inFlightSyncRef.current) {
      await inFlightSyncRef.current
    }

    if (!sbUser) {
      currentUserIdRef.current = null
      setUser(null)
      setMentor(null)
      setAdministrator(false)
      setCalendar(null)
      return
    }

    const task = (async () => {
      try {
        await loadUserAndProfile(sbUser)
      } catch {
      }
    })()

    inFlightSyncRef.current = task
    await task
    inFlightSyncRef.current = null
  }

  /**
   * Lifecycle listener setup for Supabase auth state changes.
   */
  useEffect(() => {
    let isMounted = true

    // 1. Establish single reliable listener immediately
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!isMounted) return
      const account = session?.user
      if (!account) {
        currentUserIdRef.current = null
        setUser(null)
        setMentor(null)
        setAdministrator(false)
        setCalendar(null)
        setLoading(false)
        return
      }
      setAdministrator(account.app_metadata?.role === 'admin' || account.app_metadata?.role === 'super_admin')
      if (currentUserIdRef.current !== account.id) {
        setLoading(true)
        setUser(null)
        setMentor(null)
      } else if (event === 'TOKEN_REFRESHED') return
      currentUserIdRef.current = account.id
      // Supabase holds an auth lock during the callback. Do not await other client requests here.
      setTimeout(() => {
        if (!isMounted || currentUserIdRef.current !== account.id) return
        void syncSession(account).finally(() => {
          if (isMounted && currentUserIdRef.current === account.id) setLoading(false)
        })
      }, 0)
    })

    return () => {
      isMounted = false
      subscription.unsubscribe()
    }
  }, [])

  /**
   * Explicit refresh helper.
   */
  async function refresh() {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (session?.user) {
        setAdministrator(['admin','super_admin'].includes(session.user.app_metadata?.role))
        await loadUserAndProfile(session.user, true)
      } else {
        setUser(null)
        setMentor(null)
        setAdministrator(false)
        setCalendar(null)
      }
    } catch {
    }
  }

  /**
   * Explicit sync session helper used immediately after OTP verify.
   */
  async function syncSupabaseSession() {
    const {
      data: { session },
    } = await supabase.auth.getSession()
    if (session?.user) {
      await syncSession(session.user)
    }
  }

  /**
   * Update current user profile.
   */
  async function updateUserProfile(updates: Partial<User>): Promise<User> {
    if (!user) throw new Error('Not authenticated')

    const updated: User = { ...user, ...updates }

    const { error } = await supabase.from('hm_profiles').update({
      full_name: updated.name, avatar_url: updated.photoUrl, updated_at: new Date().toISOString(),
    }).eq('id', user.id).select('id').single()
    if (error) throw Error('Could not save your profile. Please retry.')
    const { error: metadataError } = await supabase.auth.updateUser({
      data: { name: updated.name, full_name: updated.name, avatar_url: updated.photoUrl,
        picture: updated.photoUrl, bio: updated.bio, location: updated.location,
        timezone: updated.timezone, languages: updated.languages, interests: updated.interests },
    })
    if (metadataError) throw Error('Could not sync your account details. Please retry.')
    try { localStorage.setItem(`${PROFILE_KEY_PREFIX}${user.id}`, JSON.stringify(updated)) } catch {}

    if (currentUserIdRef.current !== user.id) throw Error('Account changed.')
    setUser(updated)
    return updated
  }

  /**
   * Save or update mentor profile.
   */
  async function saveMentorProfile(mentorUpdates: Partial<Mentor>): Promise<Mentor> {
    if (!user) throw new Error('Not authenticated')


    // Build a stable slug from the user's name + short user ID suffix to avoid
    // collisions if two users share the same name or on retry after a partial save.
    const baseSlug = (mentorUpdates.name || user.name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
    const safeSlug = (baseSlug || 'mentor') + '-' + user.id.slice(0, 8)

    const existing = mentor || {
      // NOTE: Do NOT generate a random id here. If there's no mentor record yet,
      // we omit the id from the insert payload and let Postgres assign it via
      // gen_random_uuid(). On subsequent saves, 'mentor' state will contain the
      // real DB id and we include it to target the exact row.
      id: null as unknown as string,
      slug: safeSlug,
      name: user.name,
      role: '',
      company: '',
      location: user.location || '',
      intro: '',
      about: '',
      photoUrl: user.photoUrl,
      languages: ['English'],
      yearsExperience: null,
      linkedinUrl: null,
      websiteUrl: null,
      education: [],
      companies: [],
      achievements: [],
      status: 'draft' as const,
      timezone: user.timezone,
      bufferMinutes: 15,
      advanceDays: 30,
      minNoticeHours: 24,
      maxBookingsPerDay: 4,
      categories: [],
      skills: [],
      services: [],
      availability: [],
      startingPriceCents: null,
      availabilityPreview: null,
    }

    const merged: Mentor = { ...existing, ...mentorUpdates }

    // Compute derived fields from services + availability
    if (Array.isArray(merged.services) && merged.services.length > 0) {
      const prices = merged.services
        .map(s => typeof s.priceCents === 'number' ? s.priceCents : null)
        .filter((p): p is number => p !== null)
      if (prices.length > 0) {
        merged.startingPriceCents = Math.min(...prices)
      }
    }

    // Compute availability_preview from the actual enabled availability rules.
    // This drives the "● Available" badge on mentor cards.
    const DAY_ABBR = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    const enabledRules = Array.isArray(merged.availability)
      ? merged.availability.filter((r: any) => r.enabled)
      : []

    if (enabledRules.length > 0) {
      // Format: "Mon–Fri 9am–5pm" or first enabled day+time
      const days = enabledRules.map((r: any) => DAY_ABBR[r.weekday])
      const firstRule = enabledRules[0]
      const formatHour = (t: string) => {
        const [h, m] = t.split(':').map(Number)
        const ampm = h >= 12 ? 'pm' : 'am'
        const hour = h % 12 || 12
        return m === 0 ? `${hour}${ampm}` : `${hour}:${String(m).padStart(2, '0')}${ampm}`
      }
      merged.availabilityPreview = `${days.join(', ')} · ${formatHour(firstRule.startTime)}–${formatHour(firstRule.endTime)}`
    } else if (!merged.availabilityPreview && Array.isArray(merged.services) && merged.services[0]?.title) {
      // Fallback to first service name if no availability rules set yet
      merged.availabilityPreview = merged.services[0].title
    }

    const changes = { ...mentorUpdates }
    if (changes.services) changes.startingPriceCents = merged.startingPriceCents
    if (changes.availability) changes.availabilityPreview = merged.availabilityPreview
    const payload = draftColumns(changes, new Date().toISOString())
    const query = supabase.from('hm_mentors')
    const write = mentor?.id
      ? query.update(payload).eq('id', mentor.id).eq('user_id', user.id)
      : query.insert({ user_id: user.id, slug: safeSlug, ...payload })
    if (mentor?.id && mentor.updatedAt) write.eq('updated_at', mentor.updatedAt)
    const { data, error } = await write.select('id,slug,status,updated_at,review_requested_at,verification_state,is_verified').single()
    if (error || !data) {
      if (error?.code === 'PGRST116') throw Error('This profile changed. Refresh before saving again.')
      if (error?.code === '23505') throw Error('A mentor profile already exists. Refresh to load it before editing.')
      throw Error('Unable to save your mentor profile. Your draft is still here. Please retry.')
    }
    if (currentUserIdRef.current !== user.id) throw Error('Account changed.')
    Object.assign(merged, {id:data.id, slug:data.slug, status:data.status,
      verificationState:data.verification_state, isVerified:data.is_verified, updatedAt:data.updated_at, reviewRequestedAt:data.review_requested_at})
    setMentor(merged)
    return merged
  }

  /**
   * Log out cleanly from Supabase and application state.
   */
  async function logout() {
    setLoading(true)
    try {
      await signOutSupabase()
    } catch {
      setLoading(false)
      window.alert('Sign out failed. Please retry before leaving this device.')
      throw Error('Sign out failed')
    }
    {
      currentUserIdRef.current = null
      setUser(null)
      setMentor(null)
      setAdministrator(false)
      setCalendar(null)
      setLoading(false)
    }
  }

  const value = useMemo(
    () => ({
      user,
      mentor,
      administrator,
      calendar,
      loading,
      refresh,
      logout,
      syncSupabaseSession,
      updateUserProfile,
      saveMentorProfile,
    }),
    [user, mentor, administrator, calendar, loading],
  )

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthCtx)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
