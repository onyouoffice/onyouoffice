import {
  BooleanNumber,
  ICommandService,
  IUndoRedoService,
  IUniverInstanceService,
  LocaleType,
  LogLevel,
  RedoCommand,
  UndoCommand,
  Univer,
  UniverInstanceType,
} from '@univerjs/core'
import { FUniver } from '@univerjs/core/facade'
import { UniverFormulaEnginePlugin } from '@univerjs/engine-formula'
import { UniverRenderEnginePlugin } from '@univerjs/engine-render'
import { UniverSheetsPlugin, SetRangeValuesMutation } from '@univerjs/sheets'
import '@univerjs/sheets/facade'
import { UniverSheetsFormulaPlugin } from '@univerjs/sheets-formula'
import type { CellBounds } from '@genoffice/xlsx-gateway/domain/chart-visual'
import type { WorkbookOperation } from '@genoffice/xlsx-gateway/domain/workbook-dsl'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AiReview } from '../src/renderer/ai-review'
import { unionBounds } from '../src/renderer/chart-sync-pending'
import {
  createEditJournal,
  recordChartEdit,
  journalSize,
  recordSetRangeValues,
  toSaveEdits,
} from '../src/renderer/edit-journal'
import { t } from '../src/renderer/i18n/locale'
import {
  applyChangePlan,
  deferCellEditNotifications,
  planFromOps,
  type ApplyPlanOptions,
  type OpExecutorContext,
} from '../src/renderer/op-executor'
import { installSheetProtectionGuard, UNPROTECTED_SHEET } from '../src/renderer/sheet-protection'
import {
  aiBulkUndoGate,
  installJournalSuppressionUndoFilter,
  type LazyWorkbookState,
  type UniverRuntime,
} from '../src/renderer/univer-state'
import { queueChartDataSync, type VisualSyncContext } from '../src/renderer/visual-edit-sync'

const cleanup: (() => void)[] = []
afterEach(() => {
  for (const dispose of cleanup.splice(0).reverse()) dispose()
})

function workbook(options: { immediate?: boolean; afterWrite?: () => void } = {}) {
  const univer = new Univer({ logLevel: LogLevel.SILENT, locale: LocaleType.EN_US, locales: {} })
  cleanup.push(() => univer.dispose())
  univer.registerPlugin(UniverRenderEnginePlugin)
  univer.registerPlugin(UniverFormulaEnginePlugin)
  univer.registerPlugin(UniverSheetsPlugin)
  univer.registerPlugin(UniverSheetsFormulaPlugin)
  univer.createUnit(UniverInstanceType.UNIVER_SHEET, {
    id: 'book',
    sheetOrder: ['data', 'totals'],
    sheets: {
      data: {
        id: 'data',
        name: 'Data',
        rowCount: 40,
        columnCount: 10,
        cellData: { 0: { 0: { v: 3 } }, 2: { 0: { v: 9 } } },
      },
      totals: { id: 'totals', name: 'Totals', rowCount: 40, columnCount: 10 },
    },
  })
  const injector = univer.__getInjector()
  const univerAPI = FUniver.newAPI(univer)
  const commands = injector.get(ICommandService)
  const undoRedo = injector.get(IUndoRedoService)
  injector.get(IUniverInstanceService).focusUnit('book')
  installJournalSuppressionUndoFilter()
  const runtime = { univer, univerAPI } as UniverRuntime
  const activeWorkbook = univerAPI.getActiveWorkbook()!
  const data = activeWorkbook.getSheetBySheetId('data')!
  const totals = activeWorkbook.getSheetBySheetId('totals')!
  const sheetLookups = vi.spyOn(activeWorkbook, 'getSheetBySheetId')
  const state = {
    editJournal: createEditJournal(),
    file: { sheets: [], styles: [] },
    flags: { preloadComplete: true },
    formulaMode: true,
    sheetPageBreaks: new Map([
      ['data', {}],
      ['totals', {}],
    ]),
    sheetProtections: new Map([
      ['data', UNPROTECTED_SHEET],
      ['totals', UNPROTECTED_SHEET],
    ]),
    sheetProtectedRanges: new Map(),
  } as unknown as LazyWorkbookState
  const lazyWorkbookRef = { current: state }
  const chartSync = {
    timer: null as ReturnType<typeof setTimeout> | null,
    dirty: new Map<string, CellBounds>(),
    pending: new Map<string, CellBounds>(),
  }
  const visualContext = {
    chartSyncRef: { current: chartSync },
    univerRef: { current: null },
  } as VisualSyncContext
  const pending: number[] = []
  const chartSheets: string[] = []
  const setPendingEdits = (count: number) => pending.push(count)
  const queueChart = (sheetId: string, bounds: CellBounds) => {
    chartSheets.push(sheetId)
    queueChartDataSync(visualContext, sheetId, bounds)
  }
  commands.onCommandExecuted((command, executionOptions) => {
    if (command.id !== SetRangeValuesMutation.id || executionOptions?.fromFormula) return
    const { subUnitId, cellValue } = command.params as { subUnitId: string; cellValue: unknown }
    const entries = recordSetRangeValues(state.editJournal, subUnitId, cellValue)
    if (entries.length === 0) return
    let bounds: CellBounds | undefined
    for (const { row, column, hasValue, formula } of entries) {
      if (!hasValue && formula === undefined) continue
      bounds = unionBounds(bounds, {
        startRow: row,
        endRow: row,
        startColumn: column,
        endColumn: column,
      })
    }
    if (options.immediate || !deferCellEditNotifications(state, subUnitId, bounds ?? null)) {
      setPendingEdits(journalSize(state.editJournal))
      if (bounds) queueChart(subUnitId, bounds)
    }
    options.afterWrite?.()
  })
  const ctx = {
    runtime,
    workbook: activeWorkbook,
    state,
    lazyWorkbookRef,
    setPendingEdits,
    setMessage: () => undefined,
    queueChartDataSync: queueChart,
  } as unknown as OpExecutorContext
  cleanup.push(() => {
    if (chartSync.timer) clearTimeout(chartSync.timer)
  })
  return {
    state,
    runtime,
    data,
    totals,
    pending,
    chartSheets,
    chartBounds: chartSync.dirty,
    sheetLookups,
    plan: (ops: WorkbookOperation[]) => planFromOps(ops, activeWorkbook, 'Update workbook'),
    apply: (plan: ReturnType<typeof planFromOps>, applyOptions?: ApplyPlanOptions) =>
      applyChangePlan(plan, ctx, applyOptions),
    undo: () => commands.executeCommand(UndoCommand.id),
    redo: () => commands.executeCommand(RedoCommand.id),
    topUndo: () => undoRedo.pitchTopUndoElement(),
  }
}

