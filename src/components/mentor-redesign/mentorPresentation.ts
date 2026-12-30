import { formatMentorStartingPrice } from '@/lib/calendar'
import type { Mentor } from '@/types'

export interface PortraitPalette {
  id: 'apricot' | 'powder-blue' | 'lavender' | 'rose-clay' | 'warm-sand' | 'soft-sage'
  name: string
  bg: string
  surface: string
  hairline: string
  accentText: string
}

export const PORTRAIT_PALETTES: readonly PortraitPalette[] = [
  {
    id: 'apricot',
    name: 'Soft Apricot',
    bg: '#F1D1BB',
    surface: '#F6DFCF',
    hairline: 'rgba(80, 28, 43, 0.14)',
    accentText: '#501C2B',
  },
  {
    id: 'powder-blue',
    name: 'Powder Blue',
    bg: '#CEDCEA',
    surface: '#DCE7F1',
    hairline: 'rgba(32, 30, 32, 0.12)',
    accentText: '#30121C',
  },
  {
    id: 'lavender',
    name: 'Muted Lavender',
    bg: '#DED8EB',
    surface: '#E9E5F2',
    hairline: 'rgba(80, 28, 43, 0.14)',
    accentText: '#501C2B',
  },
  {
    id: 'rose-clay',
    name: 'Rose Clay',
    bg: '#E7C5C3',
    surface: '#EED5D3',
    hairline: 'rgba(80, 28, 43, 0.15)',
    accentText: '#501C2B',
  },
  {
    id: 'warm-sand',
    name: 'Warm Sand',
    bg: '#EADCC8',
    surface: '#F1E6D7',
    hairline: 'rgba(48, 18, 28, 0.13)',
    accentText: '#30121C',
  },
  {
    id: 'soft-sage',
    name: 'Soft Sage',
    bg: '#DCE3D8',
    surface: '#E6ECE3',
    hairline: 'rgba(32, 30, 32, 0.12)',
    accentText: '#201E20',
  },
] as const

