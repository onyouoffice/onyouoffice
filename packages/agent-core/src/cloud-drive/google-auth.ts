/**
 * Google OAuth 2.0 for installed apps: authorization code flow with PKCE (S256),
 * a one-shot loopback redirect on 127.0.0.1 with an ephemeral port, and a
 * `state` check against CSRF.
 *
 * The default scope is `drive.file` (least privilege: only files the user
 * created with, or opened in, Onyou Office). Client credentials are never part
 * of the source; pass them in, for example from `resolveGoogleClientConfig()`.
 */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { CloudAuthError, type CloudTokenSet, type CloudTokenStore, type FetchLike } from './types'

export const GOOGLE_DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file'
export const DEFAULT_GOOGLE_SCOPES: readonly string[] = [GOOGLE_DRIVE_FILE_SCOPE]

export interface GoogleOAuthEndpoints {
  authorization: string
  token: string
  revoke: string
}

export const GOOGLE_OAUTH_ENDPOINTS: GoogleOAuthEndpoints = {
  authorization: 'https://accounts.google.com/o/oauth2/v2/auth',
  token: 'https://oauth2.googleapis.com/token',
  revoke: 'https://oauth2.googleapis.com/revoke',
}

/** The loopback redirect always binds to the IPv4 literal, never a host name. */
export const LOOPBACK_HOST = '127.0.0.1'
export const DEFAULT_CALLBACK_PATH = '/oauth2/callback'

const DEFAULT_SIGN_IN_TIMEOUT_MS = 5 * 60_000
const DEFAULT_REFRESH_SKEW_MS = 60_000

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

export interface GoogleClientConfig {
  clientId: string
  /** Desktop OAuth clients have a non-confidential secret; optional. */
  clientSecret?: string
}

export const GOOGLE_CLIENT_ID_ENV = 'ONYOU_GOOGLE_OAUTH_CLIENT_ID'
export const GOOGLE_CLIENT_SECRET_ENV = 'ONYOU_GOOGLE_OAUTH_CLIENT_SECRET'

/** Reads the OAuth client from the environment; null when no client id is set. */
export function resolveGoogleClientConfig(
  env: Record<string, string | undefined> = process.env,
): GoogleClientConfig | null {
  const clientId = env[GOOGLE_CLIENT_ID_ENV]?.trim()
  if (!clientId) return null
  const clientSecret = env[GOOGLE_CLIENT_SECRET_ENV]?.trim()
  return clientSecret ? { clientId, clientSecret } : { clientId }
}

// ---------------------------------------------------------------------------
// PKCE and state
// ---------------------------------------------------------------------------

function base64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64url')
}

export interface PkcePair {
  verifier: string
  challenge: string
  method: 'S256'
}

/** RFC 7636 S256 challenge for a verifier. */
export function pkceChallenge(verifier: string): string {
  return base64Url(createHash('sha256').update(verifier, 'ascii').digest())
}

/** 32 random bytes give a 43-character verifier, the RFC 7636 minimum length. */
export function createPkcePair(random: (size: number) => Uint8Array = randomBytes): PkcePair {
  const verifier = base64Url(random(32))
  return { verifier, challenge: pkceChallenge(verifier), method: 'S256' }
}

export function createOAuthState(random: (size: number) => Uint8Array = randomBytes): string {
  return base64Url(random(32))
}

/** Constant-time comparison that does not leak the expected length. */
export function statesMatch(expected: string, received: string | null | undefined): boolean {
  if (typeof received !== 'string' || received.length === 0) return false
  const a = createHash('sha256').update(expected, 'utf8').digest()
  const b = createHash('sha256').update(received, 'utf8').digest()
  return timingSafeEqual(a, b)
}

export interface AuthorizationUrlParams {
  clientId: string
  redirectUri: string
  scopes: readonly string[]
  state: string
  codeChallenge: string
  loginHint?: string
  authorizationEndpoint?: string
}

