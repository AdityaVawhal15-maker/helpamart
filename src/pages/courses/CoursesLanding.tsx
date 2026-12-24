import { Link } from 'react-router-dom'
import { ArrowRight, Calendar, Layers } from 'lucide-react'
import { AI_COURSE_DETAILS } from '@/data/learningStudio'

export default function CoursesLanding() {
  return (
    <main id="main-content" className="min-h-screen bg-[#F7F5EF] text-[#171715] pt-16 sm:pt-24 pb-24">
      {/* Editorial Hero */}
      <section className="mx-auto max-w-6xl px-5 sm:px-8 pb-16 border-b border-[#E8DFD0]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#DED8F5] px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#171715]">
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              Helpamart Learning Studio
            </span>
            <h1 className="font-display text-[clamp(2.5rem,1.4rem+3.2vw,4.5rem)] font-semibold leading-[1.04] tracking-[-0.035em] text-[#171715]">
              Knowledge is only{' '}
              <span className="italic-serif font-normal text-[#65538D]">the beginning.</span>
            </h1>
            <p className="text-base sm:text-lg text-[#171715]/70 leading-relaxed max-w-xl">
              Discover practical learning experiences designed to turn curiosity into real
              capability. Learn with purpose. Build with confidence.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to="/courses/ai-development"
                className="inline-flex items-center gap-2 rounded-full bg-[#171715] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#171715]/90"
              >
                Explore the ₹9 AI Course
                <ArrowRight className="w-4 h-4 text-[#C9ED91]" aria-hidden="true" />
              </Link>
              <Link
                to="/direction-finder"
                className="inline-flex items-center gap-2 rounded-full border border-[#171715]/20 px-6 py-3.5 text-sm font-semibold text-[#171715] hover:border-[#171715]"
              >
                Not sure where to start?
              </Link>
            </div>
          </div>

          {/* Original abstract layered-knowledge SVG */}
          <div className="lg:col-span-5">
            <div className="rounded-[2rem] bg-[#171715] p-8 border border-[#171715]">
              <svg viewBox="0 0 320 260" className="w-full h-auto" role="img" aria-label="Abstract layered knowledge composition">
                <rect x="40" y="155" width="240" height="58" rx="16" fill="#DED8F5" fillOpacity="0.18" stroke="#DED8F5" strokeWidth="1.25" />
                <rect x="64" y="102" width="192" height="58" rx="16" fill="#C9ED91" fillOpacity="0.2" stroke="#C9ED91" strokeWidth="1.25" />
                <rect x="92" y="48" width="136" height="58" rx="16" fill="#F7F5EF" />
                <circle cx="160" cy="77" r="10" fill="#171715" />
                <path d="M160 87 v95" stroke="#C9ED91" strokeWidth="1.5" strokeDasharray="3 4" />
                <circle cx="160" cy="131" r="4" fill="#C9ED91" />
                <circle cx="160" cy="184" r="4" fill="#DED8F5" />
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Inaugural Course */}
      <section className="mx-auto max-w-6xl px-5 sm:px-8 pt-16">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#65538D] mb-4">
          Featured Learning Experience
        </p>
        <article className="rounded-[2rem] bg-white border border-[#E8DFD0] p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-full bg-[#C9ED91] px-3.5 py-1 text-xs font-bold text-[#171715]">
                ₹{AI_COURSE_DETAILS.priceRupees} INR
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F7F5EF] border border-[#E8DFD0] px-3.5 py-1 text-xs font-medium text-[#171715]">
                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                {AI_COURSE_DETAILS.dateDisplay}
              </span>
              <span className="rounded-full bg-[#DED8F5]/60 px-3.5 py-1 text-xs font-medium text-[#171715]">
                {AI_COURSE_DETAILS.level}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-4xl font-semibold text-[#171715] leading-tight">
              {AI_COURSE_DETAILS.title}
            </h2>
            <p className="italic-serif text-lg text-[#65538D]">
              {AI_COURSE_DETAILS.campaignHeadline}
            </p>
            <p className="text-sm sm:text-base text-[#171715]/70 leading-relaxed max-w-2xl">
              A beginner-friendly introduction to artificial intelligence, generative AI, prompt
              engineering, and building practical AI-powered applications.
            </p>
          </div>
          <div className="lg:col-span-4 flex flex-col gap-3">
            <Link
              to="/courses/ai-development"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#171715] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#171715]/90"
            >
              View curriculum &amp; details
              <ArrowRight className="w-4 h-4 text-[#C9ED91]" aria-hidden="true" />
            </Link>
            <Link
              to="/courses/ai-development/register"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-[#171715]/20 px-6 py-3.5 text-sm font-semibold text-[#171715] hover:border-[#171715]"
            >
              Register interest — ₹9
            </Link>
          </div>
        </article>

        <p className="mt-8 text-xs text-[#171715]/55">
          Additional Learning Studio courses will be published here once confirmed. No fabricated
          catalog entries, student counts, or instructor credentials are displayed.
        </p>
      </section>
    </main>
  )
}
