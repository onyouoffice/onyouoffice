import { describe, expect, it } from 'vitest'
import {
  OpenRouterSignInError,
  buildOpenRouterAuthUrl,
  createPkce,
  exchangeOpenRouterCode,
  readOpenRouterCallback,
  s256Challenge,
  signInWithOpenRouter,
} from '../src/openrouter-oauth'

describe('PKCE helpers', () => {
  it('matches the RFC 7636 appendix B S256 vector', () => {
    expect(s256Challenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    )
  })

  it('creates a 43-char unpadded base64url verifier, its challenge and a distinct state', () => {
    const pkce = createPkce()
    expect(pkce.verifier).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(pkce.challenge).toBe(s256Challenge(pkce.verifier))
    expect(pkce.state).toMatch(/^[A-Za-z0-9_-]{22}$/)
    expect(createPkce().verifier).not.toBe(pkce.verifier)
  })

  it('builds the documented auth URL', () => {
    const url = new URL(
      buildOpenRouterAuthUrl({
        callbackUrl: 'http://localhost:51423/callback',
        challenge: 'c',
        state: 's',
        keyLabel: 'Onyou Office',
      }),
    )
    expect(url.origin + url.pathname).toBe('https://openrouter.ai/auth')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      callback_url: 'http://localhost:51423/callback',
      code_challenge: 'c',
      code_challenge_method: 'S256',
      state: 's',
      key_label: 'Onyou Office',
    })
  })
})

describe('readOpenRouterCallback', () => {
  it('accepts only GET /callback with the expected state', () => {
    expect(readOpenRouterCallback('GET', '/callback?code=abc&state=S1', 'S1')).toEqual({
      kind: 'code',
      code: 'abc',
    })
    expect(readOpenRouterCallback('GET', '/callback?code=abc&state=S2', 'S1')).toEqual({
      kind: 'error',
      code: 'state',
    })
    expect(readOpenRouterCallback('GET', '/callback?code=abc', 'S1')).toEqual({
      kind: 'error',
      code: 'state',
    })
    expect(readOpenRouterCallback('GET', '/callback?error=access_denied', 'S1')).toEqual({
      kind: 'error',
      code: 'denied',
    })
    expect(readOpenRouterCallback('POST', '/callback?code=abc&state=S1', 'S1').kind).toBe('ignore')
    expect(readOpenRouterCallback('GET', '/favicon.ico', 'S1').kind).toBe('ignore')
  })
})

describe('exchangeOpenRouterCode', () => {
  it('posts the code and verifier and returns the key', async () => {
    let sent: unknown
    const fake = (async (_url: RequestInfo | URL, init?: RequestInit) => {
      sent = JSON.parse(String(init?.body))
      expect(init?.redirect).toBe('error')
      return new Response(JSON.stringify({ key: 'sk-or-v1-test' }), { status: 200 })
    }) as typeof fetch
    await expect(
      exchangeOpenRouterCode({ code: 'c', verifier: 'v', fetchImpl: fake }),
    ).resolves.toBe('sk-or-v1-test')
    expect(sent).toEqual({ code: 'c', code_verifier: 'v', code_challenge_method: 'S256' })
  })

  it('rejects a refused exchange without echoing the body', async () => {
    const fake = (async () => new Response('{"error":"bad code"}', { status: 400 })) as typeof fetch
    await expect(
      exchangeOpenRouterCode({ code: 'c', verifier: 'v', fetchImpl: fake }),
    ).rejects.toMatchObject({ code: 'exchange' })
  })
})

/** a stand-in browser: reads the callback URL off the auth URL and calls it on loopback */
function browser(mutate?: (callback: URL, state: string) => void) {
  const seen: { challenge?: string } = {}
  const open = async (authUrl: string) => {
    const url = new URL(authUrl)
    seen.challenge = url.searchParams.get('code_challenge') ?? ''
    const callback = new URL(url.searchParams.get('callback_url')!)
    const state = url.searchParams.get('state')!
    callback.hostname = '127.0.0.1'
    callback.searchParams.set('code', 'the-code')
    callback.searchParams.set('state', state)
    mutate?.(callback, state)
    // the browser fetch runs detached, like a real redirect
    void fetch(callback).catch(() => undefined)
  }
  return { open, seen }
}

describe('signInWithOpenRouter (loopback end to end, fake exchange)', () => {
  it('exchanges the code with the verifier that matches the challenge', async () => {
    const b = browser()
    let verifier = ''
    const exchange = (async (_url: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body))
      verifier = body.code_verifier
      expect(body.code).toBe('the-code')
      return new Response(JSON.stringify({ key: 'sk-or-v1-e2e' }), { status: 200 })
    }) as typeof fetch
    const key = await signInWithOpenRouter({ openExternal: b.open, fetchImpl: exchange })
    expect(key).toBe('sk-or-v1-e2e')
    expect(s256Challenge(verifier)).toBe(b.seen.challenge)
  })

  it('fails on a callback with the wrong state and never exchanges', async () => {
    const b = browser((callback) => callback.searchParams.set('state', 'forged'))
    let exchanged = false
    const exchange = (async () => {
      exchanged = true
      return new Response('{}')
    }) as typeof fetch
    await expect(
      signInWithOpenRouter({ openExternal: b.open, fetchImpl: exchange }),
    ).rejects.toMatchObject({ code: 'state' })
    expect(exchanged).toBe(false)
  })

  it('times out when the browser never comes back, and frees the port', async () => {
    let port = 0
    const open = (authUrl: string) => {
      port = Number(new URL(new URL(authUrl).searchParams.get('callback_url')!).port)
    }
    await expect(signInWithOpenRouter({ openExternal: open, timeoutMs: 50 })).rejects.toMatchObject(
      { code: 'timeout' },
    )
    await expect(fetch(`http://127.0.0.1:${port}/callback`)).rejects.toThrow()
  })

  it('a second sign-in cancels the first', async () => {
    const first = signInWithOpenRouter({ openExternal: () => undefined, timeoutMs: 5000 })
    const b = browser()
    const exchange = (async () =>
      new Response(JSON.stringify({ key: 'sk-or-v1-second' }))) as typeof fetch
    const second = signInWithOpenRouter({ openExternal: b.open, fetchImpl: exchange })
    await expect(first).rejects.toBeInstanceOf(OpenRouterSignInError)
    await expect(first).rejects.toMatchObject({ code: 'cancelled' })
    await expect(second).resolves.toBe('sk-or-v1-second')
  })
})
