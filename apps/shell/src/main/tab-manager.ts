import { PRODUCT_NAME } from '@genoffice/i18n'
import { WHITEBOARD_NAME } from '../../../whiteboard/src/shared/name'
import { basename, join } from 'node:path'
import { realpathSync } from 'node:fs'
import {
  createWhiteboardView,
  requestWhiteboardClose,
  whiteboardIsDirty,
} from '../../../whiteboard/src/main/whiteboard-main'
import { app, BrowserWindow, shell, WebContentsView } from 'electron'
import type { Rectangle, WebContents } from 'electron'

import {
  createDocsView,
  docsQueryDirty,
  markDocsNewBlank,
  queueDocsAiContent,
  queueDocsResultDoc,
  type ResultDoc,
  requestDocsClose,
  setActiveDocsResolver,
  teardownDocsRenderer,
} from '../../../docs/src/main/docs-main'
import type { AiDocContent } from '../../../docs/src/shared/ipc'
import {
  createMarkdownView,
  markdownIsDirty,
  requestMarkdownClose,
} from '../../../markdown/src/main/markdown-main'
import {
  createHtmlPresentView,
  createHtmlView,
  htmlIsDirty,
  requestHtmlClose,
} from '../../../html/src/main/html-main'
import {
  createPdfView,
  clearPdfDirty,
  pdfIsDirty,
  requestPdfClose,
} from '../../../pdf/src/main/pdf-main'
import {
  createSheetsView,
  nudgeQueuedWorkbook,
  queueWorkbookForView,
  requestSheetsClose,
  setActiveSheetsWebContents,
  setSheetsNewBlank,
  sheetsPendingEditCount,
} from '../../../sheets/src/main/sheets-main'
import {
  createSlidesView,
  requestSlidesClose,
  setActiveSlidesWebContents,
  slidesIsDirty,
} from '../../../slides/src/main/slides-main'
import { rendererUrl, safeExternalUrl } from '@genoffice/electron-utils'
import type { DocumentTabKind, OpenDocumentTab, TabKind, TabSummary } from '../shared/tabs-api'
import {
  documentDropZone,
  isSettledRect,
  tabStripHeight,
  type DocumentDropZone,
} from '../shared/tab-drag-geometry'
import { TAB_DRAG_SPLIT_ENABLED } from '@genoffice/ui/features'
import { agentPanelInset } from '../shared/agent-panel-api'
import { themeEditorView } from './editor-view-background'
import { AI_SET_HOSTED_CHANNEL } from '../shared/chat-column-api'
import { CHAT_COLUMN_BRIDGE_CHANNELS } from '@genoffice/ui/chat-column-bridge'
import {
  CHAT_COLUMN_DEFAULT_WIDTH,
  chatColumnInset,
  clampChatColumnWidth,
  documentArea,
  hostedChanges,
} from '../shared/chat-column-layout'
import {
  clampSplitRatio,
  DEFAULT_SPLIT_RATIO,
  paneViewBounds,
  splitFrames,
  type SplitLayout,
  type SplitSide,
} from '../shared/split-geometry'
import { mostRecentlyActive } from './whiteboard-insert'
import { fileTitle } from './app-routing'

import {
  DEFAULT_IDLE_MS,
  defaultMaxLiveTabs,
  MEMORY_BUDGET_SHARE,
  pickTabsToSleep,
  SLEEP_SWEEP_INTERVAL_MS,
  type SleepPolicy,
} from './tab-hibernation'

/** a tab lifted out of the strip with its live view: what "Open in New Window",
 *  tear-off and dock hand back and forth between the shell and a detached window */
export interface DetachedTab {
  view: WebContentsView
  kind: TabKind
  title: string
  filePath?: string
}

interface TabRecord {
  id: string
  kind: TabKind
  /** null for the Home tab — it's rendered by the shell window's own webContents */
  view: WebContentsView | null
  title: string
  filePath?: string
  /** chrome-free Present tab: no file, no editor menu or save/export targets */
  present?: boolean
  /** when the tab last became or stopped being the active one */
  lastActiveAt: number
  /** never put to sleep (tab context menu) */
  pinned?: boolean
  /** opened or created by Home's chat (its id, '' when unknown): the column comes back beside it */
  chat?: string
  /** Follow a file link back to its conversation without implying a new AI edit. */
  linkedChat?: string
  /** renderer destroyed to free memory; `view` is null until the tab is shown again */
  dormant?: boolean
}

const HOME_ID = 'home'

/** two tabs shown side by side; the focused side is always the active tab */
interface SplitPair {
  leftId: string
  rightId: string
}

/**
 * Owns every open tab (Home + docs + sheets) inside the shell's single
 * BrowserWindow. Docs/sheets tabs are WebContentsView children of that
 * window; only the active one is visible at a time. Home has no view of its
 * own — hiding every other tab reveals the shell window's own content.
 *
 * Split view is the one exception: two document tabs share the content area,
 * and the side that has keyboard focus is the active tab, so the app menu,
 * shortcuts and every "active tab" query follow focus without knowing about
 * the split. Activating a tab outside the pair shows it alone; activating
 * either member brings the pair back.
 */
export class TabManager {
  private readonly tabs: TabRecord[] = [
    { id: HOME_ID, kind: 'home', view: null, title: PRODUCT_NAME, lastActiveAt: Date.now() },
  ]
  private activeId: string = HOME_ID
  private nextId = 1
  /** tab whose page entered HTML fullscreen (e.g. slides slideshow) — its view covers the tab strip */
  private htmlFullScreenId: string | null = null
  /** webContents ids whose view must cover the tab strip without HTML fullscreen
   *  (slides show: the window snaps via simpleFullScreen and asks for the bleed
   *  over IPC, since requestFullscreen would animate the native transition) */
  private readonly bleedWcIds = new Set<number>()
  /** tabs mid unsaved-changes prompt, so a second close click doesn't stack dialogs */
  private readonly closingIds = new Set<string>()
  private closedListener: ((tab: { kind: TabKind; filePath: string }) => void) | null = null
  /** views whose HTML-fullscreen listeners are installed: a view that leaves
   *  for a detached window and docks back must not get a second pair */
  private readonly fullScreenTracked = new WeakSet<WebContentsView>()
  /** Sheets renderer mounted ahead of the next open: parsing its bundle and
   *  booting Univer is the bulk of a workbook's open time, and the shell hands
   *  the path over after mount anyway. */
  private spareSheetsView: WebContentsView | null = null
  private spareSheetsAttached = false
  private spareSheetsTimer: ReturnType<typeof setTimeout> | null = null
  /** the side-by-side pair, if any; kept for the session only */
  private split: SplitPair | null = null
  /**
   * The split button was pressed: `leftId` sits in the left frame and the
   * right frame is left uncovered for the shell's picker. The next new tab
   * (or the tab an "open to the side" request activates) fills it.
   */
  private emptySide: { leftId: string } | null = null
  /** "open to the side" requests in flight: an existing tab they activate fills the empty side too */
  private sideAdoption = 0
  /** the empty side was already on screen (the picker) when the first request in flight began */
  private sideKeepEmpty = false
  /** docking a torn-off tab as a split half (TAB_DRAG_SPLIT_ENABLED); a field so tests can switch it */
  tabDragSplit = TAB_DRAG_SPLIT_ENABLED
  /** the tear-off drop hint opened the empty right half; it closes it again */
  private dropHintOpened = false
  /** a torn-off tab hovers the right half while it is empty: the picker shows the drop styling */
  private dropHintHover = false
  /** tabs that have been the active tab at least once; a tab activated for the first time is new */
  private readonly everActive = new WeakSet<TabRecord>()
  /** left frame's share of the split; survives closing and reopening a split this session */
  private splitRatio = DEFAULT_SPLIT_RATIO
  /** last layout handed to onSplitLayout, so resizes that change nothing send nothing */
  private lastSplitLayoutKey = 'null'
  private lastSplitLayout: SplitLayout | null = null
  /** the agent side panel is open: document views leave its width free */
  private agentPanelOpen = false
  /**
   * The chat column's width (CSS px before the interface scale), 0 while it is
   * closed. It sits at the window's left edge beside document tabs; on Home
   * the shell shows the same conversation itself, so nothing is reserved.
   */
  private chatColumnWidth = 0
  /** The shell supplies the real workbook-ready signal and the OS motion preference. */
  sheetHandoff?: { ready: (wcId: number) => Promise<void>; motion: () => boolean }
  private preparingSheet: { view: WebContentsView } | null = null
  private leavingSheet: { view: WebContentsView; finish: () => void } | null = null
  /** editor webContents last told they are hosted by the chat column (ai:set-hosted true) */
  private readonly hostedWcs = new Map<number, WebContents>()
  /** webContents whose load and `destroyed` listeners for hosting are installed */
  private readonly hostedTracked = new WeakSet<WebContents>()
  /**
   * editor webContents with a chat instruction queued or running: hosted
   * whether or not the column is beside them, so the editor's own panel never
   * shows the chat's instruction as if the user had typed it
   */
  private readonly chatRunWcIds = new Set<number>()
  /** a path the user never saved to (a new workbook's temp backing file); set by the shell */
  isScratchPath: (path: string) => boolean = () => false

  constructor(
    private readonly shellWindow: BrowserWindow,
    private readonly onChanged: () => void,
    private readonly applyMenuFor: (kind: TabKind) => void,
    /** localized placeholder title for a tab that has no file yet */
    private readonly untitledTitleFor?: (kind: TabKind) => string,
    /**
     * The live interface scale (genoffice#1913). A getter rather than a value so a change
     * made from the View menu reaches the next layout without rebuilding this.
     */
    private readonly uiScale: () => number = () => 1,
    /** where the shell renderer learns the divider and focus-ring geometry (null: no split on screen) */
    private readonly onSplitLayout?: (layout: SplitLayout | null) => void,
  ) {
    // Layout once synchronously for macOS/Windows (bounds are already correct),
    // then once more on the next tick. On Linux/X11, `resize` fires before the
    // window manager applies the new size, so getContentBounds() is still the
    // pre-maximize size inside the handler and a follow-up layout is required.
    // See https://github.com/genspark-ai/genoffice/issues/15
    shellWindow.on('resize', () => {
      this.layout()
      setImmediate(() => this.layout())
    })
    // Windows fires `restore` when a minimized window comes back from the taskbar,
    // sometimes before the client bounds have settled — the same stale-geometry
    // race as Linux/X11 maximize (issue #15). Reconcile synchronously (the bounds
    // are usually already right) and once more on the next tick. Bounded: exactly
    // two layout passes per restore, no polling, no recurring timers.
    shellWindow.on('restore', () => {
      this.reconcileAfterWindowRestore()
      setImmediate(() => this.reconcileAfterWindowRestore())
    })
    shellWindow.on('closed', () => {
      this.preparingSheet = null
      this.leavingSheet?.finish()
      // Electron leaves child WebContentsView renderers alive after the window closes.
      this.discardSpareSheetsView()
      for (const tab of this.tabs) {
        const view = tab.view
        tab.view = null
        if (view) destroyView(tab.kind, view)
      }
    })
  }

