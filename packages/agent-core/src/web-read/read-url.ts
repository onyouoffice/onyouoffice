/**
 * Bounded, SSRF-guarded web page reader (Node only: main process or CLI).
 *
 * Every hop is checked by the SSRF guard and the socket is pinned to the
 * address that was checked, so a host cannot pass the check and then
 * re-resolve to a private address. Redirects are followed by hand (max 5) and
 * each target is checked again. One deadline covers DNS, every hop and the
 * body; the body is capped in decoded bytes (so compressed bombs stop early)
 * and the extracted text is capped in characters.
 */

import * as http from 'node:http'
import * as https from 'node:https'
import type { LookupFunction } from 'node:net'
import * as zlib from 'node:zlib'
import { htmlToText } from './extract'
import {
  checkTarget,
  defaultLookup,
  UrlBlockedError,
  type LookupFn,
  type ResolvedAddress,
} from './ssrf'

export const READ_URL_DEFAULT_TIMEOUT_MS = 15_000
export const READ_URL_DEFAULT_MAX_BYTES = 2 * 1024 * 1024
export const READ_URL_DEFAULT_MAX_CHARS = 24_000
export const READ_URL_MAX_REDIRECTS = 5
/** HTML extraction runs this far past maxChars before stopping */
const EXTRACT_SLACK_CHARS = 4096
/** JSON bodies up to this many characters are pretty-printed; larger ones stay raw */
export const JSON_PRETTY_MAX_CHARS = 64_000

const USER_AGENT = 'Mozilla/5.0 (compatible; OnyouOfficeReader/1.0; +https://onyouoffice.com)'
const ACCEPT =
  'text/html,application/xhtml+xml,text/markdown;q=0.9,text/plain;q=0.8,application/json;q=0.8,*/*;q=0.1'

const REDIRECT_STATUSES: ReadonlySet<number> = new Set([301, 302, 303, 307, 308])

export type ReadUrlErrorCode =
  | 'invalid_url'
  | 'blocked'
  | 'dns'
  | 'timeout'
  | 'aborted'
  | 'too_many_redirects'
  | 'http_status'
  | 'unsupported_type'
  | 'network'

export class ReadUrlError extends Error {
  readonly code: ReadUrlErrorCode
  constructor(code: ReadUrlErrorCode, message: string) {
    super(message)
    this.name = 'ReadUrlError'
    this.code = code
  }
}

export type ReadUrlContentKind = 'html' | 'markdown' | 'text' | 'json'

export interface ReadUrlResult {
  /** the URL that was asked for */
  url: string
  /** the URL the content came from, after redirects */
  finalUrl: string
  status: number
  /** media type without parameters, '' when the server sent none */
  contentType: string
  kind: ReadUrlContentKind
  /** page title (HTML <title>), '' when there is none */
  title: string
  /** extracted text, at most maxChars characters plus truncation notices */
  text: string
  /** length of the extracted text before the character cap (a lower bound for long HTML pages) */
  totalChars: number
  /** the text was cut at maxChars */
  truncated: boolean
  /** the download stopped at maxBytes; only the first part of the body was read */
  bytesTruncated: boolean
  /** every redirect target, in order */
  redirects: string[]
}

// ---- one HTTP hop ----

export interface HopRequest {
  url: URL
  /** validated address the connection must use */
  address: ResolvedAddress
  headers: Record<string, string>
  signal: AbortSignal
  maxBytes: number
}

export interface HopResponse {
  status: number
  headers: Record<string, string | undefined>
  /** decoded body (empty for redirects), at most maxBytes long */
  body: Uint8Array
  bytesTruncated: boolean
}

export type HopFn = (request: HopRequest) => Promise<HopResponse>

function headerValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

function decoderFor(encoding: string): zlib.Gunzip | zlib.Inflate | zlib.BrotliDecompress | null {
  switch (encoding) {
    case 'gzip':
    case 'x-gzip':
      return zlib.createGunzip()
    case 'deflate':
      return zlib.createInflate()
    case 'br':
      return zlib.createBrotliDecompress()
    default:
      return null
  }
}

