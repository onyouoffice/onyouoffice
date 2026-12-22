// Home › Plugins › open-source catalogs.
//
// Skills: a curated, fixed list of MIT / Apache-2.0 SKILL.md files. The
// renderer names an entry by id only; the download URL never comes from it.
// The file is fetched from raw.githubusercontent.com with a byte cap, checked
// for SKILL.md frontmatter and written atomically into `<userData>/skills/`,
// where the existing skill engine picks it up.
//
// Connectors: a curated list of remote (HTTPS) servers. Adding one goes through
// the connection hub (connections/); this file only lists them, together with
// the addresses versions up to 0.9.7 saved in
// `<userData>/mcp-remote-connectors.json` without connecting to them.
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { link, mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { isIP } from 'node:net'
import { dirname, join } from 'node:path'
import { ipcMain, type IpcMainInvokeEvent, type WebContents } from 'electron'
import { parseSkillFrontmatter } from '@genoffice/agent-core'
import { fromMainFrame, readFileCapped } from './cloud-drive-ipc'
import { skillsRoot } from './imported-skills'
import {
  OSS_CATALOG_CHANNELS,
  type OssCatalogResult,
  type OssCatalogSkill,
  type OssMcpConnector,
} from '../shared/oss-catalog-api'

export const MCP_CONNECTORS_FILE = 'mcp-remote-connectors.json'
export const MAX_SKILL_BYTES = 256 * 1024
const INSTALL_NAME = /^[a-z0-9][a-z0-9-]*$/
const MAX_TEXT = 300

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>

// ---------------------------------------------------------------------------
// Curated skills
// ---------------------------------------------------------------------------

interface SkillEntry extends Omit<OssCatalogSkill, 'installed'> {
  rawUrl: string
}

const RAW = 'https://raw.githubusercontent.com'
const OPENAI_CURATED = `${RAW}/openai/skills/main/skills/.curated`

/** stars: GitHub; downloads: skills.sh install counts */
export const OSS_SKILLS: readonly SkillEntry[] = [
  {
    id: 'vercel-web-design-guidelines',
    installName: 'web-design-guidelines',
    title: 'Web Design Guidelines',
    description: 'Review UI layout, typography, spacing, and accessibility rules.',
    repo: 'vercel-labs/agent-skills',
    license: 'MIT',
    category: 'design',
    stars: 35_809,
    downloads: 970_562,
    rawUrl: `${RAW}/vercel-labs/agent-skills/main/skills/web-design-guidelines/SKILL.md`,
  },
  {
    id: 'vercel-writing-guidelines',
    installName: 'writing-guidelines',
    title: 'Writing Guidelines',
    description: 'Audit documents for clear structure, active voice, and tone.',
    repo: 'vercel-labs/agent-skills',
    license: 'MIT',
    category: 'writing',
    stars: 35_809,
    downloads: 155_710,
    rawUrl: `${RAW}/vercel-labs/agent-skills/main/skills/writing-guidelines/SKILL.md`,
  },
  {
    id: 'openai-pdf',
    installName: 'oss-pdf-toolkit',
    title: 'PDF Toolkit',
    description: 'Extract text, tables, and structured data from PDF files.',
    repo: 'openai/skills',
    license: 'Apache-2.0',
    category: 'office',
    stars: 29_444,
    downloads: 14_400,
    rawUrl: `${OPENAI_CURATED}/pdf/SKILL.md`,
  },
  {
    id: 'openai-transcribe',
    installName: 'transcribe',
    title: 'Audio Transcribe',
    description: 'Turn audio recordings and voice memos into clean transcripts.',
    repo: 'openai/skills',
    license: 'Apache-2.0',
    category: 'office',
    stars: 29_444,
    downloads: 4_500,
    rawUrl: `${OPENAI_CURATED}/transcribe/SKILL.md`,
  },
  {
    id: 'openai-notion-research',
    installName: 'notion-research-documentation',
    title: 'Research Documentation',
    description: 'Synthesize scattered notes and sources into research briefs.',
    repo: 'openai/skills',
    license: 'MIT',
    category: 'research',
    stars: 29_444,
    downloads: 4_200,
    rawUrl: `${OPENAI_CURATED}/notion-research-documentation/SKILL.md`,
  },
  {
    id: 'openai-notion-knowledge',
    installName: 'notion-knowledge-capture',
    title: 'Knowledge Capture',
    description: 'Capture team decisions, FAQs, and workflows as reusable docs.',
    repo: 'openai/skills',
    license: 'MIT',
    category: 'office',
    stars: 29_444,
    downloads: 4_000,
    rawUrl: `${OPENAI_CURATED}/notion-knowledge-capture/SKILL.md`,
  },
  {
    id: 'openai-notion-meeting',
    installName: 'notion-meeting-intelligence',
    title: 'Meeting Intelligence',
    description: 'Prepare agendas and structured post-meeting action summaries.',
    repo: 'openai/skills',
    license: 'MIT',
    category: 'office',
    stars: 29_444,
    downloads: 3_600,
    rawUrl: `${OPENAI_CURATED}/notion-meeting-intelligence/SKILL.md`,
  },
  {
    id: 'openai-define-goal',
    installName: 'define-goal',
    title: 'Define Goal',
    description: 'Turn rough ideas into measurable goals, scope, and milestones.',
    repo: 'openai/skills',
    license: 'Apache-2.0',
    category: 'strategy',
    stars: 29_444,
    downloads: 3_400,
    rawUrl: `${OPENAI_CURATED}/define-goal/SKILL.md`,
  },
]

// ---------------------------------------------------------------------------
// URL safety
// ---------------------------------------------------------------------------

function isPrivateIPv4(host: string): boolean {
  const o = host.split('.').map(Number)
  const [a, b] = o as [number, number, number, number]
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && o[2] === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  )
}