  private scheduleSpareSheetsView(delayMs: number): void {
    if (process.env.GENOFFICE_NO_SPARE_VIEW || this.spareSheetsTimer || this.spareSheetsView) return
    if (this.tabs.find((t) => t.id === this.activeId)?.kind !== 'sheets') return
    this.spareSheetsTimer = setTimeout(() => {
      this.spareSheetsTimer = null
      if (this.spareSheetsView || this.shellWindow.isDestroyed()) return
      const active = this.tabs.find((t) => t.id === this.activeId)
      if (active?.kind !== 'sheets') return
      const view = themeEditorView(createSheetsView({ includeAiHandlers: false }))
      // registering the session made the spare the menu-action target
      setActiveSheetsWebContents(active.view?.webContents ?? null)
      // A view attached while its first page is still loading takes the
      // window's keyboard focus when that page commits, hidden or not: the
      // spare cut off the IME composition being typed into the active sheet
      // and swallowed the keys after it. Attach it once the page has loaded;
      // a spare handed out before then is attached by openSheetsTab.
      view.webContents.once('did-finish-load', () => {
        if (this.spareSheetsView !== view || this.shellWindow.isDestroyed()) return
        this.shellWindow.contentView.addChildView(view)
        view.setVisible(false)
        // the window may be minimized or mid-restore when the spare attaches; a
        // degenerate rect would leave the spare zero-sized until its next layout
        const bounds = this.contentBounds()
        if (isSettledRect(bounds)) view.setBounds(bounds)
        this.spareSheetsAttached = true
      })
      view.webContents.once('render-process-gone', () => {
        if (this.spareSheetsView !== view) return
        this.spareSheetsView = null
        this.spareSheetsAttached = false
        view.webContents.close()
      })
      this.spareSheetsView = view
    }, delayMs)
  }

  /** the spare, if any, and whether it is already a child of the window */
  private takeSpareSheetsView(): { view: WebContentsView; attached: boolean } | null {
    const view = this.spareSheetsView
    const attached = this.spareSheetsAttached
    this.spareSheetsView = null
    this.spareSheetsAttached = false
    return view && !view.webContents.isDestroyed() ? { view, attached } : null
  }

  private discardSpareSheetsView(): void {
    if (this.spareSheetsTimer) clearTimeout(this.spareSheetsTimer)
    this.spareSheetsTimer = null
    const spare = this.takeSpareSheetsView()
    if (!spare) return
    if (spare.attached && !this.shellWindow.isDestroyed()) {
      this.shellWindow.contentView.removeChildView(spare.view)
    }
    destroyView('sheets', spare.view)
  }

  private untitled(kind: TabKind, fallback: string): string {
    return this.untitledTitleFor?.(kind) ?? fallback
  }

  /** Reserve the chat even if it is still moving from Home into its column. */
  hasRoomForChatPair(): boolean {
    const { width } = this.shellWindow.getContentBounds()
    const scale = this.uiScale()
    const right = this.agentPanelOpen ? agentPanelInset(width, scale) : 0
    const left = chatColumnInset(
      width,
      this.chatColumnWidth || CHAT_COLUMN_DEFAULT_WIDTH,
      right,
      scale,
    )
    return width - left - right >= 1160 * scale
  }

  private contentBounds(): Rectangle {
    const { width, height } = this.shellWindow.getContentBounds()
    if (this.htmlFullScreenId !== null && this.htmlFullScreenId === this.activeId) {
      return { x: 0, y: 0, width, height }
    }
    const active = this.tabs.find((t) => t.id === this.activeId)
    if (active?.view && this.bleedWcIds.has(active.view.webContents.id)) {
      return { x: 0, y: 0, width, height }
    }
    // The strip is `zoom`ed by the interface scale, so its rendered height
    // grows with it — positioning the view at the unscaled constant would paint
    // the document underneath a taller tab strip.
    const scale = this.uiScale()
    const strip = tabStripHeight(scale)
    const right = this.agentPanelOpen ? agentPanelInset(width, scale) : 0
    const left = this.chatColumnBeside()
      ? chatColumnInset(width, this.chatColumnWidth, right, scale)
      : 0
    return documentArea({ width, height }, strip, left, right)
  }

  /**
   * The chat column is open beside the documents and this editor view is one of the
   * documents on screen next to it (the dictation shortcut moves to the column's composer).
   */
  chatColumnBesideView(webContentsId: number): boolean {
    if (!this.chatColumnBeside()) return false
    const pair = this.visibleSplit()
    const active = this.tabs.find((t) => t.id === this.activeId)
    const shown = pair ? [pair.left, pair.right] : active ? [active] : []
    return shown.some((t) => t.view?.webContents.id === webContentsId)
  }

  /** the chat column is open and a document (not Home) is on screen beside it */
  private chatColumnBeside(): boolean {
    if (this.chatColumnWidth <= 0) return false
    const active = this.tabs.find((t) => t.id === this.activeId)
    return !!active && active.kind !== 'home'
  }

  /**
   * Whether this editor view shows its Chat ribbon button: every document tab
   * does except the right half of a split, so a split shows one button, in the
   * half next to the chat column.
   */
  chatButtonShown(webContentsId: number): boolean {
    const right = this.split ? this.tabs.find((t) => t.id === this.split!.rightId) : undefined
    return right?.view?.webContents.id !== webContentsId
  }

  /** the view whose Chat button is hidden as the right half of a split, as last pushed */
  private chatButtonHiddenWc: WebContents | null = null

  /**
   * Push chat-column:state to the views whose Chat button visibility changed
   * (a split made, closed or rearranged). Runs after every layout.
   */
  private syncChatButtons(): void {
    const right = this.split ? this.tabs.find((t) => t.id === this.split!.rightId) : undefined
    const wc = right?.view?.webContents
    const next = wc && !wc.isDestroyed() ? wc : null
    const prev = this.chatButtonHiddenWc
    if (next === prev) return
    this.chatButtonHiddenWc = next
    const open = this.chatColumnOpen()
    // the former right half shows its button again, unless it left the strip (it heard null)
    if (prev && !prev.isDestroyed() && this.tabIdForWebContents(prev.id) !== undefined)
      prev.send(CHAT_COLUMN_BRIDGE_CHANNELS.state, open, true)
    next?.send(CHAT_COLUMN_BRIDGE_CHANNELS.state, open, false)
  }

  /** tell a document tab's editor the chat column's state and whether it shows its Chat button */
  private pushChatColumnState(wc: WebContents): void {
    if (wc.isDestroyed()) return
    wc.send(CHAT_COLUMN_BRIDGE_CHANNELS.state, this.chatColumnOpen(), this.chatButtonShown(wc.id))
  }

  /** the shell's chat column is open (it may still be out of sight while Home is active) */
  chatColumnOpen(): boolean {
    return this.chatColumnWidth > 0
  }

  /** the live webContents of every document tab (not Home), for state pushes like chat-column:state */
  documentWebContents(): WebContents[] {
    const out: WebContents[] = []
    for (const tab of this.tabs) {
      const wc = tab.view?.webContents
      if (wc && tab.kind !== 'home' && !wc.isDestroyed()) out.push(wc)
    }
    return out
  }

  /**
   * Reserve (or release, at 0) the chat column's width at the window's left
   * edge. `width` is CSS px before the interface scale, like the column's own.
   */
  setChatColumnWidth(width: number): void {
    const next = Number.isFinite(width) && width > 0 ? clampChatColumnWidth(width) : 0
    if (next === this.chatColumnWidth) return
    this.chatColumnWidth = next
    this.layout()
  }

  /**
   * Tell the editors on screen beside the chat column that the column hosts
   * their AI (they hide their own panel), and the ones that left it that it
   * no longer does. Runs after every layout, so tab switches, splits, closes,
   * detaches and revived views are all covered by one diff.
   */
  private syncHosted(): void {
    const next = new Map<number, WebContents>()
    const hostable = (tab: TabRecord): WebContents | undefined => {
      const wc = tab.view?.webContents
      if (!wc || tab.kind === 'home' || tab.kind === 'help' || tab.present) return undefined
      return wc.isDestroyed() ? undefined : wc
    }
    if (this.chatColumnBeside()) {
      const active = this.tabs.find((t) => t.id === this.activeId)
      const pair = this.visibleSplit()
      const shown = pair ? [pair.left, pair.right] : active ? [active] : []
      for (const tab of shown) {
        const wc = hostable(tab)
        if (wc) next.set(wc.id, wc)
      }
    }
    for (const tab of this.tabs) {
      const wc = hostable(tab)
      if (wc && this.chatRunWcIds.has(wc.id)) next.set(wc.id, wc)
    }
    const { host, release } = hostedChanges(this.hostedWcs.keys(), next.keys())
    for (const id of release) {
      const wc = this.hostedWcs.get(id)
      this.hostedWcs.delete(id)
      if (wc && !wc.isDestroyed()) wc.send(AI_SET_HOSTED_CHANNEL, false)
    }
    for (const id of host) {
      const wc = next.get(id)!
      this.hostedWcs.set(id, wc)
      wc.send(AI_SET_HOSTED_CHANNEL, true)
      if (!this.hostedTracked.has(wc)) {
        this.hostedTracked.add(wc)
        // a renderer that was still loading (a new tab at hand-off) or that
        // reloads keeps its webContents id but starts over without the
        // message: tell it again after every load while it is beside the column
        wc.on('did-finish-load', () => {
          if (this.hostedWcs.get(id) === wc && !wc.isDestroyed())
            wc.send(AI_SET_HOSTED_CHANNEL, true)
        })
        wc.once('destroyed', () => {
          if (this.hostedWcs.get(id) === wc) this.hostedWcs.delete(id)
        })
      }
    }
  }

