import { connect } from 'node:net'
import { describe, expect, it, vi } from 'vitest'
import {
  buildAuthorizationUrl,
  CloudAuthError,
  createPkcePair,
  GOOGLE_DRIVE_FILE_SCOPE,
  GOOGLE_OAUTH_ENDPOINTS,
  GoogleAuth,
  pkceChallenge,
  resolveGoogleClientConfig,
  startLoopbackServer,
  statesMatch,
  type CloudTokenSet,
} from '../../src/cloud-drive'
import { formOf, guardNetwork, json, memoryStore, mockFetch, type RecordedCall } from './helpers'

guardNetwork()

const NOW = 1_800_000_000_000
const CLIENT = { clientId: 'test-client-id', clientSecret: 'test-client-secret' }

function tokens(overrides: Partial<CloudTokenSet> = {}): CloudTokenSet {
  return {
    accessToken: 'access-old',
    refreshToken: 'refresh-old',
    expiresAt: NOW + 3_600_000,
    scope: GOOGLE_DRIVE_FILE_SCOPE,
    tokenType: 'Bearer',
    ...overrides,
  }
}

/** Simulates the browser following Google's redirect back to the loopback URI. */
async function redirectBack(authUrl: string, params: Record<string, string>): Promise<Response> {
  const redirect = new URL(new URL(authUrl).searchParams.get('redirect_uri') as string)
  for (const [k, v] of Object.entries(params)) redirect.searchParams.set(k, v)
  return fetch(redirect.toString())
}

function stateOf(authUrl: string): string {
  return new URL(authUrl).searchParams.get('state') as string
}

describe('PKCE and state', () => {
  it('matches the RFC 7636 S256 test vector', () => {
    expect(pkceChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    )
  })

  it('creates a 43-character verifier with its S256 challenge', () => {
    const pair = createPkcePair()
    expect(pair.verifier).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(pair.method).toBe('S256')
    expect(pair.challenge).toBe(pkceChallenge(pair.verifier))
    expect(createPkcePair().verifier).not.toBe(pair.verifier)
  })

  it('compares states exactly', () => {
    expect(statesMatch('abc', 'abc')).toBe(true)
    expect(statesMatch('abc', 'abd')).toBe(false)
    expect(statesMatch('abc', 'abcd')).toBe(false)
    expect(statesMatch('abc', '')).toBe(false)
    expect(statesMatch('abc', null)).toBe(false)
  })

  it('builds an authorization URL with drive.file, S256 and offline access', () => {
    const url = new URL(
      buildAuthorizationUrl({
        clientId: 'test-client-id',
        redirectUri: 'http://127.0.0.1:5555/oauth2/callback',
        scopes: [GOOGLE_DRIVE_FILE_SCOPE],
        state: 'st',
        codeChallenge: 'ch',
      }),
    )
    expect(url.origin + url.pathname).toBe(GOOGLE_OAUTH_ENDPOINTS.authorization)
    const p = url.searchParams
    expect(p.get('scope')).toBe('https://www.googleapis.com/auth/drive.file')
    expect(p.get('code_challenge_method')).toBe('S256')
    expect(p.get('code_challenge')).toBe('ch')
    expect(p.get('response_type')).toBe('code')
    expect(p.get('access_type')).toBe('offline')
    expect(p.get('state')).toBe('st')
    expect(p.has('client_secret')).toBe(false)
  })
})

describe('resolveGoogleClientConfig', () => {
  it('reads the client from the environment', () => {
    expect(resolveGoogleClientConfig({})).toBeNull()
    expect(resolveGoogleClientConfig({ ONYOU_GOOGLE_OAUTH_CLIENT_ID: ' id ' })).toEqual({
      clientId: 'id',
    })
    expect(
      resolveGoogleClientConfig({
        ONYOU_GOOGLE_OAUTH_CLIENT_ID: 'id',
        ONYOU_GOOGLE_OAUTH_CLIENT_SECRET: 'sec',
      }),
    ).toEqual({ clientId: 'id', clientSecret: 'sec' })
  })

  it('refuses to construct without a client id', () => {
    expect(
      () => new GoogleAuth({ clientId: '', tokenStore: memoryStore(), openBrowser: () => {} }),
    ).toThrow(CloudAuthError)
  })
})

