// Home › Manage folders › Cloud drives.
//
// iCloud Drive: the local synced folder, added to the folder list in one click
// (nothing is copied or moved). Google Drive: drive.file scope, PKCE sign-in
// through the system browser with a loopback redirect. Tokens are kept only
// encrypted by the OS keychain (Electron safeStorage); without it the Google
// side stays off rather than writing tokens in plaintext.
import { createHash, randomBytes } from 'node:crypto'
import {
  mkdir,
  lstat,
  open,
  readdir,
  readFile,
  realpath,
  rename,
  stat,
  unlink,
  writeFile,
  type FileHandle,
} from 'node:fs/promises'
import { homedir as osHomedir } from 'node:os'
import { basename, dirname, extname, join, resolve, sep } from 'node:path'
import { ipcMain, type IpcMainInvokeEvent, type WebContents } from 'electron'
import {
  CloudAuthError,
  detectICloudDrive,
  GOOGLE_CLIENT_SECRET_ENV,
  GoogleAuth,
  GoogleDriveClient,
  OFFICE_MIME_TYPES,
  resolveGoogleClientConfig,
  type CloudTokenSet,
  type CloudTokenStore,
  type FetchLike,
  type GoogleClientConfig,
  type ICloudDriveInfo,
} from '@genoffice/agent-core/cloud-drive'
import { GOOGLE_MY_DRIVE_NAMES } from './folder-roots'
import { isInsideRoot } from './folder-tree'
import {
  CLOUD_DRIVE_CHANNELS,
  type CloudDriveFile,
  type CloudDriveResult,
  type CloudDriveStatus,
  type CloudProviderKind,
  type MountedCloudDrive,
} from '../shared/cloud-drive-api'

export const GOOGLE_TOKEN_FILE = 'google-drive-token.enc'
export const CLOUD_DRIVE_SETTINGS_FILE = 'cloud-drive-settings.json'
/** a shorter client id variable, accepted beside the core's ONYOU_GOOGLE_OAUTH_CLIENT_ID */
export const GOOGLE_CLIENT_ID_ENV_ALT = 'ONYOU_GOOGLE_CLIENT_ID'
const CLIENT_ID_MAX = 256

export function fromMainFrame(event: IpcMainInvokeEvent): boolean {
  return !event.sender.isDestroyed() && event.senderFrame === event.sender.mainFrame
}

// ---------------------------------------------------------------------------
// Token store
// ---------------------------------------------------------------------------

export interface SafeStorageLike {
  isEncryptionAvailable(): boolean
  encryptString(plain: string): Buffer
  decryptString(encrypted: Buffer): string
}

export const ENCRYPTION_UNAVAILABLE_MESSAGE =
  'Secure storage is not available on this system, so Google Drive cannot be connected. Tokens are never stored unencrypted.'

function isTokenSet(value: unknown): value is CloudTokenSet {
  const v = value as Partial<CloudTokenSet> | null
  return (
    !!v &&
    typeof v.accessToken === 'string' &&
    typeof v.expiresAt === 'number' &&
    typeof v.scope === 'string' &&
    typeof v.tokenType === 'string' &&
    (v.refreshToken === undefined || typeof v.refreshToken === 'string')
  )
}

/**
 * Tokens encrypted with the OS keychain. save() fails closed when encryption
 * is unavailable; load() returns null for a missing, foreign or undecryptable
 * file; clear() always works.
 */
export function createSafeStorageTokenStore(
  filePath: string,
  safeStorage: SafeStorageLike,
): CloudTokenStore {
  return {
    async load() {
      if (!safeStorage.isEncryptionAvailable()) return null
      try {
        const parsed: unknown = JSON.parse(safeStorage.decryptString(await readFile(filePath)))
        return isTokenSet(parsed) ? parsed : null
      } catch {
        return null
      }
    },
    async save(tokens) {
      if (!safeStorage.isEncryptionAvailable()) throw new Error(ENCRYPTION_UNAVAILABLE_MESSAGE)
      const data = safeStorage.encryptString(JSON.stringify(tokens))
      await mkdir(dirname(filePath), { recursive: true })
      const tmp = `${filePath}.${randomBytes(6).toString('hex')}.tmp`
      try {
        await writeFile(tmp, data, { mode: 0o600, flag: 'wx' })
        await rename(tmp, filePath)
      } catch (error) {
        await unlink(tmp).catch(() => undefined)
        throw error
      }
    },
    async clear() {
      await unlink(filePath).catch((error: NodeJS.ErrnoException) => {
        if (error.code !== 'ENOENT') throw error
      })
    },
  }
}

