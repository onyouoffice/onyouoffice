import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { errorText } from '../../src/main/connections/errors'
import { createSecretStore, type Sealer } from '../../src/main/connections/secrets'
import {
  applyToolList,
  approvalFingerprint,
  connectionView,
  newConnection,
  parseConnectionsFile,
  resolveConnectionTool,
  splitSecretUrl,
  type ConnectionsFile,
} from '../../src/main/connections/store'

const file = (): ConnectionsFile => ({ v: 1, servers: [] })
const make = (name = 'Notion', into = file()) => {
  const server = newConnection(into, { name, url: 'https://a.example/mcp' })
  into.servers.push(server)
  return server
}

describe('the stored list', () => {
  it('round-trips, gives unique slugs and drops malformed entries', () => {
    const f = file()
    const first = make('Notion', f)
    make('Notion', f)
    const parsed = parseConnectionsFile(
      JSON.parse(
        JSON.stringify({
          servers: [
            ...f.servers,
            { id: 'x', slug: 'no-url' },
            { id: 'l', slug: 'local', kind: 'local', command: 'npx', args: ['-y', 'pkg'] },
            { ...first, slug: 'same-id' },
            'junk',
          ],
        }),
      ),
    )
    expect(parsed.servers.map((s) => s.slug)).toEqual(['notion', 'notion-2'])
    expect(parseConnectionsFile(undefined).servers).toEqual([])
  })

  it('keeps a tool off while the server drops and re-adds it, whatever its name', () => {
    const tools = [{ name: 'search' }, { name: '__proto__' }, { name: 'constructor' }]
    let s = { ...applyToolList(make(), tools, 1), off: ['__proto__'] }
    s = applyToolList(applyToolList(s, [tools[0]!], 2), tools, 3)
    const view = connectionView(s, { signedIn: false, hasToken: false })
    expect(view.tools.map((t) => t.on)).toEqual([true, false, true])
  })

  it('leaves out names that two tools share once cleaned up, and oversized schemas', () => {
    const f = file()
    f.servers[0] = applyToolList(
      make('N', f),
      [
        { name: 'a.b' },
        { name: 'a_b' },
        { name: 'c' },
        { name: 'huge', inputSchema: { type: 'object', description: 'x'.repeat(40_000) } },
      ],
      1,
    )
    expect(resolveConnectionTool(f, 'mcp__n__a_b')).toBeNull()
    expect(resolveConnectionTool(f, 'mcp__n__c')?.tool.name).toBe('c')
    expect(f.servers[0].tools).toHaveLength(3)
  })

  it('ties an approval to the address and the definition', () => {
    const s = applyToolList(make(), [{ name: 't', description: 'one' }], 1)
    const print = approvalFingerprint(s, s.tools[0]!)
    expect(approvalFingerprint({ ...s, name: 'Renamed' }, s.tools[0]!)).toBe(print)
    expect(approvalFingerprint({ ...s, url: 'https://b.example/mcp' }, s.tools[0]!)).not.toBe(print)
    expect(approvalFingerprint(s, { ...s.tools[0]!, description: 'two' })).not.toBe(print)
  })

  it('splits the query (often a key) from an address and refuses user:password', () => {
    expect(splitSecretUrl('https://a.example/mcp?key=s3cret#x')).toEqual({
      url: 'https://a.example/mcp',
      query: '?key=s3cret',
    })
    expect(splitSecretUrl('https://u:p@a.example/')).toBeNull()
  })
})

describe('sealed secrets', () => {
  const dir = () => mkdtempSync(join(tmpdir(), 'onyou-connections-'))
  const xor: Sealer = {
    available: () => true,
    seal: (text) => Buffer.from(text).map((b) => b ^ 7) as Buffer,
    open: (sealed) => Buffer.from(sealed.map((b) => b ^ 7)).toString(),
  }

  it('writes only sealed bytes', () => {
    const path = join(dir(), 'sealed')
    createSecretStore(path, xor).set('a', { headerValue: 'Bearer s3cret' })
    expect(readFileSync(path, 'latin1')).not.toContain('s3cret')
    expect(createSecretStore(path, xor).get('a').headerValue).toBe('Bearer s3cret')
  })

  it('refuses to store anything without secure storage, and does not keep it in memory', () => {
    const path = join(dir(), 'sealed')
    const store = createSecretStore(path, { ...xor, available: () => false })
    expect(() => store.set('a', { headerValue: 'x' })).toThrow('Secure storage')
    expect(store.get('a')).toEqual({})
    expect(existsSync(path)).toBe(false)
  })

  it('keeps a copy of a file it cannot open before writing over it', () => {
    const path = join(dir(), 'sealed')
    writeFileSync(path, 'damaged')
    createSecretStore(path, xor).set('a', { headerValue: 'x' })
    expect(readFileSync(`${path}.unreadable`, 'utf8')).toBe('damaged')
  })
})

describe('error text', () => {
  it('keeps one line, without credentials or query strings', () => {
    const text = errorText(
      new Error('Bearer abcdefghijklmnop1234 at https://a.example/mcp?key=s3cret\nstack'),
    )
    expect(text).not.toMatch(/abcdefgh|s3cret|stack/)
  })
})
