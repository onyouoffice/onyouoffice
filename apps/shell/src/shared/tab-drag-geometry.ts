/**
 * Pure geometry shared by the tab strip renderer (tear-off gesture, dock
 * insertion indicator) and the main process (native window-drag docking).
 * No Electron or DOM imports so both sides — and unit tests — can use it.
 */

/** rendered height of the shell's tab strip (apps/shell/src/renderer/src/tabbar.css) */
export const TAB_STRIP_HEIGHT = 40

/**
 * The strip's rendered height at an interface scale.
 *
 * The main process positions every editor view at `y = tabStripHeight()` so it
 * starts below the strip. When the strip is scaled but that number is not, a
 * 150% strip paints 20px down into the document — the exact clipping genoffice#1913
 * asks to avoid, and invisible until someone looks at the seam.
 */
export function tabStripHeight(scale = 1): number {
  return Math.round(TAB_STRIP_HEIGHT * scale)
}

/**
 * How far (px) the pointer must leave the strip's vertical band before a
 * drag-to-reorder becomes a tear-off. Chrome uses a similar dead zone so a
 * wobbly horizontal drag never accidentally detaches.
 */
export const TEAR_OFF_SLACK = 28

/**
 * Vertical tolerance (px) around the strip when a detached window is dragged
 * back over it: the cursor sits in the dragged window's title bar, so a few
 * pixels of forgiveness keep the target easy to hit.
 */
export const DOCK_BAND_SLACK = 8

/** Hover dwell (ms) over the strip before a natively dragged window docks. */
export const DOCK_DWELL_MS = 180

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/**
 * A client rect the OS has actually settled on: finite coordinates, positive
 * size. A minimized or mid-restore window can report a degenerate content
 * rect; applying one would blank the views it is meant to fit.
 */
export function isSettledRect(rect: Rect): boolean {
  return (
    Number.isFinite(rect.x) &&
    Number.isFinite(rect.y) &&
    Number.isFinite(rect.width) &&
    Number.isFinite(rect.height) &&
    rect.width > 0 &&
    rect.height > 0
  )
}

/** true when `y` is more than `slack` px outside the [top, bottom] band */
export function isBeyondBand(y: number, top: number, bottom: number, slack: number): boolean {
  return y < top - slack || y > bottom + slack
}

export function pointInRect(x: number, y: number, rect: Rect): boolean {
  return x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height
}

/**
 * The screen rectangle a detached window's cursor must hover to dock into
 * the shell: the tab strip at the top of the shell window's content area,
 * grown by `slack` above and below.
 */
export function dockBand(
  shellContentBounds: Rect,
  slack: number = DOCK_BAND_SLACK,
  scale = 1,
): Rect {
  return {
    x: shellContentBounds.x,
    y: shellContentBounds.y - slack,
    width: shellContentBounds.width,
    height: tabStripHeight(scale) + 2 * slack,
  }
}

export interface TabRect {
  left: number
  width: number
}

/**
 * Insertion slot for a tab dropped at horizontal position `x`, given the
 * strip's current tab rectangles in order. Slot 0 is Home (pinned), so the
 * result is clamped to [1, rects.length]: `x` left of a tab's midpoint means
 * "before it", past every midpoint means "append".
 */
export function insertionIndexForX(rects: readonly TabRect[], x: number): number {
  for (let i = 1; i < rects.length; i++) {
    if (x < rects[i].left + rects[i].width / 2) return i
  }
  return Math.max(1, rects.length)
}

/** which half of the shell's document area a point is over */
export type DocumentDropZone = 'left' | 'right'

/**
 * Tear-off released over the shell's document area: the dragged tab docks
 * back as a split half instead of staying a window. `shellContentBounds` is
 * the shell window's content rect on screen; `area` is the document area
 * inside it (window-relative: below the scaled tab strip, beside the chat
 * column and any right panel) — what the tab manager lays document views
 * into. Returns the half under the point, or null outside the area. The
 * whole area is a drop target; the right half is where the drop hint shows.
 */
export function documentDropZone(
  x: number,
  y: number,
  shellContentBounds: Rect,
  area: Rect,
): DocumentDropZone | null {
  if (!isSettledRect(shellContentBounds) || !isSettledRect(area)) return null
  const onScreen = {
    x: shellContentBounds.x + area.x,
    y: shellContentBounds.y + area.y,
    width: area.width,
    height: area.height,
  }
  if (!pointInRect(x, y, onScreen)) return null
  return x >= onScreen.x + onScreen.width / 2 ? 'right' : 'left'
}

/** Resolve the drop using the layout at the start of the drag. */
export function dropPair(
  tabs: readonly Pick<import('./tabs-api').TabSummary, 'id' | 'kind' | 'active' | 'split'>[],
  id: string,
  side: DocumentDropZone,
): [string, string] | null {
  const docs = tabs.filter((t) => t.kind !== 'home' && t.kind !== 'help')
  const dragged = docs.find((t) => t.id === id)
  if (!dragged) return null
  const active = docs.find((t) => t.active)
  const other = docs.filter((t) => t.id !== id)
  // Moving a member swaps the pair. A third tab replaces only the target pane.
  const keep = (dragged.split ?? side) === 'left' ? 'right' : 'left'
  const partner = active?.split
    ? other.find((t) => t.split === keep)
    : (other.find((t) => t.active) ?? docs[docs.indexOf(dragged) - 1] ?? other[0])
  if (!partner) return null
  return side === 'left' ? [id, partner.id] : [partner.id, id]
}
