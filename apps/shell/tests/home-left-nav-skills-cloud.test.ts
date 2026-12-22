// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { defaultAiSettings } from '@genoffice/ai-provider'
import type { OnyouProjectsBridge } from '@genoffice/ui'
import { Home } from '../src/renderer/src/Home'
import { PluginsSection, resetPluginsState } from '../src/renderer/src/PluginsSection'
import { LocaleProvider } from '../src/renderer/src/locale'
import type { CloudDriveApi, CloudDriveStatus } from '../src/shared/cloud-drive-api'
import type { FolderRoot } from '../src/shared/home-api'
import type { ConnectionView } from '../src/shared/connections-api'
import type { OssCatalogSkill, OssMcpConnector } from '../src/shared/oss-catalog-api'

/**
 * Home's left sidebar: Home, Recent, Plugins and Manage folders. Plugins holds
 * connectors (cloud folders, Google Drive, remote MCP connectors) and skills on
 * one page as hairline rows with a tile each; a click opens the in-page detail
 * page. Each way into a view turns every other view off.
 */

let root: Root
let container: HTMLDivElement

const ROOTS: FolderRoot[] = [
  {
    path: '/docs/Onyou Office',
    name: 'Onyou Office',
    usable: true,
    readable: true,
    removable: false,
  },
]

// typed loosely so the status reads the same with and without `mounts` in the shared type
const STATUS = {
  icloud: { available: true, path: '/icloud/Mobile Documents', added: false },
  google: { configured: true, connected: false, encryptionAvailable: true },
} as unknown as CloudDriveStatus

function cloudApi(): CloudDriveApi {
  return {
    status: vi.fn(async () => STATUS),
    addICloudFolder: vi.fn(async () => ({ ok: true as const, path: '/icloud', added: true })),
    setGoogleClientId: vi.fn(async () => ({ ok: true as const })),
    connectGoogle: vi.fn(async () => ({ ok: true as const })),
    disconnectGoogle: vi.fn(async () => ({ ok: true as const })),
    listGoogleFiles: vi.fn(async () => ({ ok: true as const, files: [] })),
    importGoogleFile: vi.fn(async () => ({ ok: true as const, localPath: '/x' })),
    uploadGoogleFile: vi.fn(async () => ({ ok: true as const, id: 'f', name: 'f' })),
  } as unknown as CloudDriveApi
}

function projectsBridge(): OnyouProjectsBridge {
  return {
    list: vi.fn(async () => ({ projects: [], activeId: null })),
    setActive: vi.fn(async (id: string | null) => id),
    onChanged: () => () => {},
  } as unknown as OnyouProjectsBridge
}

const skill = (
  id: string,
  installName: string,
  title: string,
  license: 'MIT' | 'Apache-2.0',
  repo: OssCatalogSkill['repo'],
  stars: number,
  downloads: number,
  description: string,
): OssCatalogSkill => ({
  id,
  installName,
  title,
  description,
  repo,
  license,
  category: 'office',
  stars,
  downloads,
  installed: false,
})
const OSS: OssCatalogSkill[] = [
  skill(
    'vercel-web-design-guidelines',
    'web-design-guidelines',
    'Web Design Guidelines',
    'MIT',
    'vercel-labs/agent-skills',
    35_809,
    970_562,
    'Review UI layout, typography, spacing, and accessibility rules.',
  ),
  skill(
    'vercel-writing-guidelines',
    'writing-guidelines',
    'Writing Guidelines',
    'MIT',
    'vercel-labs/agent-skills',
    35_809,
    155_710,
    'Audit documents for clear structure, active voice, and tone.',
  ),
  skill(
    'openai-pdf',
    'oss-pdf-toolkit',
    'PDF Toolkit',
    'Apache-2.0',
    'openai/skills',
    29_444,
    14_400,
    'Extract text, tables, and structured data from PDF files.',
  ),
  skill(
    'openai-transcribe',
    'transcribe',
    'Audio Transcribe',
    'Apache-2.0',
    'openai/skills',
    29_444,
    4_500,
    'Turn audio recordings into transcripts.',
  ),
  skill(
    'openai-notion-research',
    'notion-research-documentation',
    'Research Documentation',
    'MIT',
    'openai/skills',
    29_444,
    4_200,
    'Synthesize notes into research briefs.',
  ),
  skill(
    'openai-notion-knowledge',
    'notion-knowledge-capture',
    'Knowledge Capture',
    'MIT',
    'openai/skills',
    29_444,
    4_000,
    'Capture decisions as reusable docs.',
  ),
  skill(
    'openai-notion-meeting',
    'notion-meeting-intelligence',
    'Meeting Intelligence',
    'MIT',
    'openai/skills',
    29_444,
    3_600,
    'Prepare agendas and action summaries.',
  ),
  skill(
    'openai-define-goal',
    'define-goal',
    'Define Goal',
    'Apache-2.0',
    'openai/skills',
    29_444,
    3_400,
    'Turn rough ideas into measurable goals.',
  ),
]
const OSS_TITLES = OSS.map((s) => s.title)

