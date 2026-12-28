import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowRight, Compass, Search } from 'lucide-react'
import { CATEGORIES, DISCOVERY_AREAS } from '@/data/taxonomy'
import { LEARNER_GOAL_PRESETS } from '@/data/mentorStudioPresets'
import { supabase } from '@/lib/supabase'
import { MentorDiscoveryCard } from '@/components/mentor/MentorDiscoveryCard'
import type { AvailabilityRule, Mentor, MentorService } from '@/types'

function slugifyCategory(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function toMentorCardModel(row: Record<string, unknown>, activeServices: MentorService[]): Mentor {
  const rowServices = Array.isArray(row.services) ? (row.services as MentorService[]) : []
  const services = activeServices.length ? activeServices : rowServices
  const prices = services.filter(s => s.active !== false && s.priceCents > 0).map(s => s.priceCents)
  return {
    id: String(row.id || ''),
    slug: String(row.slug || ''),
    name: String(row.name || 'Mentor'),
    role: String(row.role || ''),
    company: String(row.company || ''),
    location: String(row.location || ''),
    intro: String(row.intro || ''),
    about: String(row.about || ''),
    photoUrl: typeof row.photo_url === 'string' ? row.photo_url : null,
    categories: Array.isArray(row.categories) ? (row.categories as string[]) : [],
    skills: Array.isArray(row.skills) ? (row.skills as string[]) : [],
    education: Array.isArray(row.education) ? (row.education as string[]) : [],
    companies: Array.isArray(row.companies) ? (row.companies as string[]) : [],
    achievements: Array.isArray(row.achievements) ? (row.achievements as string[]) : [],
    languages: Array.isArray(row.languages) ? (row.languages as string[]) : ['English'],
    services,
    availability: Array.isArray(row.availability) ? (row.availability as AvailabilityRule[]) : [],
    timezone: String(row.timezone || 'Asia/Kolkata'),
    isVerified: Boolean(row.is_verified),
    status: (row.status as Mentor['status']) || 'published',
    verificationState: (row.verification_state as Mentor['verificationState']) || 'approved',
    startingPriceCents: prices.length ? Math.min(...prices) : (typeof row.price_min_cents === 'number' ? row.price_min_cents : null),
    minNoticeHours: Number(row.min_notice_hours || 12),
    advanceDays: Number(row.advance_days || 21),
    bufferMinutes: Number(row.buffer_minutes || 15),
    maxBookingsPerDay: Number(row.max_bookings_per_day || 4),
    yearsExperience: Number(row.years_experience || 0),
    linkedinUrl: typeof row.linkedin_url === 'string' ? row.linkedin_url : null,
    websiteUrl: typeof row.website_url === 'string' ? row.website_url : null,
    availabilityPreview: typeof row.availability_preview === 'string' ? row.availability_preview : null,
    updatedAt: String(row.updated_at || new Date().toISOString()),
  }
}

export default function ExploreCategory() {
  const { category } = useParams<{ category?: string }>()
  const [mentors, setMentors] = useState<Mentor[]>([])
  const [loading, setLoading] = useState(true)

  const matchedCategory = category
    ? CATEGORIES.find(c => slugifyCategory(c) === category.toLowerCase()) ||
      DISCOVERY_AREAS.find(d => slugifyCategory(d.title) === category.toLowerCase())?.title ||
      category.replace(/-/g, ' ')
    : null

  useEffect(() => {
    let active = true
    setLoading(true)
    async function load() {
      try {
        const { data } = await supabase
          .from('hm_mentors')
          .select('*')
          .eq('status', 'published')
          .eq('verification_state', 'approved')
          .is('archived_at', null)
          .order('published_at', { ascending: false })
          .limit(36)

        if (!active || !Array.isArray(data)) return
        const ids = data.map(r => String(r.id)).filter(Boolean)
        const svcMap = new Map<string, MentorService[]>()
        if (ids.length) {
          const { data: svcs } = await supabase
            .from('hm_mentor_services')
            .select('id, mentor_id, title, description, duration_minutes, price_cents, currency, active')
            .in('mentor_id', ids)
            .eq('active', true)
          for (const s of svcs || []) {
            const list = svcMap.get(String(s.mentor_id)) || []
            list.push({
              id: String(s.id),
              title: String(s.title),
              description: String(s.description || ''),
              durationMinutes: Number(s.duration_minutes || 30),
              priceCents: Number(s.price_cents || 0),
              currency: String(s.currency || 'INR'),
              format: 'video',
              active: Boolean(s.active),
            })
            svcMap.set(String(s.mentor_id), list)
          }
        }

        const mapped = data.map(r => toMentorCardModel(r as Record<string, unknown>, svcMap.get(String(r.id)) || []))
        if (!matchedCategory) {
          setMentors(mapped)
        } else {
          const needle = matchedCategory.toLowerCase()
          setMentors(
            mapped.filter(
              m =>
                m.categories.some(c => c.toLowerCase().includes(needle) || needle.includes(c.toLowerCase())) ||
                m.skills.some(s => s.toLowerCase().includes(needle)) ||
                m.role.toLowerCase().includes(needle),
            ),
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [matchedCategory])

  return (
    <main id="main-content" className="min-h-screen bg-[#FAF8F5] text-[#151A24]">
      <section className="border-b border-[#E5E2DC] bg-white py-12 sm:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#126B65]">
              What do you need help with?
            </p>
            <h1 className="mt-2 font-display text-3xl font-semibold text-[#151A24] sm:text-4xl">
              {matchedCategory ? `Guidance in ${matchedCategory}` : 'Explore Mentorship Topics'}
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#4F596B] sm:text-base">
              Pick the challenge you&apos;re working through right now to browse real, verified mentors ready to help 1:1.
            </p>
          </div>

          <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {LEARNER_GOAL_PRESETS.map(g => (
              <Link
                key={g.id}
                to={`/explore/${slugifyCategory(g.categoryQuery)}`}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#DCE1EC] bg-[#FAFBFD] p-4 transition hover:border-[#172B4D] hover:bg-white"
              >
                <div className="min-w-0">
                  <span
                    className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
                    style={{ backgroundColor: g.colorBg, color: g.colorInk }}
                  >
                    {g.categoryQuery}
                  </span>
                  <p className="mt-1.5 text-sm font-semibold text-[#151A24]">{g.title}</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#172B4D]" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <h2 className="font-display text-xl font-semibold text-[#151A24]">
            {loading
              ? 'Loading verified mentors...'
              : `${mentors.length} verified mentor${mentors.length === 1 ? '' : 's'} available`}
          </h2>
          <Link to="/find-mentor" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#172B4D] underline">
            <Search className="h-3.5 w-3.5" /> Open full mentor filters
          </Link>
        </div>

        {!loading && mentors.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#CBD3E1] bg-white p-12 text-center space-y-3">
            <Compass className="mx-auto h-8 w-8 text-[#9AA4B5]" />
            <h3 className="font-display text-lg font-semibold text-[#151A24]">
              No published mentors specifically tagged &ldquo;{matchedCategory}&rdquo; yet
            </h3>
            <p className="mx-auto max-w-md text-xs text-[#5C6678]">
              Browse our full directory of verified mentors across all categories—many guide across related areas too.
            </p>
            <Link
              to="/find-mentor"
              className="inline-flex min-h-10 items-center rounded-full bg-[#172B4D] px-6 text-xs font-semibold text-white"
            >
              Browse all verified mentors →
            </Link>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {mentors.map(mentor => (
              <MentorDiscoveryCard key={mentor.id} mentor={mentor} variant="directory" />
            ))}
          </div>
        )}
      </section>
    </main>
  )
}
