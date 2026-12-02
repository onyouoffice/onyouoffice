import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import {
  AGENT_PANEL_CHANNELS,
  type AgentEvent,
  type AgentFolder,
  type AgentPanelApi,
  type AgentStartResult,
} from '../shared/agent-panel-api'

function folderOrNull(value: unknown): AgentFolder | null {
  if (!value || typeof value !== 'object') return null
  const { path, name } = value as Partial<AgentFolder>
  return typeof path === 'string' && typeof name === 'string' ? { path, name } : null
}

const agentPanelApi: AgentPanelApi = {
  async defaultFolder() {
    return folderOrNull(await ipcRenderer.invoke(AGENT_PANEL_CHANNELS.defaultFolder))
  },
  async pickFolder() {
    return folderOrNull(await ipcRenderer.invoke(AGENT_PANEL_CHANNELS.pickFolder))
  },
  async start(agent, folderPath) {
    const result: unknown = await ipcRenderer.invoke(AGENT_PANEL_CHANNELS.start, agent, folderPath)
    return result && typeof result === 'object'
      ? (result as AgentStartResult)
      : { ok: false, error: 'No answer' }
  },
  async prompt(sessionId, text) {
    await ipcRenderer.invoke(AGENT_PANEL_CHANNELS.prompt, sessionId, text)
  },
  async cancel(sessionId) {
    await ipcRenderer.invoke(AGENT_PANEL_CHANNELS.cancel, sessionId)
  },
  async respondPermission(sessionId, requestId, allow) {
    const result: unknown = await ipcRenderer.invoke(
      AGENT_PANEL_CHANNELS.respondPermission,
      sessionId,
      requestId,
      allow,
    )
    return result === true
  },
  async close(sessionId) {
    await ipcRenderer.invoke(AGENT_PANEL_CHANNELS.close, sessionId)
  },
  setPanelOpen(open) {
    ipcRenderer.send(AGENT_PANEL_CHANNELS.setPanelOpen, open)
  },
  setComposerFocused(focused) {
    ipcRenderer.send(AGENT_PANEL_CHANNELS.setComposerFocused, focused)
  },
  onEvent(handler) {
    const listener = (_event: IpcRendererEvent, sessionId: unknown, event: unknown) => {
      if (typeof sessionId === 'string' && event && typeof event === 'object') {
        handler(sessionId, event as AgentEvent)
      }
    }
    ipcRenderer.on(AGENT_PANEL_CHANNELS.event, listener)
    return () => ipcRenderer.removeListener(AGENT_PANEL_CHANNELS.event, listener)
  },
}

/** The agent side panel's bridge; exposed only in the shell window. */
export function exposeAgentPanelApi(): void {
  contextBridge.exposeInMainWorld('aiOfficeAgent', agentPanelApi)
}