function isPrivateIPv6(host: string): boolean {
  const h = host.toLowerCase()
  // `::`, `::1`, IPv4-compatible and IPv4-mapped (`::ffff:…`) forms all start with `::`
  if (h.startsWith('::')) return true
  if (/^0{1,4}:/.test(h)) return true
  if (/^f[cd]/.test(h)) return true // fc00::/7 unique local
  if (/^fe[89ab]/.test(h)) return true // fe80::/10 link-local
  if (/^fec|^fed|^fee|^fef/.test(h)) return true // deprecated site-local
  if (h.startsWith('ff')) return true // multicast
  if (h.startsWith('64:ff9b:')) return true // NAT64 to any IPv4
  if (h.startsWith('2001:db8:')) return true // documentation
  return false
}

/**
 * A public `https:` URL a remote connector may point at: no credentials, no
 * template placeholders, no loopback / private / link-local / CGNAT / ULA /
 * multicast literal and no local-only host name. The parsed host is tested,
 * so `https://2130706433/` (which URL turns into 127.0.0.1) is refused too.
 */
export function isSafePublicHttpsUrl(raw: string): boolean {
  if (typeof raw !== 'string' || raw.length > 2048 || /[{}\s]/.test(raw)) return false
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return false
  }
  if (url.protocol !== 'https:' || url.username || url.password) return false
  if (/%7b|%7d/i.test(url.href)) return false
  let host = url.hostname.toLowerCase()
  if (host.startsWith('[') && host.endsWith(']')) host = host.slice(1, -1)
  host = host.replace(/\.$/, '')
  if (!host) return false
  const family = isIP(host)
  if (family === 4) return !isPrivateIPv4(host)
  if (family === 6) return !isPrivateIPv6(host)
  if (host.includes(':')) return false
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.home.arpa')
  ) {
    return false
  }
  // a single-label name only resolves on a local network
  return host.includes('.')
}

// ---------------------------------------------------------------------------
// Fetching
// ---------------------------------------------------------------------------

class TooLargeError extends Error {}

/** the body as text, cancelled as soon as it passes `cap` bytes */
export async function readCapped(res: Response, cap: number): Promise<string> {
  const declared = Number(res.headers.get('content-length') ?? '')
  if (Number.isFinite(declared) && declared > cap) {
    await res.body?.cancel().catch(() => {})
    throw new TooLargeError('response too large')
  }
  if (!res.body) {
    const buf = Buffer.from(await res.arrayBuffer())
    if (buf.byteLength > cap) throw new TooLargeError('response too large')
    return buf.toString('utf8')
  }
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > cap) {
      await reader.cancel().catch(() => {})
      throw new TooLargeError('response too large')
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks).toString('utf8')
}

