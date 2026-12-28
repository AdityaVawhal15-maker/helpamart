import { useState } from 'react'
import { ArrowUpRight, Calendar, Clock, Sparkles, Video } from 'lucide-react'
import { HERO_SAMPLE_CATEGORIES } from '@/data/mentorStudioPresets'

export interface BecomeMentorHeroProps {
  hasExistingDraft: boolean
  isSubmittedOrApproved: boolean
  onStartExpressOnboarding: (presetCategory?: string) => void
  onContinueApplication: () => void
  onRequestAssisted: () => void
}

export function BecomeMentorHero({
  hasExistingDraft,
  isSubmittedOrApproved,
  onStartExpressOnboarding,
  onContinueApplication,
  onRequestAssisted,
}: BecomeMentorHeroProps) {
  const [activeIndex, setActiveIndex] = useState(0)
  const sample = HERO_SAMPLE_CATEGORIES[activeIndex] || HERO_SAMPLE_CATEGORIES[0]

  return (
    <section
      aria-labelledby="bm-hero-heading"
      className="relative overflow-hidden border-b border-[#E5E8EF] bg-[#FAF8F5] pt-10 pb-14 md:pt-14 md:pb-20"
    >
      {/* Soft warm daylight studio ambience */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-85"
        style={{
          backgroundImage:
            'radial-gradient(62% 58% at 78% 22%, rgba(224,244,236,0.72), transparent 64%), radial-gradient(50% 48% at 12% 85%, rgba(231,239,252,0.75), transparent 60%)',
        }}
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.04fr)_minmax(0,0.96fr)] lg:gap-12">
          {/* Left column: clear headline & immediate action */}
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D7E3DF] bg-[#E8F5EF] px-3.5 py-1.5 text-xs font-semibold tracking-wide text-[#126B65]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Helpamart Mentor Studio · 90-second express setup
            </div>

            <h1
              id="bm-hero-heading"
              className="mt-5 font-display text-[clamp(2.2rem,4.3vw,3.55rem)] leading-[1.06] font-semibold tracking-[-0.028em] text-[#151A24]"
            >
              Turn what you know into someone&apos;s next step.
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#4F596B] sm:text-[17px]">
              Build a focused mentor profile in minutes. Choose how you&apos;d like to guide learners, set hours that fit your week, and keep 70% of every verified session with Google Meet handled automatically.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onStartExpressOnboarding(sample.id)}
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#172B4D] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1E3A68] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#172B4D]"
              >
                <span>{isSubmittedOrApproved ? 'Open mentor workspace' : 'Create my mentor profile'}</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </button>

              {hasExistingDraft || isSubmittedOrApproved ? (
                <button
                  type="button"
                  onClick={onContinueApplication}
                  className="inline-flex min-h-12 items-center rounded-full border border-[#CED5E2] bg-white px-5 py-3 text-sm font-medium text-[#151A24] transition hover:border-[#172B4D] hover:bg-[#F7F9FC]"
                >
                  {isSubmittedOrApproved ? 'Check application status' : 'Continue my saved draft'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onRequestAssisted}
                  className="inline-flex min-h-12 items-center rounded-full border border-[#CED5E2] bg-white px-5 py-3 text-sm font-medium text-[#151A24] transition hover:border-[#172B4D] hover:bg-[#F7F9FC]"
                >
                  Prefer a little help?
                </button>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#5C6678]">
              <span>Zero upfront fee</span>
              <span aria-hidden="true">·</span>
              <span>70% goes to you, 30% platform</span>
              <span aria-hidden="true">·</span>
              <span>Verified learners &amp; auto Google Meet</span>
            </div>
          </div>

          {/* Right column: interactive sample profile builder */}
          <div className="min-w-0">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5C6678]">
                See your profile take shape
              </span>
              <span className="rounded-full bg-[#EFECE6] px-2.5 py-0.5 text-[11px] font-medium text-[#5C6678]">
                Interactive preview
              </span>
            </div>

            {/* Domain selector pills */}
            <div
              role="tablist"
              aria-label="Preview mentor category"
              className="mb-3.5 flex flex-wrap gap-1.5"
            >
              {HERO_SAMPLE_CATEGORIES.map((item, idx) => {
                const selected = idx === activeIndex
                return (
                  <button
                    key={item.id}
                    role="tab"
                    type="button"
                    aria-selected={selected}
                    onClick={() => setActiveIndex(idx)}
                    className={`min-h-9 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                      selected
                        ? 'bg-[#126B65] text-white shadow-xs'
                        : 'border border-[#DCE1EC] bg-white text-[#3F495A] hover:border-[#126B65]/40 hover:text-[#126B65]'
                    }`}
                  >
                    {item.id}
                  </button>
                )
              })}
            </div>

            {/* Live sample profile window */}
            <div className="rounded-2xl border border-[#DCE1EC] bg-white p-5 shadow-[0_14px_38px_rgba(23,43,77,0.08)] sm:p-6">
              <div className="flex items-start justify-between gap-4 border-b border-[#EEF1F6] pb-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#E7EFFC] font-display text-base font-bold text-[#172B4D]">
                    {sample.name.split(' ').map(s => s[0]).slice(0, 2).join('')}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-display text-base font-semibold text-[#151A24]">
                        {sample.name}
                      </p>
                      <span className="rounded-full bg-[#E0F4EC] px-2 py-0.5 text-[11px] font-semibold text-[#126B65]">
                        Sample
                      </span>
                    </div>
                    <p className="truncate text-sm text-[#4F596B]">{sample.role}</p>
                  </div>
                </div>
                <span className="hidden sm:inline-flex shrink-0 items-center gap-1 rounded-full border border-[#DCE1EC] px-2.5 py-1 text-[11px] font-medium text-[#4F596B]">
                  <Video className="h-3 w-3 text-[#126B65]" aria-hidden="true" />
                  Google Meet
                </span>
              </div>

              <p className="mt-3.5 text-sm leading-relaxed text-[#3E4757]">
                {sample.intro}
              </p>

              <div className="mt-3.5 flex flex-wrap gap-1.5">
                {sample.tags.map(tag => (
                  <span
                    key={tag}
                    className="rounded-lg bg-[#F4F6FA] px-2.5 py-1 text-xs font-medium text-[#364153]"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              {/* Sample bookable session card */}
              <div className="mt-4 rounded-xl border border-[#DCE6F5] bg-[#F7FAFF] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#172B4D]">
                      First session offering
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#151A24]">
                      {sample.sessionTitle}
                    </p>
                  </div>
                  <span className="rounded-full bg-white px-3 py-1 text-sm font-bold text-[#172B4D] shadow-xs">
                    {sample.price}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#4F596B]">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#126B65]" aria-hidden="true" />
                    {sample.duration} · Instant calendar invite
                  </span>
                  <button
                    type="button"
                    onClick={() => onStartExpressOnboarding(sample.id)}
                    className="font-semibold text-[#172B4D] underline decoration-[#172B4D]/40 underline-offset-4 hover:decoration-[#172B4D]"
                  >
                    Build this in ~90s →
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#E4EAF5] pt-3">
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5C6678]">
                    <Calendar className="h-3 w-3" aria-hidden="true" /> Sample times:
                  </span>
                  {sample.slots.map(slot => (
                    <span
                      key={slot}
                      className="rounded-md border border-[#DCE1EC] bg-white px-2 py-0.5 text-[11px] font-medium text-[#151A24]"
                    >
                      {slot}
                    </span>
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