describe('per-workbook AI rejection', () => {
  async function write(
    book: ReturnType<typeof workbook>,
    value: number | string,
    previous: AiReview | null = null,
  ): Promise<AiReview> {
    const plan = book.plan([{ op: 'set_cell', sheetId: 'data', address: 'A1', value }])
    const batch: { review: AiReview | null } = { review: null }
    const applied = await book.apply(plan, {
      beforeCellPass: (empty) => {
        if (empty) {
          batch.review = AiReview.begin(book.runtime, book.state, plan, previous, !!previous)
        }
      },
    })
    expect(applied.ok).toBe(true)
    const review = batch.review?.finish(book.runtime, plan)
    expect(review).toBeTruthy()
    return review!
  }

  it('keeps the review after a chart cache refresh but rejects a new series range', async () => {
    const book = workbook()
    const path = 'xl/charts/chart1.xml'
    const valuesRef = 'Data!$A$1:$A$3'
    Object.assign(book.state.file, {
      visuals: [{ chartPath: path, chart: { series: [{ valuesRef }] } }],
    })
    const review = await write(book, 44)
    recordChartEdit(book.state.editJournal, path, {
      series: [{ index: 0, values: [44, 0, 9], valuesRef }],
    })
    expect(review.preview(book.runtime, book.state)?.changes).toEqual([
      expect.objectContaining({ before: '3', after: '44' }),
    ])
    recordChartEdit(book.state.editJournal, path, {
      series: [{ index: 0, values: [4, 5], valuesRef: 'Data!$B$1:$B$2' }],
    })
    expect(review.preview(book.runtime, book.state)).toBeNull()
    expect(await review.discard(book.runtime, () => book.state)).toBe(false)
  })

  it('shows changes after a long common cell prefix', async () => {
    const book = workbook()
    const prefix = 'x'.repeat(600)
    book.data.getRange('A1').setValue(prefix + 'old')
    const review = await write(book, prefix + 'new')
    expect(review.preview(book.runtime, book.state)).toMatchObject({
      limited: true,
      changes: [{ before: expect.stringMatching(/old$/), after: expect.stringMatching(/new$/) }],
    })
  })

  it('discards two AI batches and preserves a manual edit to the very same cell', async () => {
    const book = workbook()
    book.data.getRange('A1').setValue(22)
    const before = toSaveEdits(book.state.editJournal)
    const manual = book.topUndo()
    const first = await write(book, 44)
    const second = await write(book, 66, first)
    expect(second.preview(book.runtime, book.state)?.changes).toEqual([
      expect.objectContaining({ before: '22', after: '66' }),
    ])
    expect(await second.discard(book.runtime, () => book.state)).toBe(true)
    expect(book.data.getRange('A1').getValue()).toBe(22)
    expect(toSaveEdits(book.state.editJournal)).toEqual(before)
    expect(book.topUndo()).toBe(manual)
    expect(await book.undo()).toBe(true)
    expect(book.data.getRange('A1').getValue()).toBe(3)
  })

  it('rejects a single batch writing and styling the same cells without leaving intermediate values', async () => {
    const book = workbook()
    book.data.getRange('A1').setValue(22)
    const before = toSaveEdits(book.state.editJournal)
    const manual = book.topUndo()
    const plan = book.plan([
      { op: 'set_range', sheetId: 'data', start: 'A1', values: [['Revenue', 500]] },
      { op: 'format_range', sheetId: 'data', range: 'A1:B1', format: { bold: true, italic: true } },
    ])
    const batch: { review: AiReview | null } = { review: null }
    const applied = await book.apply(plan, {
      beforeCellPass: () => {
        batch.review = AiReview.begin(book.runtime, book.state, plan, null, false)
      },
    })
    expect(applied.ok).toBe(true)
    const review = batch.review?.finish(book.runtime, plan)
    const range = book.data.getRange('A1:B1')
    expect(range.getValues()).toEqual([['Revenue', 500]])
    expect(await review?.discard(book.runtime, () => book.state)).toBe(true)
    expect(range.getValues()).toEqual([[22, null]])
    expect(book.data.getRange('A1').getCellStyleData()?.bl).not.toBe(BooleanNumber.TRUE)
    expect(book.data.getRange('A1').getCellStyleData()?.it).not.toBe(BooleanNumber.TRUE)
    expect(book.topUndo()).toBe(manual)
    expect(toSaveEdits(book.state.editJournal)).toEqual(before)
    expect(await book.redo()).toBe(true)
    expect(range.getValues()).toEqual([['Revenue', 500]])
    expect(book.data.getRange('A1').getCellStyleData()?.bl).toBe(BooleanNumber.TRUE)
    expect(await book.undo()).toBe(true)
    expect(range.getValues()).toEqual([[22, null]])
  })

  it('leaves no journal entries after rejecting the only changes', async () => {
    const book = workbook()
    const review = await write(book, 44)
    expect(await review.discard(book.runtime, () => book.state)).toBe(true)
    expect(journalSize(book.state.editJournal)).toBe(0)
    expect(book.data.getRange('A1').getValue()).toBe(3)
    expect(await review.discard(book.runtime, () => book.state)).toBe(false)
  })

  it('refuses another workbook and a manual edit replacing the AI undo item', async () => {
    const book = workbook()
    const review = await write(book, 44)
    expect(await review.discard(book.runtime, () => ({ ...book.state }))).toBe(false)
    expect(await book.undo()).toBe(true)
    book.data.getRange('A1').setValue(55)
    expect(review.preview(book.runtime, book.state)).toBeNull()
    expect(await review.discard(book.runtime, () => book.state)).toBe(false)
    expect(book.data.getRange('A1').getValue()).toBe(55)
  })

  it('refuses a manual re-edit even when the undo depth and journal size are unchanged', async () => {
    const book = workbook()
    const review = await write(book, 44)
    recordSetRangeValues(book.state.editJournal, 'data', { 0: { 0: { v: 77 } } })
    expect(await review.discard(book.runtime, () => book.state)).toBe(false)
    expect(toSaveEdits(book.state.editJournal)[0]?.value).toBe(77)
  })
})