export function buildAuthorizationUrl(p: AuthorizationUrlParams): string {
  const url = new URL(p.authorizationEndpoint ?? GOOGLE_OAUTH_ENDPOINTS.authorization)
  url.searchParams.set('client_id', p.clientId)
  url.searchParams.set('redirect_uri', p.redirectUri)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('scope', p.scopes.join(' '))
  url.searchParams.set('state', p.state)
  url.searchParams.set('code_challenge', p.codeChallenge)
  url.searchParams.set('code_challenge_method', 'S256')
  // offline + consent so Google returns a refresh token on every sign-in.
  url.searchParams.set('access_type', 'offline')
  url.searchParams.set('prompt', 'consent')
  if (p.loginHint) url.searchParams.set('login_hint', p.loginHint)
  return url.toString()
}

// ---------------------------------------------------------------------------
// Loopback redirect server
// ---------------------------------------------------------------------------

export interface LoopbackServerOptions {
  expectedState: string
  callbackPath?: string
  timeoutMs?: number
  signal?: AbortSignal
}

export interface LoopbackServer {
  /** `http://127.0.0.1:<port><path>` built from the port actually bound. */
  redirectUri: string
  /** Resolves with the authorization code; rejects with a CloudAuthError. */
  result: Promise<string>
  close(): Promise<void>
}

const PAGE_HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  Connection: 'close',
}

/** Static pages: nothing from the request is ever reflected back. */
function page(title: string, message: string): string {
  return (
    '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">' +
    `<title>Onyou Office</title></head><body style="font-family:system-ui,sans-serif;padding:48px">` +
    `<h1>${title}</h1><p>${message}</p></body></html>`
  )
}

const SUCCESS_PAGE = page(
  'Signed in to Google Drive',
  'You can close this window and return to Onyou Office.',
)
const FAILURE_PAGE = page('Sign-in did not complete', 'Return to Onyou Office and try again.')

/**
 * Starts a one-shot HTTP listener on 127.0.0.1 with an OS-assigned port. It
 * accepts a single GET on the callback path, settles once, then shuts down.
 */
export async function startLoopbackServer(opts: LoopbackServerOptions): Promise<LoopbackServer> {
  const callbackPath = opts.callbackPath ?? DEFAULT_CALLBACK_PATH
  const timeoutMs = opts.timeoutMs ?? DEFAULT_SIGN_IN_TIMEOUT_MS

  if (opts.signal?.aborted) throw new CloudAuthError('aborted', 'Google sign-in was cancelled')

  let settled = false
  let resolveCode!: (code: string) => void
  let rejectCode!: (err: CloudAuthError) => void
  const result = new Promise<string>((resolve, reject) => {
    resolveCode = resolve
    rejectCode = reject
  })
  // The caller may attach its handler later (after opening the browser).
  result.catch(() => {})

  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    let reqUrl: URL
    try {
      reqUrl = new URL(req.url ?? '/', `http://${LOOPBACK_HOST}`)
    } catch {
      // A malformed request target must never throw into the main process.
      res.writeHead(400, PAGE_HEADERS).end(FAILURE_PAGE)
      return
    }
    if (req.method !== 'GET' || reqUrl.pathname !== callbackPath || settled) {
      res.writeHead(404, PAGE_HEADERS).end(FAILURE_PAGE)
      return
    }
    const params = reqUrl.searchParams
    let outcome: { ok: true; code: string } | { ok: false; error: CloudAuthError }
    if (!statesMatch(opts.expectedState, params.get('state'))) {
      outcome = {
        ok: false,
        error: new CloudAuthError('state_mismatch', 'OAuth state did not match; sign-in rejected'),
      }
    } else if (params.get('error')) {
      const reason =
        params.get('error') === 'access_denied' ? 'access_denied' : 'token_exchange_failed'
      outcome = {
        ok: false,
        error: new CloudAuthError(
          reason,
          reason === 'access_denied'
            ? 'Google sign-in was declined'
            : 'Google returned an authorization error',
        ),
      }
    } else {
      const code = params.get('code')
      outcome = code
        ? { ok: true, code }
        : {
            ok: false,
            error: new CloudAuthError(
              'missing_code',
              'Google did not return an authorization code',
            ),
          }
    }
    res.on('finish', () => void close())
    res
      .writeHead(outcome.ok ? 200 : 400, PAGE_HEADERS)
      .end(outcome.ok ? SUCCESS_PAGE : FAILURE_PAGE)
    if (outcome.ok) settle(() => resolveCode(outcome.code))
    else settle(() => rejectCode(outcome.error))
  })

  const onAbort = () => {
    settle(() => rejectCode(new CloudAuthError('aborted', 'Google sign-in was cancelled')))
    void close()
  }

  function settle(fn: () => void): void {
    if (settled) return
    settled = true
    if (timer) clearTimeout(timer)
    opts.signal?.removeEventListener('abort', onAbort)
    fn()
  }

  let closing: Promise<void> | undefined
  function close(): Promise<void> {
    if (!closing) {
      closing = new Promise<void>((resolve) => {
        server.close(() => resolve())
        server.closeAllConnections()
      })
      settle(() => rejectCode(new CloudAuthError('aborted', 'Google sign-in listener closed')))
    }
    return closing
  }

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen({ host: LOOPBACK_HOST, port: 0, exclusive: true }, () => {
      server.off('error', reject)
      resolve()
    })
  })

  const timer = setTimeout(() => {
    settle(() => rejectCode(new CloudAuthError('timeout', 'Google sign-in timed out')))
    void close()
  }, timeoutMs)
  timer.unref?.()
  opts.signal?.addEventListener('abort', onAbort, { once: true })

  const { port } = server.address() as AddressInfo
  return { redirectUri: `http://${LOOPBACK_HOST}:${port}${callbackPath}`, result, close }
}

