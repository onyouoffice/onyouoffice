import { statSync } from 'node:fs'
import { isAbsolute } from 'node:path'

/**
 * Reopen the documents of the previous session (genoffice#2162). On unless
 * switched off: the shell window's file tabs are stored in app-settings.json
 * as it closes and reopened at the next launch, or when the window is
 * recreated from the Dock on macOS, where closing it leaves the app running.
 *
 * The list is kept while a restore runs (genoffice#2891): the restore is
 * marked as running, and the mark is cleared once the app has stayed up for a
 * while after it, or closed cleanly. A launch that finds the mark still set
 * crashed while restoring; it retries once, and a second crashed restore in a
 * row drops the list, so a document that kills the app is not reopened
 * forever. The list is also written as tabs open and close, so a crash in
 * the middle of a session keeps it.
 */
export const RESTORE_LAST_SESSION_KEY = 'restoreLastSession'
export const LAST_SESSION_DOCUMENTS_KEY = 'lastSessionDocuments'
/** true while a restore runs; still true at launch means that restore crashed */
export const LAST_SESSION_RESTORE_IN_FLIGHT_KEY = 'lastSessionRestoreInFlight'
/** crashed restores in a row before the one in flight */
export const LAST_SESSION_RESTORE_FAILURES_KEY = 'lastSessionRestoreFailures'

/** a hand-edited settings file must not open hundreds of tabs at launch */
const MAX_RESTORED_DOCUMENTS = 50
/** crashed restores in a row after which the saved list is dropped */
export const MAX_FAILED_RESTORES = 2

export function restoreLastSessionEnabled(settings: Record<string, unknown>): boolean {
  return settings[RESTORE_LAST_SESSION_KEY] !== false
}

/** the saved tab paths, once each, absolute only, in tab order */
export function readLastSessionDocuments(settings: Record<string, unknown>): string[] {
  const raw = settings[LAST_SESSION_DOCUMENTS_KEY]
  if (!Array.isArray(raw)) return []
  const paths = raw.filter((p): p is string => typeof p === 'string' && isAbsolute(p))
  return [...new Set(paths)].slice(0, MAX_RESTORED_DOCUMENTS)
}

function isFile(path: string): boolean {
  try {
    return statSync(path).isFile()
  } catch {
    return false
  }
}

/**
 * What to open at launch: the previous session's documents that still exist,
 * then the files the launch itself names, so a double-clicked file ends up the
 * active tab. A file already restored is not opened twice.
 */
export function launchPathsWithLastSession(
  settings: Record<string, unknown>,
  launchPaths: readonly string[],
  exists: (path: string) => boolean = isFile,
): string[] {
  if (!restoreLastSessionEnabled(settings)) return [...launchPaths]
  const restored = readLastSessionDocuments(settings).filter(
    (p) => !launchPaths.includes(p) && exists(p),
  )
  return [...restored, ...launchPaths]
}

/** What a launch does with the saved session, as data (no Electron, no disk). */
export interface LastSessionRestorePlan {
  /** what to open: the restored documents first, then the launch's own */
  paths: string[]
  /** the part of `paths` that came from the saved list (already on disk) */
  restored: string[]
  /** the settings update to write before opening anything, if any */
  before: Record<string, unknown> | null
  /** a restore is now running: clear it with settledRestoreWrite() once it survived */
  armed: boolean
  /** the saved list was dropped after repeated crashed restores */
  dropped: boolean
}

function failuresBefore(settings: Record<string, unknown>): number {
  const raw = settings[LAST_SESSION_RESTORE_FAILURES_KEY]
  return typeof raw === 'number' && Number.isInteger(raw) && raw > 0 ? raw : 0
}

/** the update that ends a restore that survived (or a clean close during one) */
export function settledRestoreWrite(): Record<string, unknown> {
  return {
    [LAST_SESSION_RESTORE_IN_FLIGHT_KEY]: undefined,
    [LAST_SESSION_RESTORE_FAILURES_KEY]: undefined,
  }
}

