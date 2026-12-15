import { useSyncExternalStore } from 'react'
import { cleanThreadTitle } from './ask-thread-title'
import type { ListedThread } from './KbAskPanel'

/**
 * Home's conversation list, shown in the Home sidebar under the main nav.
 *
 * The conversations themselves stay where they are: KbAskPanel reads and
 * writes them through project-store and publishes the listing here, and it
 * registers the actions (open, new, rename, delete) the sidebar calls back.
 * The sidebar only renders what it is given.
 */
export interface HomeChatsState {
  /** stored conversations, newest first */
  readonly threads: readonly ListedThread[]
  /** the conversation on screen (it may not be listed yet: a new chat is stored on its first question) */
  readonly activeChat: string | null
  /** the conversation on screen is the empty one New chat opened (chat layout, nothing sent and stored yet) */
  readonly newChat?: boolean
}

export interface HomeChatsActions {
  showHome?: (view: 'start' | 'conversation') => void
  resumeTab?: (chatId: string) => void
  open: (chatId: string) => void
  /**
   * a fresh conversation; `focus` puts the caret in its composer. It shows on
   * Home's start screen, or with `view: 'chat'` (the sidebar's New chat) in the
   * conversation layout with no messages yet.
   */
  start: (opts?: { focus?: boolean; view?: 'chat' }) => void
  rename: (chatId: string, draft: string) => void
  remove: (chatId: string, label: string) => void
}

// Keep the two most recently visited conversations in place, even while
// Home is expanded or a rename temporarily unmounts the column header.
type PublishedChats = HomeChatsState & {
  readonly columnTabs: readonly string[]
  readonly emptyTab?: string
}
let state: PublishedChats = { threads: [], activeChat: null, columnTabs: [] }
let actions: HomeChatsActions | null = null
const listeners = new Set<() => void>()

export function publishHomeChats(next: HomeChatsState): void {
  if (
    next.threads === state.threads &&
    next.activeChat === state.activeChat &&
    next.newChat === state.newChat
  )
    return
  const current = next.activeChat
  const columnTabs = !current
    ? []
    : state.columnTabs.includes(current)
      ? state.columnTabs
      : state.activeChat
        ? [state.activeChat, current]
        : [current]
  // A + tab can still be empty when the user clicks back. Keep it next to
  // the original without creating a blank transcript in the history list.
  const empty = next.newChat ? current : state.emptyTab
  const emptyTab =
    empty && columnTabs.includes(empty) && !next.threads.some((thread) => thread.chatId === empty)
      ? empty
      : undefined
  state = { ...next, columnTabs, emptyTab }
  for (const listener of listeners) listener()
}

/** KbAskPanel's handlers; null when it unmounts */
export function setHomeChatsActions(next: HomeChatsActions | null): void {
  actions = next
}

export function homeChatsActions(): HomeChatsActions | null {
  return actions
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useHomeChats(): PublishedChats {
  return useSyncExternalStore(subscribe, () => state)
}

/**
 * Names typed for conversations that are not stored yet (a New chat with
 * nothing sent). The name waits here and is written when the first question
 * stores the conversation, so the automatic name from that question never
 * replaces the one the reader chose. An empty name drops the wait.
 */
export function withPendingTitle(
  pending: ReadonlyMap<string, string>,
  chatId: string,
  draft: string,
): ReadonlyMap<string, string> {
  const next = new Map(pending)
  const title = cleanThreadTitle(draft)
  if (title) next.set(chatId, title)
  else next.delete(chatId)
  return next
}

/** the waiting names whose conversations are now stored, and the ones still waiting */
export function takeStoredPendingTitles(
  pending: ReadonlyMap<string, string>,
  storedIds: Iterable<string>,
): { apply: [chatId: string, title: string][]; rest: ReadonlyMap<string, string> } {
  const stored = new Set(storedIds)
  const apply: [string, string][] = []
  const rest = new Map<string, string>()
  for (const [chatId, title] of pending) {
    if (stored.has(chatId)) apply.push([chatId, title])
    else rest.set(chatId, title)
  }
  return { apply, rest }
}
