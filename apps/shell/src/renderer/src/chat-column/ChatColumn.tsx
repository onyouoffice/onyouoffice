import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactElement,
} from 'react'
import { agentPanelInset } from '../../../shared/agent-panel-api'
import { chatColumnInset } from '../../../shared/chat-column-layout'
import type { TabSummary } from '../../../shared/tabs-api'
import { useAgentPanelOpen } from '../agent-panel/agent-panel-store'
import { askChatStrings } from '../ask-chat/ask-chat-strings'
import { homeChatsActions, useHomeChats } from '../home-chats-store'
import { useI18n } from '../locale'
import { useImeEnterGuard } from '@genoffice/ui'
import {
  chatHostElement,
  chatPlacement,
  closeChatColumn,
  setChatColumnWidth,
  toggleChatColumn,
  useAdoptChatHost,
  useChatColumn,
} from './chat-column-store'
import { chatColumnStrings } from './chat-column-strings'
import { ConversationTabs } from './ConversationTabs'
import './chat-column.css'

/** the interface scale the zoomed `.app-frame` is drawn at (src/main/ui-scale.ts) */
function uiScale(): number {
  const value = parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue('--ui-scale'),
  )
  return Number.isFinite(value) && value > 0 ? value : 1
}

/** the window's width in DIP, followed across resizes */
function useWindowWidth(): number {
  const [width, setWidth] = useState(() => window.innerWidth)
  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return width
}

/**
 * The chat column beside the documents. It holds no conversation of its own:
 * Home's Ask panel is moved in here (see chat-column-store) while a document
 * tab is shown and the column is open, and goes back to Home on the Home tab.
 * The main process leaves the column's width free at the window's left edge.
 */
