/// IPC for Projects (see onyou-projects.ts for the rules). One registration in
/// the shell main serves every editor view and the home screen: they all run
/// on this main process. The folder picker, the consent dialog and the memory
/// approval dialog run here, so no editor view can add a folder or write the
/// memory without the user seeing it. The home screen's `manage` bridge
/// (Manage folders) can rewrite instructions and memory directly. Only the
/// home screen's preload exposes it, and main checks the sender as well
/// (`canManage`), so an editor view cannot reach those channels either way.

import { resolve } from 'node:path'
import { BrowserWindow, dialog, ipcMain, webContents } from 'electron'
import type { WebContents } from 'electron'
import type { Lang } from '@genoffice/i18n'
import { PROJECTS_LABELS, formatProjectsLabel } from '@genoffice/ui/strings-projects'
import { readAppSettings, writeAppSettings } from './app-settings'
import {
  ACTIVE_PROJECT_KEY,
  PROJECTS_KEY,
  appendProjectMemory,
  buildProjectSnapshot,
  listProjectFiles,
  projectId,
  projectRealRoot,
  readActiveProjectId,
  readProjectFilePage,
  MEMORY_MAX_CHARS,
  readProjectInstructions,
  readProjectMemory,
  splitMemoryNotes,
  summarizeProjectFiles,
  writeProjectMemory,
  readProjects,
  requireConsented,
  searchProject,
  serializeProjects,
  withProject,
  withoutProject,
  writeProjectInstructions,
} from './onyou-projects'

export const ONYOU_PROJECTS_CHANNELS = {
  list: 'onyou-projects:list',
  setActive: 'onyou-projects:set-active',
  add: 'onyou-projects:add',
  remove: 'onyou-projects:remove',
  context: 'onyou-projects:context',
  files: 'onyou-projects:files',
  search: 'onyou-projects:search',
  read: 'onyou-projects:read',
  appendMemory: 'onyou-projects:append-memory',
  instructions: 'onyou-projects:instructions',
  saveInstructions: 'onyou-projects:save-instructions',
  /** Manage folders: turn a listed folder on (consent dialog in main) */
  enable: 'onyou-projects:enable',
  /** Manage folders › Memory: read the notes / write the whole file */
  memory: 'onyou-projects:memory',
  saveMemory: 'onyou-projects:save-memory',
  /** Manage folders › Files: what chats can read, and what they never read */
  fileSummary: 'onyou-projects:file-summary',
  /** main → every renderer: the list or the active project changed */
  changed: 'onyou-projects:changed',
} as const

export interface OnyouProjectsIpcDeps {
  settingsPath: () => string
  lang: () => Lang
  /** the shell's full-text index (office files in indexed folders); optional */
  indexSearch?: (q: string) => ReadonlyArray<{ path: string; snippetText?: string }>
  /** parsed text of a non-plain-text file (the knowledge-base reader) */
  readDocText: (abs: string) => Promise<string>
  writeText: (path: string, text: string) => Promise<void>
  /** let the asking view open these files (filenav citations go through home:open-path's grant ledger) */
  grantOpen?: (webContentsId: number, paths: readonly string[]) => void
  /** Manage folders: the folder list (default save folder + added folders) */
  folderRoots?: () => readonly string[]
  /** Manage folders: put a folder on that list (no-op when it is already there) */
  addFolderRoot?: (path: string) => void
  /** the home screen's webContents: the only sender the Manage folders channels serve */
  canManage: (sender: WebContents) => boolean
}