/** temp file in the same folder, then rename: a reader sees the old or the new file */
async function writeAtomic(path: string, data: string, mode?: number): Promise<void> {
  await mkdir(dirname(path), { recursive: true })
  const tmp = `${path}.${randomBytes(6).toString('hex')}.tmp`
  try {
    await writeFile(tmp, data, mode === undefined ? undefined : { mode })
    await rename(tmp, path)
  } catch (error) {
    await unlink(tmp).catch(() => {})
    throw error
  }
}

export class AlreadyExistsError extends Error {}

/**
 * Write `path` only if nothing is there: the full file goes to a temp sibling
 * and is hard-linked into place, which fails with EEXIST instead of replacing
 * a file that appeared meanwhile. A filesystem without hard links falls back
 * to an exclusive (`wx`) create. The temp file is always removed.
 */
export async function writeNewFile(path: string, data: string): Promise<void> {
  const tmp = `${path}.${randomBytes(6).toString('hex')}.tmp`
  try {
    await writeFile(tmp, data, { flag: 'wx' })
    try {
      await link(tmp, path)
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (code === 'EEXIST') throw new AlreadyExistsError('already exists')
      if (code !== 'EPERM' && code !== 'ENOTSUP' && code !== 'ENOSYS' && code !== 'EXDEV') {
        throw error
      }
      try {
        await writeFile(path, data, { flag: 'wx' })
      } catch (inner) {
        if ((inner as NodeJS.ErrnoException).code === 'EEXIST') {
          throw new AlreadyExistsError('already exists')
        }
        throw inner
      }
    }
  } finally {
    await unlink(tmp).catch(() => {})
  }
}

// ---------------------------------------------------------------------------
// Connectors
// ---------------------------------------------------------------------------

type ConnectorEntry = Omit<OssMcpConnector, 'saved'>

const curated = (
  e: Pick<
    ConnectorEntry,
    'id' | 'title' | 'description' | 'remoteUrl' | 'license' | 'repo' | 'stars' | 'downloads'
  > & { websiteUrl?: string },
): ConnectorEntry => ({
  name: e.id,
  version: '',
  transportType: 'streamable-http',
  ...e,
})

/**
 * The connectors Plugins offers: servers their makers run at a public HTTPS
 * address, which either need no account or sign in through the browser with
 * dynamic client registration, the one kind of sign-in the connection hub has.
 * Check an address that way before adding it here.
 * stars: GitHub; downloads: npm, last month.
 */
export const CURATED_MCP_CONNECTORS: readonly ConnectorEntry[] = [
  curated({
    id: 'io.github.upstash/context7',
    title: 'Context7',
    description: 'Up-to-date official documentation and code references.',
    remoteUrl: 'https://mcp.context7.com/mcp',
    websiteUrl: 'https://context7.com',
    license: 'MIT',
    repo: 'upstash/context7',
    stars: 66_249,
    downloads: 5_782_757,
  }),
  curated({
    id: 'com.notion/mcp',
    title: 'Notion',
    description: 'Search, read, and update Notion pages and databases.',
    remoteUrl: 'https://mcp.notion.com/mcp',
    websiteUrl: 'https://www.notion.so',
    license: 'MIT',
    repo: 'makenotion/notion-mcp-server',
    stars: 4_747,
    downloads: 1_534_211,
  }),
  curated({
    id: 'dev.sentry/mcp',
    title: 'Sentry',
    description: 'Inspect production issues, traces, and release health.',
    remoteUrl: 'https://mcp.sentry.dev/mcp',
    websiteUrl: 'https://sentry.io',
    license: 'Apache-2.0',
    repo: 'getsentry/sentry-mcp',
    stars: 990,
    downloads: 1_086_276,
  }),
  curated({
    id: 'com.cloudflare/docs-mcp',
    title: 'Cloudflare Docs',
    description: 'Search Cloudflare platform docs and Workers references.',
    remoteUrl: 'https://docs.mcp.cloudflare.com/mcp',
    websiteUrl: 'https://developers.cloudflare.com',
    license: 'Apache-2.0',
    repo: 'cloudflare/mcp-server-cloudflare',
    stars: 4_526,
    downloads: 10_088,
  }),
]

const CURATED_META = new Map(
  CURATED_MCP_CONNECTORS.map((c) => [
    c.id,
    { license: c.license, repo: c.repo, stars: c.stars, downloads: c.downloads },
  ]),
)

