import * as http from 'node:http'
import * as https from 'node:https'
import type { LookupFunction } from 'node:net'
import { Readable, Transform, type TransformCallback } from 'node:stream'
import * as zlib from 'node:zlib'
import {
  checkUrlSyntax,
  defaultLookup,
  hostOf,
  isIpLiteral,
  isPublicAddress,
  UrlBlockedError,
  type LookupFn,
  type ResolvedAddress,
} from '@genoffice/agent-core/web-read/node'
import type { FetchLike } from '@modelcontextprotocol/sdk/shared/transport.js'
import { ConnectionError } from './errors'

/**
 * The only way a connection reaches the network: https to public addresses.
 * Every request (the MCP endpoint, OAuth discovery, registration and tokens)
 * is checked, and its socket is pinned to the addresses that were checked, so
 * a host cannot answer the check with a public address and then connect to a
 * private one. A redirect to another origin is refused; one within the origin
 * is handed back for the SDK to follow, which comes through here again.
 */

/** Most decoded bytes read from one response */
export const MAX_RESPONSE_BYTES = 8 * 1024 * 1024
/** Longest wait for response headers (a tool may answer only when it is done) */
export const HEADERS_TIMEOUT_MS = 130_000

const REDIRECTS: ReadonlySet<number> = new Set([301, 302, 303, 307, 308])
const NO_BODY: ReadonlySet<number> = new Set([204, 205, 304])

export interface GuardedFetchOptions {
  lookup?: LookupFn
  maxBytes?: number
  headersTimeoutMs?: number
  /**
   * Unpackaged test builds only (see test-origin.ts): one exact http loopback
   * origin that may be reached.
   */
  testOrigin?: string
  /** test seam: the node request function */
  request?: typeof https.request
}

/** What is wrong with an address before any lookup; null when nothing is */
export function addressProblem(url: URL): 'url' | 'private' | null {
  if (url.protocol !== 'https:') return 'url'
  try {
    checkUrlSyntax(url)
    return null
  } catch (error) {
    const reason = error instanceof UrlBlockedError ? error.reason : ''
    return reason === 'private_address' || reason === 'host' ? 'private' : 'url'
  }
}

async function publicAddresses(url: URL, lookup: LookupFn): Promise<ResolvedAddress[]> {
  const problem = addressProblem(url)
  if (problem) {
    throw new ConnectionError(
      problem,
      problem === 'url'
        ? 'Only https addresses on the usual web ports can be connected.'
        : 'The address leads to a private network.',
    )
  }
  const host = hostOf(url)
  if (isIpLiteral(host)) return [{ address: host, family: host.includes(':') ? 6 : 4 }]
  let found: ResolvedAddress[]
  try {
    found = await lookup(host)
  } catch {
    found = []
  }
  if (!found.length) throw new ConnectionError('unreachable', `Could not find ${host}.`, host)
  if (found.some((a) => !isPublicAddress(a.address))) {
    throw new ConnectionError('private', `${host} leads to a private network.`, host)
  }
  return found
}

/** node's lookup hook answering with the checked addresses only */
function pinnedLookup(addresses: ResolvedAddress[]): LookupFunction {
  return ((
    _host: string,
    options: { all?: boolean } | number | undefined,
    callback: (...args: unknown[]) => void,
  ) => {
    if (typeof options === 'object' && options?.all) callback(null, addresses)
    else callback(null, addresses[0]!.address, addresses[0]!.family)
  }) as unknown as LookupFunction
}

function decoderFor(encoding: string): Transform | null {
  switch (encoding) {
    case '':
    case 'identity':
      return null
    case 'gzip':
    case 'x-gzip':
      return zlib.createGunzip()
    case 'deflate':
      return zlib.createInflate()
    case 'br':
      return zlib.createBrotliDecompress()
    default:
      throw new ConnectionError('server', `Unsupported content encoding: ${encoding.slice(0, 20)}`)
  }
}

class ByteLimit extends Transform {
  private seen = 0
  constructor(private readonly max: number) {
    super()
  }
  override _transform(chunk: Buffer, _encoding: BufferEncoding, done: TransformCallback): void {
    this.seen += chunk.length
    if (this.seen > this.max) {
      done(new ConnectionError('server', 'The server sent more data than this app accepts.'))
      return
    }
    done(null, chunk)
  }
}