  linkChatDocument(id: string, chatId: string): void {
    const tab = this.tabs.find((t) => t.id === id)
    if (!tab || tab.kind === 'home' || tab.linkedChat === chatId) return
    tab.linkedChat = chatId.slice(0, 200)
    this.onChanged()
  }

  /** Mark a tab as opened by Home's chat `chatId` (TabSummary.chat). */
  markChatTab(id: string, chatId: string, provisionalTitle?: string): void {
    const tab = this.tabs.find((t) => t.id === id)
    if (!tab || tab.kind === 'home' || tab.chat === chatId) return
    if (provisionalTitle && !tab.filePath) tab.title = provisionalTitle
    tab.chat = chatId.slice(0, 200)
    this.onChanged()
  }

  /**
   * The chat has an instruction queued or running in this editor view (`on`),
   * or no longer (`off`): while it does, the view is hosted wherever it is.
   */
  setChatRun(webContentsId: number, on: boolean): void {
    if (on === this.chatRunWcIds.has(webContentsId)) return
    if (on) this.chatRunWcIds.add(webContentsId)
    else this.chatRunWcIds.delete(webContentsId)
    this.syncHosted()
  }

  /** Reserve (or release) the agent panel's width at the window's right edge. */
  setAgentPanelOpen(open: boolean): void {
    if (this.agentPanelOpen === open) return
    this.agentPanelOpen = open
    this.layout()
  }

  /** Grow/restore a tab view over the tab strip on request (slides show fullscreen) */
  setContentBleed(wc: WebContents, on: boolean): void {
    if (on) this.bleedWcIds.add(wc.id)
    else this.bleedWcIds.delete(wc.id)
    // a slide show covers the whole window: it leaves the split, showing its tab alone
    const id = this.tabIdForWebContents(wc.id)
    if (on && id !== undefined && this.splitSideOf(id)) this.exitSplit(id)
    if (on && id !== undefined) this.dropEmptySide(id)
    this.layout()
  }

  /**
   * When a tab's page enters HTML fullscreen (the slides slideshow calls requestFullscreen),
   * grow its view over the tab strip so nothing of the shell chrome shows;
   * restore the normal bounds on leave.
   */
  private trackHtmlFullScreen(view: WebContentsView): void {
    if (this.fullScreenTracked.has(view)) return
    this.fullScreenTracked.add(view)
    // resolved at event time: the same view gets a fresh id every time it docks
    const currentId = () => this.tabs.find((t) => t.view === view)?.id
    view.webContents.on('enter-html-full-screen', () => {
      const id = currentId()
      if (id === undefined) return
      this.htmlFullScreenId = id
      // fullscreen is the whole window: the split ends and this tab is shown alone
      if (this.splitSideOf(id)) this.exitSplit(id)
      this.dropEmptySide(id)
      this.layout()
    })
    // a click into the other half of a split moves focus there; it becomes the active tab
    view.webContents.on('focus', () => this.splitSideFocused(currentId()))
    view.webContents.on('leave-html-full-screen', () => {
      const id = currentId()
      if (id !== undefined && this.htmlFullScreenId === id) this.htmlFullScreenId = null
      this.layout()
    })
  }

  /** re-fit the active tab's view (both views of a split on screen) after a window resize */
  layout(): void {
    // Deferred resize layouts can land after the shell window was closed.
    if (this.shellWindow.isDestroyed()) return
    this.layoutViews()
    this.syncHosted()
    this.syncChatButtons()
  }

  private layoutViews(): void {
    const bounds = this.contentBounds()
    // A minimized or mid-restore window can report a degenerate client rect;
    // applying it would shrink the active view to nothing — the white screen
    // after a Windows taskbar restore. Keep the last good layout instead.
    if (!isSettledRect(bounds)) return
    const anchor = this.visibleEmptySide()
    if (anchor) {
      // the document keeps the left frame; the right frame stays uncovered for the picker
      const frames = splitFrames(bounds, this.splitRatio)
      const paneBounds = paneViewBounds(frames.left)
      if (isSettledRect(paneBounds)) anchor.view!.setBounds(paneBounds)
      this.publishSplitLayout({
        ...frames,
        focused: 'right',
        empty: true,
        ...(this.dropHintHover ? { dropping: true as const } : {}),
      })
      return
    }
    const pair = this.visibleSplit()
    if (!pair) {
      this.publishSplitLayout(null)
      const active = this.tabs.find((t) => t.id === this.activeId)
      if (active?.view) {
        const waiting = active.view === this.preparingSheet?.view
        active.view.setBounds(waiting ? this.parkedSheet(bounds) : bounds)
      }
      return
    }
    const frames = splitFrames(bounds, this.splitRatio)
    for (const [tab, frame] of [
      [pair.left, frames.left],
      [pair.right, frames.right],
    ] as const) {
      const paneBounds = paneViewBounds(frame)
      if (isSettledRect(paneBounds)) tab.view!.setBounds(paneBounds)
    }
    this.publishSplitLayout({
      ...frames,
      focused: pair.left.id === this.activeId ? 'left' : 'right',
    })
  }

  /** Keep the grid at its final size for the entire move. Only its x changes. */
  private parkedSheet(bounds: Rectangle): Rectangle {
    return { ...bounds, x: this.shellWindow.getContentBounds().width }
  }

  private prepareSheet(view: WebContentsView): void {
    const handoff = this.sheetHandoff
    if (!handoff) return
    // A reopened tab can reuse the very same view before the first wait resolves.
    const request = { view }
    this.preparingSheet = request
    view.setBounds(this.parkedSheet(this.contentBounds()))
    const reveal = (): void => {
      if (this.preparingSheet !== request || this.shellWindow.isDestroyed()) return
      this.preparingSheet = null
      if (view.webContents.isDestroyed() || this.visibleSplit() || this.emptySide) {
        this.onChanged()
        return
      }
      const bounds = this.contentBounds()
      if (isSettledRect(bounds)) {
        if (handoff.motion()) {
          // Chromium can skip painting a completely clipped view until the
          // native animation ends. Allow one pixel into the window only once
          // the workbook is ready, so its first frame moves with the pane.
          const edge = this.parkedSheet(bounds)
          view.setBounds({ ...edge, x: edge.x - 1 })
          view.setBounds(bounds, { animate: { duration: 260, easing: 'ease-out' } })
        } else {
          view.setBounds(bounds)
        }
      }
      this.onChanged()
    }
    // Let a load failure surface in the editor, too. Navigation cancels the reveal.
    void handoff.ready(view.webContents.id).then(reveal, reveal)
  }

  private slideSheetAway(view: WebContentsView, dispose?: () => void): boolean {
    if (!this.sheetHandoff?.motion() || view.webContents.isDestroyed()) return false
    const bounds = view.getBounds()
    if (!isSettledRect(bounds) || bounds.x >= this.shellWindow.getContentBounds().width)
      return false
    const duration = 210
    const finish = (): void => {
      clearTimeout(timer)
      this.leavingSheet = null
      if (!view.webContents.isDestroyed()) view.setVisible(false)
      dispose?.()
    }
    const timer = setTimeout(finish, duration + 32)
    this.leavingSheet = { view, finish }
    view.setBounds(this.parkedSheet(bounds), { animate: { duration, easing: 'ease-in-out' } })
    return true
  }

  /** show exactly the active tab, or both members of its split, and fit them */
  private showActive(): void {
    const pair = this.visibleSplit()
    for (const t of this.tabs) {
      if (t.view === this.leavingSheet?.view) continue
      t.view?.setVisible(
        t.id === this.activeId || (!!pair && (t === pair.left || t === pair.right)),
      )
    }
    this.layout()
  }

  private publishSplitLayout(layout: SplitLayout | null): void {
    const key = JSON.stringify(layout)
    if (key === this.lastSplitLayoutKey) return
    this.lastSplitLayoutKey = key
    this.lastSplitLayout = layout
    this.onSplitLayout?.(layout)
  }

  /** the split geometry last published (the shell renderer pulls it on load) */
  splitLayout(): SplitLayout | null {
    return this.lastSplitLayout
  }

  /** the split pair, when the active tab is one of its members and both have a renderer */
  private visibleSplit(): { left: TabRecord; right: TabRecord } | null {
    const split = this.split
    if (!split || (this.activeId !== split.leftId && this.activeId !== split.rightId)) return null
    const left = this.tabs.find((t) => t.id === split.leftId)
    const right = this.tabs.find((t) => t.id === split.rightId)
    return left?.view && right?.view ? { left, right } : null
  }

  /** the left tab of the empty side, when it is the active tab and has a renderer */
  private visibleEmptySide(): TabRecord | null {
    const side = this.emptySide
    if (!side || this.activeId !== side.leftId) return null
    const left = this.tabs.find((t) => t.id === side.leftId)
    return left?.view ? left : null
  }

  /** forget the empty side when `id` is its left tab (closed, detached, fullscreen) */
  private dropEmptySide(id: string): void {
    if (this.emptySide?.leftId === id) this.emptySide = null
  }

  private splitSideOf(id: string): SplitSide | undefined {
    if (this.split?.leftId === id) return 'left'
    if (this.split?.rightId === id) return 'right'
    return undefined
  }

  /** the other member of the split `id` belongs to */
  private splitPartnerOf(id: string): string | undefined {
    const side = this.splitSideOf(id)
    if (!side) return undefined
    return side === 'left' ? this.split!.rightId : this.split!.leftId
  }

  /** a tab that can take one half of a split: any tab with (or able to rebuild) a renderer except Home */
  private splittable(tab: TabRecord | undefined): tab is TabRecord {
    return (
      !!tab &&
      tab.kind !== 'home' &&
      (!!tab.view || !!tab.dormant) &&
      !this.closingIds.has(tab.id) &&
      this.htmlFullScreenId !== tab.id &&
      !(tab.view && this.bleedWcIds.has(tab.view.webContents.id))
    )
  }

  /** the tab that goes on the left when `id` is split to the right: the active tab, else the most recent one */
  private leftPartnerFor(id: string): TabRecord | undefined {
    const target = this.tabs.find((t) => t.id === id)
    if (!this.splittable(target) || this.splitSideOf(id)) return undefined
    const active = this.tabs.find((t) => t.id === this.activeId)
    if (active && active.id !== id && this.splittable(active)) return active
    return this.tabs
      .filter((t) => t.id !== id && this.splittable(t))
      .sort((a, b) => b.lastActiveAt - a.lastActiveAt)[0]
  }

