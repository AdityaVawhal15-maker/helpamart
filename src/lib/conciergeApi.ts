import { supabase } from './supabase'

export type ConciergeApprovalState = 'pending_approval' | 'approved' | 'revision_requested'
export type ConciergeClaimStatus = 'unclaimed' | 'invited' | 'claimed'
export type ConciergeSlotStatus = 'unconfirmed' | 'available' | 'reserved' | 'booked' | 'blocked' | 'completed' | 'cancelled'

export interface ConciergePortraitCrop {
  zoom: number
  offsetX: number
  offsetY: number
  backdrop: string
  shape: 'circle'
}

export interface ConciergeMeta {
  notificationEmail: string | null
  claimStatus: ConciergeClaimStatus
  claimInvitedAt: string | null
  claimedAt: string | null
  claimedUserId?: string | null
  profileApprovalState: ConciergeApprovalState
  profileApprovedAt: string | null
  profileApprovalChannel: string | null
  profileApprovalNote: string | null
  portraitCrop: ConciergePortraitCrop
  hasOriginalPhoto?: boolean
  originalPhotoSignedUrl?: string | null
  hasPreviewToken?: boolean
  previewTokenExpiresAt?: string | null
  preferences: Record<string, any>
  internalNotes: string
}

export interface ConciergeMentorServiceRow {
  id: string
  title: string
  description: string
  duration_minutes: number
  price_cents: number
  currency: string
  format: string
  active: boolean
  is_complimentary: boolean
  discussion_topics: string[]
  preparation_instructions: string | null
}

export interface ConciergeSlotRow {
  id: string
  mentor_id: string
  service_id: string | null
  slot_date: string
  start_at: string
  end_at: string
  timezone: string
  status: ConciergeSlotStatus
  booking_id: string | null
  confirmed_at: string | null
  confirmation_channel: string | null
  note: string | null
}

export interface ConciergeBookingRow {
  id: string
  mentee_id: string
  menteeName: string
  menteeAvatar: string | null
  student_email: string | null
  service_id: string
  service_title: string | null
  start_at: string
  end_at: string
  timezone: string
  status: string
  payment_status: string
  price_cents: number
  currency: string
  meet_link: string | null
  calendar_event_id: string | null
  calendar_status: string | null
  session_language: string | null
  discussion_topic: string | null
  notes: string | null
  is_complimentary: boolean
  created_at: string
}

export interface ConciergeEmailLogRow {
  id: string
  reference_id: string
  kind: string
  recipient_email: string
  subject: string
  status: string
  attempts: number
  last_error_code: string | null
  last_error: string | null
  sent_at: string | null
  created_at: string
}

export interface ConciergeMentorRecord {
  id: string
  user_id: string | null
  slug: string
  name: string
  role: string
  company: string
  location: string
  intro: string
  about: string
  photo_url: string | null
  languages: string[]
  categories: string[]
  skills: string[]
  education?: string[]
  companies?: string[]
  achievements?: string[]
  years_experience: number | null
  linkedin_url: string | null
  website_url: string | null
  timezone: string
  status: 'draft' | 'published' | 'paused'
  verification_state: string
  is_verified: boolean
  archived_at: string | null
  published_at: string | null
  updated_at: string
  created_at: string
  management_mode: 'self_service' | 'admin_managed'
  availability_confirmation_mode: 'recurring' | 'weekly_confirmed'
  complimentary_enabled: boolean
  buffer_minutes: number
  min_notice_hours: number
  max_bookings_per_day: number
  starting_price_cents: number | null
  services: ConciergeMentorServiceRow[]
  conciergeMeta: ConciergeMeta | null
  metrics?: {
    availableSlotsCount: number
    unconfirmedSlotsCount: number
    nextSlotAt: string | null
    upcomingBookings: number
    completedBookings: number
  }
}

export interface ConciergeOverviewResponse {
  mentors: ConciergeMentorRecord[]
  summary: {
    totalMentors: number
    publishedMentors: number
    pendingApproval: number
    unclaimedMentors: number
    upcomingSessions: number
    completedSessions: number
    openConfirmedSlots: number
  }
}

export interface ConciergeDetailResponse {
  mentor: ConciergeMentorRecord
  conciergeMeta: ConciergeMeta | null
  slots: ConciergeSlotRow[]
  bookings: ConciergeBookingRow[]
  emailLogs: ConciergeEmailLogRow[]
  history: Array<{
    id: string
    action: string
    previous_state: string
    next_state: string
    note: string | null
    created_at: string
  }>
  auditLogs: Array<{
    id: string
    action: string
    subject_type: string
    before_state: any
    after_state: any
    created_at: string
  }>
}

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new Error('Sign in with an administrator account.')
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  }
}

export class ConciergeApiError extends Error {
  migrationPending: boolean
  status: number
  constructor(message: string, status: number, migrationPending = false) {
    super(message)
    this.status = status
    this.migrationPending = migrationPending
  }
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new ConciergeApiError(
      json?.error || `Request failed (HTTP ${res.status}).`,
      res.status,
      Boolean(json?.migrationPending),
    )
  }
  return json as T
}

export async function fetchConciergeOverview(): Promise<ConciergeOverviewResponse> {
  const headers = await authHeaders()
  const res = await fetch('/api/admin-mentors?view=concierge', { headers })
  return parseJsonOrThrow<ConciergeOverviewResponse>(res)
}

export async function fetchConciergeDetail(mentorId: string): Promise<ConciergeDetailResponse> {
  const headers = await authHeaders()
  const res = await fetch(`/api/admin-mentors?view=concierge-detail&mentorId=${encodeURIComponent(mentorId)}`, {
    headers,
  })
  return parseJsonOrThrow<ConciergeDetailResponse>(res)
}

export async function postConciergeAction<T = any>(
  conciergeAction: string,
  payload: Record<string, any> = {},
): Promise<T> {
  const headers = await authHeaders()
  const res = await fetch('/api/admin-mentors', {
    method: 'POST',
    headers,
    body: JSON.stringify({ conciergeAction, ...payload }),
  })
  return parseJsonOrThrow<T>(res)
}

export async function archiveOrRestoreConciergeMentor(
  mentorId: string,
  updatedAt: string,
  decision: 'archive' | 'restore',
  reason?: string,
) {
  const headers = await authHeaders()
  const res = await fetch('/api/admin-mentors', {
    method: 'POST',
    headers,
    body: JSON.stringify({ id: mentorId, updatedAt, decision, note: reason || null }),
  })
  return parseJsonOrThrow<{ saved: boolean }>(res)
}

export async function fetchPublicConciergePreview(mentorId: string, token: string) {
  const res = await fetch(
    `/api/book?action=concierge-preview&mentorId=${encodeURIComponent(mentorId)}&token=${encodeURIComponent(token)}`,
  )
  return parseJsonOrThrow<{
    mentor: any
    services: any[]
    approvalState: ConciergeApprovalState
    approvedAt: string | null
    expiresAt: string | null
  }>(res)
}
