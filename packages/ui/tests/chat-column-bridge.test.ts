import { describe, expect, it } from 'vitest'
import { CHAT_COLUMN_BRIDGE_CHANNELS as C, createChatColumnBridge } from '../src/chat-column-bridge'

function fakeIpc() {
  const listeners = new Map<string, Set<(event: unknown, ...args: unknown[]) => void>>()
  const sent: string[] = []
  const ipc = {
    send: (channel: string) => void sent.push(channel),
    on: (channel: string, listener: (event: unknown, ...args: unknown[]) => void) => {
      const set = listeners.get(channel) ?? new Set()
      set.add(listener)
      listeners.set(channel, set)
    },
  }
  const emit = (channel: string, ...args: unknown[]) => {
    for (const l of listeners.get(channel) ?? []) l({}, ...args)
  }
  return { ipc, emit, sent }
}

describe('createChatColumnBridge', () => {
  it('stays silent until the shell reports a state', () => {
    const { ipc } = fakeIpc()
    const seen: (boolean | null)[] = []
    createChatColumnBridge(ipc).onChatColumnState((open) => seen.push(open))
    expect(seen).toEqual([])
  })

  it('buffers the state from preload time, replays it and follows changes', () => {
    const { ipc, emit } = fakeIpc()
    const bridge = createChatColumnBridge(ipc)
    emit(C.state, true)
    const seen: boolean[] = []
    const off = bridge.onChatColumnState((open) => seen.push(open))
    emit(C.state, false)
    emit(C.state, 'yes')
    // the tab left the strip: no column beside it
    emit(C.state, null)
    expect(seen).toEqual([true, false, false, null])
    off()
    emit(C.state, true)
    expect(seen).toHaveLength(4)
  })

  it('passes whether to show the button, true when the shell does not say', () => {
    const { ipc, emit } = fakeIpc()
    const bridge = createChatColumnBridge(ipc)
    emit(C.state, true, false)
    const seen: [boolean | null, boolean][] = []
    bridge.onChatColumnState((open, show) => seen.push([open, show]))
    emit(C.state, false, true)
    emit(C.state, true)
    emit(C.state, null)
    expect(seen).toEqual([
      [true, false],
      [false, true],
      [true, true],
      [null, true],
    ])
  })

  it('sends the toggle to the main process', () => {
    const { ipc, sent } = fakeIpc()
    createChatColumnBridge(ipc).toggleChatColumn()
    expect(sent).toEqual([C.toggle])
  })
})

it('sends a preview only on request and releases the provider on unmount', () => {
  const { ipc, emit, sent } = fakeIpc()
  const bridge = createChatColumnBridge(ipc)
  let reads = 0
  const off = bridge.onReviewPreview!(() => {
    reads++
    return { changes: [{ location: '', before: 'a', after: 'b' }], limited: false }
  })
  expect(reads).toBe(0)
  emit(C.preview, 7)
  off()
  emit(C.preview, 8)
  expect(reads).toBe(1)
  expect(sent).toEqual([C.result, C.result])
})
