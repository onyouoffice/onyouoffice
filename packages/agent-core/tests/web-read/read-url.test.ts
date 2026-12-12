import * as http from 'node:http'
import type { AddressInfo } from 'node:net'
import * as zlib from 'node:zlib'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import {
  httpHop,
  JSON_PRETTY_MAX_CHARS,
  readUrl,
  ReadUrlError,
  truncateText,
  type HopFn,
  type HopResponse,
} from '../../src/web-read/read-url'
import type { LookupFn } from '../../src/web-read/ssrf'

const PUBLIC_IP = '93.184.216.34'

/** Every host resolves to one public address unless listed. */
const fakeLookup =
  (overrides: Record<string, string> = {}): LookupFn =>
  async (host) => [{ address: overrides[host] ?? PUBLIC_IP, family: 4 }]

const reply = (status: number, headers: Record<string, string> = {}, body = ''): HopResponse => ({
  status,
  headers,
  body: new TextEncoder().encode(body),
  bytesTruncated: false,
})

/** A scripted hop: maps URL → response and records every request it sees. */
function scriptedHop(routes: Record<string, HopResponse>): HopFn & { seen: string[] } {
  const seen: string[] = []
  const hop = (async (request) => {
    seen.push(`${request.url.href} @${request.address.address}`)
    const response = routes[request.url.href]
    if (!response) throw new Error(`unexpected request ${request.url.href}`)
    return response
  }) as HopFn & { seen: string[] }
  hop.seen = seen
  return hop
}

async function codeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise
  } catch (error) {
    if (error instanceof ReadUrlError) return error.code
    throw error
  }
  return 'ok'
}

