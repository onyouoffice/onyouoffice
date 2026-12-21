/**
 * Shared main-process state for GenOffice Slides, extracted from slides-main.ts so
 * the IPC modules (slides-main, ai-ipc, presenter-show) can share it:
 * per-renderer sessions, snapshot undo/redo history, runtime paths, window
 * references, and RenderSlide rebuild helpers.
 */
import type { CreateDocumentRequest, CreateDocumentResult } from '../shared/create-document'
import { BrowserWindow, webContents } from 'electron'
import type { WebContents } from 'electron'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import {
  materializeSlide,
  syncDiagramFrames,
  parseClrMap,
  parseTheme,
  resolveSchemeColor,
  type DeckGuide,
  type OpenedPptx,
  type PageMasterKind,
  type PassthroughElement,
  type Slide,
  type SlideElement,
  type SlideSize,
  type TextElement,
} from '@genoffice/pptx-engine'
import {
  buildRenderSlide,
  type FontMetricsProvider,
  type RenderSlide,
} from '@genoffice/pptx-render'
import { createSystemFontMetrics, resetFontRegistry } from './fonts'
import { tiffToPng } from './tiff-decode'
import { neutralizeJpegOrientation } from './jpeg-orientation'
import { displayMime } from './media-mime'
import type { SlideUpdate } from '../shared/ipc'
import type { FirstNamed } from './replace-draft-path'

export interface RuntimePaths {
  preloadPath: string
  rendererDevUrl?: string | undefined
  rendererFilePath?: string | undefined
  /** Shell router used to open exported PDFs in a new GenOffice tab. */
  openGeneratedPath?: (path: string) => boolean
  /** A picture of an embedded Office file's first page (PNG, size in points); null when it cannot be drawn. */
  renderObjectPreview?: (
    bytes: Uint8Array,
    ext: string,
  ) => Promise<{ png: Uint8Array; widthPt: number; heightPt: number } | null>
  /** Host-owned creator behind the AI create_document tool (the shell routes it into the docs flow). */
  createDocument?: (request: CreateDocumentRequest) => Promise<CreateDocumentResult>
}

export const runtime: RuntimePaths = {
  preloadPath: join(__dirname, '../preload/index.js'),
  rendererDevUrl: process.env.ELECTRON_RENDERER_URL,
  rendererFilePath: join(__dirname, '../renderer/index.html'),
}

export function configureSlidesRuntime(paths: RuntimePaths): void {
  runtime.preloadPath = paths.preloadPath
  runtime.rendererDevUrl = paths.rendererDevUrl
  runtime.rendererFilePath = paths.rendererFilePath
  runtime.openGeneratedPath = paths.openGeneratedPath
  runtime.renderObjectPreview = paths.renderObjectPreview
  runtime.createDocument = paths.createDocument
}

export interface PendingReview {
  /** A full replacement of an existing deck saves as a new copy on explicit Save. */
  separateCopy?: boolean
  deckName?: string
  style?: { topic: string; styleSkill: string; createdAt: string; coreHook?: string }
}

