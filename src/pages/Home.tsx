import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Globe,
  Search,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { DISCOVERY_AREAS } from '@/data/taxonomy'
import { DEMO_MENTORS } from '@/data/demoMentors'
import { ease } from '@/lib/motion'
import { HeroBackgroundLayer } from '@/components/home/hero/HeroBackgroundLayer'
import { HeroExperience } from '@/components/home/hero/HeroExperience'
import { useHeroMotion } from '@/components/home/hero/useHeroMotion'
import Udaan30Section from '@/components/Udaan30Section'
import StoriesSection from '@/components/StoriesSection'
import { FaqAccordion, type FaqItem } from '@/components/FaqAccordion'
import type { Mentor } from '@/types'

const HOW_STEPS = [
  {
    n: '01',
    title: 'Discover what you need.',
    body: 'Start with the decision, skill, or crossroad right in front of you — no rigid syllabus required.',
  },
  {
    n: '02',
    title: 'Find the right person.',
    body: 'Browse real backgrounds, languages, and areas of experience to choose someone whose path speaks to yours.',
  },
  {
    n: '03',
    title: 'Connect and learn.',
    body: 'Choose an available slot and have a candid, focused 1:1 conversation built around your actual questions.',
  },
  {
    n: '04',
    title: 'Turn guidance into action.',
    body: 'Walk away with grounded perspective and practical next steps you can act on immediately.',
  },
]

const MENTOR_BENEFITS = [
  'Share your expertise',
  'Set up your own services',
  'Choose your availability',
  'Connect with people who need your knowledge',
  'Build your professional presence',
  'Earn through your expertise',
]

const HOME_FAQS: FaqItem[] = [
  {
    question: 'How do I find a suitable mentor on Helpamart?',
    answer:
      'Use the search bar or explore by domain on Find a Mentor. You can filter by topic, skills, and mentorship language to review each mentor’s background, introduction, and session offerings before choosing a time.',
  },
  {
    question: 'How does booking a session work?',
    answer:
      'Open a mentor’s profile, choose a session type and an available date and time in your timezone, select your preferred conversation language, and confirm your booking. Meeting details are generated once your booking is confirmed.',
  },
  {
    question: 'How can I register to become a mentor?',
    answer:
      'Select Become a Mentor to walk through a simple guided setup: basic details, your areas of expertise and languages, your session services and availability, a live profile review, and final submission.',
  },
  {
    question: 'How does mentor profile publishing work?',
    answer:
      'Your profile goes through the Helpamart publishing process once you complete the required steps and submit. We do not offer instant automatic verification; verified indicators appear only where genuinely applicable.',
  },
  {
    question: 'How is session availability shown?',
    answer:
      'Mentors configure their own weekly availability windows and timezone. Discovery cards and profile calendars reflect only the slots and windows a mentor has actually configured.',
  },
  {
    question: 'How are payments and cancellations handled?',
    answer:
      'Where a session has a configured fee, payment is processed transparently during checkout before booking confirmation. You can view and manage upcoming bookings from your dashboard, with cancellations supported up to 24 hours before a scheduled session.',
  },
  {
    question: 'What is Udaan 30?',
    answer:
      'Udaan 30 is Helpamart’s structured 30-day mentorship experience designed around one clear goal direction, weekly progress milestones, and scheduled conversations over Google Meet where applicable—open to learners across career, academic, creative, business, and personal paths.',
  },
  {
    question: 'How can I get help or support?',
    answer:
      'Visit our Help and Support or Contact page at any time. If you have questions about a session, mentor profile, or Udaan 30 enrollment, our support team is ready to assist.',
  },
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
  if (priceCents === 0) return 'Complimentary'
  const amount = Math.round(priceCents / 100)
  if (currency === 'INR') return `₹${amount}`
  if (currency === 'USD') return `$${amount}`
  if (currency === 'EUR') return `€${amount}`
  if (currency === 'GBP') return `£${amount}`
  return `${currency} ${amount}`
}

