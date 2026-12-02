// "Sign in with OpenRouter": OpenRouter's official OAuth PKCE flow
// (https://openrouter.ai/docs/guides/overview/auth/oauth), main process only.
//
// 1. A random verifier, its S256 challenge and a random state are generated.
// 2. A one-shot HTTP listener starts on 127.0.0.1 (and ::1 when available) on
//    an ephemeral port; OpenRouter accepts localhost callbacks on any port.
// 3. The auth page opens in the user's browser; after approval OpenRouter
//    redirects to the callback with `code` and the unchanged `state`.
// 4. The state is checked and the code is exchanged, with the verifier, for a
//    user-controlled API key, which the caller stores like a pasted key.
//
// The key is never logged. The listener closes on success, failure or timeout,
// and only one flow runs at a time: a new sign-in cancels the previous one.
import { createHash, randomBytes } from 'node:crypto'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { PRODUCT_NAME } from '../../i18n/src/product'

export const OPENROUTER_AUTH_URL = 'https://openrouter.ai/auth'
export const OPENROUTER_KEYS_URL = 'https://openrouter.ai/api/v1/auth/keys'
export const OPENROUTER_API_BASE = 'https://openrouter.ai/api/v1'
const CALLBACK_PATH = '/callback'
const DEFAULT_TIMEOUT_MS = 120_000
const EXCHANGE_TIMEOUT_MS = 15_000

export type OpenRouterSignInErrorCode = 'timeout' | 'denied' | 'state' | 'exchange' | 'cancelled'

export class OpenRouterSignInError extends Error {
  constructor(
    readonly code: OpenRouterSignInErrorCode,
    message: string,
  ) {
    super(message)
    this.name = 'OpenRouterSignInError'
  }
}

export function base64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

/** RFC 7636 S256: BASE64URL(SHA256(ASCII(code_verifier))) */
export function s256Challenge(verifier: string): string {
  return base64Url(createHash('sha256').update(verifier, 'ascii').digest())
}

export interface PkcePair {
  verifier: string
  challenge: string
  state: string
}

/** 32 random bytes → a 43-character verifier (within RFC 7636's 43–128), plus a separate state. */
export function createPkce(random: (n: number) => Uint8Array = randomBytes): PkcePair {
  const verifier = base64Url(random(32))
  return { verifier, challenge: s256Challenge(verifier), state: base64Url(random(16)) }
}

export function buildOpenRouterAuthUrl(input: {
  callbackUrl: string
  challenge: string
  state: string
  authUrl?: string
  keyLabel?: string
}): string {
  const url = new URL(input.authUrl ?? OPENROUTER_AUTH_URL)
  url.searchParams.set('callback_url', input.callbackUrl)
  url.searchParams.set('code_challenge', input.challenge)
  url.searchParams.set('code_challenge_method', 'S256')
  url.searchParams.set('state', input.state)
  if (input.keyLabel) url.searchParams.set('key_label', input.keyLabel)
  return url.toString()
}

export type CallbackResult =
  | { kind: 'code'; code: string }
  | { kind: 'ignore' }
  | { kind: 'error'; code: OpenRouterSignInErrorCode }

/** Classify one request to the listener. Only `GET /callback` with the expected state yields a code. */
export function readOpenRouterCallback(
  method: string | undefined,
  rawUrl: string | undefined,
  expectedState: string,
): CallbackResult {
  if (method !== 'GET' || !rawUrl) return { kind: 'ignore' }
  let url: URL
  try {
    url = new URL(rawUrl, 'http://127.0.0.1')
  } catch {
    return { kind: 'ignore' }
  }
  if (url.pathname !== CALLBACK_PATH) return { kind: 'ignore' }
  const state = url.searchParams.get('state')
  const code = url.searchParams.get('code')
  // denial carries no state (per the docs), so it is read before the state check
  if (!code && url.searchParams.has('error')) return { kind: 'error', code: 'denied' }
  if (!state || !timingSafeEqualStr(state, expectedState)) return { kind: 'error', code: 'state' }
  if (!code || code.length > 2048) return { kind: 'error', code: 'denied' }
  return { kind: 'code', code }
}

function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

/** POST the code and verifier; resolves to the new key. */
export async function exchangeOpenRouterCode(input: {
  code: string
  verifier: string
  keysUrl?: string
  fetchImpl?: typeof fetch
}): Promise<string> {
  const doFetch = input.fetchImpl ?? fetch
  let response: Response
  try {
    response = await doFetch(input.keysUrl ?? OPENROUTER_KEYS_URL, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(EXCHANGE_TIMEOUT_MS),
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        code: input.code,
        code_verifier: input.verifier,
        code_challenge_method: 'S256',
      }),
    })
  } catch {
    throw new OpenRouterSignInError('exchange', 'Could not reach OpenRouter to finish signing in.')
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined)
    throw new OpenRouterSignInError(
      'exchange',
      `OpenRouter refused the sign-in (HTTP ${response.status}).`,
    )
  }
  const body = (await response.json().catch(() => null)) as { key?: unknown } | null
  const key = typeof body?.key === 'string' ? body.key.trim() : ''
  if (!key || key.length > 512) {
    throw new OpenRouterSignInError('exchange', 'OpenRouter did not return an API key.')
  }
  return key
}

