import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Calendar, ChevronDown } from 'lucide-react'
import { AI_COURSE_CURRICULUM, AI_COURSE_DETAILS } from '@/data/learningStudio'

export default function AiCourseDetail() {
  const [openModule, setOpenModule] = useState<string>('01')

  return (
    <main id="main-content" className="min-h-screen bg-[#F7F5EF] text-[#171715] pt-14 sm:pt-20 pb-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8 pt-6 space-y-10">
        <Link to="/courses" className="inline-flex items-center gap-2 text-sm text-[#171715]/65 hover:text-[#171715]">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Learning Studio
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Main Content */}
          <div className="lg:col-span-8 space-y-10">
            <header className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-[#DED8F5] px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#171715]">
                  Helpamart Learning Studio
                </span>
                <span className="rounded-full bg-[#C9ED91] px-3.5 py-1 text-xs font-bold text-[#171715]">
                  ₹{AI_COURSE_DETAILS.priceRupees} INR
                </span>
              </div>
              <h1 className="font-display text-[clamp(2rem,1.3rem+2.5vw,3.5rem)] font-semibold leading-[1.06] tracking-[-0.03em] text-[#171715]">
                {AI_COURSE_DETAILS.title}
              </h1>
              <p className="italic-serif text-xl text-[#65538D]">
                {AI_COURSE_DETAILS.campaignHeadline}
              </p>
              <p className="text-base text-[#171715]/70 leading-relaxed max-w-2xl">
                Designed for beginners curious about modern artificial intelligence, generative AI
                systems, prompt engineering, and turning practical ideas into working applications.
              </p>
            </header>

            {/* Proposed Curriculum Accordion */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <h2 className="font-display text-2xl font-semibold text-[#171715]">
                  Proposed Curriculum
                </h2>
                <p className="text-xs text-[#171715]/55">{AI_COURSE_DETAILS.statusNote}</p>
              </div>
              <div className="rounded-3xl bg-white border border-[#E8DFD0] divide-y divide-[#E8DFD0] overflow-hidden">
                {AI_COURSE_CURRICULUM.map(mod => {
                  const isOpen = openModule === mod.number
                  return (
                    <div key={mod.number}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenModule(isOpen ? '' : mod.number)}
                        className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left hover:bg-[#F7F5EF]/60 transition-colors"
                      >
                        <div className="flex items-center gap-4">
                          <span className="font-mono text-xs font-bold text-[#65538D]">
                            {mod.number}
                          </span>
                          <span className="font-display text-base font-semibold text-[#171715]">
                            {mod.title}
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-[#171715]/60 transition-transform shrink-0 ${isOpen ? 'rotate-180' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                      {isOpen && (
                        <div className="px-6 pb-5 pl-14 text-sm text-[#171715]/70 leading-relaxed">
                          {mod.summary}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          </div>

          {/* Sticky Summary Card */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24">
            <div className="rounded-3xl bg-white border border-[#E8DFD0] p-7 space-y-5 shadow-sm">
              <div className="flex items-baseline justify-between">
                <span className="font-display text-4xl font-bold text-[#171715] tabular-nums">
                  ₹{AI_COURSE_DETAILS.priceRupees}
                </span>
                <span className="text-xs text-[#171715]/60">One-time registration fee</span>
              </div>

              <dl className="space-y-3 text-sm border-t border-[#E8DFD0] pt-4">
                {[
                  { label: 'Course date', value: AI_COURSE_DETAILS.dateDisplay, icon: true },
                  { label: 'Level', value: AI_COURSE_DETAILS.level },
                  { label: 'Instructor', value: AI_COURSE_DETAILS.instructor },
                  { label: 'Session time', value: AI_COURSE_DETAILS.sessionTime },
                  { label: 'Duration', value: AI_COURSE_DETAILS.duration },
                  { label: 'Delivery mode', value: AI_COURSE_DETAILS.deliveryMode },
                  { label: 'Certificate', value: AI_COURSE_DETAILS.certificate },
                ].map(row => (
                  <div key={row.label} className="flex items-start justify-between gap-3">
                    <dt className="text-[#171715]/60 text-xs">{row.label}</dt>
                    <dd className="text-xs font-semibold text-[#171715] text-right inline-flex items-center gap-1">
                      {row.icon && <Calendar className="w-3 h-3" aria-hidden="true" />}
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>

              <Link
                to="/courses/ai-development/register"
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#171715] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#171715]/90"
              >
                Register — ₹{AI_COURSE_DETAILS.priceRupees}
                <ArrowRight className="w-4 h-4 text-[#C9ED91]" aria-hidden="true" />
              </Link>

              <p className="text-[11px] text-[#171715]/55 leading-relaxed">
                Unconfirmed delivery details are marked honestly as &ldquo;To be announced.&rdquo; Live
                checkout remains paused pending payment activation.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </main>
  )
}
