import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MEET_REQUIRED_SCOPE,
  GoogleMeetError,
  isValidMeetUrl,
  maskEmailForLog,
  resolveMeetRedirectUri,
  resolveCentralMeetCredentials,
  getGoogleAccessToken,
  createGoogleMeetRoomWithRecovery,
} from '../api/_googleMeet.ts'

function createMockDb(initialRows = []) {
  // PostgREST returns SQL NULL for selected nullable columns without values.
  const rows = initialRows.map(row => ({
    access_token: null, expiry: null, refresh_token: null, account_email: null, ...row,
  }))
  const updates = []
  let queryError = null

  const db = {
    _rows: rows,
    _updates: updates,
    setQueryError(message) {
      queryError = message ? { message } : null
    },
    from(table) {
      assert.equal(table, 'hm_google_service_connections')
      return {
        select() {
          let filteredKeys = null
          const chain = {
            in(col, vals) {
              if (col === 'key') filteredKeys = vals
              return chain
            },
            order() {
              return Promise.resolve({
                data: queryError
                  ? null
                  : rows.filter((r) => !filteredKeys || filteredKeys.includes(r.key)),
                error: queryError,
              })
            },
          }
          return chain
        },
        update(payload) {
          let matched = rows
          const chain = {
            eq(col, val) { matched = matched.filter(r => r[col] === val); return chain },
            select() { return chain },
            async maybeSingle() {
              updates.push({ payload: { ...payload } })
              for (const row of matched) Object.assign(row, payload)
              return { data: matched[0], error: null }
            },
          }
          return chain
        },
      }
    },
  }
  return db
}

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

async function captureConsoleLogs(fn) {
  const captured = []
  const origLog = console.log
  const origWarn = console.warn
  const origError = console.error
  const record = (...args) => captured.push(args.map(String).join(' '))
  console.log = record
  console.warn = record
  console.error = record
  try {
    return await fn(captured)
  } finally {
    console.log = origLog
    console.warn = origWarn
    console.error = origError
  }
}

test('1. Missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET returns MISSING_CLIENT_CREDENTIALS', async () => {
  const db = createMockDb([])
  const result = await resolveCentralMeetCredentials(db, {
    env: { GOOGLE_CLIENT_ID: '', GOOGLE_CLIENT_SECRET: '' },
    requestId: 'test-req-1',
  })

  assert.equal(result.ok, false)
  assert.equal(result.code, 'MISSING_CLIENT_CREDENTIALS')
  assert.equal(result.reason, 'missing_client_credentials')
  assert.equal(result.userMessage, 'Google Meet is not connected on this server. Please contact support.')
})

test('2. Empty DB and no env fallback returns NO_REFRESH_TOKEN with exact support message', async () => {
  const db = createMockDb([])
  const result = await resolveCentralMeetCredentials(db, {
    env: {
      GOOGLE_CLIENT_ID: 'cid-test',
      GOOGLE_CLIENT_SECRET: 'csec-test',
    },
    requestId: 'test-req-2',
  })

  assert.equal(result.ok, false)
  assert.equal(result.code, 'NO_REFRESH_TOKEN')
  assert.equal(result.reason, 'no_token')
  assert.equal(result.userMessage, 'Google Meet is not connected on this server. Please contact support.')
})

test('3a. Disconnected DB row is distinguished from never-connected row when no env fallback is present', async () => {
  const db = createMockDb([
    {
      key: 'helpamart_meet',
      status: 'disconnected',
      refresh_token: 'old-revoked-token',
      account_email: 'support@helpamart.com',
      updated_at: '2026-12-16T00:00:00.000Z',
    },
  ])

  const result = await resolveCentralMeetCredentials(db, {
    env: {
      GOOGLE_CLIENT_ID: 'cid-test',
      GOOGLE_CLIENT_SECRET: 'csec-test',
    },
    requestId: 'test-req-3a',
  })

  assert.equal(result.ok, false)
  assert.equal(result.code, 'CONNECTION_DISCONNECTED')
  assert.equal(result.reason, 'disconnected')
  assert.equal(result.accountEmail, 'support@helpamart.com')
  assert.ok(result.detail.includes(maskEmailForLog('support@helpamart.com')))
})

