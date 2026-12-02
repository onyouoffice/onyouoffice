/**
 * Preload half of the editors' Chat ribbon button: each worker editor's
 * sandboxed preload (docs, sheets, slides, pdf, markdown, html) exposes it as
 * `window.onyouChatColumn`, like the voice bridge. Node-free and React-free.
 *
 * `toggleChatColumn` asks the main process to open or close the shell's chat
 * column; main forwards it to the shell window's renderer, which owns the
 * column. The main process pushes `chat-column:state` (open or closed) to the
 * shell's document tabs after every load and on every change, with no query
 * channel, so the listener is registered when the preload runs and the
 * latest value is replayed to each subscriber. An editor outside the shell's
 * tab strip never hears a state, and a tab leaving the strip for its own
 * window hears `null` (no column beside it): either way it shows no button.
 * A second argument says whether this editor shows the button at all: false
 * for the right half of a split, so a split shows one button, next to the
 * column; a state without it (an older shell) shows the button.
 */

export interface ChatColumnBridge {
  /** open the shell's chat column if it is closed, close it if it is open */
  toggleChatColumn(): void
  /**
   * Called at once with the last state the shell sent (if any), then on every
   * change; null: no chat column beside this editor (it left the tab strip).
   * `showButton` is false while this editor is the right half of a split.
   */
  onChatColumnState(handler: (open: boolean | null, showButton: boolean) => void): () => void
}

/** the channels; the main process imports these too (apps/shell/src/main/index.ts) */
export const CHAT_COLUMN_BRIDGE_CHANNELS = {
  toggle: 'chat-column:toggle',
  state: 'chat-column:state',
} as const

/** the slice of ipcRenderer this needs */
export interface ChatColumnIpc {
  send(channel: string, ...args: unknown[]): void
  on(channel: string, listener: (event: unknown, ...args: unknown[]) => void): unknown
}

export function createChatColumnBridge(ipc: ChatColumnIpc): ChatColumnBridge {
  const C = CHAT_COLUMN_BRIDGE_CHANNELS
  let open: boolean | null = null
  let showButton = true
  const listeners = new Set<(open: boolean | null, showButton: boolean) => void>()
  ipc.on(C.state, (_event, value, show) => {
    open = value === null ? null : value === true
    showButton = show !== false
    for (const listener of [...listeners]) listener(open, showButton)
  })
  return {
    toggleChatColumn() {
      ipc.send(C.toggle)
    },
    onChatColumnState(handler) {
      listeners.add(handler)
      if (open !== null) handler(open, showButton)
      return () => {
        listeners.delete(handler)
      }
    },
  }
}
