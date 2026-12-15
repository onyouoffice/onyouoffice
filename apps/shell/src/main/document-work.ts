import type {
  WorkDocument,
  WorkDocumentPosition,
  WorkReadRequest,
  WorkReadResult,
  WorkRenameResult,
  WorkTask,
  WorkTaskResult,
} from '@genoffice/agent-core'
import { basename, extname, isAbsolute, relative } from 'node:path'
import { HOSTED_RUN_CHANNELS, type WorkProgress } from '../shared/document-work-api'
import type { DocumentTabKind, OpenDocumentTab, TabSummary } from '../shared/tabs-api'
import { INITIAL_PROMPT_MAX_CHARS } from '../shared/initial-prompt-api'
import { appForPath } from './app-routing'
import { isValidRenameName } from './rename-validation'

/**
 * Main half of the shell chat's work on open documents: which tabs it may
 * address, their compact readouts, and the per-editor queue that hands an
 * instruction to a tab's own AI and waits for that run to end.
 *
 * Electron-free (deps injected) so the routing, validation and timeouts are
 * unit-tested; index.ts wires it to the tab manager and the editor bridges.
 */

/** tab kinds whose editor runs ask_document_ai instructions (hosted-run gate) */
export const WORKER_KINDS: ReadonlySet<string> = new Set([
  'docs',
  'sheets',
  'slides',
  'pdf',
  'markdown',
  'html',
])

/** a queued instruction the editor never took (no AI panel, settings missing, wrong view) */
export const HOSTED_PICKUP_TIMEOUT_MS = 90_000
/** a taken instruction: waiting behind the editor's own run, then its run, including deck generation */
export const HOSTED_RUN_TIMEOUT_MS = 15 * 60_000
/** a tab woken for the chat (restored or asleep): its editor opening its file */
export const EDITOR_LOAD_TIMEOUT_MS = 20_000
/** longest readout returned to the chat model */
export const WORK_READ_MAX_CHARS = 16_000
/** cells one spreadsheet range read expands to */
export const WORK_READ_MAX_CELLS = 400

const POSITION_ORDER: Record<WorkDocumentPosition, number> = {
  left: 0,
  right: 1,
  front: 2,
  background: 3,
}

/**
 * The documents in this window as the chat sees them: the tab manager's
 * document list (no Home, no Present tabs; detached windows are not part of
 * it) placed by the strip's split side and focus.
 */
export function workDocumentsFrom(
  tabs: readonly TabSummary[],
  docs: readonly OpenDocumentTab[],
): WorkDocument[] {
  const byId = new Map(tabs.map((tab) => [tab.id, tab]))
  const result: WorkDocument[] = []
  for (const doc of docs) {
    const tab = byId.get(doc.id)
    if (!tab) continue
    // the chat has no whiteboard work yet: a board is not one of its documents
    if (doc.kind === 'whiteboard') continue
    const position: WorkDocumentPosition = tab.split ?? (tab.active ? 'front' : 'background')
    result.push({
      id: doc.id,
      kind: doc.kind,
      title: doc.title,
      position,
      worker: WORKER_KINDS.has(doc.kind),
      ...(doc.dirty ? { dirty: true } : {}),
    })
  }
  return result.sort((a, b) => POSITION_ORDER[a.position] - POSITION_ORDER[b.position])
}

function clipText(text: string, max = WORK_READ_MAX_CHARS): WorkReadResult {
  return text.length > max ? { text: text.slice(0, max), truncated: true } : { text }
}

function columnName(index: number): string {
  let n = index + 1
  let name = ''
  while (n > 0) {
    const rem = (n - 1) % 26
    name = String.fromCharCode(65 + rem) + name
    n = Math.floor((n - 1) / 26)
  }
  return name
}

function columnIndex(letters: string): number {
  let n = 0
  for (const ch of letters.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64)
  return n - 1
}

export interface ParsedRange {
  sheet?: string
  startCol: number
  startRow: number
  endCol: number
  endRow: number
}