// ---------------------------------------------------------------------------
// Pure checks
// ---------------------------------------------------------------------------

/** the browser opens Google's consent page and nothing else */
export function isAllowedGoogleAuthUrl(raw: string): boolean {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return false
  }
  return (
    url.protocol === 'https:' &&
    url.hostname === 'accounts.google.com' &&
    !url.port &&
    !url.username &&
    !url.password
  )
}

/** '' clears; otherwise a trimmed, printable id without spaces */
export function normalizeClientId(input: unknown): string | null {
  if (typeof input !== 'string') return null
  const id = input.trim()
  if (id === '') return ''
  if (id.length > CLIENT_ID_MAX || !/^[\x21-\x7e]+$/.test(id)) return null
  return id
}

const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i

/** C0/C1 controls and bidi overrides, kept as escapes so the source shows them */
const UNSAFE_NAME_CHARS = new RegExp(
  // eslint-disable-next-line no-control-regex -- control characters are rejected on purpose
  '[\\u0000-\\u001f\\u007f-\\u009f\\u200e\\u200f\\u202a-\\u202e\\u2066-\\u2069]',
  'g',
)

/**
 * A Drive file name as a safe local base name with the extension of what was
 * actually downloaded: no separators, no "..", no control or bidi characters,
 * never empty, never a Windows device name.
 */