test('3b. Disconnected DB row falls back cleanly to GOOGLE_REFRESH_TOKEN / GOOGLE_MEET_REFRESH_TOKEN env var', async () => {
  const db = createMockDb([
    {
      key: 'helpamart_meet',
      status: 'disconnected',
      refresh_token: null,
      account_email: 'ops@helpamart.com',
      updated_at: '2026-12-16T00:00:00.000Z',
    },
  ])

  const viaGoogleRefresh = await resolveCentralMeetCredentials(db, {
    env: {
      GOOGLE_CLIENT_ID: 'cid-test',
      GOOGLE_CLIENT_SECRET: 'csec-test',
      GOOGLE_REFRESH_TOKEN: 'env-refresh-token-1',
    },
  })
  assert.equal(viaGoogleRefresh.ok, true)
  assert.equal(viaGoogleRefresh.credentials.source, 'env_var')
  assert.equal(viaGoogleRefresh.credentials.refreshToken, 'env-refresh-token-1')

  const viaMeetRefresh = await resolveCentralMeetCredentials(db, {
    env: {
      GOOGLE_CLIENT_ID: 'cid-test',
      GOOGLE_CLIENT_SECRET: 'csec-test',
      GOOGLE_MEET_REFRESH_TOKEN: 'env-meet-refresh-token-2',
      GOOGLE_REFRESH_TOKEN: 'ignored-lower-precedence',
    },
  })
  assert.equal(viaMeetRefresh.ok, true)
  assert.equal(viaMeetRefresh.credentials.refreshToken, 'env-meet-refresh-token-2')
})

test('4a. Valid cached access token creates Meet space without extra OAuth refresh call', async () => {
  const fixedNow = Date.parse('2026-12-17T10:00:00.000Z')
  const db = createMockDb([
    {
      key: 'helpamart_meet',
      status: 'connected',
      refresh_token: 'refresh-secret-abc',
      access_token: 'cached-valid-access-token',
      expiry: '2026-12-17T10:30:00.000Z',
      account_email: 'helpamart@example.com',
      updated_at: '2026-12-17T09:50:00.000Z',
    },
  ])

  const resolved = await resolveCentralMeetCredentials(db, {
    env: { GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'csec' },
    nowMs: () => fixedNow,
  })
  assert.equal(resolved.ok, true)
  assert.equal(resolved.credentials.cachedAccessToken, 'cached-valid-access-token')

  const calledUrls = []
  const space = await createGoogleMeetRoomWithRecovery(resolved.credentials, db, {
    nowMs: () => fixedNow,
    retryDelaysMs: [0],
    fetchImpl: async (url) => {
      calledUrls.push(String(url))
      return jsonResponse(200, {
        name: 'spaces/abc-123',
        meetingUri: 'https://meet.google.com/abc-defg-hij',
        meetingCode: 'abc-defg-hij',
      })
    },
  })

  assert.deepEqual(calledUrls, ['https://meet.googleapis.com/v2/spaces'])
  assert.equal(space.meetingUri, 'https://meet.google.com/abc-defg-hij')
  assert.equal(space.spaceName, 'spaces/abc-123')
  assert.equal(space.meetingCode, 'abc-defg-hij')
})