  /** whether "Split right" is offered for this tab */
  canSplitRight(id: string): boolean {
    return this.leftPartnerFor(id) !== undefined
  }

  /** whether this tab is one half of the split ("Close split" is offered) */
  isInSplit(id: string): boolean {
    return this.splitSideOf(id) !== undefined
  }

  /**
   * Show `id` on the right half of the content area, beside the active tab (or,
   * when `id` is the active tab, beside the tab used most recently before it).
   * Focus moves to the right side. Replaces any earlier split.
   */
  splitRight(id: string): boolean {
    const left = this.leftPartnerFor(id)
    const right = this.tabs.find((t) => t.id === id)
    if (!left || !right) return false
    if (left.dormant) this.reviveTab(left)
    if (right.dormant) this.reviveTab(right)
    if (!left.view || !right.view) return false
    this.emptySide = null
    this.split = { leftId: left.id, rightId: right.id }
    this.activateTab(right.id)
    return true
  }

  /** end the split; the focused side stays on screen alone */
  closeSplit(): void {
    this.exitSplit(this.activeId)
  }

  /**
   * Show `leftId` on the left half and `rightId` on the right, focused on the
   * right. Both must be document tabs (or the manual) that can be shown; the
   * reusable entry point for "open these two side by side".
   */
  splitPair(leftId: string, rightId: string, focusLeft = false): boolean {
    if (leftId === rightId) return false
    const left = this.tabs.find((t) => t.id === leftId)
    const right = this.tabs.find((t) => t.id === rightId)
    if (!this.splittable(left) || !this.splittable(right) || left.present || right.present)
      return false
    if (left.dormant) this.reviveTab(left)
    if (right.dormant) this.reviveTab(right)
    if (!left.view || !right.view) return false
    this.emptySide = null
    this.split = { leftId, rightId }
    this.activateTab(focusLeft ? leftId : rightId)
    return true
  }

  /**
   * The split button: the active document moves to the left half and the
   * right half is left empty for the shell's picker (keyboard focus goes to
   * the shell so the picker can take it). False when the active tab cannot be
   * split (Home, a slide show, a tab mid-close).
   */
  openEmptySide(): boolean {
    const active = this.tabs.find((t) => t.id === this.activeId)
    if (!this.splittable(active) || active.present) return false
    this.split = null
    this.emptySide = { leftId: active.id }
    this.showActive()
    if (!this.shellWindow.isDestroyed() && this.shellWindow.isFocused())
      this.shellWindow.webContents.focus()
    this.onChanged()
    return true
  }

  /** close the empty right half; the left document grows back to full width */
  closeEmptySide(): void {
    if (!this.emptySide) return
    const shown = this.visibleEmptySide() !== null
    this.emptySide = null
    if (!shown) return
    this.layout()
    this.focusActiveView()
    this.onChanged()
  }

  /** whether the right half is waiting for a document */
  hasEmptySide(): boolean {
    return this.visibleEmptySide() !== null
  }

  /**
   * The split button's toggle: an empty side closes, a split on screen closes,
   * anything else opens an empty side beside the active document.
   */
  toggleSplitView(): void {
    if (this.visibleEmptySide()) this.closeEmptySide()
    else if (this.visibleSplit()) this.closeSplit()
    else this.openEmptySide()
  }

  /**
   * The tab an "open to the side" request goes beside: the empty side's left
   * tab, else the active document, else (from Home) the document used last.
   */
  sideAnchorId(): string | undefined {
    if (this.emptySide && this.tabs.some((t) => t.id === this.emptySide!.leftId))
      return this.emptySide.leftId
    const ok = (t: TabRecord | undefined): t is TabRecord =>
      this.splittable(t) && !t.present && t.kind !== 'help'
    const active = this.tabs.find((t) => t.id === this.activeId)
    if (ok(active)) return active.id
    return this.tabs.filter(ok).sort((a, b) => b.lastActiveAt - a.lastActiveAt)[0]?.id
  }

  /** the active tab's id when it can take half of a split */
  activeSplittableId(): string | undefined {
    const active = this.tabs.find((t) => t.id === this.activeId)
    return this.splittable(active) && !active.present ? active.id : undefined
  }

  /**
   * The tab a torn-off tab docks beside: the left tab of the empty side or of
   * the split on screen, else the active document. Not Home, the manual or a
   * slide show — with one of those on screen a drop stays a window.
   */
  private tabDropAnchorId(): string | undefined {
    const ok = (t: TabRecord | undefined): t is TabRecord =>
      this.splittable(t) && !t.present && t.kind !== 'help'
    const empty = this.visibleEmptySide()
    if (empty) return ok(empty) ? empty.id : undefined
    const pair = this.visibleSplit()
    if (pair) return ok(pair.left) ? pair.left.id : undefined
    const active = this.tabs.find((t) => t.id === this.activeId)
    return ok(active) ? active.id : undefined
  }

  /**
   * Where a torn-off tab released at screen point (x, y) docks as a split
   * half: beside `anchorId`, with the half of the document area under the
   * point. Null outside the document area, with no document on screen to go
   * beside, or while the window is hidden or minimized.
   */
  tabDropTargetAt(x: number, y: number): { anchorId: string; zone: DocumentDropZone } | null {
    if (!this.tabDragSplit) return null
    const win = this.shellWindow
    if (win.isDestroyed() || !win.isVisible() || win.isMinimized()) return null
    const anchorId = this.tabDropAnchorId()
    if (!anchorId) return null
    const zone = documentDropZone(x, y, win.getContentBounds(), this.contentBounds())
    return zone ? { anchorId, zone } : null
  }

  /**
   * A torn-off tab is steered to `point` (null: the drag ended). Over the
   * right half of the document area the right half opens empty as the drop
   * target (an empty side already on screen just shows the drop styling);
   * off it, a half this hint opened closes again. A split already on screen
   * shows no hint: opening an empty side would end it.
   */
  tabDropHint(point: { x: number; y: number } | null): void {
    const target = point ? this.tabDropTargetAt(point.x, point.y) : null
    if (target?.zone === 'right' && !this.visibleSplit()) {
      if (!this.visibleEmptySide()) {
        this.emptySide = { leftId: target.anchorId }
        this.dropHintOpened = true
        this.dropHintHover = true
        // no focus change: the strip holds the pointer for the rest of the drag
        this.showActive()
        this.onChanged()
      } else if (!this.dropHintHover) {
        this.dropHintHover = true
        this.layout()
      }
      return
    }
    const hovered = this.dropHintHover
    this.dropHintHover = false
    if (this.dropHintOpened) {
      this.dropHintOpened = false
      if (this.emptySide) {
        this.emptySide = null
        this.layout()
        this.onChanged()
        return
      }
    }
    if (hovered) this.layout()
  }

  /**
   * A torn-off tab released over the document area: its live view comes
   * back as a tab after `anchorId` and takes the right half beside it. An
   * earlier right half stays open as an ordinary tab. The document, unsaved
   * edits included, is untouched: only the view's parent changes.
   */
  attachTabToSplit(record: DetachedTab, anchorId: string): string {
    this.dropHintOpened = false
    this.dropHintHover = false
    // an empty side beside the anchor is filled by the attach itself; one
    // beside another tab must not adopt the dropped tab
    if (this.emptySide && this.emptySide.leftId !== anchorId) this.emptySide = null
    const anchorAt = this.tabs.findIndex((t) => t.id === anchorId)
    const id = this.attachTab(record, anchorAt >= 0 ? anchorAt + 1 : undefined)
    if (this.split?.leftId !== anchorId || this.split.rightId !== id) this.splitPair(anchorId, id)
    return id
  }

  /**
   * Begin an "open to the side" request beside `anchorId`: until endSideOpen,
   * the tab the request activates (new or already open) fills the right half.
   * Returns false when there is nothing to open beside.
   */
  beginSideOpen(anchorId: string): boolean {
    const anchor = this.tabs.find((t) => t.id === anchorId)
    if (!this.splittable(anchor) || anchor.present) return false
    if (this.sideAdoption === 0)
      this.sideKeepEmpty = this.emptySide?.leftId === anchorId && this.visibleEmptySide() !== null
    if (this.emptySide?.leftId !== anchorId) this.emptySide = { leftId: anchorId }
    this.sideAdoption++
    return true
  }

  /**
   * End a request begun with beginSideOpen. A right half that nothing filled
   * stays when the picker was already showing it (a cancelled Open dialog);
   * one armed only for the request goes.
   */
  endSideOpen(): void {
    this.sideAdoption = Math.max(0, this.sideAdoption - 1)
    if (this.sideAdoption === 0 && !this.sideKeepEmpty && this.emptySide) {
      const shown = this.visibleEmptySide() !== null
      this.emptySide = null
      if (shown) {
        this.layout()
        this.onChanged()
      }
    }
  }

  /** end the split and show `keepId` alone */
  private exitSplit(keepId: string): void {
    if (!this.split) return
    this.split = null
    if (keepId !== this.activeId && this.tabs.some((t) => t.id === keepId)) {
      this.activateTab(keepId)
      return
    }
    this.showActive()
    this.onChanged()
  }

  /** the divider was dragged: `ratio` is the left frame's share of the width */
  setSplitRatio(ratio: number): void {
    if ((!this.split && !this.emptySide) || !Number.isFinite(ratio)) return
    this.splitRatio = clampSplitRatio(ratio, this.contentBounds().width)
    this.layout()
  }

  /** a view of the split on screen took keyboard focus: its tab becomes the active one */
  private splitSideFocused(id: string | undefined): void {
    if (id === undefined || id === this.activeId) return
    const pair = this.visibleSplit()
    if (!pair || (pair.left.id !== id && pair.right.id !== id)) return
    const now = Date.now()
    const previous = this.tabs.find((t) => t.id === this.activeId)
    if (previous) previous.lastActiveAt = now
    const target = id === pair.left.id ? pair.left : pair.right
    target.lastActiveAt = now
    this.activeId = id
    // no discard on the way to a non-Sheets half: alternating focus in a
    // Docs | Sheets split would build and destroy a Sheets renderer each time
    if (target.kind === 'sheets') this.scheduleSpareSheetsView(3000)
    this.refreshActiveTargets()
    // moves the focus ring; both views keep their bounds
    this.layout()
    this.onChanged()
  }

