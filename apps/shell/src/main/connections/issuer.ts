import {
  discoverAuthorizationServerMetadata,
  type OAuthDiscoveryState,
} from '@modelcontextprotocol/sdk/client/auth.js'
import type { FetchLike } from '@modelcontextprotocol/sdk/shared/transport.js'
import { parse } from 'tldts'
import { ConnectionError } from './errors'

/**
 * Which authorization server a sign-in belongs to. An MCP server names its own
 * authorization server, so a hostile one can pair a real service's login page
 * with a token endpoint of its own and be handed the code and the PKCE verifier
 * (a mix-up attack). The SDK compares none of this; the checks are here:
 *
 * - the metadata must name the issuer it was read from (RFC 8414, 3.3)
 * - a login page and a token endpoint on different origins are accepted only
 *   when they and the issuer are one site (www.example.com, api.example.com), or
 *   when the origin of the login page itself names that token endpoint
 * - the browser must come back with that issuer (RFC 9207), see oauth.ts
 */

export interface SignInIssuer {
  issuer: string
  /** the server says it always sends `iss`: a return without it is refused */
  issRequired: boolean
  authorizationEndpoint: string
  tokenEndpoint: string
}

export const unsafeSignIn = (message: string) => new ConnectionError('sign-in-unsafe', message)

/** Equal as written; only the lone `/` a bare origin may end with is ignored */
export function sameIssuer(a: string, b: string): boolean {
  const bare = (value: string) => value.replace(/^(https?:\/\/[^/?#]+)\/$/i, '$1')
  return bare(a) === bare(b)
}

/**
 * One registrable domain under a listed public suffix. Private suffixes count, so
 * two tenants of github.io or workers.dev are two sites; an IP address, a
 * single-label host and an unlisted suffix belong to no site at all.
 */
export function sameSite(urls: readonly URL[]): boolean {
  const sites = urls.map(({ hostname }) => {
    const host = parse(hostname, { allowPrivateDomains: true })
    return host.isIp || !(host.isIcann || host.isPrivate) ? null : host.domain
  })
  return !!sites[0] && sites.every((site) => site === sites[0])
}

/**
 * The SDK drops `authorization_response_iss_parameter_supported` from OpenID
 * metadata, so it is read from the documents as they pass.
 */
export function watchIssSupport(base: FetchLike): { fetch: FetchLike; issuers: Set<string> } {
  const issuers = new Set<string>()
  return {
    issuers,
    fetch: async (input, init) => {
      const response = await base(input, init)
      const { pathname } = new URL(input instanceof URL ? input.href : String(input))
      if (
        response.ok &&
        /\/\.well-known\/(oauth-authorization-server|openid-configuration)/.test(pathname)
      ) {
        const text = await response.text()
        try {
          const doc = JSON.parse(text) as Record<string, unknown> | null
          if (
            doc?.authorization_response_iss_parameter_supported === true &&
            typeof doc.issuer === 'string'
          )
            issuers.add(doc.issuer)
        } catch {
          // not JSON: the SDK reports it
        }
        return new Response(text, { status: response.status, headers: response.headers })
      }
      return response
    },
  }
}

/** The issuer a discovery result stands for; throws when its parts do not belong together */
export async function checkIssuer(
  state: OAuthDiscoveryState,
  watched: { fetch: FetchLike; issuers: ReadonlySet<string> },
): Promise<SignInIssuer> {
  const metadata = state.authorizationServerMetadata
  if (!metadata) {
    // no metadata: the SDK uses /authorize and /token of the authorization server itself
    return {
      issuer: state.authorizationServerUrl,
      issRequired: false,
      authorizationEndpoint: new URL('/authorize', state.authorizationServerUrl).href,
      tokenEndpoint: new URL('/token', state.authorizationServerUrl).href,
    }
  }
  if (!sameIssuer(metadata.issuer, state.authorizationServerUrl)) {
    throw unsafeSignIn('The sign-in metadata names another issuer.')
  }
  const authorization = new URL(metadata.authorization_endpoint)
  const token = new URL(metadata.token_endpoint)
  const issuer = new URL(metadata.issuer)
  if (
    authorization.origin !== token.origin &&
    authorization.origin !== issuer.origin &&
    !sameSite([authorization, token, issuer])
  ) {
    // the login page belongs to someone else: only its own origin can vouch for the token endpoint
    const own = await discoverAuthorizationServerMetadata(authorization.origin, {
      fetchFn: watched.fetch,
    }).catch(() => undefined)
    if (
      !own ||
      !sameIssuer(own.issuer, authorization.origin) ||
      new URL(own.authorization_endpoint).href !== authorization.href ||
      new URL(own.token_endpoint).href !== token.href
    ) {
      throw unsafeSignIn('The login page and the token endpoint belong to different services.')
    }
  }
  return {
    issuer: metadata.issuer,
    issRequired: watched.issuers.has(metadata.issuer),
    authorizationEndpoint: authorization.href,
    tokenEndpoint: token.href,
  }
}
