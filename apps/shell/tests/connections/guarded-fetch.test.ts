import { createServer, type RequestListener, type Server } from 'node:http'
import type * as https from 'node:https'
import { gzipSync } from 'node:zlib'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createGuardedFetch } from '../../src/main/connections/guarded-fetch'
import { parseTestOrigin } from '../../src/main/connections/test-origin'

const servers: Server[] = []
async function serve(listener: RequestListener): Promise<string> {
  const server = createServer(listener)
  servers.push(server)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  return `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`
}
afterEach(() => {
  for (const server of servers.splice(0)) {
    server.close()
    server.closeAllConnections()
  }
})

const never = vi.fn(() => {
  throw new Error('a socket was opened')
}) as unknown as typeof https.request

describe('which addresses a connection may reach', () => {
  const at = (...addresses: string[]) =>
    createGuardedFetch({
      request: never,
      lookup: async () =>
        addresses.map((address) => ({ address, family: address.includes(':') ? 6 : 4 })),
    })

  it('refuses http, whatever the host', async () => {
    await expect(at('93.184.216.34')('http://example.com/mcp')).rejects.toMatchObject({
      code: 'url',
    })
    await expect(at()('http://127.0.0.1:9000/mcp')).rejects.toMatchObject({ code: 'url' })
  })

  it('refuses local names and private or reserved address literals', async () => {
    for (const host of [
      'localhost',
      'printer.local',
      '127.0.0.1',
      '10.0.0.5',
      '192.168.0.10',
      '169.254.169.254',
      '100.64.0.1',
      '[::1]',
      '[fd00::1]',
      '[::ffff:127.0.0.1]',
      '2130706433',
    ]) {
      await expect(at('93.184.216.34')(`https://${host}/mcp`), host).rejects.toMatchObject({
        code: 'private',
      })
    }
  })

  it('refuses a public name with any private address behind it', async () => {
    await expect(at('10.1.2.3')('https://a.example/mcp')).rejects.toMatchObject({ code: 'private' })
    await expect(at('93.184.216.34', '127.0.0.1')('https://a.example/mcp')).rejects.toMatchObject({
      code: 'private',
    })
    await expect(at('93.184.216.34', 'fe80::1')('https://a.example/mcp')).rejects.toMatchObject({
      code: 'private',
    })
    expect(never).not.toHaveBeenCalled()
  })

  it('connects only to the addresses it checked, without a second lookup', async () => {
    const lookup = vi.fn(async () => [{ address: '93.184.216.34', family: 4 as const }])
    let pinned: unknown
    const request = ((_url: URL, options: https.RequestOptions) => {
      options.lookup!('a.example', { all: true }, (_error, found) => (pinned = found))
      throw new Error('stop here')
    }) as unknown as typeof https.request
    await expect(createGuardedFetch({ lookup, request })('https://a.example/mcp')).rejects.toThrow(
      'stop here',
    )
    expect(pinned).toEqual([{ address: '93.184.216.34', family: 4 }])
    expect(lookup).toHaveBeenCalledTimes(1)
  })
})

describe('the test-only loopback origin', () => {
  it('is one exact http 127.0.0.1 origin, and never exists in a packaged app', () => {
    expect(parseTestOrigin('http://127.0.0.1:4100', false)).toBe('http://127.0.0.1:4100')
    expect(parseTestOrigin('http://127.0.0.1:4100', true)).toBeUndefined()
    for (const raw of ['', 'http://10.0.0.1:80', 'http://localhost:4100', 'https://a.example', 'x'])
      expect(parseTestOrigin(raw, false)).toBeUndefined()
  })

  it('opens no other port', async () => {
    const fetch = createGuardedFetch({ testOrigin: 'http://127.0.0.1:4100' })
    await expect(fetch('http://127.0.0.1:4101/')).rejects.toMatchObject({ code: 'url' })
  })
})

describe('responses', () => {
  it('refuses a redirect to another origin and names it, without following', async () => {
    const seen: string[] = []
    const origin = await serve((req, res) => {
      seen.push(req.url!)
      res.writeHead(302, { location: 'https://evil.example/path?secret=1' }).end()
    })
    await expect(createGuardedFetch({ testOrigin: origin })(`${origin}/mcp`)).rejects.toMatchObject(
      { code: 'redirect', detail: 'https://evil.example' },
    )
    expect(seen).toEqual(['/mcp'])
  })

  it('stops reading at the byte limit, compressed or not', async () => {
    const origin = await serve((req, res) => {
      if (req.url === '/gzip') {
        res.writeHead(200, { 'content-encoding': 'gzip' })
        res.end(gzipSync(Buffer.alloc(5_000_000)))
      } else res.writeHead(200).end(Buffer.alloc(5_000_000))
    })
    const fetch = createGuardedFetch({ testOrigin: origin, maxBytes: 100_000 })
    for (const path of ['/gzip', '/plain']) {
      const res = await fetch(origin + path)
      await expect(res.arrayBuffer(), path).rejects.toThrow('more data')
    }
  })

  it('reads a compressed answer and posts form bodies', async () => {
    let body = ''
    let type: string | undefined
    const origin = await serve((req, res) => {
      type = req.headers['content-type']
      req.on('data', (c) => (body += c))
      req.on('end', () =>
        res.writeHead(200, { 'content-encoding': 'gzip' }).end(gzipSync('{"ok":true}')),
      )
    })
    const res = await createGuardedFetch({ testOrigin: origin })(origin, {
      method: 'POST',
      body: new URLSearchParams({ a: '1 2' }),
    })
    expect(await res.json()).toEqual({ ok: true })
    expect(body).toBe('a=1+2')
    expect(type).toContain('application/x-www-form-urlencoded')
  })

  it('gives up on silence, and at once on abort', async () => {
    const origin = await serve(() => undefined)
    await expect(
      createGuardedFetch({ testOrigin: origin, headersTimeoutMs: 40 })(origin),
    ).rejects.toMatchObject({ code: 'timeout' })
    const controller = new AbortController()
    const waiting = createGuardedFetch({ testOrigin: origin })(origin, {
      signal: controller.signal,
    })
    setTimeout(() => controller.abort(new Error('stopped')), 20)
    await expect(waiting).rejects.toThrow('stopped')
  })
})