/** Editor windows on the same file share this state. */
export interface Session {
  /** Original bytes at open or the last successful write, independent of recovery copies. */
  diskDigest?: string
  /** Shared by every editor of this deck. Only a successful explicit save accepts it. */
  pendingReview?: PendingReview
  /** Only live edits have a trustworthy baseline. Recovered files never infer one. */
  aiRollback?: {
    before: HistorySnapshot
    after?: HistorySnapshot
    undo: HistorySnapshot[]
    snapshots?: Map<number, HistorySnapshot>
  }
  path: string
  opened: OpenedPptx
  fitWidthPx: number
  undoStack: HistorySnapshot[]
  redoStack: HistorySnapshot[]
  /** Nested history transaction used to collapse an AI tool/run into one undo step. */
  historyBatch?: {
    depth: number
    undoStart: number
    before: HistorySnapshot
  }
  /** Rollback points for the AI panel's Snapshots list, keyed by id (one per AI run that edited the deck). */
  aiSnapshots?: Map<number, HistorySnapshot>
  /** Grid and Guides choices made in this session, re-applied after a history jump */
  view?: {
    snapToGrid?: boolean
    gridSpacing?: number
    guides?: DeckGuide[]
  }
  /** Opened read-only (the file asked for it and the reader agreed): no transaction is applied */
  readOnly?: boolean
  /** The reader has answered the read-only recommendation of this file */
  readOnlyAsked?: boolean
  /** Edits that only touch archive entries (notes/comments; element-level dirty cannot detect them), reset after save */
  metaDirty?: boolean
  /** Monotonic count of metaDirty transitions, so a save can tell a notes/comments
      edit committed while its write was streaming from one the write carried. */
  metaRev?: number
  /** Transform preview gesture in progress (the first preview already pushed an undo snapshot; later previews/final commit do not) */
  transformPreview?: boolean
  /** Redo stack as it was before the preview gesture's pushHistory cleared it; a cancel puts it back */
  previewRedo?: HistorySnapshot[]
  /** The part currently edited in master view (exception to the fidelity rule: only that part is written back) */
  masterEdit?: {
    partPath: string
    slide: Slide
    /** the notes or handout master, laid out on the notes page instead of the slide */
    page?: {
      kind: PageMasterKind
      size: SlideSize
      fitWidthPx: number
      /** shown from PowerPoint's default: the part is written by the first edit */
      pending?: boolean
    }
  } | null
  /** A history-state notification is already queued for this session (coalesces per task) */
  historyNotifyScheduled?: boolean
  /** A deck-changed broadcast is already queued for this session (coalesces per task) */
  deckBroadcastScheduled?: boolean
  /** One entry per queued edit; null requires a full resync, otherwise patches coalesce. */
  deckBroadcastUpdates?: Array<SlideUpdate | null>
  /** Monotonic sequence of the last journaled op entry (collab groundwork) */
  opSeq?: number
  /** Applied-op journal, capped ring — the attachment point for a future sync transport */
  opLog?: OpLogEntry[]
  /** Set when an untitled deck gets its first path from saveSessionDeckTo (see replace-draft-path.ts) */
  firstNamed?: FirstNamed
}
export const sessions = new Map<number, Session>()

// Slide versions are shared until invalidated. Package edits replace entry buffers.
// Comparing both protects changes such as notes that have no rendered element.
function sameDeck(a: HistorySnapshot | undefined, b: HistorySnapshot): boolean {
  if (!a || a.metaDirty !== b.metaDirty || a.entries.size !== b.entries.size) return false
  if (a.size.cx !== b.size.cx || a.size.cy !== b.size.cy) return false
  if (a.slides.length !== b.slides.length || a.slides.some((s, i) => s !== b.slides[i])) {
    return false
  }
  for (const [key, bytes] of a.entries) if (b.entries.get(key) !== bytes) return false
  return true
}

/** Every AI mutation pushes its own pre-edit snapshot before any batch is collapsed. */
export function markAiEdit(session: Session): void {
  const before = session.undoStack.at(-1)
  if (before && !before.pendingReview) {
    session.aiRollback = {
      before,
      undo: session.undoStack.slice(0, -1),
      snapshots: session.aiSnapshots && new Map(session.aiSnapshots),
    }
  } else if (!before || !sameDeck(session.aiRollback?.after, before)) {
    // A manual change between two AI calls must survive rejection.
    session.aiRollback = undefined
  }
  if (session.aiRollback) session.aiRollback.after = undefined
  session.pendingReview = { ...session.pendingReview }
  scheduleHistoryNotify(session)
}

/** Capture the final state after layout fixes, reparsing and metadata changes. */
export function finishAiEdit(session: Session): void {
  if (session.aiRollback) session.aiRollback.after = takeSnapshot(session)
}

export function canDiscardAi(session: Session): boolean {
  return !!(
    session.pendingReview &&
    session.aiRollback?.after &&
    !session.masterEdit &&
    !session.historyBatch &&
    !session.transformPreview &&
    !session.readOnly &&
    sameDeck(session.aiRollback.after, takeSnapshot(session))
  )
}

export function discardAiEdits(session: Session): boolean {
  const rollback = session.aiRollback
  if (!rollback || !canDiscardAi(session)) return false
  restoreSnapshot(session, rollback.before)
  session.undoStack = rollback.undo
  session.redoStack = []
  session.aiSnapshots = rollback.snapshots
  session.aiRollback = undefined
  scheduleHistoryNotify(session)
  scheduleDeckBroadcast(session)
  return true
}

export function canAutoSave(session: Session): boolean {
  return !!session.path && !session.pendingReview && !session.readOnly
}

/** Flag an archive-only edit (notes/comments) and advance the save-snapshot counter. */
export function markMetaDirty(session: Session): void {
  session.metaDirty = true
  session.metaRev = (session.metaRev ?? 0) + 1
}