/** "A1:F40", "Budget!B2", "'My sheet'!A1:C3" → bounds (0-based columns, 1-based rows) */
export function parseA1Range(raw: string): ParsedRange | null {
  const text = raw.trim()
  const bang = text.lastIndexOf('!')
  let sheet: string | undefined
  let ref = text
  if (bang >= 0) {
    sheet = text
      .slice(0, bang)
      .trim()
      .replace(/^'(.*)'$/, '$1')
      .replace(/''/g, "'")
    ref = text.slice(bang + 1)
  }
  const match = /^\$?([A-Za-z]{1,3})\$?(\d{1,7})(?::\$?([A-Za-z]{1,3})\$?(\d{1,7}))?$/.exec(
    ref.trim(),
  )
  if (!match) return null
  const c1 = columnIndex(match[1]!)
  const r1 = Number(match[2])
  const c2 = match[3] ? columnIndex(match[3]) : c1
  const r2 = match[4] ? Number(match[4]) : r1
  if (r1 < 1 || r2 < 1) return null
  return {
    ...(sheet ? { sheet } : {}),
    startCol: Math.min(c1, c2),
    startRow: Math.min(r1, r2),
    endCol: Math.max(c1, c2),
    endRow: Math.max(r1, r2),
  }
}

/** the range's cell addresses row by row, cut at `max` cells */
export function rangeAddresses(
  range: ParsedRange,
  max = WORK_READ_MAX_CELLS,
): { addresses: string[]; truncated: boolean } {
  const addresses: string[] = []
  for (let row = range.startRow; row <= range.endRow; row++) {
    for (let col = range.startCol; col <= range.endCol; col++) {
      if (addresses.length >= max) return { addresses, truncated: true }
      addresses.push(`${columnName(col)}${row}`)
    }
  }
  return { addresses, truncated: false }
}

function cellText(cell: unknown): string {
  if (cell === null || cell === undefined) return ''
  if (typeof cell !== 'object') return String(cell)
  const c = cell as Record<string, unknown>
  const value = c.display ?? c.value
  const shown = value === null || value === undefined ? '' : String(value)
  const formula = typeof c.formula === 'string' && c.formula ? c.formula : ''
  return formula ? `${shown} (${formula.startsWith('=') ? formula : `=${formula}`})` : shown
}

/** a cells readout as rows: "B3: Bus | 1200 | =B3*2" with column letters on the first line */
export function formatCellGrid(range: ParsedRange, cells: Record<string, unknown>): string {
  const cols: string[] = []
  for (let col = range.startCol; col <= range.endCol; col++) cols.push(columnName(col))
  const lines = [`columns: ${cols.join(' | ')}`]
  for (let row = range.startRow; row <= range.endRow; row++) {
    const values = cols.map((col) => cellText(cells[`${col}${row}`]))
    if (values.every((v) => v === '')) continue
    lines.push(`row ${row}: ${values.join(' | ')}`)
  }
  if (lines.length === 1) lines.push('(all cells in the range are empty)')
  return lines.join('\n')
}

interface DeckElementInfo {
  type?: unknown
  text?: unknown
  children?: unknown
}

function deckElementTexts(elements: unknown, out: string[]): void {
  if (!Array.isArray(elements)) return
  for (const raw of elements) {
    const el = (raw ?? {}) as DeckElementInfo
    if (typeof el.text === 'string' && el.text.trim()) {
      const kind = el.type === 'table' ? 'table' : 'text'
      out.push(`  - ${kind}: ${el.text.replace(/\n+/g, ' / ')}`)
    }
    deckElementTexts(el.children, out)
  }
}

/** slides' model readout (EMU geometry per element) cut down to the words per slide */
export function compactDeckReadout(model: unknown): string {
  const slides = (model as { slides?: unknown } | null)?.slides
  if (!Array.isArray(slides)) return JSON.stringify(model)
  const lines: string[] = [`${slides.length} slide${slides.length === 1 ? '' : 's'}`]
  for (const [i, slide] of slides.entries()) {
    lines.push(`slide ${i + 1}:`)
    const texts: string[] = []
    deckElementTexts((slide as { elements?: unknown })?.elements, texts)
    lines.push(...(texts.length ? texts : ['  (no text)']))
  }
  return lines.join('\n')
}

/** one family's raw read result as text */
export function readoutText(kind: string, raw: unknown): string {
  if (typeof raw === 'string') return raw
  if (kind === 'slides') return compactDeckReadout(raw)
  const record = (raw ?? {}) as Record<string, unknown>
  if (typeof record.text === 'string') return record.text
  if (typeof record.context === 'string') return record.context
  return JSON.stringify(raw)
}