test('4b. Expired cached access token receiving HTTP 401 clears cache, refreshes via refresh_token, persists rotated token, and retries', async () => {
  const db = createMockDb([
    {
      key: 'helpamart_meet',
      status: 'connected',
      refresh_token: 'initial-refresh-token',
      access_token: 'stale-cached-token',
      expiry: '2099-01-01T00:00:00.000Z',
      account_email: 'helpamart@example.com',
    },
  ])

  const creds = {
    clientId: 'cid-4b',
    clientSecret: 'csec-4b',
    refreshToken: 'initial-refresh-token',
    cachedAccessToken: 'stale-cached-token',
    connectionKey: 'helpamart_meet',
    accountEmail: 'helpamart@example.com',
    source: 'db',
  }

  const sequence = []
  const space = await createGoogleMeetRoomWithRecovery(creds, db, {
    retryDelaysMs: [0],
    fetchImpl: async (url, init) => {
      const target = String(url)
      sequence.push(target)
      if (target.includes('meet.googleapis.com')) {
        const auth = init?.headers?.Authorization || init?.headers?.authorization
        if (auth === 'Bearer stale-cached-token') {
          return jsonResponse(401, { error: { status: 'UNAUTHENTICATED', message: 'Invalid Credentials' } })
        }
        assert.equal(auth, 'Bearer fresh-access-token')
        return jsonResponse(200, {
          name: 'spaces/fresh-space',
          meetingUri: 'https://meet.google.com/uvw-xyza-bcd',
          meetingCode: 'uvw-xyza-bcd',
        })
      }
      if (target === 'https://oauth2.googleapis.com/token') {
        return jsonResponse(200, {
          access_token: 'fresh-access-token',
          expires_in: 3600,
          refresh_token: 'rotated-refresh-token',
          scope: `${MEET_REQUIRED_SCOPE} https://www.googleapis.com/auth/userinfo.email`,
        })
      }
      throw new Error(`Unexpected URL: ${target}`)
    },
  })

  assert.deepEqual(sequence, [
    'https://meet.googleapis.com/v2/spaces',
    'https://oauth2.googleapis.com/token',
    'https://meet.googleapis.com/v2/spaces',
  ])
  assert.equal(space.meetingUri, 'https://meet.google.com/uvw-xyza-bcd')
  assert.equal(db._rows[0].access_token, 'fresh-access-token')
  assert.equal(db._rows[0].refresh_token, 'rotated-refresh-token')
  assert.equal(db._rows[0].status, 'connected')
})

test('5. invalid_grant marks DB row disconnected and throws TOKEN_REVOKED_OR_EXPIRED', async () => {
  const db = createMockDb([
    {
      key: 'helpamart_meet',
      status: 'connected',
      refresh_token: 'revoked-refresh-token',
      account_email: 'helpamart@example.com',
    },
  ])

  const creds = {
    clientId: 'cid-5',
    clientSecret: 'csec-5',
    refreshToken: 'revoked-refresh-token',
    cachedAccessToken: null,
    connectionKey: 'helpamart_meet',
    accountEmail: 'helpamart@example.com',
    source: 'db',
  }

  await assert.rejects(
    () =>
      createGoogleMeetRoomWithRecovery(creds, db, {
        retryDelaysMs: [0],
        fetchImpl: async () =>
          jsonResponse(400, {
            error: 'invalid_grant',
            error_description: 'Token has been expired or revoked.',
          }),
      }),
    (err) => {
      assert.ok(err instanceof GoogleMeetError)
      assert.equal(err.code, 'TOKEN_REVOKED_OR_EXPIRED')
      assert.equal(err.httpStatus, 503)
      assert.equal(err.retryable, false)
      return true
    },
  )

  assert.equal(db._rows[0].status, 'disconnected')
  assert.equal(db._rows[0].access_token, null)
})

test('6. invalid_client classification throws INVALID_CLIENT_CREDENTIALS', async () => {
  const creds = {
    clientId: 'bad-cid',
    clientSecret: 'bad-secret',
    refreshToken: 'refresh-tok',
    cachedAccessToken: null,
    connectionKey: 'helpamart_meet',
    accountEmail: null,
    source: 'env_var',
  }

  await assert.rejects(
    () =>
      getGoogleAccessToken(creds, undefined, {
        retryDelaysMs: [0],
        fetchImpl: async () =>
          jsonResponse(401, {
            error: 'invalid_client',
            error_description: 'Unauthorized',
          }),
      }),
    (err) => {
      assert.ok(err instanceof GoogleMeetError)
      assert.equal(err.code, 'INVALID_CLIENT_CREDENTIALS')
      assert.equal(err.retryable, false)
      return true
    },
  )
})

