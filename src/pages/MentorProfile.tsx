import { availableSlots, dayKey } from '@/lib/slots'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { motion, useReducedMotion, useScroll, useSpring } from 'framer-motion'
import { ArrowDown, Briefcase, ChevronDown, ChevronUp, GraduationCap, Star } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { recordProfileView } from '@/lib/mentor'
import { DEMO_MENTORS } from '@/data/demoMentors'
import { ProfileSkeleton } from '@/components/ui/LoadingSkeleton'
import { preferredDisplayTimezone } from '@/lib/calendar'
import { getMentorAccent, mentorAccentVars } from '@/components/mentor/mentorTheme'
import { MentorIdentity } from '@/components/mentor/MentorIdentity'
import { MentorExpertiseSection } from '@/components/mentor/MentorExpertiseSection'
import { MentorServiceCard } from '@/components/mentor/MentorServiceCard'
import { MentorBookingPanel } from '@/components/mentor/MentorBookingPanel'
import type { Mentor, MentorService } from '@/types'

type SlotData = {
  timezone: string
  slots: { start: string; end: string; day: string }[]
  durationMinutes: number
}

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

function formatPriceLabel(priceCents: number | null | undefined, currency = 'INR'): string | null {
  if (typeof priceCents !== 'number' || Number.isNaN(priceCents)) return null
  if (priceCents === 0) return 'Complimentary'
  const amount = Math.round(priceCents / 100)
  if (currency === 'INR') return `₹${amount}`
  if (currency === 'USD') return `$${amount}`
  if (currency === 'EUR') return `€${amount}`
  if (currency === 'GBP') return `£${amount}`
  return `${currency} ${amount}`
}

function mentorGivenName(fullName?: string | null): string {
  const tokens = (fullName || '').trim().split(/\s+/).filter(Boolean)
  const idx = tokens.findIndex(t => !/^(dr|prof|mr|mrs|ms|shri|sri)\.?$/i.test(t))
  return tokens[idx >= 0 ? idx : 0] || 'Mentor'
}

const EASE = [0.22, 1, 0.36, 1] as const

