import { availableSlots, dayKey } from '@/lib/slots'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { Briefcase, GraduationCap, Star } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { recordProfileView } from '@/lib/mentor'
import { DEMO_MENTORS } from '@/data/demoMentors'
import { ProfileSkeleton } from '@/components/ui/LoadingSkeleton'
import { preferredDisplayTimezone } from '@/lib/calendar'
import { getMentorTheme, mentorThemeVars } from '@/components/mentor/mentorTheme'
import { MentorProfileHeader } from '@/components/mentor/MentorProfileHeader'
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

const STUDIO_EASE = [0.22, 1, 0.36, 1] as const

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

  const servicesRef = useRef<HTMLElement>(null)
  const bookingRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!slug) return
    setLoading(true)
    setQuotedPrice(null)
    setSelectedService(null)
    setSlotData(null)
    setDemoBookingConfirm(false)
    setSelectedDate(null)
    setSelectedSlot(null)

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

        const { data: offers, error: offerError } = await supabase
          .from('hm_mentor_services')
          .select('id,title,description,duration_minutes,price_cents,currency,format')
          .eq('mentor_id', data.id)
          .eq('active', true)
          .order('sort_order')
        if (offerError) throw offerError
        const services = (offers ?? []).map(s => ({
          ...s,
          durationMinutes: s.duration_minutes,
          priceCents: s.price_cents,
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
        if (!controller.signal.aborted) setSlotData({ timezone, durationMinutes, slots })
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
      <main id="main-content" className="min-h-screen bg-[#F8F7F2] pt-28 pb-16">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-10">
          <ProfileSkeleton />
        </div>
      </main>
    )
  }

  if (!mentor) return null

  const theme = getMentorTheme(mentor.slug || mentor.id || mentor.name)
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
    typeof mentor.startingPriceCents === 'number' && mentor.startingPriceCents > 0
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

  return (
    <main
      id="main-content"
      style={mentorThemeVars(theme)}
      className="min-h-screen bg-[#F8F7F2] text-[#171917]"
    >
      <MentorProfileHeader
        mentor={mentor}
        theme={theme}
        isVerified={isVerified}
        isDemo={isDemo}
        hasRealReviews={hasRealReviews}
        startingPriceLabel={startingPriceLabel}
        hasServices={mentor.services.length > 0}
        onExploreSessions={() =>
          servicesRef.current?.scrollIntoView({
            behavior: reduceMotion ? 'auto' : 'smooth',
            block: 'start',
          })
        }
      />

      <section
        ref={servicesRef}
        className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-10 pt-10 lg:pt-12 pb-28 lg:pb-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 scroll-mt-20"
      >
        <div className="lg:col-span-7 space-y-12 min-w-0">
          {mentor.services.length > 0 && (
            <motion.section
              aria-labelledby="services-heading"
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.12, ease: STUDIO_EASE }}
              className="space-y-4"
            >
              <div className="pb-4 border-b border-[#E5E5DE]">
                <p
                  className="text-[11px] font-bold uppercase tracking-[0.16em] mb-1.5"
                  style={{ color: theme.deep }}
                >
                  Sessions &amp; offerings
                </p>
                <h2
                  id="services-heading"
                  className="font-display font-bold text-[26px] sm:text-[28px] tracking-[-0.025em] text-[#171917]"
                >
                  How can I help you?
                </h2>
                <p className="mt-1 text-[14.5px] text-[#5D625D]">
                  Choose a conversation that fits your goals.
                </p>
              </div>

              <div className="space-y-3.5">
                {mentor.services.map((srv, idx) => (
                  <MentorServiceCard
                    key={srv.id || srv.title}
                    index={idx}
                    service={srv}
                    priceLabel={priceFor(srv)}
                    active={selectedService === srv}
                    theme={theme}
                    onSelect={() => {
                      setSelectedService(srv)
                      setSelectedSlot(null)
                      setDemoBookingConfirm(false)
                      if (window.innerWidth < 1024) {
                        bookingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                      }
                    }}
                  />
                ))}
              </div>
            </motion.section>
          )}

          <MentorExpertiseSection
            categories={mentor.categories}
            skills={mentor.skills}
            theme={theme}
          />

          {mentor.about && (
            <section aria-labelledby="about-heading" className="space-y-4">
              <div className="pb-4 border-b border-[#E5E5DE]">
                <p
                  className="text-[11px] font-bold uppercase tracking-[0.16em] mb-1.5"
                  style={{ color: theme.deep }}
                >
                  Story &amp; background
                </p>
                <h2
                  id="about-heading"
                  className="font-display font-bold text-[24px] sm:text-[26px] tracking-[-0.025em] text-[#171917]"
                >
                  About {mentor.name.split(/\s+/)[0]}
                </h2>
              </div>
              <p className="text-[15.5px] leading-[1.72] text-[#3C413C] whitespace-pre-line max-w-[65ch]">
                {mentor.about}
              </p>
            </section>
          )}

          {timelineItems.length > 0 && (
            <section aria-labelledby="experience-heading" className="space-y-5">
              <div className="pb-4 border-b border-[#E5E5DE]">
                <p
                  className="text-[11px] font-bold uppercase tracking-[0.16em] mb-1.5"
                  style={{ color: theme.deep }}
                >
                  Path so far
                </p>
                <h2
                  id="experience-heading"
                  className="font-display font-bold text-[24px] sm:text-[26px] tracking-[-0.025em] text-[#171917]"
                >
                  Experience &amp; Education
                </h2>
              </div>

              <ol className="relative space-y-5 pl-7 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-px before:bg-[#E5E5DE]">
                {timelineItems.map((item, idx) => {
                  const Icon = item.kind === 'work' ? Briefcase : GraduationCap
                  return (
                    <li key={`${item.kind}-${idx}`} className="relative">
                      <span
                        className="absolute -left-7 top-1 flex h-6 w-6 items-center justify-center rounded-full border bg-white"
                        style={{ borderColor: theme.border, color: theme.deep }}
                        aria-hidden="true"
                      >
                        <Icon className="h-3 w-3" />
                      </span>
                      <div className="rounded-2xl border border-[#E5E5DE] bg-white px-4 py-3.5">
                        <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#5D625D] mb-0.5">
                          {item.kind === 'work' ? 'Experience' : 'Education'}
                        </p>
                        <p className="text-[14.5px] font-medium text-[#171917] leading-snug">
                          {item.label}
                        </p>
                      </div>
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
                className="font-display font-bold text-[24px] tracking-[-0.02em] pb-3 border-b border-[#E5E5DE] text-[#171917]"
              >
                Reviews
              </h2>
              <p className="inline-flex items-center gap-2 text-[14.5px] text-[#5D625D]">
                <Star className="h-4 w-4 fill-[#171917] text-[#171917]" aria-hidden="true" />
                <span>
                  Rated <strong className="text-[#171917]">{mentor.rating?.toFixed(1)}</strong>{' '}
                  across {mentor.reviewCount} verified sessions.
                </span>
              </p>
            </section>
          )}
        </div>

        <div className="lg:col-span-5">
          <MentorBookingPanel
            panelRef={bookingRef}
            mentorName={mentor.name}
            theme={theme}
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
          />
        </div>
      </section>

      {selectedService && (
        <div
          style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
          className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E5E5DE] bg-white/95 backdrop-blur-md px-4 pt-3 lg:hidden shadow-[0_-8px_24px_rgba(23,25,23,0.08)]"
        >
          <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[12.5px] font-display font-bold text-[#171917] truncate">
                {selectedService.title}
              </p>
              <p className="text-[11.5px] text-[#5D625D]">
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
              style={{ backgroundColor: theme.deep }}
              className="inline-flex items-center justify-center rounded-full min-h-[42px] px-4 text-[12.5px] font-display font-semibold text-white shrink-0 disabled:opacity-45 cursor-pointer"
            >
              {isOwnProfile ? 'Own profile' : selectedSlot ? 'Continue to Book' : 'Choose a time'}
            </button>
          </div>
        </div>
      )}
    </main>
  )
}
