import { useLayoutEffect, useSyncExternalStore, type RefObject } from 'react'
import { CHAT_COLUMN_DEFAULT_WIDTH, clampChatColumnWidth } from '../../../shared/chat-column-layout'

/**
 * The chat column: Home's one Ask conversation shown at the window's left
 * edge while documents are on screen. There is a single conversation and a
 * single KbAskPanel instance; Home renders it (through a portal) into one
 * host element, and that element is moved between Home's chat view and the
 * column, so a reply in flight, the thread and the draft go wherever the
 * conversation is shown. One column per shell window.
 */
export interface ChatColumnState {
  /** the user wants the column beside documents (opened by a hand-off or the toggle) */
  readonly open: boolean
  /** CSS px before the interface scale */
  readonly width: number
  /** the Home tab is active: Home shows the conversation itself and the column hides */
  readonly homeActive: boolean
  /** the conversation's label for the column header; '' before its first question */
  readonly title: string
  /** bumped when the composer should take keyboard focus in the column */
  readonly focusSeq: number
}

export type ChatPlacement = 'home' | 'column'

const WIDTH_KEY = 'onyou.chatColumn.width'
/** '1' while the column is open, '0' after the user closed it; kept across launches */
const OPEN_KEY = 'onyou.chatColumn.open'

function storedOpen(): boolean {
  try {
    return localStorage.getItem(OPEN_KEY) === '1'
  } catch {
    return false
  }
}

function storeOpen(open: boolean): void {
  try {
    localStorage.setItem(OPEN_KEY, open ? '1' : '0')
  } catch {
    // quota / private mode: the column starts closed on the next launch
  }
}

function storedWidth(): number {
  try {
    const raw = localStorage.getItem(WIDTH_KEY)
    return raw === null ? CHAT_COLUMN_DEFAULT_WIDTH : clampChatColumnWidth(Number(raw))
  } catch {
    return CHAT_COLUMN_DEFAULT_WIDTH
  }
}

/** files the chat opened or created this session (a tab opened by path carries no chat mark) */
const chatDocumentPaths = new Set<string>()

export function noteChatDocument(path: string): void {
  chatDocumentPaths.add(path)
}

export function isChatDocument(path: string | undefined): boolean {
  return path !== undefined && chatDocumentPaths.has(path)
}

/** the user closed the column; a chat document shown again does not reopen it */
let dismissed = false

let state: ChatColumnState = {
  // the column comes back open on the next launch if it was open at quit
  // (with a fresh conversation; it shows only once a document tab is active)
  open: storedOpen(),
  width: storedWidth(),
  homeActive: true,
  title: '',
  focusSeq: 0,
}
const listeners = new Set<() => void>()

// a launched or reloaded shell tells the main process the column it starts
// with, replacing any width still reserved for the previous page's column
if (typeof window !== 'undefined')
  window.aiOfficeTabs?.setChatColumn?.(state.open ? state.width : 0)

function update(next: Partial<ChatColumnState>, focus = false): void {
  const before = state
  state = { ...state, ...next }
  if (before.open !== state.open) storeOpen(state.open)
  if (before.open !== state.open || before.width !== state.width || focus) {
    window.aiOfficeTabs?.setChatColumn?.(state.open ? state.width : 0, focus)
  }
  for (const listener of listeners) listener()
}

export function chatPlacement(s: ChatColumnState): ChatPlacement {
  return s.open && !s.homeActive ? 'column' : 'home'
}

/** Show the column; `focus` hands the composer keyboard focus (the chat's own hand-off). */
export function openChatColumn(opts: { focus?: boolean } = {}): void {
  const focus = opts.focus === true
  dismissed = false
  update({ open: true, focusSeq: focus ? state.focusSeq + 1 : state.focusSeq }, focus)
}

/** the user closes the column (its × or the tab strip toggle) */
export function closeChatColumn(): void {
  dismissed = true
  if (state.open) update({ open: false })
}

/**
 * A document the chat opened is on screen: its conversation comes back
 * beside it, unless the user closed the column since the chat last opened it.
 */
export function showChatColumnForChatTab(): void {
  if (dismissed) return
  if (!state.open) update({ open: true })
  // already open: make sure the main process still leaves its width free (a no-op when it does)
  else window.aiOfficeTabs?.setChatColumn?.(state.width)
}

export function toggleChatColumn(): void {
  if (state.open) closeChatColumn()
  else openChatColumn({ focus: true })
}

// an editor's Chat ribbon button (forwarded by the main process) works like the tab strip toggle
if (typeof window !== 'undefined') window.aiOfficeTabs?.onChatColumnToggle?.(toggleChatColumn)

/** a drag of the column's edge; `done` stores the width for the next launch */
export function setChatColumnWidth(width: number, done = false): void {
  const next = clampChatColumnWidth(width)
  if (next !== state.width) update({ width: next })
  if (!done) return
  try {
    localStorage.setItem(WIDTH_KEY, String(next))
  } catch {
    // quota / private mode: the width lasts for this session only
  }
}

export function setChatHomeActive(homeActive: boolean): void {
  if (state.homeActive !== homeActive) update({ homeActive })
}

export function setChatColumnTitle(title: string): void {
  if (state.title !== title) update({ title })
}

export function chatColumnState(): ChatColumnState {
  return state
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useChatColumn(): ChatColumnState {
  return useSyncExternalStore(subscribe, chatColumnState)
}

let hostElement: HTMLDivElement | null = null

/** The one element the Ask conversation renders into (created once, never replaced). */
export function chatHostElement(): HTMLDivElement {
  if (!hostElement) {
    hostElement = document.createElement('div')
    hostElement.className = 'chat-host'
  }
  return hostElement
}

/**
 * While `active`, keep the conversation's host element inside `slot`. Moving
 * the element is a DOM move, not a React remount, so the panel keeps its
 * state; the thread scroll resets on a move, so it goes back to the end.
 */
export function useAdoptChatHost(slot: RefObject<HTMLElement | null>, active: boolean): void {
  useLayoutEffect(() => {
    const target = slot.current
    if (!active || !target) return
    const host = chatHostElement()
    if (host.parentElement === target) return
    target.appendChild(host)
    const thread = host.querySelector<HTMLElement>('.kb-ask-thread')
    if (thread) thread.scrollTop = thread.scrollHeight
  }, [slot, active])
}