// ── Op journal (collab groundwork) ──────────────────────────────────────
// Every applied transaction appends its records here in order. Snapshot restores
// (undo/redo/AI rollback) append a `reset` marker instead of inverse entries: a
// consumer that cannot invert must full-resync past one. Payloads (e.g. picture
// bytes) are kept verbatim; content-addressing them is the transport layer's job.
export interface OpLogEntry {
  seq: number
  source: 'edit' | 'batch' | 'script' | 'generate' | 'reset'
  ops: Array<{ op: { op: string; [k: string]: unknown }; slideId?: string; created?: string[] }>
}
const OP_LOG_MAX = 200

export function journalOps(
  session: Session,
  source: Exclude<OpLogEntry['source'], 'reset'>,
  records: Array<{
    op: { op: string; [k: string]: unknown }
    slideId?: string
    created?: string[]
  }>,
): void {
  if (records.length === 0) return
  const seq = (session.opSeq = (session.opSeq ?? 0) + 1)
  const log = (session.opLog ??= [])
  log.push({
    seq,
    source,
    ops: records.map((r) => ({
      op: r.op,
      ...(r.slideId ? { slideId: r.slideId } : {}),
      ...(r.created ? { created: r.created } : {}),
    })),
  })
  while (log.length > OP_LOG_MAX) log.shift()
}

// ── Undo/redo (snapshot-based) ─────────────────────────────────────────
// The engine edits a private working copy of each slide. History shares the
// detached copy of a slide version until the working copy is edited again.
// Archive entries are replaced wholesale, so their byte buffers can be shared.
export interface HistorySnapshot {
  pendingReview?: PendingReview
  readonly slides: readonly Slide[]
  readonly entries: ReadonlyMap<string, Uint8Array>
  readonly size: Readonly<SlideSize>
  /** archive-only edits (notes, theme) flag the session, so undo must restore that too */
  metaDirty: boolean
}
const MAX_HISTORY = 50

interface SlideVersion {
  snapshot?: Slide
  render?: CachedRenderSlide
  // The engine can refresh SmartArt while drawing, copying or saving. It
  // replaces these diagram objects in place, even outside an edit transaction.
  diagrams: Array<readonly [PassthroughElement, PassthroughElement['diagram']]>
  // XML serialization can mint creation IDs and math wrappers without an edit.
  dirtyElements: Array<readonly [SlideElement, string, boolean | undefined]>
}
const slideVersions = new WeakMap<Slide, SlideVersion>()

export function invalidateSlideVersion(slide: Slide): void {
  slideVersions.delete(slide)
}

function slideVersion(slide: Slide): SlideVersion {
  const previous = slideVersions.get(slide)
  if (
    previous &&
    previous.diagrams.every(([el, diagram]) => el.diagram === diagram) &&
    previous.dirtyElements.every(
      ([el, xml, mathChoice]) => el.anchor.originalXml === xml && el.mathChoice === mathChoice,
    )
  )
    return previous
  const version: SlideVersion = { diagrams: [], dirtyElements: [] }
  for (const el of slide.elements) {
    if (el.type === 'passthrough' && el.diagram?.layout && !el.diagram.cached)
      version.diagrams.push([el, el.diagram])
    if (hasDirtyElementXml(el))
      version.dirtyElements.push([el, el.anchor.originalXml, el.mathChoice])
  }
  slideVersions.set(slide, version)
  return version
}

export function hasDirtyElementXml(el: SlideElement): boolean {
  return !!(
    el.dirty ||
    el.dirtyTransform ||
    el.dirtyFill ||
    el.dirtyStroke ||
    el.dirtySrcRect ||
    el.dirtyPPr
  )
}

/** A parsed slide is a graph of records and arrays. Only freeze detached
 * history copies, keeping the engine's working objects writable. */
function freezeSlideModel(value: unknown): void {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return
  Object.freeze(value)
  for (const child of Object.values(value)) freezeSlideModel(child)
}

function trimHistory(stack: HistorySnapshot[]): void {
  while (stack.length > MAX_HISTORY) stack.shift()
}

export function takeSnapshot(session: Session): HistorySnapshot {
  return {
    slides: Object.freeze(
      session.opened.deck.slides.map((slide) => {
        const version = slideVersion(slide)
        if (!version.snapshot) {
          version.snapshot = structuredClone(slide)
          freezeSlideModel(version.snapshot)
        }
        return version.snapshot
      }),
    ),
    entries: new Map(session.opened.archive.entries),
    size: { ...session.opened.deck.size },
    metaDirty: !!session.metaDirty,
    pendingReview: session.pendingReview,
  }
}

