import { accessSync, constants, statSync } from 'node:fs'
import { basename, isAbsolute, resolve } from 'node:path'
import type { FolderRoot } from '../shared/home-api'

/** app-settings.json key: folders the user added to the home tree beside the default save folder */
export const FOLDER_ROOTS_KEY = 'folderRoots'

export function readExtraRoots(settings: Record<string, unknown>, defaultDir: string): string[] {
  const raw = settings[FOLDER_ROOTS_KEY]
  if (!Array.isArray(raw)) return []
  const seen = new Set([resolve(defaultDir)])
  const out: string[] = []
  for (const entry of raw) {
    if (typeof entry !== 'string' || !isAbsolute(entry)) continue
    const key = resolve(entry)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(entry)
  }
  return out
}

/** the list with `path` appended, or null when it already is a root */
export function withExtraRoot(
  extras: readonly string[],
  defaultDir: string,
  path: string,
): string[] | null {
  const key = resolve(path)
  if (key === resolve(defaultDir) || extras.some((e) => resolve(e) === key)) return null
  return [...extras, path]
}

export function withoutExtraRoot(extras: readonly string[], path: string): string[] {
  const key = resolve(path)
  return extras.filter((e) => resolve(e) !== key)
}

/** an added folder is shown as it is: never created, read-only ones list but refuse edits */
export function describeExtraRoot(path: string): FolderRoot {
  let readable = false
  let usable = false
  try {
    readable = statSync(path).isDirectory()
    if (readable) {
      accessSync(path, constants.R_OK)
      accessSync(path, constants.W_OK)
      usable = true
    }
  } catch {
    // a missing, unplugged or unwritable folder keeps whatever was established above
  }
  return { path, name: displayNameForExtraRoot(path), usable, readable, removable: true }
}

/** the Drive root Google Drive for desktop creates inside its CloudStorage folder, by UI language */
export const GOOGLE_MY_DRIVE_NAMES: readonly string[] = [
  'My Drive',
  '내 드라이브',
  'マイドライブ',
  '我的云端硬盘',
  '我的雲端硬碟',
  'Meine Ablage',
  'Mon Drive',
  'Mi unidad',
  'Meu Drive',
  'Il mio Drive',
  'Mijn Drive',
  'Мой диск',
]

const CLOUD_STORAGE_LABELS: readonly [RegExp, string][] = [
  [/^GoogleDrive/i, 'Google Drive'],
  [/^OneDrive/i, 'OneDrive'],
  [/^Dropbox/i, 'Dropbox'],
]

/**
 * The name a folder root is shown under. A synced cloud folder gets its
 * drive's name, because its real folder name can carry the account (an email
 * address) or an internal id (com~apple~CloudDocs); any other folder keeps its
 * own name.
 */
export function displayNameForExtraRoot(path: string): string {
  const parts = path.split(/[\\/]+/).filter(Boolean)
  const last = parts[parts.length - 1]
  const parent = parts[parts.length - 2]
  if (last === 'com~apple~CloudDocs' && parent === 'Mobile Documents') return 'iCloud Drive'
  if (last === 'iCloudDrive') return 'iCloud Drive'
  const cloud = (entry: string | undefined) =>
    entry === undefined ? undefined : CLOUD_STORAGE_LABELS.find(([match]) => match.test(entry))?.[1]
  if (parent === 'CloudStorage') {
    const label = cloud(last)
    if (label) return label
  }
  if (last && parts[parts.length - 3] === 'CloudStorage' && GOOGLE_MY_DRIVE_NAMES.includes(last)) {
    if (cloud(parent) === 'Google Drive') return 'Google Drive'
  }
  return basename(path) || path
}
