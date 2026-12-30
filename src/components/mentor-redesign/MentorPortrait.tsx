import { useCallback, useEffect, useRef, useState } from 'react'
import {
  focalPresetToObjectPosition,
  getInitials,
  pickPortraitPalette,
  type PortraitFocalPreset,
  type PortraitPalette,
} from './mentorPresentation'

export interface MentorPortraitProps {
  src?: string | null
  cutoutSrc?: string | null
  name?: string | null
  alt?: string
  identifier?: string | null
  indexHint?: number
  palette?: PortraitPalette
  variant?: 'poster' | 'discovery' | 'spotlight' | 'stack' | 'avatar'
  focalPreset?: PortraitFocalPreset
  eager?: boolean
  className?: string
}

/**
 * Reusable Helpamart Editorial Portrait Component.
 * 1. If a genuine transparent PNG/WebP cutout is supplied, layers it flush along
 *    the bottom of the pastel portrait surface with natural studio depth.
 * 2. If a real portrait/square upload has a background, adapts into a Topmate-
 *    inspired softly arched bottom pedestal frame with generous headroom so
 *    heads, hair, and shoulders are never stretched or clipped by harsh boxes.
 * 3. If image is missing, broken, tiny (e.g. Google =s96-c thumbnail), or
 *    unsuitable wide landscape scenery, renders a crisp editorial initials
 *    composition over architectural tonal lines on the brand pastel palette.
 */
