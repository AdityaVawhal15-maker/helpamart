import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Calendar, Check, Target, Video } from 'lucide-react'

const TRACKS = [
  {
    id: 'career',
    label: 'Career Switch',
    focus: 'Clarify positioning, portfolio stories, and focused job outreach.',
    days: [
      { day: 'Days 01–07', title: 'Direction & Gap Audit', note: 'Baseline session via Google Meet + personal 30-day goal map.' },
      { day: 'Days 08–16', title: 'Skill & Portfolio Sprint', note: 'Weekly deliverables with constructive mentor feedback.' },
      { day: 'Days 17–24', title: 'Real Practice & Review', note: 'Mock conversations, case teardowns, and steady course calibration.' },
      { day: 'Days 25–30', title: 'Momentum Handoff', note: 'Final review and clear roadmap for the months ahead.' },
    ],
  },
  {
    id: 'academics',
    label: 'Academic & Exams',
    focus: 'Build calm study rhythms, revision loops, and test temperament.',
    days: [
      { day: 'Days 01–07', title: 'Study Rhythm Reset', note: 'Audit current schedule and strip away overwhelm.' },
      { day: 'Days 08–16', title: 'Focused Revision Cycles', note: 'Target bottleneck topics with structured weekly checkpoints.' },
      { day: 'Days 17–24', title: 'Error Pattern Review', note: 'Analyze mock performance calmly with someone who walked the path.' },
      { day: 'Days 25–30', title: 'Sustainable Routine', note: 'Lock in repeatable study habits without burnout.' },
    ],
  },
  {
    id: 'creative',
    label: 'Creative & Craft',
    focus: 'Ship a cohesive body of work, writing, or design craft in 30 days.',
    days: [
      { day: 'Days 01–07', title: 'Scope Your Project', note: 'Pick one meaningful creative artifact to finish in 30 days.' },
      { day: 'Days 08–16', title: 'Draft & Critique', note: 'Work through early iterations with honest studio-style feedback.' },
      { day: 'Days 17–24', title: 'Refine & Polish', note: 'Sharpen craft details, storytelling, and presentation clarity.' },
      { day: 'Days 25–30', title: 'Publish & Share', note: 'Present your finished work and plan your next creative step.' },
    ],
  },
  {
    id: 'personal',
    label: 'Personal & Founders',
    focus: 'Turn a scattered personal goal or early idea into steady weekly execution.',
    days: [
      { day: 'Days 01–07', title: 'Define One Direction', note: 'Replace ten competing priorities with one measurable 30-day focus.' },
      { day: 'Days 08–16', title: 'Weekly Checkpoints', note: 'Talk through progress and unblock obstacles over Google Meet.' },
      { day: 'Days 17–24', title: 'Real-World Feedback', note: 'Test assumptions and refine how you communicate your work.' },
      { day: 'Days 25–30', title: 'Next Chapter Plan', note: 'Reflect on progress made and chart your next 90 days.' },
    ],
  },
]

export default function Udaan30Section() {
  const [selectedTrackId, setSelectedTrackId] = useState(TRACKS[0].id)
  const activeTrack = TRACKS.find(t => t.id === selectedTrackId) || TRACKS[0]

  return (
    <section
      id="udaan-30-showcase"
      className="bg-lavender text-ink py-20 lg:py-28 border-t border-ink/10"
    >
      <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-10">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center lg:gap-14">
          {/* Left Narrative & CTA */}
          <div className="lg:col-span-5">
            <span className="inline-flex items-center gap-2 rounded-full bg-lime border border-ink/15 px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-ink">
              <span className="h-2 w-2 rounded-full bg-ink" aria-hidden="true" />
              Signature Program · Udaan 30
            </span>

            <h2 className="text-editorial-xl font-display text-ink mt-6">
              30 days. One direction.{' '}
              <span className="italic-serif font-normal block sm:inline">
                A stronger you.
              </span>
            </h2>

            <p className="mt-5 text-editorial-body text-ink/80 max-w-lg">
              An intentional month of guidance, meaningful conversations and progress towards
              the goals that matter to you — whether in work, study, creative craft, or personal growth.
            </p>

            <ul className="mt-8 space-y-3.5">
              {[
                { icon: Target, text: 'A structured 30-day mentorship journey tailored to your goal' },
                { icon: Video, text: 'Google Meet conversations where applicable and scheduled check-ins' },
                { icon: Calendar, text: 'Ongoing guidance, milestone tracking, and steady accountability' },
              ].map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-start gap-3 text-[0.9375rem] text-ink/90">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-lime">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span>{text}</span>
                </li>
              ))}
            </ul>

            <div className="mt-9 flex flex-col sm:flex-row sm:items-center gap-3.5">
              <Link to="/udaan-30" className="btn-ink">
                Explore Udaan 30
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/udaan-30#enroll"
                className="btn-lime"
              >
                See 30-day roadmap
              </Link>
            </div>
          </div>

          {/* Right: Deep Ink 30-Day Interactive Timeline & Realistic Photo */}
          <div className="lg:col-span-7">
            <div className="rounded-[2rem] bg-ink text-white p-6 sm:p-8 shadow-[0_28px_70px_rgba(21,21,21,0.18)] border border-ink">
              {/* Top Interactive Track Tabs */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/12">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-lime">
                    30-Day Journey Preview
                  </p>
                  <p className="text-sm text-white/75 mt-1">{activeTrack.focus}</p>
                </div>

                <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Udaan 30 goal tracks">
                  {TRACKS.map(track => {
                    const selected = track.id === selectedTrackId
                    return (
                      <button
                        key={track.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setSelectedTrackId(track.id)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          selected
                            ? 'bg-lime text-ink'
                            : 'bg-white/10 text-white/80 hover:bg-white/18'
                        }`}
                      >
                        {track.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Photo + 30-Day Progress Grid */}
              <div className="mt-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
                <div className="md:col-span-5 flex flex-col justify-between rounded-2xl overflow-hidden bg-white/5 border border-white/10">
                  <div className="aspect-[4/3] overflow-hidden">
                    <img
                      src="/home-how-01.jpg"
                      alt="A learner mapping out 30-day goals in a notebook beside warm morning light"
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="p-4">
                    <div className="flex items-center justify-between text-xs text-white/70 mb-2">
                      <span>30-day cadence</span>
                      <span className="text-lime font-semibold">4 structured phases</span>
                    </div>
                    <div className="grid grid-cols-10 gap-1" aria-hidden="true">
                      {Array.from({ length: 30 }).map((_, i) => (
                        <span
                          key={i}
                          className={`h-2 rounded-full ${
                            i < 7
                              ? 'bg-lime'
                              : i < 16
                                ? 'bg-lavender'
                                : i < 24
                                  ? 'bg-coral'
                                  : 'bg-white/30'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* 4-Phase Interactive Visual Timeline */}
                <div className="md:col-span-7 space-y-3">
                  {activeTrack.days.map((phase, idx) => (
                    <div
                      key={phase.day}
                      className="rounded-2xl border border-white/12 bg-white/[0.04] p-4 flex items-start gap-3.5 hover:border-lime/50 transition-colors"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-lime/15 text-lime text-xs font-bold border border-lime/30">
                        {idx === 0 ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : `0${idx + 1}`}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-lime">
                            {phase.day}
                          </span>
                          <span className="text-sm font-semibold text-white">{phase.title}</span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-white/70">{phase.note}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