export function registerOnyouProjectsIpc(deps: OnyouProjectsIpcDeps): void {
  const C = ONYOU_PROJECTS_CHANNELS
  const labels = () => PROJECTS_LABELS[deps.lang()]
  const settings = () => readAppSettings(deps.settingsPath())
  const projects = () => readProjects(settings())
  const save = (updates: Record<string, unknown>) => {
    writeAppSettings(deps.settingsPath(), updates)
    for (const wc of webContents.getAllWebContents()) {
      if (!wc.isDestroyed()) wc.send(C.changed)
    }
  }
  const hostOf = (sender: WebContents): BrowserWindow | null =>
    BrowserWindow.fromWebContents(sender) ?? BrowserWindow.getFocusedWindow()
  const rootOf = (id: unknown) => {
    const entry = requireConsented(projects(), id)
    return { entry, root: projectRealRoot(entry) }
  }
  // one folder list: every folder turned on is also on the folder list
  const inRoots = (path: string) =>
    (deps.folderRoots?.() ?? []).some((root) => resolve(root) === resolve(path))
  const keepInRoots = () => {
    if (!deps.folderRoots || !deps.addFolderRoot) return
    for (const p of projects()) if (!inRoots(p.path)) deps.addFolderRoot(p.path)
  }
  const askConsent = async (host: BrowserWindow | null, name: string, path: string) => {
    const L = labels()
    const options = {
      type: 'question' as const,
      message: formatProjectsLabel(L.consentMessage, { name }),
      detail: `${path}\n\n${L.consentDetail}`,
      buttons: [L.allow, L.cancel],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
    }
    const answer = host
      ? await dialog.showMessageBox(host, options)
      : await dialog.showMessageBox(options)
    return answer.response === 0
  }
  const manager = (event: { sender: WebContents }) => {
    if (!deps.canManage(event.sender)) throw new Error('not allowed')
  }
  const req = (raw: unknown) =>
    (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const int = (raw: unknown, dflt: number, max: number) => {
    const n = Number(raw)
    return Number.isFinite(n) ? Math.min(Math.max(1, Math.floor(n)), max) : dflt
  }

  ipcMain.handle(C.list, () => {
    try {
      keepInRoots()
    } catch {
      // a folder list write failure must not hide the projects
    }
    const s = settings()
    const list = readProjects(s)
    return {
      projects: list.map((p) => {
        let available = false
        try {
          projectRealRoot(p)
          available = true
        } catch {
          // unplugged drive or moved folder: listed dimmed, unusable
        }
        return { id: p.id, name: p.name, path: p.path, available, consented: p.consentAt !== null }
      }),
      activeId: readActiveProjectId(s, list),
    }
  })

  ipcMain.handle(C.setActive, (_e, id: unknown) => {
    if (id === null) {
      save({ [ACTIVE_PROJECT_KEY]: null })
      return null
    }
    requireConsented(projects(), id)
    save({ [ACTIVE_PROJECT_KEY]: id })
    return id
  })

  // the picker and the consent both happen here; a renderer cannot pass a path
  ipcMain.handle(C.add, async (event) => {
    const host = hostOf(event.sender)
    const L = labels()
    const picked = host
      ? await dialog.showOpenDialog(host, {
          title: L.pickTitle,
          properties: ['openDirectory', 'createDirectory'],
        })
      : await dialog.showOpenDialog({
          title: L.pickTitle,
          properties: ['openDirectory', 'createDirectory'],
        })
    const path = picked.canceled ? undefined : picked.filePaths[0]
    if (!path) return null
    const id = projectId(path)
    const existing = projects().find((p) => p.id === id)
    if (!existing || existing.consentAt === null) {
      const name = existing?.name ?? (path.split(/[\\/]/).filter(Boolean).pop() || path)
      if (!(await askConsent(host, name, path))) return null
    }
    deps.addFolderRoot?.(path)
    const list = withProject(projects(), path, existing?.consentAt ?? Date.now())
    save({ [PROJECTS_KEY]: serializeProjects(list), [ACTIVE_PROJECT_KEY]: id })
    return id
  })

  // Manage folders › "Use in chats": only a folder already on the folder list
  // (the user picked it in a native dialog) can be turned on, and only after consent
  ipcMain.handle(C.enable, async (event, path: unknown) => {
    manager(event)
    if (typeof path !== 'string' || !inRoots(path)) return null
    const id = projectId(path)
    const existing = projects().find((p) => p.id === id)
    if (existing?.consentAt) return id
    const name = existing?.name ?? (path.split(/[\\/]/).filter(Boolean).pop() || path)
    if (!(await askConsent(hostOf(event.sender), name, path))) return null
    const s = settings()
    const list = withProject(projects(), path, Date.now())
    save({
      [PROJECTS_KEY]: serializeProjects(list),
      ...(readActiveProjectId(s, readProjects(s)) ? {} : { [ACTIVE_PROJECT_KEY]: id }),
    })
    return id
  })

  ipcMain.handle(C.remove, (event, id: unknown) => {
    manager(event)
    if (typeof id !== 'string') return false
    const s = settings()
    const list = withoutProject(readProjects(s), id)
    save({
      [PROJECTS_KEY]: serializeProjects(list),
      ...(s[ACTIVE_PROJECT_KEY] === id ? { [ACTIVE_PROJECT_KEY]: null } : {}),
    })
    return true
  })

  ipcMain.handle(C.context, (_e, id: unknown) => {
    const { entry, root } = rootOf(id)
    return buildProjectSnapshot(entry, root)
  })

  ipcMain.handle(C.files, (_e, raw: unknown) => {
    const r = req(raw)
    const { root } = rootOf(r.id)
    return listProjectFiles(
      root,
      typeof r.query === 'string' ? r.query : '',
      int(r.limit, 100, 500),
    )
  })

  ipcMain.handle(C.search, (e, raw: unknown) => {
    const r = req(raw)
    const { root } = rootOf(r.id)
    const hits = searchProject(
      root,
      typeof r.q === 'string' ? r.q : '',
      int(r.limit, 10, 30),
      deps.indexSearch,
    )
    deps.grantOpen?.(
      e.sender.id,
      hits.map((h) => h.abs),
    )
    return hits
  })

  ipcMain.handle(C.read, async (e, raw: unknown) => {
    const r = req(raw)
    const { root } = rootOf(r.id)
    const offset = Number(r.offset)
    const page = await readProjectFilePage(
      root,
      typeof r.path === 'string' ? r.path : '',
      Number.isFinite(offset) ? offset : 0,
      deps.readDocText,
    )
    deps.grantOpen?.(e.sender.id, [page.abs])
    return page
  })

  ipcMain.handle(C.appendMemory, async (event, raw: unknown) => {
    const r = req(raw)
    const { entry, root } = rootOf(r.id)
    const L = labels()
    const host = hostOf(event.sender)
    return appendProjectMemory(
      root,
      typeof r.text === 'string' ? r.text : '',
      async (plan) => {
        const options = {
          type: 'question' as const,
          message: L.memoryMessage,
          detail: `${formatProjectsLabel(L.memoryDetail, { name: entry.name })}\n\n${plan.diff}`,
          buttons: [L.memorySave, L.cancel],
          defaultId: 0,
          cancelId: 1,
          noLink: true,
        }
        const answer = host
          ? await dialog.showMessageBox(host, options)
          : await dialog.showMessageBox(options)
        return answer.response === 0
      },
      deps.writeText,
    )
  })

  ipcMain.handle(C.instructions, (event, id: unknown) => {
    manager(event)
    const { root } = rootOf(id)
    return readProjectInstructions(root)
  })

  ipcMain.handle(C.saveInstructions, async (event, raw: unknown) => {
    manager(event)
    const r = req(raw)
    const { root } = rootOf(r.id)
    const result = await writeProjectInstructions(
      root,
      typeof r.text === 'string' ? r.text : '',
      deps.writeText,
    )
    for (const wc of webContents.getAllWebContents()) {
      if (!wc.isDestroyed()) wc.send(C.changed)
    }
    return result
  })

  ipcMain.handle(C.memory, (event, id: unknown) => {
    manager(event)
    const { root } = rootOf(id)
    const text = readProjectMemory(root)
    return { text, notes: splitMemoryNotes(text), limit: MEMORY_MAX_CHARS }
  })

  ipcMain.handle(C.saveMemory, async (event, raw: unknown) => {
    manager(event)
    const r = req(raw)
    const { root } = rootOf(r.id)
    await writeProjectMemory(
      root,
      typeof r.text === 'string' ? r.text : '',
      deps.writeText,
      typeof r.expected === 'string' ? r.expected : undefined,
    )
    const text = readProjectMemory(root)
    return { text, notes: splitMemoryNotes(text), limit: MEMORY_MAX_CHARS }
  })

  ipcMain.handle(C.fileSummary, (event, id: unknown) => {
    manager(event)
    const { root } = rootOf(id)
    return summarizeProjectFiles(root)
  })
}
