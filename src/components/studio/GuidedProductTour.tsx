import { useEffect, useRef } from 'react'
import { ArrowLeft, ArrowRight, Sparkles, X } from 'lucide-react'

export interface TourStep {
  id: string
  title: string
  body: string
  targetLabel?: string
}

export interface GuidedProductTourProps {
  open: boolean
  stepIndex: number
  steps: TourStep[]
  audienceLabel: string
  onStepChange: (nextIndex: number) => void
  onSkip: () => void
  onComplete: () => void
}

export function GuidedProductTour({
  open,
  stepIndex,
  steps,
  audienceLabel,
  onStepChange,
  onSkip,
  onComplete,
}: GuidedProductTourProps) {
  const cardRef = useRef<HTMLDivElement | null>(null)
  const step = steps[stepIndex]

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSkip()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onSkip])

  useEffect(() => {
    if (open) cardRef.current?.focus()
  }, [open, stepIndex])

  if (!open || !step) return null
  const isLast = stepIndex >= steps.length - 1

  return (
    <aside
      ref={cardRef}
      tabIndex={-1}
      role="dialog"
      aria-labelledby="guided-tour-heading"
      className="fixed bottom-5 right-5 z-40 w-[min(92vw,380px)] rounded-2xl border border-[#CED7E7] bg-white p-5 text-[#151A24] shadow-[0_20px_50px_rgba(23,43,77,0.2)] outline-none focus-visible:ring-2 focus-visible:ring-[#172B4D]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#E0F4EC] px-2.5 py-1 text-[11px] font-semibold text-[#126B65]">
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          {audienceLabel} · Step {stepIndex + 1} of {steps.length}
        </div>
        <button
          type="button"
          onClick={onSkip}
          aria-label="Close product tour"
          className="flex h-7 w-7 items-center justify-center rounded-full text-[#5C6678] hover:bg-[#F3F5F8] hover:text-[#151A24]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {step.targetLabel && (
        <p className="mt-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#5C6678]">
          {step.targetLabel}
        </p>
      )}
      <h2 id="guided-tour-heading" className="mt-1 font-display text-base font-semibold text-[#151A24]">
        {step.title}
      </h2>
      <p className="mt-1.5 text-xs leading-relaxed text-[#4F596B]">{step.body}</p>

      {/* Progress dots */}
      <div className="mt-4 flex items-center gap-1.5">
        {steps.map((s, idx) => (
          <span
            key={s.id}
            className={`h-1.5 rounded-full transition-all ${
              idx === stepIndex ? 'w-5 bg-[#172B4D]' : idx < stepIndex ? 'w-2.5 bg-[#126B65]' : 'w-2 bg-[#DCE1EC]'
            }`}
          />
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#EEF1F6] pt-3">
        <button
          type="button"
          onClick={onSkip}
          className="text-xs font-medium text-[#5C6678] hover:text-[#151A24] underline underline-offset-4"
        >
          Skip tour
        </button>
        <div className="flex items-center gap-2">
          {stepIndex > 0 && (
            <button
              type="button"
              onClick={() => onStepChange(stepIndex - 1)}
              className="inline-flex min-h-9 items-center gap-1 rounded-full border border-[#CBD3E1] px-3 text-xs font-semibold text-[#151A24] hover:bg-[#F7F9FC]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back
            </button>
          )}
          <button
            type="button"
            onClick={() => (isLast ? onComplete() : onStepChange(stepIndex + 1))}
            className="inline-flex min-h-9 items-center gap-1 rounded-full bg-[#172B4D] px-4 text-xs font-semibold text-white hover:bg-[#1E3A68]"
          >
            {isLast ? 'Done' : 'Next'}
            {!isLast && <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
          </button>
        </div>
      </div>
    </aside>
  )
}
