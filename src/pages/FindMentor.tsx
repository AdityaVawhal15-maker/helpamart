import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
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

const SPOTLIGHT_EASE = [0.22, 1, 0.36, 1] as const

export default function FindMentor() {
  const [params, setParams] = useSearchParams()
  const [offset,setOffset]=useState(0)
  const [hasMore,setHasMore]=useState(false)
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

  const [searchInput, setSearchInput] = useState(q)
  const [navigatingSlug, setNavigatingSlug] = useState<string | null>(null)
  const [canScrollRight, setCanScrollRight] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const filterStripRef = useRef<HTMLDivElement>(null)
  const filterDialogRef = useRef<HTMLDialogElement>(null)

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
      setCanScrollRight(el.scrollWidth - el.clientWidth - el.scrollLeft > 12)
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
    <main id="main-content" className="min-h-screen bg-[#FAFAF8] text-[#11131A]">
      {/* Flush directly under Navbar's 72px spacer — zero wasted vertical gap */}
      <section className="pt-8 pb-6 lg:pt-10 lg:pb-8 border-b border-[#E7E8EC]">
        <div className="mx-auto max-w-[1180px] px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[#5146E5] mb-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#5146E5]" aria-hidden="true" />
                Find a Mentor
              </p>

              <h1 className="font-display font-bold tracking-[-0.032em] leading-[1.06] text-[clamp(2rem,1.35rem+2vw,3.1rem)] text-[#11131A]">
                Human expertise.
                <span className="block text-[#596273] font-medium">
                  Beautifully connected.
                </span>
              </h1>
            </div>

            <search className="w-full lg:max-w-[440px]">
              <form
                onSubmit={handleSearchSubmit}
                className="rounded-full border border-[#E7E8EC] bg-white p-1.5 shadow-[0_6px_20px_rgba(17,19,26,0.04)] flex items-center gap-1.5 focus-within:border-[#5146E5] transition-colors"
              >
                <div className="relative flex-1 flex items-center min-w-0">
                  <Search className="h-4 w-4 text-[#596273] ml-3.5 shrink-0" aria-hidden="true" />
                  <label htmlFor="find-mentor-search" className="visually-hidden">
                    What would you like guidance with?
                  </label>
                  <input
                    id="find-mentor-search"
                    ref={searchRef}
                    type="search"
                    value={searchInput}
                    onChange={e => setSearchInput(e.target.value)}
                    placeholder="Search mentor, role, or topic…"
                    className="w-full bg-transparent px-3 py-2 text-[14.5px] text-[#11131A] placeholder:text-[#596273]/80 outline-none min-h-[42px]"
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
                      className="mr-1 inline-flex h-7 w-7 items-center justify-center rounded-full text-[#596273] hover:bg-[#F3F2EF] hover:text-[#11131A] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#11131A] hover:bg-[#5146E5] text-white font-display font-semibold px-4 min-h-[40px] text-[13px] shrink-0 transition-colors cursor-pointer"
                >
                  Search
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </form>
            </search>
          </div>
        </div>
      </section>

      {/* Sticky Category Filter Bar positioned cleanly beneath 72px fixed Navbar */}
      <div className="sticky top-[72px] z-30 border-b border-[#E7E8EC] bg-white/95 backdrop-blur-md">
        <div className="relative mx-auto max-w-[1180px] px-4 sm:px-6 lg:px-10 py-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className={`inline-flex items-center gap-2 rounded-full px-3.5 min-h-[36px] text-[13px] font-semibold border transition-colors shrink-0 cursor-pointer ${
              activeFilterCount > 0
                ? 'bg-[#5146E5] text-white border-[#5146E5]'
                : 'bg-[#FAFAF8] text-[#11131A] border-[#E7E8EC] hover:border-[#11131A]/35'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="inline-flex h-4.5 min-w-[18px] px-1 items-center justify-center rounded-full bg-[#CDF58C] text-[10.5px] font-bold text-[#11131A]">
                {activeFilterCount}
              </span>
            )}
          </button>

          <div className="h-5 w-px bg-[#E7E8EC] shrink-0" aria-hidden="true" />

          <div className="relative flex-1 min-w-0">
            <div
              ref={filterStripRef}
              className={`flex items-center gap-1.5 overflow-x-auto no-scrollbar pr-9 ${
                canScrollRight ? 'mx-filter-fade' : ''
              }`}
            >
              <button
                type="button"
                onClick={() => handleCategorySelect('')}
                aria-pressed={!category}
                className={`relative rounded-full px-3.5 min-h-[34px] text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  !category
                    ? 'bg-[#11131A] text-white'
                    : 'bg-white border border-[#E7E8EC] text-[#343842] hover:border-[#11131A]/35'
                }`}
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
                    className={`relative rounded-full px-3.5 min-h-[34px] text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#5146E5] text-white'
                        : 'bg-white border border-[#E7E8EC] text-[#343842] hover:border-[#5146E5]/50 hover:text-[#11131A]'
                    }`}
                  >
                    {area.shortLabel}
                  </button>
                )
              })}
            </div>

            {canScrollRight && (
              <button
                type="button"
                aria-label="Scroll more categories"
                onClick={() => filterStripRef.current?.scrollBy({ left: 220, behavior: 'smooth' })}
                className="absolute right-0 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full border border-[#E7E8EC] bg-white shadow-sm flex items-center justify-center text-[#11131A] hover:border-[#5146E5] cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Full-Bleed Portrait Collection */}
      <section className="mx-auto max-w-[1540px] px-4 sm:px-6 lg:px-10 py-8 lg:py-10">
        <div className="mx-auto max-w-[1140px] flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <p className="text-[13.5px] font-medium text-[#596273]" aria-live="polite">
              {loading
                ? 'Loading mentors…'
                : `${filteredMentors.length} ${
                    filteredMentors.length === 1 ? 'mentor' : 'mentors'
                  }${usingDemoProfiles ? ' (preview)' : ''}`}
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
                className="inline-flex items-center gap-1 rounded-full border border-[#E7E8EC] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#11131A] hover:border-[#5146E5] transition-colors cursor-pointer"
              >
                <X className="h-3 w-3" aria-hidden="true" /> Clear
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <MentorDensityToggle density={density} onChange={handleDensityChange} />
            {!loading && liveMentors.length > 0 && (
              <button
                type="button"
                onClick={() => setPreviewDemo(v => !v)}
                className="text-[12.5px] font-semibold text-[#596273] hover:text-[#5146E5] underline underline-offset-4 cursor-pointer"
              >
                {previewDemo ? 'Show live mentors' : 'Preview demo profiles'}
              </button>
            )}
          </div>
        </div>

        {!loading && usingDemoProfiles && (
          <div className="mx-auto max-w-[1140px] mb-6 rounded-2xl border border-[#C9C6FA] bg-[#E8E8FF]/60 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[13px] font-semibold text-[#11131A]">
                Design preview — sample demonstration profiles
              </p>
              <p className="mt-0.5 text-xs text-[#343842] max-w-2xl">
                {fetchError
                  ? 'Live mentor directory could not be reached right now, so sample demonstration profiles are displayed below.'
                  : 'Realistic placeholder profiles illustrating full-bleed portrait framing, filters, and personal profile pages.'}
              </p>
            </div>
            <Link to="/become-a-mentor" className="btn-ink !min-h-[38px] !py-1.5 !px-4 shrink-0 text-xs">
              Become a Mentor
            </Link>
          </div>
        )}

        {loading ? (
          <div className={getDiscoveryGridClass(density === 'compact' ? 8 : 6, density)}>
            {Array.from({ length: density === 'compact' ? 8 : 6 }).map((_, i) => (
              <MentorCardSkeleton key={i} density={density} />
            ))}
          </div>
        ) : filteredMentors.length === 0 ? (
          <div className="rounded-3xl border border-[#E7E8EC] bg-white p-12 sm:p-16 text-center max-w-xl mx-auto">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[#E8E8FF] text-[#5146E5]">
              <Users className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="text-card-title font-display text-[#11131A]">
              No mentors matched your current filters.
            </h2>
            <p className="mt-2.5 text-sm text-[#596273] max-w-md mx-auto">
              Try clearing a search term or exploring another mentorship area.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button type="button" onClick={clearAllFilters} className="btn-ink">
                Reset filters
              </button>
              <Link to="/become-a-mentor" className="btn-outline">
                Become a Mentor
              </Link>
            </div>
          </div>
        ) : (
          <motion.div
            key={`${q}-${category}-${lang}-${usingDemoProfiles}-${density}`}
            layout
            initial={{ opacity: 0.25 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3, ease: SPOTLIGHT_EASE }}
            className={`${getDiscoveryGridClass(filteredMentors.length, density)} ${
              navigatingSlug ? 'mx-grid-navigating' : ''
            }`}
          >
            {filteredMentors.map((mentor, idx) => (
              <motion.div
                key={mentor.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.34,
                  delay: Math.min(idx * 0.05, 0.28),
                  ease: SPOTLIGHT_EASE,
                }}
                className="h-full"
              >
                <MentorDiscoveryCard
                  mentor={mentor}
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
