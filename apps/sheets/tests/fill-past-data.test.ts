import {
  ICommandService,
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
import { afterEach, expect, it, vi } from 'vitest'

// the streamed window itself is not under test: it never reaches past the file's data
vi.mock('../src/renderer/univer-sync', async (original) => ({
  ...(await original<typeof import('../src/renderer/univer-sync')>()),
  loadVisibleRange: vi.fn(async () => undefined),
}))

import {
  createEditJournal,
  recordSetRangeValues,
  toSaveBulkConstantFills,
} from '../src/renderer/edit-journal'
import { applyChangePlan, planFromOps, type OpExecutorContext } from '../src/renderer/op-executor'
import { UNPROTECTED_SHEET } from '../src/renderer/sheet-protection'
import {
  installJournalSuppressionUndoFilter,
  journalSuppression,
  type LazyWorkbookState,
  type UniverRuntime,
} from '../src/renderer/univer-state'

const univers: Univer[] = []
afterEach(() => {
  for (const univer of univers.splice(0)) univer.dispose()
})

/** Two sheets whose files hold data in A1:B3 only. */
function workbook() {
  const univer = new Univer({ logLevel: LogLevel.SILENT, locale: LocaleType.EN_US, locales: {} })
  univers.push(univer)
  univer.registerPlugin(UniverRenderEnginePlugin)
  univer.registerPlugin(UniverFormulaEnginePlugin)
  univer.registerPlugin(UniverSheetsPlugin)
  const sheet = (id: string) => ({
    id,
    name: id,
    rowCount: 40,
    columnCount: 10,
    cellData: { 0: { 0: { v: 3 } }, 2: { 1: { v: 9 } }, 9: { 4: { v: 'typed' } } },
  })
  univer.createUnit(UniverInstanceType.UNIVER_SHEET, {
    id: 'book',
    sheetOrder: ['front', 'back'],
    sheets: { front: sheet('front'), back: sheet('back') },
  })
  const injector = univer.__getInjector()
  injector.get(IUniverInstanceService).focusUnit('book')
  installJournalSuppressionUndoFilter()
  const commands = injector.get(ICommandService)
  const runtime = { univer, univerAPI: FUniver.newAPI(univer) } as UniverRuntime
  const active = runtime.univerAPI.getActiveWorkbook()!
  const editJournal = createEditJournal()
  const ids = ['front', 'back']
  // the cell typed past the data is an unsaved edit
  for (const id of ids) recordSetRangeValues(editJournal, id, { 9: { 4: { v: 'typed' } } })
  const state = {
    editJournal,
    file: { sheets: ids.map((id) => ({ id, name: id, rowCount: 3, columnCount: 2 })), styles: [] },
    flags: { preloadComplete: true },
    loadedRanges: new Map(),
    sheetPageBreaks: new Map(ids.map((id) => [id, {}])),
    sheetProtections: new Map(ids.map((id) => [id, UNPROTECTED_SHEET])),
    sheetProtectedRanges: new Map(),
  } as unknown as LazyWorkbookState
  commands.onCommandExecuted((command) => {
    if (command.id !== SetRangeValuesMutation.id || journalSuppression.active) return
    const { subUnitId, cellValue } = command.params as { subUnitId: string; cellValue: unknown }
    recordSetRangeValues(editJournal, subUnitId, cellValue)
  })
  const ctx = {
    runtime,
    workbook: active,
    state,
    lazyWorkbookRef: { current: state },
    setPendingEdits: () => undefined,
    setMessage: () => undefined,
    queueChartDataSync: () => undefined,
  } as unknown as OpExecutorContext
  return {
    /** marks a column as inserted since the file was opened: its fills keep their undo over a save */
    markInserted: (sheetId: string, index: number) => {
      state.editJournal.structuralOps.set(sheetId, [{ kind: 'insert-cols', index, count: 1 }])
    },
    /** what a save does to the session: the file is opened again, with nothing unsaved */
    saveAndReopen: () => {
      Object.assign(state, { editJournal: createEditJournal() })
    },
    /** the values a save would write to a column's rows, in the order the engine applies them */
    written: (sheetId: string, column: number, rows: number) => {
      const out: unknown[] = Array.from({ length: rows }, () => 'untouched')
      for (const fill of toSaveBulkConstantFills(state.editJournal)) {
        if (fill.sheetId !== sheetId || fill.startColumn > column || fill.endColumn < column)
          continue
        out.fill(fill.value, fill.startRow, fill.endRow + 1)
      }
      return out
    },
    fill: (sheetId: string, target: string, source = 'A1') =>
      applyChangePlan(
        planFromOps([{ op: 'fill_range', sheetId, source, target }], active, 'Fill'),
        ctx,
      ),
    values: (sheetId: string, range: string) =>
      active.getSheetBySheetId(sheetId)!.getRange(range).getValues().flat(),
    undo: () => commands.executeCommand(UndoCommand.id),
    redo: () => commands.executeCommand(RedoCommand.id),
  }
}

it.each(['front', 'back'])('draws a fill past the data on the %s sheet', async (sheetId) => {
  const book = workbook()
  expect((await book.fill(sheetId, 'E9:E11')).ok).toBe(true)
  expect(book.values(sheetId, 'E8:E12')).toEqual([null, 3, 3, 3, null])
  await book.undo()
  expect(book.values(sheetId, 'E8:E12')).toEqual([null, null, 'typed', null, null])
  await book.redo()
  expect(book.values(sheetId, 'E8:E12')).toEqual([null, 3, 3, 3, null])
})

it('leaves the part inside the data to the streamed window', async () => {
  const book = workbook()
  expect((await book.fill('front', 'B2:C5')).ok).toBe(true)
  // B2:B3 is the file's; the window reload shows the fill there
  expect(book.values('front', 'B2:B5')).toEqual([null, 9, 3, 3])
  expect(book.values('front', 'C2:C5')).toEqual([3, 3, 3, 3])
  await book.undo()
  expect(book.values('front', 'B2:C5')).toEqual([null, null, 9, null, null, null, null, null])
})

it('writes the older fill again when the newer one is undone after a save', async () => {
  const book = workbook()
  book.markInserted('front', 2)
  expect((await book.fill('front', 'C1:C8')).ok).toBe(true)
  expect((await book.fill('front', 'C4:C6', 'B3')).ok).toBe(true)
  const nested = [3, 3, 3, 9, 9, 9, 3, 3]
  const older = Array(8).fill(3)
  const u = 'untouched'
  expect(book.written('front', 2, 8)).toEqual(nested)

  book.saveAndReopen()
  await book.undo()
  expect(book.written('front', 2, 8)).toEqual([u, u, u, 3, 3, 3, u, u])
  expect(book.values('front', 'C4:C8')).toEqual([3, 3, 3, 3, 3])
  // the older fill still undoes as a whole, and both come back
  await book.undo()
  expect(book.written('front', 2, 8)).toEqual(Array(8).fill(null))
  await book.redo()
  expect(book.written('front', 2, 8)).toEqual(older)
  await book.redo()
  expect(book.written('front', 2, 8)).toEqual(nested)

  book.saveAndReopen()
  await book.undo()
  book.saveAndReopen()
  await book.undo()
  expect(book.written('front', 2, 8)).toEqual(Array(8).fill(null))
})
