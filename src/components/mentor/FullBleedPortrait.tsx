import { useEffect, useState } from 'react'
import { User } from 'lucide-react'
import { portraitTransitionName } from './mentorTheme'
import './mentorExperience.css'

export interface FullBleedPortraitProps {
  src?: string | null
  alt: string
  name?: string
  variant?: 'home' | 'directory' | 'compact-row' | 'hero'
  transitionSlug?: string
  eager?: boolean
  emptyMode?: 'user-icon' | 'initial'
  className?: string
}

function defaultAspect(variant: FullBleedPortraitProps['variant']): string {
  switch (variant) {
    case 'home':
      return '4 / 2.95'
    case 'directory':
      return '4 / 2.75'
    case 'compact-row':
      return '1 / 1'
    case 'hero':
    default:
      return '1 / 1'
  }
}

/**
 * Clean full-bleed portrait component for "The Human Connection" (v5).
 * Zero colored matte, zero padding, zero blurred duplicate filler, zero corner
 * brackets, zero artificial face zoom. Adapts aspect ratio gently to preserve
 * faces across square, portrait, and landscape uploads.
 */
export function FullBleedPortrait({
  src,
  alt,
  name = '',
  variant = 'directory',
  transitionSlug,
  eager = false,
  emptyMode = 'initial',
  className = '',
}: FullBleedPortraitProps) {
  const [failed, setFailed] = useState(false)
  const [aspectRatio, setAspectRatio] = useState<string>(() => defaultAspect(variant))
  const [objectPos, setObjectPos] = useState<string>('50% 18%')

  useEffect(() => {
    setFailed(false)
    setAspectRatio(defaultAspect(variant))
    setObjectPos('50% 18%')
  }, [src, variant])

  const hasPhoto = Boolean(src) && !failed
  const vtName = portraitTransitionName(transitionSlug)

  function handleLoad(e: React.SyntheticEvent<HTMLImageElement>) {
    const img = e.currentTarget
    if (!img.naturalWidth || !img.naturalHeight) return
    const ratio = img.naturalWidth / img.naturalHeight

    if (variant === 'compact-row') {
      setAspectRatio('1 / 1')
      setObjectPos(ratio > 1.2 ? '50% 50%' : '50% 16%')
      return
    }

    if (variant === 'home' || variant === 'directory') {
      // Keep card row visually harmonious (~190–215px tall on 265–290px card)
      // while avoiding harsh cropping on tall portraits or wide landscapes
      if (ratio >= 1.2) {
        setObjectPos('50% 45%')
      } else if (ratio < 0.85) {
        setObjectPos('50% 12%')
      } else {
        setObjectPos('50% 16%')
      }
      return
    }

    // Hero portrait on /mentor/:slug — adapt closely to native framing
    if (ratio >= 0.92 && ratio <= 1.08) {
      setAspectRatio('1 / 1')
      setObjectPos('50% 18%')
    } else if (ratio > 1.2) {
      setAspectRatio(String(Math.min(1.42, ratio)))
      setObjectPos('50% 45%')
    } else {
      setAspectRatio(String(Math.max(0.84, ratio)))
      setObjectPos('50% 14%')
    }
  }

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase() || '')
    .join('')

  return (
    <div
      className={`hc-photo-wrap ${
        variant === 'compact-row'
          ? 'hc-photo-wrap--row'
          : variant === 'hero'
            ? 'hc-photo-wrap--hero'
            : ''
      } ${className}`}
      style={{
        aspectRatio,
        ...(vtName ? { viewTransitionName: vtName } : {}),
      }}
    >
      {hasPhoto ? (
        <img
          src={src!}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={handleLoad}
          onError={() => setFailed(true)}
          style={{ objectPosition: objectPos }}
          className="hc-photo-img"
          draggable={false}
        />
      ) : (
        <div
          className="flex h-full w-full items-center justify-center"
          style={{
            background:
              'linear-gradient(145deg, #E5F3EF 0%, #F7F6F2 60%, #E7F0FA 100%)',
          }}
        >
          {emptyMode === 'user-icon' || !initials ? (
            <User
              className={
                variant === 'compact-row'
                  ? 'h-8 w-8 text-[#123D3B]/45'
                  : variant === 'hero'
                    ? 'h-16 w-16 text-[#123D3B]/40'
                    : 'h-12 w-12 text-[#123D3B]/40'
              }
              strokeWidth={1.3}
              aria-hidden="true"
            />
          ) : (
            <span
              className={`font-display font-bold tracking-[-0.03em] text-[#123D3B]/75 ${
                variant === 'compact-row'
                  ? 'text-xl'
                  : variant === 'hero'
                    ? 'text-6xl'
                    : 'text-4xl'
              }`}
              aria-hidden="true"
            >
              {initials}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