/**
 * Default hop: one GET over node:http(s), connected to `address` only. The
 * body is read through the content decoder and cut at maxBytes, after which
 * the socket is destroyed.
 */
export const httpHop: HopFn = (request) =>
  new Promise<HopResponse>((resolve, reject) => {
    const pinned = request.address
    const lookup = ((
      _hostname: string,
      options: { all?: boolean } | number | undefined,
      callback: (...args: unknown[]) => void,
    ) => {
      const all = typeof options === 'object' && options !== null && options.all
      if (all) callback(null, [{ address: pinned.address, family: pinned.family }])
      else callback(null, pinned.address, pinned.family)
    }) as unknown as LookupFunction

    const transport = request.url.protocol === 'https:' ? https : http
    let settled = false
    const finish = (fn: () => void): void => {
      if (settled) return
      settled = true
      fn()
    }

    const req = transport.request(
      request.url,
      { method: 'GET', headers: request.headers, lookup, agent: false, signal: request.signal },
      (res) => {
        const status = res.statusCode ?? 0
        const headers: Record<string, string | undefined> = {}
        for (const [key, value] of Object.entries(res.headers)) headers[key] = headerValue(value)

        if (REDIRECT_STATUSES.has(status) || request.maxBytes <= 0) {
          res.destroy()
          finish(() => resolve({ status, headers, body: new Uint8Array(0), bytesTruncated: false }))
          return
        }

        const encoding = (headers['content-encoding'] ?? 'identity').trim().toLowerCase()
        const decoder = encoding === 'identity' || encoding === '' ? null : decoderFor(encoding)
        if (encoding !== 'identity' && encoding !== '' && !decoder) {
          res.destroy()
          finish(() =>
            reject(
              new ReadUrlError('unsupported_type', `Unsupported content encoding: ${encoding}.`),
            ),
          )
          return
        }

        const chunks: Buffer[] = []
        let size = 0
        /** bytes received on the wire, before decompression */
        let wireBytes = 0
        const stop = (bytesTruncated: boolean): void => {
          const body = Buffer.concat(chunks, size)
          // settle first: destroying the response emits 'aborted' synchronously
          finish(() => resolve({ status, headers, body, bytesTruncated }))
          res.destroy()
          decoder?.destroy()
        }
        if (decoder) {
          // the raw cap also applies to the compressed stream, not only to decoded bytes
          res.on('data', (chunk: Buffer) => {
            wireBytes += chunk.length
            if (wireBytes > request.maxBytes && !settled) stop(true)
          })
        }
        const stream = decoder ? res.pipe(decoder) : res
        stream.on('data', (chunk: Buffer) => {
          if (settled) return
          const room = request.maxBytes - size
          if (chunk.length > room) {
            chunks.push(chunk.subarray(0, room))
            size += room
            stop(true)
            return
          }
          chunks.push(chunk)
          size += chunk.length
        })
        stream.on('end', () => stop(false))
        stream.on('error', (error: Error) => {
          res.destroy()
          finish(() => reject(error))
        })
        res.on('error', (error: Error) => finish(() => reject(error)))
        res.on('aborted', () => finish(() => reject(new Error('response aborted'))))
      },
    )
    req.on('error', (error) => finish(() => reject(error)))
    req.end()
  })

// ---- content handling ----