export function sanitizeImportName(name: string, extension: string): string {
  const ext = extension.replace(/[^a-z0-9]/gi, '').toLowerCase()
  // path parts are joined, never followed: "../../a/b" becomes "a_b"
  let base = String(name ?? '')
    .replace(UNSAFE_NAME_CHARS, '')
    .split(/[/\\]/)
    .filter((part) => part !== '' && part !== '.' && part !== '..')
    .join('_')
    .replace(/[:*?"<>|]/g, '_')
  if (ext && base.toLowerCase().endsWith(`.${ext}`)) base = base.slice(0, -(ext.length + 1))
  base = base
    .replace(/\.{2,}/g, '.')
    .replace(/^[\s.]+|[\s.]+$/g, '')
    .slice(0, 120)
    .replace(/[\s.]+$/g, '')
  if (!base || WINDOWS_RESERVED.test(base)) base = base ? `_${base}` : 'Untitled'
  return ext ? `${base}.${ext}` : base
}

/**
 * The real directory to import into, or null when it is not one of the folder
 * roots or a directory inside one. Both sides go through realpath, so a
 * symlink cannot lead out of a root.
 */
export async function resolveImportTarget(
  target: unknown,
  roots: readonly string[],
): Promise<string | null> {
  if (typeof target !== 'string' || !target.trim()) return null
  let real: string
  try {
    real = await realpath(target)
    if (!(await stat(real)).isDirectory()) return null
  } catch {
    return null
  }
  for (const root of roots) {
    try {
      const realRoot = await realpath(root)
      if (isInsideRoot(realRoot, real)) return real
    } catch {
      // a missing root accepts nothing
    }
  }
  return null
}

/**
 * Writes `data` to `dir/name` (or `name (2)`, `name (3)`, … when taken) without
 * ever replacing anything: each candidate is created exclusively (O_CREAT |
 * O_EXCL, which also refuses a symlink in its place), so there is no
 * check-then-write window. Returns the path written.
 */
export async function writeNewFileAtomic(
  dir: string,
  name: string,
  data: Uint8Array,
): Promise<string> {
  const ext = extname(name)
  const base = name.slice(0, name.length - ext.length)
  for (let n = 1; n <= 500; n++) {
    const candidate = join(dir, n === 1 ? name : `${base} (${n})${ext}`)
    let handle: FileHandle
    try {
      handle = await open(candidate, 'wx', 0o600)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') continue
      throw error
    }
    // the file is ours from here: a failed write removes it rather than leave half a file
    try {
      await handle.writeFile(data)
      await handle.sync()
      await handle.close()
    } catch (error) {
      await handle.close().catch(() => undefined)
      await unlink(candidate).catch(() => undefined)
      throw error
    }
    return candidate
  }
  throw new Error('No free file name in the target folder')
}

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024

const UPLOAD_MIME_TYPES: Readonly<Record<string, string>> = {
  ...OFFICE_MIME_TYPES,
  md: 'text/markdown',
  markdown: 'text/markdown',
  txt: 'text/plain',
  csv: 'text/csv',
  html: 'text/html',
  htm: 'text/html',
  odt: 'application/vnd.oasis.opendocument.text',
  ods: 'application/vnd.oasis.opendocument.spreadsheet',
  odp: 'application/vnd.oasis.opendocument.presentation',
}

export function uploadMimeType(path: string): string {
  return UPLOAD_MIME_TYPES[extname(path).slice(1).toLowerCase()] ?? 'application/octet-stream'
}

/** a regular file's bytes, refused above `maxBytes` (checked on the open handle, then while reading) */
export async function readFileCapped(path: string, maxBytes: number): Promise<Uint8Array> {
  const handle = await open(path, 'r')
  try {
    const info = await handle.stat()
    if (!info.isFile()) throw new Error('Choose a file, not a folder')
    if (info.size > maxBytes)
      throw new Error(`The file is larger than ${Math.round(maxBytes / 1048576)} MB`)
    const buffer = Buffer.alloc(info.size + 1)
    let read = 0
    while (read < buffer.length) {
      const { bytesRead } = await handle.read(buffer, read, buffer.length - read, read)
      if (bytesRead === 0) break
      read += bytesRead
    }
    if (read > maxBytes)
      throw new Error(`The file is larger than ${Math.round(maxBytes / 1048576)} MB`)
    return new Uint8Array(buffer.buffer, buffer.byteOffset, Math.min(read, info.size))
  } finally {
    await handle.close()
  }
}

// ---------------------------------------------------------------------------
// Synced cloud folders on this computer
// ---------------------------------------------------------------------------

export const MOUNT_SUBTITLE = 'Local cloud folder'
export const MOUNT_SUBTITLE_MY_DRIVE = 'Local cloud folder · My Drive'

const CLOUD_STORAGE_PROVIDERS: readonly {
  match: RegExp
  provider: CloudProviderKind
  label: string
}[] = [
  { match: /^GoogleDrive/i, provider: 'google-drive', label: 'Google Drive' },
  { match: /^OneDrive/i, provider: 'onedrive', label: 'OneDrive' },
  { match: /^Dropbox/i, provider: 'dropbox', label: 'Dropbox' },
]

const isDir = async (path: string): Promise<boolean> => {
  try {
    return (await stat(path)).isDirectory()
  } catch {
    return false
  }
}

/**
 * "/a/b/" and "/a/b" are the same folder; a bare root stays as it is. Only this
 * platform's separators are stripped: on POSIX a backslash is part of a name,
 * so "/a/b\\" stays a different folder from "/a/b".
 */
const stripTrailingSep = (path: string): string => {
  const trimmed = path.replace(sep === '\\' ? /[\\/]+$/ : /\/+$/, '')
  return trimmed === '' || /^[a-z]:$/i.test(trimmed) ? path : trimmed
}

const canonicalDir = async (path: string): Promise<string> =>
  stripTrailingSep(await realpath(path).catch(() => resolve(path)))

/**
 * True when `target` is `base` or inside it after both are resolved through
 * realpath, so a symlink cannot lead a cloud folder out of where its client
 * keeps it. Anything unresolvable is outside.
 */
export async function isRealPathInside(target: string, base: string): Promise<boolean> {
  return (await realPathInside(target, base)) !== null
}

/** the real path of `target` when it is `base` or inside it (both through realpath), else null */
export async function realPathInside(target: string, base: string): Promise<string | null> {
  try {
    const [realTarget, realBase] = await Promise.all([realpath(target), realpath(base)])
    const t = stripTrailingSep(realTarget)
    const b = stripTrailingSep(realBase)
    return t === b || t.startsWith(b.endsWith(sep) ? b : b + sep) ? t : null
  } catch {
    return null
  }
}

/** true when `path` itself is a symbolic link (or cannot be examined) */
const isSymlinkOrMissing = async (path: string): Promise<boolean> => {
  try {
    return (await lstat(path)).isSymbolicLink()
  } catch {
    return true
  }
}

/** an opaque id for a CloudStorage folder: its name carries the account (an email address) */
export const cloudStorageMountId = (provider: CloudProviderKind, entryName: string): string =>
  `cloudstorage:${provider}:${createHash('sha256').update(entryName).digest('hex').slice(0, 12)}`

/** a mount and the folder it must stay inside */
type FoundMount = Omit<MountedCloudDrive, 'added'> & { base: string }

export interface MountDiscoveryOptions {
  platform?: NodeJS.Platform
  homeDir?: () => string
  env?: Record<string, string | undefined>
  /** the folder list, to mark what is already added */
  folderRoots?: () => readonly string[]
  detectICloud?: () => Promise<ICloudDriveInfo>
}

async function cloudStorageMounts(home: string): Promise<FoundMount[]> {
  const base = join(home, 'Library', 'CloudStorage')
  let entries: { name: string; isDirectory(): boolean; isSymbolicLink(): boolean }[]
  try {
    entries = await readdir(base, { withFileTypes: true })
  } catch {
    return [] // missing folder, or no permission to list it
  }
  // the CloudStorage folder itself must not lead out of the home folder
  if (!(await isRealPathInside(base, home))) return []
  const found: FoundMount[] = []
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const kind = CLOUD_STORAGE_PROVIDERS.find((p) => p.match.test(entry.name))
    if (!kind) continue
    const entryPath = join(base, entry.name)
    if (!(entry.isDirectory() || entry.isSymbolicLink()) || !(await isDir(entryPath))) continue
    // a symlinked entry that leads out of CloudStorage is not a cloud folder
    if (!(await isRealPathInside(entryPath, base))) continue
    let path = entryPath
    let subtitle = MOUNT_SUBTITLE
    if (kind.provider === 'google-drive') {
      for (const name of GOOGLE_MY_DRIVE_NAMES) {
        const child = join(entryPath, name)
        if ((await isDir(child)) && (await isRealPathInside(child, entryPath))) {
          path = child
          subtitle = MOUNT_SUBTITLE_MY_DRIVE
          break
        }
      }
    }
    // the folder name carries the account (e.g. an email address): it stays in
    // the path only, never in the id, label or subtitle
    found.push({
      id: cloudStorageMountId(kind.provider, entry.name),
      provider: kind.provider,
      label: kind.label,
      subtitle,
      path,
      base: path === entryPath ? base : entryPath,
    })
  }
  return found
}

async function windowsMounts(
  home: string,
  env: Record<string, string | undefined>,
): Promise<FoundMount[]> {
  const envOneDrive = env.OneDrive?.trim() || undefined
  const candidates: {
    id: string
    provider: CloudProviderKind
    label: string
    path?: string
    /** the folder it must stay inside: the home folder, or the client's own root */
    base?: string
  }[] = [
    {
      id: 'win:google-drive',
      provider: 'google-drive',
      label: 'Google Drive',
      path: join(home, 'Google Drive'),
    },
    {
      id: 'win:my-drive',
      provider: 'google-drive',
      label: 'Google Drive',
      path: join(home, 'My Drive'),
    },
    {
      id: 'win:onedrive-env',
      provider: 'onedrive',
      label: 'OneDrive',
      path: envOneDrive,
      base: envOneDrive,
    },
    { id: 'win:onedrive', provider: 'onedrive', label: 'OneDrive', path: join(home, 'OneDrive') },
    { id: 'win:dropbox', provider: 'dropbox', label: 'Dropbox', path: join(home, 'Dropbox') },
    {
      id: 'win:icloud',
      provider: 'icloud',
      label: 'iCloud Drive',
      path: join(home, 'iCloudDrive'),
    },
  ]
  const seen = new Set<string>()
  const found: FoundMount[] = []
  for (const c of candidates) {
    if (!c.path || !(await isDir(c.path))) continue
    const base = c.base ?? home
    if (!(await isRealPathInside(c.path, base))) continue
    // %OneDrive% is its own base: accepted when it is a real folder, not a link, or inside home
    if (c.base && (await isSymlinkOrMissing(c.path)) && !(await isRealPathInside(c.path, home)))
      continue
    const key = (await canonicalDir(c.path)).toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    found.push({
      id: c.id,
      provider: c.provider,
      label: c.label,
      subtitle: MOUNT_SUBTITLE,
      path: c.path,
      base,
    })
  }
  return found
}

/**
 * The cloud drives whose desktop clients keep a synced folder on this
 * computer. Never throws; anything unreadable is left out.
 */
export async function discoverMountedCloudDrives(
  opts: MountDiscoveryOptions = {},
): Promise<MountedCloudDrive[]> {
  return (await discoverMounts(opts)).map(({ base: _base, ...m }) => m)
}

async function discoverMounts(
  opts: MountDiscoveryOptions,
): Promise<(MountedCloudDrive & { base: string })[]> {
  const platform = opts.platform ?? process.platform
  let home: string
  try {
    home = (opts.homeDir ?? osHomedir)()
  } catch {
    return []
  }
  if (!home) return []
  const found: FoundMount[] = []
  try {
    if (platform === 'darwin') {
      const detect =
        opts.detectICloud ?? (() => detectICloudDrive({ platform, homedir: () => home }))
      const info = await detect().catch(() => null)
      const icloudBase = join(home, 'Library', 'Mobile Documents')
      if (
        info?.available &&
        info.path &&
        (await isRealPathInside(icloudBase, home)) &&
        (await isRealPathInside(info.path, icloudBase))
      ) {
        found.push({
          id: 'icloud',
          provider: 'icloud',
          label: 'iCloud Drive',
          subtitle: MOUNT_SUBTITLE,
          path: info.path,
          base: icloudBase,
        })
      }
      found.push(...(await cloudStorageMounts(home)))
    } else if (platform === 'win32') {
      found.push(...(await windowsMounts(home, opts.env ?? process.env)))
    }
  } catch {
    // discovery is best effort
  }
  let roots: string[]
  try {
    roots = await Promise.all((opts.folderRoots?.() ?? []).map(canonicalDir))
  } catch {
    roots = []
  }
  const caseless = platform === 'win32' || platform === 'darwin'
  const key = (p: string) => (caseless ? p.toLowerCase() : p)
  const listed = new Set(roots.map(key))
  return Promise.all(
    found.map(async (m) => ({ ...m, added: listed.has(key(await canonicalDir(m.path))) })),
  )
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

export interface CloudDriveIpcDeps {
  userDataDir: () => string
  safeStorage: SafeStorageLike
  /** the folder list (default save folder + added folders) */
  folderRoots: () => string[]
  /** the same helper Home's "Add folder" uses */
  addFolderRoot: (path: string) => void
  openExternal: (url: string) => Promise<void> | void
  /** the open-file dialog for "Upload file"; null when cancelled */
  pickUploadFile?: () => Promise<string | null>
  /** Manage folders lives on Home: only that window may drive it */
  canManage?: (sender: WebContents) => boolean
  detectICloud?: () => Promise<ICloudDriveInfo>
  /** for synced cloud folder discovery; default os.homedir */
  homeDir?: () => string
  /** for synced cloud folder discovery; default process.platform */
  platform?: NodeJS.Platform
  env?: Record<string, string | undefined>
  fetch?: FetchLike
  /** called once; the callback aborts a running sign-in (before-quit) */
  onQuit?: (abort: () => void) => void
}

type Handler = (event: IpcMainInvokeEvent, ...args: unknown[]) => Promise<unknown>

const failure = (error: unknown): { ok: false; message: string } => ({
  ok: false,
  message: error instanceof Error ? error.message : String(error),
})

export function createCloudDriveHandlers(
  deps: CloudDriveIpcDeps,
): Record<keyof typeof CLOUD_DRIVE_CHANNELS, Handler> & { abortAll(): void } {
  const env = deps.env ?? process.env
  const tokenPath = () => join(deps.userDataDir(), GOOGLE_TOKEN_FILE)
  const settingsPath = () => join(deps.userDataDir(), CLOUD_DRIVE_SETTINGS_FILE)
  // the path is resolved per call: userData is only final once the app is ready
  const fileStore = () => createSafeStorageTokenStore(tokenPath(), deps.safeStorage)
  const store: CloudTokenStore = {
    load: () => fileStore().load(),
    save: (t) => fileStore().save(t),
    clear: () => fileStore().clear(),
  }

  // a desktop OAuth client's secret is not confidential, but the token
  // exchange may still need it: it applies whichever way the id was given
  const envSecret = (): Pick<GoogleClientConfig, 'clientSecret'> => {
    const secret = env[GOOGLE_CLIENT_SECRET_ENV]?.trim()
    return secret ? { clientSecret: secret } : {}
  }
  const envClient = (): GoogleClientConfig | null => {
    const core = resolveGoogleClientConfig(env)
    if (core) return core
    const alt = normalizeClientId(env[GOOGLE_CLIENT_ID_ENV_ALT])
    return alt ? { clientId: alt, ...envSecret() } : null
  }

  const readSavedClientId = async (): Promise<string | null> => {
    try {
      const parsed = JSON.parse(await readFile(settingsPath(), 'utf8')) as {
        googleClientId?: unknown
      }
      const id = normalizeClientId(parsed.googleClientId)
      return id || null
    } catch {
      return null
    }
  }

  const clientConfig = async (): Promise<(GoogleClientConfig & { fromEnv: boolean }) | null> => {
    const fromEnv = envClient()
    if (fromEnv) return { ...fromEnv, fromEnv: true }
    const saved = await readSavedClientId()
    return saved ? { clientId: saved, ...envSecret(), fromEnv: false } : null
  }

  let auth: { clientId: string; instance: GoogleAuth } | null = null
  const authFor = (config: GoogleClientConfig): GoogleAuth => {
    if (auth?.clientId === config.clientId) return auth.instance
    const instance = new GoogleAuth({
      ...config,
      tokenStore: store,
      fetch: deps.fetch,
      openBrowser: async (url) => {
        if (!isAllowedGoogleAuthUrl(url))
          throw new Error('Refused to open an unexpected sign-in URL')
        await deps.openExternal(url)
      },
    })
    auth = { clientId: config.clientId, instance }
    return instance
  }

  const requireAuth = async (): Promise<GoogleAuth> => {
    const config = await clientConfig()
    if (!config) throw new Error('Google Drive is not configured')
    if (!deps.safeStorage.isEncryptionAvailable()) throw new Error(ENCRYPTION_UNAVAILABLE_MESSAGE)
    return authFor(config)
  }

  const driveClient = (instance: GoogleAuth) =>
    new GoogleDriveClient({
      getAccessToken: (opts) => instance.getAccessToken(opts),
      fetch: deps.fetch,
    })

  let signIn: AbortController | null = null
  const running = new Set<AbortController>()

  /** one controller per call, aborted when the asking window goes away */
  const withSenderAbort = async <T>(
    event: IpcMainInvokeEvent,
    run: (signal: AbortSignal) => Promise<T>,
  ): Promise<T> => {
    const controller = new AbortController()
    const abort = () => controller.abort()
    event.sender.once('destroyed', abort)
    running.add(controller)
    try {
      return await run(controller.signal)
    } finally {
      running.delete(controller)
      event.sender.removeListener('destroyed', abort)
    }
  }

  const gate = (event: IpcMainInvokeEvent) => {
    if (!fromMainFrame(event)) throw new Error('cloud drives are only available to the main frame')
    if (deps.canManage && !deps.canManage(event.sender)) {
      throw new Error('cloud drives are managed from Home')
    }
  }

  const icloud = () => (deps.detectICloud ?? (() => detectICloudDrive()))()
  const sameDir = async (a: string, b: string) => {
    const [ra, rb] = await Promise.all([realpath(a).catch(() => a), realpath(b).catch(() => b)])
    return ra === rb
  }
  const isListed = async (path: string) => {
    for (const root of deps.folderRoots()) if (await sameDir(root, path)) return true
    return false
  }

  const discover = () =>
    discoverMounts({
      platform: deps.platform,
      homeDir: deps.homeDir,
      env,
      folderRoots: deps.folderRoots,
      detectICloud: deps.detectICloud,
    })

  const handlers = {
    status: async (event: IpcMainInvokeEvent): Promise<CloudDriveStatus> => {
      gate(event)
      const info = await icloud().catch(() => null)
      const config = await clientConfig()
      const encryptionAvailable = deps.safeStorage.isEncryptionAvailable()
      const connected = !!config && encryptionAvailable && (await store.load()) !== null
      return {
        icloud:
          info?.available && info.path
            ? { available: true, path: info.path, added: await isListed(info.path) }
            : { available: false, added: false },
        google: {
          configured: !!config,
          ...(config ? { clientId: config.clientId, fromEnv: config.fromEnv } : {}),
          connected,
          encryptionAvailable,
        },
        mounts: await discoverMountedCloudDrives({
          platform: deps.platform,
          homeDir: deps.homeDir,
          env,
          folderRoots: deps.folderRoots,
          detectICloud: deps.detectICloud,
        }),
      }
    },

    addMountedDrive: async (
      event: IpcMainInvokeEvent,
      id: unknown,
    ): Promise<CloudDriveResult<{ path: string; added: boolean }>> => {
      gate(event)
      if (typeof id !== 'string' || id.trim().length === 0)
        return { ok: false, message: 'No cloud folder was chosen' }
      // the path is always looked up again here: nothing from the renderer but the id is used
      const mount = (await discover()).find((m) => m.id === id)
      if (!mount) return { ok: false, message: 'That cloud folder was not found on this computer' }
      // checked again right before it is added: the folder may have been swapped for a symlink
      // and the resolved real folder is what gets registered, so a later swap of
      // the path for a symlink cannot redirect the root
      const real = (await isDir(mount.path)) ? await realPathInside(mount.path, mount.base) : null
      if (!real) return { ok: false, message: 'That cloud folder is not available right now' }
      if (await isListed(real)) return { ok: true, path: real, added: false }
      deps.addFolderRoot(real)
      return { ok: true, path: real, added: true }
    },

    addICloudFolder: async (
      event: IpcMainInvokeEvent,
    ): Promise<CloudDriveResult<{ path: string; added: boolean }>> => {
      gate(event)
      const info = await icloud()
      if (!info.available || !info.path)
        return { ok: false, message: 'iCloud Drive was not found on this Mac' }
      if (await isListed(info.path)) return { ok: true, path: info.path, added: false }
      deps.addFolderRoot(info.path)
      return { ok: true, path: info.path, added: true }
    },

    setGoogleClientId: async (
      event: IpcMainInvokeEvent,
      input: unknown,
    ): Promise<CloudDriveResult> => {
      gate(event)
      const id = normalizeClientId(input)
      if (id === null) return { ok: false, message: 'That client ID is not valid' }
      if (envClient()) return { ok: false, message: 'The client ID is set by the environment' }
      const previous = await readSavedClientId()
      if (previous !== (id || null)) {
        // tokens belong to the old client: end that session first
        signIn?.abort()
        if (auth) await auth.instance.signOut().catch(() => undefined)
        else await store.clear().catch(() => undefined)
        auth = null
      }
      await mkdir(deps.userDataDir(), { recursive: true })
      const tmp = `${settingsPath()}.${randomBytes(6).toString('hex')}.tmp`
      await writeFile(tmp, JSON.stringify(id ? { googleClientId: id } : {}), { flag: 'wx' })
      await rename(tmp, settingsPath())
      return { ok: true }
    },

    connectGoogle: async (event: IpcMainInvokeEvent): Promise<CloudDriveResult> => {
      gate(event)
      // checked before the browser opens: a consent whose tokens cannot be saved is never asked for
      if (!deps.safeStorage.isEncryptionAvailable()) {
        return { ok: false, message: ENCRYPTION_UNAVAILABLE_MESSAGE }
      }
      if (signIn) return { ok: false, message: 'A Google sign-in is already in progress' }
      // claimed before the first await, so a second click cannot start a second flow
      const controller = new AbortController()
      signIn = controller
      try {
        const instance = await requireAuth()
        return await withSenderAbort(event, async (signal) => {
          signal.addEventListener('abort', () => controller.abort(), { once: true })
          await instance.signIn({ signal: controller.signal })
          return { ok: true as const }
        })
      } catch (error) {
        if (error instanceof CloudAuthError && error.code === 'aborted') {
          return { ok: false, message: 'Sign-in was cancelled' }
        }
        return failure(error)
      } finally {
        if (signIn === controller) signIn = null
      }
    },

    disconnectGoogle: async (event: IpcMainInvokeEvent): Promise<CloudDriveResult> => {
      gate(event)
      signIn?.abort()
      try {
        const config = await clientConfig()
        if (config) await authFor(config).signOut()
        else await store.clear()
        return { ok: true }
      } catch (error) {
        await store.clear().catch(() => undefined)
        return failure(error)
      }
    },

    listGoogleFiles: async (
      event: IpcMainInvokeEvent,
      query: unknown,
    ): Promise<CloudDriveResult<{ files: CloudDriveFile[] }>> => {
      gate(event)
      const nameContains = typeof query === 'string' ? query.trim().slice(0, 200) : ''
      try {
        const client = driveClient(await requireAuth())
        return await withSenderAbort(event, async (signal) => {
          const list = await client.listFiles({
            ...(nameContains ? { nameContains } : {}),
            pageSize: 50,
            signal,
          })
          return {
            ok: true as const,
            files: list.files.map((f) => ({
              id: f.id,
              name: f.name,
              mimeType: f.mimeType,
              ...(f.modifiedTime ? { modifiedTime: f.modifiedTime } : {}),
              ...(f.size !== undefined ? { size: f.size } : {}),
              isWorkspace: f.isWorkspace,
            })),
          }
        })
      } catch (error) {
        return failure(error)
      }
    },

    importGoogleFile: async (
      event: IpcMainInvokeEvent,
      input: unknown,
    ): Promise<CloudDriveResult<{ localPath: string }>> => {
      gate(event)
      const { fileId, targetFolder } = (input ?? {}) as { fileId?: unknown; targetFolder?: unknown }
      if (typeof fileId !== 'string' || !fileId.trim())
        return { ok: false, message: 'No file was chosen' }
      const dir = await resolveImportTarget(targetFolder, deps.folderRoots())
      if (!dir) return { ok: false, message: 'Choose a folder from your folder list' }
      try {
        const client = driveClient(await requireAuth())
        return await withSenderAbort(event, async (signal) => {
          const file = await client.downloadFile(fileId.trim(), { signal })
          // checked again after the download: the folder may have been swapped
          // (for a symlink out of the roots) while the bytes were on their way
          const again = await resolveImportTarget(targetFolder, deps.folderRoots())
          if (again !== dir) {
            return { ok: false as const, message: 'Choose a folder from your folder list' }
          }
          const name = sanitizeImportName(file.name, file.extension)
          const localPath = await writeNewFileAtomic(dir, name, file.bytes)
          return { ok: true as const, localPath }
        })
      } catch (error) {
        return failure(error)
      }
    },

    uploadGoogleFile: async (
      event: IpcMainInvokeEvent,
    ): Promise<CloudDriveResult<{ id: string; name: string }> | { ok: false; cancelled: true }> => {
      gate(event)
      try {
        // signed in first: no dialog for an upload that cannot happen
        const client = driveClient(await requireAuth())
        if (!(await store.load())) return { ok: false, message: 'Not signed in to Google Drive' }
        const path = deps.pickUploadFile ? await deps.pickUploadFile() : null
        if (!path) return { ok: false, cancelled: true }
        const data = await readFileCapped(path, MAX_UPLOAD_BYTES)
        return await withSenderAbort(event, async (signal) => {
          const file = await client.uploadOrUpdateFile({
            name: basename(path),
            mimeType: uploadMimeType(path),
            data,
            signal,
          })
          return { ok: true as const, id: file.id, name: file.name }
        })
      } catch (error) {
        return failure(error)
      }
    },

    abortAll: () => {
      signIn?.abort()
      for (const c of running) c.abort()
    },
  }
  return handlers as unknown as Record<keyof typeof CLOUD_DRIVE_CHANNELS, Handler> & {
    abortAll(): void
  }
}

export function registerCloudDriveIpc(deps: CloudDriveIpcDeps): void {
  const handlers = createCloudDriveHandlers(deps)
  for (const key of Object.keys(CLOUD_DRIVE_CHANNELS) as (keyof typeof CLOUD_DRIVE_CHANNELS)[]) {
    ipcMain.handle(CLOUD_DRIVE_CHANNELS[key], (event, ...args: unknown[]) =>
      handlers[key](event, ...args),
    )
  }
  deps.onQuit?.(() => handlers.abortAll())
}
