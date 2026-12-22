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
  isSafePublicHttpsUrl,
  MAX_SKILL_BYTES,
  MCP_CONNECTORS_FILE,
  OSS_SKILLS,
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
    ['listConnectors', []],
    ['forgetConnector', ['com.notion/mcp']],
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

describe('connectors', () => {
  const file = () => join(dir, MCP_CONNECTORS_FILE)
  /** the file as 0.9.7 wrote it */
  const save = (...connectors: unknown[]) =>
    writeFileSync(file(), JSON.stringify({ version: 1, connectors }))
  const NOTION = {
    id: 'com.notion/mcp',
    name: 'com.notion/mcp',
    title: 'Notion',
    description: 'Search, read, and update Notion pages and databases.',
    version: '',
    transportType: 'streamable-http',
    remoteUrl: 'https://mcp.notion.com/mcp',
    source: 'mcp-registry',
  }
  const list = async () =>
    (await make().listConnectors(fakeEvent())) as { id: string; saved: boolean }[]

  it('offers the four checked servers and contacts nothing', async () => {
    const all = (await make().listConnectors(fakeEvent())) as Record<string, unknown>[]
    expect(all.map((c) => [c.title, c.remoteUrl, c.saved])).toEqual([
      ['Context7', 'https://mcp.context7.com/mcp', false],
      ['Notion', 'https://mcp.notion.com/mcp', false],
      ['Sentry', 'https://mcp.sentry.dev/mcp', false],
      ['Cloudflare Docs', 'https://docs.mcp.cloudflare.com/mcp', false],
    ])
    for (const c of all) {
      expect(typeof c.stars).toBe('number')
      expect(typeof c.downloads).toBe('number')
      expect(['MIT', 'Apache-2.0']).toContain(c.license)
      expect(isSafePublicHttpsUrl(c.remoteUrl as string)).toBe(true)
    }
    expect(fetchImpl).not.toHaveBeenCalled()
    expect(existsSync(file())).toBe(false)
  })

  it('lists what 0.9.7 saved as saved, once, with the curated details', async () => {
    const own = { ...NOTION, id: 'com.example/docs', remoteUrl: 'https://mcp.example.com/mcp' }
    save(NOTION, own, NOTION)
    const before = readFileSync(file(), 'utf8')
    const all = await list()
    expect(all.filter((c) => c.saved).map((c) => c.id)).toEqual([NOTION.id, own.id])
    expect(all[0]).toMatchObject({ stars: 4_747, license: 'MIT', repo: expect.any(String) })
    expect(all[1]).not.toHaveProperty('repo')
    expect(all).toHaveLength(CURATED_MCP_CONNECTORS.length + 1)
    expect(all.every((c) => !('connected' in c))).toBe(true)
    // listing never rewrites the file
    expect(readFileSync(file(), 'utf8')).toBe(before)
  })

  it('forgets one saved address and leaves the others as they were', async () => {
    const unusable = { id: 'later', remoteUrl: 'https://{tenant}.example.com/mcp', extra: 1 }
    save(NOTION, unusable)
    expect(await make().forgetConnector(fakeEvent(), NOTION.id)).toEqual({ ok: true })
    expect(JSON.parse(readFileSync(file(), 'utf8')).connectors).toEqual([unusable])
    if (process.platform !== 'win32') expect(statSync(file()).mode & 0o777).toBe(0o600)
    expect(readdirSync(dir).filter((n) => n.endsWith('.tmp'))).toEqual([])
    expect((await list()).find((c) => c.id === NOTION.id)).toMatchObject({ saved: false })
    // an unknown id changes nothing
    expect(await make().forgetConnector(fakeEvent(), 'nope')).toEqual({ ok: true })
    expect(await make().forgetConnector(fakeEvent(), { id: 'later' })).toMatchObject({ ok: false })
    expect(JSON.parse(readFileSync(file(), 'utf8')).connectors).toHaveLength(1)
  })

  it('ignores unsafe entries and never overwrites a file it cannot read', async () => {
    save({ id: 'evil', remoteUrl: 'https://127.0.0.1/mcp', transportType: 'sse' })
    expect((await list()).some((c) => c.saved)).toBe(false)
    writeFileSync(file(), '{not json')
    expect(await list()).toHaveLength(CURATED_MCP_CONNECTORS.length)
    expect(await make().forgetConnector(fakeEvent(), NOTION.id)).toMatchObject({ ok: false })
    expect(readFileSync(file(), 'utf8')).toBe('{not json')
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
