import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  ArrowRight,
  Compass,
  LayoutGrid,
  List,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { MentorDiscoveryCard, type MentorGridDensity } from '@/components/mentor/MentorDiscoveryCard'
import { clearGalleryReturnState, readGalleryReturnState, saveGalleryReturnState } from '@/components/mentor/mentorTransition'
import { FeaturedMentorStack } from '@/components/mentor-redesign/FeaturedMentorStack'
import { GoalSelector, mentorMatchesArea } from '@/components/mentor-redesign/GoalSelector'
import {
  formatConciseIdentity,
  formatShortTopic,
} from '@/components/mentor-redesign/mentorPresentation'
import { DISCOVERY_AREAS } from '@/data/taxonomy'
import { ALL_MENTORSHIP_LANGUAGES, LANGUAGE_CATALOGUE } from '@/i18n/catalogue'
import type { Mentor } from '@/types'
import '@/components/mentor-redesign/editorialMentor.css'

const EASE = [0.22, 1, 0.36, 1] as const
const LAYOUT_STORAGE_KEY = 'helpamart_find_mentor_layout_v7'

type SortOption = 'relevance' | 'price-asc' | 'price-desc' | 'experience-desc' | 'availability'

const GOAL_SUGGESTION_TEMPLATES = [
  { label: 'Get career guidance', query: 'Career', matchTerms: ['career', 'leadership'] },
  { label: 'Prepare for an interview', query: 'Interview', matchTerms: ['interview'] },
  { label: 'Learn AI and engineering', query: 'AI', matchTerms: ['ai', 'technology', 'engineering', 'software'] },
  { label: 'Start a business', query: 'Startup', matchTerms: ['startup', 'business', 'entrepreneurship'] },
  { label: 'Review my portfolio', query: 'Design', matchTerms: ['design', 'portfolio'] },
  { label: 'Plan my studies', query: 'Education', matchTerms: ['education', 'jee', 'neet', 'study'] },
]

