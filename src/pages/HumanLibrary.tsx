import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { supabase } from '@/lib/supabase'

type LibraryMentor = {
  id: string
  slug: string
  name: string
  role: string
  company?: string | null
  intro?: string | null
  photo_url?: string | null
  categories?: string[] | null
  languages?: string[] | null
}

export default function HumanLibrary() {
  const [mentors, setMentors] = useState<LibraryMentor[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    supabase
      .from('hm_mentors')
      .select('id, slug, name, role, company, intro, photo_url, categories, languages')
      .eq('status', 'published')
      .eq('verification_state', 'approved')
      .is('archived_at', null)
      .order('published_at', { ascending: false })
      .then(({ data }) => {
        if (!active) return
        setMentors((data as LibraryMentor[]) || [])
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <main id="main-content" className="min-h-screen bg-[#F7F5EF] text-[#171715] pt-16 sm:pt-24 pb-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 space-y-14">
        <header className="max-w-3xl space-y-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#65538D]">
            The Human Library
          </p>
          <h1 className="font-display text-[clamp(2.3rem,1.4rem+3vw,4.25rem)] font-semibold leading-[1.04] tracking-[-0.03em] text-[#171715]">
            Behind every expertise is{' '}
            <span className="italic-serif font-normal text-[#65538D]">a human journey.</span>
          </h1>
          <p className="text-base sm:text-lg text-[#171715]/70 leading-relaxed">
            Meet verified, approved mentors sharing genuine lived experience across careers, technology,
            design, and life crossroads.
          </p>
        </header>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[0, 1, 2].map(i => (
              <div key={i} className="h-96 rounded-[2rem] bg-white border border-[#E8DFD0] animate-pulse" />
            ))}
          </div>
        ) : mentors.length === 0 ? (
          <div className="rounded-[2rem] bg-white border border-[#E8DFD0] p-12 text-center space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#171715]">
              Our library is growing thoughtfully.
            </h2>
            <p className="text-sm text-[#171715]/65 max-w-md mx-auto leading-relaxed">
              Only approved, publicly published mentors appear here. No fictional profiles are displayed.
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              <Link to="/become-a-mentor" className="btn-ink">
                Become a Mentor
              </Link>
              <Link to="/find-mentor" className="btn-outline">
                Find a Mentor
              </Link>
            </div>
          </div>
        ) : (
          <div className="flex overflow-x-auto snap-x snap-mandatory gap-6 pb-4">
            {mentors.map(mentor => (
              <article
                key={mentor.id}
                className="snap-start shrink-0 w-[85vw] sm:w-[400px] rounded-[2rem] bg-white border border-[#E8DFD0] overflow-hidden flex flex-col justify-between"
              >
                <div className="aspect-[4/3] bg-[#DED8F5]/40 overflow-hidden">
                  {mentor.photo_url ? (
                    <img
                      src={mentor.photo_url}
                      alt={mentor.name}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center font-display text-5xl font-semibold text-[#65538D]">
                      {mentor.name.slice(0, 1)}
                    </div>
                  )}
                </div>
                <div className="p-7 flex-1 flex flex-col justify-between gap-5">
                  <div className="space-y-2.5">
                    <h2 className="font-display text-2xl font-semibold text-[#171715]">
                      {mentor.name}
                    </h2>
                    <p className="text-sm font-medium text-[#65538D]">
                      {mentor.role}{mentor.company ? ` · ${mentor.company}` : ''}
                    </p>
                    {mentor.intro && (
                      <p className="text-sm text-[#171715]/70 leading-relaxed line-clamp-3">
                        {mentor.intro}
                      </p>
                    )}
                    {mentor.languages?.length ? (
                      <p className="text-xs text-[#171715]/55">
                        Languages: {mentor.languages.slice(0, 4).join(', ')}
                      </p>
                    ) : null}
                  </div>
                  <Link
                    to={`/mentor/${mentor.slug}`}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-[#171715] px-5 py-3 text-sm font-semibold text-white hover:bg-[#171715]/90"
                  >
                    Read profile &amp; book
                    <ArrowRight className="w-4 h-4 text-[#C9ED91]" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  )
}