test('7. Missing meetings.space.created scope in OAuth response or 403 Meet error throws INSUFFICIENT_SCOPE', async () => {
  const creds = {
    clientId: 'cid-7',
    clientSecret: 'csec-7',
    refreshToken: 'refresh-7',
    cachedAccessToken: null,
    connectionKey: 'helpamart_meet',
    accountEmail: null,
    source: 'env_var',
  }

  await assert.rejects(
    () =>
      getGoogleAccessToken(creds, undefined, {
        retryDelaysMs: [0],
        fetchImpl: async () =>
          jsonResponse(200, {
            access_token: 'tok-without-meet-scope',
            expires_in: 3600,
            scope: 'https://www.googleapis.com/auth/userinfo.email',
          }),
      }),
    (err) => err instanceof GoogleMeetError && err.code === 'INSUFFICIENT_SCOPE',
  )

  await assert.rejects(
    () =>
      createGoogleMeetRoomWithRecovery(
        { ...creds, cachedAccessToken: 'tok-403-scope' },
        undefined,
        {
          retryDelaysMs: [0],
          fetchImpl: async () =>
            jsonResponse(403, {
              error: {
                status: 'PERMISSION_DENIED',
                message: 'Request had insufficient authentication scopes.',
              },
            }),
        },
      ),
    (err) => err instanceof GoogleMeetError && err.code === 'INSUFFICIENT_SCOPE',
  )
})

test('8. Meet API disabled, permission denied, malformed meetingUri, and URL validation behave strictly', async () => {
  assert.equal(isValidMeetUrl('https://meet.google.com/abc-defg-hij'), true)
  assert.equal(isValidMeetUrl('https://evil.example.com/meet.google.com/abc'), false)
  assert.equal(isValidMeetUrl('http://meet.google.com/abc-defg-hij'), false)
  assert.equal(isValidMeetUrl(''), false)
  assert.equal(isValidMeetUrl(null), false)

  const baseCreds = {
    clientId: 'cid-8',
    clientSecret: 'csec-8',
    refreshToken: 'refresh-8',
    cachedAccessToken: 'access-8',
    connectionKey: 'helpamart_meet',
    accountEmail: null,
    source: 'env_var',
  }

  await assert.rejects(
    () =>
      createGoogleMeetRoomWithRecovery({ ...baseCreds }, undefined, {
        retryDelaysMs: [0],
        fetchImpl: async () =>
          jsonResponse(403, {
            error: {
              status: 'PERMISSION_DENIED',
              message: 'Google Meet REST API has not been used in project 123 before or it is disabled.',
            },
          }),
      }),
    (err) => err instanceof GoogleMeetError && err.code === 'MEET_API_DISABLED',
  )

  await assert.rejects(
    () =>
      createGoogleMeetRoomWithRecovery({ ...baseCreds }, undefined, {
        retryDelaysMs: [0],
        fetchImpl: async () =>
          jsonResponse(403, {
            error: {
              status: 'PERMISSION_DENIED',
              message: 'User account is not permitted to create spaces.',
            },
          }),
      }),
    (err) => err instanceof GoogleMeetError && err.code === 'MEET_PERMISSION_DENIED',
  )

  await assert.rejects(
    () =>
      createGoogleMeetRoomWithRecovery({ ...baseCreds }, undefined, {
        retryDelaysMs: [0],
        fetchImpl: async () =>
          jsonResponse(200, {
            name: 'spaces/bad',
            meetingUri: 'https://phishing.invalid/room',
          }),
      }),
    (err) => err instanceof GoogleMeetError && err.code === 'MEET_INVALID_RESPONSE',
  )
})