export interface DocumentReaders {
  /** the whole document as its family's MCP read returns it */
  readWhole(tab: OpenDocumentTab): Promise<unknown>
  /** docs: blocks start..end in full (read_blocks) */
  readBlocks?(tab: OpenDocumentTab, start: number, end: number): Promise<unknown>
  /** sheets: these cells' values (read_sheet with addresses) */
  readCells?(tab: OpenDocumentTab, addresses: string[], sheet?: string): Promise<unknown>
}

export async function readWorkDocument(
  tab: OpenDocumentTab,
  request: WorkReadRequest,
  readers: DocumentReaders,
): Promise<WorkReadResult> {
  if (tab.kind === 'pdf') {
    throw new Error('a PDF cannot be read from the chat; ask its AI to summarize or quote it')
  }
  if (tab.kind === 'sheets' && request.range && readers.readCells) {
    const range = parseA1Range(request.range)
    if (!range) throw new Error(`"${request.range}" is not an A1 range like A1:F40`)
    const { addresses, truncated } = rangeAddresses(range)
    const sheet = range.sheet ?? request.sheet
    const raw = (await readers.readCells(tab, addresses, sheet)) as { cells?: unknown } | null
    const cells = (raw?.cells ?? {}) as Record<string, unknown>
    const head = `cells ${request.range}${sheet && !range.sheet ? ` on ${sheet}` : ''}`
    const clipped = clipText(`${head}\n${formatCellGrid(range, cells)}`)
    return truncated || clipped.truncated ? { ...clipped, truncated: true } : clipped
  }
  if (tab.kind === 'docs' && request.startBlock !== undefined && readers.readBlocks) {
    const end = request.endBlock ?? request.startBlock
    return clipText(readoutText('docs', await readers.readBlocks(tab, request.startBlock, end)))
  }
  return clipText(readoutText(tab.kind, await readers.readWhole(tab)))
}

// ---- the per-editor queue ----

export interface HostedRunOutcomeMessage {
  requestId: string
  ok: boolean
  summary?: string
  changes: number
  error?: string
  cancelled?: boolean
  handBack?: boolean
}

export interface HostedRunDispatcherDeps {
  send(wcId: number, channel: string, payload?: unknown): void
  /** the editor view still exists */
  alive(wcId: number): boolean
  /** the Home brief this view was opened for has not been taken yet */
  initialPromptPending(wcId: number): boolean
  /** call `onGone` once when the view is destroyed (idempotent per view) */
  watch(wcId: number, onGone: () => void): void
  /**
   * the view has chat requests queued or running (`true`, on the first) or
   * none left (`false`): the shell keeps it hosted meanwhile, so the editor's
   * own panel never shows the chat's instruction
   */
  hold?(wcId: number, on: boolean): void
  pickupMs?: number
  runMs?: number
  setTimer?: (fn: () => void, ms: number) => unknown
  clearTimer?: (handle: unknown) => void
  newId?: () => string
}

interface Entry {
  requestId: string
  wcId: number
  instruction: string
  sheetDraft?: string
  /** the chat turn that asked for this run (Onyou AI bills the editor's requests to it) */
  turnId?: string | undefined
  /** the reader's own message, passed on as typed: its reply is shown whole */
  direct?: boolean | undefined
  /** the chat conversation a direct message was typed in */
  thread?: string | undefined
  /** where a direct run's live progress goes (the asking chat) */
  onProgress?: ((progress: WorkProgress) => void) | undefined
  timer: unknown
  settle: (result: Omit<WorkTaskResult, 'id'>) => void
}

const SUMMARY_MAX_CHARS = 2_000
/**
 * A direct run's reply is the answer on screen, not a note for the chat's
 * model. Kept within the chat store's message limit (project-store's
 * MESSAGE_TEXT_MAX_CHARS), so the reply shown is the reply stored.
 */
export const DIRECT_REPLY_MAX_CHARS = 32_000

export interface HostedRunOptions {
  creation?: boolean
  sheetDraft?: string
  /** the reader's own message for this document, not an instruction the chat's model wrote */
  direct?: boolean
  /** the chat conversation a direct message was typed in (the editor keeps each apart) */
  thread?: string
  /** a direct run's live progress (text so far, tool start/end, phase) */
  onProgress?: (progress: WorkProgress) => void
}

const PROGRESS_PHASES = new Set(['thinking', 'responding', 'tool'])

