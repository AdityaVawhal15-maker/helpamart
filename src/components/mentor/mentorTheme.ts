import type { CSSProperties } from 'react'

export interface MentorAccent {
  id: string
  /** High-contrast primary interactive accent (buttons, active border, line art) */
  primary: string
  /** Darker hover state */
  deep: string
  /** Subtle tint surface for selected service / subtle chip fill */
  soft: string
  /** Soft border matching the accent */
  border: string
  /** Ultra-light wash */
  tint: string
}

/**
 * Five restrained, WCAG AA-accessible personal accents derived deterministically
 * from public mentor identifiers. Never exposed as visible theme labels, never
 * used as colored frames around portraits, and requires zero database changes.
 */
export const MENTOR_ACCENTS: readonly MentorAccent[] = [
  {
    id: 'deep-teal',
    primary: '#123D3B',
    deep: '#0C2B29',
    soft: '#E5F3EF',
    border: '#B8D8D1',
    tint: '#F3F9F7',
  },
  {
    id: 'refined-cobalt',
    primary: '#1D4E89',
    deep: '#153A66',
    soft: '#E7F0FA',
    border: '#BDD2EC',
    tint: '#F3F7FC',
  },
  {
    id: 'muted-terracotta',
    primary: '#8F4230',
    deep: '#6E3223',
    soft: '#FBEADC',
    border: '#E5C4AA',
    tint: '#FDF6F1',
  },
  {
    id: 'forest-green',
    primary: '#1F543A',
    deep: '#163D2A',
    soft: '#E5F2EA',
    border: '#BBD6C6',
    tint: '#F3F8F5',
  },
  {
    id: 'deep-plum',
    primary: '#572C5C',
    deep: '#412045',
    soft: '#EEEAFB',
    border: '#D1C5E6',
    tint: '#F7F4FB',
  },
] as const

function hashId(value: string): number {
  let h = 2166136261
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  return h >>> 0
}

export function getMentorAccent(identifier?: string | null): MentorAccent {
  const key = (identifier || '').trim().toLowerCase()
  if (!key) return MENTOR_ACCENTS[0]
  return MENTOR_ACCENTS[hashId(key) % MENTOR_ACCENTS.length]
}

export function mentorAccentVars(accent: MentorAccent): CSSProperties {
  return {
    '--hc-accent': accent.primary,
    '--hc-accent-deep': accent.deep,
    '--hc-accent-soft': accent.soft,
    '--hc-accent-border': accent.border,
    '--hc-accent-tint': accent.tint,
  } as CSSProperties
}

export function portraitTransitionName(slug?: string | null): string | undefined {
  if (!slug) return undefined
  const safe = slug.toLowerCase().replace(/[^a-z0-9_-]/g, '-')
  return safe ? `hc-portrait-${safe}` : undefined
}