/**
 * Tell the renderer whether undo/redo have anything to apply (drives the QAT
 * button gray states). Deferred with setImmediate so no-op handlers that push
 * a snapshot and then pop it back in the same turn report the settled state,
 * and multiple stack changes per turn coalesce into one message.
 */
export function scheduleHistoryNotify(session: Session): void {
  if (session.historyNotifyScheduled) return
  session.historyNotifyScheduled = true
  setImmediate(() => {
    session.historyNotifyScheduled = false
    pruneMediaSources(session)
    // A shared session (second window on the same file, presenter audience) has
    // several attached webContents; the undo/redo button states change for all.
    for (const id of attachedIds(session)) {
      webContents.fromId(id)?.send('slides:history-changed', {
        pendingReview: !!session.pendingReview,
        canUndo: session.undoStack.length > 0,
        canRedo: session.redoStack.length > 0,
      })
    }
  })
}

/** webContents ids currently mapped to this session (aliased entries included). */
export function attachedIds(session: Session): number[] {
  const ids: number[] = []
  for (const [id, s] of sessions) if (s === session) ids.push(id)
  return ids
}

/**
 * View-only attachments (presenter audience windows). They receive broadcasts
 * but cannot save, so they must not count as "someone still holds this
 * document" in close guards.
 */
export const viewerWcIds = new Set<number>()

/** Attached windows that can actually edit/save the session. */
export function editorAttachedIds(session: Session): number[] {
  return attachedIds(session).filter((id) => !viewerWcIds.has(id))
}

/**
 * Push the session's current render state to every attached window (coalesced
 * per task, like scheduleHistoryNotify, so it fires after the handler's own
 * post-processing). No-op for the ordinary single-window session; with a second
 * window on the same file this is what makes one side's edit appear on the
 * other. The originating window applies its handler's return value and simply
 * receives the same state again.
 */
export function scheduleDeckBroadcast(session: Session): void {
  ;(session.deckBroadcastUpdates ??= []).push(null)
  if (session.deckBroadcastScheduled) return
  session.deckBroadcastScheduled = true
  setImmediate(() => {
    session.deckBroadcastScheduled = false
    const updates = session.deckBroadcastUpdates ?? []
    session.deckBroadcastUpdates = undefined
    const ids = attachedIds(session)
    if (ids.length < 2) return
    const last = updates.at(-1)
    const partial = last && updates.every((update) => update !== null)
    const changed = new Map<string | undefined, RenderSlide>()
    if (partial) {
      for (const update of updates) {
        for (const slide of update!.slides) changed.set(slide.partPath, slide)
      }
    }
    const payload = {
      ...(partial ? { order: last.order } : {}),
      slides: partial
        ? [...changed.values()].filter((s) => last.order.includes(s.partPath!))
        : buildAllRenderSlides(session.opened, session.fitWidthPx),
      size: { cx: session.opened.deck.size.cx, cy: session.opened.deck.size.cy },
    }
    for (const id of ids) webContents.fromId(id)?.send('slides:deck-changed', payload)
  })
}

/** Call before an edit operation: push onto the undo stack and clear the redo stack. */
export function pushHistory(session: Session): void {
  session.undoStack.push(takeSnapshot(session))
  trimHistory(session.undoStack)
  session.redoStack = []
  scheduleHistoryNotify(session)
}

/** Begin a nestable transaction. Individual edit handlers keep their normal rollback behavior. */
export function beginHistoryBatch(session: Session): void {
  if (session.historyBatch) {
    session.historyBatch.depth += 1
    return
  }
  session.historyBatch = {
    depth: 1,
    undoStart: session.undoStack.length,
    before: takeSnapshot(session),
  }
}

/**
 * End a transaction and collapse every successful edit since begin into the pre-transaction
 * snapshot. Failed/no-op handlers can continue popping their own snapshots safely.
 * Returns the pre-transaction snapshot when the outermost end collapsed real edits (null otherwise),
 * so the caller can register it as an AI-panel rollback point.
 */
export function endHistoryBatch(session: Session): HistorySnapshot | null {
  const batch = session.historyBatch
  if (!batch) return null
  batch.depth -= 1
  if (batch.depth > 0) return null
  session.historyBatch = undefined
  if (session.undoStack.length <= batch.undoStart) return null
  session.undoStack.splice(batch.undoStart)
  session.undoStack.push(batch.before)
  trimHistory(session.undoStack)
  scheduleHistoryNotify(session)
  return batch.before
}