export function MentorPortrait({
  src,
  cutoutSrc,
  name,
  alt,
  identifier,
  indexHint = 0,
  palette: explicitPalette,
  variant = 'poster',
  focalPreset = 'headroom',
  eager = false,
  className = '',
}: MentorPortraitProps) {
  const palette = explicitPalette ?? pickPortraitPalette(identifier || name, indexHint)
  const resolvedSrc = cutoutSrc || src || null

  const imgRef = useRef<HTMLImageElement>(null)
  const [failed, setFailed] = useState(false)
  const [renderMode, setRenderMode] = useState<'cutout' | 'pedestal' | 'initials'>(() =>
    cutoutSrc ? 'cutout' : resolvedSrc ? 'pedestal' : 'initials',
  )
  const [objectPos, setObjectPos] = useState<string>(() => focalPresetToObjectPosition(focalPreset))

  const inspectImage = useCallback(
    (img: HTMLImageElement) => {
      const w = img.naturalWidth
      const h = img.naturalHeight
      if (!w || !h) {
        setRenderMode('initials')
        return
      }

      // Reject tiny avatars (e.g. Google =s96-c) on medium/large portrait showcases
      const minDimension = variant === 'avatar' ? 40 : 150
      if (w < minDimension || h < minDimension) {
        setRenderMode('initials')
        return
      }

      // Reject wide horizontal landscape/scenery photos on portrait posters
      const ratio = w / h
      if (!cutoutSrc && variant !== 'avatar' && ratio > 1.48) {
        setRenderMode('initials')
        return
      }

      if (cutoutSrc || /\/concierge\/.+\.(png|webp)(\?|$)/i.test(img.currentSrc)) {
        setRenderMode('cutout')
        return
      }
      if (/\.png(\?|$)/i.test(img.currentSrc)) {
        // Check image alpha on same-origin assets cleanly without CORS tainting
        try {
          const sameOrigin = new URL(img.currentSrc, window.location.href).origin === window.location.origin
          if (sameOrigin) {
            const probe = document.createElement('canvas')
            probe.width = 16
            probe.height = 16
            const ctx = probe.getContext('2d')
            if (ctx) {
              ctx.drawImage(img, 0, 0, 16, 16)
              const px = ctx.getImageData(0, 0, 16, 16).data
              let transparentCorners = 0
              for (const idx of [3, 15 * 4 + 3, 15 * 64 + 3, (15 * 16 + 15) * 4 + 3]) {
                if (px[idx] < 40) transparentCorners += 1
              }
              if (transparentCorners >= 2) {
                setRenderMode('cutout')
                return
              }
            }
          }
        } catch {
          // Cross-origin canvas read blocked safely — keep pedestal fallback
        }
      }

      if (focalPreset === 'headroom') {
        setObjectPos(ratio < 0.85 ? '50% 14%' : '50% 18%')
      } else {
        setObjectPos(focalPresetToObjectPosition(focalPreset))
      }
      setRenderMode('pedestal')
    },
    [cutoutSrc, focalPreset, variant],
  )

  useEffect(() => {
    setFailed(false)
    setObjectPos(focalPresetToObjectPosition(focalPreset))
    if (!cutoutSrc && !resolvedSrc) {
      setRenderMode('initials')
      return
    }
    const cur = imgRef.current
    if (cur && cur.complete && cur.naturalWidth > 0) {
      inspectImage(cur)
    } else {
      setRenderMode(cutoutSrc ? 'cutout' : 'pedestal')
    }
  }, [cutoutSrc, resolvedSrc, focalPreset, inspectImage])

  function handleLoad(e: React.SyntheticEvent<HTMLImageElement>) {
    inspectImage(e.currentTarget)
  }

  const initials = getInitials(name)
  const showImage = Boolean(resolvedSrc) && !failed && renderMode !== 'initials'

  if (variant === 'avatar') {
    return (
      <div
        className={`relative overflow-hidden flex items-center justify-center shrink-0 ${className}`}
        style={{ backgroundColor: palette.bg }}
      >
        {showImage ? (
          <img
            ref={imgRef}
            src={resolvedSrc!}
            alt={alt ?? (name ? `${name} portrait` : 'Mentor portrait')}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={handleLoad}
            onError={() => setFailed(true)}
            className="h-full w-full object-cover"
            style={{ objectPosition: objectPos }}
            draggable={false}
          />
        ) : (
          <span
            className="font-display font-bold tracking-tight select-none"
            style={{ color: palette.accentText }}
          >
            {initials}
          </span>
        )}
      </div>
    )
  }

  return (
    <div
      className={`hm-portrait-stage ${className}`}
      style={{ backgroundColor: palette.bg }}
    >
      {/* Subtle architectural tone lines integrated behind portrait */}
      <svg
        viewBox="0 0 320 300"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-45"
        preserveAspectRatio="xMidYMax slice"
        aria-hidden="true"
      >
        <circle cx="160" cy="192" r="108" fill={palette.surface} />
        <circle
          cx="160"
          cy="192"
          r="142"
          fill="none"
          stroke={palette.hairline}
          strokeWidth="1"
          strokeDasharray="4 5"
        />
      </svg>

      {showImage && renderMode === 'cutout' ? (
        <img
          ref={imgRef}
          src={resolvedSrc!}
          alt={alt ?? (name ? `${name} portrait` : 'Mentor portrait')}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={handleLoad}
          onError={() => setFailed(true)}
          className="hm-portrait-media hm-portrait-cutout relative z-1"
          draggable={false}
        />
      ) : showImage && renderMode === 'pedestal' ? (
        <div
          className={`hm-portrait-media hm-portrait-pedestal relative z-1 ${
            variant === 'discovery' ? 'hm-portrait-pedestal--discovery' : ''
          }`}
        >
          <img
            ref={imgRef}
            src={resolvedSrc!}
            alt={alt ?? (name ? `${name} portrait` : 'Mentor portrait')}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={handleLoad}
            onError={() => setFailed(true)}
            style={{ objectPosition: objectPos }}
            draggable={false}
          />
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-8"
            style={{
              background: `linear-gradient(to top, ${palette.bg} 0%, transparent 100%)`,
              opacity: 0.25,
            }}
            aria-hidden="true"
          />
        </div>
      ) : (
        <div className="relative z-1 mb-7 flex flex-col items-center justify-center select-none">
          <div
            className="flex h-36 w-36 sm:h-40 sm:w-40 items-center justify-center rounded-full border shadow-xs"
            style={{
              backgroundColor: palette.surface,
              borderColor: palette.hairline,
            }}
          >
            <span
              className="font-display text-4xl sm:text-5xl font-bold tracking-[-0.03em]"
              style={{ color: palette.accentText }}
            >
              {initials}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
