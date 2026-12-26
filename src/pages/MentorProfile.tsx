import { availableSlots, dayKey } from '@/lib/slots'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  Briefcase,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Globe,
  Linkedin,
  MapPin,
  Star,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { recordProfileView } from '@/lib/mentor'
import { DEMO_MENTORS } from '@/data/demoMentors'
import { CalendarSkeleton, ProfileSkeleton } from '@/components/ui/LoadingSkeleton'
import { formatTimezoneLabel, preferredDisplayTimezone } from '@/lib/calendar'
import type { Mentor, MentorService } from '@/types'

type SlotData = {
  timezone: string
  slots: { start: string; end: string; day: string }[]
  durationMinutes: number
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]
const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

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

export default function MentorProfile() {
  const { slug } = useParams<{ slug: string }>()
  const { user, mentor: ownMentor } = useAuth()
  const navigate = useNavigate()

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

        const {data: offers, error: offerError} = await supabase.from('hm_mentor_services')
          .select('id,title,description,duration_minutes,price_cents,currency,format')
          .eq('mentor_id',data.id).eq('active',true).order('sort_order')
        if (offerError) throw offerError
        const services = (offers ?? []).map(s => ({...s, durationMinutes:s.duration_minutes, priceCents:s.price_cents}))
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
          verificationState: data.verification_state, isVerified: data.is_verified === true,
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
    const query = new URLSearchParams({ mentorSlug: mentor.slug, serviceId: selectedService.id || selectedService.title })
    fetch('/api/book?' + query, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw Error()
        const { slots, priceCents } = await response.json()
        if (!controller.signal.aborted) setQuotedPrice(priceCents)
        if (!controller.signal.aborted) setSlotData({ timezone, durationMinutes, slots })
      })
      .catch(() => { if (!controller.signal.aborted) setSlotData(null) })
      .finally(() => { if (!controller.signal.aborted) setSlotLoading(false) })
    return () => controller.abort()
  }, [mentor, selectedService])

  if (loading) {
    return (
      <main id="main-content" className="min-h-screen bg-ivory py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-10">
          <ProfileSkeleton />
        </div>
      </main>
    )
  }

  if (!mentor) return null

  const isDemo = Boolean(mentor.isDemo)
  const priceFor = (service: MentorService) => isDemo
    ? formatPriceLabel(service.priceCents, service.currency)
    : formatPriceLabel(
        selectedService?.id === service.id && quotedPrice !== null
          ? quotedPrice
          : service.priceCents,
        service.currency,
      )
  const isVerified = !isDemo && mentor.isVerified === true
  const isOwnProfile = Boolean(!isDemo && ownMentor?.id && mentor.id === ownMentor.id)
  const hasRealReviews =
    !isDemo && typeof mentor.rating === 'number' && typeof mentor.reviewCount === 'number'

  const availableDates = new Set(slotData?.slots.map(s => s.day) ?? [])
  const today = dayKey(new Date().toISOString(), mentor.timezone)

  const calYear = calMonth.getFullYear()
  const calMon = calMonth.getMonth()
  const firstDay = new Date(calYear, calMon, 1).getDay()
  const daysInMonth = new Date(calYear, calMon + 1, 0).getDate()

  const slotsForDate = selectedDate
    ? slotData?.slots.filter(s => s.day === selectedDate) ?? []
    : []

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

  return (
    <main id="main-content" className="min-h-screen bg-white text-ink">
      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          PROFILE HERO
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="bg-ivory border-b border-warm-grey py-10 lg:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-10">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
            <Link
              to="/find-mentor"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-secondary hover:text-ink transition-colors"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Back to Find a Mentor
            </Link>

            {isDemo && (
              <span className="rounded-full bg-lavender px-3.5 py-1 text-xs font-semibold text-ink border border-ink/15">
                Demonstration Preview Profile
              </span>
            )}
          </div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="grid grid-cols-1 gap-8 md:grid-cols-12 md:items-center"
          >
            {/* Large Portrait */}
            <div className="md:col-span-4 lg:col-span-3">
              <div className="aspect-[4/4.6] overflow-hidden rounded-[1.75rem] border border-warm-grey bg-lavender/35 shadow-[0_20px_50px_rgba(21,21,21,0.08)]">
                {mentor.photoUrl ? (
                  <img
                    src={mentor.photoUrl}
                    alt={mentor.name}
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center font-display text-6xl font-bold text-ink">
                    {mentor.name.slice(0, 1)}
                  </div>
                )}
              </div>
            </div>

            {/* Introduction & Background Metadata */}
            <div className="md:col-span-8 lg:col-span-9">
              <div className="flex flex-wrap items-center gap-3 mb-2">
                <h1 className="text-editorial-lg font-display text-ink">{mentor.name}</h1>
                {isVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-lime px-3 py-1 text-xs font-bold text-ink border border-ink/15">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Verified
                  </span>
                )}
                {hasRealReviews && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-semibold text-ink border border-warm-grey">
                    <Star className="h-3.5 w-3.5 fill-ink text-ink" aria-hidden="true" />
                    {mentor.rating?.toFixed(1)} ({mentor.reviewCount} reviews)
                  </span>
                )}
              </div>

              <p className="text-lg font-medium text-ink/85">
                {mentor.role}
                {mentor.company && mentor.company !== 'Sample Preview' ? ` · ${mentor.company}` : ''}
              </p>

              {mentor.intro && (
                <p className="mt-4 text-editorial-body text-secondary max-w-2xl">
                  {mentor.intro}
                </p>
              )}

              <div className="mt-5 flex flex-wrap gap-4 text-sm text-secondary">
                {mentor.location && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-ink" aria-hidden="true" />
                    {mentor.location}
                  </span>
                )}
                {typeof mentor.yearsExperience === 'number' && mentor.yearsExperience > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <Briefcase className="h-4 w-4 text-ink" aria-hidden="true" />
                    {mentor.yearsExperience}+ years experience
                  </span>
                )}
                {mentor.languages?.length > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <Globe className="h-4 w-4 text-ink" aria-hidden="true" />
                    {mentor.languages.join(', ')}
                  </span>
                )}
              </div>

              {mentor.categories?.length > 0 && (
                <div className="mt-5 flex flex-wrap gap-2">
                  {mentor.categories.map(cat => (
                    <span
                      key={cat}
                      className="rounded-full border border-warm-grey bg-white px-3.5 py-1 text-xs font-medium text-ink"
                    >
                      {cat}
                    </span>
                  ))}
                </div>
              )}

              {(mentor.linkedinUrl || mentor.websiteUrl) && (
                <div className="mt-5 flex flex-wrap gap-4">
                  {mentor.linkedinUrl && (
                    <a
                      href={mentor.linkedinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-ink hover:underline"
                    >
                      <Linkedin className="h-4 w-4" aria-hidden="true" /> LinkedIn
                    </a>
                  )}
                  {mentor.websiteUrl && (
                    <a
                      href={mentor.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-ink hover:underline"
                    >
                      <ExternalLink className="h-4 w-4" aria-hidden="true" /> Website
                    </a>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          MAIN PROFILE CONTENT + BOOKING RAIL
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-10 py-14 pb-28 lg:pb-14 grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Left Details Column */}
        <div className="lg:col-span-7 space-y-12">
          {mentor.about && (
            <div>
              <h2 className="text-card-title font-display text-ink pb-3 border-b border-warm-grey mb-4">
                About
              </h2>
              <p className="text-base leading-relaxed text-secondary whitespace-pre-line">
                {mentor.about}
              </p>
            </div>
          )}

          {mentor.skills?.length > 0 && (
            <div>
              <h2 className="text-card-title font-display text-ink pb-3 border-b border-warm-grey mb-4">
                Areas &amp; Skills
              </h2>
              <div className="flex flex-wrap gap-2">
                {mentor.skills.map(skill => (
                  <span
                    key={skill}
                    className="rounded-full bg-ivory border border-warm-grey px-3.5 py-1.5 text-sm font-medium text-ink"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          {mentor.services.length > 0 && (
            <div>
              <h2 className="text-card-title font-display text-ink pb-3 border-b border-warm-grey mb-4">
                Services Offered
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {mentor.services.map(srv => {
                  const active = selectedService === srv
                  const priceLabel = priceFor(srv)
                  return (
                    <button
                      key={srv.id || srv.title}
                      type="button"
                      onClick={() => {
                        setSelectedService(srv)
                        setSelectedSlot(null)
                        setDemoBookingConfirm(false)
                        bookingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
                      }}
                      className={`text-left rounded-3xl border-2 p-5 transition-all cursor-pointer ${
                        active
                          ? 'border-ink bg-lavender/35'
                          : 'border-warm-grey bg-white hover:border-ink/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display font-bold text-base text-ink">{srv.title}</h3>
                        {active && <CheckCircle2 className="h-4 w-4 text-ink shrink-0 mt-0.5" aria-hidden="true" />}
                      </div>
                      {srv.description && (
                        <p className="mt-2 text-sm text-secondary leading-relaxed">{srv.description}</p>
                      )}
                      <div className="mt-4 flex flex-wrap items-center gap-3 text-xs font-semibold text-ink">
                        <span className="inline-flex items-center gap-1 text-secondary">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" /> {srv.durationMinutes} min
                        </span>
                        <span className="capitalize text-secondary">· {srv.format}</span>
                        {priceLabel && (
                          <span className="ml-auto rounded-full bg-lime px-2.5 py-0.5 text-ink">
                            {priceLabel}
                          </span>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {(mentor.companies.length > 0 || mentor.education.length > 0) && (
            <div>
              <h2 className="text-card-title font-display text-ink pb-3 border-b border-warm-grey mb-4">
                Experience &amp; Background
              </h2>
              <div className="space-y-3">
                {mentor.companies.map((c, i) => (
                  <div key={`c-${i}`} className="flex items-center gap-3 rounded-2xl bg-ivory p-4 border border-warm-grey">
                    <Briefcase className="h-4 w-4 text-ink shrink-0" aria-hidden="true" />
                    <span className="text-sm font-medium text-ink">{c}</span>
                  </div>
                ))}
                {mentor.education.map((e, i) => (
                  <div key={`e-${i}`} className="flex items-center gap-3 rounded-2xl bg-ivory p-4 border border-warm-grey">
                    <Star className="h-4 w-4 text-ink shrink-0" aria-hidden="true" />
                    <span className="text-sm font-medium text-ink">{e}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {hasRealReviews && (
            <div>
              <h2 className="text-card-title font-display text-ink pb-3 border-b border-warm-grey mb-4">
                Reviews
              </h2>
              <p className="text-sm text-secondary">
                Rated {mentor.rating?.toFixed(1)} across {mentor.reviewCount} verified sessions.
              </p>
            </div>
          )}
        </div>

        {/* Right Sticky Booking Interface */}
        <div className="lg:col-span-5">
          <div
            ref={bookingRef}
            className="sticky top-24 rounded-3xl border border-warm-grey bg-ivory p-6 sm:p-7 shadow-[0_16px_44px_rgba(21,21,21,0.06)]"
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <h2 className="text-xl font-display font-bold text-ink">Select an available session</h2>
              {isDemo && (
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-secondary border border-warm-grey">
                  Prototype
                </span>
              )}
            </div>

            {slotData?.timezone && (
              <p className="text-xs text-secondary mb-6 flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5" aria-hidden="true" /> {formatTimezoneLabel(displayTimezone)}
              </p>
            )}

            {isOwnProfile && (
              <div className="mb-5 rounded-2xl border border-lavender-deep/30 bg-lavender/40 p-4 text-xs text-ink leading-relaxed">
                <strong className="font-semibold">This is your mentor profile.</strong> You cannot book a session with yourself. To edit services or availability, visit your{' '}
                <Link to="/mentor-dashboard/profile" className="underline font-semibold">Mentor Dashboard</Link>.
              </div>
            )}

            {demoBookingConfirm ? (
              <div className="rounded-2xl bg-white border border-ink/15 p-5 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-secondary">
                  Booking Prototype Preview
                </p>
                <h3 className="text-lg font-display font-bold text-ink">
                  Sample slot selected with {mentor.name}
                </h3>
                <p className="text-sm text-secondary leading-relaxed">
                  Selected {selectedService?.title} at{' '}
                  <strong className="text-ink">
                    {selectedSlot ? formatTime(selectedSlot) : ''}
                  </strong>{' '}
                  on {selectedDate}. Because this is a clearly-labeled demonstration profile, no live
                  payment or calendar booking was submitted.
                </p>
                <div className="pt-2 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDemoBookingConfirm(false)}
                    className="btn-outline !min-h-[40px] !py-2 text-xs"
                  >
                    Choose another time
                  </button>
                  <Link
                    to="/find-mentor"
                    className="btn-ink !min-h-[40px] !py-2 text-xs"
                  >
                    Browse mentors
                  </Link>
                </div>
              </div>
            ) : slotLoading ? (
              <CalendarSkeleton />
            ) : !slotData || slotData.slots.length === 0 ? (
              <div className="rounded-2xl bg-white border border-warm-grey p-8 text-center">
                <Calendar className="h-8 w-8 text-muted mx-auto mb-2.5" aria-hidden="true" />
                <p className="text-sm font-medium text-ink">{slotData ? 'No open slots right now.' : 'Could not load availability. Please refresh.'}</p>
                <p className="mt-1 text-xs text-secondary">
                  This mentor has not opened booking windows for the selected period.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl bg-white border border-warm-grey p-5">
                {/* Month nav */}
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-bold text-ink">
                    {MONTHS[calMon]} {calYear}
                  </span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setCalMonth(d => new Date(d.getFullYear(), d.getMonth() - 1))}
                      className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-ivory transition-colors cursor-pointer"
                      aria-label="Previous month"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalMonth(d => new Date(d.getFullYear(), d.getMonth() + 1))}
                      className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-ivory transition-colors cursor-pointer"
                      aria-label="Next month"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Day Headers */}
                <div className="grid grid-cols-7 mb-1.5">
                  {DAYS.map(d => (
                    <div key={d} className="text-center text-[11px] font-semibold text-secondary py-1">
                      {d}
                    </div>
                  ))}
                </div>

                {/* Calendar Grid */}
                <div className="grid grid-cols-7 gap-1">
                  {Array.from({ length: firstDay }).map((_, i) => (
                    <div key={`empty-${i}`} />
                  ))}
                  {Array.from({ length: daysInMonth }).map((_, i) => {
                    const dayNum = i + 1
                    const dateStr = `${calYear}-${String(calMon + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`
                    const isAvail = availableDates.has(dateStr)
                    const isPast = dateStr < today
                    const isSelected = selectedDate === dateStr
                    const isToday = today === dateStr

                    return (
                      <button
                        key={dayNum}
                        type="button"
                        disabled={!isAvail || isPast}
                        onClick={() => {
                          setSelectedDate(dateStr)
                          setSelectedSlot(null)
                        }}
                        className={`calendar-day mx-auto text-xs disabled:opacity-30 disabled:cursor-not-allowed ${
                          isSelected
                            ? 'calendar-day-selected'
                            : isAvail && !isPast
                              ? 'calendar-day-available'
                              : 'text-secondary/50'
                        } ${isToday && !isSelected ? 'calendar-day-today' : ''}`}
                        aria-label={`${dateStr}${isAvail ? ' — available' : ''}`}
                      >
                        {dayNum}
                      </button>
                    )
                  })}
                </div>

                {/* Time Slots */}
                {selectedDate && (
                  <div className="mt-5 pt-4 border-t border-warm-grey">
                    <p className="text-xs font-bold text-ink mb-3">
                      Available times · {selectedDate}
                    </p>
                    {slotsForDate.length === 0 ? (
                      <p className="text-xs text-secondary">No slots open on this day.</p>
                    ) : (
                      <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                        {slotsForDate.map(slot => (
                          <button
                            key={slot.start}
                            type="button"
                            onClick={() => setSelectedSlot(slot.start)}
                            className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                              selectedSlot === slot.start
                                ? 'bg-ink border-ink text-white'
                                : 'border-warm-grey bg-ivory text-ink hover:border-ink'
                            }`}
                          >
                            {formatTime(slot.start)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleBook}
                  disabled={isOwnProfile || !selectedSlot || !selectedService}
                  className="btn-ink w-full mt-6 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {isOwnProfile
                    ? 'Cannot book your own profile'
                    : selectedSlot
                      ? isDemo
                        ? `Preview Booking · ${formatTime(selectedSlot)}`
                        : `Continue to Book · ${formatTime(selectedSlot)}`
                      : 'Select a date & time'}
                  {!isOwnProfile && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                </button>

                {selectedService && (
                  <p className="text-center text-xs text-secondary mt-3">
                    {selectedService.durationMinutes} min session
                    {priceFor(selectedService)
                      ? ` · ${priceFor(selectedService)}`
                      : ''}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Mobile Bottom Booking Bar */}
      {selectedService && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-warm-grey bg-white/95 backdrop-blur-md px-4 py-3 lg:hidden shadow-[0_-8px_24px_rgba(21,21,21,0.08)]">
          <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink truncate">{selectedService.title}</p>
              <p className="text-[11px] text-secondary">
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
              className="btn-ink !min-h-[42px] !py-2 !px-4 text-xs shrink-0 disabled:opacity-45"
            >
              {isOwnProfile ? 'Own profile' : selectedSlot ? 'Continue to Book' : 'Choose a time'}
            </button>
          </div>
        </div>
      )}
    </main>
  )
}