test('9a. Bounded retry recovers from transient 429 responses without leaking secrets to logs', async () => {
  const secretClient = 'SUPER_SECRET_CLIENT_VALUE'
  const secretRefresh = 'SUPER_SECRET_REFRESH_TOKEN_VALUE'
  const secretAccess = 'SUPER_SECRET_ACCESS_TOKEN_VALUE'

  const creds = {
    clientId: 'cid-9a',
    clientSecret: secretClient,
    refreshToken: secretRefresh,
    cachedAccessToken: null,
    connectionKey: 'helpamart_meet',
    accountEmail: 'mentor.ops@helpamart.com',
    source: 'db',
  }
  const db = createMockDb([
    {
      key: 'helpamart_meet',
      status: 'connected',
      refresh_token: secretRefresh,
      account_email: 'mentor.ops@helpamart.com',
    },
  ])

  let tokenCalls = 0
  let meetCalls = 0

  await captureConsoleLogs(async (logs) => {
    const space = await createGoogleMeetRoomWithRecovery(creds, db, {
      requestId: 'req-retry-ok',
      retryDelaysMs: [0, 0],
      fetchImpl: async (url) => {
        const target = String(url)
        if (target === 'https://oauth2.googleapis.com/token') {
          tokenCalls++
          if (tokenCalls === 1) return jsonResponse(429, { error: 'rate_limit' })
          return jsonResponse(200, {
            access_token: secretAccess,
            expires_in: 3600,
            scope: MEET_REQUIRED_SCOPE,
          })
        }
        meetCalls++
        if (meetCalls === 1) return jsonResponse(429, {})
        if (meetCalls === 2) return jsonResponse(429, {})
        return jsonResponse(200, {
          name: 'spaces/retry-ok',
          meetingUri: 'https://meet.google.com/mno-pqrs-tuv',
          meetingCode: 'mno-pqrs-tuv',
        })
      },
    })

    assert.equal(tokenCalls, 2)
    assert.equal(meetCalls, 3)
    assert.equal(space.meetingUri, 'https://meet.google.com/mno-pqrs-tuv')

    const joinedLogs = logs.join('\n')
    assert.equal(joinedLogs.includes(secretClient), false)
    assert.equal(joinedLogs.includes(secretRefresh), false)
    assert.equal(joinedLogs.includes(secretAccess), false)
    assert.equal(joinedLogs.includes('mentor.ops@helpamart.com'), false)
  })
})

test('9b. Exhausting retries on persistent 429 or 503 throws MEET_TRANSIENT_FAILURE', async () => {
  const creds = {
    clientId: 'cid-9b',
    clientSecret: 'csec-9b',
    refreshToken: 'refresh-9b',
    cachedAccessToken: null,
    connectionKey: 'helpamart_meet',
    accountEmail: null,
    source: 'env_var',
  }

  await assert.rejects(
    () =>
      getGoogleAccessToken(creds, undefined, {
        retryDelaysMs: [0],
        fetchImpl: async () => jsonResponse(429, { error: 'rate_limit_exceeded' }),
      }),
    (err) => err instanceof GoogleMeetError && err.code === 'MEET_TRANSIENT_FAILURE' && err.retryable === true,
  )

  await assert.rejects(
    () =>
      createGoogleMeetRoomWithRecovery({ ...creds, cachedAccessToken: 'tok-9b' }, undefined, {
        retryDelaysMs: [0],
        fetchImpl: async () => jsonResponse(503, { error: { status: 'UNAVAILABLE', message: 'Temporary' } }),
      }),
    (err) => err instanceof GoogleMeetError && err.code === 'MEET_TRANSIENT_FAILURE' && err.retryable === true,
  )
})

test('10a. resolveMeetRedirectUri uses GOOGLE_MEET_REDIRECT_URI or APP_URL and ignores legacy calendar redirect env var', () => {
  assert.equal(
    resolveMeetRedirectUri({
      GOOGLE_MEET_REDIRECT_URI: 'https://www.helpamart.com/api/admin-meet-callback',
      APP_URL: 'https://ignored.example.com',
      GOOGLE_CALENDAR_REDIRECT_URI: 'https://www.helpamart.com/api/admin-calendar-callback',
    }),
    'https://www.helpamart.com/api/admin-meet-callback',
  )

  assert.equal(
    resolveMeetRedirectUri({
      APP_URL: 'https://www.helpamart.com/',
      GOOGLE_CALENDAR_REDIRECT_URI: 'https://www.helpamart.com/api/admin-calendar-callback',
    }),
    'https://www.helpamart.com/api/admin-meet-callback',
  )

  assert.equal(resolveMeetRedirectUri({}), 'https://www.helpamart.com/api/admin-meet-callback')
})

