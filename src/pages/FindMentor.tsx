import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  ChevronRight,
  Search,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { MentorCardSkeleton } from '@/components/ui/LoadingSkeleton'
import {
  MentorDensityToggle,
  MentorDiscoveryCard,
  getDiscoveryGridClass,
  readStoredMentorDensity,
  writeStoredMentorDensity,
  type MentorGridDensity,
} from '@/components/mentor/MentorDiscoveryCard'
import { clearGalleryReturnState, readGalleryReturnState } from '@/components/mentor/mentorTransition'
import { CATEGORIES, DISCOVERY_AREAS } from '@/data/taxonomy'
import { DEMO_MENTORS } from '@/data/demoMentors'
import { ALL_MENTORSHIP_LANGUAGES, LANGUAGE_CATALOGUE } from '@/i18n/catalogue'
import type { Mentor } from '@/types'
import '@/components/mentor/mentorExperience.css'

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

const EASE = [0.22, 1, 0.36, 1] as const

const SUGGESTION_CHIPS = [
  { label: 'Career guidance', q: 'Career' },
  { label: 'Interview prep', q: 'Interview' },
  { label: 'AI & Machine Learning', q: 'AI' },
  { label: 'Starting a business', q: 'Startup' },
  { label: 'Higher education', q: 'Education' },
]

