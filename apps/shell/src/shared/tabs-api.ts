import type { SplitLayout } from './split-geometry'
import type { SideOpenRequest } from './split-side'

export type TabKind =
  'home' | 'docs' | 'sheets' | 'slides' | 'pdf' | 'markdown' | 'html' | 'whiteboard' | 'help'

/** a tab that holds a document — every kind except the Home screen and the in-app manual */
export type DocumentTabKind = Exclude<TabKind, 'home' | 'help'>

export function supportsAiDiscard(kind: TabKind): boolean {
  return kind === 'docs' || kind === 'sheets' || kind === 'slides'
}

/** one open tab in the top tab strip; Home is always id 'home' and not closable */
export interface TabSummary {
  id: string
  kind: TabKind
  title: string
  closable: boolean
  active: boolean
  /** Keep the live conversation on screen until its spreadsheet is ready. */
  preparingSheet?: boolean
  /** absolute path behind the tab; absent while the document is untitled */
  filePath?: string
  /** renderer released to free memory; reopens its file when shown */
  dormant?: boolean
  /** excluded from sleeping (tab context menu) */
  pinned?: boolean
  /** which half of the side-by-side split this tab is shown in */
  split?: 'left' | 'right'
  /** opened or created by Home's chat (its conversation id): its column comes back beside the tab */
  chat?: string
  /** Follow a file link back to its conversation without implying a new AI edit. */
  linkedChat?: string
  /** a chat tab whose file is a temporary one the user never saved to */
  scratch?: boolean
}

/**
 * One document open in an editor tab, as reported to the MCP `open_documents`
 * tool. Unlike `TabSummary` this excludes Home and chrome-free Present tabs (no
 * file, nothing an agent could read or close) and carries the unsaved-changes
 * state, which the shell resolves per family.
 */
export interface OpenDocumentTab {
  id: string
  kind: DocumentTabKind
  title: string
  filePath?: string
  active: boolean
  dirty: boolean
}