describe('loopback server', () => {
  it('binds 127.0.0.1 on an ephemeral port and ignores other paths', async () => {
    const server = await startLoopbackServer({ expectedState: 'good-state', timeoutMs: 5_000 })
    const uri = new URL(server.redirectUri)
    expect(uri.hostname).toBe('127.0.0.1')
    expect(Number(uri.port)).toBeGreaterThan(0)
    expect(uri.pathname).toBe('/oauth2/callback')

    const stray = await fetch(`${uri.origin}/favicon.ico?code=x&state=good-state`)
    expect(stray.status).toBe(404)
    await stray.text()

    const ok = await fetch(`${server.redirectUri}?code=the-code&state=good-state`)
    expect(ok.status).toBe(200)
    const html = await ok.text()
    expect(html).toContain('Onyou Office')
    expect(html).not.toContain('the-code')
    await expect(server.result).resolves.toBe('the-code')
    await server.close()
  })

  it('answers a malformed request target with 400 and keeps listening', async () => {
    const server = await startLoopbackServer({ expectedState: 'good-state', timeoutMs: 5_000 })
    const { port } = new URL(server.redirectUri)
    const raw = await new Promise<string>((resolve, reject) => {
      const socket = connect(Number(port), '127.0.0.1', () => {
        socket.write(
          'GET http://[bad/oauth2/callback HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n',
        )
      })
      let data = ''
      socket.on('data', (d) => (data += d.toString('latin1')))
      socket.on('end', () => resolve(data))
      socket.on('error', reject)
    })
    expect(raw.startsWith('HTTP/1.1 400')).toBe(true)
    const ok = await fetch(`${server.redirectUri}?code=c2&state=good-state`)
    await ok.text()
    await expect(server.result).resolves.toBe('c2')
    await server.close()
  })

  it('times out and closes', async () => {
    const server = await startLoopbackServer({ expectedState: 's', timeoutMs: 30 })
    await expect(server.result).rejects.toMatchObject({ code: 'timeout' })
    await server.close()
  })

  it('rejects when aborted', async () => {
    const ctrl = new AbortController()
    const server = await startLoopbackServer({ expectedState: 's', signal: ctrl.signal })
    ctrl.abort()
    await expect(server.result).rejects.toMatchObject({ code: 'aborted' })
    await server.close()
  })
})