// ---------------------------------------------------------------------------
// Token endpoint
// ---------------------------------------------------------------------------

interface TokenResponse {
  access_token?: string
  expires_in?: number
  refresh_token?: string
  scope?: string
  token_type?: string
  error?: string
}

/** OAuth error codes are short ASCII identifiers; anything else is dropped. */
function safeErrorCode(value: unknown): string | null {
  return typeof value === 'string' && /^[a-z_]{1,64}$/.test(value) ? value : null
}

async function postForm(
  fetchImpl: FetchLike,
  url: string,
  form: Record<string, string>,
): Promise<Response> {
  return fetchImpl(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams(form).toString(),
  })
}

async function readTokenResponse(
  res: Response,
): Promise<{ ok: true; body: TokenResponse } | { ok: false; code: string | null }> {
  let body: TokenResponse
  try {
    body = (await res.json()) as TokenResponse
  } catch {
    body = {}
  }
  if (!res.ok || !body.access_token) return { ok: false, code: safeErrorCode(body.error) }
  return { ok: true, body }
}

function toTokenSet(
  body: TokenResponse,
  now: number,
  previous?: CloudTokenSet | null,
): CloudTokenSet {
  const expiresIn =
    typeof body.expires_in === 'number' && body.expires_in > 0 ? body.expires_in : 3600
  const refreshToken = body.refresh_token ?? previous?.refreshToken
  return {
    accessToken: body.access_token as string,
    ...(refreshToken ? { refreshToken } : {}),
    expiresAt: now + expiresIn * 1000,
    scope: body.scope ?? previous?.scope ?? '',
    tokenType: body.token_type ?? 'Bearer',
  }
}

// ---------------------------------------------------------------------------
// Session
// ---------------------------------------------------------------------------

export interface GoogleAuthConfig extends GoogleClientConfig {
  tokenStore: CloudTokenStore
  /** Opens the system browser on the authorization URL. */
  openBrowser: (url: string) => void | Promise<void>
  scopes?: readonly string[]
  fetch?: FetchLike
  now?: () => number
  signInTimeoutMs?: number
  /** Refresh this long before the access token expires. */
  refreshSkewMs?: number
  endpoints?: Partial<GoogleOAuthEndpoints>
  callbackPath?: string
}

export interface SignInOptions {
  signal?: AbortSignal
  loginHint?: string
}