function parseContentType(header: string | undefined): { type: string; charset: string } {
  if (!header) return { type: '', charset: '' }
  const [type = '', ...params] = header.split(';')
  let charset = ''
  for (const param of params) {
    const [key, value] = param.split('=')
    if (key?.trim().toLowerCase() === 'charset' && value) {
      charset = value.trim().replace(/^["']|["']$/g, '')
    }
  }
  return { type: type.trim().toLowerCase(), charset }
}

function kindOf(type: string, body: Uint8Array): ReadUrlContentKind | null {
  if (type === 'text/html' || type === 'application/xhtml+xml') return 'html'
  if (type === 'text/markdown' || type === 'text/x-markdown') return 'markdown'
  if (type === 'text/plain') return 'text'
  if (
    type === 'application/json' ||
    type === 'text/json' ||
    /^application\/[\w.+-]+\+json$/.test(type)
  ) {
    return 'json'
  }
  if (type) return null
  // No Content-Type: sniff. Binary (NUL bytes) is refused; markup is HTML.
  const head = body.subarray(0, 1024)
  if (head.includes(0)) return null
  const start = Buffer.from(head).toString('latin1').trimStart().toLowerCase()
  if (/^(\ufeff)?<(!doctype html|html|head|body)\b/.test(start)) return 'html'
  return 'text'
}

function decodeBody(body: Uint8Array, charset: string, kind: ReadUrlContentKind): string {
  let label = charset
  if (!label && kind === 'html') {
    const head = Buffer.from(body.subarray(0, 2048)).toString('latin1')
    const meta =
      /<meta[^>]+charset\s*=\s*["']?([\w.:-]+)/i.exec(head) ??
      /<meta[^>]+content\s*=\s*["'][^"']*charset=([\w.:-]+)/i.exec(head)
    if (meta) label = meta[1] as string
  }
  try {
    return new TextDecoder(label || 'utf-8').decode(body)
  } catch {
    return new TextDecoder('utf-8').decode(body)
  }
}

/** Cut text to at most maxChars, preferring a paragraph or line break near the end. */
export function truncateText(text: string, maxChars: number): { text: string; truncated: boolean } {
  if (text.length <= maxChars) return { text, truncated: false }
  let cut = maxChars
  const code = text.charCodeAt(cut - 1)
  if (code >= 0xd800 && code <= 0xdbff) cut-- // never split a surrogate pair
  const window = text.slice(0, cut)
  const floor = Math.floor(cut * 0.8)
  const paragraph = window.lastIndexOf('\n\n')
  const line = window.lastIndexOf('\n')
  if (paragraph >= floor) cut = paragraph
  else if (line >= floor) cut = line
  return { text: text.slice(0, cut).trimEnd(), truncated: true }
}

// ---- reader ----

export interface ReadUrlOptions {
  /** whole-request deadline (DNS, every hop, body); default 15 s */
  timeoutMs?: number
  /** decoded body cap; default 2 MiB */
  maxBytes?: number
  /** extracted text cap; default 24,000 characters */
  maxChars?: number
  /** caller abort (the chat's stop button) */
  signal?: AbortSignal
  /** @internal test seam: DNS resolver */
  lookup?: LookupFn
  /** @internal test seam: one HTTP hop */
  hop?: HopFn
}

function race<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) {
    promise.catch(() => {}) // abandoned: keep its rejection from going unhandled
    return Promise.reject(signal.reason)
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = (): void => reject(signal.reason)
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort)
        resolve(value)
      },
      (error: unknown) => {
        signal.removeEventListener('abort', onAbort)
        reject(error)
      },
    )
  })
}

/**
 * Read one public web page and return its readable text. Throws ReadUrlError
 * (with a user-facing message) for blocked URLs, timeouts, HTTP errors and
 * unsupported content.
 */
