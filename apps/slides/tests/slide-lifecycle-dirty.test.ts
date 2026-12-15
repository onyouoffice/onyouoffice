import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { dialog, type WebContents } from 'electron'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const handlers = vi.hoisted(() => new Map<string, (...args: never[]) => unknown>())

vi.mock('electron', () => ({
  app: {
    getPath: () => tmpdir(),
    getName: () => 'slides-test',
    getVersion: () => '0',
    whenReady: () => Promise.resolve(),
  },
  dialog: { showMessageBox: vi.fn(async () => ({ response: 2 })) },
  clipboard: { writeBuffer: () => {} },
  ipcMain: {
    handle: (channel: string, fn: (...args: never[]) => unknown) => handlers.set(channel, fn),
    on: (channel: string, fn: (...args: never[]) => unknown) => handlers.set(channel, fn),
    removeHandler: () => {},
  },
  BrowserWindow: class {},
  webContents: { getAllWebContents: () => [], fromId: () => null },
  Menu: { buildFromTemplate: () => ({}), setApplicationMenu: () => {} },
  session: {
    defaultSession: { protocol: { handle: () => {} }, setDisplayMediaRequestHandler: () => {} },
  },
  nativeImage: {},
  shell: {},
  desktopCapturer: { getSources: async () => [] },
  WebContentsView: class {},
}))
// The shaping chain loads a harfbuzz wasm that cannot resolve in the unit-test env;
// none of the handlers under test measure text.
vi.mock('../src/main/shaped-metrics', () => ({
  shapedMetricsReady: async () => {},
  refineComplexWidths: async () => {},
  complexScriptOf: () => null,
  initShapedMetrics: () => {},
  gtMeasure: (t: string) => ({ width: t.length * 8 }),
  shapedFamily: () => null,
  shapedMeasure: () => ({ width: 0 }),
}))

import { createBlankPptx, getSlideNotes, openPptx } from '@genoffice/pptx-engine'
import { registerSlidesIpc, requestSlidesClose, slidesIsDirty } from '../src/main/slides-main'
import { sessions, type Session } from '../src/main/session-state'

const WC = 1
const FIT = 1280
const event = { sender: { id: WC } } as never

function call(channel: string, ...args: unknown[]): unknown {
  const fn = handlers.get(channel)
  if (!fn) throw new Error(`handler not registered: ${channel}`)
  return (fn as (...a: unknown[]) => unknown)(event, ...args)
}

let session: Session

/** The real predicate behind the close guard, the 30s autosave tick and the AutoSave poll. */
function dirty(): boolean {
  return slidesIsDirty(WC)
}

beforeAll(() => {
  // registerSlidesIpc is guarded by a module-level flag, so it must run exactly once
  registerSlidesIpc()
})

beforeEach(async () => {
  sessions.clear()
  session = {
    path: '',
    fitWidthPx: FIT,
    undoStack: [],
    redoStack: [],
    opened: await openPptx(await createBlankPptx()),
  }
  sessions.set(WC, session)
})

function firstLayoutPath(): string {
  const r = call('slides:get-layouts') as { layouts: { path: string }[] } | null
  const path = r?.layouts[0]?.path
  if (!path) throw new Error('blank deck exposed no slide layout')
  return path
}

