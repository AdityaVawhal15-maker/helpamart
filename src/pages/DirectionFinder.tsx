import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Compass, RotateCcw } from 'lucide-react'

const OPTIONS = [
  {
    id: 'one-to-one',
    label: 'I want direct 1:1 perspective on my specific situation',
    title: 'Personalized 1:1 Mentorship',
    summary: 'Speak directly with an approved mentor whose background matches your questions, at transparent mentor-set INR pricing.',
    to: '/find-mentor',
    cta: 'Explore mentors',
  },
  {
    id: 'thirty-days',
    label: 'I want 30 days of structured focus toward one clear goal',
    title: 'Udaan 30',
    summary: 'Commit a focused month across seven directions — including your own custom direction — for a one-time ₹399 enrollment.',
    to: '/udaan-30',
    cta: 'Explore Udaan 30',
  },
  {
    id: 'learn-ai',
    label: 'I want a beginner-friendly introduction to building with AI',
    title: 'Helpamart Learning Studio',
    summary: 'Start with our inaugural ₹9 course — AI Development: From Curiosity to Creation (25 January 2027).',
    to: '/courses/ai-development',
    cta: 'View the ₹9 AI course',
  },
  {
    id: 'mentor',
    label: 'I have experience I want to share with others',
    title: 'Become a Mentor',
    summary: 'Design your own mentorship profile, configure your pricing, and keep 70% of applicable session revenue.',
    to: '/become-a-mentor',
    cta: 'Start mentor onboarding',
  },
] as const

export default function DirectionFinder() {
  const [selected, setSelected] = useState<string | null>(null)
  const match = OPTIONS.find(o => o.id === selected) || null

  return (
    <main id="main-content" className="min-h-screen bg-[#F7F5EF] text-[#171715] pt-16 sm:pt-24 pb-24">
      <div className="mx-auto max-w-3xl px-5 sm:px-8 space-y-10">
        <header className="space-y-4">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#DED8F5] px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#171715]">
            <Compass className="w-3.5 h-3.5" aria-hidden="true" />
            Direction Finder
          </span>
          <h1 className="font-display text-[clamp(2.1rem,1.4rem+2.5vw,3.4rem)] font-semibold leading-[1.06] tracking-[-0.03em] text-[#171715]">
            Not sure where to begin?{' '}
            <span className="italic-serif font-normal text-[#65538D]">Start with yourself.</span>
          </h1>
          <p className="text-base text-[#171715]/70 leading-relaxed">
            A transparent, rule-based guide to help you pick the Helpamart format that fits what you need right now — no account required.
          </p>
        </header>

        <div className="space-y-3">
          {OPTIONS.map(opt => {
            const active = selected === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelected(opt.id)}
                className={`w-full text-left rounded-2xl border p-5 transition-all ${
                  active ? 'bg-[#171715] text-white border-[#171715]' : 'bg-white border-[#E8DFD0] text-[#171715] hover:border-[#171715]/40'
                }`}
              >
                <span className="text-sm sm:text-base font-medium">{opt.label}</span>
              </button>
            )
          })}
        </div>

        {match && (
          <section className="rounded-3xl bg-[#DED8F5]/45 border border-[#DED8F5] p-8 space-y-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#65538D]">
              Recommended starting point
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#171715]">
              {match.title}
            </h2>
            <p className="text-sm sm:text-base text-[#171715]/75 leading-relaxed">{match.summary}</p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link to={match.to} className="btn-ink">
                {match.cta} <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <button type="button" onClick={() => setSelected(null)} className="btn-outline">
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Reset
              </button>
            </div>
          </section>
        )}
      </div>
    </main>
  )
}