export async function readUrl(input: string, options: ReadUrlOptions = {}): Promise<ReadUrlResult> {
  const timeoutMs = options.timeoutMs ?? READ_URL_DEFAULT_TIMEOUT_MS
  const maxBytes = options.maxBytes ?? READ_URL_DEFAULT_MAX_BYTES
  const maxChars = options.maxChars ?? READ_URL_DEFAULT_MAX_CHARS
  const lookup = options.lookup ?? defaultLookup
  const hop = options.hop ?? httpHop

  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort(new ReadUrlError('timeout', `Timed out after ${timeoutMs} ms.`))
  }, timeoutMs)
  const onCallerAbort = (): void =>
    controller.abort(new ReadUrlError('aborted', 'The request was cancelled.'))
  if (options.signal?.aborted) onCallerAbort()
  else options.signal?.addEventListener('abort', onCallerAbort, { once: true })
  const signal = controller.signal

  const fail = (error: unknown): never => {
    if (timedOut) throw new ReadUrlError('timeout', `Timed out after ${timeoutMs} ms.`)
    if (signal.aborted && signal.reason instanceof ReadUrlError) throw signal.reason
    if (error instanceof ReadUrlError) throw error
    if (error instanceof UrlBlockedError) {
      const code: ReadUrlErrorCode =
        error.reason === 'invalid_url' ? 'invalid_url' : error.reason === 'dns' ? 'dns' : 'blocked'
      throw new ReadUrlError(code, error.message)
    }
    const message = error instanceof Error ? error.message : String(error)
    throw new ReadUrlError('network', `Could not fetch the page: ${message}`)
  }

  const redirects: string[] = []
  try {
    let current: URL | string = input
    for (;;) {
      const target = await race(checkTarget(current, lookup), signal)
      const response = await race(
        hop({
          url: target.url,
          address: target.address,
          headers: {
            'user-agent': USER_AGENT,
            accept: ACCEPT,
            'accept-encoding': 'gzip, deflate, br',
          },
          signal,
          maxBytes,
        }),
        signal,
      )

      if (REDIRECT_STATUSES.has(response.status)) {
        const location = response.headers['location']
        if (!location) {
          throw new ReadUrlError(
            'http_status',
            `HTTP ${response.status} without a redirect target.`,
          )
        }
        if (redirects.length >= READ_URL_MAX_REDIRECTS) {
          throw new ReadUrlError(
            'too_many_redirects',
            `More than ${READ_URL_MAX_REDIRECTS} redirects.`,
          )
        }
        let next: URL
        try {
          next = new URL(location, target.url)
        } catch {
          throw new ReadUrlError('invalid_url', 'The page redirected to an invalid URL.')
        }
        redirects.push(next.href)
        current = next
        continue
      }

      if (response.status < 200 || response.status > 299) {
        throw new ReadUrlError('http_status', `The server answered HTTP ${response.status}.`)
      }

      const { type, charset } = parseContentType(response.headers['content-type'])
      const kind = kindOf(type, response.body)
      if (!kind) {
        throw new ReadUrlError(
          'unsupported_type',
          `Unsupported content type${type ? ` ${type}` : ''}: only HTML, plain text, Markdown and JSON pages can be read.`,
        )
      }
      const decoded = decodeBody(response.body, charset, kind)
      let title = ''
      let text: string
      /** extraction stopped early: the page has more text than totalChars */
      let extractCapped = false
      if (kind === 'html') {
        // stop extracting a little past the output cap: room for truncateText's clean cut
        const page = htmlToText(decoded, target.url.href, maxChars + EXTRACT_SLACK_CHARS)
        title = page.title
        text = page.text
        extractCapped = page.capped
      } else if (kind === 'json') {
        if (decoded.length <= JSON_PRETTY_MAX_CHARS) {
          try {
            text = JSON.stringify(JSON.parse(decoded), null, 2)
          } catch {
            text = decoded // cut by the byte cap or not valid JSON: show it as it is
          }
        } else {
          // a large body is never parsed: parse + pretty-print run synchronously
          // in the caller's process and multiply the memory of a 2 MiB body
          text = decoded
        }
      } else {
        text = decoded
          .replace(/^\ufeff/, '')
          .replace(/\r\n?/g, '\n')
          .trim()
      }

      const totalChars = text.length
      const cut = truncateText(text, maxChars)
      const truncated = cut.truncated || extractCapped
      const notices: string[] = []
      if (truncated) {
        notices.push(
          extractCapped
            ? `[Truncated: showing the first ${cut.text.length} characters; the page has more.]`
            : `[Truncated: showing the first ${cut.text.length} of ${totalChars} characters.]`,
        )
      }
      if (response.bytesTruncated) {
        notices.push(`[The page is larger than ${maxBytes} bytes; only the first part was read.]`)
      }
      return {
        url: input,
        finalUrl: target.url.href,
        status: response.status,
        contentType: type,
        kind,
        title,
        text: notices.length ? `${cut.text}\n\n${notices.join('\n')}` : cut.text,
        totalChars,
        truncated,
        bytesTruncated: response.bytesTruncated,
        redirects,
      }
    }
  } catch (error) {
    return fail(error)
  } finally {
    clearTimeout(timer)
    options.signal?.removeEventListener('abort', onCallerAbort)
    if (!signal.aborted) controller.abort() // release any socket still open
  }
}
