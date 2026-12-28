import { useEffect, useState } from 'react'
import { ArrowUpRight, User } from 'lucide-react'
import { portraitTransitionName } from './mentorTheme'
import './mentorExperience.css'

export interface FullBleedPortraitProps {
  src?: string | null
  alt: string
  name?: string
  variant?: 'card' | 'compact' | 'hero'
  transitionSlug?: string
  eager?: boolean
  showHoverArrow?: boolean
  emptyMode?: 'user-icon' | 'initial'
  className?: string
}

/**
 * Full-bleed, edge-to-edge portrait component with zero surrounding matte,
 * zero blurred background filler, zero inner padding, and zero corner brackets.
 * Square uploads fill 1:1 edge-to-edge with 0% crop; non-square uploads adapt
 * their aspect safely within [0.86, 1.32] to preserve faces and natural framing.
 */
export function FullBleedPortrait({
  src,
  alt,
  name = '',
  variant = 'card',
  transitionSlug,
  eager = false,
  showHoverArrow = false,
  emptyMode = 'initial',
  className = '',
}: FullBleedPortraitProps) {
  const [failed, setFailed] = useState(false)
  const [aspectRatio, setAspectRatio] = useState<string>(variant === 'compact' ? '4 / 3.6' : '1 / 1')

  useEffect(() => {
    setFailed(false)
    setAspectRatio(variant === 'compact' ? '4 / 3.6' : '1 / 1')
  }, [src, variant])

  const hasPhoto = Boolean(src) && !failed
  const vtName = portraitTransitionName(transitionSlug)

  function handleLoad(e: React.SyntheticEvent<HTMLImageElement>) {
    const img = e.currentTarget
    if (!img.naturalWidth || !img.naturalHeight) return
    const ratio = img.naturalWidth / img.naturalHeight
    if (variant === 'compact') {
      const clamped = Math.max(0.95, Math.min(1.4, ratio))
      setAspectRatio(String(clamped))
      return
    }
    // Near-square images get crisp 1:1 zero-crop framing; others adapt gently
    if (ratio >= 0.92 && ratio <= 1.08) {
      setAspectRatio('1 / 1')
    } else {
      const clamped = Math.max(0.84, Math.min(1.32, ratio))
      setAspectRatio(String(clamped))
    }
  }

  return (
    <div
      className={`mx-photo-wrap ${variant === 'hero' ? 'mx-photo-wrap--hero' : ''} ${className}`}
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
          onLoad={handleLoad}
          onError={() => setFailed(true)}
          className="mx-photo-depth"
          draggable={false}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-[#F3F2EF]">
          {emptyMode === 'user-icon' || !name.trim() ? (
            <User className={variant === 'hero' ? 'h-16 w-16 text-[#596273]/45' : 'h-12 w-12 text-[#596273]/45'} strokeWidth={1.3} aria-hidden="true" />
          ) : (
            <span className="font-display text-5xl font-bold text-[#11131A]/45" aria-hidden="true">
              {name.trim().slice(0, 1).toUpperCase()}
            </span>
          )}
        </div>
      )}

      {showHoverArrow && (
        <span className="mx-corner-arrow" aria-hidden="true">
          <ArrowUpRight className="h-4 w-4" />
        </span>
      )}
    </div>
  )
}
