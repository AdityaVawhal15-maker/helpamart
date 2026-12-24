import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  Globe,
  Search,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { MentorCardSkeleton } from '@/components/ui/LoadingSkeleton'
import { CATEGORIES, DISCOVERY_AREAS } from '@/data/taxonomy'
import { DEMO_MENTORS } from '@/data/demoMentors'
import { ALL_MENTORSHIP_LANGUAGES, LANGUAGE_CATALOGUE } from '@/i18n/catalogue'
import { ease } from '@/lib/motion'
import { formatMentorStartingPrice } from '@/lib/calendar'
import type { Mentor } from '@/types'

const JOURNEY_STEPS = [
  { n: '01', label: 'Tell us what you need' },
  { n: '02', label: 'Explore relevant mentors' },
  { n: '03', label: 'Review profiles & expertise' },
  { n: '04', label: 'Select an available session' },
  { n: '05', label: 'Complete booking & payment' },
  { n: '06', label: 'Receive meeting details' },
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

function formatConfiguredPrice(priceCents: number | null | undefined, currency = 'INR'): string | null {
  if (typeof priceCents !== 'number' || Number.isNaN(priceCents)) return null
  if (priceCents === 0) return null
  const amount = Math.round(priceCents / 100)
  if (currency === 'INR') return `₹${amount}`
  if (currency === 'USD') return `$${amount}`
  if (currency === 'EUR') return `€${amount}`
  if (currency === 'GBP') return `£${amount}`
  return `${currency} ${amount}`
}

export default function FindMentor() {
  const [params, setParams] = useSearchParams()
  const [offset,setOffset]=useState(0)
  const [hasMore,setHasMore]=useState(false)
  const [liveMentors, setLiveMentors] = useState<Mentor[]>([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [previewDemo, setPreviewDemo] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)

  const q = params.get('q') || ''
  const category = params.get('category') || ''
  const lang = params.get('lang') || ''

  const [searchInput, setSearchInput] = useState(q)
  const searchRef = useRef<HTMLInputElement>(null)
  const filterDialogRef = useRef<HTMLDialogElement>(null)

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
           .order('published_at', { ascending: false }).order('id').range(offset,offset+59)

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
            verificationState: row.verification_state, isVerified: row.is_verified === true,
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

        setHasMore(mapped.length===60)
        setLiveMentors(old=>offset?[...old,...mapped.filter(item=>!old.some(x=>x.id===item.id))]:mapped)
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

    return results
  }, [sourceMentors, category, q, lang])

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault()
    const next = new URLSearchParams(params)
    if (searchInput.trim()) next.set('q', searchInput.trim())
    else next.delete('q')
    setParams(next)
  }

  function handleCategorySelect(catValue: string) {
    const next = new URLSearchParams(params)
    if (!catValue || catValue === category) {
      next.delete('category')
    } else {
      next.set('category', catValue)
    }
    setParams(next)
  }

  function handleLanguageSelect(selected: string) {
    const next = new URLSearchParams(params)
    if (!selected) next.delete('lang')
    else next.set('lang', selected)
    setParams(next)
  }

  function clearAllFilters() {
    setSearchInput('')
    setParams({})
  }

  function handleDrawerPointerDown(e: React.PointerEvent<HTMLDialogElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    const outside =
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    if (outside) setDrawerOpen(false)
  }

  const activeFilterCount = (category ? 1 : 0) + (lang ? 1 : 0)

  return (
    <main id="main-content" className="min-h-screen bg-white text-ink">
      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          DISCOVERY HEADER & SEARCH
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="bg-ivory border-b border-warm-grey py-14 lg:py-20">
        <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-secondary mb-4">
                <span className="h-2 w-2 rounded-full bg-coral" aria-hidden="true" />
                Find a Mentor
              </p>

              <h1 className="text-editorial-xl font-display text-ink">
                Find someone who&apos;s already{' '}
                <span className="italic-serif font-normal">walked the path.</span>
              </h1>

              <p className="mt-4 text-editorial-body text-secondary max-w-xl">
                Whatever you&apos;re working towards, meet someone who can help you move forward.
              </p>

              <search>
                <form
                  onSubmit={handleSearchSubmit}
                  className="mt-8 rounded-3xl border border-ink/12 bg-white p-2.5 shadow-[0_10px_30px_rgba(21,21,21,0.05)]"
                >
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <div className="relative flex-1 flex items-center">
                      <Search className="h-5 w-5 text-secondary ml-4 shrink-0" aria-hidden="true" />
                      <label htmlFor="find-mentor-search" className="visually-hidden">
                        What would you like guidance with?
                      </label>
                      <input
                        id="find-mentor-search"
                        ref={searchRef}
                        type="search"
                        value={searchInput}
                        onChange={e => setSearchInput(e.target.value)}
                        placeholder="What would you like guidance with?"
                        className="w-full bg-transparent px-3.5 py-3 text-base text-ink placeholder:text-muted outline-none min-h-[48px]"
                      />
                      {searchInput && (
                        <button
                          type="button"
                          onClick={() => {
                            setSearchInput('')
                            const next = new URLSearchParams(params)
                            next.delete('q')
                            setParams(next)
                          }}
                          aria-label="Clear search query"
                          className="mr-2 inline-flex h-8 w-8 items-center justify-center rounded-full text-secondary hover:bg-ivory hover:text-ink cursor-pointer"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                    <button type="submit" className="btn-ink shrink-0">
                      Search
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </form>
              </search>
            </div>

            {/* 6-Step Guided Discovery Overview */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-warm-grey bg-white p-6">
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-secondary mb-4">
                  How finding a mentor works
                </p>
                <ol className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3">
                  {JOURNEY_STEPS.map(step => (
                    <li key={step.n} className="flex items-start gap-2.5 text-xs">
                      <span className="font-display font-bold text-ink bg-lime px-2 py-0.5 rounded-full shrink-0">
                        {step.n}
                      </span>
                      <span className="text-ink/85 leading-snug pt-0.5">{step.label}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          CATEGORY DISCOVERY & STICKY FILTER BAR
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <div className="sticky top-[72px] z-20 border-b border-warm-grey bg-white/95 backdrop-blur-md">
        <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10 py-3.5 flex items-center gap-2.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className={`inline-flex items-center gap-2 rounded-full px-4 min-h-[38px] text-sm font-semibold border transition-colors shrink-0 cursor-pointer ${
              activeFilterCount > 0
                ? 'bg-ink text-white border-ink'
                : 'bg-ivory text-ink border-ink/15 hover:border-ink'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-lime text-[11px] font-bold text-ink">
                {activeFilterCount}
              </span>
            )}
          </button>

          <div className="h-5 w-px bg-warm-grey shrink-0" aria-hidden="true" />

          <button
            type="button"
            onClick={() => handleCategorySelect('')}
            aria-pressed={!category}
            className={`pill ${!category ? 'pill-active' : ''}`}
          >
            All areas
          </button>

          {DISCOVERY_AREAS.map(area => {
            const isSelected =
              category.toLowerCase() === area.title.toLowerCase() ||
              category.toLowerCase() === area.matchCategories[0].toLowerCase() ||
              category === area.id
            return (
              <button
                key={area.id}
                type="button"
                onClick={() => handleCategorySelect(area.matchCategories[0])}
                aria-pressed={isSelected}
                className={`pill ${isSelected ? 'pill-active' : ''}`}
              >
                {area.shortLabel}
              </button>
            )
          })}
        </div>
      </div>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          RESULTS AREA
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10 py-12 lg:py-16">
        {/* Status & Prototype Switch Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-secondary" aria-live="polite">
              {loading
                ? 'Loading mentors…'
                : `${filteredMentors.length} ${
                    filteredMentors.length === 1 ? 'profile' : 'profiles'
                  }${usingDemoProfiles ? ' (demonstration preview)' : ''}`}
              {q ? ` for "${q}"` : ''}
              {category ? ` in ${category}` : ''}
              {lang
                ? ` · ${
                    LANGUAGE_CATALOGUE.find(
                      l => l.code === lang || l.english.toLowerCase() === lang.toLowerCase(),
                    )?.english || lang
                  }`
                : ''}
            </p>

            {(q || category || lang) && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1 rounded-full bg-ivory px-3 py-1 text-xs font-semibold text-ink hover:bg-warm-grey transition-colors cursor-pointer"
              >
                <X className="h-3 w-3" aria-hidden="true" /> Clear all
              </button>
            )}
          </div>

          {!loading && liveMentors.length > 0 && (
            <button
              type="button"
              onClick={() => setPreviewDemo(v => !v)}
              className="text-xs font-semibold text-secondary hover:text-ink underline self-start sm:self-auto cursor-pointer"
            >
              {previewDemo ? 'Show live published mentors' : 'Preview demonstration profiles'}
            </button>
          )}
        </div>

        {/* Clear Demonstration / Database Status Notice */}
        {!loading && usingDemoProfiles && (
          <div className="mb-8 rounded-3xl border border-ink/12 bg-lavender/45 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-ink">
                Design preview — sample demonstration profiles
              </p>
              <p className="mt-1 text-xs sm:text-sm text-ink/80 max-w-2xl">
                {fetchError
                  ? 'Live mentor directory could not be reached right now, so sample demonstration profiles are displayed below.'
                  : 'These realistic placeholder profiles demonstrate mentor discovery, filters, and profile detail views without fabricating credentials or ratings.'}
              </p>
            </div>
            <Link to="/become-a-mentor" className="btn-ink !min-h-[42px] !py-2 shrink-0 text-xs">
              Become a Mentor
            </Link>
          </div>
        )}

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <MentorCardSkeleton key={i} />
            ))}
          </div>
        ) : filteredMentors.length === 0 ? (
          <div className="rounded-3xl border border-warm-grey bg-ivory p-12 sm:p-16 text-center max-w-2xl mx-auto">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-lavender text-ink">
              <Users className="h-7 w-7" aria-hidden="true" />
            </div>
            <h2 className="text-card-title font-display text-ink">
              No profiles matched your current filters.
            </h2>
            <p className="mt-3 text-sm text-secondary max-w-md mx-auto">
              Try clearing a search term or switching to another mentorship domain.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <button type="button" onClick={clearAllFilters} className="btn-ink">
                Reset all filters
              </button>
              <Link to="/become-a-mentor" className="btn-outline">
                Become a Mentor
              </Link>
            </div>
          </div>
        ) : (
          <motion.div
            key={`${q}-${category}-${lang}-${usingDemoProfiles}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease }}
            className={
              filteredMentors.length === 1
                ? 'mx-auto grid max-w-md grid-cols-1 gap-6'
                : filteredMentors.length === 2
                  ? 'mx-auto grid max-w-3xl grid-cols-1 sm:grid-cols-2 gap-6'
                  : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6'
            }
          >
            {filteredMentors.map(mentor => (
              <DiscoveryMentorCard key={mentor.id} mentor={mentor} />
            ))}
          </motion.div>
        )}
        {hasMore && !loading && !fetchError && <button className="btn-outline mt-6" onClick={()=>setOffset(n=>n+60)}>Load more mentors</button>}
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          ACCESSIBLE MOBILE & DESKTOP FILTER DRAWER (<dialog>)
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <dialog
        ref={filterDialogRef}
        aria-labelledby="filter-drawer-title"
        onCancel={e => {
          e.preventDefault()
          setDrawerOpen(false)
        }}
        onPointerDown={handleDrawerPointerDown}
        className="ml-auto mr-0 my-0 h-dvh max-h-dvh w-[min(92vw,26rem)] border-l border-warm-grey bg-white p-0 shadow-2xl"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-warm-grey px-6 py-5">
            <h2 id="filter-drawer-title" className="font-display text-lg font-bold text-ink">
              Refine your search
            </h2>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close filters"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-warm-grey text-ink hover:bg-ivory cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-6 space-y-7">
            {/* Language */}
            <div>
              <label htmlFor="drawer-language-select" className="field-label">
                Mentorship language
              </label>
              <select
                id="drawer-language-select"
                value={lang}
                onChange={e => handleLanguageSelect(e.target.value)}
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

            {/* Core 8 Domains */}
            <div>
              <p className="field-label mb-2.5">Core mentorship areas</p>
              <div className="space-y-2">
                {DISCOVERY_AREAS.map(area => {
                  const active = category.toLowerCase() === area.matchCategories[0].toLowerCase()
                  return (
                    <button
                      key={area.id}
                      type="button"
                      onClick={() => handleCategorySelect(area.matchCategories[0])}
                      aria-pressed={active}
                      className={`w-full text-left rounded-2xl border px-4 py-3 text-sm font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-ink text-white border-ink'
                          : 'bg-ivory border-warm-grey text-ink hover:border-ink/40'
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
              <p className="field-label mb-2.5">Specific topics &amp; exams</p>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map(cat => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleCategorySelect(cat)}
                    aria-pressed={category === cat}
                    className={`pill text-xs ${category === cat ? 'pill-active' : ''}`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="border-t border-warm-grey bg-ivory px-6 py-4 flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                clearAllFilters()
                setDrawerOpen(false)
              }}
              className="btn-outline flex-1"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="btn-ink flex-1"
            >
              Show {filteredMentors.length} results
            </button>
          </div>
        </div>
      </dialog>
    </main>
  )
}

function DiscoveryMentorCard({ mentor }: { mentor: Mentor & { isDemo?: boolean } }) {
  const isDemo = Boolean(mentor.isDemo)
  const isVerified = !isDemo && mentor.isVerified === true
  const configuredPrice =
    formatMentorStartingPrice(
      mentor.startingPriceCents,
      mentor.services?.length || 1,
      mentor.services?.[0]?.currency || 'INR',
    ) ??
    formatConfiguredPrice(
      mentor.startingPriceCents,
      mentor.services?.[0]?.currency || 'INR',
    )
  const hasAvailability = Boolean(
    mentor.availabilityPreview ||
      (Array.isArray(mentor.availability) && mentor.availability.some(r => r.enabled)),
  )
  const hasRealRating =
    !isDemo && typeof mentor.rating === 'number' && typeof mentor.reviewCount === 'number'

  return (
    <article className="h-full">
      <Link
        to={`/mentor/${mentor.slug}`}
        aria-label={`View profile for ${mentor.name}, ${mentor.role}`}
        className="card-mentor group flex h-full flex-col justify-between transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(21,21,21,0.10)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
      >
        <div>
          <div className="relative aspect-[4/4.2] bg-ivory overflow-hidden">
            {mentor.photoUrl ? (
              <img
                src={mentor.photoUrl}
                alt={`${mentor.name}, ${mentor.role}`}
                loading="lazy"
                decoding="async"
                className="mentor-photo h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                onError={e => {
                  e.currentTarget.style.display = 'none'
                }}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-lavender/40 font-display text-5xl font-bold text-ink">
                {mentor.name.slice(0, 1)}
              </div>
            )}

            {isDemo ? (
              <span className="absolute top-3.5 left-3.5 rounded-full bg-white/92 backdrop-blur-sm border border-ink/15 px-3 py-1 text-[11px] font-semibold text-ink">
                Demo Preview
              </span>
            ) : isVerified ? (
              <span className="absolute top-3.5 left-3.5 rounded-full bg-lime border border-ink/15 px-3 py-1 text-[11px] font-bold text-ink">
                Verified
              </span>
            ) : null}

            {hasAvailability && (
              <span className="absolute bottom-3.5 left-3.5 rounded-full bg-ink/85 backdrop-blur-sm px-3 py-1 text-[11px] font-medium text-white">
                {mentor.availabilityPreview || 'Availability open'}
              </span>
            )}
          </div>

          <div className="p-6">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-lg font-display font-bold text-ink truncate group-hover:underline decoration-ink/40 underline-offset-4">
                {mentor.name}
              </h2>
              {hasRealRating && (
                <span className="text-xs font-semibold text-ink shrink-0">
                  ★ {mentor.rating?.toFixed(1)} ({mentor.reviewCount})
                </span>
              )}
            </div>

            <p className="text-sm text-secondary truncate mt-0.5">
              {mentor.role}
              {mentor.company && mentor.company !== 'Sample Preview' ? ` · ${mentor.company}` : ''}
            </p>

            {mentor.intro && (
              <p className="mt-3 text-sm leading-relaxed text-secondary line-clamp-2">
                {mentor.intro}
              </p>
            )}

            {mentor.skills?.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {mentor.skills.slice(0, 3).map(tag => (
                  <span
                    key={tag}
                    className="rounded-full bg-ivory px-2.5 py-1 text-[11px] font-medium text-ink border border-warm-grey"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-secondary">
              {mentor.languages?.length > 0 && (
                <span className="inline-flex items-center gap-1">
                  <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                  {mentor.languages.slice(0, 3).join(', ')}
                  {mentor.languages.length > 3 ? ` +${mentor.languages.length - 3}` : ''}
                </span>
              )}
              {typeof mentor.yearsExperience === 'number' && mentor.yearsExperience > 0 && (
                <span>{mentor.yearsExperience}+ yrs</span>
              )}
            </div>
          </div>
        </div>

        <div className="px-6 pb-5 pt-4 border-t border-warm-grey flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-ink">
            {configuredPrice || (isDemo ? 'Sample profile' : 'Session options')}
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-ink">
            View Profile <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </div>
      </Link>
    </article>
  )
}
