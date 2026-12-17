interface HelpamartLogoProps {
  tone?: 'dark' | 'light'
  size?: 'sm' | 'md' | 'lg'
  showDescriptor?: boolean
}

export function HelpamartLogo({
  tone = 'dark',
  size = 'md',
  showDescriptor = false,
}: HelpamartLogoProps) {
  const isLight = tone === 'light'
  const markSize = size === 'sm' ? 28 : size === 'lg' ? 38 : 32
  const textSize =
    size === 'sm' ? 'text-[1.0625rem]' : size === 'lg' ? 'text-[1.45rem]' : 'text-[1.1875rem]'

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={markSize}
        height={markSize}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="40"
          height="40"
          rx="11"
          fill={isLight ? '#FAF7F0' : '#151515'}
        />
        {/* Two overlapping human-connection circles meeting in a luminous lens */}
        <circle cx="15" cy="21" r="7.5" fill="#DCD6F5" />
        <circle cx="25" cy="19" r="7.5" fill="#C9EE8B" />
        <path
          d="M20 14.3A7.5 7.5 0 0 1 20 25.7A7.5 7.5 0 0 1 20 14.3Z"
          fill={isLight ? '#151515' : '#FAF7F0'}
        />
        <circle cx="29.5" cy="10.5" r="2.5" fill="#F18B73" />
      </svg>

      <span className="flex flex-col leading-none">
        <span
          className={`font-display font-bold tracking-[-0.035em] ${textSize} ${
            isLight ? 'text-white' : 'text-ink'
          }`}
        >
          Helpamart
        </span>
        {showDescriptor && (
          <span
            className={`text-[0.6875rem] font-medium tracking-wide mt-0.5 ${
              isLight ? 'text-white/60' : 'text-secondary'
            }`}
          >
            Human-first mentorship
          </span>
        )}
      </span>
    </span>
  )
}
