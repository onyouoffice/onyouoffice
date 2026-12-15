import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react'
import { PRODUCT_NAME, type Lang } from '@genoffice/i18n'
import { isSkillEnabled, type RegisteredSkill } from '@genoffice/agent-core/skills-engine'
import type { FolderRoot } from '../../shared/home-api'
import type { CloudDriveFile, CloudDriveStatus } from '../../shared/cloud-drive-api'
import type { FoundSkill, RecommendedSkill } from '../../shared/found-skill'
import type { OssCatalogSkill, OssMcpConnector } from '../../shared/oss-catalog-api'
import { FOLDERS_TEXT } from './folders-strings'
import {
  PluginDetailPage,
  PluginStats,
  VerifiedSeal,
  fill,
  type MenuAction,
  type PluginDetail,
  type PluginItem,
} from './PluginDetailPage'
import { PluginTile } from './PluginTile'
import {
  draftProblem,
  personalSkillFromDraft,
  refreshSkillLibrary,
  useSkillLibrary,
  type PersonalSkillDraft,
} from './skills/skill-library'
import { skillsStrings } from './skills/skills-strings'
import { useModalFocus } from './use-modal-focus'
import './plugins-section.css'

export { formatCount } from './PluginDetailPage'

/**
 * Home › Plugins: connectors (synced cloud folders, Google Drive over the
 * browser and remote connectors from the Official MCP Registry) and skills
 * (the library behind the chat's `/` menu, installed SKILL.md packages and
 * curated open-source skills) on one page. What is on is listed under
 * Installed; a curated Popular list of what can be added sits below in two
 * columns of hairline rows with a + each. Clicking a row opens its detail page
 * in place of the list (PluginDetailPage.tsx). The local MCP server and
 * coding-agent links live in Settings › Integrations, not here.
 */

export type PluginsFilter = 'all' | 'connectors' | 'skills'

const EN = {
  title: 'Plugins',
  search: 'Search plugins…',
  filterAria: 'Show',
  all: 'All',
  connectors: 'Connectors',
  skills: 'Skills',
  add: 'Add',
  newSkill: 'New skill…',
  importSkillMd: 'Import SKILL.md…',
  importZip: 'Import skill package (.zip)…',
  importFolder: 'Import skill folder…',
  googleOauth: 'Google Drive (Browser OAuth)…',
  installed: 'Installed',
  popular: 'Popular',
  results: 'Results',
  noneInstalled: 'Nothing installed yet.',
  noMatch: 'No plugins match.',
  allInstalled: 'Everything here is already installed.',
  cloudDesc: 'Open and save documents in your synced {name} folder.',
  googleDesc: 'Open and save Google Drive files after a browser sign-in.',
  captionCloud: 'Cloud folder · {where}',
  captionConnector: 'Connector · By {name}',
  captionSkill: 'Skill · {source}',
  localMyDrive: 'Local My Drive',
  localSynced: 'Synced on this computer',
  browserSignIn: 'Browser sign-in',
  googleWaiting: 'Waiting for the browser…',
  googleSignIn: 'Sign in via browser (drive.file)…',
  skillPackage: 'Skill package',
  community: 'Community skill',
  update: 'Update',
  remove: 'Remove',
  more: 'More actions for {name}',
  addItem: 'Add {name}',
  addedToFolders: '{name} was added to your folders.',
  installedNotice: '{name} is installed.',
  removeConfirm: 'Remove "{name}"?',
  close: 'Close',
  editSkill: 'Edit skill',
  mcpRegistry: 'MCP Registry',
  copyMcpConfig: 'Copy MCP config',
  disconnect: 'Disconnect',
  mcpCopied: 'MCP config for {name} copied.',
  urlCopied: 'Address of {name} copied.',
  connectedNotice: 'Saved the configuration for {name}.',
  saveConfig: 'Save configuration',
  savedConfig: 'Saved locally',
  notSaved: 'Not saved',
  searchRegistry: 'Search MCP Registry',
  searchNotice: 'This sends your search terms to the public MCP Registry.',
  details: 'Details for {name}',
  back: 'Plugins',
  by: 'By {name}',
  developer: 'Developer',
  verified: 'Verified',
  license: 'License',
  popularity: 'Popularity',
  safety: 'Safety & access',
  learnMore: 'Learn more',
  repository: 'Repository',
  website: 'Website',
  tagSkill: 'Skill',
  tagConnector: 'Connector',
  tagCloud: 'Cloud drive',
  pillOfficial: 'Official',
  pillCommunity: 'Community',
  pillInstalled: 'Installed',
  builtIn: 'Built-in',
  connected: 'Connected',
  notConnected: 'Not connected',
  notInstalled: 'Not installed',
  on: 'On',
  off: 'Off',
  personal: 'Personal',
  you: 'You',
  unknown: 'Unknown',
  connectorUrl: 'Connector URL',
  transport: 'Transport',
  transportHttp: 'Streamable HTTP MCP',
  transportSse: 'SSE MCP',
  config: 'Config',
  copyUrl: 'Copy URL',
  copyMcpJson: 'Copy MCP JSON',
  location: 'Location',
  access: 'Access',
  locationLocal: 'Local synced folder',
  locationOauth: 'Google OAuth · drive.file',
  accessFolders: 'Folders sidebar tree',
  accessPicked: 'Files you pick or create',
  command: 'Command',
  instructions: 'Instructions',
  loading: 'Loading instructions…',
  loadFailed: 'Could not load the instructions.',
  safetyHost: 'Server address · {host}',
  safetyLocal: 'Reads the synced local folder only',
  safetyOauth: 'Sees only the files you pick or create (drive.file)',
  safetySkill: 'Runs locally as prompt instructions',
  overviewSkill:
    'Turn it on and it joins the chat’s / menu: pick it, or type its command, and the assistant follows these instructions for the document you are working on.',
  overviewConnector:
    'Saves the server address on this device. Authentication and tool access have not been verified. You can copy the configuration to another MCP client.',
  overviewCloud:
    'Adds the folder to the Folders sidebar, so you can open and save documents in it like any other folder.',
  overviewGoogle:
    'Sign in through your browser to open, import and upload individual files. Only the files you pick or create are shared (drive.file).',
  install: 'Install',
  connect: 'Connect',
  addToFolders: 'Add to folders',
  starsAria: '{n} stars',
  downloadsAria: '{n} downloads',
}
type PluginsText = typeof EN

