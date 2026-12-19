import type { Mentor } from '../types'

// Only send fields from the step the applicant actually edited.
export function draftColumns(changes: Partial<Mentor>, now: string) {
  const keys = [
    'name', 'role', 'company', 'location', 'intro', 'about', 'photoUrl', 'languages',
    'languageDetails', 'linkedinUrl', 'websiteUrl', 'yearsExperience', 'education', 'companies', 'timezone',
    'categories', 'skills', 'availability', 'services', 'startingPriceCents', 'availabilityPreview',
  ] as const
  const payload: Record<string, unknown> = { updated_at: now }
  for (const key of keys) {
    if (changes[key] === undefined) continue
    payload[key.replace(/[A-Z]/g, c => '_' + c.toLowerCase())] = changes[key]
  }
  if (changes.reviewRequestedAt) payload.review_requested_at = now
  return payload
}

export function validService(service: Pick<Mentor['services'][number], 'title' | 'durationMinutes' | 'priceCents'>) {
  return !!service.title.trim() && Number.isInteger(service.durationMinutes) &&
    service.durationMinutes >= 15 && service.durationMinutes <= 180 &&
    Number.isSafeInteger(service.priceCents) && service.priceCents >= 0
}