/** Preserve the old deck and its history when AI replaces the entire presentation. */
export function carryHistoryForReplacement(
  previous: Session | undefined,
  replacement: Session,
): void {
  if (!previous) return
  pushHistory(previous)
  replacement.undoStack = previous.undoStack
  replacement.redoStack = previous.redoStack
  replacement.historyBatch = previous.historyBatch
  replacement.aiSnapshots = previous.aiSnapshots
  replacement.aiRollback = previous.aiRollback
  scheduleHistoryNotify(replacement)
}

const MAX_AI_SNAPSHOTS = 20
let nextAiSnapshotId = 1

/** Register a rollback point (stored as its own copy; `snap` typically also sits on the undo stack). */
export function registerAiSnapshot(session: Session, snap: HistorySnapshot): number {
  const map = (session.aiSnapshots ??= new Map())
  const id = nextAiSnapshotId++
  map.set(id, { ...snap, entries: new Map(snap.entries), size: { ...snap.size } })
  while (map.size > MAX_AI_SNAPSHOTS) map.delete(map.keys().next().value as number)
  return id
}

/**
 * Roll the deck back to a registered AI snapshot; the pre-rollback state becomes one undo step.
 * The snapshot stays registered: undoing the roll-back puts the run's edits back, and the reply
 * offers the same roll-back again. The ring's cap is what releases it.
 */
export function restoreAiSnapshot(session: Session, id: number): boolean {
  const snap = session.aiSnapshots?.get(id)
  if (!snap) return false
  pushHistory(session)
  restoreSnapshot(session, snap)
  return true
}

export function restoreSnapshot(session: Session, snap: HistorySnapshot): void {
  // Keep private working copies that already match, even if they moved. Clone
  // restored versions before giving them to the mutable engine.
  const liveByPath = new Map(session.opened.deck.slides.map((slide) => [slide.path, slide]))
  session.opened.deck.slides = snap.slides.map((saved) => {
    const live = liveByPath.get(saved.path)
    if (live && slideVersion(live).snapshot === saved) return live
    const restored = structuredClone(saved)
    slideVersion(restored).snapshot = saved
    return restored
  })
  session.opened.deck.size = { ...snap.size }
  session.metaDirty = snap.metaDirty
  session.pendingReview = snap.pendingReview
  const entries = session.opened.archive.entries
  entries.clear()
  for (const [k, v] of snap.entries) entries.set(k, v)
  // The journal cannot express a snapshot jump as ops; mark the divergence so a
  // future consumer knows to full-resync rather than replay across it.
  if (session.opLog?.length) {
    const seq = (session.opSeq = (session.opSeq ?? 0) + 1)
    session.opLog.push({ seq, source: 'reset', ops: [] })
    while (session.opLog.length > OP_LOG_MAX) session.opLog.shift()
  }
}

/**
 * Close a history batch that outlived its run: an AI tool path that
 * throws between begin and end would otherwise leave historyBatch set forever,
 * and undo/redo — which refuse to run mid-batch — would silently do nothing for
 * the rest of the session. Collapsing here keeps the run's edits as one step.
 */
export function settleStaleHistoryBatch(session: Session): void {
  while (session.historyBatch) {
    const collapsed = endHistoryBatch(session)
    if (collapsed) registerAiSnapshot(session, collapsed)
  }
}

// ── Window references (shell tab mode + active renderer tracking) ──────
export const windowRefs = {
  /** Parent window for dialogs in tab mode (the shell's single BrowserWindow) */
  shellWindow: null as BrowserWindow | null,
  /** Currently active slides renderer (window or tab view) — target of menu commands; the shell updates it on tab switch */
  activeWebContents: null as WebContents | null,
}

export function setSlidesShellWindow(win: BrowserWindow | null): void {
  windowRefs.shellWindow = win
}

/** Shell-registered hook (aggregate/tab mode only): cover the tab strip with a tab's
 *  view during a slideshow without going through HTML fullscreen. Standalone slides
 *  windows have no tab strip and leave this null. */
export const showChrome = {
  setBleed: null as ((wc: WebContents, on: boolean) => void) | null,
  /** the window hosting a tab's WebContentsView when BrowserWindow.fromWebContents
   *  cannot tell (a detached "Open in New Window" / torn-off editor) */
  hostWindow: null as ((wc: WebContents) => BrowserWindow | undefined) | null,
}

export function setSlidesShowBleed(cb: (wc: WebContents, on: boolean) => void): void {
  showChrome.setBleed = cb
}