/** An editor's progress message, checked field by field; null when it is not one. */
export function parseHostedRunProgress(
  raw: unknown,
  maxText = DIRECT_REPLY_MAX_CHARS,
): { requestId: string; progress: WorkProgress } | null {
  if (!raw || typeof raw !== 'object') return null
  const m = raw as Record<string, unknown>
  if (typeof m.requestId !== 'string' || !m.requestId) return null
  const requestId = m.requestId
  const name = typeof m.name === 'string' ? m.name.slice(0, 100) : ''
  switch (m.kind) {
    case 'delta':
      return typeof m.text === 'string'
        ? { requestId, progress: { kind: 'delta', text: m.text.slice(0, maxText) } }
        : null
    case 'phase':
      return typeof m.phase === 'string' && PROGRESS_PHASES.has(m.phase)
        ? {
            requestId,
            progress: { kind: 'phase', phase: m.phase as 'thinking' | 'responding' | 'tool' },
          }
        : null
    case 'toolStart':
      return name ? { requestId, progress: { kind: 'toolStart', name } } : null
    case 'toolEnd':
      return name
        ? { requestId, progress: { kind: 'toolEnd', name, isError: m.isError === true } }
        : null
    default:
      return null
  }
}

/**
 * One queue per editor view: requests run one at a time per view (its AI has
 * one loop) and concurrently across views. A request is offered when it is at
 * the head, nothing of this queue is in flight and the view's Home brief has
 * been taken; the editor takes it, runs it, and reports by request id. Every
 * request settles exactly once: report, timeout, abort, or the view closing.
 */
export class HostedRunDispatcher {
  private readonly queues = new Map<number, Entry[]>()
  private readonly inFlight = new Map<number, Entry>()
  private readonly pickupMs: number
  private readonly runMs: number
  private readonly setTimer: (fn: () => void, ms: number) => unknown
  private readonly clearTimer: (handle: unknown) => void
  private readonly newId: () => string
  private seq = 0

