/**
 * Edits made while a save is in flight. The save writes the journal as it
 * stood at the start and the tab then reopens on the written file, carrying
 * only plain cell edits. A save never says "Saved" while the journal is ahead
 * of the file.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { handleSave, type SaveContext } from '../src/renderer/save-actions'
import {
  captureJournalFlush,
  commitJournalFlush,
  createEditJournal,
  recordChartEdit,
  recordFilterChange,
  recordSetRangeValues,
  recordSheetInsert,
  recordStructuralOp,
  type EditJournal,
} from '../src/renderer/edit-journal'
import { uncarriedJournalSignature } from '../src/renderer/save-window-gate'
import { t } from '../src/renderer/i18n/locale'

const saveWorkbookEdits = vi.fn()
const writeWorkbookRecovery = vi.fn()

beforeEach(() => {
  saveWorkbookEdits.mockReset()
  writeWorkbookRecovery.mockReset().mockResolvedValue({ ok: true })
  ;(globalThis as unknown as { window: unknown }).window = {
    desktopApi: { saveWorkbookEdits, writeWorkbookRecovery },
  }
})

const OLD_SESSION = '11111111-1111-4111-8111-111111111111'
const NEW_SESSION = '22222222-2222-4222-8222-222222222222'

function stateWith(
  journal: EditJournal,
  sessionId: string,
  sheets: { id: string; name: string }[] = [{ id: 'sheet-1', name: 'Data' }],
) {
  return {
    editJournal: journal,
    recalc: {
      timer: null,
      generation: 0,
      failed: false,
      formulaCells: new Map(),
      overlay: new Map(),
    },
    flags: { preloadComplete: true },
    sheetProtectedRanges: new Map(),
    file: { sessionId, sha256: 'a', needsSaveAs: false, restoredFromRecovery: false, sheets },
  }
}

function fakeRuntime(tabs: { id: string; name: string }[]) {
  const workbook = {
    getId: () => 'file-a',
    getActiveSheet: () => null,
    getActiveRange: () => null,
    getSheets: () =>
      tabs.map((tab) => ({ getSheetId: () => tab.id, getSheetName: () => tab.name })),
    getSheetBySheetId: () => ({ getFilter: () => null }),
  }
  return { univerAPI: { getActiveWorkbook: () => workbook } }
}

function setup(
  lateEdit: (journal: EditJournal) => void,
  options: {
    prepare?: (journal: EditJournal) => void
    reopenedSheets?: { id: string; name: string }[]
    /// the live tabs, for saves that carry sheet changes
    tabs?: { id: string; name: string }[]
  } = {},
) {
  const journal = createEditJournal()
  recordSetRangeValues(journal, 'sheet-1', { 0: { 0: { v: 'saved' } } })
  options.prepare?.(journal)
  const lazyWorkbookRef = { current: stateWith(journal, OLD_SESSION) }
  const saving = lazyWorkbookRef.current
  const reopened = stateWith(createEditJournal(), NEW_SESSION, options.reopenedSheets)
  saveWorkbookEdits.mockImplementation(async () => {
    lateEdit(journal)
    return {
      canceled: false,
      file: { sessionId: NEW_SESSION, path: '/tmp/a.xlsx', sha256: 'b' },
    }
  })
  const setMessage = vi.fn()
  const setPendingEdits = vi.fn()
  const ctx: SaveContext = {
    univerRef: { current: options.tabs ? (fakeRuntime(options.tabs) as never) : null },
    stashViewRestore: () => {},
    lazyWorkbookRef: lazyWorkbookRef as never,
    setMessage,
    setPendingEdits,
    openLazyWorkbook: vi.fn(async () => {
      lazyWorkbookRef.current = reopened
      setPendingEdits(0)
      return true
    }),
  }
  return { ctx, saving, reopened, setMessage, setPendingEdits }
}

describe('uncarriedJournalSignature', () => {
  it('ignores cell edits and the chart cache they refresh', () => {
    const journal = createEditJournal()
    const fileVisuals = [
      { chartPath: 'xl/charts/chart1.xml', chart: { series: [{ valuesRef: 'Data!$A$1:$A$2' }] } },
    ]
    const before = uncarriedJournalSignature(journal, { fileVisuals })
    recordSetRangeValues(journal, 'sheet-1', { 0: { 0: { v: 'x' } } })
    recordChartEdit(journal, 'xl/charts/chart1.xml', {
      series: [{ index: 0, values: [1, 2], valuesRef: 'Data!$A$1:$A$2' }],
    })
    expect(uncarriedJournalSignature(journal, { fileVisuals })).toBe(before)
  })

  it('changes when a chart series is pointed at another range', () => {
    const journal = createEditJournal()
    const fileVisuals = [
      {
        chartPath: 'xl/charts/chart1.xml',
        chart: { series: [{ valuesRef: 'Data!$A$1:$A$2' }] },
      },
    ]
    const before = uncarriedJournalSignature(journal, { fileVisuals })
    recordChartEdit(journal, 'xl/charts/chart1.xml', {
      series: [{ index: 0, values: [1, 2], valuesRef: 'Data!$A$1:$A$2' }],
    })
    expect(uncarriedJournalSignature(journal, { fileVisuals })).toBe(before)
    recordChartEdit(journal, 'xl/charts/chart1.xml', {
      series: [{ index: 0, values: [3, 4], valuesRef: 'Data!$B$1:$B$2' }],
    })
    expect(uncarriedJournalSignature(journal, { fileVisuals })).not.toBe(before)
  })

  it('ignores the cache refresh of a series whose range was replaced before the save', () => {
    const journal = createEditJournal()
    const fileVisuals = [
      { chartPath: 'xl/charts/chart1.xml', chart: { series: [{ valuesRef: 'Data!$A$1:$A$2' }] } },
    ]
    recordChartEdit(journal, 'xl/charts/chart1.xml', {
      seriesSet: [{ name: 'S', valuesRef: 'Data!$B$1:$B$2' }],
    } as never)
    const before = uncarriedJournalSignature(journal, { fileVisuals })
    recordChartEdit(journal, 'xl/charts/chart1.xml', {
      series: [{ index: 0, values: [5, 6], valuesRef: 'Data!$B$1:$B$2' }],
    })
    expect(uncarriedJournalSignature(journal, { fileVisuals })).toBe(before)
  })

  it('changes with the middle of a long text and with allow-edit ranges', () => {
    const journal = createEditJournal()
    const long = 'x'.repeat(300)
    journal.theme.colors = { name: long, values: [] }
    const before = uncarriedJournalSignature(journal)
    journal.theme.colors = { name: `${long.slice(0, 150)}y${long.slice(151)}`, values: [] }
    expect(uncarriedJournalSignature(journal)).not.toBe(before)

    journal.protectedRangesDirty.add('sheet-1')
    const ranges = new Map([['sheet-1', [{ name: 'r', sqref: 'A1:A10' }]]])
    const wide = uncarriedJournalSignature(journal, { protectedRanges: ranges })
    ranges.set('sheet-1', [{ name: 'r', sqref: 'A1' }])
    expect(uncarriedJournalSignature(journal, { protectedRanges: ranges })).not.toBe(wide)
  })

  // A journal field the comparison does not read would be lost in silence
  // again. `cells` is the one field carried over the reopen instead.
  it('does not count the record of a completed auto-save as a user edit', () => {
    const journal = createEditJournal()
    recordSetRangeValues(journal, 'sheet-1', { 0: { 0: { v: 'saved' } } })
    const before = uncarriedJournalSignature(journal)
    const mark = captureJournalFlush(journal)
    expect(mark).not.toBeNull()
    commitJournalFlush(journal, mark!)
    expect(uncarriedJournalSignature(journal)).toBe(before)
  })

  it('changes with every edit field except the carried cells', () => {
    const fields = Object.keys(createEditJournal()).filter(
      (field) => field !== 'cells' && field !== 'flushed',
    )
    expect(fields.length).toBeGreaterThan(20)
    for (const field of fields) {
      const journal = createEditJournal()
      const before = uncarriedJournalSignature(journal)
      const value = (journal as unknown as Record<string, unknown>)[field]
      if (value instanceof Map) value.set('probe', { probe: 1 })
      else if (value instanceof Set) value.add('probe')
      else if (Array.isArray(value)) value.push({ probe: 1 })
      else (value as Record<string, unknown>).probe = 1
      expect(uncarriedJournalSignature(journal), field).not.toBe(before)
    }
  })

  it('changes with a structural op, a filter or a chart title', () => {
    const journal = createEditJournal()
    const before = uncarriedJournalSignature(journal)
    recordStructuralOp(journal, 'sheet-1', { kind: 'insert-rows', index: 0, count: 1 })
    const afterOp = uncarriedJournalSignature(journal)
    expect(afterOp).not.toBe(before)
    recordFilterChange(journal, 'sheet-1')
    const afterFilter = uncarriedJournalSignature(journal)
    expect(afterFilter).not.toBe(afterOp)
    recordChartEdit(journal, 'xl/charts/chart1.xml', { title: 'Sales' })
    expect(uncarriedJournalSignature(journal)).not.toBe(afterFilter)
  })
})

describe('handleSave and edits made during the save', () => {
  // The journal only flags tab order, filters, formats and notes as changed
  // and the save reads them live: a second change leaves the journal equal.
  it('reports a live change the journal had already flagged before the save', async () => {
    const tabs = [
      { id: 'sheet-1', name: 'Data' },
      { id: 'sheet-2', name: 'More' },
    ]
    const { ctx, setMessage } = setup(() => void tabs.reverse(), { tabs })
    await expect(handleSave(ctx, 'save')).resolves.toMatchObject({ lateEditsLost: true })
    expect(setMessage).toHaveBeenLastCalledWith(t('appSaveLateEditsLost'))
  })

  it('says "Saved" when the live state it reads stays as it was', async () => {
    const tabs = [
      { id: 'sheet-1', name: 'Data' },
      { id: 'sheet-2', name: 'More' },
    ]
    const { ctx, setMessage } = setup(() => {}, { tabs })
    await expect(handleSave(ctx, 'save')).resolves.toMatchObject({ ok: true })
    expect(setMessage).toHaveBeenLastCalledWith(t('appSaved'))
  })

  it('says "Saved" when nothing changed during the save', async () => {
    const { ctx, setMessage } = setup(() => {})
    await handleSave(ctx, 'save')
    expect(setMessage).toHaveBeenLastCalledWith(t('appSaved'))
  })

  it('does not report a loss when the AI-hide marks finish loading during the save', async () => {
    const { ctx, setMessage } = setup(() => {
      marks = []
    })
    let marks: readonly never[] | null = null
    ctx.redactionStates = () => marks
    ctx.redactionsPending = () => false
    await expect(handleSave(ctx, 'save')).resolves.not.toHaveProperty('lateEditsLost')
    expect(setMessage).toHaveBeenLastCalledWith(t('appSaved'))
  })

  it('carries a late cell and says it is not saved yet instead of "Saved"', async () => {
    const { ctx, reopened, setMessage, setPendingEdits } = setup((journal) => {
      recordSetRangeValues(journal, 'sheet-1', { 1: { 0: { v: 'late' } } })
    })
    await expect(handleSave(ctx, 'save')).resolves.toMatchObject({
      ok: true,
      lateEditsPending: true,
    })
    expect(reopened.editJournal.cells.get('sheet-1')?.get('1:0')?.value).toBe('late')
    expect(setPendingEdits).toHaveBeenLastCalledWith(1)
    expect(setMessage).toHaveBeenLastCalledWith(t('appSavedLateEditsPending'))
    expect(setMessage).not.toHaveBeenCalledWith(t('appSaved'))
  })

  it('reports an uncarried edit made during the save instead of "Saved"', async () => {
    const { ctx, setMessage } = setup((journal) => {
      recordStructuralOp(journal, 'sheet-1', { kind: 'insert-rows', index: 0, count: 1 })
    })
    const outcome = await handleSave(ctx, 'save')
    expect(outcome).toMatchObject({ ok: true, lateEditsLost: true })
    expect(setMessage).toHaveBeenLastCalledWith(t('appSaveLateEditsLost'))
    expect(setMessage).not.toHaveBeenCalledWith(t('appSaved'))
  })

  it('reports an image removed from a cell while a save reopens the workbook', async () => {
    const { ctx, setMessage } = setup((journal) => {
      journal.cellImageRemovals.set('sheet-1', new Set(['1:0']))
    })
    await expect(handleSave(ctx, 'save')).resolves.toMatchObject({ lateEditsLost: true })
    expect(setMessage).toHaveBeenLastCalledWith(t('appSaveLateEditsLost'))
    expect(setMessage).not.toHaveBeenCalledWith(t('appSaved'))
  })

  it('reports late cells it had to leave out of a shifted sheet', async () => {
    const { ctx, setMessage } = setup((journal) => {
      recordStructuralOp(journal, 'sheet-1', { kind: 'insert-rows', index: 0, count: 1 })
      recordSetRangeValues(journal, 'sheet-1', { 3: { 0: { v: 'late' } } })
    })
    await expect(handleSave(ctx, 'save')).resolves.toMatchObject({ lateEditsLost: true })
    expect(setMessage).toHaveBeenLastCalledWith(t('appSaveLateEditsLost'))
  })

  it('carries late cells on a sheet added this session to its saved sheet', async () => {
    const { ctx, reopened, setMessage } = setup(
      (journal) => {
        recordSetRangeValues(journal, 'new-sheet', { 2: { 1: { v: 'late' } } })
      },
      {
        prepare: (journal) => {
          recordSheetInsert(journal, 'new-sheet', 'Sheet2')
          recordSetRangeValues(journal, 'new-sheet', { 0: { 0: { v: 'saved' } } })
        },
        tabs: [
          { id: 'sheet-1', name: 'Data' },
          { id: 'new-sheet', name: 'Sheet2' },
        ],
        reopenedSheets: [
          { id: 'sheet-1', name: 'Data' },
          { id: 'sheet-2', name: 'Sheet2' },
        ],
      },
    )
    await expect(handleSave(ctx, 'save')).resolves.toMatchObject({ ok: true })
    expect(reopened.editJournal.cells.get('sheet-2')?.get('2:1')?.value).toBe('late')
    expect(reopened.editJournal.cells.has('new-sheet')).toBe(false)
    expect(setMessage).toHaveBeenLastCalledWith(t('appSavedLateEditsPending'))
  })
})