/** Localized navigation keeps the same title in the sidebar and on the back button. */
const PLUGINS_TEXT: Record<Lang, PluginsText> = {
  en: EN,
  zh: { ...EN, title: '插件', back: '插件' },
  'zh-TW': { ...EN, title: '外掛程式', back: '外掛程式' },
  ja: { ...EN, title: 'プラグイン', back: 'プラグイン' },
  fr: { ...EN, title: 'Extensions', back: 'Extensions' },
  de: { ...EN, title: 'Erweiterungen', back: 'Erweiterungen' },
  es: { ...EN, title: 'Complementos', back: 'Complementos' },
  it: { ...EN, title: 'Estensioni', back: 'Estensioni' },
  pt: { ...EN, title: 'Extensões', back: 'Extensões' },
  nl: { ...EN, title: 'Invoegtoepassingen', back: 'Invoegtoepassingen' },
  ru: { ...EN, title: 'Плагины', back: 'Плагины' },
  pl: { ...EN, title: 'Wtyczki', back: 'Wtyczki' },
  cs: { ...EN, title: 'Doplňky', back: 'Doplňky' },
  ar: { ...EN, title: 'الإضافات', back: 'الإضافات' },
  he: { ...EN, title: 'תוספים', back: 'תוספים' },
  hi: { ...EN, title: 'प्लगइन', back: 'प्लगइन' },
  th: { ...EN, title: 'ปลั๊กอิน', back: 'ปลั๊กอิน' },
  id: { ...EN, title: 'Pengaya', back: 'Pengaya' },
  ms: { ...EN, title: 'Pemalam', back: 'Pemalam' },
  vi: { ...EN, title: 'Tiện ích', back: 'Tiện ích' },
  tr: { ...EN, title: 'Eklentiler', back: 'Eklentiler' },
  hu: { ...EN, title: 'Bővítmények', back: 'Bővítmények' },

  ko: {
    title: '플러그인',
    search: '검색',
    filterAria: '보기',
    all: '전체',
    connectors: '커넥터',
    skills: '스킬',
    add: '추가',
    newSkill: '새 스킬…',
    importSkillMd: 'SKILL.md 가져오기…',
    importZip: '스킬 패키지(.zip) 가져오기…',
    importFolder: '스킬 폴더 가져오기…',
    googleOauth: 'Google Drive (브라우저 OAuth)…',
    installed: '내 플러그인',
    popular: '가장 많이 사용되는 항목',
    results: '검색 결과',
    noneInstalled: '아직 설치한 플러그인이 없습니다.',
    noMatch: '일치하는 플러그인이 없습니다.',
    allInstalled: '추가할 수 있는 항목을 모두 설치했습니다.',
    cloudDesc: '동기화된 {name} 폴더에서 문서를 열고 저장합니다.',
    googleDesc: '브라우저로 로그인한 뒤 Google Drive 파일을 열고 저장합니다.',
    captionCloud: '클라우드 폴더 · {where}',
    captionConnector: '커넥터 · 제작: {name}',
    captionSkill: '스킬 · {source}',
    localMyDrive: '로컬 내 드라이브',
    localSynced: '이 컴퓨터와 동기화됨',
    browserSignIn: '브라우저 로그인',
    googleWaiting: '브라우저를 기다리는 중…',
    googleSignIn: '브라우저로 로그인(drive.file)…',
    skillPackage: '스킬 패키지',
    community: '커뮤니티 스킬',
    update: '업데이트',
    remove: '제거',
    more: '{name} 추가 작업',
    addItem: '{name} 추가',
    addedToFolders: '{name}을(를) 폴더 목록에 추가했습니다.',
    installedNotice: '{name}을(를) 설치했습니다.',
    removeConfirm: '"{name}"을(를) 제거할까요?',
    close: '닫기',
    editSkill: '스킬 편집',
    mcpRegistry: 'MCP Registry',
    copyMcpConfig: 'MCP 설정 복사',
    disconnect: '연결 해제',
    mcpCopied: '{name} MCP 설정을 복사했습니다.',
    urlCopied: '{name} 주소를 복사했습니다.',
    connectedNotice: '{name} 설정을 저장했습니다.',
    saveConfig: '설정 저장',
    savedConfig: '로컬에 저장됨',
    notSaved: '저장 안 됨',
    searchRegistry: 'MCP 레지스트리 검색',
    searchNotice: '검색하면 검색어가 공개 MCP 레지스트리로 전송됩니다.',
    details: '{name} 상세 정보',
    back: '플러그인',
    by: '제작: {name}',
    developer: '개발자',
    verified: '검증됨',
    license: '라이선스',
    popularity: '인기 지표',
    safety: '안전 및 액세스',
    learnMore: '자세히 보기',
    repository: '저장소',
    website: '웹사이트',
    tagSkill: '스킬',
    tagConnector: '커넥터',
    tagCloud: '클라우드 드라이브',
    pillOfficial: '공식',
    pillCommunity: '커뮤니티',
    pillInstalled: '설치됨',
    builtIn: '기본 제공',
    connected: '연결됨',
    notConnected: '연결되지 않음',
    notInstalled: '설치되지 않음',
    on: '켜짐',
    off: '꺼짐',
    personal: '개인',
    you: '나',
    unknown: '알 수 없음',
    connectorUrl: '커넥터 URL',
    transport: '전송 방식',
    transportHttp: 'Streamable HTTP MCP',
    transportSse: 'SSE MCP',
    config: '설정',
    copyUrl: 'URL 복사',
    copyMcpJson: 'MCP JSON 복사',
    location: '위치',
    access: '액세스',
    locationLocal: '로컬 동기화 폴더',
    locationOauth: 'Google OAuth · drive.file',
    accessFolders: '폴더 사이드바 트리',
    accessPicked: '직접 고르거나 만든 파일',
    command: '명령어',
    instructions: '지침',
    loading: '지침을 불러오는 중…',
    loadFailed: '지침을 불러오지 못했습니다.',
    safetyHost: '서버 주소 · {host}',
    safetyLocal: '동기화된 로컬 폴더만 읽음',
    safetyOauth: '직접 고르거나 만든 파일만 볼 수 있음(drive.file)',
    safetySkill: '로컬에서 프롬프트 지침으로 실행됨',
    overviewSkill:
      '켜 두면 채팅의 / 메뉴에 나타납니다. 고르거나 명령어를 입력하면 어시스턴트가 작업 중인 문서에 이 지침을 따릅니다.',
    overviewConnector:
      '서버 주소를 이 기기에 저장합니다. 인증과 도구 사용 가능 여부는 확인되지 않았습니다. 다른 MCP 클라이언트에 설정을 복사할 수 있습니다.',
    overviewCloud: '폴더 사이드바에 이 폴더를 추가해 다른 폴더처럼 문서를 열고 저장할 수 있습니다.',
    overviewGoogle:
      '브라우저로 로그인해 파일을 하나씩 열고, 가져오고, 올립니다. 직접 고르거나 만든 파일만 공유됩니다(drive.file).',
    install: '설치',
    connect: '연결',
    addToFolders: '폴더에 추가',
    starsAria: '별 {n}개',
    downloadsAria: '다운로드 {n}회',
  },
}

export const pluginsText = (lang: Lang): PluginsText => PLUGINS_TEXT[lang] ?? EN

/** a main-process error without Electron's "Error invoking remote method …" wrapper */
const errorText = (e: unknown) =>
  (e instanceof Error ? e.message : String(e)).replace(
    /^Error invoking remote method '[^']*': (?:Error: )?/,
    '',
  )

/** `budget-planner` → `Budget Planner` */
export const titleCase = (name: string): string =>
  name
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')

/** a SKILL.md without its YAML frontmatter */
const stripFrontmatter = (raw: string): string =>
  raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '').trim()