  constructor(private readonly deps: HostedRunDispatcherDeps) {
    this.pickupMs = deps.pickupMs ?? HOSTED_PICKUP_TIMEOUT_MS
    this.runMs = deps.runMs ?? HOSTED_RUN_TIMEOUT_MS
    this.setTimer = deps.setTimer ?? ((fn, ms) => setTimeout(fn, ms))
    this.clearTimer =
      deps.clearTimer ?? ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>))
    this.newId = deps.newId ?? (() => `hr${Date.now().toString(36)}-${++this.seq}`)
  }

  /** queue `instruction` for the view; resolves when its run ends (never rejects) */
  ask(
    wcId: number,
    instruction: string,
    signal?: AbortSignal,
    turnId?: string,
    options?: HostedRunOptions,
  ): Promise<Omit<WorkTaskResult, 'id'>> {
    return new Promise((resolve) => {
      if (!this.deps.alive(wcId)) {
        resolve({ ok: false, error: 'the document is no longer open' })
        return
      }
      if (signal?.aborted) {
        resolve({ ok: false, cancelled: true, error: 'stopped before it started' })
        return
      }
      let settled = false
      const onAbort = (): void =>
        this.giveUp(entry, { ok: false, cancelled: true, error: 'stopped' })
      const entry: Entry = {
        requestId: this.newId(),
        wcId,
        instruction,
        turnId,
        ...(options?.creation && !options.direct && options.sheetDraft
          ? { sheetDraft: options.sheetDraft }
          : {}),
        direct: options?.direct === true,
        ...(options?.direct === true && options.thread ? { thread: options.thread } : {}),
        ...(options?.direct === true && options.onProgress
          ? { onProgress: options.onProgress }
          : {}),
        timer: null,
        settle: (result) => {
          if (settled) return
          settled = true
          signal?.removeEventListener('abort', onAbort)
          if (entry.timer !== null) this.clearTimer(entry.timer)
          entry.timer = null
          if (this.pending(wcId) === 0) this.deps.hold?.(wcId, false)
          resolve(result)
        },
      }
      signal?.addEventListener('abort', onAbort, { once: true })
      this.deps.watch(wcId, () => this.viewGone(wcId))
      const queue = this.queues.get(wcId) ?? []
      if (this.pending(wcId) === 0) this.deps.hold?.(wcId, true)
      queue.push(entry)
      this.queues.set(wcId, queue)
      this.offerHead(wcId)
    })
  }

  /** the editor's take: the head request when it may run now, else null */
  take(wcId: number): {
    requestId: string
    instruction: string
    sheetDraft?: string
    direct?: true
    thread?: string
  } | null {
    if (this.inFlight.has(wcId) || this.deps.initialPromptPending(wcId)) return null
    const queue = this.queues.get(wcId)
    const entry = queue?.shift()
    if (!entry) return null
    if (queue!.length === 0) this.queues.delete(wcId)
    this.inFlight.set(wcId, entry)
    if (entry.timer !== null) this.clearTimer(entry.timer)
    entry.timer = this.setTimer(
      () => this.giveUp(entry, { ok: false, timedOut: true, error: 'timed out' }),
      this.runMs,
    )
    return {
      requestId: entry.requestId,
      instruction: entry.instruction,
      ...(entry.sheetDraft ? { sheetDraft: entry.sheetDraft } : {}),
      ...(entry.direct ? { direct: true as const } : {}),
      ...(entry.direct && entry.thread ? { thread: entry.thread } : {}),
    }
  }

  /** the editor's report; ignored unless it is the sender's own in-flight request */
  report(wcId: number, raw: unknown): void {
    if (!raw || typeof raw !== 'object') return
    const message = raw as Partial<HostedRunOutcomeMessage>
    const entry = this.inFlight.get(wcId)
    if (!entry || message.requestId !== entry.requestId) return
    this.inFlight.delete(wcId)
    const changes =
      typeof message.changes === 'number' && Number.isFinite(message.changes) && message.changes > 0
        ? Math.floor(message.changes)
        : 0
    const summary =
      typeof message.summary === 'string' && message.summary.trim()
        ? message.summary.trim().slice(0, entry.direct ? DIRECT_REPLY_MAX_CHARS : SUMMARY_MAX_CHARS)
        : undefined
    const error =
      typeof message.error === 'string' && message.error.trim()
        ? message.error.trim().slice(0, 500)
        : undefined
    entry.settle({
      ok: message.ok === true,
      changes,
      ...(summary ? { summary } : {}),
      ...(message.ok !== true ? { error: error ?? 'the run failed' } : {}),
      ...(message.cancelled === true ? { cancelled: true } : {}),
      // only a direct run may hand its request back, and only untouched
      ...(message.handBack === true && message.ok !== true && entry.direct && changes === 0
        ? { handBack: true }
        : {}),
    })
    this.offerHead(wcId)
  }

  /**
   * An editor's live progress; passed on only for the sender's own in-flight
   * direct request, so a stale or stopped run's events go nowhere.
   */
  progress(wcId: number, raw: unknown): void {
    const parsed = parseHostedRunProgress(raw)
    if (!parsed) return
    const entry = this.inFlight.get(wcId)
    if (!entry || !entry.direct || entry.requestId !== parsed.requestId) return
    try {
      entry.onProgress?.(parsed.progress)
    } catch {
      // the chat that asked is gone; the run's report still settles it
    }
  }

  /** the view's brief was taken (or anything else that may unblock it): offer again */
  nudge(wcId: number): void {
    this.offerHead(wcId)
  }

  /** the chat turn of the view's running request, while one runs */
  turnFor(wcId: number): string | undefined {
    return this.inFlight.get(wcId)?.turnId
  }

  /** requests waiting or running, for diagnostics and tests */
  pending(wcId: number): number {
    return (this.queues.get(wcId)?.length ?? 0) + (this.inFlight.has(wcId) ? 1 : 0)
  }

  private offerHead(wcId: number): void {
    const head = this.queues.get(wcId)?.[0]
    if (!head || this.inFlight.has(wcId)) return
    if (head.timer === null) {
      head.timer = this.setTimer(
        () =>
          this.giveUp(head, {
            ok: false,
            error:
              'the document did not respond in time, so it could not be read or changed; ' +
              'closing and reopening its tab, or restarting the app, usually fixes this',
          }),
        this.pickupMs,
      )
    }
    if (!this.deps.alive(wcId)) {
      this.viewGone(wcId)
      return
    }
    try {
      this.deps.send(wcId, HOSTED_RUN_CHANNELS.available)
    } catch {
      // the take on the editor's next ready covers a lost signal
    }
  }

  private giveUp(entry: Entry, result: Omit<WorkTaskResult, 'id'>): void {
    const running = this.inFlight.get(entry.wcId) === entry
    if (running) {
      this.inFlight.delete(entry.wcId)
      try {
        if (this.deps.alive(entry.wcId)) {
          this.deps.send(entry.wcId, HOSTED_RUN_CHANNELS.cancel, entry.requestId)
        }
      } catch {
        // a view that cannot hear the cancel is closing anyway
      }
    } else {
      const queue = this.queues.get(entry.wcId)
      const index = queue?.indexOf(entry) ?? -1
      if (index < 0) return
      queue!.splice(index, 1)
      if (queue!.length === 0) this.queues.delete(entry.wcId)
    }
    entry.settle(result)
    this.offerHead(entry.wcId)
  }

  private viewGone(wcId: number): void {
    const entries = [...(this.queues.get(wcId) ?? [])]
    const running = this.inFlight.get(wcId)
    if (running) entries.unshift(running)
    this.queues.delete(wcId)
    this.inFlight.delete(wcId)
    for (const entry of entries) entry.settle({ ok: false, error: 'the document was closed' })
  }
}

