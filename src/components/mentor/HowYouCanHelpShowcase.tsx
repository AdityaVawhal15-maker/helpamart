import { useState } from 'react'
import { CalendarClock, CheckCircle2, Clock, Sparkles, Video } from 'lucide-react'
import { MENTOR_SERVICE_SHOWCASE, type ShowcaseServiceType } from '@/data/mentorStudioPresets'

export interface HowYouCanHelpShowcaseProps {
  onSelectTemplate: (svc: ShowcaseServiceType) => void
}

export function HowYouCanHelpShowcase({ onSelectTemplate }: HowYouCanHelpShowcaseProps) {
  const [selectedId, setSelectedId] = useState(MENTOR_SERVICE_SHOWCASE[0].id)
  const active = MENTOR_SERVICE_SHOWCASE.find(s => s.id === selectedId) || MENTOR_SERVICE_SHOWCASE[0]
  const netMentor = Math.round(active.suggestedInr * 0.7)

  return (
    <section aria-labelledby="how-help-heading" className="bg-white py-14 sm:py-18 border-b border-[#E5E8EF]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#126B65]">
            Flexible Formats
          </p>
          <h2
            id="how-help-heading"
            className="mt-2 font-display text-2xl font-semibold tracking-tight text-[#151A24] sm:text-3xl"
          >
            How would you like to help?
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-[#525D70] sm:text-base">
            Start with one focused format today and expand anytime inside Mentor Studio. Every booking automatically handles checkout, calendar blocks, reminders, and Google Meet.
          </p>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-8">
          {/* Mobile horizontal / Desktop multi-column list */}
          <div
            role="tablist"
            aria-label="Mentorship session formats"
            className="flex gap-2 overflow-x-auto pb-2 lg:grid lg:grid-cols-1 lg:gap-1.5 lg:overflow-visible lg:pb-0"
          >
            {MENTOR_SERVICE_SHOWCASE.map(item => {
              const isSelected = item.id === active.id
              return (
                <button
                  key={item.id}
                  role="tab"
                  type="button"
                  aria-selected={isSelected}
                  onClick={() => setSelectedId(item.id)}
                  className={`flex shrink-0 items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-sm ${
                    isSelected
                      ? 'bg-[#172B4D] font-semibold text-white shadow-xs'
                      : 'border border-[#E4E8F0] bg-[#FAFBFD] font-medium text-[#2A3342] hover:border-[#172B4D]/35 hover:bg-white'
                  }`}
                >
                  <span className="truncate">{item.title}</span>
                  <span
                    className={`hidden sm:inline-flex shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      isSelected ? 'bg-white/15 text-white' : 'bg-[#EEF2F7] text-[#4E5A6E]'
                    }`}
                  >
                    {item.defaultDuration}m
                  </span>
                </button>
              )
            })}
          </div>

          {/* Interactive detail & product preview stage */}
          <div className="rounded-2xl border border-[#DCE1EC] bg-[#FAF8F5] p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E0F4EC] px-3 py-1 text-xs font-semibold text-[#126B65]">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  {active.badge}
                </span>
                <span className="text-xs font-medium text-[#5C6678]">
                  Example price: ₹{active.suggestedInr} (you keep ~₹{netMentor})
                </span>
              </div>

              <h3 className="mt-4 font-display text-xl font-semibold text-[#151A24] sm:text-2xl">
                {active.headline}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#4F596B] sm:text-base">
                {active.description}
              </p>

              {/* Embedded studio mini-mockup */}
              <div className="mt-6 rounded-xl border border-[#DCE1EC] bg-white p-4 sm:p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFF2F7] pb-3.5">
                  <div>
                    <p className="text-xs font-medium text-[#5C6678]">Session preview</p>
                    <p className="font-semibold text-[#151A24]">{active.title}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F2F5FA] px-2.5 py-1 text-xs font-medium text-[#2A3342]">
                      <Clock className="h-3.5 w-3.5 text-[#172B4D]" aria-hidden="true" />
                      {active.defaultDuration} min
                    </span>
                    <span className="rounded-full bg-[#E7EFFC] px-3 py-1 text-xs font-bold text-[#172B4D]">
                      ₹{active.suggestedInr}
                    </span>
                  </div>
                </div>

                <div className="mt-3.5 grid gap-2.5 text-xs text-[#3E4757] sm:grid-cols-2">
                  <div className="flex items-center gap-2 rounded-lg bg-[#F8FAFC] p-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#126B65]" aria-hidden="true" />
                    <span>{active.deliverable}</span>
                  </div>
                  <div className="flex items-center gap-2 rounded-lg bg-[#F8FAFC] p-2.5">
                    <Video className="h-4 w-4 shrink-0 text-[#172B4D]" aria-hidden="true" />
                    <span>Private Google Meet + reminders</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#E5E2DC] pt-5">
              <div className="flex items-center gap-2 text-xs text-[#5C6678]">
                <CalendarClock className="h-4 w-4 text-[#126B65]" aria-hidden="true" />
                <span>Pair with 1-click weekly hours inside Express Onboarding</span>
              </div>
              <button
                type="button"
                onClick={() => onSelectTemplate(active)}
                className="inline-flex min-h-11 items-center rounded-full bg-[#172B4D] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1E3A68]"
              >
                Use this starter format →
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
