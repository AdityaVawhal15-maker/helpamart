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
 * Six restrained, high-contrast personal accents derived deterministically from
 * public mentor identifiers. Never exposed as visible theme labels to visitors,
 * never used as colored frames around portraits, and requires zero DB changes.
 */
export const MENTOR_ACCENTS: readonly MentorAccent[] = [
  {
    id: 'electric-indigo',
    primary: '#5146E5',
    deep: '#4035BC',
    soft: '#E8E8FF',
    border: '#C9C6FA',
    tint: '#F5F4FF',
  },
  {
    id: 'deep-emerald',
    primary: '#123C32',
    deep: '#0D2C24',
    soft: '#E2EEE8',
    border: '#BFD4CA',
    tint: '#F2F7F5',
  },
  {
    id: 'deep-iris',
    primary: '#4035BC',
    deep: '#312798',
    soft: '#EAE8FC',
    border: '#CCC8F6',
    tint: '#F5F4FE',
  },
  {
    id: 'burgundy',
    primary: '#6E1F36',
    deep: '#561729',
    soft: '#F4E5EA',
    border: '#DEC0CA',
    tint: '#FAF3F5',
  },
  {
    id: 'deep-navy',
    primary: '#1A2E52',
    deep: '#13223D',
    soft: '#E4ECF8',
    border: '#C1D1E8',
    tint: '#F3F6FB',
  },
  {
    id: 'graphite',
    primary: '#23262F',
    deep: '#14161D',
    soft: '#ECEEF2',
    border: '#D0D3DB',
    tint: '#F6F7F9',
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
    '--mx-accent': accent.primary,
    '--mx-accent-deep': accent.deep,
    '--mx-accent-soft': accent.soft,
    '--mx-accent-border': accent.border,
    '--mx-accent-tint': accent.tint,
  } as CSSProperties
}

export function portraitTransitionName(slug?: string | null): string | undefined {
  if (!slug) return undefined
  const safe = slug.toLowerCase().replace(/[^a-z0-9_-]/g, '-')
  return safe ? `mx-portrait-${safe}` : undefined
}
