import { useEffect, useState } from 'react'
import { User } from 'lucide-react'
import { getMentorTheme, mentorThemeVars, portraitTransitionName, type MentorTheme } from './mentorTheme'
import './mentorStudio.css'

export interface MentorPortraitFrameProps {
  src?: string | null
  alt: string
  name?: string
  themeKey?: string
  theme?: MentorTheme
  size?: 'card' | 'compact' | 'hero'
  transitionSlug?: string
  eager?: boolean
  emptyMode?: 'user-icon' | 'initial'
  className?: string
}

export function MentorPortraitFrame({
  src,
  alt,
  name = '',
  themeKey,
  theme: explicitTheme,
  size = 'card',
  transitionSlug,
  eager = false,
  emptyMode = 'initial',
  className = '',
}: MentorPortraitFrameProps) {
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [src])

  const theme = explicitTheme ?? getMentorTheme(themeKey || transitionSlug || name)
  const hasPhoto = Boolean(src) && !failed
  const vtName = portraitTransitionName(transitionSlug)

  const stageModifier =
    size === 'hero'
      ? 'ms-portrait-stage--hero'
      : size === 'compact'
        ? 'ms-portrait-stage--compact'
        : 'ms-portrait-stage--card'

  return (
    <div
      className={`ms-portrait-stage ${stageModifier} ${className}`}
      style={{
        ...mentorThemeVars(theme),
        ...(vtName ? { viewTransitionName: vtName } : {}),
      }}
    >
      <span
        aria-hidden="true"
        className="ms-stage-corner top-2.5 left-2.5 border-t border-l rounded-tl-md"
      />
      <span
        aria-hidden="true"
        className="ms-stage-corner bottom-2.5 right-2.5 border-b border-r rounded-br-md"
      />

      {size === 'card' && (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="ms-stage-mark"
        >
          <path
            d="M4 5V19M20 5V19M4 12H20"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <circle cx="12" cy="12" r="2.2" fill="currentColor" />
        </svg>
      )}

      {hasPhoto && (
        <img
          src={src!}
          alt=""
          aria-hidden="true"
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          className="ms-portrait-bleed"
        />
      )}

      <div className="ms-portrait-aperture">
        {hasPhoto ? (
          <img
            src={src!}
            alt={alt}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            onError={() => setFailed(true)}
            className="ms-portrait-img"
            draggable={false}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            {emptyMode === 'user-icon' || !name.trim() ? (
              <div
                className="flex h-20 w-20 items-center justify-center rounded-full border border-white/70 bg-white/45"
                aria-hidden="true"
              >
                <User
                  className={size === 'hero' ? 'h-12 w-12 text-[#171917]/40' : 'h-9 w-9 text-[#171917]/40'}
                  strokeWidth={1.4}
                />
              </div>
            ) : (
              <div
                className="flex h-24 w-24 items-center justify-center rounded-full border border-white/70 bg-white/55 font-display text-4xl font-bold"
                style={{ color: theme.deep }}
                aria-hidden="true"
              >
                {name.trim().slice(0, 1).toUpperCase()}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