export function setSlidesHostWindowHook(
  fn: ((wc: WebContents) => BrowserWindow | undefined) | null,
): void {
  showChrome.hostWindow = fn
}

/** the window a tab view lives in: its own BrowserWindow, the shell-registered
 *  detached window, else the shell window */
export function hostWindowFor(wc: WebContents): BrowserWindow | undefined {
  const own = BrowserWindow.fromWebContents(wc) ?? showChrome.hostWindow?.(wc)
  if (own && !own.isDestroyed()) return own
  return windowRefs.shellWindow && !windowRefs.shellWindow.isDestroyed()
    ? windowRefs.shellWindow
    : undefined
}

export function setActiveSlidesWebContents(wc: WebContents | null): void {
  windowRefs.activeWebContents = wc
}

export function dialogParent(): BrowserWindow | undefined {
  // Focused window first: a detached editor window must parent its own dialogs
  // (the shell's tab views live inside the shell window, so tab mode is unchanged)
  return BrowserWindow.getFocusedWindow() ?? windowRefs.shellWindow ?? undefined
}

// ── RenderSlide rebuild helpers ─────────────────────────────────────────

/** Precise system-font metrics (lazily built, shared process-wide; unmatched fonts fall back to heuristics per run). */
let fontMetrics: FontMetricsProvider | null = null
let renderMetricsVersion = 0
export function getFontMetrics(): FontMetricsProvider {
  if (!fontMetrics) fontMetrics = createSystemFontMetrics()
  return fontMetrics
}

/** Drop the cached metrics (and its font registry) after the user font store changes. */
export function resetFontMetrics(): void {
  resetFontRegistry()
  fontMetrics = null
}

/** Renderer-measured widths can change without replacing the metrics provider. */
export function refreshRenderMetrics(): void {
  renderMetricsVersion += 1
}

interface CachedRenderSlide {
  opened: OpenedPptx
  fitWidthPx: number
  size: SlideSize
  metrics: FontMetricsProvider
  metricsVersion: number
  slideNo?: number
  second?: number
  media: Map<string, string | undefined>
  rendered: RenderSlide
}

function hasTextField(slide: Slide, matches: (field: string) => boolean): boolean {
  const hasField = (el: SlideElement): boolean =>
    el.type === 'group'
      ? el.children.some(hasField)
      : !!(el as TextElement).text?.paragraphs.some((p) =>
          p.runs.some((r) => r.field !== undefined && matches(r.field)),
        )
  return slide.elements.some(hasField) || !!slide.decorations?.some(hasField)
}

const isSlideNumber = (field: string) => field === 'slidenum'

function renderSlideAt(
  opened: OpenedPptx,
  slide: Slide,
  index: number,
  fitWidthPx: number,
  now: Date,
  reuse: boolean,
): RenderSlide {
  const version = slideVersion(slide)
  const cached = version.render
  const size = opened.deck.size
  const slideNo = index + 1
  const second = Math.floor(now.getTime() / 1000)
  const metrics = getFontMetrics()
  const resolveMedia = makeMediaResolver(opened, slide.path)
  if (
    reuse &&
    cached?.opened === opened &&
    cached.fitWidthPx === fitWidthPx &&
    cached.size.cx === size.cx &&
    cached.size.cy === size.cy &&
    cached.metrics === metrics &&
    cached.metricsVersion === renderMetricsVersion &&
    (cached.slideNo === undefined || cached.slideNo === slideNo) &&
    (cached.second === undefined || cached.second === second) &&
    [...cached.media].every(([ref, url]) => resolveMedia(ref) === url)
  )
    return cached.rendered

  const media = new Map<string, string | undefined>()
  const rendered = buildRenderSlide(slide, size, {
    fitWidthPx,
    media: (ref) => {
      const url = resolveMedia(ref)
      media.set(ref, url)
      return url
    },
    metrics,
    slideNo,
    now,
  })
  version.render = {
    opened,
    size: { ...size },
    fitWidthPx,
    metrics,
    metricsVersion: renderMetricsVersion,
    slideNo: hasTextField(slide, isSlideNumber) ? slideNo : undefined,
    second: hasTextField(slide, (field) => !isSlideNumber(field)) ? second : undefined,
    media,
    rendered,
  }
  return rendered
}

