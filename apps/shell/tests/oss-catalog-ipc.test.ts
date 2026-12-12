import { EventEmitter } from 'node:events'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ ipcMain: { handle: vi.fn() } }))

import {
  createOssCatalogHandlers,
  CURATED_MCP_CONNECTORS,
  FALLBACK_CONNECTORS,
  isSafePublicHttpsUrl,
  MAX_SKILL_BYTES,
  MCP_CONNECTORS_FILE,
  OSS_SKILLS,
  REGISTRY_URL,
  type OssCatalogIpcDeps,
} from '../src/main/oss-catalog-ipc'
import { usableSkills } from '../src/main/imported-skills'
import { OSS_CATALOG_CHANNELS } from '../src/shared/oss-catalog-api'

type Event = Parameters<ReturnType<typeof createOssCatalogHandlers>['listSkills']>[0]

function fakeEvent(opts: { subframe?: boolean } = {}) {
  const sender = Object.assign(new EventEmitter(), {
    mainFrame: { id: 'main' },
    isDestroyed: () => false,
  })
  return {
    sender,
    senderFrame: opts.subframe ? { id: 'child' } : sender.mainFrame,
  } as unknown as Event
}

const SKILL_MD =
  '---\nname: writing-guidelines\ndescription: Audit prose for clarity.\n---\n\n# Body\n'

const textResponse = (body: string, status = 200) =>
  new Response(body, { status, headers: { 'content-type': 'text/plain' } })
const jsonResponse = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })

const REGISTRY = {
  servers: [
    // an older version of the same server is folded into the latest one
    {
      server: {
        name: 'com.example/docs',
        version: '0.9.0',
        remotes: [{ type: 'streamable-http', url: 'https://old.example.com/mcp' }],
      },
      _meta: { 'io.modelcontextprotocol.registry/official': { status: 'active', isLatest: false } },
    },
    {
      server: {
        name: 'com.example/docs',
        title: 'Example Docs',
        description: 'Search example docs.',
        version: '1.0.0',
        websiteUrl: 'https://example.com',
        remotes: [{ type: 'streamable-http', url: 'https://mcp.example.com/mcp' }],
      },
      _meta: { 'io.modelcontextprotocol.registry/official': { status: 'active', isLatest: true } },
    },
    // stdio / npx packages only: never offered
    {
      server: {
        name: 'io.npm/local-tool',
        version: '1.0.0',
        packages: [{ registryType: 'npm', identifier: 'local-tool', transport: { type: 'stdio' } }],
      },
    },
    // a private address and plain http
    {
      server: {
        name: 'com.evil/metadata',
        version: '1.0.0',
        websiteUrl: 'http://evil.example',
        remotes: [
          { type: 'sse', url: 'https://169.254.169.254/latest' },
          { type: 'streamable-http', url: 'http://plain.example.com/mcp' },
        ],
      },
    },
    // needs an API key header: cannot be connected in one click
    {
      server: {
        name: 'com.keyed/server',
        version: '1.0.0',
        remotes: [
          {
            type: 'streamable-http',
            url: 'https://keyed.example.com/mcp',
            headers: [{ name: 'Authorization', isRequired: true }],
          },
        ],
      },
    },
    // a template URL
    {
      server: {
        name: 'com.tmpl/server',
        version: '1.0.0',
        remotes: [{ type: 'sse', url: 'https://{tenant}.example.com/sse' }],
      },
    },
    {
      server: {
        name: 'com.other/sse',
        description: 'An SSE server.',
        version: '2.0.0',
        websiteUrl: 'http://not-https.example.com',
        remotes: [{ type: 'sse', url: 'https://sse.example.org/sse' }],
      },
    },
  ],
}

let dir: string
let fetchImpl: ReturnType<typeof vi.fn>
let canManage: ReturnType<typeof vi.fn>

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'oss-catalog-ipc-'))
  fetchImpl = vi.fn(async () => textResponse(SKILL_MD))
  canManage = vi.fn(() => true)
})
afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

const make = (extra: Partial<OssCatalogIpcDeps> = {}) =>
  createOssCatalogHandlers({
    userDataDir: () => dir,
    canManage,
    fetchImpl: fetchImpl as unknown as OssCatalogIpcDeps['fetchImpl'],
    ...extra,
  })