export interface TabsApi {
  list(): Promise<TabSummary[]>
  linkEdited(ids: string[], chat: string): Promise<void>
  reviewDirty(ids: string[]): Promise<string[]>
  reviewPreview(
    id: string,
    chat: string,
  ): Promise<import('@genoffice/ui/chat-column-bridge').ReviewPreview | null>
  reviewDiscard(id: string): Promise<boolean>
  reviewSave(id: string): Promise<void>
  activate(id: string): Promise<void>
  close(id: string): Promise<void>
  /**
   * pop up the native "all tabs" list menu at (x, y) in window CSS coordinates.
   * Native because the content area below the strip is a WebContentsView that
   * would cover any DOM dropdown rendered by the shell.
   */
  showMenu(x: number, y: number): Promise<void>
  /**
   * pop up the native "+" new-file menu (new doc/sheet/slides, open local
   * file) at (x, y) in window CSS coordinates. Native for the same reason
   * as showMenu.
   */
  showNewMenu(x: number, y: number): Promise<void>
  /**
   * pop up the native per-tab context menu (Open in New Window / Close) at
   * (x, y) in window CSS coordinates. Native for the same reason as showMenu.
   */
  showTabMenu(id: string, x: number, y: number): Promise<void>
  /** detach a document tab into its own window ("Open in New Window") */
  detach(id: string): Promise<void>
  /**
   * Tear a tab off mid-drag: the tab leaves the strip and its live view lands
   * in a new window placed so that (screenX, screenY) — the pointer — sits in
   * the window's title bar. The window is shown without taking focus so the
   * shell keeps receiving the held pointer's moves. False when the tab cannot
   * be torn off (Home, Present tabs, a tab mid close-prompt).
   */
  tearOff(id: string, screenX: number, screenY: number): Promise<boolean>
  /** move the torn-off window to follow the still-held pointer */
  dragTornWindow(screenX: number, screenY: number): void
  /**
   * the held pointer came back over the strip: put the torn-off tab back at
   * `index` (Home stays pinned at 0) and end the tear-off
   */
  dockTornWindow(index: number): Promise<void>
  /** the pointer was released: the torn-off window becomes a normal detached window */
  endTornDrag(): Promise<void>
  /**
   * A detached window is being dragged natively over the strip (or left it:
   * null). `x` is in window CSS coordinates; the strip draws an insertion
   * indicator there and answers with reportDockIndex.
   */
  onDockPreview(handler: (preview: { x: number } | null) => void): () => void
  /** the insertion slot the strip computed for the last dock preview */
  reportDockIndex(index: number): void
  /**
   * pop up the application menu (File / Edit / View …) at (x, y). Windows and
   * Linux hide the native menu bar under the tab strip; macOS keeps the
   * system menu bar and never shows the button.
   */
  showAppMenu(x: number, y: number): Promise<void>
  /**
   * pop up the native feedback menu (Email support / Report a problem on
   * GitHub) at (x, y). The main process builds both links; nothing is passed
   * from the renderer but the position.
   */
  showFeedbackMenu(x: number, y: number): Promise<void>
  /** move a tab to a new index in the strip; Home stays pinned at index 0 */
  reorder(id: string, toIndex: number): Promise<void>
  /** subscribe to tab list changes (open/close/activate/title updates); returns unsubscribe */
  onChanged(handler: (tabs: TabSummary[]) => void): () => void
  /**
   * fire-and-forget: a pointerdown landed on the shell chrome (tab strip).
   * Document tabs are sibling WebContentsViews that see neither the event nor
   * a focus change, so the shell relays it for them to dismiss popovers.
   */
  notifyChromePressed(): void
  /** the main-process broadcast that notifyChromePressed (and a window drag)
   * triggers; the shell's own popovers subscribe so a title-bar drag — which
   * produces no DOM event — still dismisses them */
  onChromePressed(handler: () => void): () => void
  /** subscribe to main process requesting inline rename of a tab */
  onStartRename?(handler: (id: string) => void): () => void
  /**
   * Split view geometry in window coordinates, or null while no split is on
   * screen. The shell paints the divider and the focused side's ring in the
   * gaps the main process leaves between the two editor views.
   */
  splitLayout(): Promise<SplitLayout | null>
  onSplitLayout(handler: (layout: SplitLayout | null) => void): () => void
  /**
   * fire-and-forget while dragging the divider: the left frame's share of the
   * width. `done` marks the end of the drag, when keyboard focus goes back to
   * the focused side (the press on the divider gave it to the shell chrome).
   */
  setSplitRatio(ratio: number, done?: boolean): void
  /**
   * The tab strip's split button: with no split on screen the active document
   * moves to the left half and the right half waits for a document (the
   * layout arrives with `empty: true`); pressed again, the split closes.
   */
  toggleSplit(): Promise<void>
  /**
   * Show two open documents side by side (`leftId` left, `rightId` right):
   * Home's chat reopening a past conversation's two documents. False when
   * either cannot be split (Home, a slide show, a closed tab).
   */
  splitPair?(leftId: string, rightId: string, focusLeft?: boolean): Promise<boolean>
  /** close the waiting right half; the document grows back to full width */
  closeEmptySide(): Promise<void>
  /**
   * Open a document on the right half, beside the waiting left side or the
   * active document (from Home: the document used last). Resolves true when
   * the two are shown side by side.
   */
  openBeside(request: SideOpenRequest): Promise<boolean>
  /**
   * fire-and-forget: the chat column's width (CSS px before the interface
   * scale), 0 when it is closed. The main process leaves that width free at
   * the window's left edge while a document tab is shown. `focus` hands
   * keyboard focus to the shell so the column's composer can take it.
   */
  setChatColumn(width: number, focus?: boolean): void
  /**
   * An editor's Chat ribbon button asked to open or close the chat column
   * (chat-column:toggle, forwarded by the main process); the shell toggles it.
   */
  onChatColumnToggle(handler: () => void): () => void
}

export const TABS_CHANNELS = {
  list: 'tabs:list',
  linkEdited: 'tabs:link-edited',
  reviewDirty: 'tabs:review-dirty',
  reviewPreview: 'tabs:review-preview',
  reviewSave: 'tabs:review-save',
  reviewDiscard: 'tabs:review-discard',
  activate: 'tabs:activate',
  close: 'tabs:close',
  showMenu: 'tabs:show-menu',
  showNewMenu: 'tabs:show-new-menu',
  showTabMenu: 'tabs:show-tab-menu',
  detach: 'tabs:detach',
  tearOff: 'tabs:tear-off',
  dragTornWindow: 'tabs:drag-torn-window',
  dockTornWindow: 'tabs:dock-torn-window',
  endTornDrag: 'tabs:end-torn-drag',
  dockPreview: 'tabs:dock-preview',
  dockIndex: 'tabs:dock-index',
  showAppMenu: 'tabs:show-app-menu',
  showFeedbackMenu: 'tabs:show-feedback-menu',
  reorder: 'tabs:reorder',
  changed: 'tabs:changed',
  chromePressed: 'tabs:chrome-pressed',
  startRename: 'tabs:start-rename',
  splitLayout: 'tabs:split-layout',
  splitLayoutChanged: 'tabs:split-layout-changed',
  setSplitRatio: 'tabs:set-split-ratio',
  toggleSplit: 'tabs:toggle-split',
  splitPair: 'tabs:split-pair',
  closeEmptySide: 'tabs:close-empty-side',
  openBeside: 'tabs:open-beside',
  setChatColumn: 'tabs:set-chat-column',
  chatColumnToggle: 'tabs:chat-column-toggle',
} as const
