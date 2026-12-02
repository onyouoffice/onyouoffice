import { afterEach, describe, expect, it } from 'vitest'

import {
  cellKey,
  computeFormulaClosure,
  containsUnresolvedNames,
  resolvableDefinedNames,
} from '../src/renderer/formula-closure'
import {
  applyDefinedNames,
  formulaCellKeepsCache,
  formulaKeepsCache,
  setResolvedDefinedNames,
} from '../src/renderer/univer-sync'
import type { LazyWorkbookState, UniverRuntime } from '../src/renderer/univer-state'

/// The definedNames / sheets part of the WorkbookFile the sidecar returns for
/// a small xlsx with `<definedName name="TaxRate">Inputs!$B$1</definedName>`
/// (the native sidecar is not built in every checkout, so the opened shape is
/// written out here instead of parsed from an archive).
const fixture = (
  definedNames: { name: string; formula: string; sheetIndex?: number }[],
): Parameters<typeof applyDefinedNames>[1] =>
  ({
    definedNames,
    sheets: [
      { id: 'sheet-inputs', name: 'Inputs' },
      { id: 'sheet-calc', name: 'Calc' },
    ],
  }) as never

/// The engine accepts every name in these tests (a rejection is what
/// uninstalledDefinedNames records, covered separately).
const runtimeAccepting = (): UniverRuntime =>
  ({
    univerAPI: {
      getActiveWorkbook: () => ({
        newDefinedNameBuilder() {
          let param: Record<string, unknown> = {}
          return {
            load(next: Record<string, unknown>) {
              param = next
              return { build: () => param }
            },
          }
        },
        insertDefinedNameBuilder() {},
      }),
    },
  }) as unknown as UniverRuntime

const freshState = (): LazyWorkbookState =>
  ({ uninstalledDefinedNames: new Set<string>() }) as unknown as LazyWorkbookState

afterEach(() => {
  setResolvedDefinedNames(new Map())
})

describe('formulas over workbook-scoped defined names recalculate on open', () => {
  it('drops the cached value of a formula whose name the engine registered', () => {
    applyDefinedNames(
      runtimeAccepting(),
      fixture([{ name: 'TaxRate', formula: 'Inputs!$B$1' }]),
      freshState(),
    )
    expect(formulaKeepsCache('A2*TaxRate')).toBe(false)
    // names are case-insensitive, like Excel
    expect(formulaKeepsCache('SUM(A2:A9)*taxrate')).toBe(false)
    expect(formulaCellKeepsCache({ formula: 'A2*TaxRate', value: 12.5 })).toBe(false)
  })

  it('keeps the cache for a name the workbook does not define', () => {
    applyDefinedNames(
      runtimeAccepting(),
      fixture([{ name: 'TaxRate', formula: 'Inputs!$B$1' }]),
      freshState(),
    )
    expect(formulaKeepsCache('A2*Discount')).toBe(true)
    expect(formulaKeepsCache('A2*TaxRate*Discount')).toBe(true)
  })

  it('keeps the cache for a name the engine could not install', () => {
    const state = freshState()
    state.uninstalledDefinedNames.add('TaxRate')
    applyDefinedNames(
      { univerAPI: { getActiveWorkbook: () => null } } as unknown as UniverRuntime,
      fixture([{ name: 'TaxRate', formula: 'Inputs!$B$1' }]),
      state,
    )
    expect(formulaKeepsCache('A2*TaxRate')).toBe(true)
  })

  it('forgets the previous workbook names when another workbook loads', () => {
    applyDefinedNames(
      runtimeAccepting(),
      fixture([{ name: 'TaxRate', formula: 'Inputs!$B$1' }]),
      freshState(),
    )
    expect(formulaKeepsCache('A2*TaxRate')).toBe(false)
    applyDefinedNames(runtimeAccepting(), fixture([]), freshState())
    expect(formulaKeepsCache('A2*TaxRate')).toBe(true)
  })
})

describe('resolvableDefinedNames', () => {
  const sheets = ['Inputs', 'Calc', 'My Data']
  const none = new Set<string>()

  it('accepts a single workbook-scoped absolute reference to a known sheet', () => {
    const names = resolvableDefinedNames(
      [
        { name: 'TaxRate', formula: 'Inputs!$B$1' },
        { name: 'Rates', formula: "='My Data'!$A$1:$A$12" },
      ],
      sheets,
      none,
    )
    expect([...names]).toEqual([
      ['taxrate', 'Inputs!$B$1'],
      ['rates', "'My Data'!$A$1:$A$12"],
    ])
  })

  it('refuses every shape the engine would evaluate differently from Excel', () => {
    const names = resolvableDefinedNames(
      [
        // sheet scope: Univer keys names without scope
        { name: 'Local', formula: 'Inputs!$B$2', sheetIndex: 0 },
        // a workbook-level name with a sheet-scoped twin
        { name: 'Twin', formula: 'Inputs!$B$3' },
        { name: 'Twin', formula: '#REF!', sheetIndex: 1 },
        // relative: resolves against the cell that uses it
        { name: 'Relative', formula: 'Inputs!B4' },
        { name: 'Unqualified', formula: '$B$5' },
        { name: 'Broken', formula: 'Inputs!#REF!' },
        { name: 'Elsewhere', formula: 'Gone!$B$6' },
        { name: 'External', formula: '[1]Inputs!$B$7' },
        { name: 'Computed', formula: 'Inputs!$B$1*2' },
        { name: 'Constant', formula: '0.08' },
        { name: 'Rejected', formula: 'Inputs!$B$8' },
      ],
      sheets,
      new Set(['Rejected']),
    )
    expect([...names.keys()]).toEqual([])
  })
})

describe('containsUnresolvedNames with a resolver', () => {
  const known = (name: string): boolean => name.toLowerCase() === 'taxrate'

  it('passes formulas whose every bare name resolves', () => {
    expect(containsUnresolvedNames('A2*TaxRate', known)).toBe(false)
    expect(containsUnresolvedNames('A2*TaxRate+Other', known)).toBe(true)
    // without a resolver every bare name is unresolved, as before
    expect(containsUnresolvedNames('A2*TaxRate')).toBe(true)
    // external workbooks never resolve
    expect(containsUnresolvedNames('[1]Inputs!A1*TaxRate', known)).toBe(true)
  })
})

describe('closure mode loads the cells a defined name points at', () => {
  it('adds the name target as a precedent instead of giving up', () => {
    const names = new Map([['taxrate', 'Inputs!$B$1']])
    const result = computeFormulaClosure(
      [
        { id: 'in', name: 'Inputs', rowCount: 10, columnCount: 5, formulas: [] },
        {
          id: 'calc',
          name: 'Calc',
          rowCount: 10,
          columnCount: 5,
          formulas: [{ row: 1, column: 1, formula: 'A2*TaxRate' }],
        },
      ],
      1_000,
      names,
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.cellsBySheet.get('in')?.has(cellKey(0, 1))).toBe(true)
    expect(result.cellsBySheet.get('calc')?.has(cellKey(1, 0))).toBe(true)
  })

  it('still gives up on a name it cannot resolve', () => {
    const result = computeFormulaClosure(
      [
        {
          id: 'calc',
          name: 'Calc',
          rowCount: 10,
          columnCount: 5,
          formulas: [{ row: 1, column: 1, formula: 'A2*Unknown' }],
        },
      ],
      1_000,
      new Map([['taxrate', 'Inputs!$B$1']]),
    )
    expect(result.ok).toBe(false)
  })
})
