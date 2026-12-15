import { describe, expect, it } from 'vitest'

import {
  applyStructuralOps,
  coalesceStructuralOps,
  type StructuralOp,
} from '../src/gateway/xlsx-structure'

/// One op per call: the per-op behaviour every coalesced or batched run must
/// reproduce.
const oneByOne = (xml: string, ops: readonly StructuralOp[]): string =>
  ops.reduce((current, op) => applyStructuralOps(current, [op], 'Sheet1'), xml)

const SHEET =
  '<worksheet><dimension ref="A1:D15"/>' +
  '<cols><col min="1" max="2" width="12" customWidth="1"/></cols>' +
  '<sheetData>' +
  '<row r="1"><c r="A1"><v>1</v></c><c r="B1"><f>A1*2</f><v>2</v></c></row>' +
  '<row r="2" ht="30" customHeight="1"><c r="A2"><v>2</v></c><c r="B2"><f>SUM(A1:A10)</f><v>0</v></c></row>' +
  '<row r="5"><c r="A5"><v>5</v></c></row>' +
  '<row r="10"><c r="A10"><v>10</v></c><c r="C10"><f>A10+$A$1</f></c></row>' +
  '<row r="15"><c r="A15"><v>15</v></c><c r="D15"><f>SUM(A2:A15)</f></c></row>' +
  '</sheetData>' +
  '<mergeCells count="2"><mergeCell ref="C1:D1"/><mergeCell ref="C12:D13"/></mergeCells>' +
  '</worksheet>'

describe('coalesceStructuralOps', () => {
  it('folds an insert into the block the previous insert just opened', () => {
    expect(
      coalesceStructuralOps([
        { kind: 'insert-rows', index: 2, count: 1 },
        { kind: 'insert-rows', index: 3, count: 1 },
        { kind: 'insert-rows', index: 2, count: 2 },
        { kind: 'insert-cols', index: 1, count: 1 },
        { kind: 'insert-cols', index: 1, count: 1 },
      ]),
    ).toEqual([
      { kind: 'insert-rows', index: 2, count: 4 },
      { kind: 'insert-cols', index: 1, count: 2 },
    ])
  })

  it('folds repeated deletes at one place and deletes of the block just above', () => {
    expect(
      coalesceStructuralOps([
        { kind: 'remove-rows', index: 5, count: 1 },
        { kind: 'remove-rows', index: 5, count: 1 },
        { kind: 'remove-rows', index: 3, count: 2 },
      ]),
    ).toEqual([{ kind: 'remove-rows', index: 3, count: 4 }])
  })

  it('keeps shifts that do not compose into one, and kinds apart', () => {
    const ops: StructuralOp[] = [
      { kind: 'insert-rows', index: 2, count: 1 },
      { kind: 'insert-rows', index: 9, count: 1 },
      { kind: 'remove-rows', index: 9, count: 1 },
      { kind: 'remove-rows', index: 2, count: 1 },
    ]
    expect(coalesceStructuralOps(ops)).toEqual(ops)
  })

  it('never builds an op the save schema would refuse', () => {
    const ops: StructuralOp[] = [
      { kind: 'insert-rows', index: 0, count: 9_000 },
      { kind: 'insert-rows', index: 0, count: 2_000 },
      { kind: 'set-row-size', start: 0, end: 90_000, size: 20 },
      { kind: 'set-row-size', start: 90_001, end: 100_500, size: 20 },
    ]
    expect(coalesceStructuralOps(ops)).toEqual(ops)
  })

  it('joins row-height runs and lets a later change of the same rows win', () => {
    expect(
      coalesceStructuralOps([
        { kind: 'set-row-size', start: 0, end: 0, size: 20 },
        { kind: 'set-row-size', start: 1, end: 1, size: 20 },
        { kind: 'set-rows-hidden', start: 4, end: 4, hidden: true },
        { kind: 'set-row-size', start: 2, end: 3, size: 20 },
        { kind: 'set-row-size', start: 0, end: 3, size: null },
      ]),
    ).toEqual([
      { kind: 'set-row-size', start: 0, end: 3, size: null },
      { kind: 'set-rows-hidden', start: 4, end: 4, hidden: true },
    ])
  })

  it('keeps overlapping attribute changes with different values in order', () => {
    const ops: StructuralOp[] = [
      { kind: 'set-row-size', start: 0, end: 5, size: 20 },
      { kind: 'set-row-size', start: 3, end: 8, size: 30 },
    ]
    expect(coalesceStructuralOps(ops)).toEqual(ops)
  })

  it('does not move an attribute change across a shift of its axis', () => {
    const ops: StructuralOp[] = [
      { kind: 'set-row-size', start: 0, end: 0, size: 20 },
      { kind: 'insert-rows', index: 0, count: 1 },
      { kind: 'set-row-size', start: 1, end: 1, size: 20 },
    ]
    expect(coalesceStructuralOps(ops)).toEqual(ops)
    // a column shift does not move rows
    expect(
      coalesceStructuralOps([
        { kind: 'set-row-size', start: 0, end: 0, size: 20 },
        { kind: 'insert-cols', index: 0, count: 1 },
        { kind: 'set-row-size', start: 1, end: 1, size: 20 },
      ]),
    ).toEqual([
      { kind: 'set-row-size', start: 0, end: 1, size: 20 },
      { kind: 'insert-cols', index: 0, count: 1 },
    ])
  })

  it('keeps an omitted collapsed flag from undoing an earlier one', () => {
    expect(
      coalesceStructuralOps([
        { kind: 'set-rows-outline', start: 2, end: 4, level: 1, collapsed: true },
        { kind: 'set-rows-outline', start: 2, end: 4, level: 2 },
      ]),
    ).toEqual([{ kind: 'set-rows-outline', start: 2, end: 4, level: 2, collapsed: true }])
  })

  it('folds a merge unmerged right away into the unmerge, but not an unmerge redone', () => {
    const range = { startRow: 0, endRow: 1, startColumn: 0, endColumn: 1 }
    // the unmerge stays: it also drops the merges the merge replaced
    expect(
      coalesceStructuralOps([
        { kind: 'merge-cells', range },
        { kind: 'unmerge-cells', range },
      ]),
    ).toEqual([{ kind: 'unmerge-cells', range }])
    const redo: StructuralOp[] = [
      { kind: 'unmerge-cells', range },
      { kind: 'merge-cells', range },
    ]
    expect(coalesceStructuralOps(redo)).toEqual(redo)
  })
})

