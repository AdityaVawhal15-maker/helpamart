interface HelpamartLogoProps {
  tone?: 'dark' | 'light'
  size?: 'sm' | 'md' | 'lg'
  showDescriptor?: boolean
}

/**
 * Official Helpamart logo — the supplied geometric HM monogram with the
 * red-orange accent bar and the HELPAMART wordmark. The artwork is used
 * verbatim from the brand assets in `/public/brand`; it is never redrawn.
 *
 * `tone` selects the contrast variant for light or dark surfaces.
 */
const LOCKUP = {
  sm: { width: 170, height: 26 },
  md: { width: 210, height: 32 },
  lg: { width: 262, height: 40 },
} as const

export function HelpamartLogo({
  tone = 'dark',
  size = 'md',
  showDescriptor = false,
}: HelpamartLogoProps) {
  const isLight = tone === 'light'
  const { width, height } = LOCKUP[size]

  return (
    <span className="inline-flex flex-col select-none">
      <img
        src={
          isLight
            ? '/brand/helpamart-lockup-horizontal-on-dark.svg'
            : '/brand/helpamart-lockup-horizontal.svg'
        }
        alt="Helpamart"
        width={width}
        height={height}
        style={{ height, width: 'auto' }}
        className="block shrink-0"
        draggable={false}
        decoding="async"
      />
      {showDescriptor && (
        <span
          className={`mt-2.5 text-[0.6875rem] font-medium tracking-wide ${
            isLight ? 'text-white/60' : 'text-secondary'
          }`}
        >
          Human-first mentorship
        </span>
      )}
    </span>
  )
}
