import { type ReactNode } from 'react'
import clsx from 'clsx'

type Props = {
  eyebrow?: string
  headline: ReactNode
  subtext?: ReactNode
  align?: 'left' | 'center' | 'right'
  className?: string
  size?: 'md' | 'lg' | 'xl'
}

export function SectionHeading({
  eyebrow,
  headline,
  subtext,
  align = 'center',
  className,
  size = 'lg',
}: Props) {
  return (
    <div
      className={clsx(
        'flex flex-col gap-3',
        align === 'center' && 'items-center text-center',
        align === 'left' && 'items-start text-left',
        align === 'right' && 'items-end text-right',
        className,
      )}
    >
      {eyebrow && (
        <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.16em] uppercase text-secondary">
          <span className="h-2 w-2 rounded-full bg-coral inline-block" aria-hidden="true" />
          {eyebrow}
        </p>
      )}
      <h2
        className={clsx(
          'text-ink font-display',
          size === 'md' && 'text-display-md',
          size === 'lg' && 'text-display-lg',
          size === 'xl' && 'text-editorial-lg',
        )}
      >
        {headline}
      </h2>
      {subtext && <p className="text-secondary text-editorial-body max-w-xl">{subtext}</p>}
    </div>
  )
}