const connector = (
  id: string,
  title: string,
  remoteUrl: string,
  license: string,
  repo: string,
  stars: number,
  downloads: number,
): OssMcpConnector => ({
  id,
  name: id,
  title,
  description: `${title} for your prompts.`,
  version: '',
  transportType: 'streamable-http',
  remoteUrl,
  license,
  repo,
  stars,
  downloads,
  saved: false,
})
const CONNECTORS: OssMcpConnector[] = [
  connector(
    'io.github.upstash/context7',
    'Context7',
    'https://mcp.context7.com/mcp',
    'MIT',
    'upstash/context7',
    66_249,
    5_782_757,
  ),
  connector(
    'com.notion/mcp',
    'Notion',
    'https://mcp.notion.com/mcp',
    'MIT',
    'makenotion/notion-mcp-server',
    4_747,
    1_534_211,
  ),
  connector(
    'dev.sentry/mcp',
    'Sentry',
    'https://mcp.sentry.dev/mcp',
    'Apache-2.0',
    'getsentry/sentry-mcp',
    990,
    1_086_276,
  ),
  connector(
    'com.cloudflare/docs-mcp',
    'Cloudflare Docs',
    'https://docs.mcp.cloudflare.com/mcp',
    'Apache-2.0',
    'cloudflare/mcp-server-cloudflare',
    4_526,
    10_088,
  ),
]
const CONNECTOR_TITLES = CONNECTORS.map((c) => c.title)

const page = vi.fn(async () => ({ entries: [], total: 0, totalAll: 0, offset: 0 }))

async function flush() {
  await act(async () => {})
  await act(async () => {})
}

type Mocked = Record<string, ReturnType<typeof vi.fn>>
const cloud = () => window.onyouCloudDrive as unknown as Mocked
const integrations = () => window.aiOfficeIntegrations as unknown as Mocked
const skillsBridge = () => window.onyouSkills as unknown as Mocked
const connections = () => window.onyouConnections as unknown as Mocked
const oss = () => window.onyouOssCatalog as unknown as Mocked

beforeEach(() => {
  HTMLElement.prototype.scrollTo = vi.fn()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw new Error('No network in navigation tests')
    }),
  )
  window.aiOffice = {
    folderRoots: async () => ROOTS,
    listFolder: async () => ({ folders: [], files: [] }),
    watchFolders: async () => undefined,
    addFolderRoot: async () => null,
    removeFolderRoot: async () => undefined,
    onFolderChanged: () => () => {},
    recents: page,
    starred: page,
    starredGroups: async () => [],
    accountStatus: async () => ({ loggedIn: false }),
    onOpenSettings: () => () => {},
    onAccountLogin: () => () => {},
    kbList: async () => [],
    aiGetSettings: async () => defaultAiSettings(),
    aiGskStatus: async () => ({ loggedIn: false }),
    onAiSettingsChanged: () => () => {},
  } as unknown as Window['aiOffice']
  window.aiOfficeTabs = {
    list: async () => [],
    onChanged: () => () => {},
  } as unknown as Window['aiOfficeTabs']
  window.onyouCloudDrive = cloudApi()
  window.onyouProjects = projectsBridge()
  window.onyouSkills = {
    list: vi.fn(async () => ({ personal: [], disabled: [] })),
    upsert: vi.fn(async (skill: object) => ({ ...skill, scope: 'personal' })),
    remove: vi.fn(async () => true),
    setEnabled: vi.fn(async () => undefined),
    import: vi.fn(async () => ({ imported: ['a'], skipped: 0 })),
    export: vi.fn(async () => true),
  } as unknown as Window['onyouSkills']
  const servers: ConnectionView[] = []
  window.onyouConnections = {
    list: vi.fn(async () => servers.map((v) => ({ ...v }))),
    save: vi.fn(async ({ name, url }: { name: string; url: string }) => {
      const view: ConnectionView = {
        id: `s${servers.length + 1}`,
        name,
        url,
        host: new URL(url).host,
        transport: 'http',
        enabled: true,
        status: 'not-checked',
        signedIn: false,
        hasToken: false,
        tools: [],
      }
      servers.push(view)
      return { ok: true, view }
    }),
    test: vi.fn(async (id: string) => {
      const view = servers.find((v) => v.id === id)!
      view.status = /notion|sentry/.test(view.url) ? 'needs-sign-in' : 'connected'
      return view
    }),
  } as unknown as Window['onyouConnections']
  window.onyouOssCatalog = {
    listSkills: vi.fn(async () => OSS),
    installSkill: vi.fn(async (id: string) => ({ ok: true, installName: id })),
    listConnectors: vi.fn(async () => CONNECTORS),
    forgetConnector: vi.fn(async () => ({ ok: true })),
    previewSkill: vi.fn(async () => ({
      ok: true,
      body: '# Web design\n\nCheck the focus states.',
    })),
  } as unknown as Window['onyouOssCatalog']
  window.aiOfficeIntegrations = {
    skillBody: vi.fn(async () => '---\nname: budget-planner\n---\nPlan the month.'),
    status: vi.fn(async () => ({
      agents: [
        { id: 'claude', label: 'Claude Code', skillsDir: '/a', state: { status: 'installed' } },
        { id: 'codex', label: 'Codex', skillsDir: '/b', state: { status: 'missing' } },
      ],
    })),
    installSkill: vi.fn(async () => ({ status: 'installed', path: '/b/onyouoffice/SKILL.md' })),
    uninstallSkill: vi.fn(async () => ({ status: 'missing', path: '' })),
    listSkills: vi.fn(async () => []),
    listRecommendedSkills: vi.fn(async () => [
      {
        name: 'budget-planner',
        description: 'Plan a budget',
        path: '/r/budget-planner/SKILL.md',
        relevance: {},
        version: '1.0.0',
        category: 'finance',
        state: 'missing',
      },
    ]),
    installRecommendedSkill: vi.fn(async () => ({})),
    importSkillZip: vi.fn(async () => null),
    importSkillFolder: vi.fn(async () => null),
    removeSkill: vi.fn(async () => undefined),
  } as unknown as Window['aiOfficeIntegrations']
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  resetPluginsState()
  container.remove()
  delete (window as { onyouCloudDrive?: unknown }).onyouCloudDrive
  delete (window as { onyouProjects?: unknown }).onyouProjects
  delete (window as { onyouSkills?: unknown }).onyouSkills
  delete (window as { aiOfficeIntegrations?: unknown }).aiOfficeIntegrations
  delete (window as { onyouOssCatalog?: unknown }).onyouOssCatalog
  vi.unstubAllGlobals()
})

