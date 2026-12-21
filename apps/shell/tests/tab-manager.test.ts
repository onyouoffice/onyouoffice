import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CHAT_COLUMN_MIN_WIDTH } from '../src/shared/chat-column-layout'

vi.mock('node:fs', () => {
  const realpathSync = ((path?: string) => {
    if (path === undefined) return undefined
    if (path === '/real/file' || path === '/canonical/file' || path === '/REAL/FILE')
      return '/real/file'
    return path
  }) as typeof import('node:fs').realpathSync

  realpathSync.native = ((path?: string) => {
    if (path === undefined) return undefined
    if (path === '/real/file' || path === '/canonical/file' || path === '/REAL/FILE')
      return '/real/file'
    return path
  }) as typeof import('node:fs').realpathSync.native

  return { realpathSync }
})

/**
 * TabManager (src/main/tab-manager.ts): tab list state, activation,
 * close guards, and view lifecycle inside the shell's single window.
 * Electron and the per-module main entrypoints are mocked; only the
 * manager's own observable behavior is asserted.
 */

interface FakeWebContents {
  id: number
  on: ReturnType<typeof vi.fn>
  once: ReturnType<typeof vi.fn>
  close: ReturnType<typeof vi.fn>
  reload: ReturnType<typeof vi.fn>
  focus: ReturnType<typeof vi.fn>
  isDestroyed: ReturnType<typeof vi.fn>
  send: ReturnType<typeof vi.fn>
  isCrashed: ReturnType<typeof vi.fn>
  listeners: Map<string, () => void>
}

interface FakeView {
  webContents: FakeWebContents
  setVisible: ReturnType<typeof vi.fn>
  setBounds: ReturnType<typeof vi.fn>
  setBackgroundColor: ReturnType<typeof vi.fn>
}

let nextWebContentsId = 1

function makeFakeView(): FakeView {
  const listeners = new Map<string, () => void>()
  return {
    webContents: {
      id: nextWebContentsId++,
      listeners,
      on: vi.fn((event: string, handler: () => void) => {
        listeners.set(event, handler)
      }),
      once: vi.fn(),
      close: vi.fn(),
      reload: vi.fn(),
      focus: vi.fn(),
      isDestroyed: vi.fn(() => false),
      send: vi.fn(),
      isCrashed: vi.fn(() => false),
    },
    setVisible: vi.fn(),
    setBounds: vi.fn(),
    setBackgroundColor: vi.fn(),
  }
}

vi.mock('electron', () => ({
  BrowserWindow: class {},
  nativeTheme: { shouldUseDarkColors: true },
  // the manual's view is constructed inline in tab-manager (createHelpView),
  // unlike the editor views which arrive through mocked module factories, so
  // the electron mock itself must construct one. Self-contained: no outside
  // references (vi.mock factories run before the module body). The large id
  // stays clear of makeFakeView's counter.
  WebContentsView: class {
    webContents = {
      id: 900001,
      setWindowOpenHandler: () => ({ action: 'deny' as const }),
      loadURL: () => Promise.resolve(),
      focus: () => {},
      on: () => {},
      once: () => {},
      close: () => {},
      reload: () => {},
      isDestroyed: () => false,
      isCrashed: () => false,
    }
    setBounds = () => {}
    setVisible = () => {}
    setBackgroundColor = () => {}
  },
}))

const createDocsView = vi.fn(() => makeFakeView())
const docsQueryDirty = vi.fn(() => Promise.resolve(false))
const markDocsNewBlank = vi.fn()
const requestDocsClose = vi.fn(() => Promise.resolve(true))
const setActiveDocsResolver = vi.fn()
const teardownDocsRenderer = vi.fn()

vi.mock('../../docs/src/main/docs-main', () => ({
  createDocsView: (...args: unknown[]) => createDocsView(...(args as [])),
  docsQueryDirty: (...args: unknown[]) => docsQueryDirty(...(args as [])),
  markDocsNewBlank: (...args: unknown[]) => markDocsNewBlank(...args),
  requestDocsClose: (...args: unknown[]) => requestDocsClose(...(args as [])),
  setActiveDocsResolver: (...args: unknown[]) => setActiveDocsResolver(...args),
  teardownDocsRenderer: (...args: unknown[]) => teardownDocsRenderer(...args),
}))

const createPdfView = vi.fn(() => makeFakeView())
const pdfIsDirty = vi.fn(() => false)
const clearPdfDirty = vi.fn()
const requestPdfClose = vi.fn(() => Promise.resolve(true))

vi.mock('../../pdf/src/main/pdf-main', () => ({
  createPdfView: (...args: unknown[]) => createPdfView(...(args as [])),
  pdfIsDirty: (...args: unknown[]) => pdfIsDirty(...(args as [])),
  clearPdfDirty: (...args: unknown[]) => clearPdfDirty(...(args as [])),
  requestPdfClose: (...args: unknown[]) => requestPdfClose(...(args as [])),
}))

const createSheetsView = vi.fn(() => makeFakeView())
const nudgeQueuedWorkbook = vi.fn()
const queueWorkbookForView = vi.fn()
const requestSheetsClose = vi.fn(() => Promise.resolve(true))
const setActiveSheetsWebContents = vi.fn()
const setSheetsNewBlank = vi.fn()
const sheetsPendingEditCount = vi.fn(() => 0)

vi.mock('../../sheets/src/main/sheets-main', () => ({
  createSheetsView: (...args: unknown[]) => createSheetsView(...(args as [])),
  nudgeQueuedWorkbook: (...args: unknown[]) => nudgeQueuedWorkbook(...args),
  queueWorkbookForView: (...args: unknown[]) => queueWorkbookForView(...args),
  requestSheetsClose: (...args: unknown[]) => requestSheetsClose(...(args as [])),
  setActiveSheetsWebContents: (...args: unknown[]) => setActiveSheetsWebContents(...args),
  setSheetsNewBlank: (...args: unknown[]) => setSheetsNewBlank(...args),
  sheetsPendingEditCount: (...args: unknown[]) => sheetsPendingEditCount(...(args as [])),
}))

const createSlidesView = vi.fn(() => makeFakeView())
const requestSlidesClose = vi.fn(() => Promise.resolve(true))
const setActiveSlidesWebContents = vi.fn()
const slidesIsDirty = vi.fn(() => false)

vi.mock('../../slides/src/main/slides-main', () => ({
  createSlidesView: (...args: unknown[]) => createSlidesView(...(args as [])),
  requestSlidesClose: (...args: unknown[]) => requestSlidesClose(...(args as [])),
  setActiveSlidesWebContents: (...args: unknown[]) => setActiveSlidesWebContents(...args),
  slidesIsDirty: (...args: unknown[]) => slidesIsDirty(...(args as [])),
}))

const createMarkdownView = vi.fn(() => makeFakeView())
const markdownIsDirty = vi.fn(() => false)
const requestMarkdownClose = vi.fn(() => Promise.resolve(true))

vi.mock('../../markdown/src/main/markdown-main', () => ({
  createMarkdownView: (...args: unknown[]) => createMarkdownView(...(args as [])),
  markdownIsDirty: (...args: unknown[]) => markdownIsDirty(...(args as [])),
  requestMarkdownClose: (...args: unknown[]) => requestMarkdownClose(...(args as [])),
}))

const createHtmlView = vi.fn(() => makeFakeView())
const createHtmlPresentView = vi.fn(() => makeFakeView())
const htmlIsDirty = vi.fn(() => false)
const requestHtmlClose = vi.fn(() => Promise.resolve(true))

vi.mock('../../html/src/main/html-main', () => ({
  createHtmlView: (...args: unknown[]) => createHtmlView(...(args as [])),
  createHtmlPresentView: (...args: unknown[]) => createHtmlPresentView(...(args as [])),
  htmlIsDirty: (...args: unknown[]) => htmlIsDirty(...(args as [])),
  requestHtmlClose: (...args: unknown[]) => requestHtmlClose(...(args as [])),
}))

const createWhiteboardView = vi.fn(() => makeFakeView())
const whiteboardIsDirty = vi.fn(() => false)
const requestWhiteboardClose = vi.fn(() => Promise.resolve(true))

vi.mock('../../whiteboard/src/main/whiteboard-main', () => ({
  createWhiteboardView: (...args: unknown[]) => createWhiteboardView(...(args as [])),
  whiteboardIsDirty: (...args: unknown[]) => whiteboardIsDirty(...(args as [])),
  requestWhiteboardClose: (...args: unknown[]) => requestWhiteboardClose(...(args as [])),
}))

import { TabManager } from '../src/main/tab-manager'
import type { TabKind } from '../src/shared/tabs-api'

const TAB_STRIP_HEIGHT = 40
const WINDOW_WIDTH = 800
const WINDOW_HEIGHT = 600

interface FakeShellWindow {
  on: ReturnType<typeof vi.fn>
  webContents: { once: ReturnType<typeof vi.fn>; focus: ReturnType<typeof vi.fn> }
  isDestroyed: ReturnType<typeof vi.fn>
  isFocused: ReturnType<typeof vi.fn>
  isVisible: ReturnType<typeof vi.fn>
  isMinimized: ReturnType<typeof vi.fn>
  getContentBounds: () => { x: number; y: number; width: number; height: number }
  contentView: {
    addChildView: ReturnType<typeof vi.fn>
    removeChildView: ReturnType<typeof vi.fn>
  }
}

function makeShellWindow(): FakeShellWindow {
  return {
    on: vi.fn(),
    webContents: { once: vi.fn(), focus: vi.fn() },
    isDestroyed: vi.fn(() => false),
    isFocused: vi.fn(() => true),
    isVisible: vi.fn(() => true),
    isMinimized: vi.fn(() => false),
    getContentBounds: () => ({ x: 0, y: 0, width: WINDOW_WIDTH, height: WINDOW_HEIGHT }),
    contentView: { addChildView: vi.fn(), removeChildView: vi.fn() },
  }
}

let shellWindow: FakeShellWindow
let onChanged: ReturnType<typeof vi.fn>
let applyMenuFor: ReturnType<typeof vi.fn>
let manager: TabManager

function lastCreatedView(factory: ReturnType<typeof vi.fn>): FakeView {
  return factory.mock.results.at(-1)!.value as FakeView
}

/** fire the view's once('did-finish-load') handlers, as its first page finishing would */
function finishLoading(view: FakeView): void {
  for (const [event, handler] of view.webContents.once.mock.calls)
    if (event === 'did-finish-load') (handler as () => void)()
}

beforeEach(() => {
  vi.clearAllMocks()
  nextWebContentsId = 1
  docsQueryDirty.mockImplementation(() => Promise.resolve(false))
  requestDocsClose.mockImplementation(() => Promise.resolve(true))
  pdfIsDirty.mockImplementation(() => false)
  sheetsPendingEditCount.mockImplementation(() => 0)
  slidesIsDirty.mockImplementation(() => false)
  shellWindow = makeShellWindow()
  onChanged = vi.fn()
  applyMenuFor = vi.fn()
  manager = new TabManager(
    shellWindow as never,
    () => onChanged(),
    (kind) => applyMenuFor(kind),
  )
})

describe('initial state', () => {
  it('starts with only the non-closable, active Home tab', () => {
    expect(manager.list()).toEqual([
      { id: 'home', kind: 'home', title: 'Onyou Office', closable: false, active: true },
    ])
  })
})