export function ChatColumn(): ReactElement | null {
  const { t, lang } = useI18n()
  const s = chatColumnStrings(lang)
  const chatText = askChatStrings(lang)
  const column = useChatColumn()
  const { threads, activeChat } = useHomeChats()
  const imeEnter = useImeEnterGuard()
  // the header renames the open conversation, like Home's sidebar list does
  const [renaming, setRenamingState] = useState<{ chatId: string; draft: string } | null>(null)
  /** the synchronous copy: a blur right after Escape must not commit the abandoned draft */
  const renamingRef = useRef<{ chatId: string; draft: string } | null>(null)
  const setRenaming = (next: { chatId: string; draft: string } | null): void => {
    renamingRef.current = next
    setRenamingState(next)
  }
  const commitRename = (): void => {
    const current = renamingRef.current
    if (!current) return
    setRenaming(null)
    homeChatsActions()?.rename(current.chatId, current.draft)
  }
  const shown = chatPlacement(column) === 'column'
  const bodyRef = useRef<HTMLDivElement>(null)
  useAdoptChatHost(bodyRef, shown)
  const agentOpen = useAgentPanelOpen()
  const windowWidth = useWindowWidth()

  // the hand-off (or the toggle) asked for the composer: focus it once the
  // panel is in here, once per request (not on every return from Home)
  const focusedSeq = useRef(0)
  useEffect(() => {
    if (!shown || column.focusSeq === focusedSeq.current) return
    focusedSeq.current = column.focusSeq
    const frame = requestAnimationFrame(() =>
      chatHostElement().querySelector<HTMLTextAreaElement>('textarea')?.focus(),
    )
    return () => cancelAnimationFrame(frame)
  }, [shown, column.focusSeq])

  // typing in the column's composer must not move to the document when the
  // window is focused again (the agent panel's flag covers every shell composer)
  useEffect(() => {
    const body = bodyRef.current
    if (!shown || !body) return
    const api = window.aiOfficeAgent
    const onIn = (event: FocusEvent) =>
      api?.setComposerFocused(event.target instanceof HTMLTextAreaElement)
    const onOut = () => {
      if (document.hasFocus()) api?.setComposerFocused(false)
    }
    body.addEventListener('focusin', onIn)
    body.addEventListener('focusout', onOut)
    return () => {
      body.removeEventListener('focusin', onIn)
      body.removeEventListener('focusout', onOut)
      api?.setComposerFocused(false)
    }
  }, [shown])

  const drag = useRef<{ pointerId: number; startX: number; startWidth: number; scale: number }>(
    null,
  )
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    event.preventDefault()
    // the press must keep reaching the handle while the pointer is over an editor view
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth: column.width,
      scale: uiScale(),
    }
  }
  const widthAt = (event: ReactPointerEvent<HTMLDivElement>): number | null => {
    const current = drag.current
    if (!current || current.pointerId !== event.pointerId) return null
    return current.startWidth + (event.clientX - current.startX) / current.scale
  }
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const width = widthAt(event)
    if (width !== null) setChatColumnWidth(width)
  }
  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const width = widthAt(event)
    if (width === null) return
    setChatColumnWidth(width, true)
    drag.current = null
  }

  if (!shown) return null
  const title = column.title || s.title
  // any conversation on screen can be named; a new one keeps the name until
  // its first question stores it (home-chats-store's pending titles)
  const listed = threads.find((thread) => thread.chatId === activeChat)
  const startRename = (): void => {
    if (!activeChat) return
    setRenaming({
      chatId: activeChat,
      draft: listed ? (listed.title ?? listed.label) : column.title,
    })
  }
  const startNew = (): void => {
    homeChatsActions()?.start({ view: 'chat' })
    requestAnimationFrame(() => {
      if (!document.querySelector('[aria-modal="true"]'))
        chatHostElement().querySelector<HTMLTextAreaElement>('textarea')?.focus()
    })
  }
  // the width the main process actually leaves free (a narrow window gives
  // the documents their minimum first), so the editors never cover the
  // column's close button and edge
  const scale = uiScale()
  const reserved = chatColumnInset(
    windowWidth,
    column.width,
    agentOpen ? agentPanelInset(windowWidth, scale) : 0,
    scale,
  )
  return (
    <aside className="chat-column" style={{ width: reserved / scale }} aria-label={s.title}>
      <div className="chat-column-header" data-compact={reserved / scale < 340 || undefined}>
        {renaming ? (
          <input
            className="chat-column-rename"
            aria-label={chatText.threadNameInput}
            value={renaming.draft}
            maxLength={120}
            autoFocus
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) =>
              setRenaming({ chatId: renaming.chatId, draft: event.target.value })
            }
            onCompositionStart={imeEnter.handleCompositionStart}
            onCompositionEnd={imeEnter.handleCompositionEnd}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault()
                event.stopPropagation()
                setRenaming(null)
              } else if (event.key === 'Enter' && !imeEnter.isImeConfirm(event.nativeEvent)) {
                event.preventDefault()
                commitRename()
              }
            }}
            onBlur={commitRename}
          />
        ) : (
          <ConversationTabs title={column.title} onRename={startRename} />
        )}
        {activeChat && !renaming && (
          <button
            type="button"
            className="chat-column-close"
            title={chatText.threadRename}
            aria-label={chatText.threadRenameLabel.replace('{label}', listed?.label ?? title)}
            onClick={startRename}
          >
            {/* Lucide pencil */}
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M21.17 6.81a1 1 0 0 0-3.99-3.99L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5zM15 5l4 4"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        )}
        <button
          type="button"
          className="chat-column-close"
          title={t('askThreadNew')}
          aria-label={t('askThreadNew')}
          onClick={startNew}
        >
          {/* Lucide plus */}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M12 5v14M5 12h14"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </button>
        <button
          type="button"
          className="chat-column-close chat-column-expand"
          title={s.expand}
          aria-label={s.expand}
          data-testid="expand-chat"
          onClick={() => homeChatsActions()?.showHome?.('conversation')}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M14 4h6v6m0-6-7 7M10 20H4v-6m0 6 7-7"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>{s.expand}</span>
        </button>
        <button
          type="button"
          className="chat-column-close"
          title={s.hide}
          aria-label={s.hide}
          onClick={closeChatColumn}
        >
          {/* Lucide x */}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M18 6 6 18M6 6l12 12"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
      <div className="chat-column-body" ref={bodyRef} />
      <div
        className="chat-column-resizer"
        role="separator"
        aria-orientation="vertical"
        aria-label={s.resize}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      />
    </aside>
  )
}

/** Tab strip toggle: shows or hides the chat column beside document tabs. */
export function ChatColumnToggleButton({ tabs }: { tabs: readonly TabSummary[] }): ReactElement {
  const { lang } = useI18n()
  const s = chatColumnStrings(lang)
  const { open } = useChatColumn()
  const active = tabs.find((tab) => tab.active)
  // on Home the conversation is Home itself; the column only sits beside documents
  const enabled = !!active && active.kind !== 'home'
  const label = open ? s.hide : s.show
  return (
    <button
      type="button"
      className={`tab-split-btn tab-chat-btn ${open && enabled ? 'active' : ''}`}
      title={label}
      aria-label={label}
      aria-pressed={open}
      disabled={!enabled}
      onClick={toggleChatColumn}
    >
      {/* Lucide message-square */}
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  )
}
