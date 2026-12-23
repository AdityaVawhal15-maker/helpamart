import {
  COMPENSATION_DISCLOSURE_TEXT,
  PUBLIC_CAREERS_EMAIL,
  ZERO_FEE_DISCLOSURE_TEXT,
} from '@/data/careersCatalog'

export function CompensationDisclosure({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={
        compact
          ? 'border-t border-ink/12 pt-5 text-sm leading-relaxed text-secondary space-y-2'
          : 'border-y border-ink/14 py-7 text-[0.9375rem] leading-relaxed text-ink/85 space-y-3'
      }
    >
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink">
        Compensation &amp; Transparency
      </p>
      <p>{COMPENSATION_DISCLOSURE_TEXT}</p>
      <p className="font-medium text-ink">
        {ZERO_FEE_DISCLOSURE_TEXT}{' '}
        <span className="font-normal text-secondary">
          Questions? Write to{' '}
          <a
            href={`mailto:${PUBLIC_CAREERS_EMAIL}`}
            className="underline underline-offset-4 text-ink hover:text-lavender-deep"
          >
            {PUBLIC_CAREERS_EMAIL}
          </a>
          .
        </span>
      </p>
    </div>
  )
}
