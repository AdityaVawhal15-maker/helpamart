import assert from 'node:assert/strict'
import test from 'node:test'

import { attemptChunkReload, chunkReloadKey, isChunkLoadError } from '../src/lib/chunkRecovery.ts'
import { preferredDisplayTimezone } from '../src/lib/calendar.ts'

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => { map.set(key, String(val)) },
    dump: () => Object.fromEntries(map.entries()),
  }
}

test('isChunkLoadError accurately identifies stale Vite/Rollup dynamic import failures', () => {
  assert.equal(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://helpamart.com/assets/Login-DIXyXQxj.js')), true)
  assert.equal(isChunkLoadError(new Error('Importing a module script failed.')), true)
  assert.equal(isChunkLoadError(new Error('Loading chunk 42 failed.')), true)
  assert.equal(isChunkLoadError(new Error('Unable to preload CSS for /assets/Home-abc.css')), true)
  assert.equal(isChunkLoadError(new Error('Network request failed')), false)
  assert.equal(isChunkLoadError(null), false)
})

test('attemptChunkReload triggers at most one reload per (release, path) and handles storage errors safely', () => {
  const storage = memoryStorage()
  let reloads = 0
  const err = new TypeError('Failed to fetch dynamically imported module: https://helpamart.com/assets/Login-DIXyXQxj.js')

  // First hit on release aaa1111 triggers reload
  assert.equal(attemptChunkReload(err, storage, { releaseSha: 'aaa1111', path: '/login', reload: () => { reloads += 1 } }), true)
  assert.equal(reloads, 1)
  assert.equal(storage.dump()[chunkReloadKey('aaa1111', '/login')], '1')

  // Second hit on same release+path does NOT loop
  assert.equal(attemptChunkReload(err, storage, { releaseSha: 'aaa1111', path: '/login', reload: () => { reloads += 1 } }), false)
  assert.equal(reloads, 1)

  // New deployment release bbb2222 gets a fresh single reload
  assert.equal(attemptChunkReload(err, storage, { releaseSha: 'bbb2222', path: '/login', reload: () => { reloads += 1 } }), true)
  assert.equal(reloads, 2)

  // Different error does NOT reload
  assert.equal(attemptChunkReload(new Error('Syntax bug'), storage, { releaseSha: 'ccc3333', path: '/login', reload: () => { reloads += 1 } }), false)
  assert.equal(reloads, 2)

  // Broken storage (private mode / quota exceeded) never loops
  const throwingStorage = {
    getItem: () => { throw new Error('blocked') },
    setItem: () => { throw new Error('blocked') },
  }
  assert.equal(attemptChunkReload(err, throwingStorage, { releaseSha: 'ddd4444', path: '/login', reload: () => { reloads += 1 } }), false)
  assert.equal(reloads, 2)
})

test('preferredDisplayTimezone defaults UTC/empty mentor zones to IST for Indian browsers without overriding explicit zones', () => {
  assert.equal(preferredDisplayTimezone('UTC', 'Asia/Kolkata'), 'Asia/Kolkata')
  assert.equal(preferredDisplayTimezone('UTC', 'Asia/Calcutta'), 'Asia/Kolkata')
  assert.equal(preferredDisplayTimezone('Etc/UTC', 'Asia/Kolkata'), 'Asia/Kolkata')
  assert.equal(preferredDisplayTimezone('', 'America/New_York'), 'Asia/Kolkata')
  assert.equal(preferredDisplayTimezone('UTC', 'America/New_York'), 'UTC')
  assert.equal(preferredDisplayTimezone('Asia/Calcutta', 'America/New_York'), 'Asia/Calcutta')
  assert.equal(preferredDisplayTimezone('Europe/London', 'Asia/Kolkata'), 'Europe/London')
})
