/// Preload half of Projects: exposes `window.onyouProjects` with the
/// onyou-projects:* channels (handlers: apps/shell/src/main/onyou-projects-ipc.ts).
/// A global of its own so every editor preload adds it with one call and no
/// app's own bridge type grows. The renderer side lives in @genoffice/ui/ai-project.
import { contextBridge, ipcRenderer } from 'electron'
import type { IpcRendererEvent } from 'electron'

/**
 * `manage` (the home screen only) adds remove and the AGENTS.md editor: an
 * editor page — where model output is rendered — never gets a way to rewrite
 * the trusted instructions or drop a project. Adding stays everywhere: it is
 * gated by the folder picker and the consent dialog in main.
 */
export function exposeOnyouProjectsBridge(options: { manage?: boolean } = {}): void {
  const invoke = (channel: string, arg?: unknown) =>
    ipcRenderer.invoke(`onyou-projects:${channel}`, arg)
  const manage = options.manage
    ? {
        remove: (id: string) => invoke('remove', id),
        instructions: (id: string) => invoke('instructions', id),
        saveInstructions: (id: string, text: string) => invoke('save-instructions', { id, text }),
        enable: (path: string) => invoke('enable', path),
        memory: (id: string) => invoke('memory', id),
        saveMemory: (id: string, text: string, expected?: string) =>
          invoke('save-memory', { id, text, expected }),
        fileSummary: (id: string) => invoke('file-summary', id),
      }
    : {}
  contextBridge.exposeInMainWorld('onyouProjects', {
    ...manage,
    list: () => invoke('list'),
    setActive: (id: string | null) => invoke('set-active', id),
    add: () => invoke('add'),
    context: (id: string) => invoke('context', id),
    files: (id: string, query: string, limit: number) => invoke('files', { id, query, limit }),
    search: (id: string, q: string, limit: number) => invoke('search', { id, q, limit }),
    read: (id: string, path: string, offset: number) => invoke('read', { id, path, offset }),
    appendMemory: (id: string, text: string) => invoke('append-memory', { id, text }),
    onChanged: (handler: () => void) => {
      const listener = (_event: IpcRendererEvent) => handler()
      ipcRenderer.on('onyou-projects:changed', listener)
      return () => {
        ipcRenderer.removeListener('onyou-projects:changed', listener)
      }
    },
  })
}
