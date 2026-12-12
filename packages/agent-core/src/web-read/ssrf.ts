/**
 * SSRF guard for the web page reader: only public http(s) URLs on common web
 * ports, and only hosts whose every resolved address is public unicast.
 *
 * The address classifier is pure (no Node imports) so it can be tested and
 * reused anywhere; DNS resolution is injected (`LookupFn`) and defaults to
 * `node:dns` through a lazy import, so this module stays bundle-safe.
 */

export type BlockReason =
  'invalid_url' | 'scheme' | 'credentials' | 'port' | 'host' | 'private_address' | 'dns'

export class UrlBlockedError extends Error {
  readonly reason: BlockReason
  constructor(reason: BlockReason, message: string) {
    super(message)
    this.name = 'UrlBlockedError'
    this.reason = reason
  }
}

export interface ResolvedAddress {
  address: string
  family: 4 | 6
}

/** DNS resolution seam: returns every address the host resolves to. */
export type LookupFn = (hostname: string) => Promise<ResolvedAddress[]>

/** Ports a page may be read from; everything else (SMTP, Redis, admin ports...) is refused. */
export const ALLOWED_PORTS: ReadonlySet<number> = new Set([80, 443, 8000, 8080, 8443])

const ALLOWED_PROTOCOLS: ReadonlySet<string> = new Set(['http:', 'https:'])

/** Host names that always point at the local machine or a private network. */
const BLOCKED_HOST_SUFFIXES = ['localhost', 'localdomain', 'local', 'internal', 'home.arpa']

// ---- IPv4 ----

/** Parse a strict dotted-quad IPv4 address into a 32-bit unsigned number, or null. */
export function parseIPv4(text: string): number | null {
  const parts = text.split('.')
  if (parts.length !== 4) return null
  let value = 0
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null
    const octet = Number(part)
    if (octet > 255) return null
    value = value * 256 + octet
  }
  return value
}

/** [network, prefix length] pairs of IPv4 space that is not public unicast. */
const IPV4_BLOCKED: ReadonlyArray<readonly [string, number]> = [
  ['0.0.0.0', 8], // "this" network
  ['10.0.0.0', 8], // private
  ['100.64.0.0', 10], // carrier-grade NAT
  ['127.0.0.0', 8], // loopback
  ['169.254.0.0', 16], // link-local, cloud metadata
  ['172.16.0.0', 12], // private
  ['192.0.0.0', 24], // IETF protocol assignments
  ['192.0.2.0', 24], // documentation
  ['192.88.99.0', 24], // 6to4 relay anycast
  ['192.168.0.0', 16], // private
  ['198.18.0.0', 15], // benchmarking
  ['198.51.100.0', 24], // documentation
  ['203.0.113.0', 24], // documentation
  ['224.0.0.0', 4], // multicast
  ['240.0.0.0', 4], // reserved, broadcast
]

const IPV4_BLOCKED_RANGES = IPV4_BLOCKED.map(([net, bits]) => {
  const size = 2 ** (32 - bits)
  const start = parseIPv4(net) as number
  return { start, end: start + size - 1 }
})

function isPublicIPv4Value(value: number): boolean {
  return !IPV4_BLOCKED_RANGES.some((range) => value >= range.start && value <= range.end)
}

// ---- IPv6 ----

/** Parse an IPv6 address (with optional embedded IPv4 tail) into 8 hextets, or null. */
export function parseIPv6(text: string): number[] | null {
  let input = text
  if (input.startsWith('[') && input.endsWith(']')) input = input.slice(1, -1)
  // Zone ids (fe80::1%en0) only exist for link-local scopes; refuse them outright.
  if (input.includes('%')) return null
  if (!/^[0-9a-fA-F:.]+$/.test(input)) return null

  if (input.includes('.')) {
    // Embedded IPv4 tail (::ffff:1.2.3.4): rewrite it as two hextets first.
    const lastColon = input.lastIndexOf(':')
    const v4 = parseIPv4(input.slice(lastColon + 1))
    if (v4 === null) return null
    const hi = Math.floor(v4 / 65536).toString(16)
    const lo = (v4 % 65536).toString(16)
    input = `${input.slice(0, lastColon + 1)}${hi}:${lo}`
  }

  const parseGroups = (part: string): number[] | null => {
    if (part === '') return []
    const out: number[] = []
    for (const group of part.split(':')) {
      if (!/^[0-9a-fA-F]{1,4}$/.test(group)) return null
      out.push(parseInt(group, 16))
    }
    return out
  }

  const doubleColon = input.indexOf('::')
  let hextets: number[]
  if (doubleColon >= 0) {
    if (doubleColon !== input.lastIndexOf('::')) return null
    const head = parseGroups(input.slice(0, doubleColon))
    const rest = parseGroups(input.slice(doubleColon + 2))
    if (!head || !rest) return null
    const fill = 8 - head.length - rest.length
    if (fill < 1) return null
    hextets = [...head, ...new Array<number>(fill).fill(0), ...rest]
  } else {
    const groups = parseGroups(input)
    if (!groups) return null
    hextets = groups
  }
  return hextets.length === 8 ? hextets : null
}

function embeddedIPv4(hextets: number[], from: number): number {
  return (hextets[from] as number) * 65536 + (hextets[from + 1] as number)
}