  /**
   * Re-fit the active view after the native window returns from the taskbar.
   * Deliberately narrower than activateTab: no visibility toggles, no focus,
   * no menu, no onChanged — the active tab, its WebContentsView and every
   * other document stay exactly as they were.
   */
  reconcileAfterWindowRestore(): void {
    if (this.shellWindow.isDestroyed() || this.shellWindow.isMinimized()) return
    this.layout()
  }

  /** files open in any tab, for the open-documents registry */
  openFilePaths(): string[] {
    return this.tabs.flatMap((t) => (t.filePath ? [t.filePath] : []))
  }

  list(): TabSummary[] {
    return this.tabs.map((t) => ({
      id: t.id,
      kind: t.kind,
      title: t.title,
      closable: t.id !== HOME_ID,
      active: t.id === this.activeId,
      ...(t.view && this.preparingSheet?.view === t.view ? { preparingSheet: true } : {}),
      ...(t.filePath ? { filePath: t.filePath } : {}),
      ...(t.dormant ? { dormant: true } : {}),
      ...(t.pinned ? { pinned: true } : {}),
      ...(t.chat !== undefined ? { chat: t.chat } : {}),
      ...(t.linkedChat ? { linkedChat: t.linkedChat } : {}),
      // only the chat's documents are asked: their file is what the chat remembers
      ...(t.chat !== undefined && t.filePath && this.isScratchPath(t.filePath)
        ? { scratch: true }
        : {}),
      ...(this.splitSideOf(t.id) ? { split: this.splitSideOf(t.id) } : {}),
    }))
  }

  /**
   * Documents an MCP agent may act on: every editor tab except Home (no file)
   * and chrome-free Present tabs (a live preview of another tab's document, so
   * acting on it would double-count that document).
   *
   * Dirtiness is resolved here per family because it is not uniform — five
   * families answer synchronously in the main process, docs has to ask its
   * renderer. Hence the async signature.
   */
  async openDocuments(
    only?: ReadonlySet<string>,
    mode: 'full' | 'routing' = 'full',
  ): Promise<OpenDocumentTab[]> {
    const tabs = this.tabs.filter(
      (tab) =>
        (!only || only.has(tab.id)) &&
        tab.kind !== 'home' &&
        !tab.present &&
        (tab.view || tab.dormant),
    )
    return Promise.all(
      tabs.map(async (tab) => ({
        id: tab.id,
        kind: tab.kind as DocumentTabKind,
        title: tab.title,
        ...(tab.filePath ? { filePath: tab.filePath } : {}),
        active: tab.id === this.activeId,
        // Routing only needs identity and position. Never wait for background
        // editors to answer a close-state probe before dispatching a turn.
        dirty: mode === 'full' && (await this.tabIsDirty(tab)),
      })),
    )
  }

  /** unsaved-changes state of one tab, whichever family owns it */
  private async tabIsDirty(tab: TabRecord): Promise<boolean> {
    const wc = tab.view?.webContents
    if (!wc || wc.isDestroyed()) return false
    switch (tab.kind) {
      case 'sheets':
        return sheetsPendingEditCount(wc.id) > 0
      case 'pdf':
        return pdfIsDirty(wc.id)
      case 'markdown':
        return markdownIsDirty(wc.id)
      case 'html':
        return htmlIsDirty(wc.id)
      case 'whiteboard':
        return whiteboardIsDirty(wc.id)
      case 'slides':
        return slidesIsDirty(wc.id)
      case 'docs':
        return docsQueryDirty(wc)
      default:
        return false
    }
  }

  openHomeTab(): void {
    this.activateTab(HOME_ID)
  }

  /** The in-app user manual (issue #1520): a closable tab showing the shell
      renderer's help mode — the same bundle, branched on ?mode=help, so no
      second renderer build is needed. */
  openHelpTab(): string {
    // F1 again, or the Help menu while the manual is already open, focuses it
    // instead of stacking a second copy: the tab is closable (only Home is
    // not), so "press F1 again" is an ordinary thing to do
    const existing = this.tabs.find((t) => t.kind === 'help')
    if (existing) {
      this.activateTab(existing.id)
      return existing.id
    }
    const view = themeEditorView(createHelpView())
    const id = `t${this.nextId++}`
    this.shellWindow.contentView.addChildView(view)
    view.setVisible(false)
    // the manual can be one half of a split: it must report focus like the editors
    this.trackHtmlFullScreen(view)
    this.tabs.push({
      id,
      kind: 'help',
      view,
      title: this.untitled('help', `${PRODUCT_NAME} Help`),
      lastActiveAt: Date.now(),
    })
    this.activateTab(id)
    return id
  }

  openDocsTab(
    openPath?: string,
    options?: {
      newBlank?: boolean
      aiContent?: AiDocContent
      resultDoc?: ResultDoc
      afterTabId?: string
    },
  ): string {
    const view = themeEditorView(createDocsView(openPath))
    const id = `t${this.nextId++}`
    if (options?.newBlank) markDocsNewBlank(view.webContents.id)
    if (options?.aiContent) queueDocsAiContent(view.webContents.id, options.aiContent)
    if (options?.resultDoc) queueDocsResultDoc(view.webContents.id, options.resultDoc)
    this.shellWindow.contentView.addChildView(view)
    view.setVisible(false)
    this.trackHtmlFullScreen(view)
    const afterTabId = options?.afterTabId
    const targetIndex =
      afterTabId === undefined
        ? -1
        : this.tabs.findIndex((tab) => tab.kind === 'docs' && tab.id === afterTabId)
    this.tabs.splice(targetIndex < 0 ? this.tabs.length : targetIndex + 1, 0, {
      id,
      lastActiveAt: Date.now(),
      kind: 'docs',
      view,
      title: openPath ? basename(openPath) : this.untitled('docs', `${PRODUCT_NAME} Docs`),
      filePath: openPath,
    })
    this.activateTab(id)
    return id
  }

  openSheetsTab(openPath?: string, options?: { newBlank?: boolean; fromChat?: boolean }): string {
    if (options?.newBlank) setSheetsNewBlank()
    const spare = this.takeSpareSheetsView()
    const view =
      spare?.view ??
      themeEditorView(
        createSheetsView({ includeAiHandlers: false, openingWorkbook: Boolean(openPath) }),
      )
    // bind the path to this tab's webContents: a multi-select Open creates
    // several sheets tabs in one loop, so a single global path would be
    // overwritten before the earlier tabs consume it
    if (openPath) {
      queueWorkbookForView(view.webContents, openPath)
      if (spare) nudgeQueuedWorkbook(view.webContents)
    }
    const id = `t${this.nextId++}`
    if (!spare?.attached) {
      this.shellWindow.contentView.addChildView(view)
      view.setVisible(false)
    }
    this.trackHtmlFullScreen(view)
    this.tabs.push({
      id,
      lastActiveAt: Date.now(),
      kind: 'sheets',
      view,
      title: openPath ? basename(openPath) : this.untitled('sheets', `${PRODUCT_NAME} Sheets`),
      filePath: openPath,
    })
    // the spare finished loading before it was a tab, so it never heard the
    // chat column's state on load and would show no Chat button
    if (spare) this.pushChatColumnState(view.webContents)
    this.activateTab(id, options?.fromChat)
    return id
  }

  openSlidesTab(openPath?: string): string {
    const view = themeEditorView(createSlidesView(openPath))
    const id = `t${this.nextId++}`
    this.shellWindow.contentView.addChildView(view)
    view.setVisible(false)
    this.trackHtmlFullScreen(view)
    this.tabs.push({
      id,
      lastActiveAt: Date.now(),
      kind: 'slides',
      view,
      title: openPath ? basename(openPath) : this.untitled('slides', `${PRODUCT_NAME} Slides`),
      filePath: openPath,
    })
    this.activateTab(id)
    return id
  }

  openPdfTab(openPath: string): string {
    const view = themeEditorView(createPdfView(openPath))
    const id = `t${this.nextId++}`
    this.shellWindow.contentView.addChildView(view)
    view.setVisible(false)
    this.trackHtmlFullScreen(view)
    this.tabs.push({
      id,
      kind: 'pdf',
      view,
      title: basename(openPath),
      filePath: openPath,
      lastActiveAt: Date.now(),
    })
    this.activateTab(id)
    return id
  }

  /**
   * Add a tab for `filePath` without showing it (Home's "Stay on Home when
   * opening a document", genoffice#2990): it waits dormant, with no renderer,
   * and loads when it is first shown, the way a tab woken from sleep does.
   */
  addBackgroundTab(kind: TabKind, filePath: string): string {
    const id = `t${this.nextId++}`
    this.tabs.push({
      id,
      kind,
      view: null,
      dormant: true,
      title: basename(filePath),
      filePath,
      lastActiveAt: Date.now(),
    })
    this.onChanged()
    return id
  }

  /** Home is the tab on screen */
  homeIsActive(): boolean {
    return this.activeId === HOME_ID
  }

  /** Remount the tab's renderer so it re-reads its file from disk (View > Reload). */
  reloadTab(id: string): void {
    const tab = this.tabs.find((t) => t.id === id)
    const wc = tab?.view?.webContents
    if (!wc || wc.isDestroyed()) return
    if (tab.kind === 'pdf') clearPdfDirty(wc.id)
    wc.reload()
  }

  openMarkdownTab(openPath?: string): string {
    const view = themeEditorView(createMarkdownView(openPath))
    const id = `t${this.nextId++}`
    this.shellWindow.contentView.addChildView(view)
    view.setVisible(false)
    this.trackHtmlFullScreen(view)
    this.tabs.push({
      id,
      lastActiveAt: Date.now(),
      kind: 'markdown',
      view,
      title: openPath ? basename(openPath) : this.untitled('markdown', `${PRODUCT_NAME} Markdown`),
      filePath: openPath,
    })
    this.activateTab(id)
    return id
  }

