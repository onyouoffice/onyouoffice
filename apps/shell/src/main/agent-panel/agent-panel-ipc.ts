import { realpath, stat } from 'node:fs/promises'
import { basename, dirname, isAbsolute } from 'node:path'
import { app, dialog, ipcMain, type BrowserWindow, type WebContents } from 'electron'
import {
  AGENT_PANEL_CHANNELS,
  type AgentEvent,
  type AgentFolder,
  type AgentKind,
  type AgentStartResult,
} from '../../shared/agent-panel-api'
import { signalAllAgentProcesses } from './agent-process'
import { AgentSessionRegistry } from './agent-registry'

export interface AgentPanelIpcDeps {
  /** the shell window: the only webContents allowed to drive agents */
  window: () => BrowserWindow | null
  /** file behind the active tab, for the default folder */
  activeFilePath: () => string | undefined
  /** reserve or release the panel's width beside the document views */
  setPanelOpen: (open: boolean) => void
}

let composerFocused = false

/** The window's focus handler keeps keyboard focus in the composer instead of the document. */
export function agentComposerFocused(): boolean {
  return composerFocused
}

async function folderOf(path: string): Promise<AgentFolder | null> {
  if (!isAbsolute(path)) return null
  try {
    const real = await realpath(path)
    if (!(await stat(real)).isDirectory()) return null
    return { path: real, name: basename(real) || real }
  } catch {
    return null
  }
}

function isAgentKind(value: unknown): value is AgentKind {
  return value === 'claude' || value === 'codex'
}

/**
 * IPC for the agent side panel. The folder an agent works in is never taken
 * from the renderer as is: it must be one this process handed out, from the
 * active document's folder or the native folder picker.
 */
export function registerAgentPanelIpc(deps: AgentPanelIpcDeps): AgentSessionRegistry {
  const registry = new AgentSessionRegistry()
  /** folders returned to the panel; `start` accepts only these */
  const offeredFolders = new Set<string>()
  const trackedOwners = new WeakSet<WebContents>()

  const isShell = (sender: WebContents) => {
    const win = deps.window()
    return !!win && !win.isDestroyed() && win.webContents === sender
  }

  const track = (wc: WebContents) => {
    if (trackedOwners.has(wc)) return
    trackedOwners.add(wc)
    const id = wc.id
    const drop = () => {
      composerFocused = false
      void registry.closeForOwner(id)
    }
    wc.once('destroyed', drop)
    wc.on('render-process-gone', drop)
    // a reload starts a fresh panel that knows nothing of the old sessions
    wc.on('did-navigate', drop)
  }

  const offer = (folder: AgentFolder | null) => {
    if (folder) offeredFolders.add(folder.path)
    return folder
  }

  ipcMain.handle(AGENT_PANEL_CHANNELS.defaultFolder, async (event) => {
    if (!isShell(event.sender)) return null
    const file = deps.activeFilePath()
    return offer(file ? await folderOf(dirname(file)) : null)
  })

  ipcMain.handle(AGENT_PANEL_CHANNELS.pickFolder, async (event) => {
    if (!isShell(event.sender)) return null
    const win = deps.window()
    if (!win) return null
    const file = deps.activeFilePath()
    const result = await dialog.showOpenDialog(win, {
      properties: ['openDirectory', 'createDirectory'],
      ...(file ? { defaultPath: dirname(file) } : {}),
    })
    const picked = result.canceled ? undefined : result.filePaths[0]
    return offer(picked ? await folderOf(picked) : null)
  })

  ipcMain.handle(
    AGENT_PANEL_CHANNELS.start,
    async (event, kind: unknown, folderPath: unknown): Promise<AgentStartResult> => {
      if (!isShell(event.sender)) return { ok: false, error: 'Not allowed here.' }
      if (!isAgentKind(kind) || typeof folderPath !== 'string') {
        return { ok: false, error: 'Invalid request.' }
      }
      const folder = await folderOf(folderPath)
      if (!folder || !offeredFolders.has(folder.path)) {
        return { ok: false, error: 'Choose the folder again.' }
      }
      const wc = event.sender
      track(wc)
      const sessionId = registry.create(wc.id, kind, folder.path, (id, agentEvent: AgentEvent) => {
        if (!wc.isDestroyed()) wc.send(AGENT_PANEL_CHANNELS.event, id, agentEvent)
      })
      return { ok: true, sessionId }
    },
  )

  ipcMain.handle(AGENT_PANEL_CHANNELS.prompt, async (event, sessionId: unknown, text: unknown) => {
    if (typeof sessionId !== 'string' || typeof text !== 'string' || !text.trim()) return
    const session = registry.get(sessionId, event.sender.id)
    if (!session) throw new Error('This agent session has ended. Start a new one.')
    await session.prompt(text)
  })

  ipcMain.handle(AGENT_PANEL_CHANNELS.cancel, async (event, sessionId: unknown) => {
    if (typeof sessionId !== 'string') return
    await registry.get(sessionId, event.sender.id)?.cancel()
  })

  ipcMain.handle(
    AGENT_PANEL_CHANNELS.respondPermission,
    (event, sessionId: unknown, requestId: unknown, allow: unknown) => {
      if (typeof sessionId !== 'string' || typeof requestId !== 'string') return false
      const session = registry.get(sessionId, event.sender.id)
      return session ? session.respondPermission(requestId, allow === true) : false
    },
  )

  ipcMain.handle(AGENT_PANEL_CHANNELS.close, async (event, sessionId: unknown) => {
    if (typeof sessionId !== 'string') return
    await registry.close(sessionId, event.sender.id)
  })

  ipcMain.on(AGENT_PANEL_CHANNELS.setPanelOpen, (event, open: unknown) => {
    if (!isShell(event.sender)) return
    deps.setPanelOpen(open === true)
    if (open !== true) composerFocused = false
  })

  ipcMain.on(AGENT_PANEL_CHANNELS.setComposerFocused, (event, focused: unknown) => {
    if (isShell(event.sender)) composerFocused = focused === true
  })

  // keyboard focus moved into a document (or any other view): refocusing the
  // window should go back there, not to the composer
  app.on('web-contents-created', (_event, wc) => {
    wc.on('focus', () => {
      if (!isShell(wc)) composerFocused = false
    })
  })

  // quit (will-quit: a quit cancelled by an unsaved-changes prompt keeps its agents):
  // ask every CLI and the commands it runs to stop, then make sure at exit
  app.on('will-quit', () => {
    void registry.closeAll()
    signalAllAgentProcesses('SIGTERM')
  })
  process.once('exit', () => signalAllAgentProcesses('SIGKILL'))

  return registry
}