/**
 * Decide the launch's restore. The saved list is never erased before the
 * documents open; the restore is marked as running instead. A mark left by
 * the previous launch is one crashed restore: the first is retried, and the
 * MAX_FAILED_RESTORES-th in a row drops the list.
 */
export function planLastSessionRestore(
  settings: Record<string, unknown>,
  launchPaths: readonly string[],
  exists: (path: string) => boolean = isFile,
): LastSessionRestorePlan {
  const crashed = settings[LAST_SESSION_RESTORE_IN_FLIGHT_KEY] === true
  const hasRestoreState =
    settings[LAST_SESSION_RESTORE_IN_FLIGHT_KEY] !== undefined ||
    settings[LAST_SESSION_RESTORE_FAILURES_KEY] !== undefined
  const launchOnly = (before: Record<string, unknown> | null, dropped = false) => ({
    paths: [...launchPaths],
    restored: [],
    before,
    armed: false,
    dropped,
  })
  if (!restoreLastSessionEnabled(settings)) {
    return launchOnly(hasRestoreState ? settledRestoreWrite() : null)
  }
  const failures = crashed ? failuresBefore(settings) + 1 : 0
  if (failures >= MAX_FAILED_RESTORES) {
    return launchOnly({ [LAST_SESSION_DOCUMENTS_KEY]: undefined, ...settledRestoreWrite() }, true)
  }
  const restored = readLastSessionDocuments(settings).filter(
    (p) => !launchPaths.includes(p) && exists(p),
  )
  if (restored.length === 0) {
    // nothing to reopen (files moved, a drive not mounted yet): keep the list
    return launchOnly(hasRestoreState ? settledRestoreWrite() : null)
  }
  return {
    paths: [...restored, ...launchPaths],
    restored,
    before: {
      [LAST_SESSION_RESTORE_IN_FLIGHT_KEY]: true,
      [LAST_SESSION_RESTORE_FAILURES_KEY]: failures,
    },
    armed: true,
    dropped: false,
  }
}

export interface SessionDocumentsPersister {
  /** a tab opened, closed or changed: write the list after a short quiet period */
  schedule(): void
  /** write now if the list changed (and drop any pending write) */
  flush(): void
  /** drop a pending write (the window is closing and writes its own list) */
  cancel(): void
  /** treat `paths` as already written (what the launch itself opened);
   *  null forgets that, so the next flush writes whatever is open */
  prime(paths: readonly string[] | null): void
}

export interface SessionDocumentsPersisterOptions {
  /** the list to save now, or null when nothing may be saved (setting off,
   *  a restore still running, the window gone) */
  snapshot: () => readonly string[] | null
  write: (paths: string[]) => void
  delayMs: number
  setTimer?: (fn: () => void, ms: number) => unknown
  clearTimer?: (handle: unknown) => void
}

/** Debounced "save the open documents" that skips unchanged lists. */
export function createSessionDocumentsPersister(
  options: SessionDocumentsPersisterOptions,
): SessionDocumentsPersister {
  const setTimer = options.setTimer ?? ((fn: () => void, ms: number): unknown => setTimeout(fn, ms))
  const clearTimer =
    options.clearTimer ??
    ((handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>))
  let timer: unknown = null
  let last: string | null = null
  const cancel = () => {
    if (timer !== null) clearTimer(timer)
    timer = null
  }
  const flush = () => {
    cancel()
    const paths = options.snapshot()
    if (!paths) return
    const unique = [...new Set(paths)]
    const key = JSON.stringify(unique)
    if (key === last) return
    try {
      options.write(unique)
      last = key
    } catch (err) {
      console.warn('[shell] could not save the session documents:', err)
    }
  }
  return {
    schedule() {
      cancel()
      timer = setTimer(() => {
        timer = null
        flush()
      }, options.delayMs)
    },
    flush,
    cancel,
    prime(paths) {
      last = paths ? JSON.stringify([...new Set(paths)]) : null
    },
  }
}
