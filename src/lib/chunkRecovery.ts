import { lazy, type ComponentType, type LazyExoticComponent } from 'react'

const CHUNK_ERROR_PATTERNS = [
  /Failed to fetch dynamically imported module/i,
  /Importing a module script failed/i,
  /error loading dynamically imported module/i,
  /Loading chunk [\w-]+ failed/i,
  /Loading CSS chunk [\w-]+ failed/i,
  /Unable to preload CSS/i,
]

export function isChunkLoadError(error: unknown): boolean {
  const message =
    typeof error === 'string'
      ? error
      : error instanceof Error
        ? `${error.name} ${error.message}`
        : typeof error === 'object' && error !== null && 'message' in error
          ? String((error as { message?: unknown }).message ?? '')
          : ''
  return CHUNK_ERROR_PATTERNS.some(pattern => pattern.test(message))
}

export function chunkReloadKey(releaseSha: string | undefined, path: string): string {
  const sha = (releaseSha || 'current').replace(/[^a-zA-Z0-9_-]/g, '')
  const cleanPath = (path || '/').split('?')[0].split('#')[0]
  return `hm_chunk_reload:${sha}:${cleanPath}`
}

export interface ChunkReloadOptions {
  releaseSha?: string
  path?: string
  reload?: () => void
}

/**
 * Performs at most ONE automatic reload per (release, route) when a stale tab
 * requests a hashed JS/CSS chunk removed by a newer deployment. Preserves the
 * current URL, search parameters, and hash so booking/payment return links survive.
 */
export function attemptChunkReload(
  error: unknown,
  storage?: Pick<Storage, 'getItem' | 'setItem'>,
  opts: ChunkReloadOptions = {},
): boolean {
  if (!isChunkLoadError(error)) return false
  const store = storage ?? (typeof window !== 'undefined' ? window.sessionStorage : undefined)
  if (!store) return false

  const releaseSha =
    opts.releaseSha ??
    (typeof import.meta !== 'undefined' ? import.meta.env?.HELPAMART_RELEASE_SHA : undefined)
  const path =
    opts.path ?? (typeof window !== 'undefined' ? window.location.pathname : '/')
  const key = chunkReloadKey(releaseSha, path)

  try {
    if (store.getItem(key) === '1') return false
    store.setItem(key, '1')
  } catch {
    // Storage unavailable (private mode / quota): never risk an infinite reload loop.
    return false
  }

  const reload = opts.reload ?? (typeof window !== 'undefined' ? () => window.location.reload() : undefined)
  if (!reload) return false
  reload()
  return true
}

export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
): LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      return await importer()
    } catch (error) {
      if (attemptChunkReload(error)) {
        // Hold Suspense fallback while the single reload completes.
        return new Promise<{ default: T }>(() => {})
      }
      throw error
    }
  })
}