function parseArr(val: unknown): any[] {
  if (Array.isArray(val)) return val
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

function readStoredLayout(): MentorGridDensity {
  if (typeof window === 'undefined') return 'comfortable'
  try {
    return window.localStorage.getItem(LAYOUT_STORAGE_KEY) === 'compact'
      ? 'compact'
      : 'comfortable'
  } catch {
    return 'comfortable'
  }
}

function nextEnabledWeekdayOffset(mentor: Mentor): number {
  const rules = Array.isArray(mentor.availability) ? mentor.availability.filter(r => r.enabled) : []
  if (rules.length === 0) return 99
  const today = new Date().getDay()
  let best = 99
  for (const r of rules) {
    const diff = (r.weekday - today + 7) % 7
    const adjusted = diff === 0 ? 7 : diff
    if (adjusted < best) best = adjusted
  }
  return best
}

function isPointerOutsideDialog(e: React.PointerEvent<HTMLDialogElement>) {
  const r = e.currentTarget.getBoundingClientRect()
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
}

export default function FindMentor() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const reduceMotion = useReducedMotion()

  const [offset, setOffset] = useState(0)
  const [retrySeed, setRetrySeed] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [liveMentors, setLiveMentors] = useState<Mentor[]>([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [layoutMode, setLayoutMode] = useState<MentorGridDensity>(readStoredLayout)

  const q = params.get('q') || ''
  const category = params.get('category') || ''
  const lang = params.get('lang') || ''
  const exp = params.get('exp') || ''
  const price = params.get('price') || ''
  const avail = params.get('avail') || ''
  const sessionFormat = params.get('format') || ''
  const verifiedOnly = params.get('verified') === '1'
  const sort = (params.get('sort') as SortOption) || 'relevance'

  const [searchInput, setSearchInput] = useState(q)
  const [searchOpen, setSearchOpen] = useState(false)
  const [highlightedIdx, setHighlightedIdx] = useState(-1)
  const searchWrapRef = useRef<HTMLDivElement>(null)
  const filterDialogRef = useRef<HTMLDialogElement>(null)
  const pressedOutsideRef = useRef(false)

  // Draft drawer filters so Apply Filters feels deliberate
  const [draftLang, setDraftLang] = useState(lang)
  const [draftExp, setDraftExp] = useState(exp)
  const [draftPrice, setDraftPrice] = useState(price)
  const [draftAvail, setDraftAvail] = useState(avail)
  const [draftFormat, setDraftFormat] = useState(sessionFormat)
  const [draftVerified, setDraftVerified] = useState(verifiedOnly)
  const [draftCategory, setDraftCategory] = useState(category)

  useEffect(() => {
    setSearchInput(q)
  }, [q])

  useEffect(() => {
    if (!drawerOpen) return
    setDraftLang(lang)
    setDraftExp(exp)
    setDraftPrice(price)
    setDraftAvail(avail)
    setDraftFormat(sessionFormat)
    setDraftVerified(verifiedOnly)
    setDraftCategory(category)
  }, [drawerOpen, lang, exp, price, avail, sessionFormat, verifiedOnly, category])

  useEffect(() => {
    if (loading) return
    const saved = readGalleryReturnState()
    if (!saved) return
    clearGalleryReturnState()
    if (saved.scrollY > 40) {
      requestAnimationFrame(() => window.scrollTo({ top: saved.scrollY, behavior: 'instant' }))
    }
  }, [loading])

  useEffect(() => {
    const dialog = filterDialogRef.current
    if (!dialog) return
    if (drawerOpen) {
      if (!dialog.open) dialog.showModal()
    } else if (dialog.open) {
      dialog.close()
    }
  }, [drawerOpen])

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (!searchWrapRef.current?.contains(e.target as Node)) {
        setSearchOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setFetchError(null)

    async function fetchMentors() {
      try {
        const { data, error } = await supabase
          .from('hm_mentors')
          .select('*')
          .eq('status', 'published')
          .is('archived_at', null)
          .order('published_at', { ascending: false })
          .order('id')
          .range(offset, offset + 59)

        if (cancelled) return
        if (error) {
          setFetchError(error.message || 'Unable to load mentors right now.')
          setLiveMentors([])
          return
        }
        if (!Array.isArray(data)) {
          setLiveMentors([])
          return
        }

        const mentorIds = data.map((row: any) => row.id).filter(Boolean)
        const activeServicesByMentor = new Map<string, any[]>()
        if (mentorIds.length > 0) {
          const { data: svcRows } = await supabase
            .from('hm_mentor_services')
            .select('id,mentor_id,title,description,duration_minutes,price_cents,currency,format,active')
            .in('mentor_id', mentorIds)
            .eq('active', true)
            .order('sort_order')

          if (Array.isArray(svcRows)) {
            for (const svc of svcRows) {
              const list = activeServicesByMentor.get(svc.mentor_id) || []
              list.push({
                id: svc.id,
                title: svc.title,
                description: svc.description || '',
                durationMinutes: svc.duration_minutes,
                priceCents: svc.price_cents,
                currency: svc.currency || 'INR',
                format: svc.format || 'online',
                active: true,
              })
              activeServicesByMentor.set(svc.mentor_id, list)
            }
          }
        }

        const mapped: Mentor[] = data.map((row: any) => {
          const normalized = activeServicesByMentor.get(row.id)
          const rawServices = parseArr(row.services).filter((s: any) => s?.active !== false)
          const services = normalized && normalized.length > 0 ? normalized : rawServices
          const positivePrices = services
            .map((s: any) => (typeof s?.priceCents === 'number' && s.priceCents >= 0 ? s.priceCents : null))
            .filter((p: any): p is number => p !== null)

          return {
            id: row.id,
            slug: row.slug,
            name: row.name || '',
            role: row.role || '',
            company: row.company || '',
            location: row.location || '',
            intro: row.intro || '',
            about: row.about || '',
            photoUrl: row.photo_url || null,
            languages: parseArr(row.languages).length > 0 ? parseArr(row.languages) : ['English'],
            yearsExperience: row.years_experience ?? null,
            linkedinUrl: row.linkedin_url || null,
            websiteUrl: row.website_url || null,
            education: parseArr(row.education),
            companies: parseArr(row.companies),
            achievements: parseArr(row.achievements),
            verificationState: row.verification_state,
            isVerified: row.is_verified === true,
            status: row.status || 'published',
            timezone: row.timezone || 'Asia/Kolkata',
            bufferMinutes: row.buffer_minutes ?? 15,
            advanceDays: row.advance_days ?? 30,
            minNoticeHours: row.min_notice_hours ?? 24,
            maxBookingsPerDay: row.max_bookings_per_day ?? 4,
            categories: parseArr(row.categories),
            skills: parseArr(row.skills),
            services,
            availability: parseArr(row.availability),
            startingPriceCents: positivePrices.length > 0 ? Math.min(...positivePrices) : null,
            availabilityPreview: row.availability_preview ?? null,
          }
        })

        setHasMore(mapped.length === 60)
        setLiveMentors(old =>
          offset ? [...old, ...mapped.filter(item => !old.some(x => x.id === item.id))] : mapped,
        )
      } catch (err: any) {
        if (!cancelled) {
          setFetchError(err?.message || 'Unable to connect to mentor directory.')
          setLiveMentors([])
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchMentors()
    return () => {
      cancelled = true
    }
  }, [offset, retrySeed])

  // Derive genuine capabilities supported by published mentors (never invent unsupported filters)
  const capabilities = useMemo(() => {
    const formats = new Set<string>()
    const spoken = new Set<string>()
    const topics = new Map<string, number>()
    let hasFree = false
    let hasVerified = false
    let hasAvailability = false

    for (const m of liveMentors) {
      if (m.isVerified) hasVerified = true
      if (Array.isArray(m.availability) && m.availability.some(r => r.enabled)) hasAvailability = true
      for (const s of m.services || []) {
        if (s?.active === false) continue
        if (s?.format) formats.add(s.format)
        if (s?.priceCents === 0) hasFree = true
      }
      for (const l of m.languages || []) {
        if (l) spoken.add(l)
      }
      for (const raw of [...(m.categories || []), ...(m.skills || [])]) {
        const clean = formatShortTopic(raw)
        topics.set(clean, (topics.get(clean) || 0) + 1)
      }
    }

    return {
      formats: Array.from(formats),
      spoken: Array.from(spoken),
      hasFree,
      hasVerified,
      hasAvailability,
      topTopics: Array.from(topics.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([t]) => t),
    }
  }, [liveMentors])

  const contextualSuggestions = useMemo(() => {
    if (liveMentors.length === 0) return []
    const lowerTags = new Set(
      liveMentors.flatMap(m =>
        [...(m.categories || []), ...(m.skills || [])].map(s => s.toLowerCase()),
      ),
    )
    const matched = GOAL_SUGGESTION_TEMPLATES.filter(tpl =>
      tpl.matchTerms.some(term => [...lowerTags].some(tag => tag.includes(term))),
    )
    if (matched.length > 0) return matched.slice(0, 4)
    return capabilities.topTopics.slice(0, 4).map(topic => ({
      label: topic,
      query: topic,
      matchTerms: [topic.toLowerCase()],
    }))
  }, [liveMentors, capabilities.topTopics])

  const filteredMentors = useMemo(() => {
    let list = [...liveMentors]

    if (category) {
      list = list.filter(m => mentorMatchesArea(m, category))
    }

    if (q.trim()) {
      const lower = q.trim().toLowerCase()
      list = list.filter(
        m =>
          m.name.toLowerCase().includes(lower) ||
          m.role.toLowerCase().includes(lower) ||
          m.company.toLowerCase().includes(lower) ||
          m.intro.toLowerCase().includes(lower) ||
          m.categories.some(c => c.toLowerCase().includes(lower)) ||
          m.skills.some(s => s.toLowerCase().includes(lower)),
      )
    }

    if (lang) {
      const targetEntry = LANGUAGE_CATALOGUE.find(
        l =>
          l.code.toLowerCase() === lang.toLowerCase() ||
          l.english.toLowerCase() === lang.toLowerCase(),
      )
      const targetCodes = new Set(
        [
          lang.toLowerCase(),
          targetEntry?.code.toLowerCase(),
          targetEntry?.english.toLowerCase(),
          targetEntry?.native.toLowerCase(),
        ].filter(Boolean) as string[],
      )
      list = list.filter(m =>
        (m.languages || []).some(ml => targetCodes.has(String(ml).toLowerCase())),
      )
    }

    if (exp) {
      const minYrs = Number(exp)
      if (Number.isFinite(minYrs) && minYrs > 0) {
        list = list.filter(m => typeof m.yearsExperience === 'number' && m.yearsExperience >= minYrs)
      }
    }

    if (sessionFormat) {
      list = list.filter(m =>
        (m.services || []).some(s => s?.active !== false && s?.format === sessionFormat),
      )
    }

    if (verifiedOnly) {
      list = list.filter(m => m.isVerified === true)
    }

    if (price) {
      list = list.filter(m => {
        const cents = m.startingPriceCents
        if (price === 'free') return cents === 0
        if (typeof cents !== 'number' || cents <= 0) return false
        const inr = cents / 100
        if (price === 'under-300') return inr < 300
        if (price === '300-1000') return inr >= 300 && inr <= 1000
        if (price === '1000-plus') return inr > 1000
        return true
      })
    }

    if (avail) {
      list = list.filter(m => {
        const enabled = Array.isArray(m.availability) ? m.availability.filter(r => r.enabled) : []
        if (avail === 'configured') return enabled.length > 0
        if (avail === 'weekdays') return enabled.some(r => r.weekday >= 1 && r.weekday <= 5)
        if (avail === 'weekends') return enabled.some(r => r.weekday === 0 || r.weekday === 6)
        return true
      })
    }

    if (sort === 'price-asc') {
      list.sort((a, b) => (a.startingPriceCents ?? Number.MAX_SAFE_INTEGER) - (b.startingPriceCents ?? Number.MAX_SAFE_INTEGER))
    } else if (sort === 'price-desc') {
      list.sort((a, b) => (b.startingPriceCents ?? -1) - (a.startingPriceCents ?? -1))
    } else if (sort === 'experience-desc') {
      list.sort((a, b) => (b.yearsExperience ?? -1) - (a.yearsExperience ?? -1))
    } else if (sort === 'availability') {
      list.sort((a, b) => nextEnabledWeekdayOffset(a) - nextEnabledWeekdayOffset(b))
    }

    return list
  }, [liveMentors, category, q, lang, exp, sessionFormat, verifiedOnly, price, avail, sort])

  const comboboxItems = useMemo(() => {
    const term = searchInput.trim().toLowerCase()
    const items: Array<
      | { kind: 'goal'; id: string; label: string; meta: string; query: string }
      | { kind: 'mentor'; id: string; label: string; meta: string; slug: string }
    > = []

    const topicMatches = (
      term
        ? capabilities.topTopics.filter(t => t.toLowerCase().includes(term))
        : contextualSuggestions.map(s => s.query)
    ).slice(0, 3)

    for (const topic of topicMatches) {
      items.push({
        kind: 'goal',
        id: `goal-${topic}`,
        label: topic,
        meta: 'Topic / Expertise',
        query: topic,
      })
    }

    const mentorMatches = (
      term
        ? liveMentors.filter(
            m =>
              m.name.toLowerCase().includes(term) ||
              m.role.toLowerCase().includes(term) ||
              m.categories.some(c => c.toLowerCase().includes(term)) ||
              m.skills.some(s => s.toLowerCase().includes(term)),
          )
        : liveMentors
    ).slice(0, 4)

    for (const m of mentorMatches) {
      items.push({
        kind: 'mentor',
        id: `mentor-${m.id}`,
        label: m.name,
        meta: formatConciseIdentity(m.role, m.company),
        slug: m.slug,
      })
    }

    return items
  }, [searchInput, capabilities.topTopics, contextualSuggestions, liveMentors])

  function updateParam(key: string, val: string) {
    const next = new URLSearchParams(params)
    if (!val) next.delete(key)
    else next.set(key, val)
    setParams(next)
  }

  function clearAllFilters() {
    setSearchInput('')
    setSearchOpen(false)
    setParams({})
  }

  function applyDrawerFilters() {
    const next = new URLSearchParams(params)
    const entries: Array<[string, string]> = [
      ['category', draftCategory],
      ['lang', draftLang],
      ['exp', draftExp],
      ['price', draftPrice],
      ['avail', draftAvail],
      ['format', draftFormat],
      ['verified', draftVerified ? '1' : ''],
    ]
    for (const [k, v] of entries) {
      if (!v) next.delete(k)
      else next.set(k, v)
    }
    setParams(next)
    setDrawerOpen(false)
  }

  function handleLayoutChange(next: MentorGridDensity) {
    setLayoutMode(next)
    try {
      window.localStorage.setItem(LAYOUT_STORAGE_KEY, next)
    } catch {
      // ignore storage errors
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (highlightedIdx >= 0 && comboboxItems[highlightedIdx]) {
      const item = comboboxItems[highlightedIdx]
      setSearchOpen(false)
      setHighlightedIdx(-1)
      if (item.kind === 'mentor') {
        saveGalleryReturnState(window.location.search)
        navigate(`/mentor/${item.slug}`)
      } else {
        setSearchInput(item.query)
        updateParam('q', item.query)
      }
      return
    }
    setSearchOpen(false)
    updateParam('q', searchInput.trim())
  }

  const activeFilterCount =
    (category ? 1 : 0) +
    (lang ? 1 : 0) +
    (exp ? 1 : 0) +
    (price ? 1 : 0) +
    (avail ? 1 : 0) +
    (sessionFormat ? 1 : 0) +
    (verifiedOnly ? 1 : 0)

  const activeChips: Array<{ key: string; label: string }> = []
  if (q) activeChips.push({ key: 'q', label: `"${q}"` })
  if (category) {
    const foundArea = DISCOVERY_AREAS.find(a => a.id === category)
    activeChips.push({ key: 'category', label: foundArea ? foundArea.shortLabel : category })
  }
  if (lang) {
    const entry = LANGUAGE_CATALOGUE.find(
      l => l.code === lang || l.english.toLowerCase() === lang.toLowerCase(),
    )
    activeChips.push({ key: 'lang', label: entry?.english || lang })
  }
  if (exp) activeChips.push({ key: 'exp', label: `${exp}+ years` })
  if (sessionFormat) activeChips.push({ key: 'format', label: sessionFormat })
  if (verifiedOnly) activeChips.push({ key: 'verified', label: 'Verified only' })
  if (price) {
    const map: Record<string, string> = {
      free: 'Free session',
      'under-300': 'Under ₹300',
      '300-1000': '₹300 – ₹1,000',
      '1000-plus': '₹1,000+',
    }
    activeChips.push({ key: 'price', label: map[price] || price })
  }
  if (avail) {
    const map: Record<string, string> = {
      configured: 'Open schedule',
      weekdays: 'Weekdays',
      weekends: 'Weekends',
    }
    activeChips.push({ key: 'avail', label: map[avail] || avail })
  }

  const heroStackMentors =
    category || q.trim()
      ? filteredMentors.slice(0, 3)
      : liveMentors

  const availableLanguageOptions = useMemo(() => {
    if (capabilities.spoken.length === 0) return ALL_MENTORSHIP_LANGUAGES
    const spokenSet = new Set(capabilities.spoken.map(s => s.toLowerCase()))
    const matched = ALL_MENTORSHIP_LANGUAGES.filter(
      l => spokenSet.has(l.english.toLowerCase()) || spokenSet.has(l.code.toLowerCase()),
    )
    return matched.length > 0 ? matched : ALL_MENTORSHIP_LANGUAGES
  }, [capabilities.spoken])

  return (
    <main id="main-content" className="hm-ed-scope min-h-screen bg-[#FAF7F2] text-[#201E20]">
      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          SECTION A — ASYMMETRIC DISCOVERY HERO (Compact + High Priority)
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="border-b border-[#E6DFDA] pt-24 pb-10 sm:pt-28 sm:pb-12 lg:pt-30 lg:pb-14">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-7 lg:px-12 xl:px-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left ~58%: Headline + Combobox Search + Contextual Suggestions */}
            <div className="lg:col-span-7">
              <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#722F42] mb-3.5">
                FIND A MENTOR
              </p>

              <h1 className="hm-ed-hero-title text-[#201E20] max-w-[14ch] sm:max-w-[15ch]">
                Who can help you take the{' '}
                <span className="text-[#501C2B]">next step?</span>
              </h1>

              <p className="mt-4 text-[17px] sm:text-[18px] leading-[1.58] text-[#615D60] max-w-[46ch]">
                Explore mentors by what you want to achieve, from your first interview to
                your next big idea.
              </p>

              {/* Prominent Accessible Discovery Search */}
              <div ref={searchWrapRef} className="relative mt-7 max-w-[650px]">
                <search>
                  <form
                    onSubmit={handleSearchSubmit}
                    className="flex items-center gap-2 rounded-2xl border border-[#D9D5D1] bg-[#FFFFFF] p-2 shadow-[0_8px_28px_rgba(32,30,32,0.06)] focus-within:border-[#501C2B] focus-within:shadow-[0_12px_32px_rgba(80,28,43,0.1)] transition-all min-h-[62px]"
                  >
                    <Search
                      className="ml-3 h-5 w-5 text-[#615D60] shrink-0"
                      aria-hidden="true"
                    />
                    <label htmlFor="mentor-discovery-search" className="visually-hidden">
                      Search mentors, skills or goals
                    </label>
                    <input
                      id="mentor-discovery-search"
                      type="text"
                      inputMode="search"
                      role="combobox"
                      aria-expanded={searchOpen && comboboxItems.length > 0}
                      aria-controls="mentor-search-suggestions"
                      aria-activedescendant={
                        highlightedIdx >= 0 && comboboxItems[highlightedIdx]
                          ? comboboxItems[highlightedIdx].id
                          : undefined
                      }
                      aria-autocomplete="list"
                      value={searchInput}
                      onFocus={() => setSearchOpen(true)}
                      onChange={e => {
                        setSearchInput(e.target.value)
                        setSearchOpen(true)
                        setHighlightedIdx(-1)
                        if (e.target.value === '' && q) updateParam('q', '')
                      }}
                      onKeyDown={e => {
                        if (e.key === 'ArrowDown') {
                          e.preventDefault()
                          setSearchOpen(true)
                          setHighlightedIdx(idx =>
                            comboboxItems.length === 0 ? -1 : (idx + 1) % comboboxItems.length,
                          )
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault()
                          setHighlightedIdx(idx =>
                            comboboxItems.length === 0
                              ? -1
                              : (idx - 1 + comboboxItems.length) % comboboxItems.length,
                          )
                        } else if (e.key === 'Escape') {
                          if (searchOpen) e.preventDefault()
                          setSearchOpen(false)
                          setHighlightedIdx(-1)
                        }
                      }}
                      placeholder="Search mentors, skills or goals"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      className="w-full min-w-0 bg-transparent text-[16px] text-[#201E20] placeholder:text-[#615D60] focus:outline-none py-2 px-1"
                    />
                    {searchInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchInput('')
                          setHighlightedIdx(-1)
                          updateParam('q', '')
                        }}
                        aria-label="Clear search query"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[#615D60] hover:bg-[#F3EDE6] hover:text-[#201E20] transition-colors shrink-0 cursor-pointer"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="submit"
                      className="hm-ed-btn-primary !min-h-[46px] !px-5 !rounded-xl shrink-0"
                    >
                      Search
                    </button>
                  </form>
                </search>

                {/* Refined Keyboard-Navigable Suggestion Panel */}
                {searchOpen && comboboxItems.length > 0 && (
                  <div
                    id="mentor-search-suggestions"
                    role="listbox"
                    aria-label="Suggested mentors and topics"
                    className="absolute left-0 right-0 top-full z-40 mt-2 rounded-2xl border border-[#E6DFDA] bg-[#FFFFFF] p-2 shadow-[0_20px_48px_rgba(32,30,32,0.14)]"
                  >
                    {comboboxItems.map((item, idx) => {
                      const isActive = idx === highlightedIdx
                      return (
                        <button
                          key={item.id}
                          id={item.id}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          onMouseEnter={() => setHighlightedIdx(idx)}
                          onClick={() => {
                            setSearchOpen(false)
                            setHighlightedIdx(-1)
                            if (item.kind === 'mentor') {
                              saveGalleryReturnState(window.location.search)
                              navigate(`/mentor/${item.slug}`)
                            } else {
                              setSearchInput(item.query)
                              updateParam('q', item.query)
                            }
                          }}
                          className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors cursor-pointer min-h-[44px] ${
                            isActive ? 'bg-[#F3EDE6]' : 'hover:bg-[#FAF7F2]'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-display text-[14.5px] font-semibold text-[#201E20] truncate">
                              {item.label}
                            </p>
                            <p className="text-[12.5px] text-[#615D60] truncate">{item.meta}</p>
                          </div>
                          <ArrowRight className="h-4 w-4 text-[#722F42] shrink-0" aria-hidden="true" />
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Up to 4 Contextual Goal Suggestions backed by real published mentors */}
              {contextualSuggestions.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-2 max-w-[650px]">
                  {contextualSuggestions.map(chip => {
                    const active = q.toLowerCase() === chip.query.toLowerCase()
                    return (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => {
                          setSearchInput(active ? '' : chip.query)
                          updateParam('q', active ? '' : chip.query)
                        }}
                        aria-pressed={active}
                        className={`rounded-xl border px-3.5 min-h-[38px] text-[13.5px] font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#501C2B] text-[#FAF7F2] border-[#501C2B]'
                            : 'bg-[#FFFFFF] border-[#E6DFDA] text-[#201E20] hover:border-[#722F42]'
                        }`}
                      >
                        {chip.label}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Right ~42%: Interactive Layered Portrait Collection (hidden on phones to prioritize results) */}
            <div className="hidden md:block lg:col-span-5">
              <FeaturedMentorStack
                mentors={heroStackMentors}
                isFiltering={Boolean(q.trim() || category)}
                loading={loading}
              />
            </div>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          SECTION B — BROWSE BY GOAL
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <GoalSelector
        mentors={liveMentors}
        activeCategory={category}
        onSelectCategory={val => updateParam('category', val)}
        loading={loading}
      />

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          SECTION C — STICKY DISCOVERY TOOLBAR
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <div className="sticky top-[68px] z-30 border-y border-[#E6DFDA] bg-[#FAF7F2]/95 backdrop-blur-xs">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-7 lg:px-12 xl:px-16 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="font-display text-[17px] font-bold text-[#201E20]">
              Explore mentors
            </h2>
            <span
              role="status"
              aria-live="polite"
              className="rounded-lg bg-[#F3EDE6] border border-[#E6DFDA] px-2.5 py-0.5 text-[13px] font-semibold text-[#501C2B] tabular-nums"
            >
              {loading ? 'Loading…' : `${filteredMentors.length} ${filteredMentors.length === 1 ? 'result' : 'results'}`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-expanded={drawerOpen}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 min-h-[44px] text-[14px] font-display font-semibold transition-colors cursor-pointer ${
                activeFilterCount > 0
                  ? 'bg-[#501C2B] text-[#FAF7F2] border-[#501C2B]'
                  : 'bg-[#FFFFFF] text-[#201E20] border-[#D9D5D1] hover:border-[#501C2B]'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FAF7F2] px-1.5 text-[11px] font-bold text-[#501C2B]">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <div className="flex items-center gap-1.5">
              <label htmlFor="mentor-sort-select" className="visually-hidden">
                Sort mentors
              </label>
              <select
                id="mentor-sort-select"
                value={sort}
                onChange={e => updateParam('sort', e.target.value === 'relevance' ? '' : e.target.value)}
                className="rounded-xl border border-[#D9D5D1] bg-[#FFFFFF] px-3 min-h-[44px] text-[14px] font-medium text-[#201E20] focus:border-[#501C2B] focus:outline-none cursor-pointer"
              >
                <option value="relevance">Sort: Relevance</option>
                <option value="price-asc">Price: Low to high</option>
                <option value="price-desc">Price: High to low</option>
                <option value="experience-desc">Experience: Most first</option>
                {capabilities.hasAvailability && (
                  <option value="availability">Earliest availability</option>
                )}
              </select>
            </div>

            <div
              role="group"
              aria-label="Results view layout"
              className="hidden sm:inline-flex items-center rounded-xl border border-[#D9D5D1] bg-[#FFFFFF] p-1"
            >
              <button
                type="button"
                onClick={() => handleLayoutChange('comfortable')}
                aria-pressed={layoutMode === 'comfortable'}
                aria-label="Grid cards layout"
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 min-h-[34px] text-[13px] font-semibold transition-colors cursor-pointer ${
                  layoutMode === 'comfortable'
                    ? 'bg-[#501C2B] text-[#FAF7F2]'
                    : 'text-[#615D60] hover:text-[#201E20]'
                }`}
              >
                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                <span>Grid</span>
              </button>
              <button
                type="button"
                onClick={() => handleLayoutChange('compact')}
                aria-pressed={layoutMode === 'compact'}
                aria-label="List layout"
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 min-h-[34px] text-[13px] font-semibold transition-colors cursor-pointer ${
                  layoutMode === 'compact'
                    ? 'bg-[#501C2B] text-[#FAF7F2]'
                    : 'text-[#615D60] hover:text-[#201E20]'
                }`}
              >
                <List className="h-4 w-4" aria-hidden="true" />
                <span>List</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          SECTION D & E — 2-COLUMN HORIZONTAL DISCOVERY CARDS
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="mx-auto max-w-[1360px] px-4 sm:px-7 lg:px-12 xl:px-16 py-8 sm:py-10 pb-20">
        {activeChips.length > 0 && (
          <div className="mb-6 flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-medium text-[#615D60] mr-1">Active:</span>
            {activeChips.map(chip => (
              <button
                key={chip.key}
                type="button"
                onClick={() => {
                  if (chip.key === 'q') setSearchInput('')
                  updateParam(chip.key, '')
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#F3EDE6] border border-[#D9D5D1] px-3 min-h-[36px] text-[13px] font-medium text-[#201E20] hover:border-[#501C2B] cursor-pointer"
              >
                <span>{chip.label}</span>
                <X className="h-3.5 w-3.5 text-[#501C2B]" aria-hidden="true" />
              </button>
            ))}
            <button
              type="button"
              onClick={clearAllFilters}
              className="text-[13px] font-semibold text-[#501C2B] underline underline-offset-4 px-2 min-h-[36px] cursor-pointer"
            >
              Clear all
            </button>
          </div>
        )}

        {fetchError ? (
          <div
            role="alert"
            className="mx-auto max-w-xl rounded-[22px] border border-[#E7C5C3] bg-[#FFFFFF] p-8 text-center shadow-xs"
          >
            <AlertCircle className="mx-auto h-8 w-8 text-[#501C2B] mb-3" aria-hidden="true" />
            <h3 className="hm-ed-display text-xl font-bold text-[#201E20]">
              Unable to load mentors right now.
            </h3>
            <p className="mt-2 text-[15px] text-[#615D60]">
              Your active search and filters are still preserved. Please try refreshing the
              directory.
            </p>
            <button
              type="button"
              onClick={() => setRetrySeed(s => s + 1)}
              className="hm-ed-btn-primary mt-5"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Try again
            </button>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[0, 1, 2, 3].map(i => (
              <div
                key={i}
                className="h-[310px] rounded-[22px] border border-[#E6DFDA] bg-[#FFFFFF] flex overflow-hidden animate-pulse"
                aria-hidden="true"
              >
                <div className="w-[38%] bg-[#F3EDE6]" />
                <div className="flex-1 p-6 space-y-4">
                  <div className="h-6 w-2/3 rounded-lg bg-[#F3EDE6]" />
                  <div className="h-4 w-1/2 rounded-lg bg-[#F3EDE6]" />
                  <div className="h-16 w-full rounded-lg bg-[#F3EDE6]" />
                  <div className="h-10 w-36 rounded-xl bg-[#F3EDE6] mt-auto" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredMentors.length === 0 ? (
          <div className="mx-auto max-w-2xl rounded-[26px] border border-[#E6DFDA] bg-[#FFFFFF] p-8 sm:p-12 text-center shadow-xs">
            <span className="mx-auto mb-5 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3EDE6] text-[#501C2B]">
              <Compass className="h-6 w-6" aria-hidden="true" />
            </span>
            <h3 className="hm-ed-display text-2xl sm:text-[28px] font-bold text-[#201E20]">
              Let&apos;s try a different approach.
            </h3>
            <p className="mt-2.5 text-[16px] text-[#615D60] max-w-md mx-auto">
              We couldn&apos;t find a mentor matching all of your preferences.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button type="button" onClick={clearAllFilters} className="hm-ed-btn-primary">
                Clear filters
              </button>
              <Link to="/find-mentor" onClick={clearAllFilters} className="hm-ed-btn-secondary">
                Explore all mentors
              </Link>
            </div>

            {capabilities.topTopics.length > 0 && (
              <div className="mt-8 pt-6 border-t border-[#E6DFDA]">
                <p className="text-[13px] font-semibold text-[#615D60] mb-3">
                  Available expertise areas
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {capabilities.topTopics.map(topic => (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => {
                        setSearchInput(topic)
                        setParams({ q: topic })
                      }}
                      className="rounded-xl border border-[#E6DFDA] bg-[#FAF7F2] px-3.5 min-h-[38px] text-[13px] font-medium text-[#201E20] hover:border-[#501C2B]"
                    >
                      {topic}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <motion.div
            layout={!reduceMotion}
            className={
              layoutMode === 'compact'
                ? 'mx-auto max-w-[980px] flex flex-col gap-5'
                : 'grid grid-cols-1 lg:grid-cols-2 gap-6'
            }
          >
            <AnimatePresence initial={false}>
              {filteredMentors.map((mentor, idx) => (
                <motion.div
                  key={mentor.id}
                  layout={!reduceMotion}
                  initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, scale: 0.98 }}
                  transition={{
                    duration: 0.28,
                    delay: Math.min(idx * 0.035, 0.2),
                    ease: EASE,
                  }}
                >
                  <MentorDiscoveryCard
                    mentor={mentor}
                    variant="editorial-horizontal"
                    density={layoutMode}
                    eager={idx < 4}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}

        {hasMore && !loading && !fetchError && (
          <div className="mt-10 text-center">
            <button type="button" onClick={() => setOffset(o => o + 60)} className="hm-ed-btn-secondary">
              Load more mentors
            </button>
          </div>
        )}
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          NATIVE ACCESSIBLE FILTER DRAWER / MOBILE SHEET (<dialog>)
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <dialog
        ref={filterDialogRef}
        aria-labelledby="hm-filter-drawer-title"
        onCancel={e => {
          e.preventDefault()
          setDrawerOpen(false)
        }}
        onPointerDown={e => {
          pressedOutsideRef.current = isPointerOutsideDialog(e)
        }}
        onPointerUp={e => {
          if (pressedOutsideRef.current && isPointerOutsideDialog(e)) {
            setDrawerOpen(false)
          }
          pressedOutsideRef.current = false
        }}
        className="hm-filter-drawer"
      >
        <div className="flex h-full max-h-[inherit] flex-col">
          <div className="flex items-center justify-between border-b border-[#E6DFDA] px-6 py-4">
            <h1 id="hm-filter-drawer-title" className="font-display text-[19px] font-bold text-[#201E20]">
              Refine mentors
            </h1>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close filters"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#E6DFDA] text-[#201E20] hover:bg-[#F3EDE6] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
            {/* Goal / Expertise */}
            <div>
              <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-[#615D60] mb-2.5">
                Expertise area
              </p>
              <div className="space-y-1.5">
                {DISCOVERY_AREAS.map(area => {
                  const active = draftCategory === area.id || draftCategory.toLowerCase() === area.matchCategories[0].toLowerCase()
                  return (
                    <button
                      key={area.id}
                      type="button"
                      onClick={() => setDraftCategory(active ? '' : area.id)}
                      aria-pressed={active}
                      className={`w-full text-left rounded-xl border px-3.5 min-h-[44px] text-[14px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#501C2B] text-[#FAF7F2] border-[#501C2B]'
                          : 'bg-[#FAF7F2] border-[#E6DFDA] text-[#201E20] hover:border-[#722F42]'
                      }`}
                    >
                      {area.title}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Session Format (exposed when real formats exist) */}
            {capabilities.formats.length > 0 && (
              <div>
                <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-[#615D60] mb-2.5">
                  Session type
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: 'Any format', val: '' },
                    ...capabilities.formats.map(f => ({
                      label: f === 'online' ? 'Online 1:1' : f === 'in-person' ? 'In-person' : 'Online & In-person',
                      val: f,
                    })),
                  ].map(opt => (
                    <button
                      key={opt.val || 'any-fmt'}
                      type="button"
                      aria-pressed={draftFormat === opt.val}
                      onClick={() => setDraftFormat(opt.val)}
                      className={`rounded-xl border px-3 min-h-[44px] text-[13.5px] font-medium transition-colors cursor-pointer ${
                        draftFormat === opt.val
                          ? 'bg-[#501C2B] text-[#FAF7F2] border-[#501C2B]'
                          : 'bg-[#FAF7F2] border-[#E6DFDA] text-[#201E20] hover:border-[#722F42]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Price Range */}
            <div>
              <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-[#615D60] mb-2.5">
                Starting session price
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Any price', val: '' },
                  ...(capabilities.hasFree ? [{ label: 'Free session', val: 'free' }] : []),
                  { label: 'Under ₹300', val: 'under-300' },
                  { label: '₹300 – ₹1,000', val: '300-1000' },
                  { label: '₹1,000+', val: '1000-plus' },
                ].map(opt => (
                  <button
                    key={opt.label}
                    type="button"
                    aria-pressed={draftPrice === opt.val}
                    onClick={() => setDraftPrice(opt.val)}
                    className={`rounded-xl border px-3 min-h-[44px] text-[13.5px] font-medium transition-colors cursor-pointer ${
                      draftPrice === opt.val
                        ? 'bg-[#501C2B] text-[#FAF7F2] border-[#501C2B]'
                        : 'bg-[#FAF7F2] border-[#E6DFDA] text-[#201E20] hover:border-[#722F42]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Experience */}
            <div>
              <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-[#615D60] mb-2.5">
                Experience
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Any experience', val: '' },
                  { label: '2+ years', val: '2' },
                  { label: '5+ years', val: '5' },
                  { label: '10+ years', val: '10' },
                ].map(opt => (
                  <button
                    key={opt.label}
                    type="button"
                    aria-pressed={draftExp === opt.val}
                    onClick={() => setDraftExp(opt.val)}
                    className={`rounded-xl border px-3 min-h-[44px] text-[13.5px] font-medium transition-colors cursor-pointer ${
                      draftExp === opt.val
                        ? 'bg-[#501C2B] text-[#FAF7F2] border-[#501C2B]'
                        : 'bg-[#FAF7F2] border-[#E6DFDA] text-[#201E20] hover:border-[#722F42]'
                      }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Spoken Language */}
            <div>
              <label
                htmlFor="hm-filter-language"
                className="block text-[13px] font-bold uppercase tracking-[0.08em] text-[#615D60] mb-2"
              >
                Session language
              </label>
              <select
                id="hm-filter-language"
                value={draftLang}
                onChange={e => setDraftLang(e.target.value)}
                className="hm-ed-input"
              >
                <option value="">Any language</option>
                {availableLanguageOptions.map(l => (
                  <option key={l.code} value={l.code}>
                    {l.english} ({l.native})
                  </option>
                ))}
              </select>
            </div>

            {/* Availability & Verification */}
            {capabilities.hasAvailability && (
              <div>
                <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-[#615D60] mb-2.5">
                  Schedule
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: 'Any schedule', val: '' },
                    { label: 'Open schedule', val: 'configured' },
                    { label: 'Weekdays', val: 'weekdays' },
                    { label: 'Weekends', val: 'weekends' },
                  ].map(opt => (
                    <button
                      key={opt.label}
                      type="button"
                      aria-pressed={draftAvail === opt.val}
                      onClick={() => setDraftAvail(opt.val)}
                      className={`rounded-xl border px-3 min-h-[44px] text-[13.5px] font-medium transition-colors cursor-pointer ${
                        draftAvail === opt.val
                          ? 'bg-[#501C2B] text-[#FAF7F2] border-[#501C2B]'
                          : 'bg-[#FAF7F2] border-[#E6DFDA] text-[#201E20] hover:border-[#722F42]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {capabilities.hasVerified && (
              <label className="flex items-center justify-between gap-3 rounded-xl border border-[#E6DFDA] bg-[#FAF7F2] px-4 min-h-[52px] cursor-pointer">
                <span className="text-[14.5px] font-medium text-[#201E20]">
                  Verified mentors only
                </span>
                <input
                  type="checkbox"
                  checked={draftVerified}
                  onChange={e => setDraftVerified(e.target.checked)}
                  className="h-5 w-5 accent-[#501C2B]"
                />
              </label>
            )}
          </div>

          <div className="border-t border-[#E6DFDA] bg-[#FAF7F2] px-6 py-4 flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setDraftCategory('')
                setDraftLang('')
                setDraftExp('')
                setDraftPrice('')
                setDraftAvail('')
                setDraftFormat('')
                setDraftVerified(false)
                clearAllFilters()
                setDrawerOpen(false)
              }}
              className="hm-ed-btn-secondary flex-1"
            >
              Clear all
            </button>
            <button type="button" onClick={applyDrawerFilters} className="hm-ed-btn-primary flex-1">
              Apply filters
            </button>
          </div>
        </div>
      </dialog>
    </main>
  )
}