export class GoogleAuth {
  private readonly cfg: GoogleAuthConfig
  private readonly fetchImpl: FetchLike
  private readonly now: () => number
  private readonly endpoints: GoogleOAuthEndpoints
  readonly scopes: readonly string[]
  private refreshing: Promise<CloudTokenSet> | null = null
  /** Bumped by sign-in and sign-out so a late refresh never resurrects old tokens. */
  private generation = 0
  /** Every store write runs on this queue, one at a time. */
  private writes: Promise<void> = Promise.resolve()

  constructor(cfg: GoogleAuthConfig) {
    if (!cfg.clientId?.trim())
      throw new CloudAuthError('config', 'Google OAuth client id is not configured')
    this.cfg = cfg
    this.fetchImpl = cfg.fetch ?? ((input, init) => fetch(input, init))
    this.now = cfg.now ?? Date.now
    this.endpoints = { ...GOOGLE_OAUTH_ENDPOINTS, ...cfg.endpoints }
    this.scopes = cfg.scopes && cfg.scopes.length > 0 ? [...cfg.scopes] : DEFAULT_GOOGLE_SCOPES
  }

  /**
   * Runs a store write after all earlier ones. `generation` is checked inside
   * the serialized step, so a write started before a sign-out (or a newer
   * sign-in) is dropped instead of restoring tokens. Returns false when dropped.
   */
  private writeStore(generation: number | null, write: () => Promise<void>): Promise<boolean> {
    const run = this.writes.then(async () => {
      if (generation !== null && generation !== this.generation) return false
      await write()
      return true
    })
    this.writes = run.then(
      () => undefined,
      () => undefined,
    )
    return run
  }

  private clientForm(): Record<string, string> {
    const form: Record<string, string> = { client_id: this.cfg.clientId }
    if (this.cfg.clientSecret) form.client_secret = this.cfg.clientSecret
    return form
  }

  /** Runs the browser flow and stores the resulting tokens. */
  async signIn(opts: SignInOptions = {}): Promise<CloudTokenSet> {
    const generation = this.generation
    const pkce = createPkcePair()
    const state = createOAuthState()
    const server = await startLoopbackServer({
      expectedState: state,
      callbackPath: this.cfg.callbackPath,
      timeoutMs: this.cfg.signInTimeoutMs,
      signal: opts.signal,
    })
    let code: string
    try {
      const url = buildAuthorizationUrl({
        clientId: this.cfg.clientId,
        redirectUri: server.redirectUri,
        scopes: this.scopes,
        state,
        codeChallenge: pkce.challenge,
        loginHint: opts.loginHint,
        authorizationEndpoint: this.endpoints.authorization,
      })
      await this.cfg.openBrowser(url)
      code = await server.result
    } finally {
      await server.close()
    }

    const res = await postForm(this.fetchImpl, this.endpoints.token, {
      ...this.clientForm(),
      grant_type: 'authorization_code',
      code,
      code_verifier: pkce.verifier,
      redirect_uri: server.redirectUri,
    })
    const parsed = await readTokenResponse(res)
    if (!parsed.ok) {
      throw new CloudAuthError(
        'token_exchange_failed',
        `Google token exchange failed${parsed.code ? ` (${parsed.code})` : ` (HTTP ${res.status})`}`,
      )
    }
    const tokens = toTokenSet(parsed.body, this.now())

    // Granular consent lets the user untick scopes; refuse a partial grant.
    if (parsed.body.scope !== undefined) {
      // Only full scope URLs are compared: Google may expand short aliases
      // (email, profile) into a different form in the response.
      const granted = new Set(tokens.scope.split(/\s+/).filter(Boolean))
      const required = this.scopes.filter((s) => s.startsWith('https://'))
      if (!required.every((s) => granted.has(s))) {
        await this.revokeToken(tokens.refreshToken ?? tokens.accessToken)
        throw new CloudAuthError('access_denied', 'The Google Drive permission was not granted')
      }
    }

    const saved = await this.writeStore(generation, async () => {
      this.generation++
      this.refreshing = null
      await this.cfg.tokenStore.save(tokens)
    })
    if (!saved) {
      // Signed out (or signed in again) while this flow was running.
      await this.revokeToken(tokens.refreshToken ?? tokens.accessToken)
      throw new CloudAuthError('not_signed_in', 'Google sign-in was superseded')
    }
    return tokens
  }