export default function FindMentor() {
  const [params, setParams] = useSearchParams()
  const reduceMotion = useReducedMotion()

  const [offset, setOffset] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [liveMentors, setLiveMentors] = useState<Mentor[]>([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [previewDemo, setPreviewDemo] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [density, setDensity] = useState<MentorGridDensity>(readStoredMentorDensity)

  function handleDensityChange(next: MentorGridDensity) {
    setDensity(next)
    writeStoredMentorDensity(next)
  }

  const q = params.get('q') || ''
  const category = params.get('category') || ''
  const lang = params.get('lang') || ''
  const exp = params.get('exp') || ''
  const price = params.get('price') || ''
  const avail = params.get('avail') || ''

  const [searchInput, setSearchInput] = useState(q)
  const [navigatingSlug, setNavigatingSlug] = useState<string | null>(null)
  const [canScrollRight, setCanScrollRight] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const filterStripRef = useRef<HTMLDivElement>(null)
  const filterDialogRef = useRef<HTMLDialogElement>(null)
  const pressedOutsideRef = useRef(false)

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
    const el = filterStripRef.current
    if (!el) return
    const update = () => {
      setCanScrollRight(el.scrollWidth - el.clientWidth - el.scrollLeft > 10)
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      el.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  useEffect(() => {
    setSearchInput(q)
  }, [q])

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
          console.error('[FindMentor] Supabase query error:', error)
          setFetchError(error.message)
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
          const prices = services
            .map((s: any) => (typeof s?.priceCents === 'number' && s.priceCents > 0 ? s.priceCents : null))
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
            startingPriceCents: prices.length > 0 ? Math.min(...prices) : null,
            availabilityPreview: row.availability_preview ?? null,
          }
        })

        setHasMore(mapped.length === 60)
        setLiveMentors(old =>
          offset ? [...old, ...mapped.filter(item => !old.some(x => x.id === item.id))] : mapped,
        )
      } catch (err: any) {
        if (cancelled) return
        console.error('[FindMentor] Unexpected error:', err)
        setFetchError(err?.message || 'Unable to connect to mentor directory.')
        setLiveMentors([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchMentors()
    return () => {
      cancelled = true
    }
  }, [offset])

  const usingDemoProfiles = !loading && (liveMentors.length === 0 || previewDemo)
  const sourceMentors = usingDemoProfiles ? DEMO_MENTORS : liveMentors

  const filteredMentors = useMemo(() => {
    let results = [...sourceMentors]

    if (category) {
      const matchedArea = DISCOVERY_AREAS.find(
        a =>
          a.id === category ||
          a.title.toLowerCase() === category.toLowerCase() ||
          a.matchCategories.some(mc => mc.toLowerCase() === category.toLowerCase()),
      )
      const accepted = new Set(
        (matchedArea
          ? [matchedArea.title, ...matchedArea.matchCategories, category]
          : [category]
        ).map(c => c.toLowerCase()),
      )

      results = results.filter(m =>
        [...(m.categories || []), ...(m.skills || [])].some(tag =>
          accepted.has(tag.toLowerCase()),
        ),
      )
    }

    if (q) {
      const lower = q.toLowerCase()
      results = results.filter(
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

      results = results.filter(m => {
        if (!Array.isArray(m.languages)) return false
        return m.languages.some(ml => typeof ml === 'string' && targetCodes.has(ml.toLowerCase()))
      })
    }

    if (exp) {
      const minYrs = Number(exp)
      if (Number.isFinite(minYrs) && minYrs > 0) {
        results = results.filter(
          m => typeof m.yearsExperience === 'number' && m.yearsExperience >= minYrs,
        )
      }
    }

    if (price) {
      results = results.filter(m => {
        const cents = m.startingPriceCents
        if (typeof cents !== 'number' || cents <= 0) return false
        const inr = cents / 100
        if (price === 'under-300') return inr < 300
        if (price === '300-1000') return inr >= 300 && inr <= 1000
        if (price === '1000-plus') return inr > 1000
        return true
      })
    }

    if (avail) {
      results = results.filter(m => {
        const enabled = Array.isArray(m.availability) ? m.availability.filter(r => r.enabled) : []
        if (avail === 'configured') return enabled.length > 0
        if (avail === 'weekdays') return enabled.some(r => r.weekday >= 1 && r.weekday <= 5)
        if (avail === 'weekends') return enabled.some(r => r.weekday === 0 || r.weekday === 6)
        return true
      })
    }

    return results
  }, [sourceMentors, category, q, lang, exp, price, avail])

  function updateParam(key: string, val: string) {
    const next = new URLSearchParams(params)
    if (!val) next.delete(key)
    else next.set(key, val)
    setParams(next)
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault()
    updateParam('q', searchInput.trim())
  }

  function handleCategorySelect(catValue: string) {
    if (!catValue || catValue === category) {
      updateParam('category', '')
    } else {
      updateParam('category', catValue)
    }
  }

  function clearAllFilters() {
    setSearchInput('')
    setParams({})
  }

  function isPointerOutsideDialog(e: React.PointerEvent<HTMLDialogElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
  }

  const activeFilterCount =
    (category ? 1 : 0) +
    (lang ? 1 : 0) +
    (exp ? 1 : 0) +
    (price ? 1 : 0) +
    (avail ? 1 : 0)

  const activeChips: Array<{ key: string; label: string }> = []
  if (q) activeChips.push({ key: 'q', label: `"${q}"` })
  if (category) activeChips.push({ key: 'category', label: category })
  if (lang) {
    const entry = LANGUAGE_CATALOGUE.find(
      l => l.code === lang || l.english.toLowerCase() === lang.toLowerCase(),
    )
    activeChips.push({ key: 'lang', label: entry?.english || lang })
  }
  if (exp) activeChips.push({ key: 'exp', label: `${exp}+ years` })
  if (price) {
    const map: Record<string, string> = {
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

  return (
    <main id="main-content" className="min-h-screen bg-[#FAF9F6] text-[#161B22]">
      {/* Compact Editorial Discovery Header — mentors appear above the fold on 1440×900 */}
      <section className="hc-paper-surface pt-7 pb-5 lg:pt-8 lg:pb-6 border-b border-[#E5E7E8]">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: EASE }}
              className="max-w-xl"
            >
              <p className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[#176B67] mb-1.5">
                Find a Mentor
              </p>
              <h1 className="font-display font-bold tracking-[-0.032em] leading-[1.06] text-[clamp(1.9rem,1.4rem+1.7vw,2.85rem)] text-[#161B22]">
                What would you like{' '}
                <span className="font-serif-accent italic font-normal text-[#123D3B]">
                  help with?
                </span>
              </h1>
              <p className="mt-2 text-[14.5px] sm:text-[15.5px] leading-[1.5] text-[#59636E]">
                Find someone who&apos;s already navigated the challenge you&apos;re facing.
              </p>
            </motion.div>

            {/* Refined Search Field + Real-Taxonomy Suggestions */}
            <div className="w-full lg:max-w-[500px] space-y-2.5">
              <search>
                <form
                  onSubmit={handleSearchSubmit}
                  className="rounded-2xl border border-[#E5E7E8] bg-white p-1.5 shadow-[0_2px_10px_rgba(22,27,34,0.035)] flex items-center gap-1.5 focus-within:border-[#123D3B] focus-within:ring-2 focus-within:ring-[#123D3B]/10 transition-all"
                >
                  <div className="relative flex-1 flex items-center min-w-0">
                    <Search className="h-4 w-4 text-[#59636E] ml-3 shrink-0" aria-hidden="true" />
                    <label htmlFor="find-mentor-search" className="visually-hidden">
                      Search by name, expertise or goal
                    </label>
                    <input
                      id="find-mentor-search"
                      ref={searchRef}
                      type="search"
                      value={searchInput}
                      onChange={e => setSearchInput(e.target.value)}
                      placeholder="Search by name, expertise or goal"
                      className="w-full bg-transparent px-2.5 py-2 text-[14.5px] text-[#161B22] placeholder:text-[#59636E]/75 outline-none min-h-[40px]"
                    />
                    {searchInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchInput('')
                          updateParam('q', '')
                        }}
                        aria-label="Clear search query"
                        className="mr-1 inline-flex h-7 w-7 items-center justify-center rounded-full text-[#59636E] hover:bg-[#F7F6F2] hover:text-[#161B22] cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <button
                    type="submit"
                    aria-label="Search mentors"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#123D3B] hover:bg-[#0C2B29] text-white font-display font-semibold px-3 sm:px-4 min-h-[40px] text-[13px] shrink-0 transition-colors cursor-pointer"
                  >
                    <span className="hidden sm:inline">Search</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </form>
              </search>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px]">
                <span className="text-[#59636E] shrink-0">Popular:</span>
                {SUGGESTION_CHIPS.map(chip => {
                  const active = q.toLowerCase() === chip.q.toLowerCase()
                  return (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => {
                        setSearchInput(active ? '' : chip.q)
                        updateParam('q', active ? '' : chip.q)
                      }}
                      className={`rounded-md px-2 py-0.5 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#E5F3EF] text-[#123D3B] font-semibold'
                          : 'text-[#303741] hover:bg-[#F7F6F2] hover:text-[#123D3B]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  )
                })}
                <Link
                  to="/explore"
                  className="ml-auto font-semibold text-[#123D3B] underline decoration-[#123D3B]/40 underline-offset-4 hover:decoration-[#123D3B]"
                >
                  Browse by goal →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sticky Category Tabs & Filter Toolbar (positioned cleanly below 72px Navbar) */}
      <div className="sticky top-[72px] z-30 border-b border-[#E5E7E8] bg-[#FFFFFF]/95 backdrop-blur-md">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10 py-2.5 flex items-center gap-3">
          {/* Underline Category Navigation */}
          <div className="relative flex-1 min-w-0">
            <div
              ref={filterStripRef}
              role="tablist"
              aria-label="Filter mentors by area"
              className={`flex items-center gap-1 overflow-x-auto no-scrollbar pr-9 ${
                canScrollRight ? 'hc-filter-fade' : ''
              }`}
            >
              {[
                { id: '', label: 'All areas', value: '' },
                ...DISCOVERY_AREAS.map(a => ({
                  id: a.id,
                  label: a.shortLabel,
                  value: a.matchCategories[0],
                })),
              ].map(tab => {
                const isSelected = !tab.value
                  ? !category
                  : category.toLowerCase() === tab.value.toLowerCase() ||
                    category === tab.id ||
                    category.toLowerCase() === tab.label.toLowerCase()
                return (
                  <button
                    key={tab.id || 'all'}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => handleCategorySelect(tab.value)}
                    className={`relative px-3 py-2 text-[13px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isSelected
                        ? 'font-semibold text-[#123D3B]'
                        : 'font-medium text-[#59636E] hover:text-[#161B22]'
                    }`}
                  >
                    {tab.label}
                    {isSelected && (
                      <motion.span
                        layoutId="hc-active-category-line"
                        transition={{ duration: 0.24, ease: EASE }}
                        className="absolute bottom-0 left-3 right-3 h-[2px] rounded-full bg-[#123D3B]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                )
              })}
            </div>

            {canScrollRight && (
              <button
                type="button"
                aria-label="Scroll more categories"
                onClick={() => filterStripRef.current?.scrollBy({ left: 220, behavior: 'smooth' })}
                className="hidden sm:flex absolute right-0 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full border border-[#E5E7E8] bg-white shadow-xs items-center justify-center text-[#161B22] hover:border-[#123D3B] cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="h-5 w-px bg-[#E5E7E8] shrink-0" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 min-h-[34px] text-[12.5px] font-semibold border transition-colors shrink-0 cursor-pointer ${
              activeFilterCount > 0
                ? 'bg-[#123D3B] text-white border-[#123D3B]'
                : 'bg-[#FAF9F6] text-[#161B22] border-[#E5E7E8] hover:border-[#123D3B]/45'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Filters</span>
            {activeFilterCount > 0 && (
              <span className="inline-flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-[#D1F58A] text-[10px] font-bold text-[#161B22]">
                {activeFilterCount}
              </span>
            )}
          </button>

          <MentorDensityToggle density={density} onChange={handleDensityChange} />
        </div>
      </div>

      {/* Results & Cards */}
      <section className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10 py-6 lg:py-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[13px] font-medium text-[#59636E]" aria-live="polite">
              {loading
                ? 'Loading mentors…'
                : `${filteredMentors.length} ${
                    filteredMentors.length === 1 ? 'mentor' : 'mentors'
                  }${usingDemoProfiles ? ' (demo preview)' : ''}`}
            </p>

            {activeChips.map(chip => (
              <button
                key={chip.key}
                type="button"
                onClick={() => {
                  if (chip.key === 'q') setSearchInput('')
                  updateParam(chip.key, '')
                }}
                className="inline-flex items-center gap-1 rounded-md border border-[#E5E7E8] bg-white hover:border-[#123D3B] px-2 py-0.5 text-[12px] font-medium text-[#161B22] transition-colors cursor-pointer"
                aria-label={`Remove filter ${chip.label}`}
              >
                <span>{chip.label}</span>
                <X className="h-3 w-3 text-[#59636E]" aria-hidden="true" />
              </button>
            ))}

            {activeChips.length > 0 && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-[12px] font-semibold text-[#123D3B] underline underline-offset-4 ml-1 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>

          {!loading && liveMentors.length > 0 && (
            <button
              type="button"
              onClick={() => setPreviewDemo(v => !v)}
              className="text-[12px] font-medium text-[#59636E] hover:text-[#123D3B] underline underline-offset-4 cursor-pointer"
            >
              {previewDemo ? 'Show live mentors' : 'Preview demo profiles'}
            </button>
          )}
        </div>

        {!loading && usingDemoProfiles && (
          <div className="mb-5 rounded-xl border border-[#B8D8D1] bg-[#E5F3EF]/60 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[13px] font-semibold text-[#161B22]">
                Sample demonstration profiles
              </p>
              <p className="mt-0.5 text-[12px] text-[#303741] max-w-2xl">
                {fetchError
                  ? 'Live directory could not be reached right now, so sample profiles are shown below.'
                  : 'Demo profiles are strictly separated from live published mentors.'}
              </p>
            </div>
            <Link to="/become-a-mentor" className="hc-btn-teal !min-h-[36px] !py-1 !px-4 !text-xs shrink-0">
              Become a Mentor
            </Link>
          </div>
        )}

        {loading ? (
          <div className={getDiscoveryGridClass(density === 'compact' ? 4 : 4, density)}>
            {Array.from({ length: density === 'compact' ? 5 : 4 }).map((_, i) => (
              <MentorCardSkeleton key={i} density={density} />
            ))}
          </div>
        ) : filteredMentors.length === 0 ? (
          <div className="rounded-2xl border border-[#E5E7E8] bg-white p-10 sm:p-14 text-center max-w-lg mx-auto my-8">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#E5F3EF] text-[#123D3B]">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="font-display font-bold text-[20px] text-[#161B22]">
              No mentors match those filters yet.
            </h2>
            <p className="mt-2 text-[14px] text-[#59636E]">
              Try removing a filter or searching a broader topic to explore available mentors.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2.5">
              <button type="button" onClick={clearAllFilters} className="hc-btn-teal !min-h-[42px] !text-[13px]">
                Reset filters
              </button>
              <Link to="/become-a-mentor" className="btn-outline !min-h-[42px] !text-[13px]">
                Become a Mentor
              </Link>
            </div>
          </div>
        ) : (
          <motion.div
            key={`${density}-${usingDemoProfiles}`}
            layout={!reduceMotion}
            initial={reduceMotion ? false : { opacity: 0.35 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.28, ease: EASE }}
            className={`${getDiscoveryGridClass(filteredMentors.length, density)} ${
              navigatingSlug ? 'hc-grid-navigating' : ''
            }`}
          >
            {filteredMentors.map((mentor, idx) => (
              <motion.div
                key={mentor.id}
                layout={!reduceMotion}
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.3,
                  delay: Math.min(idx * 0.04, 0.22),
                  ease: EASE,
                }}
                className={density === 'compact' ? 'w-full' : 'h-full'}
              >
                <MentorDiscoveryCard
                  mentor={mentor}
                  variant={density === 'compact' ? 'compact-row' : 'directory'}
                  density={density}
                  eager={idx < 4}
                  selectedForTransition={navigatingSlug === mentor.slug}
                  onBeforeNavigate={slug => setNavigatingSlug(slug)}
                />
              </motion.div>
            ))}
          </motion.div>
        )}

        {hasMore && !loading && !fetchError && (
          <div className="mt-10 text-center">
            <button type="button" className="btn-outline" onClick={() => setOffset(n => n + 60)}>
              Load more mentors
            </button>
          </div>
        )}
      </section>

      {/* Native Accessible Filter Drawer (Bottom sheet on mobile, side drawer on desktop) */}
      <dialog
        ref={filterDialogRef}
        aria-labelledby="filter-drawer-title"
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
        className="hc-filter-dialog ml-auto mr-0 my-0 h-dvh max-h-dvh w-[min(92vw,26rem)] border-l border-[#E5E7E8] bg-white p-0 shadow-2xl"
      >
        <div className="flex h-full max-h-[inherit] flex-col">
          <div className="flex items-center justify-between border-b border-[#E5E7E8] px-5 py-4">
            <h2 id="filter-drawer-title" className="font-display text-[17px] font-bold text-[#161B22]">
              Filter mentors
            </h2>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close filters"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E7E8] text-[#161B22] hover:bg-[#F7F6F2] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
            {/* Language */}
            <div>
              <label htmlFor="drawer-language-select" className="field-label">
                Language
              </label>
              <select
                id="drawer-language-select"
                value={lang}
                onChange={e => updateParam('lang', e.target.value)}
                className="field-input"
              >
                <option value="">Any language</option>
                {ALL_MENTORSHIP_LANGUAGES.map(l => (
                  <option key={l.code} value={l.code}>
                    {l.english} ({l.native})
                  </option>
                ))}
              </select>
            </div>

            {/* Experience */}
            <div>
              <p className="field-label mb-2">Experience</p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Any', val: '' },
                  { label: '2+ years', val: '2' },
                  { label: '5+ years', val: '5' },
                  { label: '10+ years', val: '10' },
                ].map(opt => (
                  <button
                    key={opt.label}
                    type="button"
                    aria-pressed={exp === opt.val}
                    onClick={() => updateParam('exp', opt.val)}
                    className={`rounded-lg border px-3 py-2 text-[12.5px] font-medium transition-colors cursor-pointer ${
                      exp === opt.val
                        ? 'bg-[#123D3B] text-white border-[#123D3B]'
                        : 'bg-[#FAF9F6] border-[#E5E7E8] text-[#303741] hover:border-[#123D3B]/45'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Starting Price */}
            <div>
              <p className="field-label mb-2">Starting session price</p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Any price', val: '' },
                  { label: 'Under ₹300', val: 'under-300' },
                  { label: '₹300 – ₹1,000', val: '300-1000' },
                  { label: '₹1,000+', val: '1000-plus' },
                ].map(opt => (
                  <button
                    key={opt.label}
                    type="button"
                    aria-pressed={price === opt.val}
                    onClick={() => updateParam('price', opt.val)}
                    className={`rounded-lg border px-3 py-2 text-[12.5px] font-medium transition-colors cursor-pointer ${
                      price === opt.val
                        ? 'bg-[#123D3B] text-white border-[#123D3B]'
                        : 'bg-[#FAF9F6] border-[#E5E7E8] text-[#303741] hover:border-[#123D3B]/45'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Availability */}
            <div>
              <p className="field-label mb-2">Schedule preference</p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Any schedule', val: '' },
                  { label: 'Open slots', val: 'configured' },
                  { label: 'Weekdays', val: 'weekdays' },
                  { label: 'Weekends', val: 'weekends' },
                ].map(opt => (
                  <button
                    key={opt.label}
                    type="button"
                    aria-pressed={avail === opt.val}
                    onClick={() => updateParam('avail', opt.val)}
                    className={`rounded-lg border px-3 py-2 text-[12.5px] font-medium transition-colors cursor-pointer ${
                      avail === opt.val
                        ? 'bg-[#123D3B] text-white border-[#123D3B]'
                        : 'bg-[#FAF9F6] border-[#E5E7E8] text-[#303741] hover:border-[#123D3B]/45'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Core Areas */}
            <div>
              <p className="field-label mb-2">Core mentorship areas</p>
              <div className="space-y-1.5">
                {DISCOVERY_AREAS.map(area => {
                  const active = category.toLowerCase() === area.matchCategories[0].toLowerCase()
                  return (
                    <button
                      key={area.id}
                      type="button"
                      onClick={() => handleCategorySelect(area.matchCategories[0])}
                      aria-pressed={active}
                      className={`w-full text-left rounded-xl border px-3.5 py-2.5 text-[13px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#123D3B] text-white border-[#123D3B]'
                          : 'bg-[#FAF9F6] border-[#E5E7E8] text-[#303741] hover:border-[#123D3B]/40'
                      }`}
                    >
                      {area.title}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Specific Topics */}
            <div>
              <p className="field-label mb-2">Specific topics &amp; exams</p>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map(cat => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleCategorySelect(cat)}
                    aria-pressed={category === cat}
                    className={`rounded-md border px-2.5 py-1 text-[12px] font-medium transition-colors cursor-pointer ${
                      category === cat
                        ? 'bg-[#123D3B] text-white border-[#123D3B]'
                        : 'bg-white border-[#E5E7E8] text-[#303741] hover:border-[#123D3B]/45'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="border-t border-[#E5E7E8] bg-[#FAF9F6] px-5 py-3.5 flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                clearAllFilters()
                setDrawerOpen(false)
              }}
              className="btn-outline flex-1 !min-h-[42px] !text-[13px]"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="hc-btn-teal flex-1 !min-h-[42px] !text-[13px]"
            >
              Show {filteredMentors.length} results
            </button>
          </div>
        </div>
      </dialog>
    </main>
  )
}
