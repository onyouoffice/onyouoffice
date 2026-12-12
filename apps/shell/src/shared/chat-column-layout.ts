/**
 * Chat column: Home's Ask conversation shown at the window's left edge while
 * documents are on screen. Pure geometry shared by the main process (editor
 * view bounds) and the shell renderer (the column's own width). No Electron
 * or DOM imports so both sides and unit tests can use it.
 *
 * Widths are CSS px before the interface scale: the column lives inside the
 * zoomed `.app-frame`, like the agent panel, so its rendered width grows with
 * the scale and the main process leaves the scaled width free.
 */
import { MIN_DOCUMENT_WIDTH } from './agent-panel-api'
import { SPLIT_DIVIDER, SPLIT_MIN_PANE } from './split-geometry'
import type { Rect } from './tab-drag-geometry'

export const CHAT_COLUMN_DEFAULT_WIDTH = 440
export const CHAT_COLUMN_MIN_WIDTH = 340
export const CHAT_COLUMN_MAX_WIDTH = 720
/**
 * Room a split needs to stay resizable: two minimum panes, the divider, and
 * some drag range (at exactly two minimum panes the divider cannot move).
 */
export const SPLIT_DOCUMENT_ROOM = SPLIT_MIN_PANE * 2 + SPLIT_DIVIDER + 60

/** a dragged or stored width inside the column's limits; anything unusable is the default */
export function clampChatColumnWidth(width: number): number {
  if (!Number.isFinite(width) || width <= 0) return CHAT_COLUMN_DEFAULT_WIDTH
  return Math.round(Math.min(CHAT_COLUMN_MAX_WIDTH, Math.max(CHAT_COLUMN_MIN_WIDTH, width)))
}

/**
 * Width (DIP) the column takes from the document area at an interface scale.
 * `columnWidth` 0 means the column is closed. The agent panel on the right
 * keeps its width (`rightInset`). On a narrow window the column first gives
 * way, down to its own minimum, so the documents keep SPLIT_DOCUMENT_ROOM and
 * a split stays resizable; on a window too narrow for that it gives way
 * further so the documents keep MIN_DOCUMENT_WIDTH, and the column overlaps
 * the rest, as the agent panel does.
 */
export function chatColumnInset(
  windowWidth: number,
  columnWidth: number,
  rightInset = 0,
  scale = 1,
): number {
  if (!(columnWidth > 0)) return 0
  const wanted = Math.round(clampChatColumnWidth(columnWidth) * scale)
  const free = windowWidth - rightInset
  const floor = Math.min(wanted, Math.round(CHAT_COLUMN_MIN_WIDTH * scale))
  const beside = Math.max(floor, free - SPLIT_DOCUMENT_ROOM)
  return Math.max(0, Math.min(wanted, beside, free - MIN_DOCUMENT_WIDTH))
}

/** the area under the tab strip that document views (and a split's two frames) fill */
export function documentArea(
  window: { width: number; height: number },
  strip: number,
  leftInset = 0,
  rightInset = 0,
): Rect {
  return {
    x: leftInset,
    y: strip,
    width: Math.max(0, window.width - leftInset - rightInset),
    height: Math.max(0, window.height - strip),
  }
}

/**
 * Which editor webContents to tell they are hosted (`true`) or no longer
 * hosted (`false`), going from the ids told so far to the ids on screen
 * beside the column now.
 */
export function hostedChanges(
  previous: Iterable<number>,
  next: Iterable<number>,
): { host: number[]; release: number[] } {
  const before = new Set(previous)
  const after = new Set(next)
  return {
    host: [...after].filter((id) => !before.has(id)),
    release: [...before].filter((id) => !after.has(id)),
  }
}