describe('Home chat and spreadsheet transitions', () => {
  const width = CHAT_COLUMN_MIN_WIDTH
  const sheet = {
    x: width,
    y: TAB_STRIP_HEIGHT,
    width: WINDOW_WIDTH - width,
    height: WINDOW_HEIGHT - TAB_STRIP_HEIGHT,
  }
  function open(ready: () => Promise<void>, motion = true) {
    manager.sheetHandoff = { ready, motion: () => motion }
    const id = manager.openSheetsTab(undefined, { fromChat: true })
    const view = lastCreatedView(createSheetsView)
    Object.assign(view, { getBounds: () => sheet })
    manager.setChatColumnWidth(width)
    return { id, view }
  }

  it('keeps the loading view outside the window and uses the latest chat width when ready', async () => {
    const { id, view } = open(() => Promise.resolve())
    manager.activateTab(id)
    expect(manager.list().find((t) => t.active)?.preparingSheet).toBe(true)
    expect(view.setBounds.mock.calls.every(([rect]) => rect.x === WINDOW_WIDTH)).toBe(true)
    expect(view.webContents.focus).not.toHaveBeenCalled()
    await Promise.resolve()
    expect(manager.list().find((t) => t.active)?.preparingSheet).toBeUndefined()
    expect(view.setBounds).toHaveBeenLastCalledWith(sheet, {
      animate: { duration: 260, easing: 'ease-out' },
    })
  })

  it('ignores the earlier wait after switching away and reopening the same sheet', async () => {
    const resolve: (() => void)[] = []
    const { id, view } = open(() => new Promise<void>((done) => resolve.push(done)))
    manager.activateTab('home')
    manager.activateTab(id)
    resolve[0]()
    await Promise.resolve()
    expect(view.setBounds).toHaveBeenLastCalledWith({ ...sheet, x: WINDOW_WIDTH })
    expect(manager.list().find((t) => t.active)?.preparingSheet).toBe(true)
    resolve[1]()
    await Promise.resolve()
    expect(view.setBounds.mock.calls.at(-1)?.[0]).toEqual(sheet)
  })

  it('waits even with reduced motion and reveals an error without animating', async () => {
    const { view } = open(() => Promise.reject(new Error('workbook unavailable')), false)
    expect(view.setBounds).toHaveBeenLastCalledWith({ ...sheet, x: WINDOW_WIDTH })
    await Promise.resolve()
    expect(view.setBounds).toHaveBeenLastCalledWith(sheet)
    manager.activateTab('home')
    expect(view.setVisible).toHaveBeenLastCalledWith(false)
  })

  it('keeps a reopened sheet visible when its earlier exit would have finished', async () => {
    vi.useFakeTimers()
    try {
      const { id, view } = open(() => Promise.resolve())
      await Promise.resolve()
      manager.activateTab('home')
      expect(view.setVisible).toHaveBeenLastCalledWith(true)
      expect(view.setBounds).toHaveBeenLastCalledWith(
        { ...sheet, x: WINDOW_WIDTH },
        { animate: { duration: 210, easing: 'ease-in-out' } },
      )
      manager.activateTab(id)
      await Promise.resolve()
      vi.advanceTimersByTime(300)
      expect(view.setVisible).toHaveBeenLastCalledWith(true)
      expect(view.webContents.close).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it('removes a closed tab immediately and releases the outgoing view exactly once', async () => {
    vi.useFakeTimers()
    try {
      const { id, view } = open(() => Promise.resolve())
      await Promise.resolve()
      manager.closeTabWithoutPrompt(id)
      expect(manager.list().map((t) => t.id)).toEqual(['home'])
      expect(view.webContents.close).not.toHaveBeenCalled()
      vi.advanceTimersByTime(300)
      expect(shellWindow.contentView.removeChildView).toHaveBeenCalledWith(view)
      expect(view.webContents.close).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('opening tabs', () => {
  it('focuses the help tab already open instead of opening a second one', () => {
    // F1 is a toggle-shaped key in practice: press it, read something, press it
    // again. The help tab is closable (only Home is not), so a second copy is
    // never what the reader meant.
    const first = manager.openHelpTab()
    expect(manager.list()).toHaveLength(2)
    const second = manager.openHelpTab()
    expect(second).toBe(first)
    expect(manager.list()).toHaveLength(2)
    expect(manager.list()[1]).toMatchObject({ id: first, kind: 'help', active: true })
    expect(shellWindow.contentView.addChildView).toHaveBeenCalledTimes(1)
  })

  it('reactivates the help tab when another tab took over', () => {
    const helpId = manager.openHelpTab()
    const docsId = manager.openDocsTab()
    expect(manager.list().find((t) => t.id === docsId)?.active).toBe(true)
    manager.openHelpTab()
    expect(manager.list().find((t) => t.id === helpId)?.active).toBe(true)
    expect(manager.list().find((t) => t.id === docsId)?.active).toBe(false)
  })

  it('opens a fresh help tab once the previous one was closed', () => {
    const first = manager.openHelpTab()
    manager.closeTabWithoutPrompt(first)
    const second = manager.openHelpTab()
    expect(second).not.toBe(first)
    expect(manager.list().filter((t) => t.kind === 'help')).toHaveLength(1)
  })

  it('drops a tab whose renderer died while its close prompt was still waiting', () => {
    docsQueryDirty.mockImplementation(() => new Promise(() => {}))
    const id = manager.openDocsTab()
    void manager.closeTab(id)
    expect(manager.closeTabWithoutPrompt(id)).toBe(false)
    expect(manager.closeDeadTab(id)).toBe(true)
    expect(manager.list().some((t) => t.id === id)).toBe(false)
    expect(manager.closeDeadTab(id)).toBe(false)
  })

  it('opens a docs tab, activates it, and attaches its view to the window', () => {
    const id = manager.openDocsTab()
    const tabs = manager.list()
    expect(tabs).toHaveLength(2)
    expect(tabs[1]).toMatchObject({
      id,
      kind: 'docs',
      title: 'Onyou Office Docs',
      closable: true,
      active: true,
    })
    expect(tabs[0].active).toBe(false)
    expect(shellWindow.contentView.addChildView).toHaveBeenCalledTimes(1)
    expect(applyMenuFor).toHaveBeenLastCalledWith('docs')
    expect(onChanged).toHaveBeenCalled()
  })

  it('titles file-backed tabs with the file basename', () => {
    manager.openDocsTab('/tmp/report.docx')
    manager.openSheetsTab('/tmp/budget.xlsx')
    manager.openSlidesTab('/tmp/deck.pptx')
    manager.openPdfTab('/tmp/scan.pdf')
    expect(manager.list().map((t) => t.title)).toEqual([
      'Onyou Office',
      'report.docx',
      'budget.xlsx',
      'deck.pptx',
      'scan.pdf',
    ])
  })

  it('inserts a new Docs tab after the targeted Docs tab before publishing the order', () => {
    const first = manager.openDocsTab('/tmp/a.docx')
    const last = manager.openDocsTab('/tmp/b.docx')
    const publishedOrders: string[][] = []
    onChanged.mockImplementation(() => publishedOrders.push(manager.list().map((tab) => tab.id)))

    const dropped = manager.openDocsTab('/tmp/résumé #1.docx', { afterTabId: first })

    expect(publishedOrders).toEqual([['home', first, dropped, last]])
    expect(manager.list().find((tab) => tab.active)?.id).toBe(dropped)
  })

  it('appends a dropped Docs tab when the targeted tab has closed', () => {
    const closed = manager.openDocsTab('/tmp/closed.docx')
    const remaining = manager.openDocsTab('/tmp/remaining.docx')
    manager.closeTabWithoutPrompt(closed)

    const dropped = manager.openDocsTab('/tmp/dropped.docx', { afterTabId: closed })

    expect(manager.list().map((tab) => tab.id)).toEqual(['home', remaining, dropped])
  })

  it('uses module default titles for pathless tabs', () => {
    manager.openSheetsTab()
    manager.openSlidesTab()
    expect(manager.list().map((t) => t.title)).toEqual([
      'Onyou Office',
      'Onyou Office Sheets',
      'Onyou Office Slides',
    ])
  })

  it('assigns unique, monotonic tab ids', () => {
    const a = manager.openDocsTab()
    const b = manager.openSheetsTab()
    expect(a).not.toBe(b)
    expect(a).toBe('t1')
    expect(b).toBe('t2')
  })

  it('forwards the new-blank flag to the module', () => {
    manager.openDocsTab(undefined, { newBlank: true })
    expect(markDocsNewBlank).toHaveBeenCalledTimes(1)
    manager.openSheetsTab(undefined, { newBlank: true })
    expect(setSheetsNewBlank).toHaveBeenCalledTimes(1)
  })
})

describe('spare sheets view', () => {
  it('does not warm Sheets during Home or Docs sessions', () => {
    vi.useFakeTimers()
    try {
      const homeLoaded = shellWindow.webContents.once.mock.calls.find(
        ([event]) => event === 'did-finish-load',
      )
      ;(homeLoaded?.[1] as (() => void) | undefined)?.()
      vi.advanceTimersByTime(5000)
      manager.openDocsTab('/tmp/report.docx')
      vi.advanceTimersByTime(5000)
      expect(createSheetsView).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it('warms a spare while Sheets is active and hands it to the next open', () => {
    vi.useFakeTimers()
    try {
      manager.openSheetsTab('/tmp/first.xlsx')
      expect(createSheetsView).toHaveBeenCalledTimes(1)
      vi.advanceTimersByTime(3000)
      expect(createSheetsView).toHaveBeenCalledTimes(2)
      const spare = lastCreatedView(createSheetsView)
      finishLoading(spare)
      expect(shellWindow.contentView.addChildView).toHaveBeenCalledWith(spare)
      expect(spare.setVisible).toHaveBeenLastCalledWith(false)
      expect(manager.list()).toHaveLength(2)

      manager.openSheetsTab('/tmp/budget.xlsx')
      expect(createSheetsView).toHaveBeenCalledTimes(2)
      expect(queueWorkbookForView).toHaveBeenCalledWith(spare.webContents, '/tmp/budget.xlsx')
      expect(nudgeQueuedWorkbook).toHaveBeenCalledWith(spare.webContents)
      expect(spare.setVisible).toHaveBeenLastCalledWith(true)
      expect(manager.list()[2]).toMatchObject({
        kind: 'sheets',
        title: 'budget.xlsx',
        active: true,
      })

      vi.advanceTimersByTime(3000)
      expect(createSheetsView).toHaveBeenCalledTimes(3)
      expect(lastCreatedView(createSheetsView)).not.toBe(spare)
      expect(setActiveSheetsWebContents).toHaveBeenLastCalledWith(spare.webContents)
    } finally {
      vi.useRealTimers()
    }
  })

  it('tells an adopted spare the chat column state so its Chat button shows', () => {
    vi.useFakeTimers()
    try {
      manager.openSheetsTab('/tmp/first.xlsx')
      vi.advanceTimersByTime(3000)
      const spare = lastCreatedView(createSheetsView)
      manager.setChatColumnWidth(380)
      const stateCalls = () =>
        spare.webContents.send.mock.calls.filter(([channel]) => channel === 'chat-column:state')
      expect(stateCalls()).toEqual([])
      manager.openSheetsTab(undefined, { newBlank: true })
      expect(stateCalls().at(-1)).toEqual(['chat-column:state', true, true])
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps a loading spare off the window so it cannot take keyboard focus', () => {
    vi.useFakeTimers()
    try {
      manager.openSheetsTab()
      vi.advanceTimersByTime(3000)
      const spare = lastCreatedView(createSheetsView)
      const attached = () =>
        shellWindow.contentView.addChildView.mock.calls.some(([view]) => view === spare)
      expect(attached()).toBe(false)
      finishLoading(spare)
      expect(attached()).toBe(true)
      expect(spare.setVisible).toHaveBeenLastCalledWith(false)
      expect(spare.webContents.focus).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it('attaches a spare handed out before its page loaded, once', () => {
    vi.useFakeTimers()
    try {
      manager.openSheetsTab()
      vi.advanceTimersByTime(3000)
      const spare = lastCreatedView(createSheetsView)
      manager.openSheetsTab()
      expect(shellWindow.contentView.addChildView).toHaveBeenCalledWith(spare)
      finishLoading(spare)
      const attaches = shellWindow.contentView.addChildView.mock.calls.filter(
        ([view]) => view === spare,
      )
      expect(attaches).toHaveLength(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('creates a fresh view when no spare is ready and does not nudge it', () => {
    manager.openSheetsTab('/tmp/budget.xlsx')
    expect(createSheetsView).toHaveBeenCalledTimes(1)
    expect(createSheetsView).toHaveBeenCalledWith({
      includeAiHandlers: false,
      openingWorkbook: true,
    })
    expect(nudgeQueuedWorkbook).not.toHaveBeenCalled()
  })

  it('starts a new blank view without the opening state', () => {
    manager.openSheetsTab()
    expect(createSheetsView).toHaveBeenCalledWith({
      includeAiHandlers: false,
      openingWorkbook: false,
    })
  })

  it('drops a spare whose renderer died instead of handing it out', () => {
    vi.useFakeTimers()
    try {
      manager.openSheetsTab()
      vi.advanceTimersByTime(3000)
      const spare = lastCreatedView(createSheetsView)
      const gone = spare.webContents.once.mock.calls.find(
        ([event]) => event === 'render-process-gone',
      )
      ;(gone![1] as () => void)()
      expect(spare.webContents.close).toHaveBeenCalledTimes(1)
      manager.openSheetsTab()
      expect(createSheetsView).toHaveBeenCalledTimes(3)
    } finally {
      vi.useRealTimers()
    }
  })

  it('cancels a pending spare and closes an existing spare on leaving Sheets', () => {
    vi.useFakeTimers()
    try {
      const sheetsId = manager.openSheetsTab()
      manager.openDocsTab()
      vi.advanceTimersByTime(3000)
      expect(createSheetsView).toHaveBeenCalledTimes(1)

      manager.activateTab(sheetsId)
      vi.advanceTimersByTime(3000)
      expect(createSheetsView).toHaveBeenCalledTimes(2)
      const spare = lastCreatedView(createSheetsView)
      finishLoading(spare)
      manager.activateTab('home')
      expect(shellWindow.contentView.removeChildView).toHaveBeenCalledWith(spare)
      expect(spare.webContents.close).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('stays off under GENOFFICE_NO_SPARE_VIEW', () => {
    vi.stubEnv('GENOFFICE_NO_SPARE_VIEW', '1')
    vi.useFakeTimers()
    try {
      manager.openSheetsTab()
      vi.advanceTimersByTime(5000)
      expect(createSheetsView).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
      vi.unstubAllEnvs()
    }
  })
})

describe('activation', () => {
  it('shows only the activated tab view and lays it out below the tab strip', () => {
    const docsId = manager.openDocsTab()
    const docsView = lastCreatedView(createDocsView)
    manager.openSheetsTab()
    const sheetsView = lastCreatedView(createSheetsView)

    manager.activateTab(docsId)
    expect(docsView.setVisible).toHaveBeenLastCalledWith(true)
    expect(sheetsView.setVisible).toHaveBeenLastCalledWith(false)
    expect(docsView.setBounds).toHaveBeenLastCalledWith({
      x: 0,
      y: TAB_STRIP_HEIGHT,
      width: WINDOW_WIDTH,
      height: WINDOW_HEIGHT - TAB_STRIP_HEIGHT,
    })
    expect(manager.list().find((t) => t.id === docsId)?.active).toBe(true)
  })

  it('hands keyboard focus to the activated view so typing works right after open/switch', () => {
    const docsId = manager.openDocsTab()
    const docsView = lastCreatedView(createDocsView)
    expect(docsView.webContents.focus).toHaveBeenCalled()

    docsView.webContents.focus.mockClear()
    manager.activateTab('home')
    expect(shellWindow.webContents.focus).toHaveBeenCalled()
    manager.activateTab(docsId)
    expect(docsView.webContents.focus).toHaveBeenCalledTimes(1)
  })

  it('does not steal OS focus for a background open (window unfocused)', () => {
    shellWindow.isFocused.mockReturnValue(false)
    manager.openDocsTab()
    const docsView = lastCreatedView(createDocsView)
    expect(docsView.webContents.focus).not.toHaveBeenCalled()

    // the window `focus` handler runs it once the user comes back
    shellWindow.isFocused.mockReturnValue(true)
    manager.focusActiveView()
    expect(docsView.webContents.focus).toHaveBeenCalledTimes(1)
  })

  it('ignores activation of unknown tab ids', () => {
    onChanged.mockClear()
    manager.activateTab('nope')
    expect(onChanged).not.toHaveBeenCalled()
    expect(manager.list()[0].active).toBe(true)
  })

  it('routes the active webContents to the matching module', () => {
    manager.openSheetsTab()
    const sheetsView = lastCreatedView(createSheetsView)
    expect(setActiveSheetsWebContents).toHaveBeenLastCalledWith(sheetsView.webContents)

    manager.openSlidesTab()
    const slidesView = lastCreatedView(createSlidesView)
    expect(setActiveSlidesWebContents).toHaveBeenLastCalledWith(slidesView.webContents)
  })

  it('lets the active view cover the tab strip during HTML fullscreen', () => {
    manager.openSlidesTab()
    const view = lastCreatedView(createSlidesView)
    view.webContents.listeners.get('enter-html-full-screen')!()
    expect(view.setBounds).toHaveBeenLastCalledWith({
      x: 0,
      y: 0,
      width: WINDOW_WIDTH,
      height: WINDOW_HEIGHT,
    })
    view.webContents.listeners.get('leave-html-full-screen')!()
    expect(view.setBounds).toHaveBeenLastCalledWith({
      x: 0,
      y: TAB_STRIP_HEIGHT,
      width: WINDOW_WIDTH,
      height: WINDOW_HEIGHT - TAB_STRIP_HEIGHT,
    })
  })
})

describe('window resize layout', () => {
  function resizeHandler(): () => void {
    const call = shellWindow.on.mock.calls.find((c) => c[0] === 'resize')
    expect(call).toBeDefined()
    return call![1] as () => void
  }

  it('re-lays out after resize bounds settle (Linux/X11 stale getContentBounds)', async () => {
    // On X11, `resize` fires before the WM applies maximize bounds, so the first
    // layout still sees the pre-maximize size. The deferred layout must pick up
    // the real size on the next turn (see issue #15).
    manager.openSheetsTab()
    const view = lastCreatedView(createSheetsView)
    view.setBounds.mockClear()

    let width = WINDOW_WIDTH
    let height = WINDOW_HEIGHT
    shellWindow.getContentBounds = () => ({ x: 0, y: 0, width, height })

    resizeHandler()()
    expect(view.setBounds).toHaveBeenLastCalledWith({
      x: 0,
      y: TAB_STRIP_HEIGHT,
      width: WINDOW_WIDTH,
      height: WINDOW_HEIGHT - TAB_STRIP_HEIGHT,
    })

    // Bounds update after the synchronous layout, as on X11 maximize.
    width = 1920
    height = 1080
    await new Promise<void>((resolve) => setImmediate(resolve))

    expect(view.setBounds).toHaveBeenLastCalledWith({
      x: 0,
      y: TAB_STRIP_HEIGHT,
      width: 1920,
      height: 1080 - TAB_STRIP_HEIGHT,
    })
    expect(view.setBounds).toHaveBeenCalledTimes(2)
  })

  it('skips deferred layout after the shell window is destroyed', async () => {
    manager.openSheetsTab()
    const view = lastCreatedView(createSheetsView)
    view.setBounds.mockClear()

    resizeHandler()()
    expect(view.setBounds).toHaveBeenCalledTimes(1)

    shellWindow.isDestroyed.mockReturnValue(true)
    await new Promise<void>((resolve) => setImmediate(resolve))
    expect(view.setBounds).toHaveBeenCalledTimes(1)
  })
})

describe('closing tabs', () => {
  it('never closes the Home tab', async () => {
    await manager.closeTab('home')
    expect(manager.list()).toHaveLength(1)

    manager.openHomeTab()
    manager.closeActiveTab()
    await Promise.resolve()
    expect(manager.list()).toHaveLength(1)
  })

  it('returns to chat when closing its active document, leaving other tabs open', async () => {
    const other = manager.openSheetsTab()
    const doc = manager.openSlidesTab()
    manager.markChatTab(doc, 'chat-one')
    await manager.closeTab(doc)
    expect(manager.list().map((tab) => tab.id)).toEqual(['home', other])
    expect(manager.list().find((t) => t.active)?.id).toBe('home')
  })

  it.each([
    ['openDocsTab', 'docx'],
    ['openSheetsTab', 'csv'],
    ['openSlidesTab', 'pptx'],
    ['openHtmlTab', 'htm'],
    ['openMarkdownTab', 'txt'],
    ['openPdfTab', 'pdf'],
  ] as const)(
    'returns to chat without marking a reopened file as edited via %s',
    async (open, ext) => {
      manager.openSheetsTab()
      const id = manager[open]('/tmp/file.' + ext)
      manager.linkChatDocument(id, 'linked')
      const tab = manager.list().find((t) => t.id === id)
      expect(tab?.linkedChat).toBe('linked')
      expect(tab?.chat).toBeUndefined()
      await manager.closeTab(id)
      expect(manager.list().find((t) => t.active)?.id).toBe('home')
    },
  )

  it('removes a clean tab and falls back to the previous tab', async () => {
    manager.openSheetsTab()
    const sheetsView = lastCreatedView(createSheetsView)
    const slidesId = manager.openSlidesTab()

    await manager.closeTab(slidesId)
    const tabs = manager.list()
    expect(tabs.map((t) => t.id)).toEqual(['home', 't1'])
    expect(tabs[1].active).toBe(true)
    expect(sheetsView.setVisible).toHaveBeenLastCalledWith(true)
  })

  it('keeps the current tab active when closing a background tab', async () => {
    const sheetsId = manager.openSheetsTab()
    const slidesId = manager.openSlidesTab()
    await manager.closeTab(sheetsId)
    expect(manager.list().find((t) => t.id === slidesId)?.active).toBe(true)
  })

  it('detaches and destroys non-docs views on close', async () => {
    const id = manager.openSheetsTab()
    const view = lastCreatedView(createSheetsView)
    await manager.closeTab(id)
    expect(shellWindow.contentView.removeChildView).toHaveBeenCalledWith(view)
    expect(view.webContents.close).toHaveBeenCalledTimes(1)
  })

  it('closes its active, background and spare renderers when the window closes', () => {
    vi.useFakeTimers()
    try {
      manager.openDocsTab('/tmp/report.docx')
      const docsView = lastCreatedView(createDocsView)
      manager.openSheetsTab('/tmp/budget.xlsx')
      const sheetsView = lastCreatedView(createSheetsView)
      vi.runOnlyPendingTimers()
      const spare = lastCreatedView(createSheetsView)
      expect(spare).not.toBe(sheetsView)
      finishLoading(spare)

      shellWindow.isDestroyed.mockReturnValue(true)
      const closedListeners = shellWindow.on.mock.calls
        .filter(([event]) => event === 'closed')
        .map(([, handler]) => handler as () => void)
      for (const handler of closedListeners) handler()

      expect(teardownDocsRenderer).toHaveBeenCalledWith(docsView.webContents)
      for (const view of [docsView, sheetsView, spare]) {
        expect(view.webContents.close).toHaveBeenCalledTimes(1)
      }
      expect(shellWindow.contentView.removeChildView).not.toHaveBeenCalled()
      expect(manager.openFilePaths()).toEqual(['/tmp/report.docx', '/tmp/budget.xlsx'])
    } finally {
      vi.useRealTimers()
    }
  })

  it('resolves no active docs renderer once the window closed under an active docs tab', () => {
    manager.openDocsTab('/tmp/report.docx')
    const docsView = lastCreatedView(createDocsView)
    const resolve = setActiveDocsResolver.mock.calls.at(-1)![0] as () => unknown
    expect(resolve()).toBe(docsView.webContents)

    shellWindow.isDestroyed.mockReturnValue(true)
    for (const [event, handler] of shellWindow.on.mock.calls) {
      if (event === 'closed') (handler as () => void)()
    }

    expect(() => resolve()).not.toThrow()
    expect(resolve()).toBeNull()
  })

  it('resolves no active docs renderer once its webContents is destroyed', () => {
    manager.openDocsTab('/tmp/report.docx')
    const docsView = lastCreatedView(createDocsView)
    const resolve = setActiveDocsResolver.mock.calls.at(-1)![0] as () => unknown
    docsView.webContents.isDestroyed.mockReturnValue(true)
    expect(resolve()).toBeNull()
  })

  it('tears down the docs bookkeeping, then destroys the docs renderer on close', async () => {
    const id = manager.openDocsTab()
    const view = lastCreatedView(createDocsView)
    await manager.closeTab(id)
    expect(shellWindow.contentView.removeChildView).toHaveBeenCalledWith(view)
    expect(teardownDocsRenderer).toHaveBeenCalledWith(view.webContents)
    expect(view.webContents.close).toHaveBeenCalledTimes(1)
  })

  it('closes a clean docs tab after the async dirty query says clean', async () => {
    const id = manager.openDocsTab()
    await manager.closeTab(id)
    expect(docsQueryDirty).toHaveBeenCalledTimes(1)
    expect(requestDocsClose).not.toHaveBeenCalled()
    expect(manager.list()).toHaveLength(1)
  })

  it('keeps a dirty docs tab open when the user cancels the close guard', async () => {
    docsQueryDirty.mockImplementation(() => Promise.resolve(true))
    requestDocsClose.mockImplementation(() => Promise.resolve(false))
    const id = manager.openDocsTab()
    await manager.closeTab(id)
    expect(requestDocsClose).toHaveBeenCalledTimes(1)
    expect(manager.list().map((t) => t.id)).toEqual(['home', id])
  })

  it('activates a dirty background tab before showing its close guard', async () => {
    sheetsPendingEditCount.mockImplementation(() => 1)
    requestSheetsClose.mockImplementation(() => Promise.resolve(false))
    const sheetsId = manager.openSheetsTab()
    manager.openSlidesTab()

    await manager.closeTab(sheetsId)
    expect(requestSheetsClose).toHaveBeenCalledTimes(1)
    // the guarded tab was brought into view for the prompt
    expect(manager.list().find((t) => t.id === sheetsId)?.active).toBe(true)
  })

  it('closes a dirty sheets tab when the guard resolves true', async () => {
    sheetsPendingEditCount.mockImplementation(() => 1)
    requestSheetsClose.mockImplementation(() => Promise.resolve(true))
    const id = manager.openSheetsTab()
    await manager.closeTab(id)
    expect(manager.list()).toHaveLength(1)
  })

  it('does not stack close guards while one prompt is pending', async () => {
    sheetsPendingEditCount.mockImplementation(() => 1)
    let resolveGuard!: (ok: boolean) => void
    requestSheetsClose.mockImplementation(
      () =>
        new Promise<boolean>((resolve) => {
          resolveGuard = resolve
        }),
    )
    const id = manager.openSheetsTab()
    const first = manager.closeTab(id)
    const second = manager.closeTab(id)
    resolveGuard(true)
    await Promise.all([first, second])
    expect(requestSheetsClose).toHaveBeenCalledTimes(1)
    expect(manager.list()).toHaveLength(1)
  })
})

describe('file path bookkeeping', () => {
  it('updates the tab title when a module opens a file in an existing tab', () => {
    manager.openDocsTab()
    const view = lastCreatedView(createDocsView)
    manager.setTabFileFor(view.webContents.id, '/tmp/final.docx')
    expect(manager.list()[1].title).toBe('final.docx')
    expect(manager.findDocsTabByPath('/tmp/final.docx')).toBe('t1')
  })

  it('ignores setTabFileFor for unknown webContents', () => {
    onChanged.mockClear()
    manager.setTabFileFor(999, '/tmp/x.docx')
    expect(onChanged).not.toHaveBeenCalled()
  })

  it('renames matching tabs and reports the affected views', () => {
    manager.openDocsTab('/tmp/old.docx')
    const view = lastCreatedView(createDocsView)
    const affected = manager.renameTabFile('/tmp/old.docx', '/tmp/new.docx')
    expect(affected).toEqual([{ kind: 'docs', webContents: view.webContents }])
    expect(manager.list()[1].title).toBe('new.docx')
    expect(manager.findDocsTabByPath('/tmp/new.docx')).toBe('t1')
    expect(manager.findDocsTabByPath('/tmp/old.docx')).toBeUndefined()
  })

  it('returns no affected views when nothing matches a rename', () => {
    onChanged.mockClear()
    expect(manager.renameTabFile('/tmp/none.docx', '/tmp/new.docx')).toEqual([])
    expect(onChanged).not.toHaveBeenCalled()
  })

  /**
   * One case per TabKind a file can live in. The shell dispatches a rename to a
   * per-app hook on the kind renameTabFile reports, so a kind with no case here
   * is a kind whose editor would silently keep saving to the old path. `home`
   * carries no file, so it gets the negative case below instead of a positive
   * one.
   */
  const RENAMABLE: {
    kind: Exclude<TabKind, 'home'>
    file: string
    renamed: string
    open: () => FakeView
  }[] = [
    {
      kind: 'docs',
      file: '/tmp/one.docx',
      renamed: '/tmp/two.docx',
      open: () => {
        manager.openDocsTab('/tmp/one.docx')
        return lastCreatedView(createDocsView)
      },
    },
    {
      kind: 'sheets',
      file: '/tmp/one.xlsx',
      renamed: '/tmp/two.xlsx',
      open: () => {
        manager.openSheetsTab('/tmp/one.xlsx')
        return lastCreatedView(createSheetsView)
      },
    },
    {
      kind: 'slides',
      file: '/tmp/one.pptx',
      renamed: '/tmp/two.pptx',
      open: () => {
        manager.openSlidesTab('/tmp/one.pptx')
        return lastCreatedView(createSlidesView)
      },
    },
    {
      kind: 'pdf',
      file: '/tmp/one.pdf',
      renamed: '/tmp/two.pdf',
      open: () => {
        manager.openPdfTab('/tmp/one.pdf')
        return lastCreatedView(createPdfView)
      },
    },
    {
      kind: 'markdown',
      file: '/tmp/one.md',
      renamed: '/tmp/two.md',
      open: () => {
        manager.openMarkdownTab('/tmp/one.md')
        return lastCreatedView(createMarkdownView)
      },
    },
    {
      kind: 'html',
      file: '/tmp/one.html',
      renamed: '/tmp/two.html',
      open: () => {
        manager.openHtmlTab('/tmp/one.html')
        return lastCreatedView(createHtmlView)
      },
    },
    {
      kind: 'whiteboard',
      file: '/tmp/one.whiteboard',
      renamed: '/tmp/two.whiteboard',
      open: () => {
        manager.openWhiteboardTab('/tmp/one.whiteboard')
        return lastCreatedView(createWhiteboardView)
      },
    },
  ]

  it.each(RENAMABLE)('a rename reports the $kind view', (c) => {
    const view = c.open()
    expect(manager.renameTabFile(c.file, c.renamed)).toEqual([
      { kind: c.kind, webContents: view.webContents },
    ])
  })

  it.each(RENAMABLE)('a rename retitles and repaths the $kind tab', (c) => {
    c.open()
    manager.renameTabFile(c.file, c.renamed)
    const tab = manager.list().find((t) => t.id === 't1')
    expect(tab?.filePath).toBe(c.renamed)
    expect(tab?.title).toBe('two' + c.file.slice(c.file.lastIndexOf('.')))
  })

  it('titles an imported Visio drawing without its extension, through a rename too', () => {
    manager.openWhiteboardTab('/tmp/flow.vsdx')
    const tab = () => manager.list().find((t) => t.id === 't1')
    expect(tab()).toMatchObject({ title: 'flow', filePath: '/tmp/flow.vsdx' })
    expect(manager.findWhiteboardTabByPath('/tmp/flow.vsdx')).toBe('t1')
    manager.renameTabFile('/tmp/flow.vsdx', '/tmp/process.vsdx')
    expect(tab()).toMatchObject({ title: 'process', filePath: '/tmp/process.vsdx' })
  })

  it('never claims the home tab, which has no file on disk', () => {
    const before = manager.list().map((t) => ({ id: t.id, title: t.title, filePath: t.filePath }))
    expect(before.some((t) => t.id === 'home')).toBe(true)
    expect(manager.renameTabFile('/tmp/one.docx', '/tmp/two.docx')).toEqual([])
    expect(manager.list().map((t) => ({ id: t.id, title: t.title, filePath: t.filePath }))).toEqual(
      before,
    )
  })

  it('covers every kind the manager can open', () => {
    // The table is checked against what the manager can actually produce rather
    // than a hand-written list, so a new open*Tab method cannot ship without a
    // rename case. A Record<TabKind, true> would read better, but apps/shell
    // tsconfig includes src/** only, so nothing under tests/ ever reaches the
    // typecheck CI runs.
    const openers = Object.getOwnPropertyNames(TabManager.prototype).filter((name) =>
      /^open[A-Z]\w*Tab$/.test(name),
    )
    expect(openers.length).toBeGreaterThanOrEqual(7)
    const opened: string[] = []
    for (const name of openers) {
      const before = manager.list().length
      const opener = (manager as unknown as Record<string, (arg?: unknown) => unknown>)[name]
      opener?.call(manager, '/tmp/probe.probe')
      const after = manager.list()
      if (after.length > before) opened.push(after[after.length - 1]!.kind)
    }
    // file-less tabs (the in-app manual) have no path to rename, so they are
    // opened by the enumeration but must not demand a RENAMABLE case
    const fileless = new Set(['help'])
    expect([...new Set(opened.filter((k) => !fileless.has(k)))].sort()).toEqual(
      RENAMABLE.map((c) => c.kind).sort(),
    )
  })

  it('finds tabs by kind and path', () => {
    manager.openSheetsTab('/tmp/a.xlsx')
    manager.openSlidesTab('/tmp/b.pptx')
    manager.openPdfTab('/tmp/c.pdf')
    expect(manager.findSheetsTab()).toBe('t1')
    expect(manager.findSheetsTabByPath('/tmp/a.xlsx')).toBe('t1')
    expect(manager.findSlidesTabByPath('/tmp/b.pptx')).toBe('t2')
    expect(manager.findPdfTabByPath('/tmp/c.pdf')).toBe('t3')
    expect(manager.findPdfTabByPath('/tmp/missing.pdf')).toBeUndefined()
  })

  it('finds every document family by a canonicalized path alias', () => {
    const docsId = manager.openDocsTab('/real/file')
    const sheetsId = manager.openSheetsTab('/real/file')
    const slidesId = manager.openSlidesTab('/real/file')
    const pdfId = manager.openPdfTab('/real/file')
    // markdown/html view factories need electron protocol mocks the shell
    // suite does not provide, so seed their tab records directly: the
    // finders only read kind/view/filePath.
    const seedTab = (kind: string, filePath: string) => {
      const tabs = (
        manager as unknown as {
          tabs: Array<{ id: string; kind: string; view: unknown; filePath: string }>
        }
      ).tabs
      const id = `seed-${kind}`
      tabs.push({ id, kind, view: {}, filePath })
      return id
    }
    const markdownId = seedTab('markdown', '/real/file')
    const htmlId = seedTab('html', '/real/file')

    expect(manager.findDocsTabByPath('/canonical/file')).toBe(docsId)
    expect(manager.findSheetsTabByPath('/REAL/FILE')).toBe(sheetsId)
    expect(manager.findSlidesTabByPath('/canonical/file')).toBe(slidesId)
    expect(manager.findPdfTabByPath('/REAL/FILE')).toBe(pdfId)
    expect(manager.findMarkdownTabByPath('/canonical/file')).toBe(markdownId)
    expect(manager.findHtmlTabByPath('/REAL/FILE')).toBe(htmlId)
    expect(manager.findDocsTabByPath('/missing')).toBeUndefined()
    expect(manager.findDocsTabByPath()).toBeUndefined()
  })

  it('reloads an existing pdf tab so a re-export rereads the file from disk', () => {
    const id = manager.openPdfTab('/tmp/c.pdf')
    const view = lastCreatedView(createPdfView)
    manager.reloadTab(id)
    expect(clearPdfDirty).toHaveBeenCalledWith(view.webContents.id)
    expect(view.webContents.reload).toHaveBeenCalledTimes(1)
  })

  it('reports the active pdf tab with its id (so callers can re-activate it)', () => {
    const pdfId = manager.openPdfTab('/tmp/c.pdf')
    const active = manager.activePdfTab()
    expect(active?.id).toBe(pdfId)
    expect(active?.filePath).toBe('/tmp/c.pdf')
    manager.openDocsTab()
    expect(manager.activePdfTab()).toBeUndefined()
  })
})

describe('dirty-tab queries (shell close guard)', () => {
  it('lists only tabs whose module reports unsaved changes', () => {
    const dirtySheetsId = manager.openSheetsTab()
    const dirtyView = lastCreatedView(createSheetsView)
    manager.openSheetsTab()
    sheetsPendingEditCount.mockImplementation((id: number) =>
      id === dirtyView.webContents.id ? 3 : 0,
    )

    const dirty = manager.dirtySheetsTabs()
    expect(dirty).toEqual([{ id: dirtySheetsId, webContents: dirtyView.webContents }])
  })

  it('lists dirty pdf and slides tabs', () => {
    const pdfId = manager.openPdfTab('/tmp/c.pdf')
    const slidesId = manager.openSlidesTab()
    expect(manager.dirtyPdfTabs()).toEqual([])
    expect(manager.dirtySlidesTabs()).toEqual([])
    pdfIsDirty.mockImplementation(() => true)
    slidesIsDirty.mockImplementation(() => true)
    expect(manager.dirtyPdfTabs().map((t) => t.id)).toEqual([pdfId])
    expect(manager.dirtySlidesTabs().map((t) => t.id)).toEqual([slidesId])
  })

  it('lists every live docs tab for the async dirtiness sweep', () => {
    manager.openDocsTab()
    manager.openSheetsTab()
    manager.openDocsTab('/tmp/a.docx')
    expect(manager.docsTabs().map((t) => t.id)).toEqual(['t1', 't3'])
  })
})

describe('detach / attach (Open in New Window, tear-off, dock)', () => {
  it('lifts a tab out without closing its renderer and hands the live view back', () => {
    manager.openDocsTab('/tmp/a.docx')
    const id = manager.openPdfTab('/tmp/scan.pdf')
    const view = lastCreatedView(createPdfView)
    const record = manager.detachTab(id)
    expect(record).toMatchObject({ kind: 'pdf', title: 'scan.pdf', filePath: '/tmp/scan.pdf' })
    expect(record!.view).toBe(view)
    expect(shellWindow.contentView.removeChildView).toHaveBeenCalledWith(view)
    expect(view.webContents.close).not.toHaveBeenCalled()
    expect(manager.list().map((t) => t.id)).toEqual(['home', 't1'])
    expect(manager.list()[1].active).toBe(true)
  })

  it('every document kind can be detached; Home and Present tabs cannot', () => {
    const docs = manager.openDocsTab()
    const sheets = manager.openSheetsTab()
    const slides = manager.openSlidesTab()
    const pdf = manager.openPdfTab('/tmp/scan.pdf')
    const markdown = manager.openMarkdownTab()
    const html = manager.openHtmlTab()
    const present = manager.openHtmlPresentTab({ id: 999 } as never, 'Preview')
    for (const id of [docs, sheets, slides, pdf, markdown, html])
      expect(manager.canDetachTab(id)).toBe(true)
    expect(manager.canDetachTab('home')).toBe(false)
    expect(manager.canDetachTab(present)).toBe(false)
    expect(manager.canDetachTab('nope')).toBe(false)
    expect(manager.detachTab(present)).toBeNull()
  })

  it('attaches a view back as a new, active tab at the requested slot', () => {
    manager.openDocsTab('/tmp/a.docx')
    manager.openDocsTab('/tmp/b.docx')
    const id = manager.openSlidesTab('/tmp/deck.pptx')
    const record = manager.detachTab(id)!
    shellWindow.contentView.addChildView.mockClear()

    const newId = manager.attachTab(record, 1)
    expect(newId).not.toBe(id)
    expect(shellWindow.contentView.addChildView).toHaveBeenCalledWith(record.view)
    expect(record.view.setVisible).toHaveBeenLastCalledWith(true)
    expect(record.view.setBounds).toHaveBeenLastCalledWith({
      x: 0,
      y: TAB_STRIP_HEIGHT,
      width: WINDOW_WIDTH,
      height: WINDOW_HEIGHT - TAB_STRIP_HEIGHT,
    })
    expect(manager.list().map((t) => [t.id, t.title, t.active])).toEqual([
      ['home', 'Onyou Office', false],
      [newId, 'deck.pptx', true],
      ['t1', 'a.docx', false],
      ['t2', 'b.docx', false],
    ])
    expect(setActiveSlidesWebContents).toHaveBeenLastCalledWith(record.view.webContents)
    expect(applyMenuFor).toHaveBeenLastCalledWith('slides')
  })

  it('keeps Home pinned: slot 0 and negative slots land right after it, out-of-range appends', () => {
    manager.openDocsTab('/tmp/a.docx')
    const first = manager.detachTab(manager.openSheetsTab('/tmp/x.xlsx'))!
    const second = manager.detachTab(manager.openSheetsTab('/tmp/y.xlsx'))!
    const third = manager.detachTab(manager.openSheetsTab('/tmp/z.xlsx'))!
    manager.attachTab(first, 0)
    expect(manager.list().map((t) => t.title)).toEqual(['Onyou Office', 'x.xlsx', 'a.docx'])
    manager.attachTab(second, -4)
    expect(manager.list().map((t) => t.title)).toEqual([
      'Onyou Office',
      'y.xlsx',
      'x.xlsx',
      'a.docx',
    ])
    manager.attachTab(third, 99)
    expect(manager.list().map((t) => t.title)).toEqual([
      'Onyou Office',
      'y.xlsx',
      'x.xlsx',
      'a.docx',
      'z.xlsx',
    ])
  })

  it('appends when no slot is given', () => {
    manager.openDocsTab('/tmp/a.docx')
    const record = manager.detachTab(manager.openPdfTab('/tmp/scan.pdf'))!
    manager.openDocsTab('/tmp/b.docx')
    manager.attachTab(record)
    expect(manager.list().map((t) => t.title)).toEqual([
      'Onyou Office',
      'a.docx',
      'b.docx',
      'scan.pdf',
    ])
  })

  it('installs the HTML-fullscreen listeners once per view across detach and re-attach', () => {
    const id = manager.openSlidesTab('/tmp/deck.pptx')
    const view = lastCreatedView(createSlidesView)
    const fullScreenRegistrations = () =>
      view.webContents.on.mock.calls.filter(([event]) => event === 'enter-html-full-screen').length
    expect(fullScreenRegistrations()).toBe(1)
    const record = manager.detachTab(id)!
    const newId = manager.attachTab(record)
    expect(fullScreenRegistrations()).toBe(1)

    // the listener resolves the *current* id: fullscreen after re-attach covers the strip
    view.webContents.listeners.get('enter-html-full-screen')!()
    expect(view.setBounds).toHaveBeenLastCalledWith({
      x: 0,
      y: 0,
      width: WINDOW_WIDTH,
      height: WINDOW_HEIGHT,
    })
    view.webContents.listeners.get('leave-html-full-screen')!()
    expect(view.setBounds).toHaveBeenLastCalledWith({
      x: 0,
      y: TAB_STRIP_HEIGHT,
      width: WINDOW_WIDTH,
      height: WINDOW_HEIGHT - TAB_STRIP_HEIGHT,
    })
    expect(manager.list()[1].id).toBe(newId)
  })

  it('a re-attached docs tab closes through the docs teardown path like any docs tab', async () => {
    const record = manager.detachTab(manager.openDocsTab('/tmp/a.docx'))!
    const newId = manager.attachTab(record)
    await manager.closeTab(newId)
    expect(teardownDocsRenderer).toHaveBeenCalledWith(record.view.webContents)
    expect(record.view.webContents.close).toHaveBeenCalledTimes(1)
    expect(manager.list()).toHaveLength(1)
  })
})

describe('tab sleep (background renderers released to free memory)', () => {
  const policy = { maxLiveTabs: 2, idleMs: 1000 }
  const IDLE = 5000

  function openDocs(path: string): string {
    return manager.openDocsTab(path)
  }

  it('sleeps the oldest idle background tab once more than maxLiveTabs are live', async () => {
    const a = openDocs('/a.docx')
    const b = openDocs('/b.docx')
    const c = openDocs('/c.docx')
    const viewA = createDocsView.mock.results[0]!.value as FakeView
    const slept = await manager.sleepIdleTabs(policy, Date.now() + IDLE)
    expect(slept).toEqual([a])
    expect(shellWindow.contentView.removeChildView).toHaveBeenCalledWith(viewA)
    expect(teardownDocsRenderer).toHaveBeenCalledWith(viewA.webContents)
    expect(viewA.webContents.close).toHaveBeenCalledTimes(1)
    const list = manager.list()
    expect(list.find((t) => t.id === a)?.dormant).toBe(true)
    expect(list.find((t) => t.id === b)?.dormant).toBeUndefined()
    expect(list.find((t) => t.id === c)?.active).toBe(true)
  })

  it('never sleeps a background tab the chat is working in', async () => {
    const a = openDocs('/a.docx')
    openDocs('/b.docx')
    openDocs('/c.docx')
    const viewA = createDocsView.mock.results[0]!.value as FakeView
    manager.setChatRun(viewA.webContents.id, true)
    expect(await manager.sleepIdleTabs(policy, Date.now() + IDLE, true)).not.toContain(a)
    expect(await manager.sleepTab(a)).toBe(false)
    manager.setChatRun(viewA.webContents.id, false)
    expect(await manager.sleepTab(a)).toBe(true)
  })

  it('leaves a crashed background tab for recovery without querying its renderer', async () => {
    const crashed = openDocs('/crashed.docx')
    const background = openDocs('/background.docx')
    openDocs('/active.docx')
    const view = createDocsView.mock.results[0]!.value as FakeView
    view.webContents.isCrashed.mockReturnValue(true)

    const slept = await manager.sleepIdleTabs({ maxLiveTabs: 1, idleMs: 0 })
    expect(docsQueryDirty).not.toHaveBeenCalledWith(view.webContents)
    expect(slept).toEqual([background])
    expect(view.webContents.close).not.toHaveBeenCalled()
    expect(manager.list().find((tab) => tab.id === crashed)?.dormant).toBeUndefined()
  })

  it('leaves a tab for recovery if its renderer crashes during the dirty query', async () => {
    const background = openDocs('/background.docx')
    openDocs('/active.docx')
    const view = createDocsView.mock.results[0]!.value as FakeView
    docsQueryDirty.mockImplementationOnce(async () => {
      view.webContents.isCrashed.mockReturnValue(true)
      return false
    })

    expect(await manager.sleepTab(background)).toBe(false)
    expect(view.webContents.close).not.toHaveBeenCalled()
    expect(manager.list().find((tab) => tab.id === background)?.dormant).toBeUndefined()
  })

  it('leaves everything alone while the live count is within the cap', async () => {
    openDocs('/a.docx')
    openDocs('/b.docx')
    expect(await manager.sleepIdleTabs(policy, Date.now() + IDLE)).toEqual([])
  })

  it('does not sleep a tab that has not been idle long enough', async () => {
    openDocs('/a.docx')
    openDocs('/b.docx')
    openDocs('/c.docx')
    expect(await manager.sleepIdleTabs(policy, Date.now())).toEqual([])
  })

  it('never sleeps the active, pinned, dirty or untitled tab', async () => {
    const a = openDocs('/a.docx')
    const b = openDocs('/b.docx')
    const untitled = manager.openDocsTab()
    openDocs('/d.docx')
    manager.setPinned(a, true)
    docsQueryDirty.mockImplementation((wc: { id: number }) =>
      Promise.resolve(wc.id === (createDocsView.mock.results[1]!.value as FakeView).webContents.id),
    )
    const slept = await manager.sleepIdleTabs({ maxLiveTabs: 1, idleMs: 0 }, Date.now() + IDLE)
    expect(slept).toEqual([])
    expect(manager.list().filter((t) => t.dormant)).toHaveLength(0)
    expect([a, b, untitled].every((id) => manager.list().some((t) => t.id === id))).toBe(true)
  })

  it('over the memory budget the oldest candidate sleeps even inside the cap', async () => {
    const a = openDocs('/a.docx')
    openDocs('/b.docs')
    const slept = await manager.sleepIdleTabs({ maxLiveTabs: 10, idleMs: 60_000 }, Date.now(), true)
    expect(slept).toEqual([a])
  })

  it('activating a sleeping tab rebuilds its view from the file, in place', async () => {
    const a = openDocs('/a.docx')
    openDocs('/b.docx')
    openDocs('/c.docx')
    await manager.sleepIdleTabs(policy, Date.now() + IDLE)
    createDocsView.mockClear()
    shellWindow.contentView.addChildView.mockClear()
    manager.activateTab(a)
    expect(createDocsView).toHaveBeenCalledWith('/a.docx')
    const revived = lastCreatedView(createDocsView)
    expect(shellWindow.contentView.addChildView).toHaveBeenCalledWith(revived)
    expect(revived.setVisible).toHaveBeenLastCalledWith(true)
    const tab = manager.list().find((t) => t.id === a)
    expect(tab).toMatchObject({ active: true, filePath: '/a.docx' })
    expect(tab?.dormant).toBeUndefined()
    expect(manager.list().map((t) => t.id)).toEqual([
      'home',
      a,
      expect.any(String),
      expect.any(String),
    ])
  })

  it('a sleeping tab woken for an agent loads hidden, sized and without taking focus', async () => {
    const a = openDocs('/a.docx')
    openDocs('/b.docx')
    const c = openDocs('/c.docx')
    await manager.sleepIdleTabs(policy, Date.now() + IDLE)
    expect(manager.list().find((t) => t.id === a)?.dormant).toBe(true)
    createDocsView.mockClear()
    const wc = manager.webContentsForTab(a)
    const revived = lastCreatedView(createDocsView)
    expect(wc).toBe(revived.webContents)
    expect(revived.setVisible).toHaveBeenLastCalledWith(false)
    expect(revived.setBounds).toHaveBeenCalled()
    expect(revived.setBounds.mock.calls.at(-1)![0].width).toBeGreaterThan(0)
    expect(manager.list().find((t) => t.active)?.id).toBe(c)
    expect(manager.list().find((t) => t.id === a)?.dormant).toBeUndefined()
  })

  it('a sleeping sheets tab wakes with its workbook queued for the new view', async () => {
    const a = manager.openSheetsTab('/a.xlsx')
    manager.openSheetsTab('/b.xlsx')
    manager.openSheetsTab('/c.xlsx')
    await manager.sleepIdleTabs(policy, Date.now() + IDLE)
    queueWorkbookForView.mockClear()
    manager.activateTab(a)
    const revived = lastCreatedView(createSheetsView)
    expect(queueWorkbookForView).toHaveBeenCalledWith(revived.webContents, '/a.xlsx')
  })

  it('a dirty tab is skipped by the sweep so the clean tabs behind it still sleep', async () => {
    const a = openDocs('/a.docx')
    const b = openDocs('/b.docx')
    openDocs('/c.docx')
    const viewA = createDocsView.mock.results[0]!.value as FakeView
    docsQueryDirty.mockImplementation((wc: { id: number }) =>
      Promise.resolve(wc.id === viewA.webContents.id),
    )
    expect(await manager.sleepIdleTabs({ maxLiveTabs: 10, idleMs: 0 }, Date.now(), true)).toEqual([
      b,
    ])
    expect(manager.list().find((t) => t.id === a)?.dormant).toBeUndefined()
  })

  it('asking a sleeping tab for its webContents (agents, CLI) wakes it in the background', async () => {
    const a = openDocs('/a.docx')
    openDocs('/b.docx')
    const c = openDocs('/c.docx')
    await manager.sleepIdleTabs(policy, Date.now() + IDLE)
    createDocsView.mockClear()
    const wc = manager.webContentsForTab(a)
    expect(createDocsView).toHaveBeenCalledWith('/a.docx')
    expect(wc).toBe(lastCreatedView(createDocsView).webContents)
    expect(manager.list().find((t) => t.id === a)).toMatchObject({ active: false })
    expect(manager.list().find((t) => t.id === a)?.dormant).toBeUndefined()
    expect(manager.list().find((t) => t.id === c)?.active).toBe(true)
    expect(lastCreatedView(createDocsView).setVisible).toHaveBeenLastCalledWith(false)
    // a freshly woken tab is not put straight back to sleep by the next sweep
    expect(await manager.sleepIdleTabs(policy, Date.now())).toEqual([])
  })

  it('findTabByPath wakes a sleeping tab and returns its new webContents', async () => {
    const a = openDocs('/a.docx')
    openDocs('/b.docx')
    openDocs('/c.docx')
    await manager.sleepIdleTabs(policy, Date.now() + IDLE)
    const found = manager.findTabByPath('/a.docx')
    expect(found?.id).toBe(a)
    expect(found?.webContents).toBe(lastCreatedView(createDocsView).webContents)
  })

  it('renaming the file behind a sleeping tab updates the strip', async () => {
    const a = openDocs('/a.docx')
    openDocs('/b.docx')
    openDocs('/c.docx')
    await manager.sleepIdleTabs(policy, Date.now() + IDLE)
    onChanged.mockClear()
    expect(manager.renameTabFile('/a.docx', '/renamed.docx')).toEqual([])
    expect(onChanged).toHaveBeenCalledTimes(1)
    expect(manager.list().find((t) => t.id === a)).toMatchObject({
      title: 'renamed.docx',
      filePath: '/renamed.docx',
    })
  })

  it('routes without querying editor dirtiness but still probes for a full list', async () => {
    const id = openDocs('/a.docx')
    docsQueryDirty.mockClear()
    const targets = await manager.openDocuments(undefined, 'routing')
    expect(targets.map((t) => t.id)).toContain(id)
    expect(docsQueryDirty).not.toHaveBeenCalled()
    await manager.openDocuments()
    expect(docsQueryDirty).toHaveBeenCalledTimes(1)
  })

  it('a sleeping tab still counts as the open tab for its path, closes without a prompt and is listed for agents', async () => {
    const a = openDocs('/a.docx')
    openDocs('/b.docx')
    openDocs('/c.docx')
    await manager.sleepIdleTabs(policy, Date.now() + IDLE)
    expect(manager.findDocsTabByPath('/a.docx')).toBe(a)
    expect(manager.openFilePaths()).toContain('/a.docx')
    expect(manager.canDetachTab(a)).toBe(false)
    const docs = await manager.openDocuments()
    expect(docs.find((d) => d.id === a)).toMatchObject({ filePath: '/a.docx', dirty: false })
    docsQueryDirty.mockClear()
    await manager.closeTab(a)
    expect(docsQueryDirty).not.toHaveBeenCalled()
    expect(manager.list().some((t) => t.id === a)).toBe(false)
  })
})

describe('split view (two tabs side by side)', () => {
  // 800×600 window, 40px strip: content is 800×560 at y=40. The 6px divider
  // leaves 794px for the frames; each view is inset 2px inside its frame.
  const CONTENT_H = WINDOW_HEIGHT - TAB_STRIP_HEIGHT
  const LEFT_VIEW = { x: 2, y: TAB_STRIP_HEIGHT + 2, width: 393, height: CONTENT_H - 4 }
  const RIGHT_VIEW = { x: 405, y: TAB_STRIP_HEIGHT + 2, width: 393, height: CONTENT_H - 4 }
  const FULL = { x: 0, y: TAB_STRIP_HEIGHT, width: WINDOW_WIDTH, height: CONTENT_H }

  let onSplitLayout: ReturnType<typeof vi.fn>

  beforeEach(() => {
    onSplitLayout = vi.fn()
    manager = new TabManager(
      shellWindow as never,
      () => onChanged(),
      (kind) => applyMenuFor(kind),
      undefined,
      () => 1,
      (layout) => onSplitLayout(layout),
    )
  })

  /** Docs on the left (active when split), Sheets split to the right */
  function openPair(): { docs: string; sheets: string; docsView: FakeView; sheetsView: FakeView } {
    const sheets = manager.openSheetsTab('/tmp/budget.xlsx')
    const sheetsView = lastCreatedView(createSheetsView)
    const docs = manager.openDocsTab('/tmp/report.docx')
    const docsView = lastCreatedView(createDocsView)
    expect(manager.splitRight(sheets)).toBe(true)
    return { docs, sheets, docsView, sheetsView }
  }

  it('puts the active tab on the left and the chosen tab on the right, focused', () => {
    const { docs, sheets, docsView, sheetsView } = openPair()
    expect(docsView.setBounds).toHaveBeenLastCalledWith(LEFT_VIEW)
    expect(sheetsView.setBounds).toHaveBeenLastCalledWith(RIGHT_VIEW)
    expect(docsView.setVisible).toHaveBeenLastCalledWith(true)
    expect(sheetsView.setVisible).toHaveBeenLastCalledWith(true)
    const list = manager.list()
    expect(list.find((t) => t.id === docs)).toMatchObject({ split: 'left', active: false })
    expect(list.find((t) => t.id === sheets)).toMatchObject({ split: 'right', active: true })
    expect(applyMenuFor).toHaveBeenLastCalledWith('sheets')
    expect(sheetsView.webContents.focus).toHaveBeenCalled()
    expect(onSplitLayout).toHaveBeenLastCalledWith({
      content: FULL,
      left: { x: 0, y: TAB_STRIP_HEIGHT, width: 397, height: CONTENT_H },
      divider: { x: 397, y: TAB_STRIP_HEIGHT, width: 6, height: CONTENT_H },
      right: { x: 403, y: TAB_STRIP_HEIGHT, width: 397, height: CONTENT_H },
      focused: 'right',
    })
    expect(manager.splitLayout()).toMatchObject({ focused: 'right' })
  })

  it('splitting the active tab pairs it with the tab used just before it', () => {
    const docs = manager.openDocsTab('/tmp/a.docx')
    const sheets = manager.openSheetsTab('/tmp/b.xlsx')
    expect(manager.canSplitRight(sheets)).toBe(true)
    manager.splitRight(sheets)
    expect(manager.list().find((t) => t.id === docs)?.split).toBe('left')
    expect(manager.list().find((t) => t.id === sheets)?.split).toBe('right')
  })

  it('offers no split for Home, a lone tab, or a tab already in the split', () => {
    expect(manager.canSplitRight('home')).toBe(false)
    const only = manager.openDocsTab('/tmp/a.docx')
    expect(manager.canSplitRight(only)).toBe(false)
    expect(manager.splitRight(only)).toBe(false)
    const { sheets } = openPair()
    expect(manager.canSplitRight(sheets)).toBe(false)
    expect(manager.isInSplit(sheets)).toBe(true)
  })

  it('re-fits both halves on resize and when the divider moves', () => {
    const { docsView, sheetsView } = openPair()
    shellWindow.getContentBounds = () => ({ x: 0, y: 0, width: 1206, height: WINDOW_HEIGHT })
    manager.layout()
    expect(docsView.setBounds).toHaveBeenLastCalledWith({ ...LEFT_VIEW, width: 596 })
    expect(sheetsView.setBounds).toHaveBeenLastCalledWith({ ...RIGHT_VIEW, x: 608, width: 596 })

    // 1200px for the frames: 0.1 would leave 120px, below the 240px minimum
    manager.setSplitRatio(0.1)
    expect(docsView.setBounds).toHaveBeenLastCalledWith({ ...LEFT_VIEW, width: 236 })
    expect(sheetsView.setBounds).toHaveBeenLastCalledWith({ ...RIGHT_VIEW, x: 248, width: 956 })
    manager.setSplitRatio(0.75)
    expect(docsView.setBounds).toHaveBeenLastCalledWith({ ...LEFT_VIEW, width: 896 })
    expect(sheetsView.setBounds).toHaveBeenLastCalledWith({ ...RIGHT_VIEW, x: 908, width: 296 })
  })

  it('sends nothing when a layout pass changes nothing', () => {
    openPair()
    onSplitLayout.mockClear()
    manager.layout()
    manager.layout()
    expect(onSplitLayout).not.toHaveBeenCalled()
  })

  it('moves the active tab, menu and ring to the side that takes focus, bounds unchanged', () => {
    const { docs, docsView, sheetsView } = openPair()
    docsView.setBounds.mockClear()
    sheetsView.setBounds.mockClear()
    docsView.webContents.listeners.get('focus')!()
    expect(manager.list().find((t) => t.id === docs)?.active).toBe(true)
    expect(applyMenuFor).toHaveBeenLastCalledWith('docs')
    expect(onSplitLayout).toHaveBeenLastCalledWith(expect.objectContaining({ focused: 'left' }))
    expect(docsView.setBounds).toHaveBeenLastCalledWith(LEFT_VIEW)
    expect(sheetsView.setBounds).toHaveBeenLastCalledWith(RIGHT_VIEW)
    // focus is already there; the shell must not steal it back
    expect(docsView.webContents.focus).toHaveBeenCalledTimes(1)
  })

  it('ignores focus from a tab outside the split on screen', () => {
    const { sheets } = openPair()
    const md = manager.openMarkdownTab('/tmp/notes.md')
    const mdView = lastCreatedView(createMarkdownView)
    manager.activateTab(sheets)
    mdView.webContents.listeners.get('focus')!()
    expect(manager.list().find((t) => t.id === sheets)?.active).toBe(true)
    expect(manager.list().find((t) => t.id === md)?.active).toBe(false)
  })

  it('shows another tab alone, and brings the pair back when either half is chosen', () => {
    const { docs, docsView, sheetsView } = openPair()
    manager.openMarkdownTab('/tmp/notes.md')
    const mdView = lastCreatedView(createMarkdownView)
    expect(docsView.setVisible).toHaveBeenLastCalledWith(false)
    expect(sheetsView.setVisible).toHaveBeenLastCalledWith(false)
    expect(mdView.setBounds).toHaveBeenLastCalledWith(FULL)
    expect(onSplitLayout).toHaveBeenLastCalledWith(null)

    manager.activateTab(docs)
    expect(mdView.setVisible).toHaveBeenLastCalledWith(false)
    expect(docsView.setVisible).toHaveBeenLastCalledWith(true)
    expect(sheetsView.setVisible).toHaveBeenLastCalledWith(true)
    expect(docsView.setBounds).toHaveBeenLastCalledWith(LEFT_VIEW)
    expect(onSplitLayout).toHaveBeenLastCalledWith(expect.objectContaining({ focused: 'left' }))
  })

  it('Close split keeps the focused side, alone and full width', () => {
    const { docs, sheets, docsView, sheetsView } = openPair()
    manager.closeSplit()
    expect(sheetsView.setBounds).toHaveBeenLastCalledWith(FULL)
    expect(docsView.setVisible).toHaveBeenLastCalledWith(false)
    expect(manager.list().find((t) => t.id === sheets)).toMatchObject({ active: true })
    expect(manager.list().some((t) => t.split)).toBe(false)
    expect(manager.isInSplit(docs)).toBe(false)
    expect(onSplitLayout).toHaveBeenLastCalledWith(null)
  })

  it('closing the focused side leaves its partner active at full width', () => {
    const { docs, sheets, docsView } = openPair()
    expect(manager.closeTabWithoutPrompt(sheets)).toBe(true)
    expect(manager.list().find((t) => t.id === docs)).toMatchObject({ active: true })
    expect(manager.list().some((t) => t.split)).toBe(false)
    expect(docsView.setBounds).toHaveBeenLastCalledWith(FULL)
    expect(onSplitLayout).toHaveBeenLastCalledWith(null)
  })

  it('closing the unfocused side grows the focused one back', async () => {
    const { docs, sheets, sheetsView } = openPair()
    await manager.closeTab(docs)
    expect(manager.list().find((t) => t.id === sheets)).toMatchObject({ active: true })
    expect(sheetsView.setBounds).toHaveBeenLastCalledWith(FULL)
    expect(manager.list().some((t) => t.split)).toBe(false)
  })

  it('detaching either side ends the split', () => {
    const { docs, sheets, sheetsView } = openPair()
    expect(manager.detachTab(docs)).not.toBeNull()
    expect(sheetsView.setBounds).toHaveBeenLastCalledWith(FULL)
    expect(manager.list().find((t) => t.id === sheets)?.split).toBeUndefined()
    expect(onSplitLayout).toHaveBeenLastCalledWith(null)
  })

  it('never puts either half to sleep, even over the memory budget', async () => {
    const { docs, sheets } = openPair()
    const md = manager.openMarkdownTab('/tmp/notes.md')
    manager.activateTab(docs)
    // the pair is on screen; only the markdown tab is in the background
    const slept = await manager.sleepIdleTabs({ maxLiveTabs: 1, idleMs: 0 }, Date.now() + 5000)
    expect(slept).toEqual([md])
    // with a third tab in front, both halves are background tabs and still stay awake
    manager.activateTab(md)
    expect(await manager.sleepIdleTabs({ maxLiveTabs: 1, idleMs: 0 }, Date.now(), true)).toEqual([])
    expect(await manager.sleepTab(docs)).toBe(false)
    expect(await manager.sleepTab(sheets)).toBe(false)
  })

  it('HTML fullscreen on either side ends the split and fills the window with that tab', () => {
    const { docs, docsView, sheetsView } = openPair()
    docsView.webContents.listeners.get('enter-html-full-screen')!()
    expect(manager.list().find((t) => t.id === docs)).toMatchObject({ active: true })
    expect(manager.list().some((t) => t.split)).toBe(false)
    expect(docsView.setBounds).toHaveBeenLastCalledWith({
      x: 0,
      y: 0,
      width: WINDOW_WIDTH,
      height: WINDOW_HEIGHT,
    })
    expect(sheetsView.setVisible).toHaveBeenLastCalledWith(false)
    expect(manager.canSplitRight(docs)).toBe(false)
    docsView.webContents.listeners.get('leave-html-full-screen')!()
    expect(docsView.setBounds).toHaveBeenLastCalledWith(FULL)
  })

  it('a slide show bleeding over the strip ends the split', () => {
    const slides = manager.openSlidesTab('/tmp/deck.pptx')
    const slidesView = lastCreatedView(createSlidesView)
    manager.openDocsTab('/tmp/report.docx')
    const docsView = lastCreatedView(createDocsView)
    manager.splitRight(slides)
    manager.setContentBleed(slidesView.webContents as never, true)
    expect(manager.list().some((t) => t.split)).toBe(false)
    expect(manager.list().find((t) => t.id === slides)?.active).toBe(true)
    expect(slidesView.setBounds).toHaveBeenLastCalledWith({
      x: 0,
      y: 0,
      width: WINDOW_WIDTH,
      height: WINDOW_HEIGHT,
    })
    expect(docsView.setVisible).toHaveBeenLastCalledWith(false)
  })

  it('wakes a sleeping tab that is split in', async () => {
    const a = manager.openDocsTab('/tmp/a.docx')
    manager.openDocsTab('/tmp/b.docx')
    expect(await manager.sleepTab(a)).toBe(true)
    expect(manager.splitRight(a)).toBe(true)
    const tab = manager.list().find((t) => t.id === a)
    expect(tab).toMatchObject({ split: 'right', active: true })
    expect(tab?.dormant).toBeUndefined()
  })

  describe('empty right half (split button)', () => {
    /** the right frame's bounds when the split is 50/50 in the 800px test window */
    const EMPTY_LAYOUT = {
      content: FULL,
      left: { x: 0, y: TAB_STRIP_HEIGHT, width: 397, height: CONTENT_H },
      divider: { x: 397, y: TAB_STRIP_HEIGHT, width: 6, height: CONTENT_H },
      right: { x: 403, y: TAB_STRIP_HEIGHT, width: 397, height: CONTENT_H },
      focused: 'right',
      empty: true,
    }

    it('puts the active document on the left and leaves the right frame empty', () => {
      const docs = manager.openDocsTab('/tmp/report.docx')
      const docsView = lastCreatedView(createDocsView)
      expect(manager.openEmptySide()).toBe(true)
      expect(docsView.setBounds).toHaveBeenLastCalledWith(LEFT_VIEW)
      expect(onSplitLayout).toHaveBeenLastCalledWith(EMPTY_LAYOUT)
      expect(manager.hasEmptySide()).toBe(true)
      // the shell takes focus so the picker can
      expect(shellWindow.webContents.focus).toHaveBeenCalled()
      // nothing is split yet: the strip marks no halves
      expect(manager.list().find((t) => t.id === docs)?.split).toBeUndefined()
    })

    it('is refused on Home', () => {
      expect(manager.openEmptySide()).toBe(false)
      expect(manager.hasEmptySide()).toBe(false)
    })

    it('a new tab fills the empty half', () => {
      const docs = manager.openDocsTab('/tmp/report.docx')
      manager.openEmptySide()
      const sheets = manager.openSheetsTab('/tmp/budget.xlsx')
      const sheetsView = lastCreatedView(createSheetsView)
      expect(manager.list().find((t) => t.id === docs)?.split).toBe('left')
      expect(manager.list().find((t) => t.id === sheets)).toMatchObject({
        split: 'right',
        active: true,
      })
      expect(sheetsView.setBounds).toHaveBeenLastCalledWith(RIGHT_VIEW)
      expect(manager.hasEmptySide()).toBe(false)
      expect(onSplitLayout).toHaveBeenLastCalledWith({ ...EMPTY_LAYOUT, empty: undefined })
    })

    it('switching to an existing tab from the strip closes the empty half instead', () => {
      const sheets = manager.openSheetsTab('/tmp/budget.xlsx')
      manager.openDocsTab('/tmp/report.docx')
      manager.openEmptySide()
      manager.activateTab(sheets)
      expect(manager.list().some((t) => t.split)).toBe(false)
      expect(manager.hasEmptySide()).toBe(false)
      expect(onSplitLayout).toHaveBeenLastCalledWith(null)
    })

    it('an existing tab fills it during an open-to-the-side request', () => {
      const sheets = manager.openSheetsTab('/tmp/budget.xlsx')
      const docs = manager.openDocsTab('/tmp/report.docx')
      manager.openEmptySide()
      expect(manager.beginSideOpen(docs)).toBe(true)
      manager.activateTab(sheets)
      manager.endSideOpen()
      expect(manager.list().find((t) => t.id === docs)?.split).toBe('left')
      expect(manager.list().find((t) => t.id === sheets)?.split).toBe('right')
    })

    it('a request that opened nothing keeps the picker half, or drops one it made', () => {
      const docs = manager.openDocsTab('/tmp/report.docx')
      const docsView = lastCreatedView(createDocsView)
      manager.openEmptySide()
      manager.beginSideOpen(docs)
      manager.endSideOpen()
      expect(manager.hasEmptySide()).toBe(true)
      manager.closeEmptySide()
      // armed only for the request (no picker on screen): nothing opened, so it goes
      manager.beginSideOpen(docs)
      manager.endSideOpen()
      expect(manager.hasEmptySide()).toBe(false)
      expect(docsView.setBounds).toHaveBeenLastCalledWith(FULL)
      // and a later new tab opens on its own
      const md = manager.openMarkdownTab('/tmp/notes.md')
      expect(manager.list().find((t) => t.id === md)?.split).toBeUndefined()
    })

    it('the divider resizes the empty half too', () => {
      manager.openDocsTab('/tmp/report.docx')
      const docsView = lastCreatedView(createDocsView)
      manager.openEmptySide()
      // 0.75 would leave the empty half under the 240px minimum: 794 - 240 = 554 for the left frame
      manager.setSplitRatio(0.75)
      expect(docsView.setBounds).toHaveBeenLastCalledWith({ ...LEFT_VIEW, width: 550 })
    })

    it('from Home, a request lands beside the document used last', () => {
      const docs = manager.openDocsTab('/tmp/report.docx')
      manager.activateTab('home')
      expect(manager.sideAnchorId()).toBe(docs)
      manager.beginSideOpen(docs)
      const md = manager.openMarkdownTab('/tmp/notes.md')
      manager.endSideOpen()
      expect(manager.list().find((t) => t.id === docs)?.split).toBe('left')
      expect(manager.list().find((t) => t.id === md)).toMatchObject({
        split: 'right',
        active: true,
      })
    })

    it('Home closes the empty half; so do Esc (closeEmptySide) and the toggle', () => {
      manager.openDocsTab('/tmp/report.docx')
      const docsView = lastCreatedView(createDocsView)
      manager.openEmptySide()
      manager.closeEmptySide()
      expect(docsView.setBounds).toHaveBeenLastCalledWith(FULL)
      expect(onSplitLayout).toHaveBeenLastCalledWith(null)
      manager.toggleSplitView()
      expect(manager.hasEmptySide()).toBe(true)
      manager.toggleSplitView()
      expect(manager.hasEmptySide()).toBe(false)
      manager.openEmptySide()
      manager.activateTab('home')
      expect(manager.hasEmptySide()).toBe(false)
      expect(manager.list().some((t) => t.split)).toBe(false)
    })

    it('the toggle closes a split on screen', () => {
      openPair()
      manager.toggleSplitView()
      expect(manager.list().some((t) => t.split)).toBe(false)
      expect(manager.hasEmptySide()).toBe(false)
    })

    it('closing or detaching the left tab drops the empty half', () => {
      const docs = manager.openDocsTab('/tmp/report.docx')
      manager.openEmptySide()
      expect(manager.detachTab(docs)).not.toBeNull()
      expect(manager.hasEmptySide()).toBe(false)
      // a later new tab opens on its own
      const md = manager.openMarkdownTab('/tmp/notes.md')
      expect(manager.list().find((t) => t.id === md)?.split).toBeUndefined()
    })

    it('HTML fullscreen on the left tab drops the empty half', () => {
      manager.openDocsTab('/tmp/report.docx')
      const docsView = lastCreatedView(createDocsView)
      manager.openEmptySide()
      docsView.webContents.listeners.get('enter-html-full-screen')!()
      expect(manager.hasEmptySide()).toBe(false)
    })

    it('splitPair shows two given tabs side by side and refuses Home or the same tab', () => {
      const a = manager.openDocsTab('/tmp/a.docx')
      const b = manager.openSheetsTab('/tmp/b.xlsx')
      expect(manager.splitPair(a, a)).toBe(false)
      expect(manager.splitPair('home', a)).toBe(false)
      manager.openEmptySide()
      expect(manager.splitPair(a, b)).toBe(true)
      expect(manager.list().find((t) => t.id === a)?.split).toBe('left')
      expect(manager.list().find((t) => t.id === b)).toMatchObject({ split: 'right', active: true })
      expect(manager.hasEmptySide()).toBe(false)
      expect(manager.splitPair(a, b, true)).toBe(true)
      expect(manager.list().find((t) => t.id === a)).toMatchObject({ split: 'left', active: true })
    })
  })
})

describe('tear-off released over the document area (dock as a split half)', () => {
  // 800×600 window at (100, 50) on screen, 40px strip: the document area is
  // x 100..900, y 90..650 on screen; its right half starts at x 500.
  const SCREEN = { x: 100, y: 50 }
  const RIGHT = { x: 700, y: 300 }
  const LEFT = { x: 200, y: 300 }
  let onSplitLayout: ReturnType<typeof vi.fn>

  beforeEach(() => {
    shellWindow.getContentBounds = () => ({ ...SCREEN, width: WINDOW_WIDTH, height: WINDOW_HEIGHT })
    onSplitLayout = vi.fn()
    manager = new TabManager(
      shellWindow as never,
      () => onChanged(),
      (kind) => applyMenuFor(kind),
      undefined,
      () => 1,
      (layout) => onSplitLayout(layout),
    )
    manager.tabDragSplit = true
  })

  /** a docs tab left on screen and a sheets tab torn off it */
  function tearSheetsOffDocs() {
    const docs = manager.openDocsTab('/tmp/report.docx')
    const sheets = manager.openSheetsTab('/tmp/budget.xlsx')
    const record = manager.detachTab(sheets)!
    return { docs, record }
  }

  it('targets the active document anywhere in the document area', () => {
    const { docs } = tearSheetsOffDocs()
    expect(manager.tabDropTargetAt(RIGHT.x, RIGHT.y)).toEqual({ anchorId: docs, zone: 'right' })
    expect(manager.tabDropTargetAt(LEFT.x, LEFT.y)).toEqual({ anchorId: docs, zone: 'left' })
    // over the strip, outside the window: no target
    expect(manager.tabDropTargetAt(RIGHT.x, SCREEN.y + 20)).toBeNull()
    expect(manager.tabDropTargetAt(950, 300)).toBeNull()
  })

  it('docks the live view as the right half beside the document, without a new renderer', () => {
    const { docs, record } = tearSheetsOffDocs()
    const created = createSheetsView.mock.calls.length + createDocsView.mock.calls.length
    const target = manager.tabDropTargetAt(RIGHT.x, RIGHT.y)!
    const id = manager.attachTabToSplit(record, target.anchorId)
    expect(createSheetsView.mock.calls.length + createDocsView.mock.calls.length).toBe(created)
    expect(shellWindow.contentView.addChildView).toHaveBeenLastCalledWith(record.view)
    expect(record.view.webContents.close).not.toHaveBeenCalled()
    expect(manager.list().map((t) => [t.id, t.split, t.active])).toEqual([
      ['home', undefined, false],
      [docs, 'left', false],
      [id, 'right', true],
    ])
    expect(manager.webContentsForTab(id)).toBe(record.view.webContents)
  })

  it('replaces the right half of a split on screen; the replaced tab stays open', () => {
    const a = manager.openDocsTab('/tmp/a.docx')
    const b = manager.openSheetsTab('/tmp/b.xlsx')
    expect(manager.splitPair(a, b)).toBe(true)
    const c = manager.openSlidesTab('/tmp/c.pptx')
    // tearing C off brings the A|B split (B was the tab before it) back on screen
    manager.activateTab(c)
    const record = manager.detachTab(c)!
    manager.activateTab(b)
    // B is focused, but the left half is what the dropped tab goes beside
    const target = manager.tabDropTargetAt(RIGHT.x, RIGHT.y)!
    expect(target.anchorId).toBe(a)
    const id = manager.attachTabToSplit(record, target.anchorId)
    const list = manager.list()
    expect(list.find((t) => t.id === a)?.split).toBe('left')
    expect(list.find((t) => t.id === id)).toMatchObject({ split: 'right', active: true })
    expect(list.find((t) => t.id === b)).toMatchObject({ kind: 'sheets', active: false })
    expect(list.find((t) => t.id === b)?.split).toBeUndefined()
  })

  it('has no target with Home or the manual on screen', () => {
    const sheets = manager.openSheetsTab('/tmp/budget.xlsx')
    manager.detachTab(sheets)
    // Home is the only tab left
    expect(manager.tabDropTargetAt(RIGHT.x, RIGHT.y)).toBeNull()
    manager.openHelpTab()
    expect(manager.tabDropTargetAt(RIGHT.x, RIGHT.y)).toBeNull()
  })

  it('has no target while the window is minimized or hidden', () => {
    tearSheetsOffDocs()
    shellWindow.isMinimized.mockReturnValue(true)
    expect(manager.tabDropTargetAt(RIGHT.x, RIGHT.y)).toBeNull()
    shellWindow.isMinimized.mockReturnValue(false)
    shellWindow.isVisible.mockReturnValue(false)
    expect(manager.tabDropTargetAt(RIGHT.x, RIGHT.y)).toBeNull()
  })

  it('leaves the chat column out of the target', () => {
    tearSheetsOffDocs()
    manager.setChatColumnWidth(300)
    expect(manager.tabDropTargetAt(SCREEN.x + 100, 300)).toBeNull()
    expect(manager.tabDropTargetAt(SCREEN.x + CHAT_COLUMN_MIN_WIDTH + 20, 300)?.zone).toBe('left')
  })

  it('switched off: no target and no hint', () => {
    tearSheetsOffDocs()
    manager.tabDragSplit = false
    expect(manager.tabDropTargetAt(RIGHT.x, RIGHT.y)).toBeNull()
    manager.tabDropHint(RIGHT)
    expect(manager.hasEmptySide()).toBe(false)
  })

  describe('drop hint', () => {
    it('opens the empty right half over the right half and closes it off it', () => {
      const { docs } = tearSheetsOffDocs()
      manager.tabDropHint(RIGHT)
      expect(manager.hasEmptySide()).toBe(true)
      expect(onSplitLayout).toHaveBeenLastCalledWith(
        expect.objectContaining({ empty: true, dropping: true }),
      )
      // keyboard focus stays where it is: the strip holds the pointer
      shellWindow.webContents.focus.mockClear()
      manager.tabDropHint({ x: RIGHT.x + 10, y: RIGHT.y })
      expect(shellWindow.webContents.focus).not.toHaveBeenCalled()
      manager.tabDropHint(LEFT)
      expect(manager.hasEmptySide()).toBe(false)
      expect(onSplitLayout).toHaveBeenLastCalledWith(null)
      expect(manager.list().find((t) => t.id === docs)?.split).toBeUndefined()
    })

    it('closes when the drag ends elsewhere', () => {
      tearSheetsOffDocs()
      manager.tabDropHint(RIGHT)
      manager.tabDropHint(null)
      expect(manager.hasEmptySide()).toBe(false)
    })

    it('is filled by the drop', () => {
      const { docs, record } = tearSheetsOffDocs()
      manager.tabDropHint(RIGHT)
      const target = manager.tabDropTargetAt(RIGHT.x, RIGHT.y)!
      expect(target.anchorId).toBe(docs)
      const id = manager.attachTabToSplit(record, target.anchorId)
      expect(manager.hasEmptySide()).toBe(false)
      expect(manager.list().find((t) => t.id === id)).toMatchObject({
        split: 'right',
        active: true,
      })
      expect(onSplitLayout).toHaveBeenLastCalledWith(expect.objectContaining({ focused: 'right' }))
      expect(onSplitLayout.mock.lastCall![0]).not.toHaveProperty('empty')
    })

    it('a docking tab is not adopted by a hint the strip path cleared', () => {
      const { record } = tearSheetsOffDocs()
      manager.tabDropHint(RIGHT)
      manager.tabDropHint(null)
      const id = manager.attachTab(record, 1)
      expect(manager.list().find((t) => t.id === id)?.split).toBeUndefined()
    })

    it('does not open over a split on screen (it would end it)', () => {
      const a = manager.openDocsTab('/tmp/a.docx')
      const b = manager.openSheetsTab('/tmp/b.xlsx')
      manager.splitPair(a, b)
      manager.tabDropHint(RIGHT)
      expect(manager.hasEmptySide()).toBe(false)
      expect(manager.list().find((t) => t.id === b)?.split).toBe('right')
    })

    it('keeps an empty side the user opened and only marks it as the drop target', () => {
      tearSheetsOffDocs()
      manager.openEmptySide()
      manager.tabDropHint(RIGHT)
      expect(onSplitLayout).toHaveBeenLastCalledWith(expect.objectContaining({ dropping: true }))
      manager.tabDropHint(LEFT)
      expect(manager.hasEmptySide()).toBe(true)
      expect(onSplitLayout.mock.lastCall![0]).not.toHaveProperty('dropping')
    })
  })
})

describe("chat column (Home's conversation at the left edge)", () => {
  // 1400×600 window, 40px strip: the column takes 380px on the left beside a
  // document tab, the agent panel 360px on the right
  const WIDE = 1400
  const CONTENT_H = WINDOW_HEIGHT - TAB_STRIP_HEIGHT
  const hostedCalls = (view: FakeView) =>
    view.webContents.send.mock.calls.filter(([channel]) => channel === 'ai:set-hosted')

  let onSplitLayout: ReturnType<typeof vi.fn>

  beforeEach(() => {
    shellWindow.getContentBounds = () => ({ x: 0, y: 0, width: WIDE, height: WINDOW_HEIGHT })
    onSplitLayout = vi.fn()
    manager = new TabManager(
      shellWindow as never,
      () => onChanged(),
      (kind) => applyMenuFor(kind),
      undefined,
      () => 1,
      (layout) => onSplitLayout(layout),
    )
  })

  it('insets a document tab by the column width on the left', () => {
    manager.openDocsTab('/tmp/a.docx')
    const view = lastCreatedView(createDocsView)
    manager.setChatColumnWidth(380)
    expect(view.setBounds).toHaveBeenLastCalledWith({
      x: 380,
      y: TAB_STRIP_HEIGHT,
      width: WIDE - 380,
      height: CONTENT_H,
    })
    manager.setChatColumnWidth(0)
    expect(view.setBounds).toHaveBeenLastCalledWith({
      x: 0,
      y: TAB_STRIP_HEIGHT,
      width: WIDE,
      height: CONTENT_H,
    })
  })

  it('scales the column width with the interface scale', () => {
    manager = new TabManager(
      shellWindow as never,
      () => onChanged(),
      (kind) => applyMenuFor(kind),
      undefined,
      () => 1.25,
    )
    manager.openDocsTab('/tmp/a.docx')
    const view = lastCreatedView(createDocsView)
    manager.setChatColumnWidth(400)
    expect(view.setBounds).toHaveBeenLastCalledWith(
      expect.objectContaining({ x: 500, width: WIDE - 500 }),
    )
  })

  it('leaves room for the column and the agent panel together', () => {
    manager.openDocsTab('/tmp/a.docx')
    const view = lastCreatedView(createDocsView)
    manager.setAgentPanelOpen(true)
    manager.setChatColumnWidth(380)
    expect(view.setBounds).toHaveBeenLastCalledWith({
      x: 380,
      y: TAB_STRIP_HEIGHT,
      width: WIDE - 380 - 360,
      height: CONTENT_H,
    })
  })

  it('reserves space for chat and the agent panel before automatically splitting', () => {
    let width = 1599
    shellWindow.getContentBounds = () => ({ x: 0, y: 0, width, height: 900 })
    expect(manager.hasRoomForChatPair()).toBe(false)
    width = 1600
    expect(manager.hasRoomForChatPair()).toBe(true)
    manager.setChatColumnWidth(500)
    expect(manager.hasRoomForChatPair()).toBe(false)
    width = 1800
    expect(manager.hasRoomForChatPair()).toBe(true)
    manager.setAgentPanelOpen(true)
    expect(manager.hasRoomForChatPair()).toBe(false)
  })

  it('splits two documents inside the area between the column and the agent panel', () => {
    const sheets = manager.openSheetsTab('/tmp/b.xlsx')
    const sheetsView = lastCreatedView(createSheetsView)
    manager.openDocsTab('/tmp/a.docx')
    const docsView = lastCreatedView(createDocsView)
    expect(manager.splitRight(sheets)).toBe(true)
    manager.setAgentPanelOpen(true)
    manager.setChatColumnWidth(380)
    // 660px between the two: a 6px divider leaves 327px per frame, views inset 2px
    const content = { x: 380, y: TAB_STRIP_HEIGHT, width: 660, height: CONTENT_H }
    expect(onSplitLayout).toHaveBeenLastCalledWith({
      content,
      left: { x: 380, y: TAB_STRIP_HEIGHT, width: 327, height: CONTENT_H },
      divider: { x: 707, y: TAB_STRIP_HEIGHT, width: 6, height: CONTENT_H },
      right: { x: 713, y: TAB_STRIP_HEIGHT, width: 327, height: CONTENT_H },
      focused: 'right',
    })
    expect(docsView.setBounds).toHaveBeenLastCalledWith({
      x: 382,
      y: TAB_STRIP_HEIGHT + 2,
      width: 323,
      height: CONTENT_H - 4,
    })
    expect(sheetsView.setBounds).toHaveBeenLastCalledWith({
      x: 715,
      y: TAB_STRIP_HEIGHT + 2,
      width: 323,
      height: CONTENT_H - 4,
    })
  })

  it('reserves nothing on Home, where Home shows the conversation itself', () => {
    const docs = manager.openDocsTab('/tmp/a.docx')
    const view = lastCreatedView(createDocsView)
    manager.setChatColumnWidth(380)
    manager.activateTab('home')
    expect(hostedCalls(view).at(-1)).toEqual(['ai:set-hosted', false])
    manager.activateTab(docs)
    expect(view.setBounds).toHaveBeenLastCalledWith(expect.objectContaining({ x: 380 }))
    expect(hostedCalls(view).at(-1)).toEqual(['ai:set-hosted', true])
  })

  it('tells the editors beside the column that it hosts their AI, once each', () => {
    const sheets = manager.openSheetsTab('/tmp/b.xlsx')
    const sheetsView = lastCreatedView(createSheetsView)
    manager.openDocsTab('/tmp/a.docx')
    const docsView = lastCreatedView(createDocsView)
    manager.splitRight(sheets)
    expect(hostedCalls(docsView)).toEqual([])
    manager.setChatColumnWidth(380)
    expect(hostedCalls(docsView)).toEqual([['ai:set-hosted', true]])
    expect(hostedCalls(sheetsView)).toEqual([['ai:set-hosted', true]])
    // re-layouts (resize, divider, width drag) send nothing new
    manager.layout()
    manager.setChatColumnWidth(420)
    expect(hostedCalls(docsView)).toHaveLength(1)
    // closing the column gives both editors their own panel back
    manager.setChatColumnWidth(0)
    expect(hostedCalls(docsView).at(-1)).toEqual(['ai:set-hosted', false])
    expect(hostedCalls(sheetsView).at(-1)).toEqual(['ai:set-hosted', false])
  })

  it('moves hosting with the tab on screen', () => {
    const a = manager.openDocsTab('/tmp/a.docx')
    const aView = lastCreatedView(createDocsView)
    manager.setChatColumnWidth(380)
    manager.openDocsTab('/tmp/b.docx')
    const bView = lastCreatedView(createDocsView)
    expect(hostedCalls(aView).at(-1)).toEqual(['ai:set-hosted', false])
    expect(hostedCalls(bView)).toEqual([['ai:set-hosted', true]])
    manager.activateTab(a)
    expect(hostedCalls(aView).at(-1)).toEqual(['ai:set-hosted', true])
    expect(hostedCalls(bView).at(-1)).toEqual(['ai:set-hosted', false])
  })

  it('reports the column open and lists the document tabs for chat-column:state', () => {
    expect(manager.chatColumnOpen()).toBe(false)
    expect(manager.documentWebContents()).toEqual([])
    manager.openDocsTab('/tmp/a.docx')
    const view = lastCreatedView(createDocsView)
    expect(manager.documentWebContents()).toEqual([view.webContents])
    manager.setChatColumnWidth(380)
    expect(manager.chatColumnOpen()).toBe(true)
    manager.setChatColumnWidth(0)
    expect(manager.chatColumnOpen()).toBe(false)
  })

  it('tells an editor leaving the strip there is no column, and one coming back the state', () => {
    const id = manager.openDocsTab('/tmp/a.docx')
    const view = lastCreatedView(createDocsView)
    manager.setChatColumnWidth(380)
    const stateCalls = () =>
      view.webContents.send.mock.calls.filter(([channel]) => channel === 'chat-column:state')
    const record = manager.detachTab(id)!
    expect(stateCalls().at(-1)).toEqual(['chat-column:state', null])
    manager.attachTab(record)
    expect(stateCalls().at(-1)).toEqual(['chat-column:state', true, true])
  })

  it('hides the Chat button in the right half of a split only', () => {
    const sheets = manager.openSheetsTab('/tmp/b.xlsx')
    const sheetsView = lastCreatedView(createSheetsView)
    const docs = manager.openDocsTab('/tmp/a.docx')
    const docsView = lastCreatedView(createDocsView)
    manager.setChatColumnWidth(380)
    const last = (view: typeof docsView) =>
      view.webContents.send.mock.calls.filter(([channel]) => channel === 'chat-column:state').at(-1)
    const shown = (view: typeof docsView) => manager.chatButtonShown(view.webContents.id)
    expect(shown(docsView)).toBe(true)
    expect(shown(sheetsView)).toBe(true)
    // docs on the left, sheets on the right
    manager.splitRight(sheets)
    expect(shown(docsView)).toBe(true)
    expect(shown(sheetsView)).toBe(false)
    expect(last(sheetsView)).toEqual(['chat-column:state', true, false])
    // swapped halves: the button moves to the new left half
    manager.splitPair(sheets, docs)
    expect(shown(docsView)).toBe(false)
    expect(shown(sheetsView)).toBe(true)
    expect(last(docsView)).toEqual(['chat-column:state', true, false])
    expect(last(sheetsView)).toEqual(['chat-column:state', true, true])
    // re-layouts send nothing new
    const count = docsView.webContents.send.mock.calls.length
    manager.layout()
    expect(docsView.webContents.send.mock.calls).toHaveLength(count)
    // the split closes: the remaining document shows it again
    manager.closeSplit()
    expect(shown(docsView)).toBe(true)
    expect(last(docsView)).toEqual(['chat-column:state', true, true])
  })

  it('tells a renderer again after each load while it is beside the column', () => {
    manager.setChatColumnWidth(380)
    const a = manager.openDocsTab('/tmp/a.docx')
    const view = lastCreatedView(createDocsView)
    expect(hostedCalls(view)).toEqual([['ai:set-hosted', true]])
    // first load of a new tab, then a reload: the same webContents starts over each time
    const loaded = view.webContents.listeners.get('did-finish-load')!
    loaded()
    loaded()
    expect(hostedCalls(view)).toHaveLength(3)
    expect(hostedCalls(view).every(([, on]) => on === true)).toBe(true)
    // once it has left the column a load sends nothing
    manager.openDocsTab('/tmp/b.docx')
    expect(hostedCalls(view).at(-1)).toEqual(['ai:set-hosted', false])
    loaded()
    expect(hostedCalls(view).at(-1)).toEqual(['ai:set-hosted', false])
    manager.activateTab(a)
    expect(hostedCalls(view).at(-1)).toEqual(['ai:set-hosted', true])
  })

  it('hosts an editor running a chat instruction even with the column away', () => {
    const docs = manager.openDocsTab('/tmp/a.docx')
    const view = lastCreatedView(createDocsView)
    manager.activateTab('home')
    expect(hostedCalls(view)).toEqual([])
    manager.setChatRun(view.webContents.id, true)
    expect(hostedCalls(view)).toEqual([['ai:set-hosted', true]])
    // beside the closed column, on its own tab: still the chat's run
    manager.activateTab(docs)
    expect(hostedCalls(view)).toHaveLength(1)
    manager.setChatRun(view.webContents.id, false)
    expect(hostedCalls(view).at(-1)).toEqual(['ai:set-hosted', false])
  })

  it('uses the requested title until a draft has its own path', () => {
    const id = manager.openDocsTab()
    manager.markChatTab(id, 'thread', 'Plan.docx')
    expect(manager.list().find((t) => t.id === id)).toMatchObject({
      title: 'Plan.docx',
      chat: 'thread',
    })
    const other = manager.openDocsTab('/tmp/existing.docx')
    manager.markChatTab(other, 'thread', 'Wrong.docx')
    expect(manager.list().find((t) => t.id === other)?.title).toBe('existing.docx')
  })

  it('marks the tabs the chat opened', () => {
    const docs = manager.openDocsTab('/tmp/a.docx')
    manager.markChatTab(docs, 'kb-ask-1')
    manager.markChatTab('home', 'kb-ask-1')
    expect(manager.list().find((t) => t.id === docs)?.chat).toBe('kb-ask-1')
    expect(manager.list().find((t) => t.id === 'home')?.chat).toBeUndefined()
  })

  it('hosts PDF, Markdown and web page editors beside the column and while running a chat instruction', () => {
    manager.setChatColumnWidth(380)
    manager.openPdfTab('/tmp/scan.pdf')
    const pdf = lastCreatedView(createPdfView)
    expect(hostedCalls(pdf)).toEqual([['ai:set-hosted', true]])
    manager.openMarkdownTab('/tmp/note.md')
    const mdView = lastCreatedView(createMarkdownView)
    expect(hostedCalls(pdf).at(-1)).toEqual(['ai:set-hosted', false])
    expect(hostedCalls(mdView)).toEqual([['ai:set-hosted', true]])
    manager.openHtmlTab('/tmp/page.html')
    const htmlView = lastCreatedView(createHtmlView)
    expect(hostedCalls(htmlView)).toEqual([['ai:set-hosted', true]])
    // the note behind runs the chat's instruction: hosted though it is not on screen
    manager.setChatRun(mdView.webContents.id, true)
    expect(hostedCalls(mdView).at(-1)).toEqual(['ai:set-hosted', true])
    manager.setChatColumnWidth(0)
    expect(hostedCalls(htmlView).at(-1)).toEqual(['ai:set-hosted', false])
    expect(hostedCalls(mdView).at(-1)).toEqual(['ai:set-hosted', true])
    manager.setChatRun(mdView.webContents.id, false)
    expect(hostedCalls(mdView).at(-1)).toEqual(['ai:set-hosted', false])
  })

  it('does not tell the help tab, which has no AI panel', () => {
    manager.setChatColumnWidth(380)
    manager.openHelpTab()
    manager.openDocsTab('/tmp/a.docx')
    const view = lastCreatedView(createDocsView)
    expect(hostedCalls(view)).toEqual([['ai:set-hosted', true]])
  })
})