describe('GoogleAuth.signIn', () => {
  it('completes the PKCE flow and stores the tokens', async () => {
    const store = memoryStore()
    const { fetch: f, calls } = mockFetch(() =>
      json({
        access_token: 'access-new',
        refresh_token: 'refresh-new',
        expires_in: 3600,
        scope: GOOGLE_DRIVE_FILE_SCOPE,
        token_type: 'Bearer',
      }),
    )
    let authUrl = ''
    const auth = new GoogleAuth({
      ...CLIENT,
      tokenStore: store,
      fetch: f,
      now: () => NOW,
      openBrowser: async (url) => {
        authUrl = url
        const res = await redirectBack(url, { code: 'auth-code', state: stateOf(url) })
        expect(res.status).toBe(200)
        await res.text()
      },
    })
    const result = await auth.signIn()

    expect(result).toMatchObject({
      accessToken: 'access-new',
      refreshToken: 'refresh-new',
      expiresAt: NOW + 3_600_000,
    })
    expect(store.peek()).toEqual(result)
    expect(calls).toHaveLength(1)
    expect(calls[0].url).toBe(GOOGLE_OAUTH_ENDPOINTS.token)
    const form = formOf(calls[0].init)
    expect(form.get('grant_type')).toBe('authorization_code')
    expect(form.get('code')).toBe('auth-code')
    expect(form.get('client_id')).toBe('test-client-id')
    expect(form.get('client_secret')).toBe('test-client-secret')
    const p = new URL(authUrl).searchParams
    expect(form.get('redirect_uri')).toBe(p.get('redirect_uri'))
    expect(pkceChallenge(form.get('code_verifier') as string)).toBe(p.get('code_challenge'))
    expect(new URL(p.get('redirect_uri') as string).hostname).toBe('127.0.0.1')
  })

  it('rejects a state mismatch without calling the token endpoint', async () => {
    const store = memoryStore()
    const { fetch: f, calls } = mockFetch(() => json({ access_token: 'never' }))
    let status = 0
    const auth = new GoogleAuth({
      ...CLIENT,
      tokenStore: store,
      fetch: f,
      openBrowser: async (url) => {
        const res = await redirectBack(url, { code: 'auth-code', state: 'forged-state' })
        status = res.status
        await res.text()
      },
    })
    const err = await auth.signIn().catch((e: unknown) => e)
    expect(err).toBeInstanceOf(CloudAuthError)
    expect((err as CloudAuthError).code).toBe('state_mismatch')
    expect(status).toBe(400)
    expect(calls).toHaveLength(0)
    expect(store.saves).toHaveLength(0)
  })

  it('rejects a missing state', async () => {
    const { fetch: f, calls } = mockFetch(() => json({}))
    const auth = new GoogleAuth({
      ...CLIENT,
      tokenStore: memoryStore(),
      fetch: f,
      openBrowser: async (url) => {
        await (await redirectBack(url, { code: 'auth-code' })).text()
      },
    })
    await expect(auth.signIn()).rejects.toMatchObject({ code: 'state_mismatch' })
    expect(calls).toHaveLength(0)
  })

  it('reports a declined consent', async () => {
    const { fetch: f, calls } = mockFetch(() => json({}))
    const auth = new GoogleAuth({
      ...CLIENT,
      tokenStore: memoryStore(),
      fetch: f,
      openBrowser: async (url) => {
        await (await redirectBack(url, { error: 'access_denied', state: stateOf(url) })).text()
      },
    })
    await expect(auth.signIn()).rejects.toMatchObject({ code: 'access_denied' })
    expect(calls).toHaveLength(0)
  })

  it('refuses a grant that drops the requested scope and revokes it', async () => {
    const store = memoryStore()
    const { fetch: f, calls } = mockFetch((url) =>
      url === GOOGLE_OAUTH_ENDPOINTS.revoke
        ? new Response('', { status: 200 })
        : json({
            access_token: 'access-new',
            refresh_token: 'refresh-new',
            expires_in: 3600,
            scope: 'openid',
          }),
    )
    const auth = new GoogleAuth({
      ...CLIENT,
      tokenStore: store,
      fetch: f,
      openBrowser: async (url) => {
        await (await redirectBack(url, { code: 'c', state: stateOf(url) })).text()
      },
    })
    await expect(auth.signIn()).rejects.toMatchObject({ code: 'access_denied' })
    expect(store.saves).toHaveLength(0)
    expect(calls.map((c) => c.url)).toEqual([
      GOOGLE_OAUTH_ENDPOINTS.token,
      GOOGLE_OAUTH_ENDPOINTS.revoke,
    ])
    expect(formOf(calls[1].init).get('token')).toBe('refresh-new')
  })

  it('accepts a grant where Google expands short scope aliases', async () => {
    const store = memoryStore()
    const { fetch: f } = mockFetch(() =>
      json({
        access_token: 'access-new',
        refresh_token: 'refresh-new',
        expires_in: 3600,
        scope: `${GOOGLE_DRIVE_FILE_SCOPE} https://www.googleapis.com/auth/userinfo.email openid`,
      }),
    )
    const auth = new GoogleAuth({
      ...CLIENT,
      scopes: [GOOGLE_DRIVE_FILE_SCOPE, 'email', 'openid'],
      tokenStore: store,
      fetch: f,
      openBrowser: async (url) => {
        expect(new URL(url).searchParams.get('scope')).toBe(
          `${GOOGLE_DRIVE_FILE_SCOPE} email openid`,
        )
        await (await redirectBack(url, { code: 'c', state: stateOf(url) })).text()
      },
    })
    await expect(auth.signIn()).resolves.toMatchObject({ accessToken: 'access-new' })
    expect(store.saves).toHaveLength(1)
  })

  it('keeps the token endpoint body and the code out of errors', async () => {
    const { fetch: f } = mockFetch(() =>
      json({ error: 'invalid_client', error_description: 'secret-detail auth-code' }, 401),
    )
    const auth = new GoogleAuth({
      ...CLIENT,
      tokenStore: memoryStore(),
      fetch: f,
      openBrowser: async (url) => {
        await (await redirectBack(url, { code: 'auth-code', state: stateOf(url) })).text()
      },
    })
    const err = (await auth.signIn().catch((e: unknown) => e)) as CloudAuthError
    expect(err.code).toBe('token_exchange_failed')
    expect(err.message).toContain('invalid_client')
    expect(err.message).not.toContain('secret-detail')
    expect(err.message).not.toContain('auth-code')
  })

  it('closes the listener when opening the browser fails', async () => {
    const auth = new GoogleAuth({
      ...CLIENT,
      tokenStore: memoryStore(),
      fetch: mockFetch(() => json({})).fetch,
      openBrowser: () => {
        throw new Error('no browser')
      },
    })
    await expect(auth.signIn()).rejects.toThrow('no browser')
  })
})

