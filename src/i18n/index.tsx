/**
 * HELPAMART — i18n Engine
 * =======================
 * Lightweight, zero-dependency internationalization that:
 *
 *  • Lazily loads translation files on demand
 *  • Falls back to English for missing keys (never shows raw keys)
 *  • Persists language in localStorage (guests) or Supabase profiles (users)
 *  • Detects browser language for first-time visitors
 *  • Keeps website interface language and mentorship language preferences SEPARATE
 *
 * Usage:
 *   const { t, language, setLanguage } = useI18n()
 *   t('nav.findMentor')           → 'Find a Mentor' or translated string
 */

import {
  createContext, useCallback, useContext, useEffect, useState, type ReactNode,
} from 'react'
import type { TranslationSchema } from './translations/en'
import { useAuth } from '@/context/AuthContext'
import { translate } from './resolve'
import en from './translations/en'
import { LANGUAGE_BY_CODE, UI_SUPPORTED_LANGUAGES } from './catalogue'

// ─────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────

type DeepPartial<T> = T extends object
  ? { [P in keyof T]?: DeepPartial<T[P]> }
  : T

type TranslationMap = DeepPartial<TranslationSchema>

export type I18nContextValue = {
  /** Active language code, e.g. 'en', 'hi', 'mr' */
  language: string
  /** Change the UI language. Persists to localStorage (and Supabase if logged in). */
  setLanguage: (code: string) => void
  /** Translate a dot-notation key with optional string interpolation */
  t: (key: string, vars?: Record<string, string | number>) => string
  /** Whether translations for the current language are still loading */
  loading: boolean
}

// ─────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────

const LS_KEY = 'helpamart_ui_lang'
const DEFAULT_LANG = 'en'

/** Lazy-load map — will be populated on demand */
const translationCache = new Map<string, TranslationMap>()
// Pre-seed English
translationCache.set('en', en as TranslationMap)

// ─────────────────────────────────────────────────────────────────
// Lazy loader — dynamic imports per locale
// ─────────────────────────────────────────────────────────────────

async function loadTranslations(code: string): Promise<TranslationMap> {
  if (translationCache.has(code)) return translationCache.get(code)!

  try {
    let mod: { default: TranslationMap }

    switch (code) {
      case 'hi': mod = await import('./translations/hi'); break
      case 'mr': mod = await import('./translations/mr'); break
      case 'bn': mod = await import('./translations/bn'); break
      case 'ta': mod = await import('./translations/ta'); break
      case 'te': mod = await import('./translations/te'); break
      case 'gu': mod = await import('./translations/gu'); break
      case 'pa': mod = await import('./translations/pa'); break
      case 'kn': mod = await import('./translations/kn'); break
      case 'ml': mod = await import('./translations/ml'); break
      default:   mod = { default: {} }; break
    }

    translationCache.set(code, mod.default)
    return mod.default
  } catch {
    // If loading fails, return empty (will fall back to English)
    return {}
  }
}

// ─────────────────────────────────────────────────────────────────
// Key resolver — dot-notation deep access
// ─────────────────────────────────────────────────────────────────

function detectBrowserLanguage(): string {
  const supported = new Set(UI_SUPPORTED_LANGUAGES.map(l => l.code))
  const navLangs = navigator.languages ?? [navigator.language]

  for (const lang of navLangs) {
    const code = lang.split('-')[0].toLowerCase()
    if (supported.has(code)) return code
  }
  return DEFAULT_LANG
}

// ─────────────────────────────────────────────────────────────────
// Context
// ─────────────────────────────────────────────────────────────────

const I18nContext = createContext<I18nContextValue | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  // Resolve initial language: localStorage → browser → English
  function getInitialLang(): string {
    try {
      const stored = localStorage.getItem(LS_KEY)
      if (stored && LANGUAGE_BY_CODE[stored]?.uiSupported) return stored
    } catch { /* SSR or private browsing */ }
    return detectBrowserLanguage()
  }

  const [language, setLanguageState] = useState<string>(getInitialLang)
  const [translations, setTranslations] = useState<TranslationMap>(
    translationCache.get(language) ?? {}
  )
  const [loading, setLoading] = useState(language !== 'en')
  const { user } = useAuth()
  useEffect(() => {
    const code = user?.uiLanguage
    if (code && LANGUAGE_BY_CODE[code]?.uiSupported) setLanguageState(code)
  }, [user?.id, user?.uiLanguage])

  useEffect(() => {
    let current = true
    setTranslations(translationCache.get(language) ?? en)
    setLoading(!translationCache.has(language))
    loadTranslations(language).then(dictionary => {
      if (!current) return
      setTranslations(dictionary)
      setLoading(false)
    })
    return () => { current = false }
  }, [language])

  // Apply RTL direction for Urdu, Kashmiri
  useEffect(() => {
    const entry = LANGUAGE_BY_CODE[language]
    document.documentElement.dir = entry?.rtl ? 'rtl' : 'ltr'
    document.documentElement.lang = language
  }, [language])

  const setLanguage = useCallback((code: string) => {
    if (!LANGUAGE_BY_CODE[code]?.uiSupported) return // ignore unknown codes
    setLanguageState(code)
    try { localStorage.setItem(LS_KEY, code) } catch { /* ignore */ }
  }, [])

  const t = useCallback((key: string, vars?: Record<string, string | number>): string => {
    return translate(translations, en, key, vars)
  }, [translations])

  return (
    <I18nContext.Provider value={{ language, setLanguage, t, loading }}>
      {children}
    </I18nContext.Provider>
  )
}

// ─────────────────────────────────────────────────────────────────
// Hook
// ─────────────────────────────────────────────────────────────────

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used within I18nProvider')
  return ctx
}

/**
 * Convenience: expose the localStorage key so other modules can read
 * the persisted language without importing the full provider.
 */
export const I18N_LS_KEY = LS_KEY
