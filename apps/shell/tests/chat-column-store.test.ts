import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

type Store = typeof import('../src/renderer/src/chat-column/chat-column-store')
let store: Store
const setChatColumn = vi.fn()

beforeAll(async () => {
  vi.stubGlobal('window', { aiOfficeTabs: { setChatColumn } })
  store = await import('../src/renderer/src/chat-column/chat-column-store')
})

describe('the chat column beside the chat’s own documents', () => {
  it('comes back on a chat document until the user closes it', () => {
    store.openChatColumn({ focus: true })
    store.showChatColumnForChatTab()
    expect(store.chatColumnState().open).toBe(true)
    store.closeChatColumn()
    expect(store.chatColumnState().open).toBe(false)
    store.showChatColumnForChatTab()
    // the user's own close is respected
    expect(store.chatColumnState().open).toBe(false)
    // the chat opening documents again brings it back, and with it the reopen
    store.openChatColumn()
    expect(store.chatColumnState().open).toBe(true)
    store.showChatColumnForChatTab()
    expect(store.chatColumnState().open).toBe(true)
  })
})

describe('the chat column across launches', () => {
  async function launch(stored: Record<string, string>) {
    vi.resetModules()
    const items = new Map(Object.entries(stored))
    const localStorage = {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
    }
    const send = vi.fn()
    vi.stubGlobal('localStorage', localStorage)
    vi.stubGlobal('window', { aiOfficeTabs: { setChatColumn: send } })
    const fresh: Store = await import('../src/renderer/src/chat-column/chat-column-store')
    return { fresh, items, send }
  }

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('starts open when it was open at quit', async () => {
    const { fresh, send } = await launch({ 'onyou.chatColumn.open': '1' })
    expect(fresh.chatColumnState().open).toBe(true)
    expect(send).toHaveBeenCalledWith(fresh.chatColumnState().width)
  })

  it('starts closed without the flag and releases the width', async () => {
    const { fresh, send } = await launch({})
    expect(fresh.chatColumnState().open).toBe(false)
    expect(send).toHaveBeenCalledWith(0)
  })

  it('remembers the user opening and closing it', async () => {
    const { fresh, items } = await launch({})
    fresh.toggleChatColumn()
    expect(items.get('onyou.chatColumn.open')).toBe('1')
    fresh.closeChatColumn()
    expect(items.get('onyou.chatColumn.open')).toBe('0')
  })

  it('still works when storage throws', async () => {
    vi.resetModules()
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    })
    vi.stubGlobal('window', { aiOfficeTabs: { setChatColumn: vi.fn() } })
    const fresh: Store = await import('../src/renderer/src/chat-column/chat-column-store')
    expect(fresh.chatColumnState().open).toBe(false)
    fresh.openChatColumn()
    expect(fresh.chatColumnState().open).toBe(true)
  })
})