export function buildAllRenderSlides(opened: OpenedPptx, fitWidthPx: number): RenderSlide[] {
  // an edit that did not go through the executor may have left a diagram behind its frame
  syncDiagramFrames(opened)
  const now = new Date()
  return opened.deck.slides.map((slide, i) =>
    renderSlideAt(opened, slide, i, fitWidthPx, now, true),
  )
}

/** Insertions only change new pages and shifted slide-number fields. Order is cheap
 * metadata; unchanged render trees stay in the renderer, keyed by their part path. */
export function buildSlideUpdate(session: Session, before: string[], changed: number[] = []) {
  const { opened, fitWidthPx } = session
  syncDiagramFrames(opened)
  const now = new Date()
  const previous = new Map(before.map((path, i) => [path, i]))
  const changedIndexes = new Set(changed)
  const update: SlideUpdate = {
    order: opened.deck.slides.map((s) => s.path),
    slides: opened.deck.slides.flatMap((s, i) => {
      const oldIndex = previous.get(s.path)
      const renumber = oldIndex !== undefined && oldIndex !== i && hasTextField(s, isSlideNumber)
      return oldIndex === undefined || changedIndexes.has(i) || renumber
        ? [renderSlideAt(opened, s, i, fitWidthPx, now, false)]
        : []
    }),
  }
  // The transaction just queued this edit. Supply its partial state to other attached
  // windows too; any unrelated edit in the same task still forces a full resync.
  const pending = session.deckBroadcastUpdates
  if (pending?.length) pending[pending.length - 1] = update
  return update
}

/** Office theme-class slot (MsftOfcThm_<slot>_Fill/_Stroke) → schemeClr name. */
const SVG_THEME_SLOTS: Record<string, string> = {
  background1: 'bg1',
  text1: 'tx1',
  background2: 'bg2',
  text2: 'tx2',
  accent1: 'accent1',
  accent2: 'accent2',
  accent3: 'accent3',
  accent4: 'accent4',
  accent5: 'accent5',
  accent6: 'accent6',
  hyperlink: 'hlink',
  followedhyperlink: 'folHlink',
}

/**
 * Office-exported SVGs carry `.MsftOfcThm_<slot>_Fill/_Stroke` CSS classes whose baked
 * values PowerPoint rewrites to the CURRENT theme's colors at render time (the static
 * value is just the export-time snapshot — probe deck: a bg1-classed blob draws white
 * on a white theme, not its baked blue). Mirror that rewrite before serving the SVG.
 */
export function retintThemedSvg(svg: string, opened: OpenedPptx, slidePath?: string): string {
  const path = slidePath ?? opened.deck.slides[0]?.path
  if (!path) return svg
  let theme
  try {
    const chain = opened.archive.resolveSlideChain(path)
    const themeXml = chain.themePath ? opened.archive.readText(chain.themePath) : null
    if (!themeXml) return svg
    theme = parseTheme(themeXml)
    const masterXml = chain.masterPath ? opened.archive.readText(chain.masterPath) : undefined
    const layoutXml = chain.layoutPath ? opened.archive.readText(chain.layoutPath) : undefined
    theme.clrMap = parseClrMap(
      masterXml ?? undefined,
      layoutXml ?? undefined,
      opened.archive.readText(path) ?? undefined,
    )
  } catch {
    return svg
  }
  return svg.replace(
    /\.MsftOfcThm_(\w+?)_(Fill|Stroke)\w*\s*\{[^}]*\}/g,
    (rule, slot: string, kind: string) => {
      const scheme = SVG_THEME_SLOTS[slot.toLowerCase()]
      const color = scheme ? resolveSchemeColor(scheme, theme) : undefined
      if (!color) return rule
      const prop = kind === 'Stroke' ? 'stroke' : 'fill'
      return rule.replace(new RegExp(`${prop}\\s*:\\s*[^;}]+`, 'g'), `${prop}:${color}`)
    },
  )
}

type MediaSource = {
  opened: WeakRef<OpenedPptx>
  bytes: WeakRef<Uint8Array>
  mediaRef: string
  slidePath?: string
}
const mediaSources = new Map<string, MediaSource>()
const mediaUrls = new WeakMap<OpenedPptx, Map<string, string>>()
const mediaCleanup = new FinalizationRegistry<Map<string, string>>((urls) => {
  for (const url of urls.values()) mediaSources.delete(url)
})
const byteVersions = new WeakMap<Uint8Array, number>()
let nextByteVersion = 0
function byteVersion(bytes: Uint8Array | null): number {
  if (!bytes) return 0
  let version = byteVersions.get(bytes)
  if (version === undefined) byteVersions.set(bytes, (version = ++nextByteVersion))
  return version
}

