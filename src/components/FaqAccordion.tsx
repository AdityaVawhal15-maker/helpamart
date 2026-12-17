import { useId } from 'react'

export interface FaqItem {
  question: string
  answer: string
}

interface FaqAccordionProps {
  headingId?: string
  items: FaqItem[]
  ariaLabel?: string
  exclusiveName?: string
}

/**
 * Accessible native <details>/<summary> FAQ accordion following Modern Web Guidance:
 * - Zero headings nested inside <summary> (preserves screen reader button exposure)
 * - Smooth ::details-content block-size transition when reduced motion is not active
 * - Closed items remain discoverable via browser Find-in-Page
 */
export function FaqAccordion({
  headingId,
  items,
  ariaLabel,
  exclusiveName,
}: FaqAccordionProps) {
  const fallbackId = useId()

  return (
    <div
      className="hm-faq border-t border-warm-grey"
      role="region"
      aria-labelledby={headingId}
      aria-label={headingId ? undefined : ariaLabel || 'Frequently asked questions'}
    >
      {items.map((item, idx) => (
        <details
          key={item.question}
          name={exclusiveName}
          open={idx === 0 ? true : undefined}
          id={`${fallbackId}-item-${idx}`}
        >
          <summary>{item.question}</summary>
          <div className="hm-faq-body">
            <p>{item.answer}</p>
          </div>
        </details>
      ))}
    </div>
  )
}
