import { useAuth } from '@/context/AuthContext'
import { useToast } from './Toast'
import { supabase } from '@/lib/supabase'
import { useEffect, useRef, useState } from 'react'
import { Globe, ChevronDown, Check, Search } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import clsx from 'clsx'
import { useI18n } from '@/i18n'
import { LANGUAGE_BY_CODE, languageDisplayLabel, UI_SUPPORTED_LANGUAGES } from '@/i18n/catalogue'

export type LanguageSelectorProps = {
  className?: string
  align?: 'left' | 'right'
  showLabelOnMobile?: boolean
}

export function LanguageSelector({
  className,
  align = 'right',
  showLabelOnMobile = false,
}: LanguageSelectorProps = {}) {
  const { user } = useAuth()
  const { toast } = useToast()
  const { language, setLanguage, t } = useI18n()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [focused, setFocused] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const current = LANGUAGE_BY_CODE[language] ?? LANGUAGE_BY_CODE['en']

  const filtered = UI_SUPPORTED_LANGUAGES.filter(lang => {
    if (!search) return true
    const q = search.toLowerCase()
    return (
      lang.english.toLowerCase().includes(q) ||
      lang.native.toLowerCase().includes(q)
    )
  })

  useEffect(() => {
    if (open) {
      setFocused(0)
      setTimeout(() => searchRef.current?.focus(), 60)
    } else {
      setSearch('')
    }
  }, [open])

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  function handleKeyDown(e: React.KeyboardEvent) {
    if (!open) return
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setFocused(f => Math.min(f + 1, filtered.length - 1))
        break
      case 'ArrowUp':
        e.preventDefault()
        setFocused(f => Math.max(f - 1, 0))
        break
      case 'Enter':
        e.preventDefault()
        if (filtered[focused]) {
          selectLanguage(filtered[focused].code)
        }
        break
      case 'Escape':
        setOpen(false)
        break
    }
  }

  useEffect(() => {
    if (!listRef.current) return
    const item = listRef.current.children[focused] as HTMLElement | undefined
    item?.scrollIntoView({ block: 'nearest' })
  }, [focused])

  async function selectLanguage(code: string) {
    setLanguage(code)
    setOpen(false)
    setSearch('')
    if (user) {
      const { error } = await supabase.from('hm_profiles').update({ ui_language: code }).eq('id', user.id).select('id').single()
      if (error) toast('Language changed on this device. Could not save your account preference.', 'error')
    }
  }

  const triggerLabel = current.code === 'en' ? 'EN' : current.code.toUpperCase().slice(0, 2)

  return (
    <div ref={containerRef} className={clsx('relative', className)} onKeyDown={handleKeyDown}>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-expanded={open}
        aria-label={t('nav.language') || 'Language'}
        className={clsx(
          'flex items-center gap-1.5 h-10 px-3 rounded-full border transition-all duration-200 cursor-pointer text-xs font-medium',
          open
            ? 'border-ink bg-white text-ink shadow-sm'
            : 'border-ink/12 bg-white/80 text-ink/75 hover:bg-white hover:border-ink/30 hover:text-ink',
        )}
      >
        <Globe className="h-3.5 w-3.5 text-ink/70" aria-hidden="true" />
        <span className={showLabelOnMobile ? 'inline' : 'hidden sm:inline'}>{triggerLabel}</span>
        <ChevronDown
          className={clsx('h-3 w-3 transition-transform duration-200', open && 'rotate-180')}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className={clsx(
              'absolute top-full mt-2 w-64 bg-white rounded-2xl shadow-[0_20px_50px_rgba(21,21,21,0.14)] border border-warm-grey overflow-hidden z-50',
              align === 'left' ? 'left-0' : 'right-0',
            )}
            role="dialog"
            aria-label={t('nav.language') || 'Select language'}
          >
            <div className="px-3 pt-3 pb-2 border-b border-warm-grey">
              <div className="flex items-center gap-2 bg-ivory rounded-xl px-3 py-2">
                <Search className="h-3.5 w-3.5 text-secondary shrink-0" aria-hidden="true" />
                <input
                  ref={searchRef}
                  value={search}
                  onChange={e => {
                    setSearch(e.target.value)
                    setFocused(0)
                  }}
                  placeholder={t('profile.searchLanguages') || 'Search languages…'}
                  className="flex-1 bg-transparent text-sm text-ink placeholder-muted outline-none"
                  aria-label="Search languages"
                />
              </div>
            </div>

            <ul
              ref={listRef}
              role="listbox"
              aria-label={t('nav.language') || 'Languages'}
              className="py-1 max-h-56 overflow-y-auto"
            >
              {filtered.length === 0 ? (
                <li className="px-4 py-3 text-sm text-secondary text-center">
                  No languages found
                </li>
              ) : (
                filtered.map((lang, idx) => {
                  const isActive = lang.code === language
                  const isFocused = idx === focused
                  return (
                    <li
                      key={lang.code}
                      role="option"
                      aria-selected={isActive}
                      dir={lang.rtl ? 'rtl' : 'ltr'}
                    >
                      <button
                        type="button"
                        onClick={() => selectLanguage(lang.code)}
                        onMouseEnter={() => setFocused(idx)}
                        className={clsx(
                          'w-full text-left px-4 py-2.5 flex items-center justify-between gap-2 transition-colors duration-100 cursor-pointer',
                          isActive ? 'bg-lime/40' : isFocused ? 'bg-ivory' : 'hover:bg-ivory',
                        )}
                      >
                        <span className="flex flex-col min-w-0">
                          <span
                            className={clsx(
                              'text-sm font-medium truncate',
                              isActive ? 'text-ink font-semibold' : 'text-ink/85',
                            )}
                            lang={lang.code}
                          >
                            {lang.native}
                          </span>
                          {lang.code !== 'en' && (
                            <span className="text-xs text-secondary truncate">{lang.english}</span>
                          )}
                        </span>
                        {isActive && <Check className="h-3.5 w-3.5 text-ink shrink-0" aria-hidden="true" />}
                      </button>
                    </li>
                  )
                })
              )}
            </ul>

            <div className="px-4 py-2 border-t border-warm-grey">
              <p className="text-[0.6875rem] text-secondary">{languageDisplayLabel(current)}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