export default function Home() {
  const navigate = useNavigate()
  const reduce = useReducedMotion()
  const heroSectionRef = useRef<HTMLElement>(null)
  const heroMotion = useHeroMotion(heroSectionRef)

  const [liveMentors, setLiveMentors] = useState<Mentor[]>([])
  const [mentorsLoading, setMentorsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedAreaId, setSelectedAreaId] = useState<string>('all')

  useEffect(() => {
    let cancelled = false
    setMentorsLoading(true)

    async function fetchMentors() {
      try {
        const { data, error } = await supabase
          .from('mentors')
          .select('*')
          .eq('status', 'published')
          .order('published_at', { ascending: false })
          .limit(12)

        if (cancelled) return
        if (error || !Array.isArray(data)) {
          setLiveMentors([])
          return
        }

        const mapped: Mentor[] = data.map((row: any) => {
          const services = parseArr(row.services)
          const prices = services
            .map((s: any) => (typeof s?.priceCents === 'number' ? s.priceCents : null))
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
            languages: parseArr(row.languages),
            yearsExperience: row.years_experience ?? null,
            linkedinUrl: row.linkedin_url || null,
            websiteUrl: row.website_url || null,
            education: parseArr(row.education),
            companies: parseArr(row.companies),
            achievements: parseArr(row.achievements),
            status: row.status || 'published',
            timezone: row.timezone || 'UTC',
            bufferMinutes: row.buffer_minutes ?? 15,
            advanceDays: row.advance_days ?? 30,
            minNoticeHours: row.min_notice_hours ?? 24,
            maxBookingsPerDay: row.max_bookings_per_day ?? 4,
            categories: parseArr(row.categories),
            skills: parseArr(row.skills),
            services,
            availability: parseArr(row.availability),
            startingPriceCents:
              row.starting_price_cents ?? (prices.length > 0 ? Math.min(...prices) : null),
            availabilityPreview: row.availability_preview ?? null,
          }
        })

        setLiveMentors(mapped)
      } catch {
        if (!cancelled) setLiveMentors([])
      } finally {
        if (!cancelled) setMentorsLoading(false)
      }
    }

    fetchMentors()
    return () => {
      cancelled = true
    }
  }, [])

  const isPreviewMode = !mentorsLoading && liveMentors.length === 0
  const baseMentors = liveMentors.length > 0 ? liveMentors : DEMO_MENTORS

  const filteredPreviewMentors = useMemo(() => {
    let list = baseMentors
    if (selectedAreaId !== 'all') {
      const area = DISCOVERY_AREAS.find(a => a.id === selectedAreaId)
      if (area) {
        const areaTerms = new Set([
          area.title.toLowerCase(),
          ...area.matchCategories.map(c => c.toLowerCase()),
        ])
        list = list.filter(m =>
          [...(m.categories || []), ...(m.skills || [])].some(item =>
            areaTerms.has(item.toLowerCase()),
          ),
        )
      }
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase()
      list = list.filter(
        m =>
          m.name.toLowerCase().includes(q) ||
          m.role.toLowerCase().includes(q) ||
          m.intro.toLowerCase().includes(q) ||
          m.categories.some(c => c.toLowerCase().includes(q)) ||
          m.skills.some(s => s.toLowerCase().includes(q)),
      )
    }
    return list.slice(0, 4)
  }, [baseMentors, selectedAreaId, searchQuery])

  const heroMentors = baseMentors.slice(0, 3)

  function handleHeroSearchSubmit(e: React.FormEvent) {
    e.preventDefault()
    const next = new URLSearchParams()
    if (searchQuery.trim()) next.set('q', searchQuery.trim())
    if (selectedAreaId !== 'all') {
      const area = DISCOVERY_AREAS.find(a => a.id === selectedAreaId)
      if (area) next.set('category', area.matchCategories[0])
    }
    const qs = next.toString()
    navigate(qs ? `/find-mentor?${qs}` : '/find-mentor')
  }

  return (
    <main id="main-content" className="bg-ivory text-ink overflow-x-clip">
      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          1. HERO — EXPRESSIVE EDITORIAL COMPOSITION
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section
        ref={heroSectionRef}
        onPointerMove={e => heroMotion.handlePointerMove(e.clientX, e.clientY)}
        onPointerLeave={heroMotion.handlePointerLeave}
        className="relative pt-28 pb-20 lg:pt-36 lg:pb-28 border-b border-warm-grey overflow-hidden"
      >
        <HeroBackgroundLayer motionState={heroMotion} />

        <div className="relative z-10 mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 gap-14 lg:grid-cols-12 lg:items-center lg:gap-10">
            {/* Left Editorial Typography & CTAs */}
            <div className="lg:col-span-7">
              <motion.p
                initial={reduce ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease }}
                className="inline-flex items-center gap-2.5 rounded-full border border-ink/12 bg-white px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-ink mb-7"
              >
                <span className="h-2 w-2 rounded-full bg-coral" aria-hidden="true" />
                Human-First Mentorship
              </motion.p>

              <motion.h1
                initial={reduce ? false : { opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.75, ease, delay: 0.06 }}
                className="text-editorial-hero text-ink max-w-4xl"
              >
                YOU DON&apos;T HAVE TO FIGURE IT{' '}
                <span className="italic-serif font-normal inline-block text-ink relative">
                  ALL OUT ALONE.
                  <span
                    className="hidden sm:block absolute -bottom-1 left-0 right-0 h-3 bg-lime/80 -z-10 rounded-full"
                    aria-hidden="true"
                  />
                </span>
              </motion.h1>

              <motion.p
                initial={reduce ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.75, ease, delay: 0.14 }}
                className="mt-7 text-editorial-body text-secondary max-w-[54ch]"
              >
                Every big decision, new beginning and ambitious goal deserves the right
                guidance. Find people who&apos;ve been there and take your next step with
                confidence.
              </motion.p>

              <motion.div
                initial={reduce ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.75, ease, delay: 0.22 }}
                className="mt-9 flex flex-col sm:flex-row sm:items-center gap-3.5"
              >
                <Link to="/find-mentor" className="btn-ink w-full sm:w-auto">
                  Find a Mentor
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link to="/become-a-mentor" className="btn-outline w-full sm:w-auto">
                  Become a Mentor
                </Link>
              </motion.div>

              <motion.div
                initial={reduce ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.7, delay: 0.3 }}
                className="mt-8 pt-6 border-t border-warm-grey flex flex-wrap items-center justify-between gap-4 max-w-xl"
              >
                <p className="text-sm text-secondary">
                  Your next breakthrough could begin with one conversation.
                </p>
                <Link
                  to="/udaan-30"
                  className="inline-flex items-center gap-2 rounded-full bg-lavender/70 hover:bg-lavender px-4 py-1.5 text-xs font-semibold text-ink transition-colors"
                >
                  <span className="h-2 w-2 rounded-full bg-lime border border-ink/25" aria-hidden="true" />
                  <span>Explore Udaan 30</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </motion.div>
            </div>

            {/* Right Live Floating Mentorship Labels + Mentor Card */}
            <div className="lg:col-span-5">
              <HeroExperience mentors={heroMentors} motionState={heroMotion} />
            </div>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          2. STORYTELLING — THE POWER OF THE RIGHT GUIDANCE
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="bg-ink text-white py-20 lg:py-28">
        <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center lg:gap-16">
            <div className="lg:col-span-6">
              <Reveal>
                <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-coral mb-5">
                  <span className="h-2 w-2 rounded-full bg-coral" aria-hidden="true" />
                  The Power of Guidance
                </p>

                <h2 className="text-editorial-xl font-display text-white">
                  Sometimes, one conversation{' '}
                  <span className="italic-serif font-normal text-lavender">
                    changes everything.
                  </span>
                </h2>

                <p className="mt-6 text-editorial-body text-white/75 max-w-[54ch]">
                  Whether you are weighing a career shift, choosing an academic direction,
                  sharpening a new skill, building a business, or navigating personal growth,
                  articles and tutorials rarely answer your exact situation.
                </p>

                <p className="mt-4 text-editorial-body text-white/75 max-w-[54ch]">
                  Helpamart connects you directly with people who hold lived experience—so
                  you can ask honest questions, see blind spots early, and move forward with
                  calm conviction.
                </p>

                <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-5 pt-8 border-t border-white/12">
                  {[
                    { label: 'Lived perspective', sub: 'Learn from people who walked the path' },
                    { label: 'Honest dialogue', sub: 'Ask questions tailored to your context' },
                    { label: 'Clearer direction', sub: 'Replace overwhelm with next steps' },
                  ].map(item => (
                    <div key={item.label}>
                      <p className="text-sm font-semibold text-lime">{item.label}</p>
                      <p className="mt-1 text-xs leading-relaxed text-white/65">{item.sub}</p>
                    </div>
                  ))}
                </div>
              </Reveal>
            </div>

            <div className="lg:col-span-6">
              <Reveal delay={0.1}>
                <div className="relative overflow-hidden rounded-[2rem] border border-white/15 bg-white/5">
                  <img
                    src="/home-how-02.jpg"
                    alt="An experienced mentor speaking thoughtfully with a younger professional at a sunlit cafe table"
                    loading="lazy"
                    decoding="async"
                    className="aspect-[4/3] w-full object-cover"
                  />
                  <div className="p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-ink/95 border-t border-white/10">
                    <p className="font-serif-accent italic text-xl text-white/90">
                      &ldquo;The right perspective turns hesitation into momentum.&rdquo;
                    </p>
                    <Link
                      to="/find-mentor"
                      className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-lime hover:underline shrink-0"
                    >
                      Find your mentor <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          3. FIND A MENTOR — DISCOVERY PREVIEW
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="bg-white py-20 lg:py-28 border-b border-warm-grey">
        <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between mb-10">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-secondary mb-4">
                <span className="h-2 w-2 rounded-full bg-ink" aria-hidden="true" />
                Find a Mentor
              </p>
              <h2 className="text-editorial-lg font-display text-ink">
                Find someone who&apos;s already walked the path.
              </h2>
              <p className="mt-3 text-editorial-body text-secondary">
                Whatever you&apos;re working towards, meet someone who can help you move forward.
              </p>
            </div>

            <Link
              to="/find-mentor"
              className="btn-outline self-start lg:self-auto"
            >
              Open mentor marketplace <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {/* Search Experience */}
          <search>
            <form
              onSubmit={handleHeroSearchSubmit}
              className="rounded-3xl border border-warm-grey bg-ivory p-3 sm:p-4 mb-6"
            >
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div className="relative flex-1 flex items-center bg-white rounded-2xl border border-warm-grey focus-within:border-ink transition-colors">
                  <Search className="h-5 w-5 text-secondary ml-4 shrink-0" aria-hidden="true" />
                  <label htmlFor="home-mentor-search" className="visually-hidden">
                    What would you like guidance with?
                  </label>
                  <input
                    id="home-mentor-search"
                    type="search"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="What would you like guidance with?"
                    className="w-full bg-transparent px-3.5 py-3.5 text-base text-ink placeholder:text-muted outline-none min-h-[48px]"
                  />
                </div>
                <button type="submit" className="btn-ink shrink-0">
                  Search mentors
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </form>
          </search>

          {/* 8-Domain Category Filter Strip */}
          <div
            className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-4 mb-8 border-b border-warm-grey"
            role="group"
            aria-label="Filter mentors by domain"
          >
            <button
              type="button"
              onClick={() => setSelectedAreaId('all')}
              aria-pressed={selectedAreaId === 'all'}
              className={`pill ${selectedAreaId === 'all' ? 'pill-active' : ''}`}
            >
              All areas
            </button>
            {DISCOVERY_AREAS.map(area => (
              <button
                key={area.id}
                type="button"
                onClick={() => setSelectedAreaId(area.id === selectedAreaId ? 'all' : area.id)}
                aria-pressed={selectedAreaId === area.id}
                className={`pill ${selectedAreaId === area.id ? 'pill-active' : ''}`}
              >
                {area.shortLabel}
              </button>
            ))}
          </div>

          {/* Transparent Demo Indicator when previewing */}
          {isPreviewMode && (
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-ink/12 bg-lavender/45 px-5 py-3.5">
              <p className="text-xs sm:text-sm text-ink">
                <strong className="font-semibold">Demonstration preview:</strong> Showing sample
                mentor profiles to illustrate the discovery layout. Live published mentors will
                appear here automatically.
              </p>
              <Link
                to="/become-a-mentor"
                className="text-xs font-bold text-ink underline shrink-0"
              >
                Create a mentor profile →
              </Link>
            </div>
          )}

          {/* Mentor Cards Grid */}
          {mentorsLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="rounded-3xl border border-warm-grey overflow-hidden bg-white">
                  <div className="skeleton aspect-[4/4.3] w-full !rounded-none" />
                  <div className="p-5 space-y-3">
                    <div className="skeleton h-5 w-2/3" />
                    <div className="skeleton h-4 w-4/5" />
                    <div className="skeleton h-4 w-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredPreviewMentors.length === 0 ? (
            <div className="rounded-3xl border border-warm-grey bg-ivory p-12 text-center">
              <p className="text-card-title font-display text-ink">
                No profiles matched that filter yet.
              </p>
              <p className="mt-2 text-sm text-secondary max-w-md mx-auto">
                Clear the search or explore another mentorship domain to browse available profiles.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('')
                  setSelectedAreaId('all')
                }}
                className="btn-ink mt-6"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {filteredPreviewMentors.map(mentor => (
                <HomeMentorCard key={mentor.id} mentor={mentor} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          4. HOW HELPMART WORKS — HORIZONTAL JOURNEY
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="bg-ivory py-20 lg:py-28 border-b border-warm-grey">
        <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between mb-14">
            <div className="max-w-xl">
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-secondary mb-4">
                <span className="h-2 w-2 rounded-full bg-coral" aria-hidden="true" />
                How Helpamart Works
              </p>
              <h2 className="text-editorial-lg font-display text-ink">
                Four quiet steps from uncertainty to action.
              </h2>
            </div>
            <Link
              to="/how-it-works"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink hover:underline"
            >
              See the full booking journey <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            {HOW_STEPS.map((step, i) => (
              <Reveal key={step.n} delay={i * 0.07}>
                <article className="h-full border-t-2 border-ink pt-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-baseline justify-between mb-6">
                      <span className="font-display text-5xl sm:text-6xl font-bold tracking-tight text-ink">
                        {step.n}
                      </span>
                      <span className="h-2.5 w-2.5 rounded-full bg-lime border border-ink/25" aria-hidden="true" />
                    </div>
                    <h3 className="text-card-title font-display text-ink mb-3">
                      {step.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-secondary">{step.body}</p>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          5. EXPLORE YOUR POSSIBILITIES — ASYMMETRIC GRID
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="bg-warm-grey/55 py-20 lg:py-28 border-b border-warm-grey">
        <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between mb-14">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-secondary mb-4">
                <span className="h-2 w-2 rounded-full bg-ink" aria-hidden="true" />
                Explore Your Possibilities
              </p>
              <h2 className="text-editorial-lg font-display text-ink">
                There&apos;s more than one way to grow.
              </h2>
            </div>
            <Link to="/find-mentor" className="btn-outline self-start md:self-auto">
              Browse all categories
            </Link>
          </div>

          {/* Asymmetric Architectural Bento */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-12">
            {/* Tile 1: Wide Visual Lavender Feature */}
            <Link
              to={`/find-mentor?category=${encodeURIComponent(DISCOVERY_AREAS[0].matchCategories[0])}`}
              className="group lg:col-span-7 rounded-3xl border border-ink/12 bg-lavender overflow-hidden grid grid-cols-1 sm:grid-cols-12 transition-transform duration-300 hover:-translate-y-1"
            >
              <div className="sm:col-span-7 p-7 sm:p-8 flex flex-col justify-between gap-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink/70">01</span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full border border-ink/20 bg-white transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                    <ArrowUpRight className="h-4 w-4 text-ink" aria-hidden="true" />
                  </span>
                </div>
                <div>
                  <h3 className="text-card-title font-display text-ink">
                    {DISCOVERY_AREAS[0].title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-ink/80">
                    {DISCOVERY_AREAS[0].description}
                  </p>
                </div>
              </div>
              <div className="sm:col-span-5 min-h-[210px] overflow-hidden">
                <img
                  src="/home-hero.jpg"
                  alt={DISCOVERY_AREAS[0].imageAlt}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
            </Link>

            {/* Tile 2: Deep Ink AI & Data Science */}
            <Link
              to={`/find-mentor?category=${encodeURIComponent(DISCOVERY_AREAS[2].matchCategories[0])}`}
              className="group lg:col-span-5 rounded-3xl border border-ink bg-ink text-white p-7 sm:p-8 flex flex-col justify-between gap-8 transition-transform duration-300 hover:-translate-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-lime">02</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <ArrowUpRight className="h-4 w-4 text-white" aria-hidden="true" />
                </span>
              </div>
              <div>
                <h3 className="text-card-title font-display text-white">
                  {DISCOVERY_AREAS[2].title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-white/75">
                  {DISCOVERY_AREAS[2].description}
                </p>
              </div>
            </Link>

            {/* Tile 3: Technology & Engineering */}
            <Link
              to={`/find-mentor?category=${encodeURIComponent(DISCOVERY_AREAS[1].matchCategories[0])}`}
              className="group lg:col-span-4 rounded-3xl border border-warm-grey bg-white p-7 flex flex-col justify-between gap-8 transition-transform duration-300 hover:-translate-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-secondary">03</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-ink/15 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <ArrowUpRight className="h-4 w-4 text-ink" aria-hidden="true" />
                </span>
              </div>
              <div>
                <h3 className="text-card-title font-display text-ink">
                  {DISCOVERY_AREAS[1].title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-secondary">
                  {DISCOVERY_AREAS[1].description}
                </p>
              </div>
            </Link>

            {/* Tile 4: Electric Lime Communication & Personal Dev */}
            <Link
              to={`/find-mentor?category=${encodeURIComponent(DISCOVERY_AREAS[5].matchCategories[0])}`}
              className="group lg:col-span-4 rounded-3xl border border-ink/15 bg-lime p-7 flex flex-col justify-between gap-8 transition-transform duration-300 hover:-translate-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-ink/80">04</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-ink/20 bg-white transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <ArrowUpRight className="h-4 w-4 text-ink" aria-hidden="true" />
                </span>
              </div>
              <div>
                <h3 className="text-card-title font-display text-ink">
                  {DISCOVERY_AREAS[5].title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-ink/80">
                  {DISCOVERY_AREAS[5].description}
                </p>
              </div>
            </Link>

            {/* Tile 5: Business & Entrepreneurship */}
            <Link
              to={`/find-mentor?category=${encodeURIComponent(DISCOVERY_AREAS[3].matchCategories[0])}`}
              className="group lg:col-span-4 rounded-3xl border border-warm-grey bg-ivory p-7 flex flex-col justify-between gap-8 transition-transform duration-300 hover:-translate-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-secondary">05</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-ink/15 bg-white transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <ArrowUpRight className="h-4 w-4 text-ink" aria-hidden="true" />
                </span>
              </div>
              <div>
                <h3 className="text-card-title font-display text-ink">
                  {DISCOVERY_AREAS[3].title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-secondary">
                  {DISCOVERY_AREAS[3].description}
                </p>
              </div>
            </Link>

            {/* Tile 6: Wide Creative & Design with Photography */}
            <Link
              to={`/find-mentor?category=${encodeURIComponent(DISCOVERY_AREAS[6].matchCategories[0])}`}
              className="group lg:col-span-6 rounded-3xl border border-warm-grey bg-white overflow-hidden grid grid-cols-1 sm:grid-cols-12 transition-transform duration-300 hover:-translate-y-1"
            >
              <div className="sm:col-span-5 min-h-[200px] overflow-hidden">
                <img
                  src="/home-how-03.jpg"
                  alt={DISCOVERY_AREAS[6].imageAlt}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="sm:col-span-7 p-7 flex flex-col justify-between gap-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-secondary">06</span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full border border-ink/15 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                    <ArrowUpRight className="h-4 w-4 text-ink" aria-hidden="true" />
                  </span>
                </div>
                <div>
                  <h3 className="text-card-title font-display text-ink">
                    {DISCOVERY_AREAS[6].title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-secondary">
                    {DISCOVERY_AREAS[6].description}
                  </p>
                </div>
              </div>
            </Link>

            {/* Tile 7: Education & Exams */}
            <Link
              to={`/find-mentor?category=${encodeURIComponent(DISCOVERY_AREAS[4].matchCategories[0])}`}
              className="group lg:col-span-3 rounded-3xl border border-warm-grey bg-white p-7 flex flex-col justify-between gap-8 transition-transform duration-300 hover:-translate-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-secondary">07</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-ink/15 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <ArrowUpRight className="h-4 w-4 text-ink" aria-hidden="true" />
                </span>
              </div>
              <div>
                <h3 className="text-card-title font-display text-ink">
                  {DISCOVERY_AREAS[4].title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-secondary">
                  {DISCOVERY_AREAS[4].description}
                </p>
              </div>
            </Link>

            {/* Tile 8: Finance & Specialist */}
            <Link
              to={`/find-mentor?category=${encodeURIComponent(DISCOVERY_AREAS[7].matchCategories[0])}`}
              className="group lg:col-span-3 rounded-3xl border border-ink/12 bg-lavender/65 p-7 flex flex-col justify-between gap-8 transition-transform duration-300 hover:-translate-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-ink/70">08</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-ink/20 bg-white transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <ArrowUpRight className="h-4 w-4 text-ink" aria-hidden="true" />
                </span>
              </div>
              <div>
                <h3 className="text-card-title font-display text-ink">
                  {DISCOVERY_AREAS[7].title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink/80">
                  {DISCOVERY_AREAS[7].description}
                </p>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          6. BECOME A MENTOR — EASY ONBOARDING SHOWCASE
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="bg-ivory py-20 lg:py-28">
        <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center lg:gap-16">
            {/* Left: Portrait & Product Builder Mockup */}
            <div className="lg:col-span-6 order-2 lg:order-1">
              <div className="relative mx-auto max-w-xl">
                <div className="overflow-hidden rounded-[2rem] border border-warm-grey bg-warm-grey aspect-[4/4.2]">
                  <img
                    src="/home-hero-portrait.jpg"
                    alt="An experienced mentor smiling naturally in soft architectural daylight"
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover object-top"
                  />
                </div>

                {/* Overlapping Product Mockup Card */}
                <div className="relative sm:absolute sm:-right-6 sm:-bottom-6 mt-4 sm:mt-0 w-full sm:w-[22rem] rounded-3xl border border-ink/15 bg-white p-5 shadow-[0_24px_60px_rgba(21,21,21,0.14)]">
                  <div className="flex items-center justify-between pb-3 border-b border-warm-grey">
                    <span className="text-xs font-bold uppercase tracking-wider text-secondary">
                      Mentor Profile Builder
                    </span>
                    <span className="rounded-full bg-lime px-2.5 py-0.5 text-[11px] font-bold text-ink">
                      Step 3 · Services
                    </span>
                  </div>
                  <div className="mt-3.5 space-y-2.5">
                    <div className="rounded-2xl bg-ivory p-3 border border-warm-grey flex items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold text-ink">1:1 Career Strategy</p>
                        <p className="text-[11px] text-secondary">45 min · Google Meet</p>
                      </div>
                      <span className="text-xs font-bold text-ink">Custom rate</span>
                    </div>
                    <div className="rounded-2xl bg-ivory p-3 border border-warm-grey flex items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold text-ink">Weekly Availability</p>
                        <p className="text-[11px] text-secondary">Tue, Thu · Evening windows</p>
                      </div>
                      <Clock className="h-4 w-4 text-ink" aria-hidden="true" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Copy & Benefits */}
            <div className="lg:col-span-6 order-1 lg:order-2">
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-secondary mb-4">
                <span className="h-2 w-2 rounded-full bg-coral" aria-hidden="true" />
                Become a Mentor
              </p>

              <h2 className="text-editorial-xl font-display text-ink">
                Your experience could change someone&apos;s future.
              </h2>

              <p className="mt-5 text-editorial-body text-secondary max-w-xl">
                You&apos;ve learned, built, achieved and overcome challenges. Share what you
                know and help someone take their next step.
              </p>

              <ul className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {MENTOR_BENEFITS.map(benefit => (
                  <li
                    key={benefit}
                    className="flex items-center gap-3 rounded-2xl border border-warm-grey bg-white px-4 py-3 text-sm font-medium text-ink"
                  >
                    <CheckCircle2 className="h-4 w-4 text-ink shrink-0" aria-hidden="true" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-9 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
                <Link to="/become-a-mentor" className="btn-ink">
                  Become a Mentor
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link to="/how-it-works" className="btn-outline">
                  See how it works
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          7. UDAAN 30 — SIGNATURE PROGRAM
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <Udaan30Section />

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          8. REAL PEOPLE. REAL PROGRESS.
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <StoriesSection preview={true} />

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          9. QUESTIONS BEFORE YOU BEGIN — ACCESSIBLE FAQ
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="bg-white py-20 lg:py-28 border-t border-warm-grey">
        <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-secondary mb-4">
                <span className="h-2 w-2 rounded-full bg-coral" aria-hidden="true" />
                Questions Before You Begin
              </p>
              <h2 id="home-faq-heading" className="text-editorial-lg font-display text-ink">
                Clear answers, before you commit.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-secondary max-w-sm">
                Everything you need to know about finding a mentor, booking sessions, mentor
                publishing, Udaan 30, and support.
              </p>
              <Link
                to="/help"
                className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-ink hover:underline"
              >
                Visit Help and Support <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="lg:col-span-8">
              <FaqAccordion headingId="home-faq-heading" items={HOME_FAQS} />
            </div>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          10. FINAL CONVERSION SECTION
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="bg-lavender py-24 lg:py-32 border-t border-ink/10">
        <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10">
          <div className="rounded-[2.25rem] bg-ink text-white p-8 sm:p-14 lg:p-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-8">
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-lime mb-5">
                <span className="h-2 w-2 rounded-full bg-lime" aria-hidden="true" />
                Take the Next Step
              </p>
              <h2 className="text-editorial-xl font-display text-white max-w-3xl">
                Your next chapter starts with{' '}
                <span className="italic-serif font-normal text-lime">
                  a conversation.
                </span>
              </h2>
              <p className="mt-5 text-editorial-body text-white/75 max-w-xl">
                Find someone who can guide you. Or become the person someone else needs.
              </p>
            </div>

            <div className="lg:col-span-4 flex flex-col gap-3.5 sm:flex-row lg:flex-col">
              <Link to="/find-mentor" className="btn-lime w-full justify-between">
                <span>Find a Mentor</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/become-a-mentor"
                className="inline-flex items-center justify-between rounded-full border border-white/25 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white hover:bg-white/12 transition-colors min-h-[50px]"
              >
                <span>Become a Mentor</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}

function HomeMentorCard({ mentor }: { mentor: Mentor & { isDemo?: boolean } }) {
  const isDemo = Boolean(mentor.isDemo)
  const isVerified = !isDemo && mentor.status === 'published'
  const configuredPrice = formatConfiguredPrice(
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
    <article className="card-mentor flex flex-col justify-between">
      <div>
        <Link to={`/mentor/${mentor.slug}`} className="block relative aspect-[4/4.3] overflow-hidden bg-ivory">
          {mentor.photoUrl ? (
            <img
              src={mentor.photoUrl}
              alt={`${mentor.name}, ${mentor.role}`}
              loading="lazy"
              decoding="async"
              className="mentor-photo h-full w-full object-cover object-top transition-transform duration-500"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-lavender/45 font-display text-5xl font-semibold text-ink">
              {mentor.name.slice(0, 1)}
            </div>
          )}

          {isDemo ? (
            <span className="absolute top-3 left-3 rounded-full border border-ink/15 bg-white/92 backdrop-blur-sm px-3 py-1 text-[11px] font-semibold text-ink">
              Demo Preview
            </span>
          ) : isVerified ? (
            <span className="absolute top-3 left-3 rounded-full bg-lime px-3 py-1 text-[11px] font-bold text-ink border border-ink/15">
              Verified
            </span>
          ) : null}

          {hasAvailability && (
            <span className="absolute bottom-3 left-3 rounded-full bg-ink/85 backdrop-blur-sm px-3 py-1 text-[11px] font-medium text-white">
              {mentor.availabilityPreview || 'Availability configured'}
            </span>
          )}
        </Link>

        <div className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-lg font-display font-bold text-ink truncate">{mentor.name}</h3>
            {hasRealRating && (
              <span className="text-xs font-semibold text-ink shrink-0">
                ★ {mentor.rating?.toFixed(1)} ({mentor.reviewCount})
              </span>
            )}
          </div>

          <p className="mt-0.5 text-sm text-secondary truncate">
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
              {mentor.skills.slice(0, 2).map(skill => (
                <span
                  key={skill}
                  className="rounded-full bg-ivory px-2.5 py-1 text-[11px] font-medium text-ink border border-warm-grey"
                >
                  {skill}
                </span>
              ))}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-secondary">
            {mentor.languages?.length > 0 && (
              <span className="inline-flex items-center gap-1">
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                {mentor.languages.slice(0, 2).join(', ')}
              </span>
            )}
            {typeof mentor.yearsExperience === 'number' && mentor.yearsExperience > 0 && (
              <span>{mentor.yearsExperience} yrs exp</span>
            )}
          </div>
        </div>
      </div>

      <div className="px-5 sm:px-6 pb-5 pt-4 border-t border-warm-grey flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-ink">
          {configuredPrice || (isDemo ? 'Preview profile' : 'View session details')}
        </span>
        <Link
          to={`/mentor/${mentor.slug}`}
          className="inline-flex items-center gap-1 text-xs font-bold text-ink hover:underline"
        >
          View Profile <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  )
}

function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode
  delay?: number
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '-70px' })
  const reduce = useReducedMotion()

  return (
    <motion.div
      ref={ref}
      initial={reduce ? false : { opacity: 0, y: 18 }}
      animate={inView ? { opacity: 1, y: 0 } : undefined}
      transition={{ duration: 0.65, ease, delay }}
      className={className}
    >
      {children}
    </motion.div>
  )
}