describe('GoogleAuth tokens', () => {
  it('returns a fresh access token without refreshing', async () => {
    const { fetch: f, calls } = mockFetch(() => json({}))
    const auth = new GoogleAuth({
      ...CLIENT,
      tokenStore: memoryStore(tokens()),
      fetch: f,
      now: () => NOW,
      openBrowser: () => {},
    })
    await expect(auth.getAccessToken()).resolves.toBe('access-old')
    expect(calls).toHaveLength(0)
  })

  it('fails when signed out', async () => {
    const auth = new GoogleAuth({
      ...CLIENT,
      tokenStore: memoryStore(),
      fetch: mockFetch(() => json({})).fetch,
      openBrowser: () => {},
    })
    await expect(auth.getAccessToken()).rejects.toMatchObject({ code: 'not_signed_in' })
  })

  it('deduplicates concurrent refreshes into one request', async () => {
    const store = memoryStore(tokens({ expiresAt: NOW + 10_000 }))
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const { fetch: f, calls } = mockFetch(async () => {
      await gate
      return json({ access_token: 'access-new', expires_in: 3600, token_type: 'Bearer' })
    })
    const auth = new GoogleAuth({
      ...CLIENT,
      tokenStore: store,
      fetch: f,
      now: () => NOW,
      openBrowser: () => {},
    })

    const pending = Array.from({ length: 5 }, () => auth.getAccessToken())
    await vi.waitFor(() => expect(calls).toHaveLength(1))
    release()
    expect(await Promise.all(pending)).toEqual(Array(5).fill('access-new'))
    expect(calls).toHaveLength(1)
    const form = formOf(calls[0].init)
    expect(form.get('grant_type')).toBe('refresh_token')
    expect(form.get('refresh_token')).toBe('refresh-old')
    // Google omits refresh_token on refresh; the old one is kept.
    expect(store.peek()).toMatchObject({
      accessToken: 'access-new',
      refreshToken: 'refresh-old',
      expiresAt: NOW + 3_600_000,
    })

    // The next refresh is a new request, not the settled one.
    await auth.getAccessToken({ forceRefresh: true })
    expect(calls).toHaveLength(2)
  })

  it('lets a later caller retry after a failed refresh', async () => {
    let n = 0
    const { fetch: f } = mockFetch(() =>
      ++n === 1
        ? json({ error: 'temporarily_unavailable' }, 503)
        : json({ access_token: 'access-2', expires_in: 3600 }),
    )
    const auth = new GoogleAuth({
      ...CLIENT,
      tokenStore: memoryStore(tokens({ expiresAt: NOW })),
      fetch: f,
      now: () => NOW,
      openBrowser: () => {},
    })
    await expect(auth.getAccessToken()).rejects.toMatchObject({ code: 'token_exchange_failed' })
    await expect(auth.getAccessToken()).resolves.toBe('access-2')
  })

  it('clears the store on invalid_grant', async () => {
    const store = memoryStore(tokens({ expiresAt: NOW }))
    const { fetch: f } = mockFetch(() => json({ error: 'invalid_grant' }, 400))
    const auth = new GoogleAuth({
      ...CLIENT,
      tokenStore: store,
      fetch: f,
      now: () => NOW,
      openBrowser: () => {},
    })
    await expect(auth.getAccessToken()).rejects.toMatchObject({ code: 'reauth_required' })
    expect(store.peek()).toBeNull()
  })

  it('does not resave tokens when sign-out lands during a refresh', async () => {
    const store = memoryStore(tokens({ expiresAt: NOW }))
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const { fetch: f } = mockFetch(async (url) => {
      if (url === GOOGLE_OAUTH_ENDPOINTS.revoke) return new Response('', { status: 200 })
      await gate
      return json({ access_token: 'access-late', expires_in: 3600 })
    })
    const auth = new GoogleAuth({
      ...CLIENT,
      tokenStore: store,
      fetch: f,
      now: () => NOW,
      openBrowser: () => {},
    })
    const refreshing = auth.getAccessToken()
    await vi.waitFor(() => expect(f).toHaveBeenCalledTimes(1))
    await auth.signOut()
    release()
    await expect(refreshing).rejects.toMatchObject({ code: 'not_signed_in' })
    expect(store.peek()).toBeNull()
    expect(store.saves).toHaveLength(0)
  })
})