describe('readUrl: SSRF and redirects (scripted hop)', () => {
  it('blocks a redirect to the cloud metadata address before connecting', async () => {
    const hop = scriptedHop({
      'https://example.com/': reply(302, { location: 'http://169.254.169.254/latest/meta-data/' }),
    })
    expect(await codeOf(readUrl('https://example.com/', { hop, lookup: fakeLookup() }))).toBe(
      'blocked',
    )
    expect(hop.seen).toEqual([`https://example.com/ @${PUBLIC_IP}`])
  })

  it('blocks a redirect to a host that resolves to loopback', async () => {
    const hop = scriptedHop({
      'https://example.com/': reply(301, { location: 'https://rebind.example.net/x' }),
    })
    const lookup = fakeLookup({ 'rebind.example.net': '127.0.0.1' })
    expect(await codeOf(readUrl('https://example.com/', { hop, lookup }))).toBe('blocked')
    expect(hop.seen).toHaveLength(1)
  })

  it('blocks redirects to localhost, mapped IPv6 and other schemes', async () => {
    for (const location of [
      'http://localhost:8080/',
      'http://[::ffff:127.0.0.1]/',
      'http://[::1]/',
      'file:///etc/passwd',
      'http://10.0.0.1/',
    ]) {
      const hop = scriptedHop({ 'https://example.com/': reply(307, { location }) })
      expect(
        await codeOf(readUrl('https://example.com/', { hop, lookup: fakeLookup() })),
        location,
      ).toBe('blocked')
    }
  })

  it('follows relative redirects and reports the final URL', async () => {
    const hop = scriptedHop({
      'https://example.com/a': reply(301, { location: '/b' }),
      'https://example.com/b': reply(302, { location: 'https://www.example.com/c?x=1' }),
      'https://www.example.com/c?x=1': reply(
        200,
        { 'content-type': 'text/html; charset=utf-8' },
        '<title>Final</title><p>Done</p>',
      ),
    })
    const result = await readUrl('https://example.com/a', { hop, lookup: fakeLookup() })
    expect(result.finalUrl).toBe('https://www.example.com/c?x=1')
    expect(result.redirects).toEqual(['https://example.com/b', 'https://www.example.com/c?x=1'])
    expect(result.title).toBe('Final')
    expect(result.text).toBe('Done')
  })

  it('allows 5 redirects and refuses the 6th', async () => {
    const chain = (length: number): Record<string, HopResponse> => {
      const routes: Record<string, HopResponse> = {}
      for (let i = 0; i < length; i++) {
        routes[`https://example.com/${i}`] = reply(302, { location: `/${i + 1}` })
      }
      routes[`https://example.com/${length}`] = reply(200, { 'content-type': 'text/plain' }, 'end')
      return routes
    }
    const ok = await readUrl('https://example.com/0', {
      hop: scriptedHop(chain(5)),
      lookup: fakeLookup(),
    })
    expect(ok.text).toBe('end')
    expect(ok.redirects).toHaveLength(5)
    expect(
      await codeOf(
        readUrl('https://example.com/0', { hop: scriptedHop(chain(6)), lookup: fakeLookup() }),
      ),
    ).toBe('too_many_redirects')
  })

  it('refuses a private start URL without any request', async () => {
    const hop = scriptedHop({})
    expect(await codeOf(readUrl('http://127.0.0.1/', { hop }))).toBe('blocked')
    expect(await codeOf(readUrl('file:///etc/hosts', { hop }))).toBe('blocked')
    expect(await codeOf(readUrl('nope', { hop }))).toBe('invalid_url')
    expect(hop.seen).toEqual([])
  })

  it('reports HTTP errors and unsupported content types', async () => {
    const hop = scriptedHop({
      'https://example.com/404': reply(404, { 'content-type': 'text/html' }, 'missing'),
      'https://example.com/img': reply(200, { 'content-type': 'image/png' }, '\x89PNG'),
      'https://example.com/pdf': reply(200, { 'content-type': 'application/pdf' }, '%PDF'),
      'https://example.com/bin': reply(200, {}, 'ab\u0000cd'),
    })
    const opts = { hop, lookup: fakeLookup() }
    expect(await codeOf(readUrl('https://example.com/404', opts))).toBe('http_status')
    expect(await codeOf(readUrl('https://example.com/img', opts))).toBe('unsupported_type')
    expect(await codeOf(readUrl('https://example.com/pdf', opts))).toBe('unsupported_type')
    expect(await codeOf(readUrl('https://example.com/bin', opts))).toBe('unsupported_type')
  })

  it('passes plain text and Markdown through and pretty-prints JSON', async () => {
    const md = '# Title\r\n\r\n- item *one*\r\n'
    const hop = scriptedHop({
      'https://example.com/t.txt': reply(
        200,
        { 'content-type': 'text/plain' },
        '﻿line 1\nline 2\n',
      ),
      'https://example.com/r.md': reply(
        200,
        { 'content-type': 'text/markdown; charset=utf-8' },
        md,
      ),
      'https://example.com/d.json': reply(
        200,
        { 'content-type': 'application/json' },
        '{"a":[1,2]}',
      ),
      'https://example.com/p.json': reply(
        200,
        { 'content-type': 'application/problem+json' },
        '{"x":1}',
      ),
      'https://example.com/sniff': reply(200, {}, '<!DOCTYPE html><title>S</title><p>sniffed</p>'),
    })
    const opts = { hop, lookup: fakeLookup() }
    const text = await readUrl('https://example.com/t.txt', opts)
    expect(text).toMatchObject({ kind: 'text', text: 'line 1\nline 2', title: '' })
    const markdown = await readUrl('https://example.com/r.md', opts)
    expect(markdown).toMatchObject({ kind: 'markdown', text: '# Title\n\n- item *one*' })
    const json = await readUrl('https://example.com/d.json', opts)
    expect(json).toMatchObject({ kind: 'json', text: '{\n  "a": [\n    1,\n    2\n  ]\n}' })
    expect((await readUrl('https://example.com/p.json', opts)).kind).toBe('json')
    expect(await readUrl('https://example.com/sniff', opts)).toMatchObject({
      kind: 'html',
      title: 'S',
      text: 'sniffed',
    })
  })

  it('pretty-prints small JSON only; a large body stays raw and unparsed', async () => {
    const small = '{"a":1}'
    const large = `[${Array.from({ length: 20_000 }, (_, i) => i).join(',')}]`
    expect(large.length).toBeGreaterThan(JSON_PRETTY_MAX_CHARS)
    const hop = scriptedHop({
      'https://example.com/s.json': reply(200, { 'content-type': 'application/json' }, small),
      'https://example.com/l.json': reply(200, { 'content-type': 'application/json' }, large),
    })
    const opts = { hop, lookup: fakeLookup(), maxChars: 1000 }
    expect((await readUrl('https://example.com/s.json', opts)).text).toBe('{\n  "a": 1\n}')
    const parse = vi.spyOn(JSON, 'parse')
    try {
      const page = await readUrl('https://example.com/l.json', opts)
      expect(parse).not.toHaveBeenCalled()
      expect(page.kind).toBe('json')
      expect(page.truncated).toBe(true)
      expect(page.totalChars).toBe(large.length)
      expect(page.text.startsWith(large.slice(0, 500))).toBe(true)
      expect(page.text).not.toContain('\n  0')
    } finally {
      parse.mockRestore()
    }
  })

  it('decodes the charset from the header or a meta tag', async () => {
    const latin1 = Uint8Array.from([0x3c, 0x70, 0x3e, 0x63, 0x61, 0x66, 0xe9]) // "<p>café"
    const meta = new Uint8Array([
      ...new TextEncoder().encode('<meta charset="iso-8859-1"><p>'),
      0x6e,
      0xe9,
    ])
    const hop = scriptedHop({
      'https://example.com/h': {
        ...reply(200, { 'content-type': 'text/html; charset=ISO-8859-1' }),
        body: latin1,
      },
      'https://example.com/m': { ...reply(200, { 'content-type': 'text/html' }), body: meta },
    })
    const opts = { hop, lookup: fakeLookup() }
    expect((await readUrl('https://example.com/h', opts)).text).toBe('café')
    expect((await readUrl('https://example.com/m', opts)).text).toBe('né')
  })

  it('caps the output text with a clean notice', async () => {
    const body = Array.from({ length: 400 }, (_, i) => `Paragraph ${i} ${'x'.repeat(80)}`).join(
      '\n\n',
    )
    const hop = scriptedHop({
      'https://example.com/long': reply(200, { 'content-type': 'text/plain' }, body),
    })
    const result = await readUrl('https://example.com/long', {
      hop,
      lookup: fakeLookup(),
      maxChars: 1000,
    })
    expect(result.truncated).toBe(true)
    expect(result.totalChars).toBe(body.length)
    const [shown, notice] = result.text.split('\n\n[Truncated: ')
    expect((shown as string).length).toBeLessThanOrEqual(1000)
    expect(shown).toMatch(/x$/) // cut at a paragraph boundary, not mid-word
    expect(notice).toBe(
      `showing the first ${(shown as string).length} of ${body.length} characters.]`,
    )
  })

  it('honours the caller abort signal', async () => {
    const controller = new AbortController()
    const hop: HopFn = () => new Promise(() => controller.abort())
    expect(
      await codeOf(
        readUrl('https://example.com/', { hop, lookup: fakeLookup(), signal: controller.signal }),
      ),
    ).toBe('aborted')
  })

  it('rejects at once for an already-aborted signal, without stray rejections', async () => {
    const hop = scriptedHop({})
    expect(await codeOf(readUrl('http://127.0.0.1/', { signal: AbortSignal.abort(), hop }))).toBe(
      'aborted',
    )
    expect(
      await codeOf(
        readUrl('https://example.com/', { signal: AbortSignal.abort(), hop, lookup: fakeLookup() }),
      ),
    ).toBe('aborted')
    expect(hop.seen).toEqual([])
  })

  it('bounds the title in the result', async () => {
    const hop = scriptedHop({
      'https://example.com/': reply(
        200,
        { 'content-type': 'text/html' },
        `<title>${'t'.repeat(100_000)}</title>`,
      ),
    })
    const result = await readUrl('https://example.com/', { hop, lookup: fakeLookup() })
    expect(result.title.length).toBeLessThanOrEqual(301)
  })

  it('applies the deadline to DNS too', async () => {
    const slowLookup: LookupFn = () => new Promise(() => {})
    expect(
      await codeOf(
        readUrl('https://example.com/', {
          lookup: slowLookup,
          hop: scriptedHop({}),
          timeoutMs: 50,
        }),
      ),
    ).toBe('timeout')
  })
})

