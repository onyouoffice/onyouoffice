/**
 * Preload half of the shell chat's hosted runs (hosted-run.ts): each worker
 * editor's sandboxed preload (docs, sheets, slides, pdf, markdown, html)
 * spreads this into the API it exposes. Node-free and React-free, like
 * voice-bridge.ts.
 *
 * `ai:set-hosted` is pushed by the shell on every hosting change and again
 * after every load while hosted, with no query channel. The listener is
 * therefore registered when the preload runs, before React mounts, and the
 * latest value is replayed to each subscriber.
 */

export interface HostedRunBridgeRequest {
  requestId: string
  instruction: string
  sheetDraft?: string
  direct?: boolean
  /** the chat conversation a direct message was typed in */
  thread?: string
}

export interface HostedRunBridgeOutcome {
  requestId: string
  ok: boolean
  summary?: string
  changes: number
  error?: string
  cancelled?: boolean
  handBack?: boolean
}

/** live progress of a direct run (hosted-run.ts HostedRunProgressMessage) */
export type HostedRunBridgeProgress =
  | { requestId: string; kind: 'delta'; text: string }
  | { requestId: string; kind: 'phase'; phase: 'thinking' | 'responding' | 'tool' }
  | { requestId: string; kind: 'toolStart'; name: string }
  | { requestId: string; kind: 'toolEnd'; name: string; isError: boolean }

export interface HostedRunBridge {
  takeHostedRun(): Promise<HostedRunBridgeRequest | null>
  onHostedRunAvailable(handler: () => void): () => void
  onHostedRunCancel(handler: (requestId: string) => void): () => void
  reportHostedRun(outcome: HostedRunBridgeOutcome): void
  reportHostedRunProgress(message: HostedRunBridgeProgress): void
  /** called at once with the last value the shell sent, then on every change */
  onSetHosted(handler: (hosted: boolean) => void): () => void
}

/** the channels; the shell's own copies are apps/shell/src/shared/{document-work,chat-column}-api.ts */
export const HOSTED_RUN_BRIDGE_CHANNELS = {
  available: 'ai:hosted-run-available',
  take: 'ai:take-hosted-run',
  result: 'ai:hosted-run-result',
  cancel: 'ai:hosted-run-cancel',
  /** editor → main (send): live progress of the direct run in flight */
  progress: 'ai:hosted-run-progress',
  setHosted: 'ai:set-hosted',
} as const

/** the slice of ipcRenderer this needs */
export interface HostedRunIpc {
  invoke(channel: string, ...args: unknown[]): Promise<unknown>
  send(channel: string, ...args: unknown[]): void
  on(channel: string, listener: (event: unknown, ...args: unknown[]) => void): unknown
  removeListener(channel: string, listener: (event: unknown, ...args: unknown[]) => void): unknown
}

export function createHostedRunBridge(ipc: HostedRunIpc): HostedRunBridge {
  const C = HOSTED_RUN_BRIDGE_CHANNELS
  let hosted: boolean | null = null
  const hostedListeners = new Set<(hosted: boolean) => void>()
  ipc.on(C.setHosted, (_event, value) => {
    hosted = value === true
    for (const listener of [...hostedListeners]) listener(hosted)
  })

  return {
    async takeHostedRun() {
      const raw: unknown = await ipc.invoke(C.take)
      if (!raw || typeof raw !== 'object') return null
      const r = raw as {
        requestId?: unknown
        instruction?: unknown
        sheetDraft?: unknown
        direct?: unknown
        thread?: unknown
      }
      return typeof r.requestId === 'string' && typeof r.instruction === 'string'
        ? {
            requestId: r.requestId,
            instruction: r.instruction,
            ...(r.direct !== true && typeof r.sheetDraft === 'string' && r.sheetDraft.length <= 6000
              ? { sheetDraft: r.sheetDraft }
              : {}),
            ...(r.direct === true ? { direct: true } : {}),
            ...(r.direct === true && typeof r.thread === 'string' && r.thread
              ? { thread: r.thread }
              : {}),
          }
        : null
    },
    onHostedRunAvailable(handler) {
      const listener = (): void => handler()
      ipc.on(C.available, listener)
      return () => {
        ipc.removeListener(C.available, listener)
      }
    },
    onHostedRunCancel(handler) {
      const listener = (_event: unknown, requestId: unknown): void => {
        if (typeof requestId === 'string') handler(requestId)
      }
      ipc.on(C.cancel, listener)
      return () => {
        ipc.removeListener(C.cancel, listener)
      }
    },
    reportHostedRun(outcome) {
      ipc.send(C.result, {
        requestId: outcome.requestId,
        ok: outcome.ok === true,
        changes: outcome.changes,
        ...(outcome.summary !== undefined ? { summary: outcome.summary } : {}),
        ...(outcome.error !== undefined ? { error: outcome.error } : {}),
        ...(outcome.cancelled ? { cancelled: true } : {}),
        ...(outcome.handBack ? { handBack: true } : {}),
      })
    },
    reportHostedRunProgress(message) {
      ipc.send(C.progress, message)
    },
    onSetHosted(handler) {
      hostedListeners.add(handler)
      if (hosted !== null) handler(hosted)
      return () => {
        hostedListeners.delete(handler)
      }
    },
  }
}