describe('coalesced ops produce the same worksheet', () => {
  it('for row shifts, merges and row attributes', () => {
    const ops: StructuralOp[] = [
      { kind: 'unmerge-cells', range: { startRow: 0, endRow: 0, startColumn: 2, endColumn: 3 } },
      { kind: 'merge-cells', range: { startRow: 14, endRow: 14, startColumn: 1, endColumn: 2 } },
      { kind: 'insert-rows', index: 2, count: 1 },
      { kind: 'insert-rows', index: 3, count: 1 },
      { kind: 'remove-rows', index: 7, count: 1 },
      { kind: 'remove-rows', index: 7, count: 1 },
      { kind: 'set-row-size', start: 0, end: 0, size: 18 },
      { kind: 'set-row-size', start: 1, end: 2, size: 18 },
      { kind: 'set-rows-hidden', start: 6, end: 6, hidden: true },
      { kind: 'set-rows-hidden', start: 5, end: 5, hidden: true },
      { kind: 'insert-cols', index: 1, count: 1 },
      { kind: 'insert-cols', index: 2, count: 1 },
    ]
    const coalesced = coalesceStructuralOps(ops)
    expect(coalesced.length).toBeLessThan(ops.length)
    const expected = oneByOne(SHEET, ops)
    expect(applyStructuralOps(SHEET, coalesced, 'Sheet1')).toBe(expected)
    expect(applyStructuralOps(SHEET, ops, 'Sheet1')).toBe(expected)
    // sanity: the shifts really happened
    expect(expected).toContain('<mergeCell ref="E12:F13"/>')
    expect(expected).toContain('<mergeCell ref="D15:E15"/>')
  })

  it('for column widths, compared column by column', () => {
    const ops: StructuralOp[] = [
      { kind: 'set-col-size', start: 2, end: 2, size: 10 },
      { kind: 'set-col-size', start: 3, end: 4, size: 10 },
      { kind: 'set-cols-hidden', start: 0, end: 0, hidden: true },
      { kind: 'set-col-size', start: 5, end: 5, size: 10 },
    ]
    const coalesced = coalesceStructuralOps(ops)
    expect(coalesced).toHaveLength(2)
    expect(columnsOf(applyStructuralOps(SHEET, coalesced, 'Sheet1'))).toEqual(
      columnsOf(oneByOne(SHEET, ops)),
    )
  })
})

