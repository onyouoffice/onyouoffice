import { randomBytes } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import type {
  OAuthClientProvider,
  OAuthDiscoveryState,
} from '@modelcontextprotocol/sdk/client/auth.js'
import type { FetchLike } from '@modelcontextprotocol/sdk/shared/transport.js'
import type {
  OAuthClientInformationMixed,
  OAuthClientMetadata,
  OAuthTokens,
} from '@modelcontextprotocol/sdk/shared/auth.js'
import { ConnectionError } from './errors'
import { checkIssuer, sameIssuer, unsafeSignIn, watchIssSupport, type SignInIssuer } from './issuer'
import type { SecretStore } from './secrets'

/**
 * Browser sign-in for a remote connection, through the MCP SDK's own OAuth
 * client (discovery, dynamic client registration, PKCE S256, refresh). This
 * file supplies storage and the return to 127.0.0.1, the way the SDK's example
 * desktop client does, and holds each sign-in to the issuer it started with
 * (issuer.ts).
 */

export const SIGN_IN_TIMEOUT_MS = 5 * 60 * 1000

export class SignInRequiredError extends Error {
  constructor() {
    super('Sign-in required')
  }
}

export interface LoopbackReceiver {
  redirectUrl: string
  state: string
  /** hold this sign-in to one issuer, before the browser opens; a second, different one throws */
  bind(issuer: SignInIssuer): void
  /** the authorization code once the browser comes back */
  code: Promise<string>
  /** stop waiting: the user cancelled */
  cancel(): void
  close(): void
}

/** A one-shot receiver on 127.0.0.1 that takes `?code=&state=` at /callback */
export async function startLoopbackReceiver(
  page: (ok: boolean) => string,
): Promise<LoopbackReceiver> {
  const state = randomBytes(16).toString('hex')
  let resolveCode!: (code: string) => void
  let rejectCode!: (error: Error) => void
  const code = new Promise<string>((resolve, reject) => {
    resolveCode = resolve
    rejectCode = reject
  })
  code.catch(() => undefined)
  let bound: SignInIssuer | undefined
  /** RFC 9207: `iss` must be the issuer's, and be there when the issuer says it sends it */
  const fromIssuer = (iss: string[]) =>
    !!bound &&
    (iss.length ? iss.length === 1 && sameIssuer(iss[0]!, bound.issuer) : !bound.issRequired)
  const server: Server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    if (url.pathname !== '/callback') {
      res.writeHead(404).end()
      return
    }
    // only the browser this sign-in opened knows the state: anything else on this
    // computer that finds the port can neither finish nor end the sign-in
    if (url.searchParams.get('state') !== state) {
      res.writeHead(400).end()
      return
    }
    const genuine = fromIssuer(url.searchParams.getAll('iss'))
    const answer = genuine ? url.searchParams.get('code') : null
    res.writeHead(answer ? 200 : 400, {
      'Content-Type': 'text/html; charset=utf-8',
      Connection: 'close',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
    })
    res.end(page(!!answer))
    if (answer) resolveCode(answer)
    else if (!genuine) rejectCode(unsafeSignIn('The answer came from another issuer.'))
    else rejectCode(new ConnectionError('sign-in', 'Sign-in was not completed.'))
  })
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen({ port: 0, host: '127.0.0.1' }, resolve)
  })
  const address = server.address()
  const port = typeof address === 'object' && address ? address.port : 0
  const timer = setTimeout(
    () => rejectCode(new ConnectionError('sign-in', 'Sign-in timed out.')),
    SIGN_IN_TIMEOUT_MS,
  )
  return {
    redirectUrl: `http://127.0.0.1:${port}/callback`,
    state,
    bind(issuer) {
      if (bound && JSON.stringify(bound) !== JSON.stringify(issuer)) {
        throw unsafeSignIn('The server changed its sign-in service during the sign-in.')
      }
      bound = issuer
    },
    code,
    cancel: () => rejectCode(new ConnectionError('cancelled', 'Cancelled.')),
    close() {
      clearTimeout(timer)
      server.close()
      // the page on its way to the browser still arrives; idle sockets go now
      server.closeIdleConnections()
    },
  }
}

export interface ProviderOptions {
  id: string
  secrets: SecretStore
  clientName: string
  /** the fetch the SDK's discovery uses, for the issuer checks */
  fetch: FetchLike
  /** present only for a sign-in the user started; a turn never opens the browser */
  interactive?: { receiver: LoopbackReceiver; open(url: string): Promise<void> }
}

export function createOAuthProvider(options: ProviderOptions): {
  provider: OAuthClientProvider
  /** give the SDK's transport this fetch */
  fetch: FetchLike
} {
  const { id, secrets, interactive } = options
  const watched = watchIssSupport(options.fetch)
  let discovered: OAuthDiscoveryState | undefined
  const redirectUrl = interactive?.receiver.redirectUrl ?? 'http://127.0.0.1/callback'
  const provider: OAuthClientProvider = {
    // the SDK saves what it discovered before it registers, signs in or refreshes: a throw
    // here stops all of them. Handing it back keeps the token request on the same endpoints.
    saveDiscoveryState: async (state) => {
      const issuer = await checkIssuer(state, watched)
      interactive?.receiver.bind(issuer)
      discovered = state
    },
    discoveryState: () => discovered,
    get redirectUrl() {
      return redirectUrl
    },
    get clientMetadata(): OAuthClientMetadata {
      return {
        client_name: options.clientName,
        redirect_uris: [redirectUrl],
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none',
      }
    },
    state: () => interactive?.receiver.state ?? randomBytes(16).toString('hex'),
    clientInformation: () => {
      const stored = secrets.get(id)
      // outside a sign-in the user started, never register a client or start a new sign-in:
      // only a stored sign-in may be used (and refreshed)
      if (!interactive && !stored.tokens) throw new SignInRequiredError()
      return stored.client
    },
    saveClientInformation: (client: OAuthClientInformationMixed) => secrets.set(id, { client }),
    tokens: () => secrets.get(id).tokens,
    saveTokens: (tokens: OAuthTokens) => secrets.set(id, { tokens }),
    redirectToAuthorization: async (url: URL) => {
      if (!interactive) throw new SignInRequiredError()
      if (url.protocol !== 'https:') {
        throw new ConnectionError('sign-in', 'The sign-in page is not on a secure address.')
      }
      await interactive.open(url.toString())
    },
    saveCodeVerifier: (codeVerifier: string) => secrets.set(id, { codeVerifier }),
    codeVerifier: () => {
      const verifier = secrets.get(id).codeVerifier
      if (!verifier) throw new Error('No sign-in in progress.')
      return verifier
    },
    invalidateCredentials: (scope) => {
      if (scope === 'all') secrets.clear(id, ['tokens', 'client', 'codeVerifier'])
      else if (scope === 'client') secrets.clear(id, ['client'])
      else if (scope === 'tokens') secrets.clear(id, ['tokens'])
      else if (scope === 'verifier') secrets.clear(id, ['codeVerifier'])
    },
  }
  return { provider, fetch: watched.fetch }
}