/** a stored entry with the curated license, repo and counts, when it is one of ours */
const withMeta = <T extends ConnectorEntry>(e: T): T => {
  const meta = CURATED_META.get(e.id)
  return meta ? { ...e, ...meta } : e
}

const text = (v: unknown, max = MAX_TEXT): string =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''

function isStoredEntry(v: unknown): v is ConnectorEntry {
  const e = v as Partial<ConnectorEntry> | null
  return (
    !!e &&
    typeof e.id === 'string' &&
    !!e.id &&
    typeof e.remoteUrl === 'string' &&
    isSafePublicHttpsUrl(e.remoteUrl) &&
    (e.transportType === 'streamable-http' || e.transportType === 'sse')
  )
}

function cleanStored(e: ConnectorEntry): ConnectorEntry {
  return {
    id: e.id,
    name: text(e.name, 200) || e.id,
    title: text(e.title, 120) || e.id,
    description: text(e.description),
    version: text(e.version, 40),
    websiteUrl:
      typeof e.websiteUrl === 'string' && isSafePublicHttpsUrl(e.websiteUrl)
        ? e.websiteUrl
        : undefined,
    transportType: e.transportType,
    remoteUrl: e.remoteUrl,
  }
}

/** a SKILL.md without its YAML frontmatter */
export const stripFrontmatter = (raw: string): string =>
  raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '').trim()

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

export interface OssCatalogIpcDeps {
  userDataDir: () => string
  /** Plugins lives on Home: only that window may drive it */
  canManage: (sender: WebContents) => boolean
  fetchImpl?: FetchLike
}

type Handler = (event: IpcMainInvokeEvent, ...args: unknown[]) => Promise<unknown>

const fail = (message: string) => ({ ok: false as const, message })