function isPublicIPv6(hextets: number[]): boolean {
  const [h0 = 0, h1 = 0] = hextets
  // Only global unicast (2000::/3) is ever public. This also rejects ::, ::1,
  // IPv4-mapped (::ffff:0:0/96) and IPv4-compatible (::/96), NAT64
  // (64:ff9b::/96), discard (100::/64), unique local (fc00::/7), link-local
  // (fe80::/10), site-local (fec0::/10) and multicast (ff00::/8).
  if ((h0 & 0xe000) !== 0x2000) return false
  // 2001::/23: IETF protocol assignments (Teredo 2001::/32, ORCHID, ...)
  if (h0 === 0x2001 && h1 < 0x0200) return false
  // 2001:db8::/32: documentation
  if (h0 === 0x2001 && h1 === 0x0db8) return false
  // 3fff::/20: documentation
  if (h0 === 0x3fff && h1 < 0x1000) return false
  // 2002::/16: 6to4 carries an IPv4 address in hextets 1-2; judge that address
  if (h0 === 0x2002) return isPublicIPv4Value(embeddedIPv4(hextets, 1))
  return true
}

/**
 * True only for a public unicast IP address. Anything unparsable is treated
 * as not public, so callers fail closed.
 */
export function isPublicAddress(address: string): boolean {
  const v4 = parseIPv4(address)
  if (v4 !== null) return isPublicIPv4Value(v4)
  const v6 = parseIPv6(address)
  if (v6 !== null) return isPublicIPv6(v6)
  return false
}

/** True when the string is an IP literal (v4 dotted quad, or v6 with or without brackets). */
export function isIpLiteral(host: string): boolean {
  return parseIPv4(host) !== null || parseIPv6(host) !== null
}

// ---- URL checks ----

function effectivePort(url: URL): number {
  if (url.port) return Number(url.port)
  return url.protocol === 'https:' ? 443 : 80
}

/**
 * Syntactic checks that need no network: scheme, credentials, port and host
 * name. Returns the parsed URL. IP-literal hosts are classified here.
 */
export function checkUrlSyntax(input: string | URL): URL {
  let url: URL
  try {
    url = typeof input === 'string' ? new URL(input.trim()) : new URL(input.href)
  } catch {
    throw new UrlBlockedError('invalid_url', 'Not a valid absolute URL.')
  }
  if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
    throw new UrlBlockedError(
      'scheme',
      `Only http and https URLs can be read (got ${url.protocol}).`,
    )
  }
  if (url.username || url.password) {
    throw new UrlBlockedError('credentials', 'URLs with embedded credentials are not allowed.')
  }
  const port = effectivePort(url)
  if (!ALLOWED_PORTS.has(port)) {
    throw new UrlBlockedError('port', `Port ${port} is not allowed.`)
  }
  const host = hostOf(url)
  if (!host) throw new UrlBlockedError('host', 'The URL has no host.')
  if (isIpLiteral(host)) {
    if (!isPublicAddress(host)) {
      throw new UrlBlockedError(
        'private_address',
        'The URL points at a private or reserved address.',
      )
    }
    return url
  }
  const lower = host.toLowerCase().replace(/\.$/, '')
  if (!lower.includes('.')) {
    throw new UrlBlockedError('host', 'Single-label host names are not allowed.')
  }
  if (BLOCKED_HOST_SUFFIXES.some((suffix) => lower === suffix || lower.endsWith(`.${suffix}`))) {
    throw new UrlBlockedError('host', 'The URL points at a local host name.')
  }
  return url
}

/** URL host without IPv6 brackets. */
export function hostOf(url: URL): string {
  const host = url.hostname
  return host.startsWith('[') && host.endsWith(']') ? host.slice(1, -1) : host
}

let nodeLookup: LookupFn | null = null

/** Default resolver: node:dns lookup with all addresses (loaded lazily). */
export const defaultLookup: LookupFn = async (hostname) => {
  if (!nodeLookup) {
    const dns = await import('node:dns')
    nodeLookup = async (name) => {
      const results = await dns.promises.lookup(name, { all: true, verbatim: true })
      return results.map((r) => ({ address: r.address, family: r.family === 6 ? 6 : 4 }))
    }
  }
  return nodeLookup(hostname)
}

export interface CheckedTarget {
  url: URL
  /** the validated address the connection must be pinned to */
  address: ResolvedAddress
}

/**
 * Full check of one request target: syntax, then DNS. Every resolved address
 * must be public; the first one is returned so the caller connects to exactly
 * the address that was checked (no second resolution, no DNS rebinding).
 */
export async function checkTarget(
  input: string | URL,
  lookup: LookupFn = defaultLookup,
): Promise<CheckedTarget> {
  const url = checkUrlSyntax(input)
  const host = hostOf(url)
  if (isIpLiteral(host)) {
    return { url, address: { address: host, family: parseIPv4(host) !== null ? 4 : 6 } }
  }
  let addresses: ResolvedAddress[]
  try {
    addresses = await lookup(host)
  } catch {
    throw new UrlBlockedError('dns', `Could not resolve ${host}.`)
  }
  if (!addresses.length) throw new UrlBlockedError('dns', `Could not resolve ${host}.`)
  if (addresses.some((a) => !isPublicAddress(a.address))) {
    throw new UrlBlockedError(
      'private_address',
      `${host} resolves to a private or reserved address.`,
    )
  }
  return { url, address: addresses[0] as ResolvedAddress }
}