const PAGE_STYLE =
  'font-family:system-ui,sans-serif;max-width:28rem;margin:4rem auto;padding:0 1rem;line-height:1.5'

function finishPage(res: ServerResponse, status: number, message: string): void {
  res.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
  })
  res.end(
    `<!doctype html><meta charset="utf-8"><title>${PRODUCT_NAME}</title><p style="${PAGE_STYLE}">${message}</p>`,
  )
}

let activeFlow: { cancel: () => void } | null = null

/** Cancel a sign-in that is waiting for the browser (no-op when none is). */
export function cancelOpenRouterSignIn(): void {
  activeFlow?.cancel()
}

/**
 * Run the full sign-in and resolve to the new API key. Rejects with an
 * OpenRouterSignInError ('timeout' after `timeoutMs`, 'denied', 'state' on a
 * mismatched callback, 'exchange', or 'cancelled' when superseded).
 */
export async function signInWithOpenRouter(options: {
  openExternal: (url: string) => Promise<void> | void
  timeoutMs?: number
  authUrl?: string
  keysUrl?: string
  fetchImpl?: typeof fetch
}): Promise<string> {
  activeFlow?.cancel()
  const pkce = createPkce()
  const servers: Server[] = []
  let settle: { resolve: (code: string) => void; reject: (err: Error) => void } | null = null
  const codePromise = new Promise<string>((resolve, reject) => {
    settle = { resolve, reject }
  })
  // settled again in `finally`; nobody may be awaiting it by then
  codePromise.catch(() => undefined)
  let done = false
  const finish = (result: string | Error) => {
    if (done) return
    done = true
    if (typeof result === 'string') settle!.resolve(result)
    else settle!.reject(result)
  }
  const handler = (req: IncomingMessage, res: ServerResponse) => {
    const result = readOpenRouterCallback(req.method, req.url, pkce.state)
    if (result.kind === 'ignore' || done) {
      res.writeHead(404).end()
      return
    }
    if (result.kind === 'code') {
      finishPage(res, 200, `Signed in. You can close this tab and return to ${PRODUCT_NAME}.`)
      finish(result.code)
      return
    }
    finishPage(res, 400, `Sign-in did not complete. Return to ${PRODUCT_NAME} and try again.`)
    finish(
      new OpenRouterSignInError(
        result.code,
        result.code === 'state'
          ? 'The sign-in reply did not match this request.'
          : 'Sign-in was cancelled.',
      ),
    )
  }

  // registered before any await, so a second click always cancels this flow
  const flow = {
    cancel: () => finish(new OpenRouterSignInError('cancelled', 'Sign-in was cancelled.')),
  }
  activeFlow = flow
  const timer = setTimeout(
    () => finish(new OpenRouterSignInError('timeout', 'Sign-in timed out. Try again.')),
    options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  )
  try {
    const primary = createServer(handler)
    servers.push(primary)
    await new Promise<void>((resolve, reject) => {
      primary.once('error', reject)
      primary.listen(0, '127.0.0.1', () => resolve())
    })
    const port = (primary.address() as AddressInfo).port
    // `localhost` may resolve to ::1 first in the browser; listen there too when the stack has IPv6
    const secondary = createServer(handler)
    await new Promise<void>((resolve) => {
      secondary.once('error', () => resolve())
      secondary.listen(port, '::1', () => {
        servers.push(secondary)
        resolve()
      })
    })
    // superseded while the listener was starting: do not open a browser tab for it
    if (done) return await codePromise
    const authUrl = buildOpenRouterAuthUrl({
      callbackUrl: `http://localhost:${port}${CALLBACK_PATH}`,
      challenge: pkce.challenge,
      state: pkce.state,
      keyLabel: PRODUCT_NAME,
      ...(options.authUrl ? { authUrl: options.authUrl } : {}),
    })
    await options.openExternal(authUrl)
    const code = await codePromise
    return await exchangeOpenRouterCode({
      code,
      verifier: pkce.verifier,
      ...(options.keysUrl ? { keysUrl: options.keysUrl } : {}),
      ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
    })
  } finally {
    clearTimeout(timer)
    if (activeFlow === flow) activeFlow = null
    finish(new OpenRouterSignInError('cancelled', 'Sign-in was cancelled.'))
    for (const server of servers) {
      server.closeAllConnections?.()
      server.close()
    }
  }
}