async function mountHome() {
  await act(async () =>
    root.render(createElement(LocaleProvider, { initial: 'en', children: createElement(Home) })),
  )
  await flush()
}

async function mountPlugins(
  onRootsChanged = vi.fn(),
  initialFilter: 'all' | 'connectors' | 'skills' = 'all',
) {
  await act(async () =>
    root.render(
      createElement(LocaleProvider, {
        initial: 'en',
        children: createElement(PluginsSection, { lang: 'en', onRootsChanged, initialFilter }),
      }),
    ),
  )
  await flush()
  return onRootsChanged
}

const labels = () =>
  [...container.querySelectorAll('.sidebar-nav .nav-label')].map((l) => l.textContent)
function nav(label: string): HTMLButtonElement {
  const button = [...container.querySelectorAll<HTMLButtonElement>('.sidebar-nav button')].find(
    (b) => b.querySelector('.nav-label')?.textContent === label,
  )
  expect(button, `nav item ${label}`).toBeTruthy()
  return button!
}
async function click(button: Element) {
  await act(async () => (button as HTMLElement).click())
  await flush()
}
const active = () =>
  [...container.querySelectorAll('.sidebar-nav .active .nav-label')].map((l) => l.textContent)
const content = () => container.querySelector('main.content')
const plugins = () => container.querySelector('.plugins-page')!
const texts = (selector: string) =>
  [...plugins().querySelectorAll(selector)].map((n) => n.textContent)
const installed = () => texts('.plg-installed .plg-row-name')
const directory = () => texts('.plg-directory .plg-card-title')
const section = (key: string) => texts(`[data-section="${key}"] .plg-card-title`)
const card = (title: string) =>
  [...plugins().querySelectorAll<HTMLElement>('.plg-dir-row, .plg-row')].find(
    (c) => c.querySelector('.plg-card-title, .plg-row-name')?.textContent === title,
  )!
const detail = () => container.querySelector<HTMLElement>('.plg-detail-page')
/** the detail page's right rail: label → value */
const rail = () =>
  Object.fromEntries(
    [...detail()!.querySelectorAll('.plg-meta-rail .plg-rail-section')].map((m) => [
      m.querySelector('.plg-rail-label')!.textContent,
      m.querySelector('.plg-rail-value, .plg-rail-link')!.textContent,
    ]),
  )
/** the component card's key-value rows */
const kv = () =>
  Object.fromEntries(
    [...detail()!.querySelectorAll('.plg-kv-grid dt')].map((dt) => [
      dt.textContent,
      dt.nextElementSibling!.textContent,
    ]),
  )
const hero = () => detail()!.querySelector<HTMLElement>('.plg-detail-actions')!
async function back() {
  const btn = detail()!.querySelector<HTMLButtonElement>('.plg-back-btn')!
  expect(btn.textContent).toBe('Plugins')
  await click(btn)
  expect(detail()).toBeNull()
}
const buttonByText = (text: string, scope: ParentNode = container) =>
  [...scope.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === text)
const tab = (label: string) => buttonByText(label, plugins().querySelector('.plg-seg')!)!
const plus = (name: string) =>
  plugins().querySelector<HTMLButtonElement>(`.plg-plus[aria-label="Add ${name}"]`)!