  openWhiteboardTab(openPath?: string, folder?: string): string {
    const view = createWhiteboardView(openPath, folder)
    const id = `t${this.nextId++}`
    this.shellWindow.contentView.addChildView(view)
    view.setVisible(false)
    this.tabs.push({
      id,
      lastActiveAt: Date.now(),
      kind: 'whiteboard',
      view,
      title: openPath ? fileTitle(openPath) : this.untitled('whiteboard', WHITEBOARD_NAME),
      filePath: openPath,
    })
    this.activateTab(id)
    return id
  }

  activeWhiteboardTab() {
    const tab = this.tabs.find((item) => item.id === this.activeId)
    return tab?.kind === 'whiteboard' && tab.view
      ? { id: tab.id, webContents: tab.view.webContents, filePath: tab.filePath }
      : undefined
  }

  findWhiteboardTabByPath(path: string): string | undefined {
    return this.findTabOfKindByPath('whiteboard', path)
  }

  dirtyWhiteboardTabs(): Array<{ id: string; webContents: WebContents }> {
    return this.tabs.flatMap((tab) =>
      tab.kind === 'whiteboard' && tab.view && whiteboardIsDirty(tab.view.webContents.id)
        ? [{ id: tab.id, webContents: tab.view.webContents }]
        : [],
    )
  }

  openHtmlTab(openPath?: string): string {
    const view = themeEditorView(createHtmlView(openPath))
    const id = `t${this.nextId++}`
    this.shellWindow.contentView.addChildView(view)
    view.setVisible(false)
    this.trackHtmlFullScreen(view)
    this.tabs.push({
      id,
      lastActiveAt: Date.now(),
      kind: 'html',
      view,
      title: openPath ? basename(openPath) : this.untitled('html', `${PRODUCT_NAME} HTML`),
      filePath: openPath,
    })
    this.activateTab(id)
    return id
  }

  /** Present → New tab: a chrome-free html tab showing the owner tab's live preview */
  openHtmlPresentTab(owner: WebContents, title: string): string {
    const view = themeEditorView(createHtmlPresentView(owner, title))
    const id = `t${this.nextId++}`
    this.shellWindow.contentView.addChildView(view)
    view.setVisible(false)
    this.trackHtmlFullScreen(view)
    this.tabs.push({
      id,
      lastActiveAt: Date.now(),
      kind: 'html',
      view,
      title: title || this.untitled('html', `${PRODUCT_NAME} HTML`),
      present: true,
    })
    this.activateTab(id)
    return id
  }

  activateTab(id: string, fromChat = false): void {
    const target = this.tabs.find((t) => t.id === id)
    if (!target) return
    this.fillEmptySide(target)
    this.everActive.add(target)
    if (target.dormant) this.reviveTab(target)
    const now = Date.now()
    const previous = this.tabs.find((t) => t.id === this.activeId)
    if (previous) previous.lastActiveAt = now
    target.lastActiveAt = now
    const fromHome = previous?.kind === 'home'
    const toHome = target.kind === 'home'
    const wasPreparing = this.preparingSheet !== null
    if (previous !== target || this.visibleSplit() || this.emptySide) this.preparingSheet = null
    this.leavingSheet?.finish()
    if (
      toHome &&
      previous?.kind === 'sheets' &&
      previous.view &&
      this.chatColumnBeside() &&
      !wasPreparing &&
      !this.visibleSplit() &&
      !this.emptySide
    ) {
      this.slideSheetAway(previous.view)
    }
    this.activeId = id
    if (
      fromHome &&
      target.kind === 'sheets' &&
      target.view &&
      (fromChat ||
        this.chatColumnBeside() ||
        target.chat !== undefined ||
        target.linkedChat !== undefined) &&
      !this.visibleSplit() &&
      !this.emptySide
    ) {
      this.prepareSheet(target.view)
    }
    // the target alone, or both halves when it belongs to the split; a
    // bring-forward while the window is minimized or mid-restore keeps the
    // last good bounds (layout() skips a degenerate rect)
    this.showActive()
    if (target.kind === 'sheets') this.scheduleSpareSheetsView(3000)
    else this.discardSpareSheetsView()
    this.refreshActiveTargets()
    this.focusActiveView()
    this.onChanged()
  }

  /**
   * A tab is being activated while the right half waits: a new tab, or any
   * tab an "open to the side" request activates, fills it. Switching to an
   * existing tab from the strip (or to Home) just closes the empty half.
   */
  private fillEmptySide(target: TabRecord): void {
    const side = this.emptySide
    if (!side || target.id === side.leftId) return
    this.emptySide = null
    const left = this.tabs.find((t) => t.id === side.leftId)
    const adopt = this.sideAdoption > 0 || !this.everActive.has(target)
    if (!adopt || target.present || target.kind === 'home') return
    if (!this.splittable(left) || !this.splittable(target)) return
    if (left.dormant) this.reviveTab(left)
    if (left.view) this.split = { leftId: left.id, rightId: target.id }
  }

  /** ⇧⌘] / Ctrl+Tab and back (tab-keys.ts): the next tab in strip order, wrapping round */
  activateAdjacentTab(step: 1 | -1): void {
    if (this.tabs.length < 2) return
    const index = this.tabs.findIndex((t) => t.id === this.activeId)
    const next = this.tabs[(index + step + this.tabs.length) % this.tabs.length]!
    this.activateTab(next.id)
  }

  /** Hand keyboard focus to the active tab's view. The click that opened or
   *  switched a tab lands on the chrome webContents (tab strip, Home list),
   *  and a WebContentsView made visible does not take focus on its own — so
   *  without this, typing after every open/switch keeps going to a hidden
   *  view. Home has no view of its own; the shell window's webContents is
   *  the focus target there. Skipped while the window is unfocused
   *  (background opens must not steal OS focus); the window's `focus`
   *  handler re-runs it. */
  focusActiveView(): void {
    if (this.shellWindow.isDestroyed() || !this.shellWindow.isFocused()) return
    const target = this.tabs.find((t) => t.id === this.activeId)
    if (!target) return
    if (target.view && target.view !== this.preparingSheet?.view) target.view.webContents.focus()
    else this.shellWindow.webContents.focus()
  }

  /** Re-point the process-global active-editor targets and the app menu at this
   *  window's active tab. Called on every activation and on shell-window focus:
   *  a detached editor window ("Open in New Window") claims the same globals
   *  while it is focused. */
  refreshActiveTargets(): void {
    const target = this.tabs.find((t) => t.id === this.activeId)
    if (!target) return
    setActiveDocsResolver(() => {
      // the window's `closed` teardown nulls views while the docs tab stays active
      const wc = target.kind === 'docs' ? target.view?.webContents : undefined
      return wc && !wc.isDestroyed() ? wc : null
    })
    if (target.kind === 'sheets' && target.view) setActiveSheetsWebContents(target.view.webContents)
    if (target.kind === 'slides' && target.view) setActiveSlidesWebContents(target.view.webContents)
    this.applyMenuFor(target.present ? 'home' : target.kind)
  }

  /** move a tab to a new index in the strip; Home is pinned at index 0 */
  reorderTab(id: string, toIndex: number): void {
    if (id === HOME_ID) return
    const fromIndex = this.tabs.findIndex((t) => t.id === id)
    if (fromIndex < 0) return
    const clamped = Math.min(Math.max(Math.trunc(toIndex), 1), this.tabs.length - 1)
    if (clamped === fromIndex) return
    const [moved] = this.tabs.splice(fromIndex, 1)
    this.tabs.splice(clamped, 0, moved)
    this.onChanged()
  }

  /** kind, title and file of the document tab rendered by `webContentsId` (Home has no view) */
  describeWebContents(
    webContentsId: number,
  ): { kind: TabKind; title: string; filePath?: string } | null {
    const tab = this.tabs.find((t) => t.view?.webContents.id === webContentsId)
    if (!tab) return null
    return { kind: tab.kind, title: tab.title, ...(tab.filePath ? { filePath: tab.filePath } : {}) }
  }

  tabIdForWebContents(webContentsId: number): string | undefined {
    return this.tabs.find((t) => t.view?.webContents.id === webContentsId)?.id
  }

  /** a module opened a file inside an existing tab (⌘O / queued path) — sync title + dedupe path */
  setTabFileFor(webContentsId: number, filePath: string): void {
    const tab = this.tabs.find((t) => t.view?.webContents.id === webContentsId)
    if (!tab) return
    tab.filePath = filePath
    tab.title = basename(filePath)
    this.onChanged()
  }

  /** an untitled document named itself before its first save (html: from the first AI request) */
  setTabTitleFor(webContentsId: number, title: string): void {
    const tab = this.tabs.find((t) => t.view?.webContents.id === webContentsId)
    if (!tab || tab.filePath || tab.title === title) return
    tab.title = title
    this.onChanged()
  }

  /** a file was renamed on disk (rename from the Home list) — sync any open tab's title/path;
   *  returns the affected views so callers can notify the embedded editors */
  renameTabFile(
    oldPath: string,
    newPath: string,
  ): Array<{ kind: TabKind; webContents: WebContents }> {
    const affected: Array<{ kind: TabKind; webContents: WebContents }> = []
    let renamed = 0
    for (const tab of this.tabs) {
      if (tab.filePath !== oldPath) continue
      tab.filePath = newPath
      tab.title = fileTitle(newPath)
      renamed++
      if (tab.view) affected.push({ kind: tab.kind, webContents: tab.view.webContents })
    }
    if (renamed > 0) this.onChanged()
    return affected
  }

  /** sheets tabs whose renderer reports unsaved journal edits (shell-close guard) */
  dirtySheetsTabs(): Array<{ id: string; webContents: WebContents }> {
    return this.tabs
      .filter(
        (t) => t.kind === 'sheets' && t.view && sheetsPendingEditCount(t.view.webContents.id) > 0,
      )
      .map((t) => ({ id: t.id, webContents: t.view!.webContents }))
  }

  /** pdf tabs whose renderer reports unsaved markups/form edits (shell-close guard) */
  dirtyPdfTabs(): Array<{ id: string; webContents: WebContents }> {
    return this.tabs
      .filter((t) => t.kind === 'pdf' && t.view && pdfIsDirty(t.view.webContents.id))
      .map((t) => ({ id: t.id, webContents: t.view!.webContents }))
  }

  /** markdown tabs whose renderer reports unsaved edits (shell-close guard) */
  dirtyMarkdownTabs(): Array<{ id: string; webContents: WebContents }> {
    return this.tabs
      .filter((t) => t.kind === 'markdown' && t.view && markdownIsDirty(t.view.webContents.id))
      .map((t) => ({ id: t.id, webContents: t.view!.webContents }))
  }