test('10b. Timezone consistency: Asia/Calcutta and Asia/Kolkata produce identical IST booking slot displays', () => {
  const scheduledUtc = new Date('2026-12-20T12:00:00.000Z')
  const formatOpts = {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }

  const calcutta = new Intl.DateTimeFormat('en-IN', { ...formatOpts, timeZone: 'Asia/Calcutta' }).format(scheduledUtc)
  const kolkata = new Intl.DateTimeFormat('en-IN', { ...formatOpts, timeZone: 'Asia/Kolkata' }).format(scheduledUtc)

  assert.equal(calcutta, kolkata)
  assert.ok(calcutta.toLowerCase().includes('5:30 pm'))
})

import { issueState, validState } from '../api/_meetState.ts'
import { isAdmin } from '../api/_auth.ts'

test('admin authority excludes profile fields and user metadata', () => {
  const user = { id: 'student', user_metadata: { role: 'admin' }, app_metadata: {} }
  assert.equal(isAdmin(user, 'other'), false)
  assert.equal(isAdmin(user, 'student'), false)
  assert.equal(isAdmin({ ...user, app_metadata: { role: 'admin' } }, ''), true)
})

test('Meet callback requires signed unexpired state bound to the initiating browser', () => {
  const now = Date.now()
  const { state, cookie } = issueState('fixture', now)
  assert.ok(validState(state, cookie, 'fixture', now))
  for (const args of [[state, 'other', 'fixture'], [state, cookie, 'rotated'], [state, cookie, undefined],
    [state + 'a', cookie, 'fixture'], [state, cookie, 'fixture', now - 1], [state, cookie, 'fixture', now + 600000]]) {
    assert.equal(validState(...args), false)
  }
})

test('an invalid organizer row cannot be mistaken for a connected grant', async () => {
  const db = createMockDb([{
    key: 'helpamart_meet', status: 'connected', updated_at: new Date().toISOString(),
    refresh_token: { unexpected: true }, account_email: 'fixture@example.invalid',
  }])
  const result = await resolveCentralMeetCredentials(db, {env: {
    GOOGLE_CLIENT_ID: 'fixture', GOOGLE_CLIENT_SECRET: 'fixture',
    GOOGLE_MEET_ORGANIZER_EMAIL: 'fixture@example.invalid',
  }})
  assert.equal(result.ok, false)
  assert.equal(result.code, 'DB_LOOKUP_ERROR')
  assert.equal(db._updates.length, 0)
})

test('malformed OAuth tokens cannot be cached or used to create a room', async () => {
  for (const payload of [{access_token: 42}, {access_token: ' '}, {access_token: 'test', scope: []},
    {access_token: 'test', refresh_token: {}}]) {
    const db = createMockDb()
    let requests = 0
    await assert.rejects(createGoogleMeetRoomWithRecovery({
      clientId: 'fixture', clientSecret: 'fixture', refreshToken: 'fixture', source: 'db',
    }, db, {fetchImpl: async url => {
      requests++
      assert.equal(String(url), 'https://oauth2.googleapis.com/token')
      return jsonResponse(200, payload)
    }}), e => e instanceof GoogleMeetError && e.code === 'MEET_INVALID_RESPONSE')
    assert.equal(requests, 1)
    assert.equal(db._updates.length, 0)
  }
})

test('a truncated successful Meet response retains the uncertain booking claim', async () => {
  let attempts = 0
  await assert.rejects(createGoogleMeetRoomWithRecovery({cachedAccessToken: 'fixture'}, undefined, {
    fetchImpl: async () => {
      attempts++
      return new Response(new ReadableStream({ start(c) { c.error(Error('interrupted')) } }))
    },
  }), e => e instanceof GoogleMeetError && e.uncertainCreation && e.code === 'MEET_INVALID_RESPONSE')
  assert.equal(attempts, 1)
})

test('ambiguous Meet creation failures never replay the POST', async () => {
  for (const status of [0, 503]) {
    let calls = 0
    await assert.rejects(createGoogleMeetRoomWithRecovery({ cachedAccessToken: 'fixture' }, undefined, {
      retryDelaysMs: [0, 0], fetchImpl: async () => {
        calls++
        if (!status) throw Error('connection lost')
        return jsonResponse(status, {})
      },
    }))
    assert.equal(calls, 1)
  }
})
