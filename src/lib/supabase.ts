import { returnPath } from './returnPath'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const fixture = import.meta.env.DEV && supabaseUrl === 'http://127.0.0.1:5198' && supabaseAnonKey === 'local-fixture'
if (!fixture && (supabaseUrl !== 'https://evprwbxuwrmevnutrfpj.supabase.co' || !supabaseAnonKey?.startsWith('sb_publishable_'))) {
  throw Error('Invalid Helpamart database configuration')
}

// Read only the landing marker before the SDK consumes the OAuth fragment.
const googleLanding = typeof window !== 'undefined' && window.location.pathname === '/dashboard' &&
  new URLSearchParams(window.location.hash.slice(1)).has('access_token')
const googleNextKey = 'helpamart.google.next'

export function googleDestination() {
  if (googleLanding) {
    try {
      const pending = JSON.parse(sessionStorage.getItem(googleNextKey) ?? 'null')
      const age = Date.now() - pending?.created
      if (age >= 0 && age < 600_000 && typeof pending?.path === 'string') return returnPath(pending.path)
    } catch { /* Use the dashboard if storage is unavailable. */ }
  }
  return '/dashboard'
}

export function clearGoogleDestination() {
  try { sessionStorage.removeItem(googleNextKey) } catch { /* Storage may be disabled. */ }
}

export const supabase = createClient(supabaseUrl.trim(), supabaseKeyClean(supabaseAnonKey), {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storage: typeof window !== 'undefined' ? window.localStorage : undefined,
  },
})

function supabaseKeyClean(key: string): string {
  return key.trim()
}

/**
 * Determine the canonical origin for OAuth redirects.
 * Always resolves to the canonical apex https://helpamart.com in production
 * (www redirects to the apex), avoiding parameter loss across redirects.
 */
export function getCanonicalOrigin(): string {
  if (typeof window === 'undefined') return 'https://helpamart.com'
  const { hostname, origin } = window.location
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return origin
  }
  // Any helpamart.com host (apex or www) resolves to the canonical apex.
  if (['helpamart.com', 'www.helpamart.com', 'helpamart.vercel.app'].includes(hostname)) {
    return 'https://helpamart.com'
  }
  return origin
}

/**
 * Build the exact canonical production redirect destination.
 */
export function getProductionRedirectUrl(nextPath: '/dashboard' | '/recover' = '/dashboard'): string {
  return getCanonicalOrigin() + nextPath
}

/**
 * Send 6-digit OTP code to the provided email.
 * If isSignUp is false, shouldCreateUser is set to false so unknown users are blocked from signing in.
 */
export async function sendEmailOtp({
  email,
  isSignUp,
  name,
}: {
  email: string
  isSignUp: boolean
  name?: string
}) {
  const normalizedEmail = email.trim().toLowerCase()
  const { data, error } = await supabase.auth.signInWithOtp({
    email: normalizedEmail,
    options: {
      shouldCreateUser: isSignUp,
      emailRedirectTo: getProductionRedirectUrl('/dashboard'),
      data: name?.trim() ? { name: name.trim(), full_name: name.trim() } : undefined,
    },
  })
  if (error) throw error
  return data
}

/**
 * Verify 6-digit OTP code for the user's email.
 */
export async function verifyEmailOtp({
  email,
  token,
}: {
  email: string
  token: string
}) {
  const normalizedEmail = email.trim().toLowerCase()
  const cleanToken = token.trim()
  const { data, error } = await supabase.auth.verifyOtp({
    email: normalizedEmail,
    token: cleanToken,
    type: 'email',
  })
  if (error) throw error
  return data
}

/**
 * Trigger Google OAuth sign-in via Supabase.
 * Uses the canonical production redirect URL.
 */
export async function signInWithGoogle(nextPath = '/dashboard') {
  // Use one registered return URL even for mentor slugs, admin pages and query strings.
  // The original destination stays in the initiating tab and is checked again on return.
  const redirectTo = getProductionRedirectUrl('/dashboard')
  try {
    sessionStorage.setItem(googleNextKey, JSON.stringify({created: Date.now(), path: returnPath(nextPath)}))
  } catch { /* Authentication still works without tab storage. */ }
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      queryParams: {
        access_type: 'online',
        prompt: 'select_account',
      },
    },
  })
  if (error) {
    clearGoogleDestination()
    throw error
  }
  return data
}

/**
 * Sign out of Supabase auth session.
 */
export async function signOutSupabase() {
  const { error } = await supabase.auth.signOut()
  if (error) {
    console.warn('[AUTH] Supabase signOut warning:', error.message)
    throw error
  }
}

/**
 * Upload a mentor/user profile photo to Supabase Storage.
 *
 * Bucket: "avatars" — must exist in the Supabase project with public read access.
 * The returned URL is a permanent public URL that works across browsers and sessions.
 * Each upload creates a new object owned by the signed-in account.
 */
export async function uploadProfilePhoto(file: File): Promise<string> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw Error('Sign in before uploading a photo.')
  if (file.type !== 'image/jpeg' || !file.size || file.size > 4 * 1024 * 1024) throw Error('Select a smaller photo.')
  const filename = user.id + '/' + crypto.randomUUID() + '.jpg'

  const { data, error } = await supabase.storage
    .from('avatars')
    .upload(filename, file, {
      upsert: false,
      contentType: file.type || 'image/jpeg',
      cacheControl: '3600',
    })

  if (error) {
    console.error('[Storage] uploadProfilePhoto error:', error.message)
    // Throw so the caller can show a real error message — a blob: URL would silently
    // break after the page reloads, which is worse than surfacing the failure now.
    throw new Error('Photo upload failed. Please try again.')
  }

  // data.path is the full path returned by Supabase after upload (same as filename above)
  const { data: urlData } = supabase.storage
    .from('avatars')
    .getPublicUrl(data.path)

  const publicUrl = urlData.publicUrl
  if (!publicUrl || publicUrl.includes('undefined')) {
    throw new Error('Could not get a public URL for the uploaded photo. Check the avatars bucket is public.')
  }

  return publicUrl
}
