/**
 * A save waits for a change batch that is already applying, but not for one
 * that has stopped making progress: a batch stalled on one of its awaits used
 * to hold the save gate for good, so neither a manual save, AutoSave nor the
 * save on close could run. The save now abandons such a batch: its caller is
 * told at once, the batches queued behind it run, and it writes nothing more
 * when its await comes back.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { OpExecutorContext } from '../src/renderer/op-executor'

type Executor = typeof import('../src/renderer/op-executor')
type Plan = Parameters<Executor['applyChangePlan']>[0]

let executor: Executor
let scheduler: typeof import('../src/renderer/save-scheduler')
let progress: typeof import('../src/renderer/apply-progress')
let finishDownload: (value: null) => void = () => undefined

function plan(structural: unknown[] = []): Plan {
  return {
    dslVersion: 1,
    transactionId: 'test',
    baseRevision: 0,
    summary: '',
    operations: [],
    structuralChanges: structural,
    cellChanges: [],
    formatChanges: [],
    sheetRenames: [],
  } as unknown as Plan
}

/// A batch whose first await (a picture download) comes back only when the
/// test says so.
const imagePlan = (): Plan =>
  plan([{ op: { op: 'add_image', path: 'https://example.test/a.png' } }])

function context(setMessage: (message: string) => void = () => undefined): OpExecutorContext {
  return {
    runtime: { univerAPI: { getActiveWorkbook: () => null } },
    workbook: { getSheetBySheetId: () => null },
    state: {},
    lazyWorkbookRef: { current: null },
    setMessage,
    setPendingEdits: () => undefined,
  } as unknown as OpExecutorContext
}

beforeEach(async () => {
  vi.useFakeTimers()
  vi.stubGlobal('window', {
    desktopApi: {
      fetchImage: () =>
        new Promise<null>((resolve) => {
          finishDownload = resolve
        }),
    },
  })
  // the apply queue is module state: every test starts with an empty one
  vi.resetModules()
  executor = await import('../src/renderer/op-executor')
  scheduler = await import('../src/renderer/save-scheduler')
  progress = await import('../src/renderer/apply-progress')
})
afterEach(() => {
  finishDownload(null)
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('settledWithin', () => {
  it('reports true when the promise settles in time, false when it does not', async () => {
    const { settledWithin } = scheduler
    await expect(settledWithin(Promise.resolve(), 1000)).resolves.toBe(true)
    await expect(settledWithin(Promise.reject(new Error('x')), 1000)).resolves.toBe(true)
    const waited = settledWithin(new Promise<void>(() => undefined), 1000)
    await vi.advanceTimersByTimeAsync(1000)
    await expect(waited).resolves.toBe(false)
  })
})

describe('waitForApplies', () => {
  it('returns false at once when nothing is applying', async () => {
    const waited = executor.waitForApplies(scheduler.APPLY_STALL_MS)
    await vi.advanceTimersByTimeAsync(1000)
    await expect(waited).resolves.toEqual({ abandoned: false, partlyApplied: false })
  })

  it('the regression: a stalled batch is abandoned and no longer holds the save gate', async () => {
    const { APPLY_STALL_MS, createSaveGate } = scheduler
    const messages: string[] = []
    let callerTold = false
    const stalled = executor.applyChangePlan(
      imagePlan(),
      context((m) => messages.push(m)),
    )
    void stalled.then(() => {
      callerTold = true
    })

    const gate = createSaveGate()
    const save = gate.run(async () =>
      (await executor.waitForApplies(APPLY_STALL_MS)).abandoned ? 'cut' : 'clean',
    )
    await vi.advanceTimersByTimeAsync(APPLY_STALL_MS - 2000)
    expect(gate.busy).toBe(true)
    expect(callerTold).toBe(false)
    await vi.advanceTimersByTimeAsync(3000)
    await expect(save).resolves.toBe('cut')
    expect(gate.busy).toBe(false)

    // the caller hears at once, although the download never came back
    expect(callerTold).toBe(true)
    // nothing had applied: a plain failure, not a partial apply
    await expect(stalled).resolves.toEqual({ ok: false, reason: expect.any(String) })

    // when it does come back, the batch leaves the tab's status alone
    finishDownload(null)
    await vi.advanceTimersByTimeAsync(0)
    expect(messages).toEqual([])
  })

  it('runs the batches queued behind an abandoned one, and a later save does not wait again', async () => {
    const { APPLY_STALL_MS } = scheduler
    void executor.applyChangePlan(imagePlan(), context())
    const queued = executor.applyChangePlan(plan(), context(), {
      verifyBeforeApply: () => ({ ok: false, reason: 'ran' }),
    })
    const waited = executor.waitForApplies(APPLY_STALL_MS)
    await vi.advanceTimersByTimeAsync(APPLY_STALL_MS + 2000)
    // cut during its prechecks: nothing of it reached the workbook
    await expect(waited).resolves.toEqual({ abandoned: true, partlyApplied: false })
    await expect(queued).resolves.toEqual({ ok: false, reason: 'ran' })
    const later = executor.waitForApplies(APPLY_STALL_MS)
    await vi.advanceTimersByTimeAsync(1000)
    await expect(later).resolves.toMatchObject({ abandoned: false })
  })

  it('does not cut a slow batch that keeps reporting progress', async () => {
    const { APPLY_STALL_MS } = scheduler
    void executor.applyChangePlan(imagePlan(), context())
    let settled: boolean | null = null
    void executor.waitForApplies(APPLY_STALL_MS).then((waited) => {
      settled = waited.abandoned
    })
    // sidecar rounds every 20 s for well past the stall limit
    for (let elapsed = 0; elapsed < APPLY_STALL_MS * 3; elapsed += 20_000) {
      await vi.advanceTimersByTimeAsync(20_000)
      progress.noteApplyProgress()
    }
    expect(settled).toBeNull()
    // then it stops moving
    await vi.advanceTimersByTimeAsync(APPLY_STALL_MS + 1000)
    expect(settled).toBe(true)
  })

  it('does not cut a batch that finishes before the stall limit', async () => {
    const { APPLY_STALL_MS } = scheduler
    const batch = executor.applyChangePlan(imagePlan(), context())
    const waited = executor.waitForApplies(APPLY_STALL_MS)
    await vi.advanceTimersByTimeAsync(APPLY_STALL_MS - 5000)
    finishDownload(null)
    await vi.advanceTimersByTimeAsync(1000)
    await expect(waited).resolves.toMatchObject({ abandoned: false })
    // the batch failed on its own (no picture) and is reported as such
    await expect(batch).resolves.toMatchObject({ ok: false })
  })
})
