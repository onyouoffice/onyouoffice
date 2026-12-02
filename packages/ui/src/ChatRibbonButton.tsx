import { useEffect, useState, type ReactElement } from 'react'
import type { Lang } from '@genoffice/i18n'
import type { ChatColumnBridge } from './chat-column-bridge'
import { CHAT_RIBBON_STRINGS } from './strings-chat-ribbon'

/** the editor preload's bridge (`window.onyouChatColumn`); absent outside the desktop app */
export function chatColumnBridge(): ChatColumnBridge | undefined {
  if (typeof window === 'undefined') return undefined
  return (window as unknown as { onyouChatColumn?: ChatColumnBridge }).onyouChatColumn
}

/**
 * Whether the shell's chat column is open, from an editor's preload bridge;
 * null until the shell has said (or forever outside the shell's tab strip).
 */
export function useChatColumnOpen(
  bridge: ChatColumnBridge | undefined = chatColumnBridge(),
): boolean | null {
  return useChatColumnState(bridge).open
}

/** the chat column's state and whether this editor shows the Chat button (not the right half of a split) */
function useChatColumnState(bridge: ChatColumnBridge | undefined): {
  open: boolean | null
  showButton: boolean
} {
  const [state, setState] = useState<{ open: boolean | null; showButton: boolean }>({
    open: null,
    showButton: true,
  })
  useEffect(
    () => bridge?.onChatColumnState((open, showButton) => setState({ open, showButton })),
    [bridge],
  )
  return state
}

/**
 * The big Chat button in the first slot of each editor's ribbon: it opens or
 * closes the shell's chat column beside the documents. It renders nothing
 * until the shell reports the column's state, so an editor without the shell
 * (a detached window) shows no button, nor does the right half of a split
 * (the left half, next to the column, keeps the split's one button). `look` follows the host ribbon's big
 * button markup: `rb-big` (docs, slides, pdf, markdown, html) or `sheets`.
 * `onToggle` replaces the bridge call (Docs runs it as a command). `wrap`
 * puts the button in the host ribbon's own group (and its label), so a hidden
 * button leaves no empty group behind.
 */
export function ChatRibbonButton({
  lang,
  bridge = chatColumnBridge(),
  look = 'rb-big',
  onToggle,
  wrap,
}: {
  lang: Lang
  bridge?: ChatColumnBridge
  look?: 'rb-big' | 'sheets'
  onToggle?: () => void
  wrap?: (button: ReactElement, label: string) => ReactElement
}): ReactElement | null {
  const { open, showButton } = useChatColumnState(bridge)
  if (!bridge || open === null || !showButton) return null
  const s = CHAT_RIBBON_STRINGS[lang] ?? CHAT_RIBBON_STRINGS.en
  const tip = open ? s.hide : s.show
  const sheets = look === 'sheets'
  // Lucide message-square, as on the tab strip's chat toggle; the accent makes it the
  // ribbon's one colored entry in both themes
  const icon = (
    <svg
      width="26"
      height="26"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  )
  const button = (
    <button
      type="button"
      className={`${sheets ? 'ribbon-tool as-button large' : 'rb-big'} chat-entry${open ? ' active' : ''}`}
      data-tip={tip}
      aria-label={tip}
      aria-pressed={open}
      // keep the editor's selection and focus: the column's composer takes focus itself
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => (onToggle ? onToggle() : bridge.toggleChatColumn())}
    >
      <span className={sheets ? 'tool-icon-row' : 'rb-big-icon'} style={{ color: 'var(--accent)' }}>
        {icon}
      </span>
      <span>{sheets ? <strong>{s.label}</strong> : s.label}</span>
    </button>
  )
  return wrap ? wrap(button, s.label) : button
}
