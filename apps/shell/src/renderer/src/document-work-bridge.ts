import type { OpenDocumentsWorkDeps, WorkTask, WorkTaskResult } from '@genoffice/agent-core'
import type { DocumentWorkApi, WorkProgress } from '../../shared/document-work-api'

let callSeq = 0

/**
 * The chat's open-documents work skill over the shell bridge. An abort
 * signal cannot cross IPC, so each ask carries a call id and the chat's stop
 * sends a cancel for it; main then gives up that call's tasks (and stops the
 * editor runs) and the pending invoke resolves with their cancelled results.
 */
export function documentWorkDeps(
  api: DocumentWorkApi,
  settled?: (id: string, changed: boolean) => void,
  creation = false,
  sheetDraft?: string,
): OpenDocumentsWorkDeps {
  return {
    list: () => api.workList(),
    read: (request) => api.workRead(request),
    ask: async (tasks, signal) => {
      const callId = `w${Date.now().toString(36)}-${++callSeq}`
      const onAbort = (): void => api.workCancel(callId)
      signal?.addEventListener('abort', onAbort, { once: true })
      const off =
        settled &&
        api.onWorkProgress?.(({ callId: source, progress }) => {
          if (source === callId && !signal?.aborted && progress.kind === 'settled')
            settled(progress.id, progress.changed)
        })
      try {
        const pending = api.workAsk({
          callId,
          tasks,
          ...(sheetDraft ? { sheetDraft } : {}),
          ...(creation ? { creation: true } : {}),
          ...(settled ? { reportSettled: true } : {}),
        })
        // a stop that landed before the request left still reaches main after it
        if (signal?.aborted) api.workCancel(callId)
        return await pending
      } finally {
        off?.()
        signal?.removeEventListener('abort', onAbort)
      }
    },
    ...(api.workRename ? { rename: (request) => api.workRename!(request) } : {}),
  }
}

/**
 * The reader's own message, handed to one document's AI as typed (the chat
 * column's direct route). `turnId` names the chat turn it belongs to, since
 * no model request of the chat's own opened one.
 */
export async function askDocumentDirect(
  api: DocumentWorkApi,
  task: WorkTask,
  turnId: string,
  signal?: AbortSignal,
  /** the chat conversation the message was typed in */
  thread?: string,
  /** live progress of the editor's run (its text so far, tools, phase) */
  onProgress?: (progress: WorkProgress) => void,
): Promise<WorkTaskResult> {
  const callId = `d${Date.now().toString(36)}-${++callSeq}`
  const onAbort = (): void => api.workCancel(callId)
  signal?.addEventListener('abort', onAbort, { once: true })
  // only this call's events, and none once it ended or was stopped
  const offProgress = onProgress
    ? api.onWorkProgress?.((message) => {
        if (message.callId === callId && !signal?.aborted) onProgress(message.progress)
      })
    : undefined
  try {
    const pending = api.workAsk({
      callId,
      tasks: [task],
      turnId,
      direct: true,
      ...(thread ? { thread } : {}),
    })
    if (signal?.aborted) api.workCancel(callId)
    const [result] = await pending
    return result ?? { id: task.id, ok: false, error: 'the document did not answer' }
  } finally {
    signal?.removeEventListener('abort', onAbort)
    offProgress?.()
  }
}