// ---- the shell renderer's entry points ----

export interface DocumentWorkDeps {
  /** this window's tab strip (split side and focus) */
  tabs(): TabSummary[]
  /** this window's document tabs, dirtiness resolved */
  openDocuments(mode: 'full' | 'routing'): Promise<OpenDocumentTab[]>
  /**
   * The tab's editor view id; undefined when it has no live renderer. A tab
   * that is not loaded (restored or asleep) is woken in the background here.
   */
  webContentsId(tabId: string): number | undefined
  /**
   * Resolves once the view's editor has its document in and can take work;
   * rejects (timeout, view closed) otherwise. Called before every read and
   * hand-off, so a just-woken tab is never asked before it can answer.
   */
  whenLoaded?(tab: OpenDocumentTab, wcId: number, signal?: AbortSignal): Promise<void>
  readers: DocumentReaders
  dispatcher: Pick<HostedRunDispatcher, 'ask'>
  /**
   * Why the view's last run failed when the reason is known outside the
   * editor (Onyou AI: the relay kept refusing for credits); replaces the
   * editor's own error for that document so the chat can say so.
   */
  failureReason?(wcId: number): string | undefined
}

export interface DocumentWork {
  list(mode?: 'full' | 'routing'): Promise<WorkDocument[]>
  read(raw: unknown): Promise<WorkReadResult>
  /** `turnId`: the chat turn the tasks belong to, carried to each editor run */
  ask(
    raw: unknown,
    signal?: AbortSignal,
    turnId?: string,
    options?: HostedRunOptions,
  ): Promise<WorkTaskResult[]>
}

const MAX_TASKS = 3
const MAX_INSTRUCTION_CHARS = 8_000

function nonNegativeInt(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : undefined
}

function loadError(error: unknown): string {
  const reason = error instanceof Error ? error.message : String(error)
  return `the document did not finish loading (${reason}); show its tab and try again`
}