/** `https://github.com/owner/repo` → `owner/repo` */
const repoOf = (url: string): string => url.replace(/^https?:\/\/(www\.)?github\.com\//, '')

/** `owner/repo` → its GitHub page; anything else → none */
const githubUrl = (repo?: string): string | undefined =>
  repo && /^[\w.-]+\/[\w.-]+$/.test(repo) ? `https://github.com/${repo}` : undefined

/** `io.github.upstash/context7` → Upstash, `com.notion/mcp` → Notion */
const publisherOf = (id: string): string => {
  const labels = (id.split('/')[0] ?? id).split('.')
  const name =
    labels[0] === 'io' && labels[1] === 'github' && labels[2]
      ? labels[2]
      : (labels[1] ?? labels[0] ?? id)
  return name.charAt(0).toUpperCase() + name.slice(1)
}

const hostOf = (url: string): string => {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

// ── Synced cloud folders ────────────────────────────────

/**
 * One synced cloud folder, read loosely: builds with `status().mounts` list
 * every detected drive, older ones only report iCloud Drive.
 */
interface LocalCloudMount {
  id: string
  provider: string
  label: string
  subtitle?: string
  path?: string
  added: boolean
}

const PROVIDER_LABEL: Record<string, string> = {
  'google-drive': 'Google Drive',
  icloud: 'iCloud Drive',
  onedrive: 'OneDrive',
  dropbox: 'Dropbox',
}

const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined)

export function cloudMountsOf(status: CloudDriveStatus, icloudLabel: string): LocalCloudMount[] {
  const raw = (status as { mounts?: unknown }).mounts
  if (Array.isArray(raw)) {
    return raw.flatMap((m: Record<string, unknown> | null) => {
      const id = str(m?.id)
      if (!m || !id) return []
      const provider = str(m.provider) ?? id
      return [
        {
          id,
          provider,
          label: str(m.label) ?? PROVIDER_LABEL[provider] ?? id,
          subtitle: str(m.subtitle),
          path: str(m.path),
          added: m.added === true,
        },
      ]
    })
  }
  return status.icloud.available
    ? [
        {
          id: 'icloud',
          provider: 'icloud',
          label: icloudLabel,
          path: status.icloud.path,
          added: status.icloud.added,
        },
      ]
    : []
}

type MountApi = {
  addMountedDrive?: (id: string) => Promise<{ ok: boolean; message?: string }>
}

// ── Page state that outlives the page ───────────────────

type GoogleBusy = 'id' | 'connect' | 'disconnect' | 'import' | 'upload'

/**
 * The cloud status and a running Google operation live outside the
 * component: leaving Plugins during a Google sign-in (which waits for the
 * browser) and coming back still shows it waiting, with Cancel, and the
 * result lands even while the page is not mounted.
 */
interface PluginsOpState {
  cloud: CloudDriveStatus | null
  googleBusy: GoogleBusy | null
  googleError: string | null
  error: string | null
  notice: string | null
}
const EMPTY_OP: PluginsOpState = {
  cloud: null,
  googleBusy: null,
  googleError: null,
  error: null,
  notice: null,
}
let opState: PluginsOpState = EMPTY_OP
const opListeners = new Set<() => void>()
const setOp = (patch: Partial<PluginsOpState>) => {
  opState = { ...opState, ...patch }
  for (const listener of opListeners) listener()
}
const subscribeOp = (listener: () => void) => {
  opListeners.add(listener)
  return () => {
    opListeners.delete(listener)
  }
}
const readOp = () => opState
/** tests: start from no operation and no status */
export const resetPluginsState = () => setOp(EMPTY_OP)

const cloudApi = () => (typeof window === 'undefined' ? undefined : window.onyouCloudDrive)
const intg = () => (typeof window === 'undefined' ? undefined : window.aiOfficeIntegrations)
const ossApi = () => (typeof window === 'undefined' ? undefined : window.onyouOssCatalog)

/** `mcpServers` config for one remote connector, the shape MCP clients read */
export const mcpConfigOf = (c: Pick<OssMcpConnector, 'name' | 'remoteUrl'>): string =>
  JSON.stringify({ mcpServers: { [c.name]: { url: c.remoteUrl } } }, null, 2)

const refreshCloud = () => {
  const api = cloudApi()
  if (!api) return Promise.resolve()
  return api
    .status()
    .then((next) => setOp({ cloud: next }))
    .catch(() => undefined)
}

/** one Google Drive call with the shared busy flag and error */
async function runGoogle(
  kind: GoogleBusy,
  action: () => Promise<{ ok: boolean; message?: string }>,
): Promise<boolean> {
  setOp({ googleBusy: kind, googleError: null })
  try {
    const res = await action()
    if (!res.ok) setOp({ googleError: res.message ?? null })
    return res.ok
  } catch (e) {
    setOp({ googleError: errorText(e) })
    return false
  } finally {
    setOp({ googleBusy: null })
    void refreshCloud()
  }
}

// ── Items ───────────────────────────────────────────────

const matches = (item: PluginItem, q: string) =>
  !q ||
  !!item.remote ||
  [item.title, item.description, item.command ?? ''].some((v) => v.toLowerCase().includes(q))

/** the default All view: this many connectors and skills after the cloud drives */
const ALL_CONNECTORS = 4
const ALL_SKILLS = 8
const isGoogle = (item: PluginItem) =>
  item.key === 'google-oauth' || /^google drive/i.test(item.title)

// ── Page ────────────────────────────────────────────────

export function PluginsSection({
  lang,
  initialFilter = 'all',
  onRootsChanged,
}: {
  lang: Lang
  initialFilter?: PluginsFilter
  /** the sidebar tree reloads its roots (a cloud folder joined the folder list) */
  onRootsChanged?: () => void
  /** Settings › Integrations (coding-agent links and the MCP server are managed there) */
  onOpenIntegrations?: () => void
}) {
  const P = pluginsText(lang)
  const S = skillsStrings(lang)
  const C = (FOLDERS_TEXT[lang] ?? FOLDERS_TEXT.en).cloud
  const { cloud, googleBusy, error, notice } = useSyncExternalStore(subscribeOp, readOp, readOp)
  const skills = useSkillLibrary()
  const skillsApi = window.onyouSkills
  const api = cloudApi()

  const [filter, setFilter] = useState<PluginsFilter>(initialFilter)
  const [query, setQuery] = useState('')
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  const [rowMenu, setRowMenu] = useState<string | null>(null)
  /** the item whose detail page replaces the list */
  const [detailKey, setDetailKey] = useState<string | null>(null)
  const [dialog, setDialog] = useState<
    | { kind: 'google'; picking?: boolean }
    | { kind: 'skill'; editing: RegisteredSkill | null; draft: PersonalSkillDraft }
    | null
  >(null)

  const [packages, setPackages] = useState<FoundSkill[]>([])
  const [recommended, setRecommended] = useState<RecommendedSkill[]>([])
  const [ossSkills, setOssSkills] = useState<OssCatalogSkill[]>([])
  /** the registry without a query: connected ones plus the curated list */
  const [mcp, setMcp] = useState<OssMcpConnector[]>([])
  const [mcpSearch, setMcpSearch] = useState<{ q: string; list: OssMcpConnector[] } | null>(null)
  const searchSeq = useRef(0)

  const loadMcp = useCallback(async () => {
    const list = await Promise.resolve()
      .then(() => ossApi()?.listMcpRegistry?.())
      .catch(() => undefined)
    if (list) setMcp(list)
  }, [])

  const loadIntegrations = useCallback(async () => {
    // each method is checked: a preload from before a feature answers with a partial object
    const [found, offered, oss] = await Promise.all([
      Promise.resolve()
        .then(() => intg()?.listSkills?.())
        .catch(() => undefined),
      Promise.resolve()
        .then(() => intg()?.listRecommendedSkills?.())
        .catch(() => undefined),
      Promise.resolve()
        .then(() => ossApi()?.listSkills?.())
        .catch(() => undefined),
    ])
    setPackages(found ?? [])
    setRecommended(offered ?? [])
    setOssSkills(oss ?? [])
  }, [])

  useEffect(() => {
    void refreshCloud()
    void loadIntegrations()
    void loadMcp()
  }, [loadIntegrations, loadMcp])

  // Typing filters locally. Only the explicit registry action sends a query.
  const [searchingRegistry, setSearchingRegistry] = useState(false)
  useEffect(() => {
    searchSeq.current++
    setMcpSearch(null)
    setSearchingRegistry(false)
  }, [query, filter])
  const searchRegistry = async () => {
    const q = query.trim()
    if (!q || filter === 'skills' || searchingRegistry) return
    const seq = ++searchSeq.current
    setSearchingRegistry(true)
    try {
      const list = await ossApi()?.listMcpRegistry?.(q)
      if (list && seq === searchSeq.current) setMcpSearch({ q, list })
    } catch (error) {
      if (seq === searchSeq.current) say({ error: String(error) })
    } finally {
      if (seq === searchSeq.current) setSearchingRegistry(false)
    }
  }

  const say = (patch: { error?: string | null; notice?: string | null }) =>
    setOp({ error: null, notice: null, ...patch })

  /** one action at a time per row; failures land in the page's status line */
  const run = async (key: string, task: () => Promise<unknown>): Promise<boolean> => {
    if (busyKey) return false
    setBusyKey(key)
    say({})
    try {
      await task()
      return true
    } catch (e) {
      say({ error: fill(S.failed, { reason: errorText(e) }) })
      return false
    } finally {
      setBusyKey(null)
    }
  }

  const runSkill = (key: string, task: () => Promise<unknown>) =>
    run(key, async () => {
      await task()
      await refreshSkillLibrary()
    })
  const runPackage = (key: string, task: () => Promise<unknown>) =>
    run(key, async () => {
      await task()
      await loadIntegrations()
    })

  const addMount = (mount: LocalCloudMount) =>
    void run(`mount:${mount.id}`, async () => {
      if (!api) return
      const ext = api as unknown as MountApi
      // a bridge without the mount list only knows how to add iCloud Drive
      const res = ext.addMountedDrive
        ? await ext.addMountedDrive(mount.id)
        : mount.id === 'icloud'
          ? await api.addICloudFolder()
          : { ok: false, message: C.unavailable }
      await refreshCloud()
      if (!res.ok) throw new Error(res.message ?? '')
      onRootsChanged?.()
      say({ notice: fill(P.addedToFolders, { name: mount.label }) })
    })

  const uploadToGoogle = () =>
    void (async () => {
      if (!api) return
      say({})
      setOp({ googleBusy: 'upload', googleError: null })
      try {
        const res = await api.uploadGoogleFile()
        if (res.ok) say({ notice: fill(C.uploaded, { name: res.name }) })
        else if (!('cancelled' in res)) say({ error: res.message })
      } catch (e) {
        say({ error: errorText(e) })
      } finally {
        setOp({ googleBusy: null })
      }
    })()

  const removeConfirmed = (name: string) => window.confirm(fill(P.removeConfirm, { name }))

  const connectMcp = (c: OssMcpConnector) =>
    void run(`remote:${c.id}`, async () => {
      const res = await ossApi()!.connectMcp(c.id)
      if (!res.ok) throw new Error(res.message)
      setMcp((list) => [...list.filter((x) => x.id !== c.id), res.connector])
      say({ notice: fill(P.connectedNotice, { name: c.title }) })
      await loadMcp()
    })

  const disconnectMcp = (c: OssMcpConnector) =>
    void run(`remote:${c.id}`, async () => {
      const res = await ossApi()!.disconnectMcp(c.id)
      if (!res.ok) throw new Error(res.message)
      setMcp((list) => list.map((x) => (x.id === c.id ? { ...x, connected: false } : x)))
      await loadMcp()
    })

  /** the clipboard, or the main process when the renderer may not write it */
  const copyText = (key: string, text: string, done: string) =>
    void run(key, async () => {
      try {
        await navigator.clipboard.writeText(text)
      } catch {
        await intg()!.copyText(text)
      }
      say({ notice: done })
    })

  const copyMcpConfig = (c: OssMcpConnector) =>
    copyText(`remote:${c.id}`, mcpConfigOf(c), fill(P.mcpCopied, { name: c.title }))

  const editSkill = (skill: RegisteredSkill) =>
    setDialog({
      kind: 'skill',
      editing: skill,
      draft: {
        name: skill.name,
        slashCommand: skill.slashCommand ?? '',
        description: skill.description,
        promptTemplate: skill.promptTemplate,
      },
    })

  const openGoogle = (picking?: boolean) => setDialog({ kind: 'google', picking })

  // ── what is installed, what can be added ──

  const { installed, directory } = useMemo(() => {
    const inst: PluginItem[] = []
    const dir: PluginItem[] = []
    const mounts = cloud ? cloudMountsOf(cloud, C.icloud) : []
    const g = api && cloud ? cloud.google : null
    const googleSignIn: MenuAction | null =
      g && !g.connected ? { label: P.googleSignIn, onSelect: () => openGoogle() } : null

    // synced cloud folders
    for (const mount of mounts) {
      const key = `mount:${mount.id}`
      const isGoogleMount = mount.provider === 'google-drive'
      const add = () => addMount(mount)
      const detail = (action?: MenuAction): PluginDetail => ({
        tag: 'cloud',
        pill: mount.added ? P.pillInstalled : P.pillOfficial,
        author: PRODUCT_NAME,
        verified: true,
        license: P.builtIn,
        overview: [
          fill(P.cloudDesc, { name: mount.label }),
          P.overviewCloud,
          ...(isGoogleMount && googleSignIn ? [P.overviewGoogle] : []),
        ],
        safety: P.safetyLocal,
        cloud: {
          location: P.locationLocal,
          access: P.accessFolders,
          signIn: isGoogleMount && googleSignIn ? googleSignIn : undefined,
        },
        component: { status: mount.added ? P.connected : P.notConnected, action },
        actions: action ? [action] : [],
      })
      const base = {
        key,
        kind: 'connector' as const,
        title: mount.label,
        description: fill(P.cloudDesc, { name: mount.label }),
      }
      if (mount.added) {
        inst.push({ ...base, badge: P.connected, detail: detail() })
      } else {
        dir.push({
          ...base,
          group: 'cloud',
          seal: 'verified',
          caption: fill(P.captionCloud, {
            where: isGoogleMount ? P.localMyDrive : P.localSynced,
          }),
          onAdd: add,
          detail: detail({ label: P.addToFolders, onSelect: add, primary: true }),
        })
      }
    }

    // Google Drive through the browser (drive.file): one Google Drive row, so with a
    // local My Drive folder the sign-in is offered from that row's detail page instead
    if (api && g) {
      const key = 'google-oauth'
      const scope = g.encryptionAvailable ? C.googleScope : C.noEncryption
      const googleDetail = (
        connected: boolean,
        component?: MenuAction,
        actions: MenuAction[] = [],
      ): PluginDetail => ({
        tag: 'cloud',
        pill: connected ? P.pillInstalled : P.pillOfficial,
        author: PRODUCT_NAME,
        verified: true,
        license: P.builtIn,
        overview: [P.googleDesc, P.overviewGoogle, scope],
        safety: P.safetyOauth,
        cloud: { location: P.locationOauth, access: P.accessPicked },
        component: { status: connected ? P.connected : P.notConnected, action: component },
        actions,
      })
      if (g.connected) {
        const disconnect: MenuAction = {
          label: C.disconnect,
          danger: true,
          onSelect: () =>
            void runGoogle('disconnect', () => api.disconnectGoogle()).then((ok) => {
              // the dialog shows Google errors; from the page they go to the page's line
              if (!ok) say({ error: readOp().googleError })
            }),
        }
        const actions: MenuAction[] = [
          { label: C.uploadFile, onSelect: uploadToGoogle },
          { label: C.importFile, onSelect: () => openGoogle(true) },
          disconnect,
        ]
        inst.push({
          key,
          kind: 'connector',
          title: C.google,
          description: P.googleDesc,
          badge: P.connected,
          busy: googleBusy !== null,
          menu: actions,
          detail: googleDetail(true, { ...disconnect, primary: false }, actions),
        })
      } else if (!mounts.some((m) => m.provider === 'google-drive')) {
        const signIn: MenuAction = { ...googleSignIn!, primary: true }
        dir.push({
          key,
          kind: 'connector',
          group: 'cloud',
          title: C.google,
          description: g.encryptionAvailable ? P.googleDesc : C.noEncryption,
          seal: 'verified',
          caption: fill(P.captionCloud, { where: P.browserSignIn }),
          onAdd: () => openGoogle(),
          pendingText: googleBusy === 'connect' ? P.googleWaiting : undefined,
          detail: googleDetail(false, { label: P.connect, onSelect: () => openGoogle() }, [signIn]),
        })
      }
    }

    // remote connectors from the Official MCP Registry
    if (ossApi()) {
      const connectorDetail = (
        c: OssMcpConnector,
        curated: boolean,
        action: MenuAction,
        actions: MenuAction[],
      ): PluginDetail => {
        const web = c.websiteUrl && /^https:\/\//i.test(c.websiteUrl) ? c.websiteUrl : undefined
        const repo = githubUrl(c.repo)
        return {
          tag: 'connector',
          pill: c.connected ? P.savedConfig : curated ? P.pillOfficial : P.mcpRegistry,
          author: publisherOf(c.id),
          verified: curated,
          license: c.license ?? P.unknown,
          overview: [c.description || P.mcpRegistry, P.overviewConnector],
          safety: fill(P.safetyHost, { host: hostOf(c.remoteUrl) }),
          link: web
            ? { label: P.website, url: web }
            : repo
              ? { label: P.repository, url: repo }
              : undefined,
          endpoint: {
            url: c.remoteUrl,
            transport: c.transportType === 'sse' ? P.transportSse : P.transportHttp,
            onCopyUrl: () =>
              copyText(`remote:${c.id}`, c.remoteUrl, fill(P.urlCopied, { name: c.title })),
            onCopyConfig: () => copyMcpConfig(c),
          },
          component: { status: c.connected ? P.savedConfig : P.notSaved, action },
          actions,
        }
      }
      const counts = (c: OssMcpConnector) => ({ stars: c.stars, downloads: c.downloads })
      // only curated connectors carry counts or a repository; a connected registry
      // search result does not, and never shows as verified
      const isCurated = (c: OssMcpConnector) =>
        c.stars !== undefined || c.downloads !== undefined || !!c.repo
      for (const c of mcp) {
        if (!c.connected) continue
        const disconnect = { label: P.remove, danger: true, onSelect: () => disconnectMcp(c) }
        inst.push({
          key: `remote:${c.id}`,
          kind: 'connector',
          title: c.title,
          description: c.description || P.mcpRegistry,
          badge: P.savedConfig,
          ...counts(c),
          menu: [{ label: P.copyMcpConfig, onSelect: () => copyMcpConfig(c) }, disconnect],
          detail: connectorDetail(c, isCurated(c), disconnect, [disconnect]),
        })
      }
      // the curated list first (a search matches it locally), then live registry results
      // that are not already shown by id or address
      const live = mcpSearch && mcpSearch.q === query.trim() ? mcpSearch.list : []
      const seenIds = new Set(mcp.filter((c) => c.connected).map((c) => c.id))
      const seenUrls = new Set(mcp.filter((c) => c.connected).map((c) => c.remoteUrl))
      const offered = [
        ...mcp.filter((c) => !c.connected).map((c) => ({ c, fromRegistry: false })),
        ...live.filter((c) => !c.connected).map((c) => ({ c, fromRegistry: true })),
      ]
      for (const { c, fromRegistry } of offered) {
        if (seenIds.has(c.id) || seenUrls.has(c.remoteUrl)) continue
        seenIds.add(c.id)
        seenUrls.add(c.remoteUrl)
        const connect = { label: P.saveConfig, onSelect: () => connectMcp(c), primary: true }
        dir.push({
          key: `remote:${c.id}`,
          kind: 'connector',
          group: fromRegistry ? 'registry' : 'curated',
          title: c.title,
          description: c.description || P.mcpRegistry,
          seal: fromRegistry ? undefined : 'verified',
          caption: fill(P.captionConnector, { name: publisherOf(c.id) }),
          ...counts(c),
          remote: fromRegistry,
          onAdd: connect.onSelect,
          detail: connectorDetail(c, !fromRegistry, { ...connect, primary: false }, [connect]),
        })
      }
    }

    // curated open-source SKILL.md packages
    const installedNames = new Set(packages.map((p) => p.name))
    const ossByName = new Map(ossSkills.map((s) => [s.installName, s]))
    for (const skill of ossSkills) {
      if (skill.installed || installedNames.has(skill.installName)) continue
      const key = `oss:${skill.id}`
      const install = () =>
        void runPackage(key, async () => {
          const res = await ossApi()!.installSkill(skill.id)
          if (!res.ok) throw new Error(res.message)
          say({ notice: fill(P.installedNotice, { name: skill.title }) })
        })
      const installAction = { label: P.install, onSelect: install, primary: true }
      const repo = githubUrl(skill.repo)
      dir.push({
        key,
        kind: 'skill',
        group: 'oss',
        title: skill.title,
        description: skill.description,
        seal: 'community',
        caption: fill(P.captionSkill, { source: skill.repo }),
        stars: skill.stars,
        downloads: skill.downloads,
        onAdd: install,
        detail: {
          tag: 'skill',
          pill: P.pillCommunity,
          author: skill.repo.split('/')[0] ?? skill.repo,
          verified: true,
          license: skill.license,
          overview: [skill.description, P.overviewSkill],
          safety: P.safetySkill,
          link: repo ? { label: P.repository, url: repo } : undefined,
          body: {
            load: async () => {
              const res = await ossApi()!.previewSkill(skill.id)
              if (!res.ok) throw new Error(res.message)
              return res.body
            },
          },
          component: {
            status: P.notInstalled,
            action: { ...installAction, primary: false },
          },
          actions: [installAction],
        },
      })
    }

    // the skill library: built-in, open-source and personal; on or off, it is installed
    for (const skill of skills) {
      const key = `skill:${skill.pluginId}:${skill.id}`
      const on = isSkillEnabled(skill)
      const setEnabled = (enabled: boolean) =>
        void runSkill(key, () =>
          skillsApi!.setEnabled({ id: skill.id, scope: skill.scope, enabled }),
        )
      const personal = skill.scope === 'personal'
      const builtIn = skill.scope === 'built-in'
      const menu: MenuAction[] =
        personal && skillsApi
          ? [
              { label: S.edit, onSelect: () => editSkill(skill) },
              {
                label: S.exportBtn,
                onSelect: () => void run(key, () => skillsApi.export(skill.id)),
              },
              {
                label: S.remove,
                danger: true,
                onSelect: () =>
                  window.confirm(fill(S.removeConfirm, { name: skill.name })) &&
                  void runSkill(key, () => skillsApi.remove(skill.id)),
              },
            ]
          : []
      const command = skill.slashCommand ? `/${skill.slashCommand}` : undefined
      const upstream = skill.openSource?.upstreamRepo
      inst.push({
        key,
        kind: 'skill',
        title: skill.name,
        description: skill.description,
        badge: builtIn ? P.builtIn : undefined,
        command,
        toggle: skillsApi
          ? {
              on,
              label: fill(S.toggle, { name: skill.name }),
              onChange: () => setEnabled(!on),
            }
          : undefined,
        menu: menu.length ? menu : undefined,
        detail: {
          tag: 'skill',
          pill: builtIn ? P.builtIn : P.pillInstalled,
          author: builtIn
            ? PRODUCT_NAME
            : upstream
              ? (repoOf(upstream).split('/')[0] ?? P.unknown)
              : personal
                ? P.you
                : P.unknown,
          verified: builtIn,
          license: builtIn
            ? P.builtIn
            : skill.scope === 'open-source'
              ? (skill.openSource?.license ?? P.unknown)
              : P.personal,
          overview: [skill.description, P.overviewSkill].filter(Boolean),
          safety: P.safetySkill,
          link:
            upstream && /^https:\/\//i.test(upstream)
              ? { label: P.repository, url: upstream }
              : undefined,
          command,
          body: skill.promptTemplate ? { text: skill.promptTemplate } : undefined,
          component: { status: command ?? (on ? P.on : P.off) },
          actions: menu,
        },
      })
    }

    // SKILL.md packages in our own folder, and the bundled ones not yet there
    const offered = new Map(recommended.map((r) => [r.name, r]))
    const loadBody = (path: string) => async () =>
      stripFrontmatter((await intg()!.skillBody(path)) ?? '')
    for (const pkg of packages) {
      const key = `pkg:${pkg.name}`
      const rec = offered.get(pkg.name)
      const oss = ossByName.get(pkg.name)
      const title = oss?.title ?? titleCase(pkg.name)
      const menu: MenuAction[] = []
      if (rec?.state === 'outdated')
        menu.push({
          label: P.update,
          onSelect: () => void runPackage(key, () => intg()!.installRecommendedSkill(pkg.name)),
        })
      if (intg()?.removeSkill)
        menu.push({
          label: P.remove,
          danger: true,
          onSelect: () =>
            removeConfirmed(title) && void runPackage(key, () => intg()!.removeSkill(pkg.name)),
        })
      const repo = githubUrl(oss?.repo)
      const description = oss?.description ?? (pkg.description || P.skillPackage)
      inst.push({
        key,
        kind: 'skill',
        title,
        description,
        badge: rec ? P.builtIn : undefined,
        stars: oss?.stars,
        downloads: oss?.downloads,
        menu,
        detail: {
          tag: 'skill',
          pill: P.pillInstalled,
          author: oss ? (oss.repo.split('/')[0] ?? oss.repo) : rec ? PRODUCT_NAME : P.unknown,
          verified: !!(oss || rec),
          license: oss?.license ?? (rec ? P.builtIn : P.unknown),
          overview: [description, P.overviewSkill],
          safety: P.safetySkill,
          link: repo ? { label: P.repository, url: repo } : undefined,
          body: intg()?.skillBody ? { load: loadBody(pkg.path) } : undefined,
          component: { status: P.pillInstalled },
          actions: menu,
        },
      })
    }
    const have = new Set(packages.map((p) => p.name))
    for (const rec of recommended) {
      if (rec.state !== 'missing' || have.has(rec.name)) continue
      const key = `rec:${rec.name}`
      const title = titleCase(rec.name)
      const install = () =>
        void runPackage(key, async () => {
          await intg()!.installRecommendedSkill(rec.name)
          say({ notice: fill(P.installedNotice, { name: title }) })
        })
      const installAction = { label: P.install, onSelect: install, primary: true }
      const description = rec.description || P.community
      dir.push({
        key,
        kind: 'skill',
        group: 'bundled',
        title,
        description,
        caption: fill(P.captionSkill, { source: P.builtIn }),
        onAdd: install,
        detail: {
          tag: 'skill',
          pill: P.builtIn,
          author: PRODUCT_NAME,
          verified: true,
          license: P.builtIn,
          overview: [description, P.overviewSkill],
          safety: P.safetySkill,
          body: intg()?.skillBody ? { load: loadBody(rec.path) } : undefined,
          component: {
            status: P.notInstalled,
            action: { ...installAction, primary: false },
          },
          actions: [installAction],
        },
      })
    }
    return { installed: inst, directory: dir }
    // the handlers close over state read at call time; rebuilding on data changes is enough
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    cloud,
    googleBusy,
    skills,
    packages,
    recommended,
    ossSkills,
    mcp,
    mcpSearch,
    query,
    lang,
    busyKey,
  ])

  const q = query.trim().toLowerCase()
  const byFilter = (item: PluginItem) =>
    filter === 'all' ||
    (filter === 'connectors' ? item.kind === 'connector' : item.kind === 'skill')
  const shownInstalled = installed.filter((i) => byFilter(i) && matches(i, q))
  const inGroup = (group: NonNullable<PluginItem['group']>) =>
    directory.filter((i) => i.group === group)
  // the one Google Drive row leads the cloud drives
  const cloudRows = [
    ...inGroup('cloud').filter(isGoogle),
    ...inGroup('cloud').filter((i) => !isGoogle(i)),
  ]

  /** the directory: a short curated list, or everything that matches a search */
  const section: { key: string; title: string; items: PluginItem[]; empty?: string } = q
    ? {
        key: 'results',
        title: P.results,
        items: directory.filter((i) => byFilter(i) && matches(i, q)),
        empty: P.noMatch,
      }
    : {
        key: 'popular',
        title: P.popular,
        items:
          filter === 'all'
            ? [
                ...cloudRows,
                ...inGroup('curated').slice(0, ALL_CONNECTORS),
                ...inGroup('oss').slice(0, ALL_SKILLS),
              ]
            : filter === 'connectors'
              ? [...cloudRows, ...inGroup('curated')]
              : inGroup('oss'),
      }

  const findItem = (key: string) =>
    installed.find((i) => i.key === key) ?? directory.find((i) => i.key === key)
  // an install moves an item from the directory to Installed under a new key: the page
  // follows it in the same render, or goes back to the list when it is gone
  const followKey = (key: string): string | null =>
    key.startsWith('oss:')
      ? `pkg:${ossSkills.find((s) => `oss:${s.id}` === key)?.installName ?? ''}`
      : key.startsWith('rec:')
        ? `pkg:${key.slice(4)}`
        : null
  const detailItem = detailKey
    ? (findItem(detailKey) ?? findItem(followKey(detailKey) ?? ''))
    : undefined
  const shownKey = detailItem?.key ?? null
  useEffect(() => {
    if (detailKey !== shownKey) setDetailKey(shownKey)
  }, [detailKey, shownKey])

  // back on the list, the row that was opened has the focus again
  const listRef = useRef<HTMLDivElement | null>(null)
  const lastOpened = useRef<string | null>(null)
  useEffect(() => {
    if (detailKey) {
      lastOpened.current = detailKey
      return
    }
    const key = lastOpened.current
    lastOpened.current = null
    if (!key) return
    const row = [...(listRef.current?.querySelectorAll<HTMLElement>('[data-key]') ?? [])].find(
      (r) => r.dataset.key === key,
    )
    row?.focus({ preventScroll: false })
  }, [detailKey])

  // ── Add ▾ ──

  const addRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    if (!addOpen && !rowMenu) return
    const onDown = (e: MouseEvent) => {
      const target = e.target as Element | null
      if (addOpen && addRef.current?.contains(target)) return
      if (rowMenu && target?.closest?.('.plg-menu-wrap')) return
      setAddOpen(false)
      setRowMenu(null)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setAddOpen(false)
      setRowMenu(null)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [addOpen, rowMenu])

  const addActions: MenuAction[] = []
  if (skillsApi) {
    addActions.push({
      label: P.newSkill,
      onSelect: () =>
        setDialog({
          kind: 'skill',
          editing: null,
          draft: { name: '', slashCommand: '', description: '', promptTemplate: '' },
        }),
    })
    addActions.push({
      label: P.importSkillMd,
      onSelect: () =>
        void runSkill('import', async () => {
          const res = await skillsApi.import()
          if (res) say({ notice: fill(S.importDone, { n: res.imported.length }) })
        }),
    })
  }
  if (intg()?.importSkillZip)
    addActions.push({
      label: P.importZip,
      onSelect: () => void runPackage('import', () => intg()!.importSkillZip(P.importZip)),
    })
  if (intg()?.importSkillFolder)
    addActions.push({
      label: P.importFolder,
      onSelect: () => void runPackage('import', () => intg()!.importSkillFolder(P.importFolder)),
    })
  if (api) addActions.push({ label: P.googleOauth, onSelect: () => openGoogle() })

  const renderMenu = (key: string, title: string, actions: MenuAction[], rowBusy = false) => (
    <div className="plg-menu-wrap">
      <button
        type="button"
        className="plg-icon-btn"
        aria-label={fill(P.more, { name: title })}
        aria-haspopup="menu"
        aria-expanded={rowMenu === key}
        disabled={busyKey !== null || rowBusy}
        onClick={() => setRowMenu(rowMenu === key ? null : key)}
      >
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="3.5" cy="8" r="1.2" fill="currentColor" />
          <circle cx="8" cy="8" r="1.2" fill="currentColor" />
          <circle cx="12.5" cy="8" r="1.2" fill="currentColor" />
        </svg>
      </button>
      {rowMenu === key && (
        <div className="plg-menu" role="menu">
          {actions.map((a) => (
            <button
              key={a.label}
              type="button"
              role="menuitem"
              className={`plg-menu-item${a.danger ? ' danger' : ''}`}
              onClick={() => {
                setRowMenu(null)
                a.onSelect()
              }}
            >
              {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )

  /** a row opens its detail page on click, Enter or Space */
  const opener = (item: PluginItem) => ({
    tabIndex: 0,
    'aria-label': fill(P.details, { name: item.title }),
    onClick: () => setDetailKey(item.key),
    onKeyDown: (e: ReactKeyboardEvent) => {
      if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
      e.preventDefault()
      setDetailKey(item.key)
    },
  })
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation()
  const tileOf = (item: PluginItem) => (
    <PluginTile item={{ key: item.key, kind: item.kind, icon: '', title: item.title }} size="sm" />
  )

  const renderRow = (item: PluginItem) => {
    const hasStats = item.stars !== undefined || item.downloads !== undefined
    return (
      <li key={item.key} className="plg-dir-row" data-key={item.key} {...opener(item)}>
        {tileOf(item)}
        <div className="plg-dir-text">
          <div className="plg-dir-title-row">
            <span className="plg-card-title">{item.title}</span>
            {item.seal === 'verified' && <VerifiedSeal label={P.verified} />}
            {item.seal === 'community' && <span className="plg-pill">{P.pillCommunity}</span>}
          </div>
          {item.description && <p className="plg-card-desc">{item.description}</p>}
          {(item.caption || hasStats) && (
            <p className="plg-card-meta">
              {item.caption}
              {item.caption && hasStats && <span className="plg-dot"> · </span>}
              <PluginStats item={item} P={P} />
            </p>
          )}
        </div>
        {item.pendingText ? (
          <span className="plg-pending">{item.pendingText}</span>
        ) : (
          <button
            type="button"
            className="plg-plus"
            aria-label={fill(P.addItem, { name: item.title })}
            disabled={busyKey !== null}
            onClick={(e) => {
              stop(e)
              item.onAdd?.()
            }}
            onKeyDown={stop}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M8 2.8v10.4M2.8 8h10.4"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </svg>
          </button>
        )}
      </li>
    )
  }

  const status = (error || notice) && (
    <p
      className={`plg-status${error ? ' error' : ''}`}
      role={error ? 'alert' : 'status'}
      title={error ?? notice ?? undefined}
    >
      {error ?? notice}
    </p>
  )

  const list = (
    <div ref={listRef}>
      <header className="plg-head">
        <h1 className="plg-title">{P.title}</h1>
        <div className="plg-toolbar">
          <label className="plg-search">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <circle cx="7" cy="7" r="4.6" stroke="currentColor" strokeWidth="1.3" />
              <path
                d="m10.4 10.4 3.4 3.4"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </svg>
            <input
              type="search"
              value={query}
              placeholder={P.search}
              aria-label={P.search}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="plg-seg" role="tablist" aria-label={P.filterAria}>
            {(['all', 'connectors', 'skills'] as const).map((f) => (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={filter === f}
                className={`plg-seg-btn${filter === f ? ' active' : ''}`}
                onClick={() => setFilter(f)}
              >
                {P[f]}
              </button>
            ))}
          </div>
          {addActions.length > 0 && (
            <div className="plg-add" ref={addRef}>
              <button
                type="button"
                className="plg-add-btn"
                aria-haspopup="menu"
                aria-expanded={addOpen}
                onClick={() => setAddOpen(!addOpen)}
              >
                {P.add}
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
                  <path
                    d="m2.5 3.8 2.5 2.4 2.5-2.4"
                    stroke="currentColor"
                    strokeWidth="1.3"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
              {addOpen && (
                <div className="plg-menu plg-add-menu" role="menu">
                  {addActions.map((a) => (
                    <button
                      key={a.label}
                      type="button"
                      role="menuitem"
                      className="plg-menu-item"
                      disabled={busyKey !== null}
                      onClick={() => {
                        setAddOpen(false)
                        a.onSelect()
                      }}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
        {q && filter !== 'skills' && ossApi()?.listMcpRegistry && (
          <div className="plg-registry-action">
            <button
              type="button"
              className="plg-seg-btn"
              disabled={searchingRegistry}
              onClick={() => void searchRegistry()}
            >
              {P.searchRegistry}
            </button>
            <span>{P.searchNotice}</span>
          </div>
        )}
      </header>

      {status}

      <h2 className="plg-section-title">{P.installed}</h2>
      {shownInstalled.length === 0 ? (
        <p className="plg-empty">{q ? P.noMatch : P.noneInstalled}</p>
      ) : (
        <ul className="plg-installed">
          {shownInstalled.map((item) => (
            <li key={item.key} className="plg-row" data-key={item.key} {...opener(item)}>
              {tileOf(item)}
              <span className="plg-row-text">
                <span className="plg-row-title">
                  <span className="plg-row-name">{item.title}</span>
                  {item.badge && <span className="plg-badge">{item.badge}</span>}
                </span>
                {item.description && <span className="plg-row-sub">{item.description}</span>}
              </span>
              <span className="plg-row-actions" onClick={stop} onKeyDown={stop}>
                {item.menu &&
                  item.menu.length > 0 &&
                  renderMenu(item.key, item.title, item.menu, item.busy)}
                {item.toggle && (
                  <button
                    type="button"
                    className="plg-switch"
                    role="switch"
                    aria-checked={item.toggle.on}
                    aria-label={item.toggle.label}
                    disabled={busyKey !== null}
                    onClick={item.toggle.onChange}
                  />
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="plg-directory">
        <div className="plg-dir-section" data-section={section.key}>
          <h2 className="plg-section-title">{section.title}</h2>
          {section.items.length === 0 ? (
            <p className="plg-empty">{section.empty ?? P.allInstalled}</p>
          ) : (
            <ul className="plg-grid">{section.items.map(renderRow)}</ul>
          )}
        </div>
      </div>
    </div>
  )

  return (
    <>
      <section className="plugins-page" aria-label={P.title}>
        {detailItem ? (
          <>
            {status}
            <PluginDetailPage
              key={detailItem.key}
              item={detailItem}
              P={P}
              disabled={busyKey !== null}
              escapeEnabled={dialog === null}
              onBack={() => setDetailKey(null)}
            />
          </>
        ) : (
          list
        )}
      </section>
      {/* outside the section: its container query would otherwise hold the fixed overlay */}
      {dialog?.kind === 'google' && (
        <GoogleDriveDialog
          lang={lang}
          startPicking={dialog.picking}
          onClose={() => setDialog(null)}
          onNotice={(text) => say({ notice: text })}
        />
      )}
      {dialog?.kind === 'skill' && (
        <SkillDialog
          lang={lang}
          editing={dialog.editing}
          draft={dialog.draft}
          skills={skills}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  )
}

// ── Dialogs ─────────────────────────────────────────────

function Dialog({
  title,
  closeLabel,
  onClose,
  className,
  tag,
  children,
}: {
  title: string
  closeLabel: string
  onClose: () => void
  className?: string
  /** a small label after the title (Skill, Connector, Cloud drive) */
  tag?: string
  children: ReactNode
}) {
  const card = useRef<HTMLDivElement | null>(null)
  const closeBtn = useRef<HTMLButtonElement | null>(null)
  useModalFocus(card, closeBtn, onClose)
  return (
    <div className="plg-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className={`plg-dialog${className ? ` ${className}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        ref={card}
      >
        <div className="plg-dialog-head">
          <span className="plg-dialog-heading">
            <h3 className="plg-dialog-title">{title}</h3>
            {tag && <span className="plg-detail-tag">{tag}</span>}
          </span>
          <button
            type="button"
            className="plg-icon-btn"
            aria-label={closeLabel}
            ref={closeBtn}
            onClick={onClose}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
              <path
                d="m3.5 3.5 7 7m0-7-7 7"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

/** Google Drive over the browser: client id, sign-in, upload and import */
function GoogleDriveDialog({
  lang,
  startPicking,
  onClose,
  onNotice,
}: {
  lang: Lang
  startPicking?: boolean
  onClose: () => void
  onNotice: (text: string) => void
}) {
  const P = pluginsText(lang)
  const C = (FOLDERS_TEXT[lang] ?? FOLDERS_TEXT.en).cloud
  const api = cloudApi()
  const {
    cloud,
    googleBusy: busy,
    googleError: error,
  } = useSyncExternalStore(subscribeOp, readOp, readOp)
  const [editingId, setEditingId] = useState(false)
  const [idDraft, setIdDraft] = useState('')
  const [picking, setPicking] = useState(false)
  const [query, setQuery] = useState('')
  const [files, setFiles] = useState<CloudDriveFile[] | null>(null)
  const [fileId, setFileId] = useState<string | null>(null)
  const [roots, setRoots] = useState<FolderRoot[]>([])
  const [target, setTarget] = useState('')

  useEffect(() => {
    void window.aiOffice
      .folderRoots()
      .then(setRoots)
      .catch(() => undefined)
  }, [])
  const usableRoots = roots.filter((r) => r.usable)
  const targetFolder = usableRoots.some((r) => r.path === target)
    ? target
    : (usableRoots[0]?.path ?? '')

  const loadFiles = useCallback(
    (q: string) => {
      if (!api) return
      setOp({ googleError: null })
      setFiles(null)
      // a new search never keeps a pick from the previous results
      setFileId(null)
      void api
        .listGoogleFiles(q)
        .then((res) => {
          if (res.ok) setFiles(res.files)
          else {
            setFiles([])
            setOp({ googleError: res.message })
          }
        })
        .catch((e: unknown) => {
          setFiles([])
          setOp({ googleError: errorText(e) })
        })
    },
    [api],
  )

  const connected = !!cloud?.google.connected
  useEffect(() => {
    if (startPicking && connected) {
      setPicking(true)
      loadFiles('')
    }
  }, [startPicking, connected, loadFiles])

  const g = cloud?.google
  const body = (): ReactNode => {
    if (!api || !g) return <p className="plg-dialog-text">{C.unavailable}</p>
    return (
      <>
        <div className="plg-dialog-row">
          <span className="plg-row-text">
            <span className="plg-row-title">
              <span className="plg-row-name">{C.google}</span>
              {g.connected && <span className="plg-badge">{C.connected}</span>}
            </span>
            <span className="plg-row-sub">
              {g.encryptionAvailable ? C.googleScope : C.noEncryption}
            </span>
          </span>
        </div>

        {editingId ? (
          <form
            className="plg-form"
            onSubmit={(e) => {
              e.preventDefault()
              void runGoogle('id', () => api.setGoogleClientId(idDraft)).then((ok) => {
                if (ok) setEditingId(false)
              })
            }}
          >
            <label className="plg-label" htmlFor="plg-google-client-id">
              {C.clientIdLabel}
            </label>
            <input
              id="plg-google-client-id"
              className="plg-input"
              value={idDraft}
              placeholder={C.clientIdPlaceholder}
              spellCheck={false}
              autoComplete="off"
              onChange={(e) => setIdDraft(e.target.value)}
            />
            <span className="plg-hint">{C.clientIdHint}</span>
            <div className="plg-dialog-actions">
              <button type="button" className="plg-btn" onClick={() => setEditingId(false)}>
                {C.cancel}
              </button>
              <button type="submit" className="plg-btn primary" disabled={busy !== null}>
                {C.save}
              </button>
            </div>
          </form>
        ) : (
          <div className="plg-dialog-actions">
            {!g.configured && (
              <button
                type="button"
                className="plg-btn primary"
                disabled={busy !== null}
                onClick={() => {
                  setIdDraft('')
                  setEditingId(true)
                }}
              >
                {C.configure}
              </button>
            )}
            {g.configured && !g.connected && (
              <>
                {!g.fromEnv && busy !== 'connect' && (
                  <button
                    type="button"
                    className="plg-btn"
                    disabled={busy !== null}
                    onClick={() => {
                      setIdDraft(g.clientId ?? '')
                      setEditingId(true)
                    }}
                  >
                    {C.editId}
                  </button>
                )}
                {busy === 'connect' && (
                  // the sign-in waits up to five minutes for the browser: let it go sooner
                  <button
                    type="button"
                    className="plg-btn"
                    onClick={() => void api.disconnectGoogle().catch(() => undefined)}
                  >
                    {C.cancel}
                  </button>
                )}
                <button
                  type="button"
                  className="plg-btn primary"
                  disabled={busy !== null || !g.encryptionAvailable}
                  onClick={() => void runGoogle('connect', () => api.connectGoogle())}
                >
                  {busy === 'connect' ? C.connecting : C.connect}
                </button>
              </>
            )}
            {g.connected && (
              <>
                <button
                  type="button"
                  className="plg-btn"
                  disabled={busy !== null}
                  onClick={() =>
                    void runGoogle('disconnect', () => api.disconnectGoogle()).then(() =>
                      setPicking(false),
                    )
                  }
                >
                  {C.disconnect}
                </button>
                <button
                  type="button"
                  className="plg-btn"
                  disabled={busy !== null}
                  onClick={() =>
                    void (async () => {
                      setOp({ googleBusy: 'upload', googleError: null })
                      try {
                        const res = await api.uploadGoogleFile()
                        if (res.ok) {
                          onNotice(fill(C.uploaded, { name: res.name }))
                          if (picking) loadFiles(query)
                        } else if (!('cancelled' in res)) setOp({ googleError: res.message })
                      } catch (e) {
                        setOp({ googleError: errorText(e) })
                      } finally {
                        setOp({ googleBusy: null })
                      }
                    })()
                  }
                >
                  {busy === 'upload' ? C.uploading : C.uploadFile}
                </button>
                <button
                  type="button"
                  className="plg-btn primary"
                  disabled={busy !== null}
                  onClick={() => {
                    if (picking) setPicking(false)
                    else {
                      setPicking(true)
                      setFileId(null)
                      loadFiles(query)
                    }
                  }}
                >
                  {picking ? C.close : C.importFile}
                </button>
              </>
            )}
          </div>
        )}

        {g.connected && picking && (
          <div className="plg-picker">
            <form
              className="plg-inline"
              onSubmit={(e) => {
                e.preventDefault()
                loadFiles(query)
              }}
            >
              <input
                className="plg-input"
                value={query}
                placeholder={C.searchPlaceholder}
                aria-label={C.search}
                onChange={(e) => setQuery(e.target.value)}
              />
              <button type="submit" className="plg-btn">
                {C.search}
              </button>
            </form>
            {files === null ? (
              <p className="plg-hint">…</p>
            ) : files.length === 0 ? (
              <p className="plg-hint">{C.noFiles}</p>
            ) : (
              <ul className="plg-files" role="listbox" aria-label={C.importFile}>
                {files.map((f) => (
                  <li key={f.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={fileId === f.id}
                      className={`plg-file${fileId === f.id ? ' selected' : ''}`}
                      onClick={() => setFileId(f.id)}
                    >
                      <span className="plg-file-name" title={f.name}>
                        {f.name}
                      </span>
                      {f.isWorkspace && <span className="plg-hint">{C.exported}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="plg-inline">
              <label className="plg-label" htmlFor="plg-google-target">
                {C.saveTo}
              </label>
              <select
                id="plg-google-target"
                className="plg-input"
                value={targetFolder}
                onChange={(e) => setTarget(e.target.value)}
              >
                {usableRoots.map((r) => (
                  <option key={r.path} value={r.path}>
                    {r.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="plg-btn primary"
                disabled={busy !== null || !fileId || !targetFolder}
                onClick={() => {
                  if (!fileId || !targetFolder) return
                  void (async () => {
                    setOp({ googleBusy: 'import', googleError: null })
                    try {
                      const res = await api.importGoogleFile({ fileId, targetFolder })
                      if (res.ok) {
                        onNotice(
                          fill(C.imported, {
                            // the file name only: a full local path is not shown
                            path: res.localPath.split(/[\\/]/).pop() ?? res.localPath,
                          }),
                        )
                        setPicking(false)
                      } else setOp({ googleError: res.message })
                    } catch (e) {
                      setOp({ googleError: errorText(e) })
                    } finally {
                      setOp({ googleBusy: null })
                    }
                  })()
                }}
              >
                {busy === 'import' ? C.importing : C.import}
              </button>
            </div>
          </div>
        )}

        {error && (
          <p className="plg-status error" role="alert">
            {error}
          </p>
        )}
      </>
    )
  }

  return (
    <Dialog title={C.google} closeLabel={P.close} onClose={onClose}>
      {body()}
    </Dialog>
  )
}

/** a personal skill: new, or one being edited */
function SkillDialog({
  lang,
  editing,
  draft: initial,
  skills,
  onClose,
}: {
  lang: Lang
  editing: RegisteredSkill | null
  draft: PersonalSkillDraft
  skills: readonly RegisteredSkill[]
  onClose: () => void
}) {
  const P = pluginsText(lang)
  const S = skillsStrings(lang)
  const [draft, setDraft] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const problem = draftProblem(draft, skills, editing?.id)
  const api = window.onyouSkills

  const save = async () => {
    if (!api || problem || busy) return
    setBusy(true)
    setError(null)
    try {
      const skill = personalSkillFromDraft(
        draft,
        new Set(skills.map((k) => k.id)),
        editing ?? undefined,
      )
      await api.upsert(skill)
      await refreshSkillLibrary()
      onClose()
    } catch (e) {
      setError(fill(S.failed, { reason: errorText(e) }))
    } finally {
      setBusy(false)
    }
  }

  const field = (key: keyof PersonalSkillDraft) => ({
    value: draft[key],
    onChange: (e: { target: { value: string } }) => setDraft({ ...draft, [key]: e.target.value }),
  })

  return (
    <Dialog title={editing ? P.editSkill : S.create} closeLabel={P.close} onClose={onClose}>
      <form
        className="plg-form"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <label className="plg-label">
          {S.fieldName}
          <input className="plg-input" maxLength={120} {...field('name')} />
        </label>
        <label className="plg-label">
          {S.fieldCommand}
          <input
            className="plg-input"
            maxLength={33}
            placeholder="/my-skill"
            {...field('slashCommand')}
          />
        </label>
        <label className="plg-label">
          {S.fieldDescription}
          <input className="plg-input" maxLength={1000} {...field('description')} />
        </label>
        <label className="plg-label">
          {S.fieldPrompt}
          <textarea
            className="plg-input plg-textarea"
            placeholder={S.fieldPromptHint}
            {...field('promptTemplate')}
          />
        </label>
        {problem?.kind === 'badCommand' && <p className="plg-status error">{S.errCommand}</p>}
        {problem?.kind === 'commandTaken' && (
          <p className="plg-status error">{fill(S.errCommandTaken, { cmd: problem.cmd })}</p>
        )}
        {error && (
          <p className="plg-status error" role="alert">
            {error}
          </p>
        )}
        <div className="plg-dialog-actions">
          <button type="button" className="plg-btn" onClick={onClose}>
            {S.cancel}
          </button>
          <button type="submit" className="plg-btn primary" disabled={!!problem || busy || !api}>
            {S.save}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
