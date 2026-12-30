import type { MentorLanguageEntry } from './i18n/catalogue'

export type User = {
  id: string
  email: string | null
  phone: string | null
  name: string
  photoUrl: string | null
  bio: string | null
  location: string | null
  timezone: string
  languages: string[]
  interests: string[]
  title?: string
  company?: string
  uiLanguage?: string
  preferredMentorshipLanguages?: string[]
}

export type AvailabilityRule = {
  weekday: number
  startTime: string
  endTime: string
  enabled: boolean
}

export type MentorService = {
  id?: string
  title: string
  description: string
  durationMinutes: number
  priceCents: number
  currency: string
  format: string
  active?: boolean
  isComplimentary?: boolean
  discussionTopics?: string[]
  preparationInstructions?: string | null
}

export type Mentor = {
  id: string
  slug: string
  name: string
  role: string
  company: string
  location: string
  intro: string
  about: string
  photoUrl: string | null
  languages: string[]
  languageDetails?: MentorLanguageEntry[]
  yearsExperience: number | null
  linkedinUrl: string | null
  websiteUrl: string | null
  education: string[]
  companies: string[]
  achievements: string[]
  updatedAt?: string
  reviewRequestedAt?: string | null
  verificationState?: 'draft' | 'submitted' | 'under_review' | 'changes_requested' | 'approved' | 'rejected' | 'suspended'
  isVerified?: boolean
  status: 'draft' | 'published' | 'paused'
  timezone: string
  bufferMinutes: number
  advanceDays: number
  minNoticeHours: number
  maxBookingsPerDay: number
  categories: string[]
  skills: string[]
  services: MentorService[]
  availability: AvailabilityRule[]
  startingPriceCents: number | null
  availabilityPreview: string | null
  rating?: number
  reviewCount?: number
  managementMode?: 'self_service' | 'admin_managed'
  availabilityConfirmationMode?: 'recurring' | 'weekly_confirmed'
  complimentaryEnabled?: boolean
}

export type Booking = {
  id: string
  mentorId: string
  menteeId: string
  serviceId: string
  startAt: string
  endAt: string
  timezone: string
  status: string
  cashfreeOrderId?: string
  paymentStatus: string
  priceCents: number
  currency: string
  meetLink: string | null
  calendarEventId: string | null
  calendarStatus: string | null
  mentorName?: string
  mentorSlug?: string
  mentorPhoto?: string | null
  serviceTitle?: string
  menteeName?: string
  sessionLanguage?: string
  notes?: string | null
  isComplimentary?: boolean
  discussionTopic?: string | null
}