export default function MentorProfile() {
  const { slug } = useParams<{ slug: string }>()
  const { user, mentor: ownMentor } = useAuth()
  const navigate = useNavigate()
  const reduceMotion = useReducedMotion()

  const [mentor, setMentor] = useState<(Mentor & { isDemo?: boolean }) | null>(null)
  const [quotedPrice, setQuotedPrice] = useState<number | null>(null)
  const [slotData, setSlotData] = useState<SlotData | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedService, setSelectedService] = useState<MentorService | null>(null)
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null)
  const [calMonth, setCalMonth] = useState(() => new Date())
  const [slotLoading, setSlotLoading] = useState(false)
  const [demoBookingConfirm, setDemoBookingConfirm] = useState(false)
  const [aboutExpanded, setAboutExpanded] = useState(false)

  const servicesRef = useRef<HTMLElement>(null)
  const bookingRef = useRef<HTMLDivElement>(null)

  const { scrollYProgress } = useScroll()
  const progressScale = useSpring(scrollYProgress, { stiffness: 220, damping: 32, restDelta: 0.001 })

  useEffect(() => {
    if (!slug) return
    setLoading(true)
    setQuotedPrice(null)
    setSelectedService(null)
    setSlotData(null)
    setDemoBookingConfirm(false)
    setSelectedDate(null)
    setSelectedSlot(null)
    setAboutExpanded(false)

    const demoMatch = DEMO_MENTORS.find(d => d.slug === slug)
    if (demoMatch) {
      setMentor(demoMatch)
      if (demoMatch.services.length > 0) setSelectedService(demoMatch.services[0])
      setLoading(false)
      return
    }

    async function loadMentor() {
      try {
        let data: any = null
        let error: any = null

        if (slug === 'me') {
          const { data: { session } } = await supabase.auth.getSession()
          if (session?.user?.id) {
            const res = await supabase
              .from('hm_mentors')
              .select('*')
              .eq('user_id', session.user.id)
              .maybeSingle()
            data = res.data
            error = res.error
          }
        } else {
          const res = await supabase
            .from('hm_mentors')
            .select('*')
            .eq('slug', slug)
            .is('archived_at', null)
            .maybeSingle()
          data = res.data
          error = res.error

          if (!data && !error && slug) {
            const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug)
            let fallbackQuery = supabase.from('hm_mentors').select('*').is('archived_at', null)
            if (isUuid) {
              fallbackQuery = fallbackQuery.or(`id.eq.${slug},slug.ilike.${slug}-%`)
            } else {
              fallbackQuery = fallbackQuery.ilike('slug', `${slug}-%`)
            }
            const { data: fallbackData } = await fallbackQuery
              .order('created_at', { ascending: false })
              .limit(1)
              .maybeSingle()
            if (fallbackData) data = fallbackData
          }
        }

        if (error || !data) {
          navigate('/find-mentor', { replace: true })
          return
        }

        let offers: any[] | null = null
        const richOfferRes = await supabase
          .from('hm_mentor_services')
          .select('id,title,description,duration_minutes,price_cents,currency,format,is_complimentary,discussion_topics,preparation_instructions')
          .eq('mentor_id', data.id)
          .eq('active', true)
          .order('sort_order')
        if (richOfferRes.error && ['42703', 'PGRST204'].includes(String(richOfferRes.error.code || ''))) {
          const legacyOfferRes = await supabase
            .from('hm_mentor_services')
            .select('id,title,description,duration_minutes,price_cents,currency,format,preparation_instructions')
            .eq('mentor_id', data.id)
            .eq('active', true)
            .order('sort_order')
          if (legacyOfferRes.error) throw legacyOfferRes.error
          offers = legacyOfferRes.data
        } else if (richOfferRes.error) {
          throw richOfferRes.error
        } else {
          offers = richOfferRes.data
        }
        const services = (offers ?? []).map(s => ({
          ...s,
          durationMinutes: s.duration_minutes,
          priceCents: s.price_cents,
          isComplimentary: s.is_complimentary === true,
          discussionTopics: Array.isArray(s.discussion_topics) ? s.discussion_topics : [],
          preparationInstructions: s.preparation_instructions ?? null,
        }))
        const prices = services
          .map((s: any) => (typeof s.priceCents === 'number' ? s.priceCents : null))
          .filter((p: any): p is number => p !== null)

        const loaded: Mentor = {
          id: data.id,
          slug: data.slug,
          name: data.name || '',
          role: data.role || '',
          company: data.company || '',
          location: data.location || '',
          intro: data.intro || '',
          about: data.about || '',
          photoUrl: data.photo_url || null,
          languages: parseArr(data.languages),
          yearsExperience: data.years_experience ?? null,
          linkedinUrl: data.linkedin_url?.startsWith('https://') ? data.linkedin_url : null,
          websiteUrl: data.website_url?.startsWith('https://') ? data.website_url : null,
          education: parseArr(data.education),
          companies: parseArr(data.companies),
          achievements: parseArr(data.achievements),
          verificationState: data.verification_state,
          isVerified: data.is_verified === true,
          status: data.status || 'published',
          timezone: data.timezone || 'UTC',
          bufferMinutes: data.buffer_minutes ?? 15,
          advanceDays: data.advance_days ?? 30,
          minNoticeHours: data.min_notice_hours ?? 24,
          maxBookingsPerDay: data.max_bookings_per_day ?? 4,
          categories: parseArr(data.categories),
          skills: parseArr(data.skills),
          services,
          availability: parseArr(data.availability),
          startingPriceCents: prices.length > 0 ? Math.min(...prices) : null,
          availabilityPreview: data.availability_preview ?? null,
          managementMode: data.management_mode || 'self_service',
          availabilityConfirmationMode: data.availability_confirmation_mode || 'recurring',
          complimentaryEnabled: data.complimentary_enabled === true,
        }

        setMentor(loaded)
        if (loaded.services.length > 0) setSelectedService(loaded.services[0])
        recordProfileView(loaded.slug).catch(() => {})
      } catch {
        navigate('/find-mentor', { replace: true })
      } finally {
        setLoading(false)
      }
    }

    loadMentor()
  }, [slug, navigate])

  useEffect(() => {
    if (!mentor || !selectedService) return
    setSlotLoading(true)
    setSelectedSlot(null)
    setSelectedDate(null)
    const timezone = mentor.timezone
    const durationMinutes = selectedService.durationMinutes
    if (mentor.isDemo) {
      setSlotData({ timezone, durationMinutes, slots: availableSlots(mentor, durationMinutes) })
      setSlotLoading(false)
      return
    }
    const controller = new AbortController()
    const query = new URLSearchParams({
      mentorSlug: mentor.slug,
      serviceId: selectedService.id || selectedService.title,
    })
    fetch('/api/book?' + query, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw Error()
        const { slots, priceCents } = await response.json()
        if (!controller.signal.aborted) setQuotedPrice(priceCents)
        if (!controller.signal.aborted) {
          setSlotData({ timezone, durationMinutes, slots })
          if (Array.isArray(slots) && slots.length > 0 && slots[0]?.day) {
            const firstDt = new Date(`${slots[0].day}T12:00:00Z`)
            if (!Number.isNaN(firstDt.getTime())) {
              setCalMonth(new Date(firstDt.getUTCFullYear(), firstDt.getUTCMonth(), 1))
            }
          }
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setSlotData(null)
      })
      .finally(() => {
        if (!controller.signal.aborted) setSlotLoading(false)
      })
    return () => controller.abort()
  }, [mentor, selectedService])

  if (loading) {
    return (
      <main id="main-content" className="min-h-screen bg-[#FAF9F6] pt-14 pb-16">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-10">
          <ProfileSkeleton />
        </div>
      </main>
    )
  }

  if (!mentor) return null

  const accent = getMentorAccent(mentor.slug || mentor.id || mentor.name)
  const isDemo = Boolean(mentor.isDemo)
  const priceFor = (service: MentorService) =>
    isDemo
      ? formatPriceLabel(service.priceCents, service.currency)
      : formatPriceLabel(
          selectedService?.id === service.id && quotedPrice !== null
            ? quotedPrice
            : service.priceCents,
          service.currency,
        )

  const startingPriceLabel =
    typeof mentor.startingPriceCents === 'number' &&
    (mentor.startingPriceCents > 0 || (mentor.startingPriceCents === 0 && mentor.complimentaryEnabled))
      ? formatPriceLabel(mentor.startingPriceCents, mentor.services[0]?.currency || 'INR')
      : null

  const isVerified = !isDemo && mentor.isVerified === true
  const isOwnProfile = Boolean(!isDemo && ownMentor?.id && mentor.id === ownMentor.id)
  const hasRealReviews =
    !isDemo && typeof mentor.rating === 'number' && typeof mentor.reviewCount === 'number'

  const today = dayKey(new Date().toISOString(), mentor.timezone)
  const displayTimezone = preferredDisplayTimezone(slotData?.timezone)

  function formatTime(iso: string) {
    return new Date(iso).toLocaleTimeString('en-IN', {
      timeZone: displayTimezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
  }

  function handleBook() {
    if (!mentor || !selectedService || !selectedSlot) return
    if (isDemo) {
      setDemoBookingConfirm(true)
      return
    }
    if (!user) {
      navigate(`/login?next=/mentor/${slug}`)
      return
    }
    navigate(`/mentor/${mentor.slug}/book`, {
      state: { service: selectedService, startAt: selectedSlot, timezone: slotData?.timezone },
    })
  }

  const timelineItems = [
    ...mentor.companies.map(label => ({ kind: 'work' as const, label })),
    ...mentor.education.map(label => ({ kind: 'edu' as const, label })),
  ]

  const isLongAbout = mentor.about.length > 440

  return (
    <main
      id="main-content"
      style={mentorAccentVars(accent)}
      className="relative min-h-screen bg-[#FAF9F6] text-[#161B22]"
    >
      {/* Restrained thin scroll-progress hairline */}
      {!reduceMotion && (
        <motion.div
          aria-hidden="true"
          style={{ scaleX: progressScale, backgroundColor: accent.primary }}
          className="fixed top-[72px] left-0 right-0 h-[2px] origin-left z-30 pointer-events-none"
        />
      )}

      {/* THE PERSONAL EDITION — Two-Column Unified Canvas */}
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-10 pt-8 pb-28 lg:pt-10 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left (~34%): Sticky Personal Identity Column */}
          <div className="lg:col-span-4 lg:sticky lg:top-[96px] min-w-0">
            <MentorIdentity
              mentor={mentor}
              accent={accent}
              isVerified={isVerified}
              isDemo={isDemo}
              hasRealReviews={hasRealReviews}
            />
          </div>

          {/* RIGHT (~66%): Flowing Portfolio, Sessions & Integrated Schedule */}
          <div className="lg:col-span-8 space-y-12 min-w-0">
            {/* Personal Editorial Opening — centered on mentor's real voice */}
            <motion.header
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.04, ease: EASE }}
              className="space-y-4"
            >
              {mentor.intro ? (
                <p className="font-display font-semibold tracking-[-0.025em] leading-[1.35] text-[clamp(1.25rem,1rem+0.9vw,1.65rem)] text-[#161B22] max-w-[44ch]">
                  {mentor.intro}
                </p>
              ) : mentor.role ? (
                <p className="font-display font-semibold tracking-[-0.025em] leading-[1.35] text-[clamp(1.25rem,1rem+0.9vw,1.65rem)] text-[#161B22] max-w-[44ch]">
                  {mentor.role}
                </p>
              ) : null}

              <div className="pt-1 flex flex-wrap items-center gap-4">
                {mentor.services.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      servicesRef.current?.scrollIntoView({
                        behavior: reduceMotion ? 'auto' : 'smooth',
                        block: 'start',
                      })
                    }
                    style={{ backgroundColor: accent.primary }}
                    className="inline-flex items-center gap-2 rounded-full px-5 min-h-[44px] text-[13.5px] font-display font-semibold text-white hover:opacity-92 active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <span>Book a session with {mentorGivenName(mentor.name)}</span>
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}

                {startingPriceLabel && (
                  <span className="text-[14px] text-[#59636E]">
                    Sessions from{' '}
                    <strong className="font-display font-bold text-[#161B22] tabular-nums">
                      {startingPriceLabel}
                    </strong>
                  </span>
                )}
              </div>
            </motion.header>

            {/* Interactive Session Collection + Progressive Schedule Panel */}
            {mentor.services.length > 0 && (
              <section ref={servicesRef} aria-labelledby="services-heading" className="space-y-5 scroll-mt-24">
                <div className="flex items-end justify-between gap-3 pb-3 border-b border-[#E5E7E8]">
                  <div>
                    <h2
                      id="services-heading"
                      className="font-display font-bold text-[24px] tracking-[-0.025em] text-[#161B22]"
                    >
                      Choose your session
                    </h2>
                  </div>
                  <span className="text-[12.5px] text-[#59636E]">
                    {mentor.services.length} {mentor.services.length === 1 ? 'offering' : 'offerings'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {mentor.services.map((srv, idx) => (
                    <MentorServiceCard
                      key={srv.id || srv.title}
                      index={idx}
                      service={srv}
                      priceLabel={priceFor(srv)}
                      active={selectedService === srv}
                      accent={accent}
                      onSelect={() => {
                        setSelectedService(srv)
                        setSelectedSlot(null)
                        setDemoBookingConfirm(false)
                        bookingRef.current?.scrollIntoView({
                          behavior: reduceMotion ? 'auto' : 'smooth',
                          block: 'nearest',
                        })
                      }}
                    />
                  ))}
                </div>

                <MentorBookingPanel
                  panelRef={bookingRef}
                  mentorName={mentor.name}
                  accent={accent}
                  isDemo={isDemo}
                  isOwnProfile={isOwnProfile}
                  selectedService={selectedService}
                  priceLabel={selectedService ? priceFor(selectedService) : null}
                  displayTimezone={displayTimezone}
                  slotLoading={slotLoading}
                  slots={slotData ? slotData.slots : null}
                  today={today}
                  calMonth={calMonth}
                  onPrevMonth={() => setCalMonth(d => new Date(d.getFullYear(), d.getMonth() - 1))}
                  onNextMonth={() => setCalMonth(d => new Date(d.getFullYear(), d.getMonth() + 1))}
                  selectedDate={selectedDate}
                  onSelectDate={dateStr => {
                    setSelectedDate(dateStr)
                    setSelectedSlot(null)
                  }}
                  selectedSlot={selectedSlot}
                  onSelectSlot={setSelectedSlot}
                  formatTime={formatTime}
                  demoBookingConfirm={demoBookingConfirm}
                  onResetDemoConfirm={() => setDemoBookingConfirm(false)}
                  onBook={handleBook}
                  weeklyConfirmedMode={mentor.availabilityConfirmationMode === 'weekly_confirmed'}
                />
              </section>
            )}

            {/* What we can work on */}
            <MentorExpertiseSection
              categories={mentor.categories}
              skills={mentor.skills}
              accent={accent}
            />

            {/* About me (comfortable reading measure + expandable if long) */}
            {mentor.about && (
              <section aria-labelledby="about-heading" className="space-y-3.5">
                <h2
                  id="about-heading"
                  className="font-display font-bold text-[24px] tracking-[-0.025em] pb-3 border-b border-[#E5E7E8] text-[#161B22]"
                >
                  About me
                </h2>
                <p
                  className={`text-[15.5px] leading-[1.72] text-[#343842] whitespace-pre-line max-w-[65ch] ${
                    isLongAbout && !aboutExpanded ? 'line-clamp-5' : ''
                  }`}
                >
                  {mentor.about}
                </p>
                {isLongAbout && (
                  <button
                    type="button"
                    onClick={() => setAboutExpanded(v => !v)}
                    className="inline-flex items-center gap-1 text-[13px] font-semibold hover:underline cursor-pointer"
                    style={{ color: accent.primary }}
                  >
                    {aboutExpanded ? (
                      <>
                        Show less <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      </>
                    ) : (
                      <>
                        Read more <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </>
                    )}
                  </button>
                )}
              </section>
            )}

            {/* Genuine Experience & Education Timeline */}
            {timelineItems.length > 0 && (
              <section aria-labelledby="experience-heading" className="space-y-4">
                <h2
                  id="experience-heading"
                  className="font-display font-bold text-[24px] tracking-[-0.025em] pb-3 border-b border-[#E5E7E8] text-[#161B22]"
                >
                  Experience &amp; Education
                </h2>
                <ol className="relative space-y-4 pl-7 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-px before:bg-[#E5E7E8]">
                  {timelineItems.map((item, idx) => {
                    const Icon = item.kind === 'work' ? Briefcase : GraduationCap
                    return (
                      <li key={`${item.kind}-${idx}`} className="relative">
                        <span
                          className="absolute -left-7 top-1 flex h-6 w-6 items-center justify-center rounded-full border border-[#E5E7E8] bg-white"
                          style={{ color: accent.primary }}
                          aria-hidden="true"
                        >
                          <Icon className="h-3 w-3" />
                        </span>
                        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#59636E]">
                          {item.kind === 'work' ? 'Experience' : 'Education'}
                        </p>
                        <p className="mt-0.5 text-[15px] font-medium text-[#161B22] leading-snug">
                          {item.label}
                        </p>
                      </li>
                    )
                  })}
                </ol>
              </section>
            )}

            {hasRealReviews && (
              <section aria-labelledby="reviews-heading" className="space-y-3">
                <h2
                  id="reviews-heading"
                  className="font-display font-bold text-[24px] tracking-[-0.025em] pb-3 border-b border-[#E5E7E8] text-[#161B22]"
                >
                  Reviews
                </h2>
                <p className="inline-flex items-center gap-2 text-[14.5px] text-[#59636E]">
                  <Star className="h-4 w-4 fill-[#161B22] text-[#161B22]" aria-hidden="true" />
                  <span>
                    Rated <strong className="text-[#161B22]">{mentor.rating?.toFixed(1)}</strong>{' '}
                    across {mentor.reviewCount} verified sessions.
                  </span>
                </p>
              </section>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Safe-Area Bottom Booking Bar */}
      {selectedService && (
        <div
          style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
          className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E5E7E8] bg-white/95 backdrop-blur-md px-4 pt-3 lg:hidden shadow-[0_-8px_24px_rgba(22,27,34,0.08)]"
        >
          <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[12.5px] font-display font-bold text-[#161B22] truncate">
                {selectedService.title}
              </p>
              <p className="text-[11.5px] text-[#59636E]">
                {selectedService.durationMinutes} min
                {priceFor(selectedService) ? ` · ${priceFor(selectedService)}` : ''}
              </p>
            </div>
            <button
              type="button"
              disabled={isOwnProfile}
              onClick={() => {
                if (selectedSlot) {
                  handleBook()
                } else {
                  bookingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
              }}
              style={{ backgroundColor: accent.primary }}
              className="inline-flex items-center justify-center rounded-full min-h-[42px] px-4 text-[12.5px] font-display font-semibold text-white shrink-0 disabled:opacity-45 cursor-pointer"
            >
              {isOwnProfile ? 'Own profile' : selectedSlot ? 'Continue' : 'Choose time'}
            </button>
          </div>
        </div>
      )}
    </main>
  )
}
