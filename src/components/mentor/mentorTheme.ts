import type { CSSProperties } from 'react'

export interface MentorTheme {
  id: string
  name: string
  surface: string
  surfaceSoft: string
  deep: string
  accent: string
  border: string
  matte: string
  accentInk: string
}

/**
 * Eight curated, AA-accessible art-directed themes for Helpamart Mentor Studio.
 * Assigned deterministically from a public mentor identifier (slug/id) — never
 * from gender, ethnicity, or personal attributes — and shared consistently
 * between discovery cards, individual profiles, service selection, and previews.
 */
export const MENTOR_THEMES: readonly MentorTheme[] = [
  {
    id: 'forest-sage',
    name: 'Forest & Sage',
    surface: '#DFEADF',
    surfaceSoft: '#EEF4ED',
    deep: '#183C32',
    accent: '#CEF389',
    border: '#C5D6C4',
    matte: '#D8E5D7',
    accentInk: '#171917',
  },
  {
    id: 'midnight-lavender',
    name: 'Midnight & Lavender',
    surface: '#E8E3FA',
    surfaceSoft: '#F3F0FC',
    deep: '#241D48',
    accent: '#D2C8F8',
    border: '#D1C9EC',
    matte: '#E1DBF6',
    accentInk: '#171917',
  },
  {
    id: 'terracotta-sand',
    name: 'Terracotta & Sand',
    surface: '#F2E5D5',
    surfaceSoft: '#F9F2EA',
    deep: '#4A281A',
    accent: '#ECC2A7',
    border: '#DFCEB9',
    matte: '#ECDDCC',
    accentInk: '#171917',
  },
  {
    id: 'ocean-mist',
    name: 'Ocean & Mist',
    surface: '#DDEAF5',
    surfaceSoft: '#EDF4FA',
    deep: '#16384F',
    accent: '#BCD8EE',
    border: '#C3D7E8',
    matte: '#D5E4F0',
    accentInk: '#171917',
  },
  {
    id: 'charcoal-butter',
    name: 'Charcoal & Butter',
    surface: '#F7EBC0',
    surfaceSoft: '#FBF5DE',
    deep: '#2B2512',
    accent: '#EED67E',
    border: '#E4D59F',
    matte: '#F2E5B5',
    accentInk: '#171917',
  },
  {
    id: 'burgundy-rose',
    name: 'Burgundy & Rose',
    surface: '#F3DFE4',
    surfaceSoft: '#F9EEF1',
    deep: '#4B1D2B',
    accent: '#E6C0CA',
    border: '#DFC4CB',
    matte: '#EED7DD',
    accentInk: '#171917',
  },
  {
    id: 'emerald-ivory',
    name: 'Emerald & Ivory',
    surface: '#E2EFE8',
    surfaceSoft: '#F0F7F3',
    deep: '#123B2F',
    accent: '#BEE5D0',
    border: '#C7DCD1',
    matte: '#DAE9E1',
    accentInk: '#171917',
  },
  {
    id: 'indigo-periwinkle',
    name: 'Indigo & Periwinkle',
    surface: '#E3E7F8',
    surfaceSoft: '#F0F2FC',
    deep: '#1F2852',
    accent: '#C3CDF2',
    border: '#C9D0EB',
    matte: '#DCE0F4',
    accentInk: '#171917',
  },
] as const

function fnv1aHash(value: string): number {
  let hash = 2166136261
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  hash ^= hash >>> 16
  hash = Math.imul(hash, 0x85ebca6b)
  hash ^= hash >>> 13
  return hash >>> 0
}

export function getMentorTheme(identifier?: string | null): MentorTheme {
  const key = (identifier || '').trim().toLowerCase()
  if (!key) return MENTOR_THEMES[0]
  return MENTOR_THEMES[fnv1aHash(key) % MENTOR_THEMES.length]
}

export function mentorThemeVars(theme: MentorTheme): CSSProperties {
  return {
    '--mt-surface': theme.surface,
    '--mt-surface-soft': theme.surfaceSoft,
    '--mt-deep': theme.deep,
    '--mt-accent': theme.accent,
    '--mt-border': theme.border,
    '--mt-matte': theme.matte,
    '--mt-accent-ink': theme.accentInk,
  } as CSSProperties
}

export function portraitTransitionName(slug?: string | null): string | undefined {
  if (!slug) return undefined
  const safe = slug.toLowerCase().replace(/[^a-z0-9_-]/g, '-')
  return safe ? `mentor-portrait-${safe}` : undefined
}