describe('truncateText', () => {
  it('never splits a surrogate pair', () => {
    const text = `${'a'.repeat(9)}😀tail`
    const cut = truncateText(text, 10)
    expect(cut).toEqual({ text: 'a'.repeat(9), truncated: true })
  })

  it('leaves short text alone', () => {
    expect(truncateText('short', 10)).toEqual({ text: 'short', truncated: false })
  })
})

// ---- the real node:http hop against a local server ----

describe('httpHop and readUrl over real sockets', () => {
  let server: http.Server
  let port = 0
  const sockets = new Set<import('node:net').Socket>()

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      const path = req.url ?? '/'
      if (path === '/page') {
        res.writeHead(200, { 'content-type': 'text/html' })
        res.end(`<title>Local</title><p>host=${req.headers.host}</p>`)
      } else if (path === '/big') {
        res.writeHead(200, { 'content-type': 'text/plain' })
        const chunk = 'y'.repeat(16 * 1024)
        let sent = 0
        const pump = (): void => {
          while (sent < 64 && res.write(chunk)) sent++
          if (sent < 64 && !res.destroyed) res.once('drain', pump)
          else res.end()
        }
        pump()
      } else if (path === '/gzip-bomb') {
        res.writeHead(200, { 'content-type': 'text/plain', 'content-encoding': 'gzip' })
        res.end(zlib.gzipSync(Buffer.alloc(8 * 1024 * 1024, 'z')))
      } else if (path === '/gzip-empty-members') {
        // ~400 KB on the wire that decode to nothing: only a wire cap can stop it
        res.writeHead(200, { 'content-type': 'text/plain', 'content-encoding': 'gzip' })
        const member = zlib.gzipSync(Buffer.alloc(0))
        res.end(Buffer.concat(Array.from({ length: 20_000 }, () => member)))
      } else if (path === '/gzip') {
        res.writeHead(200, { 'content-type': 'text/plain', 'content-encoding': 'gzip' })
        res.end(zlib.gzipSync('compressed hello'))
      } else if (path === '/brotli') {
        res.writeHead(200, { 'content-type': 'text/plain', 'content-encoding': 'br' })
        res.end(zlib.brotliCompressSync('brotli hello'))
      } else if (path === '/slow') {
        res.writeHead(200, { 'content-type': 'text/plain' })
        res.write('started')
        // never ends
      } else if (path === '/hang') {
        // never answers
      } else if (path === '/redirect-meta') {
        res.writeHead(302, { location: 'http://169.254.169.254/latest/meta-data/' })
        res.end('redirect body that must not be read')
      } else {
        res.writeHead(404)
        res.end()
      }
    })
    server.on('connection', (socket) => {
      sockets.add(socket)
      socket.on('close', () => sockets.delete(socket))
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    port = (server.address() as AddressInfo).port
  })

  afterAll(async () => {
    for (const socket of sockets) socket.destroy()
    await new Promise<void>((resolve) => server.close(() => resolve()))
  })

  /** The real hop, but every connection is pinned to the local test server. */
  const localHop: HopFn = (request) => {
    const url = new URL(request.url.href)
    url.protocol = 'http:'
    url.port = String(port)
    return httpHop({ ...request, url, address: { address: '127.0.0.1', family: 4 } })
  }

  const base = (): string => 'http://site.example.com:8080'

  it('connects to the pinned address, not a fresh DNS answer', async () => {
    const controller = new AbortController()
    const response = await httpHop({
      url: new URL(`http://pinned.example.invalid:${port}/page`),
      address: { address: '127.0.0.1', family: 4 },
      headers: {},
      signal: controller.signal,
      maxBytes: 1024,
    })
    expect(response.status).toBe(200)
    expect(new TextDecoder().decode(response.body)).toContain(`host=pinned.example.invalid:${port}`)
  })

  it('reads and extracts a page end to end', async () => {
    const result = await readUrl(`${base()}/page`, { hop: localHop, lookup: fakeLookup() })
    expect(result.title).toBe('Local')
    expect(result.text).toBe(`host=site.example.com:${port}`)
  })

  it('stops the download at the byte cap', async () => {
    const result = await readUrl(`${base()}/big`, {
      hop: localHop,
      lookup: fakeLookup(),
      maxBytes: 100_000,
      maxChars: 1_000_000,
    })
    expect(result.bytesTruncated).toBe(true)
    expect(result.totalChars).toBe(100_000)
    expect(result.text).toContain('only the first part was read')
  })

  it('caps decoded bytes, so a compression bomb stops early', async () => {
    const result = await readUrl(`${base()}/gzip-bomb`, {
      hop: localHop,
      lookup: fakeLookup(),
      maxBytes: 64 * 1024,
      maxChars: 1_000_000,
    })
    expect(result.bytesTruncated).toBe(true)
    expect(result.totalChars).toBe(64 * 1024)
  })

  it('caps raw wire bytes too, before decompression', async () => {
    const result = await readUrl(`${base()}/gzip-empty-members`, {
      hop: localHop,
      lookup: fakeLookup(),
      maxBytes: 64 * 1024,
    })
    expect(result.bytesTruncated).toBe(true)
    expect(result.totalChars).toBe(0)
  })

  it('reports an early-stopped HTML extraction as truncated', async () => {
    const hop = scriptedHop({
      'https://example.com/list': reply(
        200,
        { 'content-type': 'text/html' },
        `<ul>${'<li>item text here</li>'.repeat(100_000)}</ul>`,
      ),
    })
    const result = await readUrl('https://example.com/list', {
      hop,
      lookup: fakeLookup(),
      maxChars: 2_000,
    })
    expect(result.truncated).toBe(true)
    expect(result.text).toMatch(
      /\[Truncated: showing the first \d+ characters; the page has more\.\]$/,
    )
  })

  it('decodes gzip and brotli bodies', async () => {
    const opts = { hop: localHop, lookup: fakeLookup() }
    expect((await readUrl(`${base()}/gzip`, opts)).text).toBe('compressed hello')
    expect((await readUrl(`${base()}/brotli`, opts)).text).toBe('brotli hello')
  })

  it('times out a body that never finishes and a server that never answers', async () => {
    const opts = { hop: localHop, lookup: fakeLookup(), timeoutMs: 150 }
    const started = Date.now()
    expect(await codeOf(readUrl(`${base()}/slow`, opts))).toBe('timeout')
    expect(await codeOf(readUrl(`${base()}/hang`, opts))).toBe('timeout')
    expect(Date.now() - started).toBeLessThan(2_000)
  })

  it('blocks a real redirect to the metadata address', async () => {
    expect(
      await codeOf(readUrl(`${base()}/redirect-meta`, { hop: localHop, lookup: fakeLookup() })),
    ).toBe('blocked')
  })
})