export function createOssCatalogHandlers(deps: OssCatalogIpcDeps) {
  const fetchImpl: FetchLike = deps.fetchImpl ?? ((url, init) => fetch(url, init))
  /** SKILL.md bodies fetched for a preview, by skill id */
  const previewCache = new Map<string, string>()
  let writes: Promise<unknown> = Promise.resolve()

  const gate = (event: IpcMainInvokeEvent) => {
    if (!fromMainFrame(event)) throw new Error('plugins are only available to the main frame')
    if (!deps.canManage(event.sender)) throw new Error('plugins are managed from Home')
  }

  const connectorsPath = () => join(deps.userDataDir(), MCP_CONNECTORS_FILE)

  /** the file's list as it is, entries this version cannot use included */
  const readStored = async (): Promise<unknown[]> => {
    let raw: string
    try {
      raw = await readFile(connectorsPath(), 'utf8')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
      throw error
    }
    const list = (JSON.parse(raw) as { connectors?: unknown } | null)?.connectors
    return Array.isArray(list) ? list : []
  }

  /**
   * The addresses versions up to 0.9.7 saved without connecting to them.
   * Nothing adds to this file any more.
   */
  const readSaved = async (): Promise<ConnectorEntry[]> => {
    const seen = new Set<string>()
    const list = await readStored().catch((): unknown[] => [])
    return list.filter(isStoredEntry).flatMap((e) => {
      if (seen.has(e.id)) return []
      seen.add(e.id)
      return [cleanStored(e)]
    })
  }

  const skills = (): OssCatalogSkill[] => {
    const root = skillsRoot(deps.userDataDir())
    return OSS_SKILLS.map(({ rawUrl: _rawUrl, ...entry }) => ({
      ...entry,
      installed: existsSync(join(root, entry.installName, 'SKILL.md')),
    }))
  }

  const handlers: Record<keyof typeof OSS_CATALOG_CHANNELS, Handler> = {
    async listSkills(event) {
      gate(event)
      return skills()
    },

    async installSkill(event, id): Promise<OssCatalogResult<{ installName: string }>> {
      gate(event)
      if (typeof id !== 'string') return fail('Unknown open-source skill')
      const entry = OSS_SKILLS.find((s) => s.id === id)
      if (!entry) return fail('Unknown open-source skill')
      if (!INSTALL_NAME.test(entry.installName)) return fail('Invalid skill name')
      const dir = join(skillsRoot(deps.userDataDir()), entry.installName)
      const target = join(dir, 'SKILL.md')
      // a SKILL.md already there may be the user's own edit: it is never replaced
      if (existsSync(target)) return fail('Skill already installed')
      let body: string
      try {
        const res = await fetchImpl(entry.rawUrl, {
          redirect: 'error',
          signal: AbortSignal.timeout(8_000),
          headers: { Accept: 'text/plain, text/markdown' },
        })
        if (!res.ok) {
          await res.body?.cancel().catch(() => {})
          return fail(`Download failed (HTTP ${res.status})`)
        }
        body = await readCapped(res, MAX_SKILL_BYTES)
      } catch (error) {
        if (error instanceof TooLargeError) return fail('The skill file is too large')
        return fail('Could not download the skill. Check your connection and try again.')
      }
      if (!body.trim()) return fail('The skill file is empty')
      if (!parseSkillFrontmatter(body)) return fail('The download is not a valid SKILL.md')
      try {
        await mkdir(dir, { recursive: true })
        await writeNewFile(target, body)
      } catch (error) {
        if (error instanceof AlreadyExistsError) return fail('Skill already installed')
        return fail(`Could not save the skill: ${(error as Error).message}`)
      }
      return { ok: true, installName: entry.installName }
    },

    async listConnectors(event): Promise<OssMcpConnector[]> {
      gate(event)
      const saved = await readSaved()
      const ids = new Set(saved.map((c) => c.id))
      const urls = new Set(saved.map((c) => c.remoteUrl))
      return [
        ...saved.map((c) => ({ ...withMeta(c), saved: true })),
        ...CURATED_MCP_CONNECTORS.filter((c) => !ids.has(c.id) && !urls.has(c.remoteUrl)).map(
          (c) => ({ ...c, saved: false }),
        ),
      ]
    },

    async forgetConnector(event, id): Promise<OssCatalogResult> {
      gate(event)
      if (typeof id !== 'string' || !id) return fail('Unknown connector')
      // read-modify-write, one at a time; the other entries stay as they are
      const next = writes.then(async () => {
        const list = await readStored()
        const kept = list.filter((c) => (c as { id?: unknown } | null)?.id !== id)
        if (kept.length === list.length) return
        await writeAtomic(
          connectorsPath(),
          `${JSON.stringify({ version: 1, connectors: kept }, null, 2)}\n`,
          0o600,
        )
      })
      writes = next.catch(() => {})
      try {
        await next
      } catch (error) {
        return fail(`Could not save the connector list: ${(error as Error).message}`)
      }
      return { ok: true }
    },

    async previewSkill(event, id): Promise<OssCatalogResult<{ body: string }>> {
      gate(event)
      const entry = typeof id === 'string' ? OSS_SKILLS.find((s) => s.id === id) : undefined
      if (!entry || !INSTALL_NAME.test(entry.installName)) return fail('Unknown open-source skill')
      const local = join(skillsRoot(deps.userDataDir()), entry.installName, 'SKILL.md')
      let raw: string | undefined
      if (existsSync(local)) {
        try {
          raw = new TextDecoder().decode(await readFileCapped(local, MAX_SKILL_BYTES))
        } catch (error) {
          if (/too large|exceeds/i.test((error as Error).message)) {
            return fail('The skill file is too large')
          }
          raw = undefined
        }
      }
      if (raw === undefined) raw = previewCache.get(entry.id)
      if (raw === undefined) {
        try {
          const res = await fetchImpl(entry.rawUrl, {
            redirect: 'error',
            signal: AbortSignal.timeout(8_000),
            headers: { Accept: 'text/plain, text/markdown' },
          })
          if (!res.ok) {
            await res.body?.cancel().catch(() => {})
            return fail(`Download failed (HTTP ${res.status})`)
          }
          raw = await readCapped(res, MAX_SKILL_BYTES)
        } catch (error) {
          if (error instanceof TooLargeError) return fail('The skill file is too large')
          return fail('Could not load the skill. Check your connection and try again.')
        }
        previewCache.set(entry.id, raw)
      }
      return { ok: true, body: stripFrontmatter(raw) }
    },
  }
  return handlers
}

export function registerOssCatalogIpc(deps: OssCatalogIpcDeps): void {
  const handlers = createOssCatalogHandlers(deps)
  for (const key of Object.keys(OSS_CATALOG_CHANNELS) as (keyof typeof OSS_CATALOG_CHANNELS)[]) {
    ipcMain.handle(OSS_CATALOG_CHANNELS[key], (event, ...args: unknown[]) =>
      handlers[key](event, ...args),
    )
  }
}