describe('cell and format batch apply', () => {
  it('preserves overlapping writes, calculated formulas, save edits and one-step undo and redo', async () => {
    const book = workbook()
    const immediate = workbook({ immediate: true })
    const operations: WorkbookOperation[] = [
      { op: 'set_cell', sheetId: 'data', address: 'A1', value: 5 },
      { op: 'set_formula', sheetId: 'data', address: 'C1', formula: '=A1*2' },
      { op: 'set_cell', sheetId: 'totals', address: 'A1', value: 20 },
      { op: 'set_cell', sheetId: 'data', address: 'A1', value: 7 },
      { op: 'set_formula', sheetId: 'data', address: 'A2', formula: '=C1+1' },
      { op: 'set_cell', sheetId: 'data', address: 'A2', value: 'replaced' },
      { op: 'clear_cell', sheetId: 'data', address: 'A3' },
      { op: 'format_range', sheetId: 'data', range: 'A1:B1', format: { bold: true } },
      {
        op: 'format_range',
        sheetId: 'data',
        range: 'B1:B2',
        format: { bold: false, italic: true },
      },
    ]
    const plan = book.plan(operations)
    const immediatePlan = immediate.plan(operations)
    book.sheetLookups.mockClear()
    const onFirstMutation = vi.fn()
    expect(await book.apply(plan, { onFirstMutation })).toEqual({ ok: true })
    expect(onFirstMutation).toHaveBeenCalledTimes(1)
    expect(await immediate.apply(immediatePlan)).toEqual({ ok: true })
    expect(book.sheetLookups.mock.calls).toEqual([['data'], ['totals']])
    const edits = toSaveEdits(book.state.editJournal)
    expect(edits).toEqual(toSaveEdits(immediate.state.editJournal))
    expect(edits).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ sheetId: 'data', row: 0, column: 0, value: 7 }),
        expect.objectContaining({ sheetId: 'data', row: 0, column: 2, formula: '=A1*2' }),
        expect.objectContaining({ sheetId: 'data', row: 1, column: 0, value: 'replaced' }),
        expect.objectContaining({ sheetId: 'data', row: 2, column: 0, value: null }),
        expect.objectContaining({ sheetId: 'totals', row: 0, column: 0, value: 20 }),
      ]),
    )
    expect(book.pending).toEqual([edits.length])
    expect(book.chartSheets).toEqual(['data', 'totals'])
    expect(book.chartBounds.get('data')).toEqual({
      startRow: 0,
      endRow: 2,
      startColumn: 0,
      endColumn: 2,
    })
    const style = book.data.getRange('B1').getCellStyleData()
    expect(style?.bl).not.toBe(BooleanNumber.TRUE)
    expect(style?.it).toBe(BooleanNumber.TRUE)
    expect(book.data.getRange('A2').getFormula()).toBe('')
    await vi.waitFor(() => expect(book.data.getRange('C1').getValue()).toBe(14))
    expect(aiBulkUndoGate.active).toBe(false)
    expect(await book.undo()).toBe(true)
    expect(book.topUndo()).toBeNull()
    expect(await immediate.undo()).toBe(true)
    expect(immediate.topUndo()).toBeNull()
    // Compare the same overlapping edit history with immediate notifications.
    // Univer batches undo mutations in forward order, including repeated cells.
    expect(toSaveEdits(book.state.editJournal)).toEqual(toSaveEdits(immediate.state.editJournal))
    expect(book.data.getRange('A1').getValue()).toBe(immediate.data.getRange('A1').getValue())
    expect(book.data.getRange('A3').getValue()).toBe(9)
    expect(book.data.getRange('C1').getFormula()).toBe('')
    expect(book.totals.getRange('A1').getValue()).toBeNull()
    expect(await book.redo()).toBe(true)
    expect(await immediate.redo()).toBe(true)
    expect(toSaveEdits(book.state.editJournal)).toEqual(toSaveEdits(immediate.state.editJournal))
    expect(book.data.getRange('A1').getValue()).toBe(7)
    await vi.waitFor(() => {
      expect(book.data.getRange('C1').getFormula()).toBe('=A1*2')
      expect(book.data.getRange('C1').getValue()).toBe(14)
    })
  })

  it.each(['failure', 'stop'] as const)('flushes only committed writes on %s', async (kind) => {
    const stop = new AbortController()
    const book = workbook(kind === 'stop' ? { afterWrite: () => stop.abort() } : {})
    const preview = book.plan([
      { op: 'set_cell', sheetId: 'data', address: 'A1', value: 7 },
      { op: 'set_cell', sheetId: 'data', address: 'A2', value: 8 },
      { op: 'set_cell', sheetId: 'data', address: 'A3', value: 10 },
    ])
    const plan =
      kind === 'failure'
        ? {
            ...preview,
            cellChanges: [
              preview.cellChanges[0]!,
              { ...preview.cellChanges[1]!, address: 'A41' },
              preview.cellChanges[2]!,
            ],
          }
        : preview
    const onFirstMutation = vi.fn()
    expect(await book.apply(plan, { signal: stop.signal, onFirstMutation })).toEqual({
      ok: false,
      reason: kind === 'stop' ? t('appAiStopped') : expect.stringContaining('out of bounds'),
      partiallyApplied: true,
      undoDropped: false,
    })
    expect(onFirstMutation).toHaveBeenCalledTimes(1)
    expect(book.pending).toEqual([1])
    expect(book.chartSheets).toEqual(['data'])
    expect(book.data.getRange('A1').getValue()).toBe(7)
    expect(book.data.getRange('A3').getValue()).toBe(9)
    expect(await book.undo()).toBe(true)
    expect(book.topUndo()).toBeNull()
    expect(book.data.getRange('A1').getValue()).toBe(3)
  })

  it('keeps the sheet protection and structure lock gates in the apply path', async () => {
    const book = workbook()
    const plan = book.plan([
      { op: 'set_cell', sheetId: 'data', address: 'A1', value: 7 },
      { op: 'format_range', sheetId: 'data', range: 'A1', format: { bold: true } },
    ])
    book.state.sheetProtections.set('data', { ...UNPROTECTED_SHEET, protected: true })
    const blocked: string[] = []
    const guard = installSheetProtectionGuard(book.runtime, {
      getState: () => book.state,
      notify: (message) => blocked.push(message),
    })
    cleanup.push(() => guard.dispose())
    await book.apply(plan)
    expect(blocked).toHaveLength(2)
    expect(book.data.getRange('A1').getValue()).toBe(3)
    expect(book.pending).toEqual([])
    expect(book.chartSheets).toEqual([])
    expect(book.topUndo()).toBeNull()

    book.state.editJournal.workbookProtection.desired = true
    const locked = book.plan([{ op: 'delete_sheet', sheetId: 'totals' }])
    expect(await book.apply(locked)).toEqual({ ok: false, reason: expect.any(String) })
    expect(book.totals.getSheetName()).toBe('Totals')
  })

  it('reduces notification work for 144 cell edits and 24 overlapping row formats', async () => {
    const operations: WorkbookOperation[] = [
      {
        op: 'set_range',
        sheetId: 'data',
        start: 'A1',
        values: Array.from({ length: 24 }, (_, row) =>
          Array.from({ length: 6 }, (_, column) => row * 6 + column),
        ),
      },
      ...Array.from({ length: 24 }, (_, row): WorkbookOperation => ({
        op: 'format_range',
        sheetId: 'data',
        range: `A${row + 1}:F${row + 1}`,
        format: { bold: true },
      })),
    ]
    async function measure(immediate: boolean) {
      const book = workbook({ immediate })
      const plan = book.plan(operations)
      const start = performance.now()
      const outcome = await book.apply(plan)
      const elapsed = performance.now() - start
      expect(outcome).toEqual({ ok: true })
      return {
        elapsed,
        pendingCalls: book.pending.length,
        chartCalls: book.chartSheets.length,
        edits: toSaveEdits(book.state.editJournal),
        bounds: book.chartBounds.get('data'),
      }
    }

    const baselineTimes: number[] = []
    const batchedTimes: number[] = []
    for (let sample = 0; sample <= 5; sample += 1) {
      // Alternate the order to reduce warmup bias, and omit the first pair.
      const first = await measure(sample % 2 === 0)
      const second = await measure(sample % 2 !== 0)
      const [baseline, batched] = sample % 2 === 0 ? [first, second] : [second, first]
      expect(batched.edits).toEqual(baseline.edits)
      expect(batched.edits).toHaveLength(144)
      expect(batched.bounds).toEqual(baseline.bounds)
      expect([baseline.pendingCalls, baseline.chartCalls]).toEqual([168, 168])
      expect([batched.pendingCalls, batched.chartCalls]).toEqual([1, 1])
      if (sample === 0) continue
      baselineTimes.push(baseline.elapsed)
      batchedTimes.push(batched.elapsed)
    }
    // Host timing is diagnostic. The callback counts are the deterministic benchmark.
    const median = (samples: number[]) => samples.sort((a, b) => a - b)[2]!.toFixed(2)
    console.info(
      `168-op apply median: ${median(baselineTimes)} ms immediate, ${median(batchedTimes)} ms batched`,
    )
  })
})
