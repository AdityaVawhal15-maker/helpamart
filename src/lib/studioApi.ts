import { supabase } from './supabase'
import type { StudioCoverId, StudioThemeId } from '../data/mentorStudioPresets'

export interface StudioProjectItem {
  id: string
  title: string
  summary: string
  year?: string
  link?: string
}

export interface StudioCertificationItem {
  id: string
  title: string
  issuer: string
  year?: string
}

export interface StudioPublicationItem {
  id: string
  title: string
  venue: string
  year?: string
  link?: string
}

export interface StudioFaqItem {
  id: string
  question: string
  answer: string
}

export interface StudioAnnouncement {
  enabled: boolean
  title: string
  message: string
  ctaLabel?: string
  ctaUrl?: string
  startAt?: string
  endAt?: string
}

export interface MentorStudioSettings {
  mentor_id: string
  theme_id: StudioThemeId
  cover_style: StudioCoverId
  section_order: string[]
  hidden_sections: string[]
  featured_service_id: string | null
  projects: StudioProjectItem[]
  certifications: StudioCertificationItem[]
  publications: StudioPublicationItem[]
  speaking_topics: string[]
  faqs: StudioFaqItem[]
  expectations: string[]
  preferred_audience: string
  announcement: StudioAnnouncement
  notification_prefs: {
    bookingEmails: boolean
    reminderEmails: boolean
    reviewEmails: boolean
  }
  updated_at?: string
}

export interface SessionReviewItem {
  id: string
  booking_id: string
  mentor_id?: string
  reviewer_display_name: string
  rating: number
  feedback: string
  tags: string[]
  public_consent: boolean
  featured: boolean
  hidden_by_mentor: boolean
  mentor_reply: string | null
  mentor_replied_at: string | null
  created_at: string
}

export interface StudioSummaryResponse {
  migrationPending: boolean
  settingsPending?: boolean
  reviewsPending?: boolean
  settings: MentorStudioSettings
  exceptions: Array<{ id: string; starts_at: string; ends_at: string }>
  analytics: {
    viewsTotal: number
    views30d: number
    dailyViews: Array<{ date: string; count: number }>
    bookingsTotal: number
    confirmedBookings: number
    completedCount: number
    upcomingCount: number
    cancelledCount: number
    repeatLearners: number
    topServices: Array<{ title: string; count: number }>
  }
  earningsSummary: {
    grossCents: number
    payableCents: number
    paidCents: number
    pendingCents: number
    commissionCents: number
  }
  earnings: Array<{
    id: string
    booking_id: string | null
    gross_cents: number
    commission_cents: number
    gateway_fee_cents: number
    tax_cents: number
    payable_cents: number
    currency: string
    status: string
    created_at: string
  }>
  reviews: SessionReviewItem[]
}

export interface StudentGoalItem {
  id: string
  user_id?: string
  title: string
  category_hint: string
  notes: string
  target_date: string | null
  status: 'active' | 'paused' | 'completed'
  created_at: string
}

export interface UserPreferencesState {
  tour_student_status: 'not_started' | 'dismissed' | 'completed'
  tour_mentor_status: 'not_started' | 'dismissed' | 'completed'
  selected_interest_tags: string[]
  notification_prefs: {
    bookingEmails: boolean
    reminderEmails: boolean
    learningUpdates: boolean
  }
}

export interface StudentWorkspaceResponse {
  migrationPending: boolean
  savedMentorIds: string[]
  savedMentors: Array<Record<string, unknown>>
  goals: StudentGoalItem[]
  preferences: UserPreferencesState
  myReviews: SessionReviewItem[]
}

const LOCAL_STUDIO_PREFIX = 'helpamart.studio.settings.'
const LOCAL_TOUR_PREFIX = 'helpamart.tour.prefs.'

async function authHeaders(extra?: Record<string, string>): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  }
}

