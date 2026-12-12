import { describe, expect, it } from 'vitest'
import type { WorkTaskResult } from '@genoffice/agent-core'
import { askDocumentDirect } from '../src/renderer/src/document-work-bridge'
import type {
  DocumentWorkApi,
  DocumentWorkAskRequest,
  WorkProgress,
  WorkProgressMessage,
} from '../src/shared/document-work-api'

/** a shell stand-in whose ask stays open until `answer`, with a progress feed */
function fakeApi() {
  let handler: ((m: WorkProgressMessage) => void) | null = null
  let answer: (r: WorkTaskResult[]) => void = () => undefined
  let asked: DocumentWorkAskRequest | null = null
  const api = {
    workList: async () => [],
    workRead: async () => ({ text: '', truncated: false }),
    workAsk: (request: DocumentWorkAskRequest) => {
      asked = request
      return new Promise<WorkTaskResult[]>((resolve) => (answer = resolve))
    },
    workCancel: () => undefined,
    onWorkProgress: (h: (m: WorkProgressMessage) => void) => {
      handler = h
      return () => (handler = null)
    },
  } as unknown as DocumentWorkApi
  return {
    api,
    emit: (m: WorkProgressMessage) => handler?.(m),
    answer: (r: WorkTaskResult[]) => answer(r),
    get callId() {
      return asked?.callId ?? ''
    },
    get subscribed() {
      return handler !== null
    },
  }
}

describe('askDocumentDirect live progress', () => {
  it('passes on only its own call’s events, and stops listening when the call ends', async () => {
    const shell = fakeApi()
    const seen: WorkProgress[] = []
    const pending = askDocumentDirect(
      shell.api,
      { id: 't1', instruction: 'tidy' },
      'turn-1',
      undefined,
      'kb-ask-1',
      (p) => seen.push(p),
    )
    shell.emit({ callId: shell.callId, progress: { kind: 'delta', text: 'Tidying' } })
    shell.emit({ callId: 'someone-else', progress: { kind: 'delta', text: 'not mine' } })
    shell.answer([{ id: 't1', ok: true, summary: 'Done' }])
    await pending
    expect(shell.subscribed).toBe(false)
    expect(seen).toEqual([{ kind: 'delta', text: 'Tidying' }])
  })

  it('takes nothing more once stopped', async () => {
    const shell = fakeApi()
    const seen: WorkProgress[] = []
    const stop = new AbortController()
    const pending = askDocumentDirect(
      shell.api,
      { id: 't1', instruction: 'tidy' },
      'turn-1',
      stop.signal,
      undefined,
      (p) => seen.push(p),
    )
    stop.abort()
    shell.emit({ callId: shell.callId, progress: { kind: 'delta', text: 'late' } })
    shell.answer([{ id: 't1', ok: false, cancelled: true }])
    await pending
    expect(seen).toEqual([])
  })
})