  /** html tabs whose renderer reports unsaved edits (shell-close guard) */
  dirtyHtmlTabs(): Array<{ id: string; webContents: WebContents }> {
    return this.tabs
      .filter((t) => t.kind === 'html' && t.view && htmlIsDirty(t.view.webContents.id))
      .map((t) => ({ id: t.id, webContents: t.view!.webContents }))
  }

  /** slides tabs whose main-process session has unsaved edits (shell-close guard) */
  dirtySlidesTabs(): Array<{ id: string; webContents: WebContents }> {
    return this.tabs
      .filter((t) => t.kind === 'slides' && t.view && slidesIsDirty(t.view.webContents.id))
      .map((t) => ({ id: t.id, webContents: t.view!.webContents }))
  }

  /** all live docs tabs — dirtiness lives renderer-side, caller queries async (shell-close guard) */
  docsTabs(): Array<{ id: string; webContents: WebContents }> {
    return this.tabs
      .filter((t) => t.kind === 'docs' && t.view)
      .map((t) => ({ id: t.id, webContents: t.view!.webContents }))
  }

  /** all live slides tabs (MCP bridge resolves its new tab's webContents through this) */
  slidesTabs(): Array<{ id: string; webContents: WebContents }> {
    return this.tabs
      .filter((t) => t.kind === 'slides' && t.view)
      .map((t) => ({ id: t.id, webContents: t.view!.webContents }))
  }

  latestLiveTab(kind: 'docs' | 'slides'): { id: string; webContents: WebContents } | undefined {
    const tab = mostRecentlyActive(this.tabs.filter((t) => t.kind === kind && t.view))
    return tab && { id: tab.id, webContents: tab.view!.webContents }
  }

  /** all live sheets tabs (MCP bridge resolves its new tab's webContents through this) */
  sheetsTabs(): Array<{ id: string; webContents: WebContents }> {
    return this.tabs
      .filter((t) => t.kind === 'sheets' && t.view)
      .map((t) => ({ id: t.id, webContents: t.view!.webContents }))
  }

  /** closes whichever tab is currently active; no-op for Home (Cmd+W target) */
  closeActiveTab(): void {
    void this.closeTab(this.activeId)
  }

  async closeTab(id: string): Promise<void> {
    if (id === HOME_ID) return
    const tab = this.tabs.find((t) => t.id === id)
    if (!tab || this.closingIds.has(id)) return
    let closeGuard =
      tab.view &&
      (tab.kind === 'sheets' && sheetsPendingEditCount(tab.view.webContents.id) > 0
        ? requestSheetsClose
        : tab.kind === 'pdf' && pdfIsDirty(tab.view.webContents.id)
          ? requestPdfClose
          : tab.kind === 'markdown' && markdownIsDirty(tab.view.webContents.id)
            ? requestMarkdownClose
            : tab.kind === 'html' && htmlIsDirty(tab.view.webContents.id)
              ? requestHtmlClose
              : tab.kind === 'slides' && slidesIsDirty(tab.view.webContents.id)
                ? requestSlidesClose
                : tab.kind === 'whiteboard' && whiteboardIsDirty(tab.view.webContents.id)
                  ? requestWhiteboardClose
                  : null)
    // docs dirty state lives in the renderer and needs an async query; skip the guard when clean (avoids a flash activation)
    if (!closeGuard && tab.kind === 'docs' && tab.view) {
      this.closingIds.add(id)
      try {
        if (await docsQueryDirty(tab.view.webContents)) closeGuard = requestDocsClose
      } finally {
        this.closingIds.delete(id)
      }
    }
    if (closeGuard && tab.view) {
      // Bring the tab into view so the save prompt has visible context.
      if (this.activeId !== id) this.activateTab(id)
      this.closingIds.add(id)
      try {
        if (!(await closeGuard(tab.view.webContents, this.shellWindow))) return
      } finally {
        this.closingIds.delete(id)
      }
    }
    this.removeTab(id)
  }

  /**
   * Close a tab with no save prompt. The caller must have already settled the
   * document's unsaved changes (the MCP close tool saves or discards first):
   * this is the plain removal step of `closeTab`, so a dialog never appears in
   * a flow the user did not start.
   * Returns false when there is no such tab (already closed) or one is mid-prompt.
   */
  closeTabWithoutPrompt(id: string): boolean {
    if (id === HOME_ID) return false
    const tab = this.tabs.find((t) => t.id === id)
    if (!tab || this.closingIds.has(id)) return false
    this.removeTab(id)
    return true
  }

  /** the tab's renderer is gone: a close prompt in flight can never answer, so it does not hold the tab */
  closeDeadTab(id: string): boolean {
    if (id === HOME_ID || !this.tabs.some((t) => t.id === id)) return false
    this.removeTab(id)
    return true
  }

  /** detach + drop one tab and re-activate a neighbour (no guards, no prompts) */
  private removeTab(id: string): void {
    const idx = this.tabs.findIndex((t) => t.id === id)
    if (idx < 0) return
    if (this.htmlFullScreenId === id) this.htmlFullScreenId = null
    const partner = this.leaveSplit(id)
    const [removed] = this.tabs.splice(idx, 1)
    const slideHome =
      removed.kind === 'sheets' &&
      this.activeId === id &&
      !this.preparingSheet &&
      this.chatColumnOpen() &&
      partner === undefined
    if (removed.view && this.leavingSheet?.view === removed.view) this.leavingSheet.finish()
    if (removed.filePath && !removed.present)
      this.closedListener?.({ kind: removed.kind, filePath: removed.filePath })
    // Closing the active chat document returns to the conversation. Keep a
    // split partner visible and leave unrelated background tabs alone.
    if ((removed.chat || removed.linkedChat) && this.activeId === id && partner === undefined)
      this.activateTab(HOME_ID)
    else this.afterTabLeft(id, idx, partner)
    const view = removed.view
    if (view) {
      const dispose = (): void => {
        if (!this.shellWindow.isDestroyed()) this.shellWindow.contentView.removeChildView(view)
        destroyView(removed.kind, view)
      }
      if (slideHome && this.homeIsActive() && this.slideSheetAway(view, dispose)) return
      view.setVisible(false)
      dispose()
    }
  }

  /** a tab is leaving the strip: end its split; returns the partner left behind */
  private leaveSplit(id: string): string | undefined {
    this.dropEmptySide(id)
    const partner = this.splitPartnerOf(id)
    if (partner !== undefined) this.split = null
    return partner
  }

  /**
   * The tab `id` (formerly at `idx`) has left the strip. If it was active, its
   * split partner takes over (else the left neighbour); if it was the
   * unfocused half of a split, the focused half grows back to the full width.
   */
  private afterTabLeft(id: string, idx: number, partner: string | undefined): void {
    if (this.activeId === id) {
      const fallback =
        (partner !== undefined && this.tabs.find((t) => t.id === partner)) ||
        (this.tabs[idx - 1] ?? this.tabs[0])
      this.activateTab(fallback.id)
      return
    }
    if (partner !== undefined) this.showActive()
    this.onChanged()
  }

  /** a tab with an available renderer; crashed tabs belong to the recovery prompt */
  private isLive(tab: TabRecord): boolean {
    const wc = tab.view?.webContents
    return !!wc && !wc.isDestroyed() && !wc.isCrashed()
  }

  setPinned(id: string, pinned: boolean): void {
    const tab = this.tabs.find((t) => t.id === id)
    if (!tab || tab.kind === 'home') return
    tab.pinned = pinned
    this.onChanged()
  }

  /**
   * Destroy the renderer of a background tab and keep only what is needed to
   * reopen it: kind, path, title, position. Refuses the active tab, pinned
   * tabs, untitled documents, Present tabs, the manual, a tab mid-prompt or in
   * HTML fullscreen, a tab the chat is working in, either half of a split,
   * and anything with unsaved changes. Resolves true when the tab went to
   * sleep.
   */
  async sleepTab(id: string): Promise<boolean> {
    const tab = this.tabs.find((t) => t.id === id)
    if (!tab?.view || !this.canSleep(tab)) return false
    if (await this.tabIsDirty(tab)) return false
    // re-check: the dirty query yielded, and the user may have switched here meanwhile
    if (!tab.view || !this.canSleep(tab)) return false
    const view = tab.view
    tab.view = null
    tab.dormant = true
    view.setVisible(false)
    this.shellWindow.contentView.removeChildView(view)
    destroyView(tab.kind, view)
    this.onChanged()
    return true
  }

  private canSleep(tab: TabRecord): boolean {
    return (
      tab.id !== this.activeId &&
      this.isLive(tab) &&
      !tab.pinned &&
      !tab.present &&
      !!tab.filePath &&
      tab.kind !== 'home' &&
      tab.kind !== 'help' &&
      !this.closingIds.has(tab.id) &&
      this.htmlFullScreenId !== tab.id &&
      // both halves of a split are on screen whenever either one is
      !this.splitSideOf(tab.id) &&
      this.emptySide?.leftId !== tab.id &&
      // the chat is working in this editor: its renderer holds the run
      !(tab.view && this.chatRunWcIds.has(tab.view.webContents.id))
    )
  }

  /** rebuild a sleeping tab's view from its file, in place; the caller shows it */
  private reviveTab(tab: TabRecord): void {
    const view = createViewFor(tab.kind, tab.filePath)
    if (!view) return
    themeEditorView(view)
    this.shellWindow.contentView.addChildView(view)
    view.setVisible(false)
    this.trackHtmlFullScreen(view)
    tab.view = view
    tab.dormant = false
    tab.lastActiveAt = Date.now()
  }

  /** a sleeping tab asked for by its webContents (agents, CLI, menus) wakes in the background */
  private ensureLive(tab: TabRecord | undefined): TabRecord | undefined {
    if (tab?.dormant) {
      this.reviveTab(tab)
      // hidden and unfocused, but sized like a shown tab: an editor laid out
      // at 0x0 may never finish opening its file, and nothing would take its work
      const bounds = this.contentBounds()
      if (tab.view && isSettledRect(bounds)) tab.view.setBounds(bounds)
      this.onChanged()
    }
    return tab
  }