export function createDocumentWork(deps: DocumentWorkDeps): DocumentWork {
  /** the view id once its editor is loaded: wake, then wait for the editor's ready signal */
  const loadedView = async (
    tab: OpenDocumentTab,
    signal?: AbortSignal,
  ): Promise<{ wcId: number } | { error: string }> => {
    const wcId = deps.webContentsId(tab.id)
    if (wcId === undefined) return { error: 'the document could not be opened in the background' }
    if (!deps.whenLoaded) return { wcId }
    try {
      await deps.whenLoaded(tab, wcId, signal)
    } catch (error) {
      if (signal?.aborted) return { error: 'stopped before it started' }
      return { error: loadError(error) }
    }
    return { wcId }
  }

  const current = async (
    mode: 'full' | 'routing' = 'routing',
  ): Promise<{ docs: WorkDocument[]; tabs: OpenDocumentTab[] }> => {
    const tabs = await deps.openDocuments(mode)
    return { docs: workDocumentsFrom(deps.tabs(), tabs), tabs }
  }

  return {
    list: async (mode = 'full') => (await current(mode)).docs,

    read: async (raw) => {
      const request = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
      const id = typeof request.id === 'string' ? request.id : ''
      const { docs, tabs } = await current()
      const tab = tabs.find((t) => t.id === id)
      if (!tab || !docs.some((d) => d.id === id)) {
        throw new Error('that document is not open in this window')
      }
      // a PDF has no readout (readWorkDocument refuses it): nothing to wake
      if (WORKER_KINDS.has(tab.kind) && tab.kind !== 'pdf') {
        const view = await loadedView(tab)
        if ('error' in view) throw new Error(view.error)
      }
      const startBlock = nonNegativeInt(request.startBlock)
      const endBlock = nonNegativeInt(request.endBlock)
      return readWorkDocument(
        tab,
        {
          id,
          ...(typeof request.range === 'string' && request.range.trim()
            ? { range: request.range.trim() }
            : {}),
          ...(typeof request.sheet === 'string' && request.sheet.trim()
            ? { sheet: request.sheet.trim() }
            : {}),
          ...(startBlock !== undefined ? { startBlock } : {}),
          ...(endBlock !== undefined ? { endBlock } : {}),
        },
        deps.readers,
      )
    },

    ask: async (raw, signal, turnId, options) => {
      const list = Array.isArray(raw) ? raw : []
      if (list.length === 0 || list.length > MAX_TASKS) {
        throw new Error(`send one to ${MAX_TASKS} tasks`)
      }
      const { docs, tabs } = await current()
      const seen = new Set<string>()
      // Creation briefs may contain source material. Direct chat edits retain
      // their shorter bound; the work skill separately checks edit requests.
      const limit =
        options?.creation && !options.direct ? INITIAL_PROMPT_MAX_CHARS : MAX_INSTRUCTION_CHARS
      return Promise.all(
        list
          .map(async (item): Promise<WorkTaskResult> => {
            const task = (item && typeof item === 'object' ? item : {}) as Partial<WorkTask>
            const id = typeof task.id === 'string' ? task.id : ''
            const instruction =
              typeof task.instruction === 'string' ? task.instruction.trim().slice(0, limit) : ''
            const doc = docs.find((d) => d.id === id)
            if (!doc) return { id, ok: false, error: 'that document is not open in this window' }
            if (!doc.worker)
              return { id, ok: false, error: `a ${doc.kind} tab cannot be changed from the chat` }
            if (!instruction) return { id, ok: false, error: 'the instruction is empty' }
            if (seen.has(id)) return { id, ok: false, error: 'one task per document per call' }
            seen.add(id)
            const tab = tabs.find((t) => t.id === id)
            if (!tab) return { id, ok: false, error: 'that document is not open in this window' }
            // load first: a restored or sleeping tab has no editor to take the work yet
            const view = await loadedView(tab, signal)
            if ('error' in view) {
              return {
                id,
                ok: false,
                error: view.error,
                ...(signal?.aborted ? { cancelled: true } : {}),
              }
            }
            const { wcId } = view
            const result = await deps.dispatcher.ask(wcId, instruction, signal, turnId, options)
            const reason = !result.ok && !result.cancelled ? deps.failureReason?.(wcId) : undefined
            // one document short of credits is that document's answer, not the whole turn's
            return { id, ...result, ...(reason ? { error: reason } : {}) }
          })
          .map(async (pending) => {
            const result = await pending
            if (!options?.direct && !signal?.aborted) {
              try {
                options?.onProgress?.({
                  kind: 'settled',
                  id: result.id,
                  changed: result.ok && (result.changes ?? 0) > 0,
                })
              } catch {
                // Closing the window must not discard an editor's result.
              }
            }
            return result
          }),
      )
    },
  }
}

// ---- renaming an open document from the chat ----

/** the type a never-saved document is first saved as */
export const NEW_FILE_EXTENSION: Record<DocumentTabKind, string> = {
  docs: '.docx',
  sheets: '.xlsx',
  slides: '.pptx',
  markdown: '.md',
  html: '.html',
  whiteboard: '.whiteboard',
  pdf: '.pdf',
}

/** longest name before the extension */
export const RENAME_STEM_MAX_CHARS = 120

/**
 * The file name a rename request asks for, with the document's own extension.
 * The extension is kept: "Q3 report" and "Q3 report.docx" both give
 * "Q3 report.docx" for a Word document, and a name ending in another
 * document type is refused rather than turned into "plan.xlsx.docx" (the
 * Home rename gate refuses changing the type the same way).
 */