/// Per-column attribute map of a worksheet's <cols> (ranges expanded).
function columnsOf(xml: string): Record<number, string> {
  const columns: Record<number, string> = {}
  for (const col of xml.matchAll(/<col\b([^>]*?)\/>/g)) {
    const attributes = col[1] ?? ''
    const min = Number(/\bmin="(\d+)"/.exec(attributes)?.[1])
    const max = Number(/\bmax="(\d+)"/.exec(attributes)?.[1])
    const rest = attributes
      .replace(/\s*\b(?:min|max)="\d+"/g, '')
      .trim()
      .split(/\s+/)
      .sort()
      .join(' ')
    for (let column = min; column <= max; column += 1) columns[column] = rest
  }
  return columns
}

describe('runs of row-attribute and merge ops are applied in one pass', () => {
  it('matches the per-op result byte for byte', () => {
    const unsorted =
      '<worksheet><sheetData>' +
      '<row r="10"><c r="A10"><v>1</v></c></row>' +
      '<row r="3" hidden="1"><c r="A3"><v>2</v></c></row>' +
      '<row r="7" ht="40" customHeight="1"/>' +
      '</sheetData></worksheet>'
    const ops: StructuralOp[] = [
      { kind: 'set-row-size', start: 4, end: 4, size: null },
      { kind: 'set-row-size', start: 1, end: 12, size: 22.5 },
      { kind: 'set-rows-hidden', start: 2, end: 2, hidden: false },
      { kind: 'set-rows-outline', start: 5, end: 8, level: 2, collapsed: true },
      { kind: 'set-row-size', start: 11, end: 11, size: null },
      { kind: 'set-rows-hidden', start: 20, end: 21, hidden: true },
      { kind: 'set-rows-outline', start: 6, end: 6, level: 0 },
    ]
    expect(applyStructuralOps(unsorted, ops, 'Sheet1')).toBe(oneByOne(unsorted, ops))
  })

  it('creates rows in an empty sheetData the way single ops do', () => {
    const empty = '<worksheet><sheetData/></worksheet>'
    const ops: StructuralOp[] = [
      { kind: 'set-row-size', start: 3, end: 4, size: 15 },
      { kind: 'set-rows-hidden', start: 0, end: 0, hidden: true },
    ]
    expect(applyStructuralOps(empty, ops, 'Sheet1')).toBe(oneByOne(empty, ops))
  })

  it('merges and unmerges a run of ranges like one op at a time', () => {
    const range = (row: number) => ({
      startRow: row,
      endRow: row,
      startColumn: 0,
      endColumn: 1,
    })
    const merged =
      '<worksheet><sheetData><row r="1"/></sheetData>' +
      '<mergeCells count="3"><mergeCell ref="A1:B1"/><mergeCell ref="A2:B2"/>' +
      '<mergeCell ref="A3:B3"/></mergeCells></worksheet>'
    const ops: StructuralOp[] = [
      { kind: 'unmerge-cells', range: range(0) },
      { kind: 'unmerge-cells', range: range(2) },
      { kind: 'merge-cells', range: range(5) },
      { kind: 'unmerge-cells', range: range(9) },
    ]
    expect(applyStructuralOps(merged, ops, 'Sheet1')).toBe(oneByOne(merged, ops))
    const plain = '<worksheet><sheetData><row r="1"/></sheetData></worksheet>'
    const adds: StructuralOp[] = [
      { kind: 'merge-cells', range: range(1) },
      { kind: 'merge-cells', range: range(3) },
    ]
    expect(applyStructuralOps(plain, adds, 'Sheet1')).toBe(oneByOne(plain, adds))
    // unmerging every range drops the section, as a single op does
    const all: StructuralOp[] = [0, 1, 2].map((row) => ({
      kind: 'unmerge-cells' as const,
      range: range(row),
    }))
    expect(applyStructuralOps(merged, all, 'Sheet1')).toBe(oneByOne(merged, all))
    expect(applyStructuralOps(merged, all, 'Sheet1')).not.toContain('mergeCells')
  })

  it('handles thousands of row-height changes without rescanning per op', () => {
    const rows = Array.from(
      { length: 5_000 },
      (_, row) => `<row r="${row + 1}"><c r="A${row + 1}"><v>${row}</v></c></row>`,
    )
    const xml = `<worksheet><sheetData>${rows.join('')}</sheetData></worksheet>`
    const ops: StructuralOp[] = Array.from({ length: 5_000 }, (_, row) => ({
      kind: 'set-row-size' as const,
      start: row,
      end: row,
      size: 15 + (row % 7),
    }))
    const started = performance.now()
    const result = applyStructuralOps(xml, ops, 'Sheet1')
    const elapsed = performance.now() - started
    expect(result).toContain('<row r="5000" ht="16" customHeight="1">')
    // per-op application is quadratic here (5,000 full scans of a 5,000-row
    // sheet); one pass stays far below that
    expect(elapsed).toBeLessThan(2_000)
  })
})