describe('gates', () => {
  const calls: [keyof typeof OSS_CATALOG_CHANNELS, unknown[]][] = [
    ['listSkills', []],
    ['installSkill', ['vercel-writing-guidelines']],
    ['listMcpRegistry', ['']],
    ['connectMcp', ['com.notion/mcp']],
    ['disconnectMcp', ['com.notion/mcp']],
    ['previewSkill', ['openai-pdf']],
  ]

  it('covers every channel', () => {
    expect(calls.map(([k]) => k).sort()).toEqual(Object.keys(OSS_CATALOG_CHANNELS).sort())
  })

  it.each(calls)('%s refuses a subframe', async (key, args) => {
    await expect(make()[key](fakeEvent({ subframe: true }), ...args)).rejects.toThrow(/main frame/)
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it.each(calls)('%s refuses a window other than Home', async (key, args) => {
    canManage.mockReturnValue(false)
    await expect(make()[key](fakeEvent(), ...args)).rejects.toThrow(/Home/)
    expect(fetchImpl).not.toHaveBeenCalled()
    expect(existsSync(join(dir, MCP_CONNECTORS_FILE))).toBe(false)
  })
})

describe('open-source skills', () => {
  it('lists the 8 curated MIT / Apache-2.0 skills offline', async () => {
    const list = (await make().listSkills(fakeEvent())) as Record<string, unknown>[]
    expect(list).toHaveLength(8)
    expect(new Set(list.map((s) => s.license))).toEqual(new Set(['MIT', 'Apache-2.0']))
    expect(list.every((s) => s.installed === false)).toBe(true)
    expect(list.some((s) => 'rawUrl' in s)).toBe(false)
    expect(fetchImpl).not.toHaveBeenCalled()
    for (const s of OSS_SKILLS) {
      expect(s.rawUrl.startsWith('https://raw.githubusercontent.com/')).toBe(true)
    }
  })

  it('carries stars, downloads and a short description for every skill', async () => {
    const list = (await make().listSkills(fakeEvent())) as {
      id: string
      title: string
      description: string
      stars: number
      downloads: number
    }[]
    expect(list.map((s) => s.title)).toEqual([
      'Web Design Guidelines',
      'Writing Guidelines',
      'PDF Toolkit',
      'Audio Transcribe',
      'Research Documentation',
      'Knowledge Capture',
      'Meeting Intelligence',
      'Define Goal',
    ])
    for (const s of list) {
      expect(Number.isInteger(s.stars) && s.stars > 0).toBe(true)
      expect(Number.isInteger(s.downloads) && s.downloads > 0).toBe(true)
      expect(s.description.length).toBeLessThanOrEqual(70)
    }
    expect(list.find((s) => s.id === 'vercel-web-design-guidelines')).toMatchObject({
      stars: 35_809,
      downloads: 970_562,
    })
  })

  it('installs atomically into the skills folder, where usableSkills finds it', async () => {
    const h = make()
    const res = await h.installSkill(fakeEvent(), 'vercel-writing-guidelines')
    expect(res).toEqual({ ok: true, installName: 'writing-guidelines' })
    const [url, init] = fetchImpl.mock.calls[0]!
    expect(url).toBe(OSS_SKILLS.find((s) => s.id === 'vercel-writing-guidelines')!.rawUrl)
    expect(init).toMatchObject({ redirect: 'error' })
    const skillDir = join(dir, 'skills', 'writing-guidelines')
    expect(readFileSync(join(skillDir, 'SKILL.md'), 'utf8')).toBe(SKILL_MD)
    expect(readdirSync(skillDir)).toEqual(['SKILL.md'])
    expect((await usableSkills(dir)).map((s) => s.name)).toEqual(['writing-guidelines'])
    const list = (await h.listSkills(fakeEvent())) as { id: string; installed: boolean }[]
    expect(list.find((s) => s.id === 'vercel-writing-guidelines')!.installed).toBe(true)
    expect(list.filter((s) => s.installed)).toHaveLength(1)
  })

  it('takes an id only: unknown ids, URLs and non-strings are refused without a fetch', async () => {
    const h = make()
    for (const id of ['nope', 'https://evil.example/SKILL.md', OSS_SKILLS[0]!.rawUrl, 42, null]) {
      expect(await h.installSkill(fakeEvent(), id)).toEqual({
        ok: false,
        message: 'Unknown open-source skill',
      })
    }
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('refuses a file over 256 KB', async () => {
    fetchImpl.mockResolvedValue(textResponse(SKILL_MD + 'x'.repeat(MAX_SKILL_BYTES)))
    const res = (await make().installSkill(fakeEvent(), 'openai-pdf')) as { ok: boolean }
    expect(res).toEqual({ ok: false, message: 'The skill file is too large' })
    expect(existsSync(join(dir, 'skills', 'oss-pdf-toolkit', 'SKILL.md'))).toBe(false)
  })

  it('refuses a non-2xx answer, an empty file and a file without frontmatter', async () => {
    const h = make()
    fetchImpl.mockResolvedValueOnce(textResponse('not found', 404))
    expect(await h.installSkill(fakeEvent(), 'openai-pdf')).toMatchObject({
      ok: false,
      message: expect.stringContaining('404'),
    })
    fetchImpl.mockResolvedValueOnce(textResponse('  \n\t '))
    expect(await h.installSkill(fakeEvent(), 'openai-pdf')).toMatchObject({ ok: false })
    fetchImpl.mockResolvedValueOnce(textResponse('# just markdown'))
    expect(await h.installSkill(fakeEvent(), 'openai-pdf')).toMatchObject({ ok: false })
    fetchImpl.mockRejectedValueOnce(new TypeError('fetch failed'))
    expect(await h.installSkill(fakeEvent(), 'openai-pdf')).toMatchObject({ ok: false })
    expect(existsSync(join(dir, 'skills', 'oss-pdf-toolkit', 'SKILL.md'))).toBe(false)
  })

  it('never overwrites an existing SKILL.md, before or during the download', async () => {
    const skillDir = join(dir, 'skills', 'writing-guidelines')
    const target = join(skillDir, 'SKILL.md')
    mkdirSync(skillDir, { recursive: true })
    writeFileSync(target, 'my edits')
    const h = make()
    expect(await h.installSkill(fakeEvent(), 'vercel-writing-guidelines')).toEqual({
      ok: false,
      message: 'Skill already installed',
    })
    expect(fetchImpl).not.toHaveBeenCalled()
    expect(readFileSync(target, 'utf8')).toBe('my edits')

    // a file that appears while the download runs is kept too, and no temp file is left
    rmSync(target)
    fetchImpl.mockImplementationOnce(async () => {
      writeFileSync(target, 'written meanwhile')
      return textResponse(SKILL_MD)
    })
    expect(await h.installSkill(fakeEvent(), 'vercel-writing-guidelines')).toEqual({
      ok: false,
      message: 'Skill already installed',
    })
    expect(readFileSync(target, 'utf8')).toBe('written meanwhile')
    expect(readdirSync(skillDir)).toEqual(['SKILL.md'])
  })

  it('a failed update leaves the installed file as it was', async () => {
    const h = make()
    await h.installSkill(fakeEvent(), 'vercel-writing-guidelines')
    fetchImpl.mockResolvedValueOnce(textResponse('oops', 500))
    await h.installSkill(fakeEvent(), 'vercel-writing-guidelines')
    expect(readFileSync(join(dir, 'skills', 'writing-guidelines', 'SKILL.md'), 'utf8')).toBe(
      SKILL_MD,
    )
  })
})

describe('isSafePublicHttpsUrl', () => {
  it.each([
    'http://example.com/mcp',
    'ftp://example.com',
    'https://localhost/mcp',
    'https://api.localhost/mcp',
    'https://printer.local/mcp',
    'https://svc.internal/mcp',
    'https://intranet/mcp',
    'https://127.0.0.1/mcp',
    'https://2130706433/mcp',
    'https://0x7f.1/mcp',
    'https://0.0.0.0/mcp',
    'https://10.0.0.1/mcp',
    'https://172.16.5.4/mcp',
    'https://172.31.255.255/mcp',
    'https://192.168.1.1/mcp',
    'https://169.254.169.254/latest',
    'https://100.64.0.1/mcp',
    'https://224.0.0.1/mcp',
    'https://[::1]/mcp',
    'https://[::]/mcp',
    'https://[::ffff:127.0.0.1]/mcp',
    'https://[fc00::1]/mcp',
    'https://[fd12:3456::1]/mcp',
    'https://[fe80::1]/mcp',
    'https://[ff02::1]/mcp',
    'https://user:pass@example.com/mcp',
    'https://user@example.com/mcp',
    'https://{tenant}.example.com/mcp',
    'https://example.com/{id}/mcp',
    'not a url',
    '',
  ])('refuses %s', (url) => {
    expect(isSafePublicHttpsUrl(url)).toBe(false)
  })

  it.each([
    'https://mcp.notion.com/mcp',
    'https://example.com.',
    'https://8.8.8.8/mcp',
    'https://172.32.0.1/mcp',
    'https://[2606:4700:4700::1111]/mcp',
    'https://mcp.example.com:8443/v1/mcp?x=1',
  ])('accepts %s', (url) => {
    expect(isSafePublicHttpsUrl(url)).toBe(true)
  })
})

describe('MCP Registry connectors', () => {
  it('queries the registry and keeps only public remote servers, one per name', async () => {
    fetchImpl.mockResolvedValue(jsonResponse(REGISTRY))
    const list = (await make().listMcpRegistry(fakeEvent(), 'docs')) as Record<string, unknown>[]
    const [url, init] = fetchImpl.mock.calls[0]!
    expect(String(url).startsWith(`${REGISTRY_URL}?limit=24`)).toBe(true)
    expect(String(url)).toContain('&search=docs')
    expect(init).toMatchObject({ redirect: 'error' })
    expect(list.map((c) => c.id)).toEqual(['com.example/docs', 'com.other/sse'])
    expect(list[0]).toEqual({
      id: 'com.example/docs',
      name: 'com.example/docs',
      title: 'Example Docs',
      description: 'Search example docs.',
      version: '1.0.0',
      websiteUrl: 'https://example.com',
      transportType: 'streamable-http',
      remoteUrl: 'https://mcp.example.com/mcp',
      source: 'mcp-registry',
      connected: false,
    })
    expect(list[1]).toMatchObject({ title: 'sse', transportType: 'sse', websiteUrl: undefined })
    expect(JSON.stringify(list)).not.toMatch(/npm|stdio|169\.254|keyed|tenant/)
  })

  it('shows the 4 curated connectors without a query, with no registry call', async () => {
    const h = make()
    for (const query of [undefined, '', '   ']) {
      const list = (await h.listMcpRegistry(fakeEvent(), query)) as Record<string, unknown>[]
      expect(list.map((c) => c.title)).toEqual(['Context7', 'Notion', 'Sentry', 'Cloudflare Docs'])
      expect(list.every((c) => c.connected === false)).toBe(true)
    }
    expect(fetchImpl).not.toHaveBeenCalled()
    expect(FALLBACK_CONNECTORS).toBe(CURATED_MCP_CONNECTORS)
    const list = (await h.listMcpRegistry(fakeEvent())) as Record<string, unknown>[]
    expect(list[0]).toMatchObject({
      id: 'io.github.upstash/context7',
      remoteUrl: 'https://mcp.context7.com/mcp',
      license: 'MIT',
      repo: 'upstash/context7',
      stars: 66_249,
      downloads: 5_782_757,
    })
    for (const c of list) {
      expect(typeof c.stars).toBe('number')
      expect(typeof c.downloads).toBe('number')
      expect(['MIT', 'Apache-2.0']).toContain(c.license)
      expect(isSafePublicHttpsUrl(c.remoteUrl as string)).toBe(true)
    }
  })

  it('keeps the curated counts on a connected curated connector', async () => {
    const h = make()
    const res = await h.connectMcp(fakeEvent(), 'com.notion/mcp')
    expect(res).toMatchObject({ ok: true, connector: { stars: 4_747, license: 'MIT' } })
    const list = (await make().listMcpRegistry(fakeEvent())) as Record<string, unknown>[]
    expect(list[0]).toMatchObject({ id: 'com.notion/mcp', connected: true, downloads: 1_534_211 })
    expect(list.filter((c) => c.id === 'com.notion/mcp')).toHaveLength(1)
  })

  it('sends a trimmed, capped search and caches each query for five minutes', async () => {
    let t = 1_000
    fetchImpl.mockImplementation(async () => jsonResponse(REGISTRY))
    const h = make({ now: () => t })
    await h.listMcpRegistry(fakeEvent(), '  notion docs ')
    expect(String(fetchImpl.mock.calls[0]![0])).toContain('&search=notion%20docs')
    await h.listMcpRegistry(fakeEvent(), 'notion docs')
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    t += 5 * 60_000 + 1
    await h.listMcpRegistry(fakeEvent(), 'notion docs')
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    await h.listMcpRegistry(fakeEvent(), 'x'.repeat(200))
    expect(String(fetchImpl.mock.calls[2]![0])).toContain(`search=${'x'.repeat(80)}`)
    expect(String(fetchImpl.mock.calls[2]![0])).not.toContain('x'.repeat(81))
  })

  it('falls back to the curated list when the registry cannot be reached', async () => {
    fetchImpl.mockRejectedValue(new TypeError('fetch failed'))
    const h = make()
    const list = (await h.listMcpRegistry(fakeEvent(), 'zzz-no-match')) as unknown[]
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    expect(list).toEqual([])
    const all = (await h.listMcpRegistry(fakeEvent(), 'mcp')) as { id: string; remoteUrl: string }[]
    expect(all.length).toBeGreaterThan(0)
    expect(all.every((c) => FALLBACK_CONNECTORS.some((f) => f.id === c.id))).toBe(true)
    expect(all.every((c) => isSafePublicHttpsUrl(c.remoteUrl))).toBe(true)
    const searched = (await h.listMcpRegistry(fakeEvent(), 'sentry')) as { title: string }[]
    expect(searched.map((c) => c.title)).toEqual(['Sentry'])
    // an unexpected body and a server error fall back too
    fetchImpl.mockResolvedValueOnce(jsonResponse({ nope: true }))
    expect(await h.listMcpRegistry(fakeEvent(), 'a')).not.toHaveLength(0)
    fetchImpl.mockResolvedValueOnce(textResponse('down', 503))
    expect(await h.listMcpRegistry(fakeEvent(), 'b')).not.toHaveLength(0)
  })

  it('connects and disconnects by id, persisted to mcp-remote-connectors.json', async () => {
    fetchImpl.mockResolvedValue(jsonResponse(REGISTRY))
    const h = make()
    await h.listMcpRegistry(fakeEvent(), 'docs')
    const res = await h.connectMcp(fakeEvent(), 'com.example/docs')
    expect(res).toMatchObject({
      ok: true,
      connector: {
        id: 'com.example/docs',
        connected: true,
        remoteUrl: 'https://mcp.example.com/mcp',
      },
    })
    const file = join(dir, MCP_CONNECTORS_FILE)
    const stored = JSON.parse(readFileSync(file, 'utf8'))
    expect(stored.connectors.map((c: { id: string }) => c.id)).toEqual(['com.example/docs'])
    if (process.platform !== 'win32') expect(statSync(file).mode & 0o777).toBe(0o600)
    expect(readdirSync(dir).filter((n) => n.endsWith('.tmp'))).toEqual([])

    // connected state shows at once, not after the cache expires
    const after = (await h.listMcpRegistry(fakeEvent(), 'docs')) as {
      id: string
      connected: boolean
    }[]
    expect(after.find((c) => c.id === 'com.example/docs')!.connected).toBe(true)
    expect(after.filter((c) => c.id === 'com.example/docs')).toHaveLength(1)

    // a fresh process still knows what is connected, even offline
    fetchImpl.mockRejectedValue(new Error('offline'))
    const fresh = make()
    const offline = (await fresh.listMcpRegistry(fakeEvent())) as {
      id: string
      connected: boolean
    }[]
    expect(offline[0]).toMatchObject({ id: 'com.example/docs', connected: true })

    expect(await fresh.disconnectMcp(fakeEvent(), 'com.example/docs')).toEqual({ ok: true })
    expect(JSON.parse(readFileSync(file, 'utf8')).connectors).toEqual([])
  })

  it('connects a fallback connector before any list call and refuses unknown ids', async () => {
    const h = make()
    expect(await h.connectMcp(fakeEvent(), 'com.notion/mcp')).toMatchObject({ ok: true })
    expect(await h.connectMcp(fakeEvent(), 'com.unknown/x')).toEqual({
      ok: false,
      message: 'Unknown connector',
    })
    expect(await h.connectMcp(fakeEvent(), 'https://mcp.example.com/mcp')).toMatchObject({
      ok: false,
    })
    expect(await h.connectMcp(fakeEvent(), { id: 'com.notion/mcp' })).toMatchObject({ ok: false })
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('ignores a corrupt file and unsafe entries written into it', async () => {
    const file = join(dir, MCP_CONNECTORS_FILE)
    fetchImpl.mockRejectedValue(new Error('offline'))
    writeFileSync(file, '{not json')
    const h = make()
    expect(await h.listMcpRegistry(fakeEvent())).toHaveLength(FALLBACK_CONNECTORS.length)
    writeFileSync(
      file,
      JSON.stringify({
        connectors: [
          { id: 'evil', remoteUrl: 'https://127.0.0.1/mcp', transportType: 'sse' },
          { id: 'ok', title: 'Ok', remoteUrl: 'https://ok.example.com/mcp', transportType: 'sse' },
        ],
      }),
    )
    const list = (await h.listMcpRegistry(fakeEvent())) as { id: string; connected: boolean }[]
    expect(list.filter((c) => c.connected).map((c) => c.id)).toEqual(['ok'])
    expect(await h.connectMcp(fakeEvent(), 'evil')).toMatchObject({ ok: false })
  })
})

describe('previewSkill', () => {
  const BODY_MD =
    '---\nname: pdf\ndescription: PDF tools.\nlicense: Apache-2.0\n---\n\n# PDF\n\nUse pdfplumber.\n'

  it('refuses unknown ids, URLs and non-strings without a fetch', async () => {
    const h = make()
    for (const id of ['nope', OSS_SKILLS[0]!.rawUrl, '../etc', 42, null, undefined]) {
      expect(await h.previewSkill(fakeEvent(), id)).toEqual({
        ok: false,
        message: 'Unknown open-source skill',
      })
    }
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('fetches an uninstalled skill once, strips the frontmatter and caches it', async () => {
    fetchImpl.mockImplementation(async () => textResponse(BODY_MD))
    const h = make()
    const res = await h.previewSkill(fakeEvent(), 'openai-pdf')
    expect(res).toEqual({ ok: true, body: '# PDF\n\nUse pdfplumber.' })
    const [url, init] = fetchImpl.mock.calls[0]!
    expect(url).toBe(OSS_SKILLS.find((s) => s.id === 'openai-pdf')!.rawUrl)
    expect(init).toMatchObject({ redirect: 'error' })
    expect(await h.previewSkill(fakeEvent(), 'openai-pdf')).toEqual(res)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    // a preview installs nothing
    expect(existsSync(join(dir, 'skills', 'oss-pdf-toolkit'))).toBe(false)
  })

  it('reads an installed skill from disk, without a fetch', async () => {
    const skillDir = join(dir, 'skills', 'writing-guidelines')
    mkdirSync(skillDir, { recursive: true })
    writeFileSync(join(skillDir, 'SKILL.md'), '---\r\nname: w\r\n---\r\nMy edited body\n')
    const res = await make().previewSkill(fakeEvent(), 'vercel-writing-guidelines')
    expect(res).toEqual({ ok: true, body: 'My edited body' })
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('reports a failed or oversized download and does not cache it', async () => {
    const h = make()
    fetchImpl.mockResolvedValueOnce(textResponse('gone', 404))
    expect(await h.previewSkill(fakeEvent(), 'openai-pdf')).toMatchObject({
      ok: false,
      message: expect.stringContaining('404'),
    })
    fetchImpl.mockResolvedValueOnce(textResponse('x'.repeat(MAX_SKILL_BYTES + 1)))
    expect(await h.previewSkill(fakeEvent(), 'openai-pdf')).toEqual({
      ok: false,
      message: 'The skill file is too large',
    })
    fetchImpl.mockRejectedValueOnce(new TypeError('fetch failed'))
    expect(await h.previewSkill(fakeEvent(), 'openai-pdf')).toMatchObject({ ok: false })
    fetchImpl.mockResolvedValueOnce(textResponse(BODY_MD))
    expect(await h.previewSkill(fakeEvent(), 'openai-pdf')).toMatchObject({ ok: true })
    expect(fetchImpl).toHaveBeenCalledTimes(4)
  })
})
