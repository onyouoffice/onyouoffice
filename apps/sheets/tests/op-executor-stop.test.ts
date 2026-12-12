import { describe, expect, it } from 'vitest'
import type { ChangePlan } from '@genoffice/xlsx-gateway/domain/workbook.types'
import { applyChangePlan, type OpExecutorContext } from '../src/renderer/op-executor'

const PLAN: ChangePlan = {
  transactionId: 'agent-1',
  baseRevision: 0,
  cellChanges: [],
  sheetRenames: [],
  structuralChanges: [],
  formatChanges: [],
  warnings: [],
}

/** a context whose runtime records being touched: the first mutation goes through it */
function fakeContext() {
  const touched: string[] = []
  const runtime = new Proxy(
    {},
    {
      get(_target, key) {
        touched.push(String(key))
        throw new Error(`runtime touched: ${String(key)}`)
      },
    },
  )
  const ctx = {
    runtime,
    workbook: {},
    state: {},
    lazyWorkbookRef: { current: null },
    setMessage: () => undefined,
    setPendingEdits: () => undefined,
  } as unknown as OpExecutorContext
  return { ctx, touched }
}

describe('applyChangePlan and the AI run stop', () => {
  it('commits nothing when the run was stopped while the apply waited in the queue', async () => {
    const { ctx, touched } = fakeContext()
    const stop = new AbortController()
    stop.abort()
    let verified = false
    const outcome = await applyChangePlan(PLAN, ctx, {
      signal: stop.signal,
      verifyBeforeApply: () => {
        verified = true
        return null
      },
    })
    expect(outcome.ok).toBe(false)
    expect(verified).toBe(false) // turned away before any precheck
    expect(touched).toEqual([])
  })

  it('commits nothing when the stop lands during the prechecks', async () => {
    const { ctx, touched } = fakeContext()
    const stop = new AbortController()
    const outcome = await applyChangePlan(PLAN, ctx, {
      signal: stop.signal,
      // the last precheck: the stop arrives just before the commit boundary
      verifyBeforeApply: () => {
        stop.abort()
        return null
      },
    })
    expect(outcome.ok).toBe(false)
    expect(touched).toEqual([])
  })
})