describe('AI change review', () => {
  const ops = [{ op: 'setNotes', target: { slide: 0 }, text: 'Pending notes' }]

  it('rejects all pending AI calls and preserves manual notes and undo history', () => {
    call('slides:apply-txn', { ops: [{ ...ops[0], text: 'Manual draft' }] })
    call('slides:history-batch-begin')
    call('slides:apply-txn', { ops, fromAi: true })
    call('slides:apply-txn', { ops: [{ ...ops[0], text: 'Second pass' }], fromAi: true })
    expect(call('slides:discard-ai')).toBeNull()
    call('slides:history-batch-end')
    expect(call('slides:discard-ai')).toHaveLength(1)
    expect(call('slides:get-notes', 0)).toBe('Manual draft')
    expect(session.pendingReview).toBeUndefined()
    expect(dirty()).toBe(true)
    expect(session.redoStack).toHaveLength(0)
    call('slides:undo')
    expect(call('slides:get-notes', 0)).toBe('')
  })

  it('refuses when a manual edit follows an AI call or falls between AI calls', () => {
    call('slides:apply-txn', { ops, fromAi: true })
    call('slides:apply-txn', { ops: [{ ...ops[0], text: 'New manual notes' }] })
    expect(call('slides:discard-ai')).toBeNull()
    expect(call('slides:get-notes', 0)).toBe('New manual notes')
    call('slides:apply-txn', { ops, fromAi: true })
    expect(call('slides:discard-ai')).toBeNull()
    expect(session.pendingReview).toBeDefined()
  })

  it('does not infer an undo boundary from a recovered deck', () => {
    session.pendingReview = {}
    expect(call('slides:discard-ai')).toBeNull()
    call('slides:apply-txn', { ops, fromAi: true })
    expect(call('slides:discard-ai')).toBeNull()
    expect(dirty()).toBe(true)
  })

  it('removes rejected changes from crash recovery without touching the source', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'slides-discard-'))
    session.path = join(dir, 'existing.pptx')
    const key = createHash('sha1').update(session.path).digest('hex').slice(0, 16)
    const recovery = join(tmpdir(), 'slides-autosave', key + '.pptx')
    try {
      mkdirSync(join(tmpdir(), 'slides-autosave'), { recursive: true })
      writeFileSync(session.path, 'original')
      call('slides:apply-txn', { ops, fromAi: true })
      writeFileSync(recovery, 'stale')
      expect(call('slides:discard-ai')).toHaveLength(1)
      expect(existsSync(recovery)).toBe(false)
      expect(dirty()).toBe(false)
      call('slides:apply-txn', { ops: [{ ...ops[0], text: 'Manual' }] })
      call('slides:apply-txn', { ops, fromAi: true })
      writeFileSync(recovery, 'stale')
      expect(call('slides:discard-ai')).toHaveLength(1)
      await vi.waitFor(() => expect(existsSync(recovery)).toBe(true))
      const deck = await openPptx(new Uint8Array(readFileSync(recovery)))
      expect(getSlideNotes(deck.archive, deck.deck.slides[0]!.path)).toBe('Manual')
      expect(readFileSync(session.path, 'utf8')).toBe('original')
    } finally {
      rmSync(recovery, { force: true })
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('leaves a new deck untitled and requires a close decision', async () => {
    call('slides:apply-txn', { ops, fromAi: true })
    expect(dirty()).toBe(true)
    expect(await call('slides:save', true)).toEqual({ ok: false, deferred: true })
    expect(session.path).toBe('')
    const wc = { id: WC, isDestroyed: () => false, send: vi.fn() }
    call('slides:autosave-pref', true)
    expect(await requestSlidesClose(wc as unknown as WebContents)).toBe(false)
    expect(dialog.showMessageBox).toHaveBeenCalled()
    expect(wc.send).not.toHaveBeenCalled()
  })

  it('protects the existing file on blur and close until explicit save', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'slides-review-'))
    try {
      session.path = join(dir, 'existing.pptx')
      writeFileSync(session.path, 'original')
      call('slides:apply-txn', { ops, fromAi: true })
      expect(await call('slides:save', true)).toEqual({ ok: false, deferred: true })
      const wc = { id: WC, isDestroyed: () => false, send: vi.fn() }
      call('slides:autosave-pref', true)
      expect(await requestSlidesClose(wc as unknown as WebContents)).toBe(false)
      expect(wc.send).not.toHaveBeenCalled()
      expect(readFileSync(session.path, 'utf8')).toBe('original')
      expect(await call('slides:save', false)).toMatchObject({ ok: true })
      expect(session.pendingReview).toBeUndefined()
      expect(dirty()).toBe(false)
      expect(await openPptx(new Uint8Array(readFileSync(session.path)))).toBeTruthy()
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('does not hold dry runs, invalid operations, or ordinary editor transactions', () => {
    call('slides:apply-txn', { ops, fromAi: true, dryRun: true })
    call('slides:apply-txn', { ops: [], fromAi: true })
    expect(dirty()).toBe(false)
    call('slides:apply-txn', { ops })
    expect(dirty()).toBe(true)
    expect(session.pendingReview).toBeUndefined()
  })

  it('restores the review requirement with undo and redo', () => {
    call('slides:apply-txn', { ops, fromAi: true })
    call('slides:undo')
    expect(session.pendingReview).toBeUndefined()
    call('slides:redo')
    expect(session.pendingReview).toBeDefined()
  })
})