export function loadLocalStudioSettings(mentorId: string): Partial<MentorStudioSettings> | null {
  try {
    const raw = localStorage.getItem(LOCAL_STUDIO_PREFIX + mentorId)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function saveLocalStudioSettings(mentorId: string, settings: MentorStudioSettings) {
  try {
    localStorage.setItem(LOCAL_STUDIO_PREFIX + mentorId, JSON.stringify(settings))
  } catch { /* ignore storage errors */ }
}

export function loadLocalTourPrefs(userId: string): Partial<UserPreferencesState> | null {
  try {
    const raw = localStorage.getItem(LOCAL_TOUR_PREFIX + userId)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function saveLocalTourPrefs(userId: string, prefs: Partial<UserPreferencesState>) {
  try {
    const cur = loadLocalTourPrefs(userId) || {}
    localStorage.setItem(LOCAL_TOUR_PREFIX + userId, JSON.stringify({ ...cur, ...prefs }))
  } catch { /* ignore storage errors */ }
}

export async function fetchMentorStudioSummary(): Promise<StudioSummaryResponse> {
  const res = await fetch('/api/mentor-studio', { headers: await authHeaders() })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Could not load Mentor Studio summary.')
  return data
}

export async function saveMentorStudioSettings(settings: MentorStudioSettings) {
  saveLocalStudioSettings(settings.mentor_id, settings)
  const res = await fetch('/api/mentor-studio', {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({ action: 'save_settings', settings }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok && data.migrationPending) {
    return { settings, migrationPending: true }
  }
  if (!res.ok) throw new Error(data.error || 'Could not save studio settings.')
  return { settings: data.settings as MentorStudioSettings, migrationPending: false }
}

export async function moderateStudioReview(payload: {
  reviewId: string
  featured?: boolean
  hiddenByMentor?: boolean
  mentorReply?: string
}) {
  const res = await fetch('/api/mentor-studio', {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({ action: 'moderate_review', ...payload }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Could not update testimonial.')
  return data.review as SessionReviewItem
}

export async function downloadStudioEarningsCsv() {
  const res = await fetch('/api/mentor-studio?export=earnings&format=csv', { headers: await authHeaders() })
  if (!res.ok) throw new Error('Could not export earnings CSV.')
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'helpamart-mentor-earnings.csv'
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export async function fetchPublicMentorExtras(mentorId: string): Promise<{
  settings: MentorStudioSettings
  reviews: SessionReviewItem[]
  ratingAverage: number | null
  ratingCount: number
}> {
  const res = await fetch(`/api/student-workspace?publicReviews=1&mentorId=${encodeURIComponent(mentorId)}`)
  if (!res.ok) throw new Error('Unable to load mentor extras')
  return res.json()
}

export async function fetchStudentWorkspace(): Promise<StudentWorkspaceResponse> {
  const res = await fetch('/api/student-workspace', { headers: await authHeaders() })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Unable to load workspace.')
  return data
}

export async function postStudentWorkspace(body: Record<string, unknown>) {
  const res = await fetch('/api/student-workspace', {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(data.error || 'Action failed.') as Error & { migrationPending?: boolean }
    err.migrationPending = Boolean(data.migrationPending)
    throw err
  }
  return data
}

export async function submitAssistedOnboardingRequest(payload: {
  name: string
  email: string
  linkedinUrl?: string
  expertise: string
  experienceSummary?: string
  preferredLanguage?: string
  notes?: string
}) {
  const res = await fetch('/api/assisted-onboarding', {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(payload),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Could not submit assisted request.')
  return data as { id: string; referenceId: string; message: string }
}

export async function fetchMentorInvite(token: string) {
  const res = await fetch(`/api/mentor-invites?token=${encodeURIComponent(token)}`, {
    headers: await authHeaders(),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Could not verify invitation link.')
  return data as {
    id: string
    recipientName: string
    maskedEmail: string
    status: string
    expiresAt: string
    signedIn: boolean
    emailMatched: boolean
    preparedDraft: Record<string, unknown> | null
  }
}

export async function actOnMentorInvite(payload: Record<string, unknown>) {
  const res = await fetch('/api/mentor-invites', {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(payload),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Could not complete invitation action.')
  return data
}

export async function fetchAdminInvites() {
  const res = await fetch('/api/admin-invites', { headers: await authHeaders() })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Could not load assisted onboarding queue.')
  return data as {
    migrationPending: boolean
    assistedRequests: Array<Record<string, unknown>>
    invitations: Array<Record<string, unknown>>
  }
}

export async function postAdminInviteAction(payload: Record<string, unknown>) {
  const res = await fetch('/api/admin-invites', {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(payload),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Could not update invitation.')
  return data
}
