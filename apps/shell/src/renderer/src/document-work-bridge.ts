import type { OpenDocumentsWorkDeps } from '@genoffice/agent-core'
import type { DocumentWorkApi } from '../../shared/document-work-api'

let callSeq = 0

/**
 * The chat's open-documents work skill over the shell bridge. An abort
 * signal cannot cross IPC, so each ask carries a call id and the chat's stop
 * sends a cancel for it; main then gives up that call's tasks (and stops the
 * editor runs) and the pending invoke resolves with their cancelled results.
 */
export function documentWorkDeps(api: DocumentWorkApi): OpenDocumentsWorkDeps {
  return {
    list: () => api.workList(),
    read: (request) => api.workRead(request),
    ask: async (tasks, signal) => {
      const callId = `w${Date.now().toString(36)}-${++callSeq}`
      const onAbort = (): void => api.workCancel(callId)
      signal?.addEventListener('abort', onAbort, { once: true })
      try {
        const pending = api.workAsk({ callId, tasks })
        // a stop that landed before the request left still reaches main after it
        if (signal?.aborted) api.workCancel(callId)
        return await pending
      } finally {
        signal?.removeEventListener('abort', onAbort)
      }
    },
    ...(api.workRename ? { rename: (request) => api.workRename!(request) } : {}),
  }
}