export function renameFileName(
  raw: unknown,
  ext: string,
): { ok: true; name: string } | { ok: false; error: string } {
  const name = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : ''
  if (!name) return { ok: false, error: 'the new name is empty' }
  if (/[\\/]/.test(name)) {
    return { ok: false, error: 'give just a name, without a folder (no / or \\)' }
  }
  const lowerExt = ext.toLowerCase()
  let stem = name.toLowerCase().endsWith(lowerExt) ? name.slice(0, -ext.length).trimEnd() : name
  const otherType = appForPath(stem)
  if (otherType && extname(stem).toLowerCase() !== lowerExt) {
    return {
      ok: false,
      error: `the document stays a ${ext} file; give a name without ${extname(stem)}`,
    }
  }
  stem = stem.replace(/[.\s]+$/, '')
  if (!stem) return { ok: false, error: 'the new name is empty' }
  if (stem.length > RENAME_STEM_MAX_CHARS) {
    return { ok: false, error: `the name is too long (cap ${RENAME_STEM_MAX_CHARS} characters)` }
  }
  const file = `${stem}${ext}`
  if (!isValidRenameName(file)) {
    return {
      ok: false,
      error:
        'that name cannot be used for a file (it has a character like : * ? " < > | or is reserved)',
    }
  }
  return { ok: true, name: file }
}

/** whether `path` lies inside `dir` (not `dir` itself) */
export function isInsideDir(path: string, dir: string): boolean {
  const rel = relative(dir, path)
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel)
}

export interface DocumentRenameDeps {
  /** this window's document tabs */
  openDocuments(): Promise<OpenDocumentTab[]>
  /**
   * A path the reader never saved to: a new workbook's backing file, the
   * converted copy of an imported .doc or .hwp. Such a document is saved,
   * not renamed in place.
   */
  isScratchPath(path: string): boolean
  defaultSaveDir(): string
  uniquePathIn(dir: string, fileName: string): string
  /** rename a file on disk and let recents, stars, chat history and the tab follow */
  renameFile(path: string, name: string): { ok: true; path: string } | { ok: false; error: string }
  /** write an open document's live content to a new file (the editor's own save) */
  saveAs(tab: OpenDocumentTab, filePath: string): Promise<void>
}

function samePath(a: string | undefined, b: string): boolean {
  if (!a) return false
  return process.platform === 'win32' || process.platform === 'darwin'
    ? a.toLowerCase() === b.toLowerCase()
    : a === b
}

/**
 * The chat's rename of an open document. A saved document's file is renamed
 * where it is, through the same steps as Home's rename; one that was never
 * saved gets its first save, under the new name, in the default folder.
 */
export function createDocumentRename(
  deps: DocumentRenameDeps,
): (raw: unknown) => Promise<WorkRenameResult> {
  return async (raw) => {
    const request = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
    const id = typeof request.id === 'string' ? request.id : ''
    const tab = (await deps.openDocuments()).find((t) => t.id === id)
    if (!tab) return { id, ok: false, error: 'that document is not open in this window' }
    const saved = !!tab.filePath && !deps.isScratchPath(tab.filePath)
    if (!saved && tab.kind === 'pdf') {
      return { id, ok: false, error: 'this PDF has no file of its own to rename yet' }
    }
    const ext = saved ? extname(tab.filePath!) : NEW_FILE_EXTENSION[tab.kind]
    if (!ext) return { id, ok: false, error: 'the file has no extension to keep' }
    const wanted = renameFileName(request.name, ext)
    if (!wanted.ok) return { id, ok: false, error: wanted.error }
    if (saved) {
      const result = deps.renameFile(tab.filePath!, wanted.name)
      if (!result.ok) return { id, ok: false, error: result.error }
      return { id, ok: true, name: basename(result.path), path: result.path }
    }
    const target = deps.uniquePathIn(deps.defaultSaveDir(), wanted.name)
    try {
      await deps.saveAs(tab, target)
    } catch (error) {
      return { id, ok: false, error: error instanceof Error ? error.message : String(error) }
    }
    // the editor's save normally moves the tab onto the new file; say so when it did not
    const after = (await deps.openDocuments()).find((t) => t.id === id)
    return {
      id,
      ok: true,
      saved: true,
      name: basename(target),
      path: target,
      adopted: samePath(after?.filePath, target),
    }
  }
}
