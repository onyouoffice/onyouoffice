import { LocaleType, LogLevel, Univer, UniverInstanceType } from '@univerjs/core'
import { FUniver } from '@univerjs/core/facade'
import { UniverFormulaEnginePlugin } from '@univerjs/engine-formula'
import { UniverSheetsPlugin } from '@univerjs/sheets'
import '@univerjs/sheets/facade'
import { UniverSheetsFormulaPlugin } from '@univerjs/sheets-formula'
import '@univerjs/sheets-formula/facade'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import {
  applyDefinedNames,
  formulaKeepsCache,
  setResolvedDefinedNames,
} from '../src/renderer/univer-sync'
import type { LazyWorkbookState, UniverRuntime } from '../src/renderer/univer-state'

/// A formula the keep-cache decision now lets recalculate must actually
/// compute in the engine: the name installed by applyDefinedNames resolves to
/// its workbook-scoped absolute reference, and follows edits to that cell.
describe('a workbook-scoped defined name evaluates in the formula engine', () => {
  let univer: Univer
  let api: FUniver

  const settle = () => new Promise((resolve) => setTimeout(resolve, 1500))
  const calc = () => api.getActiveWorkbook()!.getSheetBySheetId('calc')!

  beforeAll(async () => {
    univer = new Univer({ locale: LocaleType.EN_US, locales: {}, logLevel: LogLevel.ERROR })
    univer.registerPlugin(UniverFormulaEnginePlugin)
    univer.registerPlugin(UniverSheetsPlugin)
    univer.registerPlugin(UniverSheetsFormulaPlugin)
    univer.createUnit(UniverInstanceType.UNIVER_SHEET, {
      id: 'wb',
      sheetOrder: ['inputs', 'calc'],
      sheets: {
        inputs: {
          id: 'inputs',
          name: 'Inputs',
          rowCount: 10,
          columnCount: 5,
          cellData: { 0: { 1: { v: 0.1 } } },
        },
        calc: {
          id: 'calc',
          name: 'Calc',
          rowCount: 10,
          columnCount: 5,
          cellData: { 1: { 0: { v: 200 } } },
        },
      },
    })
    await new Promise((resolve) => setTimeout(resolve, 0))
    api = FUniver.newAPI(univer)
    const state = { uninstalledDefinedNames: new Set<string>() } as unknown as LazyWorkbookState
    applyDefinedNames(
      { univerAPI: api } as unknown as UniverRuntime,
      {
        definedNames: [{ name: 'TaxRate', formula: 'Inputs!$B$1' }],
        sheets: [
          { id: 'inputs', name: 'Inputs' },
          { id: 'calc', name: 'Calc' },
        ],
      } as never,
      state,
    )
    expect(state.uninstalledDefinedNames.size).toBe(0)
    calc().getRange('B2').setFormula('=A2*TaxRate')
    await settle()
  }, 30_000)

  afterAll(() => {
    setResolvedDefinedNames(new Map())
    univer.dispose()
  })

  it('is no longer pinned to its cached value', () => {
    expect(formulaKeepsCache('A2*TaxRate')).toBe(false)
  })

  it('computes through the name and follows its precedent', async () => {
    expect(calc().getRange('B2').getCellData()?.v).toBeCloseTo(20)
    api.getActiveWorkbook()!.getSheetBySheetId('inputs')!.getRange('B1').setValue(0.25)
    await settle()
    expect(calc().getRange('B2').getCellData()?.v).toBeCloseTo(50)
  }, 10_000)
})