  /** True when the store holds tokens (they may still need a refresh). */
  async isSignedIn(): Promise<boolean> {
    return (await this.cfg.tokenStore.load()) !== null
  }

  /** A valid access token, refreshing first when it is close to expiry. */
  async getAccessToken(opts: { forceRefresh?: boolean } = {}): Promise<string> {
    const tokens = await this.cfg.tokenStore.load()
    if (!tokens) throw new CloudAuthError('not_signed_in', 'Not signed in to Google Drive')
    const skew = this.cfg.refreshSkewMs ?? DEFAULT_REFRESH_SKEW_MS
    if (!opts.forceRefresh && tokens.expiresAt - skew > this.now()) return tokens.accessToken
    return (await this.refresh()).accessToken
  }

  /** Refreshes the access token; concurrent callers share one request. */
  refresh(): Promise<CloudTokenSet> {
    if (!this.refreshing) {
      const run = this.doRefresh(this.generation)
      this.refreshing = run
      void run
        .finally(() => {
          if (this.refreshing === run) this.refreshing = null
        })
        .catch(() => {})
    }
    return this.refreshing
  }

  private async doRefresh(generation: number): Promise<CloudTokenSet> {
    const current = await this.cfg.tokenStore.load()
    if (!current) throw new CloudAuthError('not_signed_in', 'Not signed in to Google Drive')
    if (!current.refreshToken) {
      await this.writeStore(generation, () => this.cfg.tokenStore.clear())
      throw new CloudAuthError('reauth_required', 'Google Drive session expired; sign in again')
    }
    const res = await postForm(this.fetchImpl, this.endpoints.token, {
      ...this.clientForm(),
      grant_type: 'refresh_token',
      refresh_token: current.refreshToken,
    })
    const parsed = await readTokenResponse(res)
    if (generation !== this.generation) {
      throw new CloudAuthError('not_signed_in', 'Google Drive session changed during refresh')
    }
    if (!parsed.ok) {
      // invalid_grant = refresh token revoked or expired; other errors keep the session.
      if (parsed.code === 'invalid_grant') {
        await this.writeStore(generation, () => this.cfg.tokenStore.clear())
        throw new CloudAuthError('reauth_required', 'Google Drive session expired; sign in again')
      }
      throw new CloudAuthError(
        'token_exchange_failed',
        `Google token refresh failed${parsed.code ? ` (${parsed.code})` : ` (HTTP ${res.status})`}`,
      )
    }
    const next = toTokenSet(parsed.body, this.now(), current)
    const saved = await this.writeStore(generation, () => this.cfg.tokenStore.save(next))
    if (!saved)
      throw new CloudAuthError('not_signed_in', 'Google Drive session changed during refresh')
    return next
  }

  private async revokeToken(token: string): Promise<boolean> {
    try {
      const res = await postForm(this.fetchImpl, this.endpoints.revoke, { token })
      return res.ok
    } catch {
      return false
    }
  }

  /**
   * Revokes the grant at Google (refresh token preferred, since revoking it
   * also ends its access tokens) and clears the store even if revoke fails.
   */
  async signOut(): Promise<{ revoked: boolean }> {
    // Bumping first makes every queued or in-flight save from an earlier
    // sign-in or refresh drop itself when its serialized step runs.
    this.generation++
    this.refreshing = null
    let token: string | undefined
    await this.writeStore(null, async () => {
      try {
        const tokens = await this.cfg.tokenStore.load()
        token = tokens?.refreshToken ?? tokens?.accessToken
      } finally {
        // Clear before the network call so nothing can save tokens back.
        await this.cfg.tokenStore.clear()
      }
    })
    const revoked = token ? await this.revokeToken(token) : false
    return { revoked }
  }
}