  /**
   * One pass of the sleep policy: background tabs idle past `policy.idleMs`
   * sleep while more than `policy.maxLiveTabs` renderers are alive; over the
   * memory budget the oldest sleeps regardless. Returns the ids put to sleep.
   */
  async sleepIdleTabs(
    policy: SleepPolicy,
    now = Date.now(),
    overBudget = false,
  ): Promise<string[]> {
    const live = this.tabs.filter((t) => this.isLive(t))
    const candidates: { id: string; lastActiveAt: number }[] = []
    // dirtiness is resolved here, not in canSleep: it is async for docs, and a
    // dirty tab left among the candidates would be picked (and refused) on
    // every sweep, starving the clean tabs behind it
    for (const t of live) {
      if (this.canSleep(t) && !(await this.tabIsDirty(t)))
        candidates.push({ id: t.id, lastActiveAt: t.lastActiveAt })
    }
    const slept: string[] = []
    for (const id of pickTabsToSleep(candidates, live.length, policy, now, overBudget)) {
      if (await this.sleepTab(id)) slept.push(id)
    }
    return slept
  }

  /**
   * Run the sleep policy every minute while `enabled()` holds. The live-tab
   * cap follows the machine's memory; the budget check sums every process of
   * the app against a share of physical memory.
   */
  startSleepSweeper(enabled: () => boolean): () => void {
    const policy: SleepPolicy = {
      maxLiveTabs:
        envNumber('GENOFFICE_TAB_SLEEP_MAX_LIVE') ??
        defaultMaxLiveTabs(process.getSystemMemoryInfo().total * 1024),
      idleMs: envNumber('GENOFFICE_TAB_SLEEP_IDLE_MS') ?? DEFAULT_IDLE_MS,
    }
    let running = false
    const timer = setInterval(
      () => {
        if (!enabled() || running || this.shellWindow.isDestroyed()) return
        running = true
        void this.sleepIdleTabs(policy, Date.now(), appOverMemoryBudget()).finally(() => {
          running = false
        })
      },
      envNumber('GENOFFICE_TAB_SLEEP_SWEEP_MS') ?? SLEEP_SWEEP_INTERVAL_MS,
    )
    timer.unref?.()
    return () => clearInterval(timer)
  }

  /** told when a tab with a file is closed (not detached), so it can be reopened */
  setClosedListener(listener: ((tab: { kind: TabKind; filePath: string }) => void) | null): void {
    this.closedListener = listener
  }

  /** Remove a tab from the strip WITHOUT destroying its WebContentsView and
   *  hand it to the caller ("Open in New Window" — the live document, unsaved
   *  edits included, moves into a detached editor window). Null while a close
   *  prompt is pending on the tab. */
  detachTab(id: string): DetachedTab | null {
    if (id === HOME_ID) return null
    const idx = this.tabs.findIndex((t) => t.id === id)
    const tab = idx >= 0 ? this.tabs[idx] : undefined
    if (!tab?.view || tab.present || this.closingIds.has(id)) return null
    const partner = this.leaveSplit(id)
    this.tabs.splice(idx, 1)
    if (this.htmlFullScreenId === id) this.htmlFullScreenId = null
    const view = tab.view
    view.setVisible(false)
    this.shellWindow.contentView.removeChildView(view)
    // its own window has no chat column: the editor's Chat ribbon button goes away
    if (!view.webContents.isDestroyed())
      view.webContents.send(CHAT_COLUMN_BRIDGE_CHANNELS.state, null)
    this.afterTabLeft(id, idx, partner)
    return { view, kind: tab.kind, title: tab.title, filePath: tab.filePath }
  }

  /** Whether a tab can leave the strip for its own window (tear-off / Open in
   *  New Window): every document tab except a chrome-free Present tab. */
  canDetachTab(id: string): boolean {
    const tab = this.tabs.find((t) => t.id === id)
    return !!tab?.view && !tab.present && !this.closingIds.has(id)
  }

  /**
   * The inverse of detachTab: a live view coming back from a detached window
   * (dock by dragging the window onto the strip, or a tear-off that returned
   * mid-gesture) becomes a tab again at `index` — Home stays pinned at 0, an
   * out-of-range or omitted index appends — and is activated. The document,
   * unsaved edits included, is untouched: only the view's parent changes.
   */
  attachTab(record: DetachedTab, index?: number): string {
    const id = `t${this.nextId++}`
    const { view } = record
    this.shellWindow.contentView.addChildView(view)
    view.setVisible(false)
    this.trackHtmlFullScreen(view)
    const slot =
      index === undefined || !Number.isFinite(index)
        ? this.tabs.length
        : Math.min(Math.max(Math.trunc(index), 1), this.tabs.length)
    this.tabs.splice(slot, 0, {
      id,
      kind: record.kind,
      view,
      title: record.title,
      filePath: record.filePath,
      lastActiveAt: Date.now(),
    })
    // back beside the chat column: the editor's Chat ribbon button returns
    this.pushChatColumnState(view.webContents)
    this.activateTab(id)
    return id
  }

  /** the editor tab showing this file, whichever module owns it (path compared after resolving links) */
  findTabByPath(
    path?: string,
  ): { id: string; kind: TabKind; webContents: WebContents } | undefined {
    const wanted = canonicalPath(path)
    const tab = this.ensureLive(
      this.tabs.find(
        (t) =>
          (t.view || t.dormant) && t.filePath && !t.present && canonicalPath(t.filePath) === wanted,
      ),
    )
    return tab?.view ? { id: tab.id, kind: tab.kind, webContents: tab.view.webContents } : undefined
  }

  webContentsForTab(id: string): WebContents | undefined {
    return this.ensureLive(this.tabs.find((t) => t.id === id))?.view?.webContents
  }

  private findTabOfKindByPath(kind: TabKind, path?: string): string | undefined {
    const wanted = canonicalPath(path)
    return this.tabs.find(
      (t) =>
        t.kind === kind &&
        (t.view || t.dormant) &&
        t.filePath &&
        !t.present &&
        canonicalPath(t.filePath) === wanted,
    )?.id
  }

  findDocsTabByPath(path?: string): string | undefined {
    return this.findTabOfKindByPath('docs', path)
  }

  findSheetsTab(): string | undefined {
    return this.tabs.find((t) => t.kind === 'sheets')?.id
  }

  findSheetsTabByPath(path?: string): string | undefined {
    return this.findTabOfKindByPath('sheets', path)
  }

  findSlidesTabByPath(path?: string): string | undefined {
    return this.findTabOfKindByPath('slides', path)
  }

  findPdfTabByPath(path?: string): string | undefined {
    return this.findTabOfKindByPath('pdf', path)
  }

  findMarkdownTabByPath(path?: string): string | undefined {
    return this.findTabOfKindByPath('markdown', path)
  }

  findHtmlTabByPath(path?: string): string | undefined {
    return this.findTabOfKindByPath('html', path)
  }

  /** the active tab's html view, if the active tab is html (html menu target) */
  activeHtmlTab(): { id: string; webContents: WebContents; filePath?: string } | undefined {
    const tab = this.tabs.find((t) => t.id === this.activeId)
    return tab?.kind === 'html' && tab.view && !tab.present
      ? { id: tab.id, webContents: tab.view.webContents, filePath: tab.filePath }
      : undefined
  }

  /** the active tab's markdown view, if the active tab is markdown (markdown menu target) */
  activeMarkdownTab(): { id: string; webContents: WebContents; filePath?: string } | undefined {
    const tab = this.tabs.find((t) => t.id === this.activeId)
    return tab?.kind === 'markdown' && tab.view
      ? { id: tab.id, webContents: tab.view.webContents, filePath: tab.filePath }
      : undefined
  }

  /** the active tab's pdf view, if the active tab is a pdf (pdf menu target) */
  activePdfTab(): { id: string; webContents: WebContents; filePath?: string } | undefined {
    const tab = this.tabs.find((t) => t.id === this.activeId)
    return tab?.kind === 'pdf' && tab.view
      ? { id: tab.id, webContents: tab.view.webContents, filePath: tab.filePath }
      : undefined
  }
}

/** the editor view for a tab rebuilt from its file (sleep/wake); null for kinds that cannot be */
function createViewFor(kind: TabKind, filePath: string | undefined): WebContentsView | null {
  if (!filePath) return null
  switch (kind) {
    case 'docs':
      return createDocsView(filePath)
    case 'sheets': {
      const view = createSheetsView({ includeAiHandlers: false, openingWorkbook: true })
      queueWorkbookForView(view.webContents, filePath)
      return view
    }
    case 'slides':
      return createSlidesView(filePath)
    case 'pdf':
      return createPdfView(filePath)
    case 'markdown':
      return createMarkdownView(filePath)
    case 'html':
      return createHtmlView(filePath)
    case 'whiteboard':
      return createWhiteboardView(filePath)
    default:
      return null
  }
}

/** release a view's renderer; docs needs its main-process bookkeeping dropped first */
function destroyView(kind: TabKind, view: WebContentsView): void {
  if (view.webContents.isDestroyed()) return
  if (kind === 'docs') teardownDocsRenderer(view.webContents)
  view.webContents.close()
}

/** test hooks: the sweep is minutes-scale by design, too slow for an e2e run */
function envNumber(name: string): number | undefined {
  const value = Number(process.env[name])
  return Number.isFinite(value) && value > 0 ? value : undefined
}

function appOverMemoryBudget(): boolean {
  try {
    const usedKB = app.getAppMetrics().reduce((sum, m) => sum + m.memory.workingSetSize, 0)
    return usedKB > process.getSystemMemoryInfo().total * MEMORY_BUDGET_SHARE
  } catch {
    return false
  }
}

export function canonicalPath(path: string | undefined): string | undefined {
  if (path === undefined) return undefined
  try {
    return realpathSync.native(path)
  } catch {
    return path
  }
}

/** The manual shares the shell's renderer bundle and preload: the view is just
    the shell renderer at ?mode=help. Dev serves it from the dev server, the
    packaged app from the `help` scheme root registered in shell main. */
function createHelpView(): WebContentsView {
  const view = new WebContentsView({
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  })
  view.webContents.setWindowOpenHandler(({ url }) => {
    const target = safeExternalUrl(url)
    if (target) void shell.openExternal(target)
    return { action: 'deny' }
  })
  void view.webContents.loadURL(
    rendererUrl(process.env.ELECTRON_RENDERER_URL, 'help', { mode: 'help' }),
  )
  return view
}