function bodyText(body: RequestInit['body']): string | undefined {
  if (body === undefined || body === null) return undefined
  if (typeof body === 'string') return body
  if (body instanceof URLSearchParams) return body.toString()
  throw new ConnectionError('server', 'Unsupported request body.')
}

export function createGuardedFetch(options: GuardedFetchOptions = {}): FetchLike {
  const lookup = options.lookup ?? defaultLookup
  const maxBytes = options.maxBytes ?? MAX_RESPONSE_BYTES
  const headersTimeoutMs = options.headersTimeoutMs ?? HEADERS_TIMEOUT_MS

  return async (input, init) => {
    const url = new URL(input instanceof URL ? input.href : String(input))
    const signal = init?.signal ?? undefined
    signal?.throwIfAborted()
    const isTest = !!options.testOrigin && url.origin === options.testOrigin
    const addresses = isTest
      ? [{ address: '127.0.0.1', family: 4 as const }]
      : await publicAddresses(url, lookup)
    signal?.throwIfAborted()

    const headers = new Headers(init?.headers)
    const body = bodyText(init?.body)
    if (init?.body instanceof URLSearchParams && !headers.has('content-type')) {
      headers.set('content-type', 'application/x-www-form-urlencoded;charset=UTF-8')
    }
    headers.set('accept-encoding', 'identity')
    if (!headers.has('user-agent')) headers.set('user-agent', 'OnyouOffice')
    if (body !== undefined) headers.set('content-length', String(Buffer.byteLength(body)))

    return new Promise<Response>((resolve, reject) => {
      const send = options.request ?? (isTest ? http.request : https.request)
      const timer = setTimeout(
        () => req.destroy(new ConnectionError('timeout', 'The server did not answer in time.')),
        headersTimeoutMs,
      )
      const fail = (error: unknown): void => {
        clearTimeout(timer)
        if (signal?.aborted) reject(signal.reason)
        else if (error instanceof ConnectionError) reject(error)
        else {
          const code = (error as NodeJS.ErrnoException | null)?.code
          reject(
            new ConnectionError('unreachable', `Could not reach ${url.host}.`, code ?? undefined),
          )
        }
      }
      const req = send(
        url,
        {
          method: init?.method ?? 'GET',
          headers: Object.fromEntries(headers.entries()),
          lookup: pinnedLookup(addresses),
          agent: false,
          ...(signal ? { signal } : {}),
        },
        (res) => {
          clearTimeout(timer)
          const status = res.statusCode ?? 0
          const received = new Headers()
          for (let i = 0; i < res.rawHeaders.length; i += 2) {
            try {
              received.append(res.rawHeaders[i]!, res.rawHeaders[i + 1]!)
            } catch {
              // a header value fetch does not accept is left out
            }
          }
          if (REDIRECTS.has(status)) {
            res.destroy()
            const location = received.get('location')
            const target = location && URL.canParse(location, url) ? new URL(location, url) : null
            if (target && target.origin !== url.origin) {
              reject(
                new ConnectionError(
                  'redirect',
                  `${url.host} redirects to another address.`,
                  target.origin,
                ),
              )
              return
            }
            resolve(new Response(null, { status, headers: received }))
            return
          }
          if (status < 200 || status > 599) {
            res.destroy()
            reject(new ConnectionError('server', `Unexpected HTTP status ${status}.`))
            return
          }
          if (NO_BODY.has(status)) {
            res.resume()
            resolve(new Response(null, { status, headers: received }))
            return
          }
          try {
            const decoder = decoderFor(
              (received.get('content-encoding') ?? '').trim().toLowerCase(),
            )
            const limit = new ByteLimit(maxBytes)
            const stages = decoder ? [res, decoder, limit] : [res, limit]
            for (let i = 0; i < stages.length - 1; i++) {
              const from = stages[i] as Readable
              const to = stages[i + 1] as Transform
              from.pipe(to)
              from.on('error', (error) => to.destroy(error))
            }
            // the reader left, or the limit was hit: drop the socket too
            limit.on('close', () => res.destroy())
            res.on('close', () => {
              if (!res.complete && !limit.destroyed) limit.destroy(new Error('Connection closed.'))
            })
            received.delete('content-encoding')
            received.delete('content-length')
            resolve(
              new Response(Readable.toWeb(limit) as unknown as BodyInit, {
                status,
                headers: received,
              }),
            )
          } catch (error) {
            res.destroy()
            fail(error)
          }
        },
      )
      req.on('error', fail)
      req.end(body)
    })
  }
}