describe('GoogleAuth.signOut', () => {
  it('drops a sign-in that completes after sign-out and revokes its tokens', async () => {
    const store = memoryStore()
    let releaseToken!: () => void
    const tokenGate = new Promise<void>((r) => (releaseToken = r))
    const { fetch: f, calls } = mockFetch(async (url) => {
      if (url === GOOGLE_OAUTH_ENDPOINTS.revoke) return new Response('', { status: 200 })
      await tokenGate
      return json({
        access_token: 'access-new',
        refresh_token: 'refresh-new',
        expires_in: 3600,
        scope: GOOGLE_DRIVE_FILE_SCOPE,
      })
    })
    const auth = new GoogleAuth({
      ...CLIENT,
      tokenStore: store,
      fetch: f,
      openBrowser: async (url) => {
        await (await redirectBack(url, { code: 'c', state: stateOf(url) })).text()
      },
    })
    const signingIn = auth.signIn()
    await vi.waitFor(() => expect(calls).toHaveLength(1))
    await auth.signOut()
    releaseToken()
    await expect(signingIn).rejects.toMatchObject({ code: 'not_signed_in' })
    expect(store.peek()).toBeNull()
    expect(store.saves).toHaveLength(0)
    const revokes = calls.filter((c: RecordedCall) => c.url === GOOGLE_OAUTH_ENDPOINTS.revoke)
    expect(revokes.map((c) => formOf(c.init).get('token'))).toEqual(['refresh-new'])
  })

  it('serializes a slow refresh save before the sign-out clear', async () => {
    const store = memoryStore(tokens({ expiresAt: NOW }))
    const order: string[] = []
    let releaseSave!: () => void
    const saveGate = new Promise<void>((r) => (releaseSave = r))
    const innerSave = store.save.bind(store)
    const innerClear = store.clear.bind(store)
    store.save = async (t) => {
      order.push('save:start')
      await saveGate
      await innerSave(t)
      order.push('save:end')
    }
    store.clear = async () => {
      order.push('clear')
      await innerClear()
    }
    const { fetch: f } = mockFetch((url) =>
      url === GOOGLE_OAUTH_ENDPOINTS.revoke
        ? new Response('', { status: 200 })
        : json({ access_token: 'access-new', expires_in: 3600 }),
    )
    const auth = new GoogleAuth({
      ...CLIENT,
      tokenStore: store,
      fetch: f,
      now: () => NOW,
      openBrowser: () => {},
    })
    const refreshing = auth.getAccessToken()
    await vi.waitFor(() => expect(order).toEqual(['save:start']))
    const signingOut = auth.signOut()
    releaseSave()
    await refreshing
    await signingOut
    expect(order).toEqual(['save:start', 'save:end', 'clear'])
    expect(store.peek()).toBeNull()
  })

  it('does not resave tokens when a refresh starts while revoke is pending', async () => {
    const store = memoryStore(tokens({ expiresAt: NOW }))
    let releaseRevoke!: () => void
    const revokeGate = new Promise<void>((r) => (releaseRevoke = r))
    const { fetch: f, calls } = mockFetch(async (url) => {
      if (url === GOOGLE_OAUTH_ENDPOINTS.revoke) {
        await revokeGate
        return new Response('', { status: 200 })
      }
      return json({ access_token: 'access-late', expires_in: 3600 })
    })
    const auth = new GoogleAuth({
      ...CLIENT,
      tokenStore: store,
      fetch: f,
      now: () => NOW,
      openBrowser: () => {},
    })
    const signingOut = auth.signOut()
    await vi.waitFor(() => expect(calls).toHaveLength(1))
    await expect(auth.getAccessToken()).rejects.toMatchObject({ code: 'not_signed_in' })
    releaseRevoke()
    await expect(signingOut).resolves.toEqual({ revoked: true })
    expect(store.peek()).toBeNull()
    expect(store.saves).toHaveLength(0)
    expect(calls.map((c) => c.url)).toEqual([GOOGLE_OAUTH_ENDPOINTS.revoke])
  })

  it('revokes the refresh token and clears the store', async () => {
    const store = memoryStore(tokens())
    const { fetch: f, calls } = mockFetch(() => new Response('', { status: 200 }))
    const auth = new GoogleAuth({ ...CLIENT, tokenStore: store, fetch: f, openBrowser: () => {} })
    await expect(auth.signOut()).resolves.toEqual({ revoked: true })
    expect(calls).toHaveLength(1)
    expect(calls[0].url).toBe('https://oauth2.googleapis.com/revoke')
    expect(calls[0].init.method).toBe('POST')
    expect(formOf(calls[0].init).get('token')).toBe('refresh-old')
    expect(store.peek()).toBeNull()
  })

  it('clears the store even when revoke fails', async () => {
    const store = memoryStore(tokens({ refreshToken: undefined }))
    const { fetch: f, calls } = mockFetch(() => {
      throw new Error('offline')
    })
    const auth = new GoogleAuth({ ...CLIENT, tokenStore: store, fetch: f, openBrowser: () => {} })
    await expect(auth.signOut()).resolves.toEqual({ revoked: false })
    expect(formOf(calls[0].init).get('token')).toBe('access-old')
    expect(store.peek()).toBeNull()
  })
})
