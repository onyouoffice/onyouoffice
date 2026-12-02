/**
 * Pure geometry of split view: two document tabs side by side under the tab
 * strip. Shared by the main process (editor view bounds) and the shell
 * renderer (divider and focus ring drawn in the gaps between the views). No
 * Electron or DOM imports so both sides and unit tests can use it.
 *
 * The content area is cut into a left frame, a divider and a right frame that
 * add up to the content width exactly. Each editor view sits inside its frame,
 * inset by SPLIT_FRAME on every side; the shell paints the focus ring in that
 * inset. The inset is the same for both panes whichever side has focus, so
 * moving focus never resizes a document.
 */
import type { Rect } from './tab-drag-geometry'

/** width of the draggable gap between the two frames */
export const SPLIT_DIVIDER = 6
/** inset of each editor view inside its frame; the focus ring is painted here */
export const SPLIT_FRAME = 2
/** narrowest a frame may get while dragging the divider */
export const SPLIT_MIN_PANE = 240
export const DEFAULT_SPLIT_RATIO = 0.5

export type SplitSide = 'left' | 'right'

/** what the shell renderer needs to paint the divider and focus ring (window DIP coordinates) */
export interface SplitLayout {
  content: Rect
  left: Rect
  right: Rect
  divider: Rect
  focused: SplitSide
  /**
   * The right frame holds no document yet (the split button was pressed): the
   * shell paints the "open on this side" picker there. Absent for a real split.
   */
  empty?: true
  /** a torn-off tab hovers the empty right frame: the picker shows it as the drop target */
  dropping?: true
}

/**
 * Keep both frames at least SPLIT_MIN_PANE wide. `ratio` is the left frame's
 * share of the width the two frames divide (content width minus the divider).
 * A window too narrow for two minimum panes splits evenly.
 */
export function clampSplitRatio(ratio: number, contentWidth: number): number {
  const value = Number.isFinite(ratio) ? ratio : DEFAULT_SPLIT_RATIO
  const usable = contentWidth - SPLIT_DIVIDER
  if (usable < SPLIT_MIN_PANE * 2) return DEFAULT_SPLIT_RATIO
  const min = SPLIT_MIN_PANE / usable
  return Math.min(Math.max(value, min), 1 - min)
}

/** the left frame, divider and right frame for `content` at `ratio`; integer rects */
export function splitFrames(content: Rect, ratio: number): Omit<SplitLayout, 'focused'> {
  const usable = Math.max(0, content.width - SPLIT_DIVIDER)
  const leftWidth = Math.round(usable * clampSplitRatio(ratio, content.width))
  const rightWidth = usable - leftWidth
  const left = { x: content.x, y: content.y, width: leftWidth, height: content.height }
  const divider = {
    x: content.x + leftWidth,
    y: content.y,
    width: SPLIT_DIVIDER,
    height: content.height,
  }
  const right = {
    x: divider.x + SPLIT_DIVIDER,
    y: content.y,
    width: rightWidth,
    height: content.height,
  }
  return { content, left, right, divider }
}

/** an editor view's bounds inside its frame */
export function paneViewBounds(frame: Rect): Rect {
  return {
    x: frame.x + SPLIT_FRAME,
    y: frame.y + SPLIT_FRAME,
    width: Math.max(0, frame.width - SPLIT_FRAME * 2),
    height: Math.max(0, frame.height - SPLIT_FRAME * 2),
  }
}

/** the ratio that puts the divider's centre at window x `pointerX` */
export function ratioForPointer(content: Rect, pointerX: number): number {
  const usable = content.width - SPLIT_DIVIDER
  if (usable <= 0) return DEFAULT_SPLIT_RATIO
  return clampSplitRatio((pointerX - content.x - SPLIT_DIVIDER / 2) / usable, content.width)
}