async function search(text: string) {
  const input = plugins().querySelector<HTMLInputElement>('.plg-search input')!
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  await act(async () => {
    setter.call(input, text)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await flush()
}

async function openAddMenu() {
  await click(plugins().querySelector('.plg-add-btn')!)
  return [...plugins().querySelectorAll('.plg-add-menu [role="menuitem"]')].map(
    (b) => b.textContent,
  )
}

const BUILT_IN = ['Summarize', 'Translate', 'Proofread']

describe('Home left sidebar: Plugins', () => {
  it('lists Search, Home, Recent, Plugins and Manage folders, with no Skills or Cloud drives', async () => {
    await mountHome()
    expect(labels().filter((l) => l !== 'Templates')).toEqual([
      'Search',
      'Home',
      'Recent',
      'Plugins',
      'Manage folders',
    ])
    const svg = nav('Plugins').querySelector('svg')!
    expect(svg.getAttribute('width')).toBe('16')
    expect(svg.querySelector('[stroke-width="1.3"]')).not.toBeNull()
  })

  it('opens Plugins with one header row, Installed and a short Popular list', async () => {
    await mountHome()
    await click(nav('Plugins'))
    expect(active()).toEqual(['Plugins'])
    expect(nav('Plugins').getAttribute('aria-current')).toBe('page')
    const head = plugins().querySelector('.plg-head')!
    expect(head.querySelector('h1')?.textContent).toBe('Plugins')
    expect(head.querySelector('p')).toBeNull()
    expect([...head.querySelectorAll('.plg-seg-btn')].map((b) => b.textContent)).toEqual([
      'All',
      'Connectors',
      'Skills',
    ])
    expect(head.querySelector('.plg-search input')?.getAttribute('placeholder')).toBe(
      'Search plugins…',
    )
    expect(plugins().querySelector('.skill-lib-compat')).toBeNull()

    expect(installed()).toEqual(expect.arrayContaining(BUILT_IN))
    // the MCP server and coding agents live in Settings › Integrations
    expect(plugins().textContent).not.toMatch(/Onyou Office MCP|Claude Code|Codex/)
    // Google Drive first, the detected cloud drives, 4 curated connectors and 8 skills
    expect(directory()).toEqual([
      'Google Drive',
      'iCloud Drive',
      ...CONNECTOR_TITLES,
      ...OSS_TITLES,
    ])
    expect(plugins().querySelector('.plg-pills, .plg-more')).toBeNull()
    expect(plugins().textContent).not.toMatch(/Show all|budget-planner|Budget Planner/)
    expect(container.querySelector('.home-chat-view')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('never keeps two views on at once', async () => {
    await mountHome()
    const route = ['Plugins', 'Recent', 'Manage folders', 'Plugins', 'Home']
    for (const label of route) {
      await click(nav(label))
      expect(active()).toEqual([label])
      const main = content()
      const pages = [
        main?.querySelector('.plugins-page'),
        main?.querySelector('.folders-section'),
      ].filter(Boolean)
      expect(pages.length, `views shown under ${label}`).toBeLessThanOrEqual(1)
    }
    expect(container.querySelector('.home-chat-view')?.hasAttribute('aria-hidden')).toBe(false)

    // a folder in the tree is a view too: it turns the page and the nav off
    await click(nav('Plugins'))
    const folder = [...container.querySelectorAll<HTMLElement>('.tree-row')].find((row) =>
      row.textContent?.includes('Onyou Office'),
    )!
    expect(folder, 'the folder tree root').toBeTruthy()
    await click(folder)
    expect(active()).toEqual([])
    expect(container.querySelector('.plugins-page')).toBeNull()
    await click(nav('Plugins'))
    expect(active()).toEqual(['Plugins'])
    expect(container.querySelector('.tree-row.active')).toBeNull()
  })

  it('points Manage folders at Plugins › Connectors', async () => {
    await mountHome()
    await click(nav('Manage folders'))
    expect(content()!.querySelector('.folders-cloud')).toBeNull()
    const link = content()!.querySelector<HTMLButtonElement>('.folders-cloud-link')!
    expect(link.textContent).toBe('Connect Google Drive or iCloud Drive')
    await click(link)
    expect(active()).toEqual(['Plugins'])
    expect(tab('Connectors').getAttribute('aria-selected')).toBe('true')
    expect(installed()).not.toContain('Summarize')
    expect(section('popular')).toEqual(['Google Drive', 'iCloud Drive', ...CONNECTOR_TITLES])
  })

  it('keeps a Google sign-in in progress across leaving Plugins and switching tabs', async () => {
    let finish!: () => void
    let connected = false
    cloud().connectGoogle.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = () => {
            connected = true
            resolve({ ok: true })
          }
        }),
    )
    cloud().status.mockImplementation(async () => ({
      ...STATUS,
      google: { ...STATUS.google, connected, email: 'emma@example.com' },
    }))
    await mountHome()
    await click(nav('Plugins'))
    await click(tab('Connectors'))
    await click(plus('Google Drive'))
    const dialog = () => container.querySelector('.plg-dialog')!
    await click(buttonByText('Connect Google Drive', dialog())!)
    expect(buttonByText('Cancel', dialog())).toBeTruthy()
    await click(dialog().querySelector('[aria-label="Close"]')!)
    expect(container.querySelector('.plg-dialog')).toBeNull()

    await click(tab('Skills'))
    await click(nav('Recent'))
    await click(nav('Plugins'))
    await click(tab('Connectors'))
    expect(plugins().querySelector('.plg-pending')?.textContent).toBe('Waiting for the browser…')
    await click(plugins().querySelector('.plg-add-btn')!)
    await click(buttonByText('Google Drive (Browser OAuth)…')!)
    expect(buttonByText('Waiting for the browser…', dialog())).toBeTruthy()
    expect(buttonByText('Cancel', dialog())).toBeTruthy()
    await click(dialog().querySelector('[aria-label="Close"]')!)

    await click(nav('Recent'))
    await act(async () => finish())
    await flush()
    await click(nav('Plugins'))
    expect(installed()).toContain('Google Drive')
    const row = plugins().querySelector('.plg-installed [data-key="google-oauth"]')!
    expect(row.querySelector('.plg-badge')?.textContent).toBe('Connected')
    expect(row.querySelector('.plg-tile-brand')).not.toBeNull()
    expect(container.textContent).not.toContain('emma@example.com')
    await click(row.querySelector('[aria-label="More actions for Google Drive"]')!)
    expect([...row.querySelectorAll('[role="menuitem"]')].map((b) => b.textContent)).toEqual([
      'Upload file',
      'Import file',
      'Disconnect',
    ])
    // the menu button does not open the row's details
    expect(detail()).toBeNull()
  })

  it('shows Plugins without the cloud drive bridge, minus its connectors', async () => {
    delete (window as { onyouCloudDrive?: unknown }).onyouCloudDrive
    await mountHome()
    expect(labels()).toContain('Plugins')
    await click(nav('Plugins'))
    await click(tab('Connectors'))
    expect(plugins().querySelector('[data-section="cloud"]')).toBeNull()
    expect(directory()).toEqual(CONNECTOR_TITLES)
    expect(await openAddMenu()).not.toContain('Google Drive (Browser OAuth)…')
    await click(nav('Manage folders'))
    expect(content()!.querySelector('.folders-cloud-link')).toBeNull()
  })
})

describe('Plugins page', () => {
  it('filters by All, Connectors and Skills', async () => {
    await mountPlugins()
    const kinds = (sel: string) =>
      [...plugins().querySelectorAll<HTMLElement>(`${sel} [data-key]`)].map(
        (r) => r.dataset.key!.split(':')[0],
      )
    expect(new Set(kinds('.plg-installed'))).toEqual(new Set(['skill']))

    await click(tab('Connectors'))
    expect(tab('Connectors').getAttribute('aria-selected')).toBe('true')
    expect(installed()).toEqual([])
    expect(plugins().textContent).toContain('Nothing installed yet.')
    expect(plugins().querySelector('[data-section="cloud"]')).toBeNull()
    expect(section('popular')).toEqual(['Google Drive', 'iCloud Drive', ...CONNECTOR_TITLES])

    await click(tab('Skills'))
    expect(installed()).toEqual(expect.arrayContaining(BUILT_IN))
    expect(section('popular')).toEqual(OSS_TITLES)
    expect(plugins().querySelector('[data-section="cloud"]')).toBeNull()

    await click(tab('All'))
    expect(installed()).toEqual(expect.arrayContaining(['Summarize']))
    expect(directory()).toHaveLength(14)
  })

  it('draws every row with a tile, a 3-line Popular row and no license text', async () => {
    await mountPlugins()
    const tiles = (sel: string) =>
      [...plugins().querySelectorAll<HTMLElement>(sel)].map(
        (r) => r.querySelector(':scope > .plg-tile')?.className ?? '',
      )
    // every installed and Popular row leads with a tile
    for (const cls of [...tiles('.plg-installed .plg-row'), ...tiles('.plg-grid .plg-dir-row')])
      expect(cls).toMatch(/\bplg-tile\b.*\bplg-tile-sm\b/)
    // official marks for programs that have one, calm monochrome tiles for skills
    const tileOf = (title: string) => card(title).querySelector(':scope > .plg-tile')!
    expect(tileOf('Google Drive').classList.contains('plg-tile-brand')).toBe(true)
    expect(tileOf('Notion').classList.contains('plg-tile-brand')).toBe(true)
    expect(tileOf('Context7').classList.contains('plg-tile-context7')).toBe(true)
    expect(tileOf('Web Design Guidelines').classList.contains('plg-tile-minimal')).toBe(true)
    expect(tileOf('Summarize').classList.contains('plg-tile-minimal')).toBe(true)
    expect(plugins().querySelector('[class*="plg-tile-tone"], .plg-tile-mono')).toBeNull()

    const web = card('Web Design Guidelines')
    expect(web.classList.contains('plg-dir-row')).toBe(true)
    expect([...web.children].map((e) => e.classList[0])).toEqual([
      'plg-tile',
      'plg-dir-text',
      'plg-plus',
    ])
    expect(web.querySelector('.plg-pill')?.textContent).toBe('Community')
    expect(web.querySelector('.plg-card-desc')?.textContent).toBe(
      'Review UI layout, typography, spacing, and accessibility rules.',
    )
    expect(web.querySelector('.plg-card-meta')?.textContent).toBe(
      'Skill · vercel-labs/agent-skills · 35.8k · 970.6k',
    )
    expect(web.querySelectorAll('.plg-stat svg')).toHaveLength(2)
    const c7 = card('Context7')
    expect(c7.querySelector('.plg-seal')).not.toBeNull()
    expect(c7.querySelector('.plg-card-meta')?.textContent).toBe(
      'Connector · By Upstash · 66.2k · 5.8M',
    )
    expect(card('Google Drive').querySelector('.plg-card-meta')?.textContent).toBe(
      'Cloud folder · Browser sign-in',
    )
    expect(card('Summarize').querySelector('.plg-badge')?.textContent).toBe('Built-in')

    const listed =
      plugins().querySelector('.plg-installed')!.textContent! +
      plugins().querySelector('.plg-directory')!.textContent!
    expect(listed).not.toMatch(/MIT|Apache|Onyou Office MCP/)
  })

  it('searches Installed, the curated lists and bundled skills by name, command and description', async () => {
    await mountPlugins()
    await search('/translate')
    expect(installed()).toEqual(['Translate'])
    expect(directory()).toEqual([])
    await search('budget')
    expect(installed()).toEqual([])
    // a bundled skill only shows up in a search, in Title Case
    expect(directory()).toEqual(['Budget Planner'])
    expect(plugins().querySelector('.plg-installed')).toBeNull()
    expect(plugins().textContent).toContain('No plugins match.')
    await search('context')
    expect(directory()).toEqual(['Context7'])
    // there is no registry search: a server not listed here is added by its address
    expect(plugins().textContent).not.toMatch(/registry/i)
    await search('notion')
    expect(directory()).toEqual(['Notion'])
    await click(card('Notion'))
    // back on the list, the search and its results are as they were
    await back()
    expect(plugins().querySelector<HTMLInputElement>('.plg-search input')!.value).toBe('notion')
    expect(directory()).toEqual(['Notion'])
    await search('')
    expect(directory()).toHaveLength(14)
  })

  it('opens an open-source skill in the in-page detail page and installs from it', async () => {
    await mountPlugins()
    await click(card('Web Design Guidelines'))
    const d = detail()!
    expect(plugins().querySelector('.plg-installed, .plg-directory')).toBeNull()
    expect(d.querySelector('.plg-detail-title')?.textContent).toBe('Web Design Guidelines')
    expect(d.querySelector('.plg-detail-tag')?.textContent).toBe('Community')
    expect(d.querySelector('.plg-detail-byline')?.textContent).toBe(
      'By vercel-labs · Review UI layout, typography, spacing, and accessibility rules.',
    )
    expect(d.querySelector('.plg-detail-hero > .plg-tile-lg.plg-tile-minimal')).not.toBeNull()
    expect(rail()).toEqual({
      Developer: 'vercel-labsVerified',
      License: 'MIT',
      Popularity: '35.8k · 970.6k',
      'Safety & access': 'Runs locally as prompt instructions',
      'Learn more': 'Repository ↗',
    })
    expect(d.querySelector<HTMLAnchorElement>('.plg-rail-link')!.href).toBe(
      'https://github.com/vercel-labs/agent-skills',
    )
    expect(d.querySelector('.plg-detail-subhead')?.textContent).toBe('Skill')
    expect(d.querySelector('.plg-component-head .plg-tile-xs')).not.toBeNull()
    expect(oss().previewSkill).toHaveBeenCalledWith('vercel-web-design-guidelines')
    expect(d.querySelector('.plg-detail-body')?.textContent).toBe(
      '# Web design\n\nCheck the focus states.',
    )
    // once installed, the page follows the skill to its Installed entry
    integrations().listSkills.mockImplementation(async () => [
      {
        name: 'web-design-guidelines',
        description: '',
        path: '/u/web-design-guidelines/SKILL.md',
        relevance: {},
      },
    ])
    await click(buttonByText('Install', hero())!)
    expect(oss().installSkill).toHaveBeenCalledWith('vercel-web-design-guidelines')
    expect(detail()!.dataset.key).toBe('pkg:web-design-guidelines')
    expect(detail()!.querySelector('.plg-detail-tag')?.textContent).toBe('Installed')
    expect(rail().License).toBe('MIT')
    await back()
    expect(installed()).toContain('Web Design Guidelines')
    expect(directory()).not.toContain('Web Design Guidelines')
  })

  it('shows a loading line, then a fallback when the instructions cannot be read', async () => {
    let fail!: () => void
    oss().previewSkill.mockImplementation(
      () => new Promise((_, reject) => (fail = () => reject(new Error('offline')))),
    )
    await mountPlugins()
    await click(card('PDF Toolkit'))
    expect(detail()!.textContent).toContain('Loading instructions…')
    expect(rail().License).toBe('Apache-2.0')
    await act(async () => fail())
    await flush()
    expect(detail()!.textContent).toContain('Could not load the instructions.')
  })

  it('+ on a row installs without opening the detail page', async () => {
    await mountPlugins()
    await click(plus('PDF Toolkit'))
    expect(oss().installSkill).toHaveBeenCalledWith('openai-pdf')
    expect(detail()).toBeNull()
  })

  it('opens an installed built-in skill with its license, command and prompt', async () => {
    await mountPlugins()
    await click(card('Summarize'))
    expect(detail()!.querySelector('.plg-detail-tag')?.textContent).toBe('Built-in')
    const r = rail()
    expect(r.License).toBe('Built-in')
    expect(r.Developer).toBe('Onyou OfficeVerified')
    expect(kv().Command).toMatch(/^\/\S+/)
    expect(detail()!.querySelector('.plg-detail-body')?.textContent?.length).toBeGreaterThan(0)
    await click(hero().querySelector('.plg-switch')!)
    expect(skillsBridge().setEnabled).toHaveBeenCalledWith(
      expect.objectContaining({ scope: 'built-in', enabled: false }),
    )
    // the page stays open after an action
    expect(detail()).not.toBeNull()

    // Esc goes back to the list too, and the opened row has the focus again
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    await flush()
    expect(detail()).toBeNull()
    expect((document.activeElement as HTMLElement | null)?.dataset.key).toBe(
      card('Summarize').dataset.key,
    )
    await click(card('Translate'))
    await back()
  })

  it('shows what 0.9.7 saved as not connected, and connects or removes it', async () => {
    const own = {
      ...CONNECTORS[1]!,
      id: 'com.example/notes',
      name: 'com.example/notes',
      title: 'Example Notes',
      remoteUrl: 'https://mcp.example.com/notes',
      license: undefined,
      repo: undefined,
      stars: undefined,
      downloads: undefined,
    }
    let saved = [own, CONNECTORS[1]!]
    oss().listConnectors!.mockImplementation(async () => [
      ...saved.map((c) => ({ ...c, saved: true })),
      ...CONNECTORS.filter((c) => !saved.includes(c)),
    ])
    oss().forgetConnector!.mockImplementation(async (id: string) => {
      saved = saved.filter((c) => c.id !== id)
      return { ok: true }
    })
    await mountPlugins()
    expect(installed()).toEqual(expect.arrayContaining(['Example Notes', 'Notion']))
    expect(directory()).not.toContain('Notion')
    expect(plugins().querySelector('.plg-installed')!.textContent).not.toMatch(/\bConnected/)
    await click(card('Example Notes'))
    expect(detail()!.querySelector('.plg-detail-tag')?.textContent).toBe('Not connected')
    expect(detail()!.querySelector('.plg-verified')).toBeNull()
    expect(detail()!.textContent).toContain('saved by an earlier version')
    expect(connections().save).not.toHaveBeenCalled()

    await click(buttonByText('Connect', hero())!)
    await flush()
    expect(connections().save).toHaveBeenCalledWith({
      name: 'Example Notes',
      url: 'https://mcp.example.com/notes',
      token: '',
    })
    expect(oss().forgetConnector).toHaveBeenCalledWith('com.example/notes')
    await back()
    expect(installed().filter((t) => t === 'Example Notes')).toHaveLength(1)

    await click(card('Notion'))
    await click(buttonByText('Remove', hero())!)
    await flush()
    expect(oss().forgetConnector).toHaveBeenLastCalledWith('com.notion/mcp')
    expect(connections().save).toHaveBeenCalledTimes(1)
  })

  it('keeps a saved address when the hub refuses it', async () => {
    oss().listConnectors!.mockImplementation(async () => [{ ...CONNECTORS[0]!, saved: true }])
    connections().save!.mockResolvedValue({ ok: false, error: 'limit' })
    await mountPlugins()
    await click(card('Context7'))
    await click(buttonByText('Connect', hero())!)
    await flush()
    expect(plugins().querySelector('.plg-status.error')?.textContent).toContain('Remove one first')
    expect(oss().forgetConnector).not.toHaveBeenCalled()
    await back()
    expect(installed()).toContain('Context7')
  })

  it('adds a connector through the connection hub and shows its real state', async () => {
    await mountPlugins()
    await click(card('Context7'))
    expect(detail()!.querySelector('.plg-detail-tag')?.textContent).toBe('Official')
    expect(detail()!.querySelector('.plg-detail-hero > .plg-tile-context7')).not.toBeNull()
    expect(rail()).toEqual({
      Developer: 'UpstashVerified',
      License: 'MIT',
      Popularity: '66.2k · 5.8M',
      'Safety & access': 'Connects to mcp.context7.com',
      'Learn more': 'Repository ↗',
    })
    expect(detail()!.querySelector('.plg-component-status')?.textContent).toBe('Not connected')
    expect(kv()).toEqual({
      'Connector URL': 'https://mcp.context7.com/mcp',
      Transport: 'Streamable HTTP MCP',
      Config: 'Copy MCP JSON',
    })
    await click(buttonByText('Connect', hero())!)
    await flush()
    // the page is now the server's own
    expect(connections().test).toHaveBeenCalledWith('s1', false)
    expect(detail()!.querySelector('.plg-component-status')?.textContent).toBe('Connected')
    await back()
    expect(installed()).toContain('Context7')
    expect(directory()).not.toContain('Context7')

    // one with accounts asks for the sign-in; the browser opens only when that is pressed
    await click(card('Notion').querySelector('.plg-plus')!)
    await flush()
    expect(detail()!.querySelector('.plg-component-status')?.textContent).toBe('Sign-in required')
    expect(connections().test).toHaveBeenLastCalledWith('s2', false)
    await click(buttonByText('Sign in', detail()!)!)
    expect(connections().test).toHaveBeenLastCalledWith('s2', true)
  })

  it('offers no connector when the connection hub is missing', async () => {
    delete (window as { onyouConnections?: unknown }).onyouConnections
    await mountPlugins()
    expect(directory()).not.toContain('Notion')
  })

  it('unifies Google Drive: a local My Drive mounts with +, its details offer the browser sign-in', async () => {
    let added = false
    const mounted = () => ({
      ...STATUS,
      mounts: [
        {
          id: 'cloudstorage:GoogleDrive-a',
          provider: 'google-drive',
          label: 'Google Drive',
          subtitle: 'Local cloud folder · My Drive',
          path: '/cloud/GoogleDrive',
          added,
        },
        {
          id: 'onedrive',
          provider: 'onedrive',
          label: 'OneDrive',
          subtitle: 'Local cloud folder',
          path: '/cloud/OneDrive',
          added: false,
        },
      ],
    })
    cloud().status.mockImplementation(async () => mounted())
    const addMountedDrive = vi.fn(async () => {
      added = true
      return { ok: true, path: '/cloud/GoogleDrive', added: true }
    })
    Object.assign(window.onyouCloudDrive!, { addMountedDrive })
    const onRootsChanged = await mountPlugins(vi.fn(), 'connectors')
    // one Google Drive row, and the mount list replaces the iCloud-only fallback
    expect(section('popular')).toEqual(['Google Drive', 'OneDrive', ...CONNECTOR_TITLES])
    expect(card('Google Drive').querySelector('.plg-card-meta')?.textContent).toBe(
      'Cloud folder · Local My Drive',
    )

    await click(card('Google Drive'))
    expect(detail()!.querySelector('.plg-detail-tag')?.textContent).toBe('Official')
    expect(rail().License).toBe('Built-in')
    expect(rail()['Safety & access']).toBe('Reads the synced local folder only')
    expect(kv()).toMatchObject({ Location: 'Local synced folder', Access: 'Folders sidebar tree' })
    await click(buttonByText('Sign in via browser (drive.file)…', detail()!)!)
    // the sign-in opens over the detail page; Esc closes the dialog, not the page
    const dialog = container.querySelector('.plg-dialog')!
    expect(dialog.getAttribute('aria-label')).toBe('Google Drive')
    expect(buttonByText('Connect Google Drive', dialog)).toBeTruthy()
    expect(detail()).not.toBeNull()
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    await flush()
    expect(container.querySelector('.plg-dialog')).toBeNull()
    expect(detail()).not.toBeNull()
    await back()
    expect(tab('Connectors').getAttribute('aria-selected')).toBe('true')

    await click(plus('Google Drive'))
    expect(addMountedDrive).toHaveBeenCalledWith('cloudstorage:GoogleDrive-a')
    expect(cloud().addICloudFolder).not.toHaveBeenCalled()
    expect(onRootsChanged).toHaveBeenCalled()
    const row = plugins().querySelector(
      '.plg-installed [data-key="mount:cloudstorage:GoogleDrive-a"]',
    )
    expect(row?.querySelector('.plg-badge')?.textContent).toBe('Connected')
    expect(section('popular')).toEqual(['OneDrive', ...CONNECTOR_TITLES])
  })

  it('+ falls back to addICloudFolder when the bridge has no mount list', async () => {
    let added = false
    cloud().status.mockImplementation(async () => ({
      ...STATUS,
      icloud: { ...STATUS.icloud, added },
    }))
    cloud().addICloudFolder.mockImplementation(async () => {
      added = true
      return { ok: true, path: '/icloud', added: true }
    })
    const onRootsChanged = await mountPlugins(vi.fn(), 'connectors')
    await click(plus('iCloud Drive'))
    expect(cloud().addICloudFolder).toHaveBeenCalledTimes(1)
    expect(onRootsChanged).toHaveBeenCalled()
    expect(installed()).toContain('iCloud Drive')
  })

  it('installs a bundled skill from a search and turns a skill off with its switch', async () => {
    await mountPlugins()
    await search('budget')
    await click(card('Budget Planner'))
    expect(rail()).toMatchObject({ Developer: 'Onyou OfficeVerified', License: 'Built-in' })
    expect(integrations().skillBody).toHaveBeenCalledWith('/r/budget-planner/SKILL.md')
    expect(detail()!.querySelector('.plg-detail-body')?.textContent).toBe('Plan the month.')
    await back()
    await click(plus('Budget Planner'))
    expect(integrations().installRecommendedSkill).toHaveBeenCalledWith('budget-planner')
    await search('')

    const toggle = plugins().querySelector<HTMLButtonElement>(
      '.plg-switch[aria-label="Use Summarize"]',
    )!
    expect(toggle.getAttribute('aria-checked')).toBe('true')
    await click(toggle)
    expect(skillsBridge().setEnabled).toHaveBeenCalledWith({
      id: expect.any(String),
      scope: 'built-in',
      enabled: false,
    })
    expect(detail()).toBeNull()
  })

  it('Add ▾ offers new, imported and Google Drive plugins', async () => {
    await mountPlugins()
    expect(await openAddMenu()).toEqual([
      'Add MCP server',
      'New skill…',
      'Import SKILL.md…',
      'Import skill package (.zip)…',
      'Import skill folder…',
      'Google Drive (Browser OAuth)…',
    ])
    await click(buttonByText('Import skill package (.zip)…')!)
    expect(integrations().importSkillZip).toHaveBeenCalledWith('Import skill package (.zip)…')
    expect(plugins().querySelector('.plg-add-menu')).toBeNull()

    await openAddMenu()
    await click(buttonByText('Import skill folder…')!)
    expect(integrations().importSkillFolder).toHaveBeenCalled()

    await openAddMenu()
    await click(buttonByText('Import SKILL.md…')!)
    expect(skillsBridge().import).toHaveBeenCalled()
    expect(plugins().querySelector('.plg-status')?.textContent).toBe('Imported 1 skill(s).')

    await openAddMenu()
    await click(buttonByText('Google Drive (Browser OAuth)…')!)
    const dialog = container.querySelector('.plg-dialog')!
    expect(dialog.getAttribute('aria-label')).toBe('Google Drive')
    expect(buttonByText('Connect Google Drive', dialog)).toBeTruthy()
    await click(dialog.querySelector('[aria-label="Close"]')!)

    await openAddMenu()
    await click(buttonByText('New skill…')!)
    const form = container.querySelector<HTMLFormElement>('.plg-dialog form')!
    const fields = form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')
    const values = [
      'Meeting notes',
      '/notes',
      'Turns a transcript into notes',
      'Summarize {{input}}',
    ]
    for (const [i, field] of [...fields].entries()) {
      const proto =
        field instanceof HTMLTextAreaElement
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype
      await act(async () => {
        Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(field, values[i])
        field.dispatchEvent(new Event('input', { bubbles: true }))
      })
    }
    await click(buttonByText('Save', form)!)
    expect(skillsBridge().upsert).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Meeting notes', slashCommand: 'notes', scope: 'personal' }),
    )
    expect(container.querySelector('.plg-dialog')).toBeNull()
  })
})
