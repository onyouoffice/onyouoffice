import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import {
  createEditJournal,
  recordStructuralOp,
  toSaveStructuralOps,
} from '../src/renderer/edit-journal'
import { workbookSaveRequestSchema } from '../src/shared/desktop-api'
import { MAX_SAVE_STRUCTURAL_OPS } from '../src/shared/ipc-channels'

const request = (structuralOps: unknown[]) => ({
  sessionId: '5d4f6f7a-1c2b-4e3d-9a8f-0b1c2d3e4f5a',
  mode: 'save',
  edits: [],
  structuralOps,
  chartEdits: [],
  visualEdits: [],
  visualAdditions: [],
  tableAdditions: [],
  pivotAdditions: [],
  sheetOps: [],
  sheetOrder: [],
  filterStates: [],
  hyperlinkEdits: [],
  cfStates: [],
  dvStates: [],
  pageSetupStates: [],
  noteStates: [],
  formulaValues: [],
  pivotCacheRefreshPaths: [],
  pivotRefreshUpdates: [],
  sheetProtections: [],
  sparklineAdditions: [],
  definedNamesState: null,
})

/// AI edits record one op per range: unmerging 1,500 merged ranges is a
/// realistic batch that used to exceed the 1,000-op request cap.
const unmerges = (count: number) =>
  Array.from({ length: count }, (_, row) => ({
    sheetId: 'sheet-1',
    kind: 'unmerge-cells',
    range: { startRow: row * 2, endRow: row * 2 + 1, startColumn: 0, endColumn: 1 },
  }))

describe('the save request structural-op cap', () => {
  it('accepts an AI-sized batch of ops that do not fold', () => {
    expect(() => workbookSaveRequestSchema.parse(request(unmerges(1_500)))).not.toThrow()
  })

  it('still bounds the request', () => {
    expect(() =>
      workbookSaveRequestSchema.parse(request(unmerges(MAX_SAVE_STRUCTURAL_OPS + 1))),
    ).toThrow()
  })

  it('is one constant for the schema and the preload validator', () => {
    const preload = readFileSync(new URL('../src/preload/index.ts', import.meta.url), 'utf8')
    expect(preload).toContain(
      "cappedArray('structural operations', input.structuralOps, MAX_SAVE_STRUCTURAL_OPS)",
    )
  })
})

describe('toSaveStructuralOps folds the journal for the request', () => {
  it('sends one insert for rows inserted one at a time', () => {
    const journal = createEditJournal()
    for (let step = 0; step < 3_000; step += 1) {
      recordStructuralOp(journal, 'sheet-1', { kind: 'insert-rows', index: 4, count: 1 })
    }
    expect(toSaveStructuralOps(journal)).toEqual([
      { sheetId: 'sheet-1', kind: 'insert-rows', index: 4, count: 3_000 },
    ])
    // the journal itself keeps every recorded op (undo removes them one by one)
    expect(journal.structuralOps.get('sheet-1')).toHaveLength(3_000)
  })

  it('sends one size change for a run of rows given the same height', () => {
    const journal = createEditJournal()
    for (let row = 0; row < 2_000; row += 1) {
      recordStructuralOp(journal, 'sheet-1', {
        kind: 'set-row-size',
        start: row,
        end: row,
        size: 24,
      })
    }
    expect(toSaveStructuralOps(journal)).toEqual([
      { sheetId: 'sheet-1', kind: 'set-row-size', start: 0, end: 1_999, size: 24 },
    ])
  })
})