describe('slide lifecycle marks the session dirty', () => {
  it('insertBlankSlide leaves the session dirty', () => {
    expect(dirty()).toBe(false)
    call('slides:add-blank-slide', { sourceIndex: 0, before: false, fitWidthPx: FIT })
    expect(session.opened.deck.slides).toHaveLength(2)
    expect(dirty()).toBe(true)
  })

  it('insertSlideWithLayout leaves the session dirty', () => {
    const layoutPath = firstLayoutPath()
    expect(dirty()).toBe(false)
    call('slides:add-slide-with-layout', { sourceIndex: 0, layoutPath, fitWidthPx: FIT })
    expect(session.opened.deck.slides).toHaveLength(2)
    expect(dirty()).toBe(true)
  })

  it('duplicateSlide leaves the session dirty', () => {
    expect(dirty()).toBe(false)
    call('slides:add-slide', { sourceIndex: 0, fitWidthPx: FIT })
    expect(session.opened.deck.slides).toHaveLength(2)
    expect(dirty()).toBe(true)
  })

  it('pasteSlide leaves the session dirty', () => {
    call('slides:copy-slides', { slideIndexes: [0] })
    expect(dirty()).toBe(false)
    call('slides:paste-slide', { afterIndex: 0, fitWidthPx: FIT })
    expect(session.opened.deck.slides).toHaveLength(2)
    expect(dirty()).toBe(true)
  })

  it('deleteSlide leaves the session dirty', () => {
    call('slides:add-blank-slide', { sourceIndex: 0, before: false, fitWidthPx: FIT })
    // the insert above already flagged the session; a clean deck proves the delete is what flags it
    session.metaDirty = false
    expect(dirty()).toBe(false)
    call('slides:delete-slide', 0)
    expect(session.opened.deck.slides).toHaveLength(1)
    expect(dirty()).toBe(true)
  })
})

it('compares text by slide path across insertions, deletions and edits', async () => {
  const { previewSlideText } = await import('../src/main/review-preview')
  const slide = (path: string, text: string) =>
    ({
      path,
      elements: [{ type: 'shape', text: { paragraphs: [{ runs: [{ text }] }] } }],
    }) as unknown as import('@genoffice/pptx-engine').Slide
  const same = slide('keep', 'Kept')
  const preview = previewSlideText(
    [same, slide('edit', 'Old'), slide('gone', 'Deleted')],
    [slide('new', 'Added'), same, slide('edit', 'New')],
  )
  expect(preview?.changes).toEqual([
    { location: '1', before: '', after: 'Added' },
    { location: '3', before: 'Old', after: 'New' },
    { location: '3', before: 'Deleted', after: '' },
  ])
  expect(previewSlideText([same], [same])).toBeNull()
  const changed = (before: string, after: string) =>
    previewSlideText([slide('edit', before)], [slide('edit', after)])?.changes[0]
  expect(changed('Title\nOld\nBudget', 'Title\nNew\nBudget')).toEqual({
    location: '1',
    before: 'Old',
    after: 'New',
  })
  expect(changed('Title\nBudget', 'Title\nNew\nBudget')).toMatchObject({ before: '', after: 'New' })
  expect(changed('Title\nOld\nBudget', 'Title\nBudget')).toMatchObject({ before: 'Old', after: '' })
  expect(changed('Old\n' + 'x'.repeat(500), 'New\n' + 'x'.repeat(500))).toMatchObject({
    before: 'Old',
    after: 'New',
  })
})
