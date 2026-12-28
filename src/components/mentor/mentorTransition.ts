import { flushSync } from 'react-dom'
import type { NavigateFunction } from 'react-router-dom'

const GALLERY_STATE_KEY = 'helpamart_gallery_return_state_v3'

export interface GalleryReturnState {
  search: string
  scrollY: number
}

export function saveGalleryReturnState(search: string) {
  try {
    const payload: GalleryReturnState = { search, scrollY: window.scrollY }
    window.sessionStorage.setItem(GALLERY_STATE_KEY, JSON.stringify(payload))
  } catch {
    // ignore storage errors
  }
}

export function readGalleryReturnState(): GalleryReturnState | null {
  try {
    const raw = window.sessionStorage.getItem(GALLERY_STATE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (typeof parsed?.scrollY === 'number' && typeof parsed?.search === 'string') {
      return parsed
    }
    return null
  } catch {
    return null
  }
}

export function clearGalleryReturnState() {
  try {
    window.sessionStorage.removeItem(GALLERY_STATE_KEY)
  } catch {
    // ignore
  }
}

export function navigateWithPortraitTransition(
  navigate: NavigateFunction,
  to: string,
  onStart?: () => void,
) {
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { finished: Promise<void> }
  }

  onStart?.()

  if (!prefersReduced && typeof doc.startViewTransition === 'function') {
    try {
      doc.startViewTransition(() => {
        flushSync(() => {
          navigate(to)
        })
      })
      return
    } catch {
      // fall through to standard client navigation
    }
  }

  navigate(to)
}