function fnv1a(input: string): number {
  let h = 2166136261
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function pickPortraitPalette(identifier?: string | null, indexHint?: number): PortraitPalette {
  const key = (identifier || '').trim().toLowerCase()
  if (!key) {
    return PORTRAIT_PALETTES[(indexHint ?? 0) % PORTRAIT_PALETTES.length]
  }
  return PORTRAIT_PALETTES[fnv1a(key) % PORTRAIT_PALETTES.length]
}

export function getInitials(name?: string | null): string {
  const clean = (name || '').trim()
  if (!clean) return 'HM'
  const parts = clean.split(/\s+/).filter(Boolean)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase()
}

/**
 * Normalizes noisy pipe-delimited LinkedIn headlines into a crisp, readable
 * two-part identity without trailing truncation chains.
 */
export function formatConciseIdentity(role?: string | null, company?: string | null): string {
  const cleanRole = (role || '').replace(/\s+/g, ' ').trim()
  const cleanCompany =
    company && company !== 'Sample Preview' && company !== 'Synthetic' ? company.trim() : ''

  if (!cleanRole) return cleanCompany || 'Mentor'

  const parts = cleanRole
    .split(/\s*[|•·/]+\s*|\s+—\s+/)
    .map(p => p.trim())
    .filter(p => p.length > 1 && !/^mentor at helpamart$/i.test(p))

  let chosen = parts[0] || cleanRole
  if (parts.length > 1 && chosen.length + parts[1].length + 3 <= 54) {
    chosen = `${chosen} · ${parts[1]}`
  } else if (chosen.length > 62) {
    const words = chosen.split(' ')
    let rebuilt = ''
    for (const w of words) {
      if ((rebuilt + ' ' + w).trim().length > 58) break
      rebuilt = `${rebuilt} ${w}`.trim()
    }
    chosen = rebuilt || chosen.slice(0, 58).trim()
  }

  if (
    cleanCompany &&
    !chosen.toLowerCase().includes(cleanCompany.toLowerCase()) &&
    chosen.length + cleanCompany.length + 3 <= 66
  ) {
    return `${chosen} · ${cleanCompany}`
  }
  return chosen
}

/**
 * Produces a concise human summary (safe against raw newline-separated lists).
 */
export function formatConciseSummary(intro?: string | null, about?: string | null, role?: string | null): string {
  const raw = (intro || about || role || '').trim()
  if (!raw) return 'Practical 1:1 guidance grounded in real experience.'
  const lines = raw
    .split(/\r?\n+/)
    .map(line => line.trim())
    .filter(Boolean)
  let normalized = ''
  for (const line of lines) {
    if (!normalized) normalized = line
    else if (/[.!?…,;:]$/.test(normalized)) normalized = `${normalized} ${line}`
    else normalized = `${normalized}, ${line}`
  }
  normalized = normalized.replace(/\s+/g, ' ').trim()

  if (normalized.length <= 138) return normalized
  const sentences = normalized.match(/[^.!?]+[.!?]+/g)
  if (sentences && sentences[0] && sentences[0].trim().length >= 36 && sentences[0].trim().length <= 145) {
    return sentences[0].trim()
  }
  const words = normalized.split(' ')
  let acc = ''
  for (const w of words) {
    if ((acc + ' ' + w).trim().length > 132) break
    acc = `${acc} ${w}`.trim()
  }
  return acc ? `${acc}.` : normalized.slice(0, 132).trim()
}

const SHORT_TOPIC_MAP: Record<string, string> = {
  'career and professional growth': 'Career Growth',
  'technology and engineering': 'Engineering',
  'ai and data science': 'AI & Data',
  'business and entrepreneurship': 'Entrepreneurship',
  'education and entrance examinations': 'Education',
  'communication and personal development': 'Communication',
  'creative skills and design': 'Design',
  'finance and other specialist subjects': 'Finance',
  'ai & machine learning': 'AI & ML',
  'interview preparation': 'Interview Prep',
  'career guidance': 'Career Guidance',
  'personal growth': 'Personal Growth',
  'software engineering': 'Software Eng',
  'communication & writing': 'Communication',
}

export function formatShortTopic(raw?: string | null): string {
  const clean = (raw || '').trim()
  if (!clean) return 'Mentorship'
  return SHORT_TOPIC_MAP[clean.toLowerCase()] || clean
}

/**
 * Selects up to two non-duplicate, scannable expertise topics.
 */
export function selectTwoExpertise(skills?: string[], categories?: string[]): string[] {
  const normalize = (val: string) =>
    val.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim()

  const seen = new Set<string>()
  const picked: string[] = []
  for (const raw of [...(skills || []), ...(categories || [])]) {
    const label = formatShortTopic(raw)
    const key = normalize(label)
    if (!key || seen.has(key)) continue
    if ([...seen].some(existing => existing.includes(key) || key.includes(existing))) continue
    seen.add(key)
    picked.push(label)
    if (picked.length === 2) break
  }
  return picked
}

export function formatStartingPriceLabel(
  priceCents?: number | null,
  serviceCount = 1,
  currency = 'INR',
  hasGenuineFree = false,
): string | null {
  if (hasGenuineFree && priceCents === 0) return 'Complimentary'
  const formatted = formatMentorStartingPrice(priceCents ?? null, serviceCount || 1, currency)
  if (formatted) return formatted
  if (typeof priceCents === 'number' && priceCents > 0) {
    return serviceCount > 1 ? `From ₹${Math.round(priceCents / 100)}` : `₹${Math.round(priceCents / 100)}`
  }
  return null
}

export function deriveAvailabilityBadge(mentor: Partial<Mentor>): string | null {
  const enabled = Array.isArray(mentor.availability)
    ? mentor.availability.filter(r => r.enabled).map(r => r.weekday).sort((a, b) => a - b)
    : []
  if (enabled.length > 0) {
    const key = enabled.join(',')
    if (key === '1,2,3,4,5') return 'Mon–Fri'
    if (key === '0,6') return 'Weekends'
    if (key === '0,1,2,3,4,5,6') return 'Open daily'
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    if (enabled.length <= 2) return enabled.map(d => dayNames[d]).join(' & ')
    return `${enabled.length} days/wk`
  }
  const preview = (mentor.availabilityPreview || '').trim()
  if (!preview || preview.length > 34) return null
  return preview
}

export type PortraitFocalPreset = 'headroom' | 'centered' | 'closeup'

export interface PortraitDisplayPrefs {
  focal: PortraitFocalPreset
  backdropId?: PortraitPalette['id']
}

const FOCAL_STORAGE_PREFIX = 'hm_portrait_display_prefs_'

export function readPortraitDisplayPrefs(mentorId?: string | null): PortraitDisplayPrefs {
  if (typeof window === 'undefined' || !mentorId) return { focal: 'headroom' }
  try {
    const raw = window.localStorage.getItem(`${FOCAL_STORAGE_PREFIX}${mentorId}`)
    if (!raw) return { focal: 'headroom' }
    const parsed = JSON.parse(raw)
    if (parsed && ['headroom', 'centered', 'closeup'].includes(parsed.focal)) {
      return parsed
    }
  } catch {
    // ignore storage errors
  }
  return { focal: 'headroom' }
}

export function savePortraitDisplayPrefs(mentorId: string, prefs: PortraitDisplayPrefs) {
  try {
    window.localStorage.setItem(`${FOCAL_STORAGE_PREFIX}${mentorId}`, JSON.stringify(prefs))
  } catch {
    // ignore storage errors
  }
}

export function focalPresetToObjectPosition(preset: PortraitFocalPreset): string {
  switch (preset) {
    case 'centered':
      return '50% 42%'
    case 'closeup':
      return '50% 10%'
    case 'headroom':
    default:
      return '50% 18%'
  }
}

export function isSafeHttpsUrl(value?: string | null): boolean {
  if (!value) return true
  if (value.length > 500) return false
  try {
    const u = new URL(value)
    return u.protocol === 'https:'
  } catch {
    return false
  }
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  const s = String(value ?? '')
  const trimmed = s.trimStart()
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${s}` : s
  return `"${neutralized.replace(/"/g, '""')}"`
}
