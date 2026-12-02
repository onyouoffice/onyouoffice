// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { HomeChats } from '../src/renderer/src/HomeChats'
import { LocaleProvider } from '../src/renderer/src/locale'
import {
  publishHomeChats,
  setHomeChatsActions,
  type HomeChatsActions,
} from '../src/renderer/src/home-chats-store'
import type { ListedThread } from '../src/renderer/src/KbAskPanel'

let root: Root
let container: HTMLDivElement
let actions: HomeChatsActions

const threads: ListedThread[] = Array.from({ length: 8 }, (_, i) => ({
  chatId: `kb-ask-${i}`,
  label: `Chat ${i}`,
  updatedAt: new Date().toISOString(),
  approxCount: 2,
}))

async function render(): Promise<void> {
  await act(async () =>
    root.render(
      createElement(LocaleProvider, {
        initial: 'en',
        children: createElement(HomeChats, { homeActive: true, onShowHome: () => {} }),
      }),
    ),
  )
}

const rows = (): string[] =>
  [...container.querySelectorAll('.home-chat-open')].map((b) => b.textContent ?? '')
const newChatButton = (): HTMLButtonElement =>
  container.querySelector<HTMLButtonElement>('.home-chats-new')!
const chatsHeader = (): HTMLButtonElement =>
  container.querySelector<HTMLButtonElement>('.home-chats-head')!

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  localStorage.clear()
  actions = { open: vi.fn(), start: vi.fn(), rename: vi.fn(), remove: vi.fn() }
  setHomeChatsActions(actions)
  publishHomeChats({ threads, activeChat: 'kb-ask-new', newChat: false })
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})
afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  setHomeChatsActions(null)
  publishHomeChats({ threads: [], activeChat: null })
  vi.unstubAllGlobals()
})

describe('Home sidebar chats', () => {
  it('lists the five newest chats before Show all', async () => {
    await render()
    expect(rows()).toEqual(['Chat 0', 'Chat 1', 'Chat 2', 'Chat 3', 'Chat 4'])
    expect(container.querySelector('.home-chats-more')?.textContent).toBe('Show all (8)')
  })

  it('opens New chat in the conversation layout and marks it while it is on screen', async () => {
    await render()
    expect(newChatButton().classList.contains('active')).toBe(false)
    await act(async () => newChatButton().click())
    expect(actions.start).toHaveBeenCalledWith({ focus: true, view: 'chat' })
    await act(async () => publishHomeChats({ threads, activeChat: 'kb-ask-new', newChat: true }))
    expect(newChatButton().classList.contains('active')).toBe(true)
    expect(newChatButton().getAttribute('aria-current')).toBe('page')
  })

  it('folds the chat list under its header and remembers it', async () => {
    await render()
    expect(chatsHeader().getAttribute('aria-expanded')).toBe('true')
    await act(async () => chatsHeader().click())
    expect(chatsHeader().getAttribute('aria-expanded')).toBe('false')
    expect(rows()).toEqual([])
    expect(container.querySelector('.home-chats-more')).toBeNull()
    expect(localStorage.getItem('home.chatsCollapsed')).toBe('1')
    await act(async () => root.unmount())
    root = createRoot(container)
    await render()
    expect(chatsHeader().getAttribute('aria-expanded')).toBe('false')
    await act(async () => chatsHeader().click())
    expect(rows()).toHaveLength(5)
    expect(localStorage.getItem('home.chatsCollapsed')).toBeNull()
  })
})
