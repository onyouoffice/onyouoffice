import { PRODUCT_COMMAND } from '../../i18n/src/product'
/// The default folder where new/untitled files land on their first (silent)
/// save and where AI-generated drafts go. Historically hardcoded to
/// <Documents>/GenOffice; now user-configurable via the `defaultSaveDir` key
/// in userData/app-settings.json (set from the home screen's account menu).
/// Every editor main module resolves through here so they all honor the same
/// setting.
import { accessSync, constants, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, isAbsolute, join, resolve } from 'node:path'

/** the subset of Electron's `app` needed here (kept structural: this package has no Electron dependency) */
export interface PathProvider {
  getPath(name: 'userData' | 'documents' | 'home'): string
}

export const DEFAULT_SAVE_DIR_KEY = 'defaultSaveDir'

/**
 * Create `dir` and any missing parents one level at a time.
 *
 * `mkdirSync(dir, { recursive: true })` cannot be used on the startup path: when
 * the filesystem refuses the leaf with ENOENT while its parent exists, libuv's
 * recursive implementation keeps re-attempting the parent (EEXIST) and the leaf
 * (ENOENT) forever and pins the calling process at 100% CPU. Windows Defender's
 * Controlled Folder Access does exactly that for Documents, which froze the
 * whole app on launch. A plain per-level mkdir lets the refusal surface as a
 * thrown error that the callers below already handle.
 */
export function mkdirDirs(dir: string): void {
  const missing: string[] = []
  let probe = resolve(dir)
  for (;;) {
    if (existsSync(probe)) break
    missing.push(probe)
    const parent = dirname(probe)
    if (parent === probe) break
    probe = parent
  }
  for (const path of missing.reverse()) mkdirSync(path)
}

/** the configured folder from app-settings.json, or null when unset/unreadable */
export function readDefaultSaveDirSetting(settingsPath: string): string | null {
  try {
    const raw: unknown = JSON.parse(readFileSync(settingsPath, 'utf8'))
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
    const value = (raw as Record<string, unknown>)[DEFAULT_SAVE_DIR_KEY]
    return typeof value === 'string' && isAbsolute(value) ? value : null
  } catch {
    return null
  }
}

/** true when the directory exists (or could be created) and is writable */
export function isUsableSaveDir(dir: string): boolean {
  try {
    mkdirDirs(dir)
    if (!statSync(dir).isDirectory()) return false
    accessSync(dir, constants.W_OK)
    return true
  } catch {
    return false
  }
}

/**
 * Pick the effective default save folder: the configured one when it is
 * usable, otherwise the first usable fallback (created on demand). Pass the
 * fallbacks as a function to look them up only when the configured one fails. A
 * configured folder on an unplugged drive or with revoked permissions
 * degrades to a fallback instead of breaking silent saves.
 *
 * Never throws: when nothing is usable it returns the last fallback, so the
 * save that follows fails with the file system's own error, where callers
 * already report it, instead of the resolver breaking every caller (folder
 * tree, path checks, dialogs) on the way.
 */
export function resolveDefaultSaveDir(
  configured: string | null,
  fallbacks: string | readonly string[] | (() => string | readonly string[]),
): string {
  if (configured && isUsableSaveDir(configured)) return configured
  // a function is asked only now: a usable configured folder needs no OS folder lookups
  let listed: string | readonly string[]
  try {
    listed = typeof fallbacks === 'function' ? fallbacks() : fallbacks
  } catch {
    // a lookup the OS refuses (getPath('documents') on a blocked share) must not break the never-throws contract
    listed = []
  }
  const candidates = typeof listed === 'string' ? [listed] : [...listed]
  for (const dir of candidates) if (isUsableSaveDir(dir)) return dir
  return candidates.at(-1) ?? configured ?? homeOrTemp()
}

/** the last resort: the home folder, or the temp folder when the OS cannot name a home */
function homeOrTemp(): string {
  try {
    const home = homedir()
    if (home) return home
  } catch {
    // fall through to the temp folder
  }
  return tmpdir()
}

/** Electron's getPath throws when the OS cannot name a folder (Windows with
 *  Documents redirected to a missing share or blocked by policy). */
function safeGetPath(app: PathProvider, name: 'userData' | 'documents' | 'home'): string | null {
  try {
    const path = app.getPath(name)
    return path && isAbsolute(path) ? path : null
  } catch {
    return null
  }
}

/** Where untitled files go when nothing is configured, best first:
 *  <Documents>/<product>, <home>/<product>, <userData>/Documents. */
export function defaultSaveDirFallbacks(app: PathProvider): string[] {
  const documents = safeGetPath(app, 'documents')
  let home = safeGetPath(app, 'home')
  if (!home) {
    try {
      home = homedir() || null
    } catch {
      home = null
    }
  }
  const userData = safeGetPath(app, 'userData')
  return [
    ...(documents ? [join(documents, PRODUCT_COMMAND)] : []),
    ...(home ? [join(home, PRODUCT_COMMAND)] : []),
    ...(userData ? [join(userData, 'Documents')] : []),
  ]
}

/** How long a resolved folder is reused before it is checked again. The folder
 *  tree and path checks resolve on every call; each resolve creates and
 *  probes the folder. */
export const DEFAULT_SAVE_DIR_CACHE_MS = 30_000

interface CachedSaveDir {
  /** the configured value the answer was computed for */
  key: string
  dir: string
  at: number
}

let cache = new WeakMap<PathProvider, CachedSaveDir>()

/** Forget every cached answer (tests; a caller that just changed the folder
 *  needs nothing: the cache is keyed on the configured value). */
export function clearDefaultSaveDirCache(): void {
  cache = new WeakMap()
}

/** convenience for the Electron mains: settings lookup + fallbacks in one call, never throws */
export function configuredDefaultSaveDir(app: PathProvider): string {
  const userData = safeGetPath(app, 'userData')
  const configured = userData
    ? readDefaultSaveDirSetting(join(userData, 'app-settings.json'))
    : null
  const key = `${userData ?? ''}\0${configured ?? ''}`
  const now = Date.now()
  const hit = cache.get(app)
  // one stat on a hit: a folder deleted meanwhile is recreated, not handed out
  if (
    hit &&
    hit.key === key &&
    now - hit.at >= 0 &&
    now - hit.at < DEFAULT_SAVE_DIR_CACHE_MS &&
    existsSync(hit.dir)
  ) {
    return hit.dir
  }
  const dir = resolveDefaultSaveDir(configured, () => defaultSaveDirFallbacks(app))
  cache.set(app, { key, dir, at: now })
  return dir
}