/** Keep archive and rollback bytes, including media used by masters, layouts and notes. */
export function pruneMediaSources(session: Session): void {
  const urls = mediaUrls.get(session.opened)
  if (!urls) return
  const snapshots = [
    ...session.undoStack,
    ...session.redoStack,
    ...(session.previewRedo ?? []),
    ...(session.historyBatch ? [session.historyBatch.before] : []),
    ...(session.aiSnapshots?.values() ?? []),
    ...(session.aiRollback ? [session.aiRollback.before] : []),
  ]
  const retained = new Set(session.opened.archive.entries.values())
  for (const snapshot of snapshots)
    for (const bytes of snapshot.entries.values()) retained.add(bytes)
  for (const [key, url] of urls) {
    const bytes = mediaSources.get(url)?.bytes.deref()
    if (!bytes || !retained.has(bytes)) {
      urls.delete(key)
      mediaSources.delete(url)
    }
  }
}

/** Resolve opaque media URLs without cloning image bytes across the IPC boundary.
 * Weak references leave archive/history responsible for the lifetime of the bytes.
 * A replacement gets a new URL; undo reuses the original URL and decoded image. */
export function makeMediaResolver(opened: OpenedPptx, slidePath?: string) {
  return (mediaRef: string): string | undefined => {
    const bytes = opened.archive.readBytes(mediaRef)
    if (!bytes) return undefined
    const mime = displayMime(mediaRef, bytes)
    let context = ''
    // SVG theme classes depend on the live theme and clrMap, including per-slide overrides.
    if (mime === 'image/svg+xml') {
      const path = slidePath ?? opened.deck.slides[0]?.path
      if (path) {
        const chain = opened.archive.resolveSlideChain(path)
        context = [path, chain.layoutPath, chain.masterPath, chain.themePath]
          .map((p) => `${p}:${byteVersion(p ? opened.archive.readBytes(p) : null)}`)
          .join('|')
      }
    }
    let urls = mediaUrls.get(opened)
    if (!urls) {
      urls = new Map()
      mediaUrls.set(opened, urls)
      mediaCleanup.register(opened, urls)
    }
    const key = `${byteVersion(bytes)}:${mime}:${context}`
    let url = urls.get(key)
    if (!url) {
      url = `genoffice-slide-media://archive/${randomUUID()}?mime=${encodeURIComponent(mime)}`
      urls.set(key, url)
      mediaSources.set(url, {
        opened: new WeakRef(opened),
        bytes: new WeakRef(bytes),
        mediaRef,
        ...(slidePath ? { slidePath } : {}),
      })
    }
    return url
  }
}

/** Display-only conversion; the original archive bytes are untouched for PPTX save. */
export function readSlideMedia(url: string): { body: Uint8Array; mime: string } | null {
  const source = mediaSources.get(url)
  const opened = source?.opened.deref()
  const bytes = source?.bytes.deref()
  if (!source || !opened || !bytes) return null
  let mime = displayMime(source.mediaRef, bytes)
  let body = bytes
  if (mime === 'image/tiff') {
    const decoded = tiffToPng(bytes)
    if (!decoded) return null
    body = decoded.png
    mime = 'image/png'
  } else if (mime === 'image/svg+xml') {
    const text = Buffer.from(bytes).toString('utf8')
    body = Buffer.from(retintThemedSvg(text, opened, source.slidePath), 'utf8')
  } else if (mime === 'image/jpeg') {
    body = neutralizeJpegOrientation(bytes)
  }
  return { body, mime }
}

/** Rebuild a single page's RenderSlide (sent back to the renderer after an edit). */
export function rebuildSlide(session: Session, slideIndex: number): RenderSlide | null {
  const { opened, fitWidthPx } = session
  const slide = opened.deck.slides[slideIndex]
  if (!slide) return null
  syncDiagramFrames(opened)
  return renderSlideAt(opened, slide, slideIndex, fitWidthPx, new Date(), false)
}

/**
 * Rebuild the RenderSlide after re-parsing the whole page (the model is stale after a chart
 * edit and needs a reparse). Equivalent to materializeSlide then rebuildSlide, but without the
 * structureDirty save logic.
 */
export function rebuildSlideWithReparse(session: Session, slideIndex: number): RenderSlide | null {
  const fresh = materializeSlide(session.opened, slideIndex)
  if (!fresh) return null
  return renderSlideAt(session.opened, fresh, slideIndex, session.fitWidthPx, new Date(), false)
}
