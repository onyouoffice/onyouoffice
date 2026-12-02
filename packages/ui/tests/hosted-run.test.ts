import { describe, expect, it } from 'vitest'
import {
  createHostedRunGate,
  type HostedRunOutcome,
  type HostedRunRequest,
  type HostedRunSource,
} from '../src/hosted-run'

/** shell stand-in: a take-once queue, an "available" signal, a cancel signal, the reports */
function fakeSource() {
  const queue: HostedRunRequest[] = []
  const reports: HostedRunOutcome[] = []
  let available: (() => void) | null = null
  let cancel: ((id: string) => void) | null = null
  const source: HostedRunSource = {
    takeHostedRun: async () => queue.shift() ?? null,
    onHostedRunAvailable: (handler) => {
      available = handler
      return () => (available = null)
    },
    onHostedRunCancel: (handler) => {
      cancel = handler
      return () => (cancel = null)
    },
    reportHostedRun: (outcome) => reports.push(outcome),
  }
  return {
    source,
    reports,
    queue(request: HostedRunRequest) {
      queue.push(request)
      available?.()
    },
    cancel(id: string) {
      cancel?.(id)
    },
    get subscribed() {
      return available !== null
    },
  }
}

/** manual timers so polling and the settle delay are deterministic */
function fakeTimers() {
  let pending: Array<{ fn: () => void; ms: number }> = []
  return {
    setTimer: (fn: () => void, ms: number) => {
      const entry = { fn, ms }
      pending.push(entry)
      return entry
    },
    clearTimer: (handle: unknown) => {
      pending = pending.filter((p) => p !== handle)
    },
    run() {
      const due = pending
      pending = []
      for (const p of due) p.fn()
    },
    get count() {
      return pending.length
    },
  }
}

function fakeRunner() {
  const state = { idle: true, startOk: true, started: [] as string[], cancels: 0 }
  return {
    state,
    runner: {
      canStart: () => state.idle,
      start: (instruction: string) => {
        if (!state.startOk) return false
        state.started.push(instruction)
        state.idle = false
        return true
      },
      cancel: () => {
        state.cancels++
      },
    },
  }
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('createHostedRunGate', () => {
  it('takes only with a runner, starts after the settle delay, reports this run', async () => {
    const shell = fakeSource()
    const timers = fakeTimers()
    const gate = createHostedRunGate(shell.source, timers)
    shell.queue({ requestId: 'r1', instruction: ' add a row ' })
    await flush()
    expect(timers.count).toBe(0) // no runner yet: nothing taken

    const { state, runner } = fakeRunner()
    gate.setRunner(runner)
    await flush()
    expect(state.started).toEqual([])
    timers.run()
    expect(state.started).toEqual(['add a row'])
    expect(gate.active).toBe(true)

    gate.noteTool({ mutated: true })
    gate.noteTool({ mutated: true, isError: true })
    gate.noteTool({ mutated: false })
    gate.noteTool({ mutated: true })
    gate.finish({ text: '  Added the insurance row.  ' })
    expect(shell.reports).toEqual([
      { requestId: 'r1', ok: true, changes: 2, summary: 'Added the insurance row.' },
    ])
    expect(gate.active).toBe(false)
  })

  it('holds the request while the editor is busy (the brief still running)', async () => {
    const shell = fakeSource()
    const timers = fakeTimers()
    const gate = createHostedRunGate(shell.source, timers)
    const { state, runner } = fakeRunner()
    state.idle = false
    gate.setRunner(runner)
    // a user run's end before the hosted one started reports nothing
    gate.finish({ text: 'brief done' })
    shell.queue({ requestId: 'r1', instruction: 'x' })
    await flush()
    timers.run()
    timers.run()
    expect(state.started).toEqual([])
    expect(shell.reports).toEqual([])
    state.idle = true
    timers.run()
    expect(state.started).toEqual(['x'])
  })

  it('retries when start loses a race, and reports cancelled and failed runs', async () => {
    const shell = fakeSource()
    const timers = fakeTimers()
    const gate = createHostedRunGate(shell.source, timers)
    const { state, runner } = fakeRunner()
    state.startOk = false
    gate.setRunner(runner)
    shell.queue({ requestId: 'r1', instruction: 'x' })
    await flush()
    timers.run()
    expect(gate.active).toBe(false)
    state.startOk = true
    timers.run()
    expect(gate.active).toBe(true)
    gate.noteTool({ mutated: true })
    gate.finish({ text: '', cancelled: true })
    expect(shell.reports[0]).toEqual({
      requestId: 'r1',
      ok: false,
      cancelled: true,
      changes: 1,
      error: 'the run was stopped',
    })

    state.idle = true
    shell.queue({ requestId: 'r2', instruction: 'y' })
    await flush()
    timers.run()
    gate.fail('network down')
    expect(shell.reports[1]).toEqual({
      requestId: 'r2',
      ok: false,
      changes: 0,
      error: 'network down',
    })
  })

  it('pulls the next queued request after a run ends', async () => {
    const shell = fakeSource()
    const timers = fakeTimers()
    const gate = createHostedRunGate(shell.source, timers)
    const { state, runner } = fakeRunner()
    gate.setRunner(runner)
    shell.queue({ requestId: 'r1', instruction: 'one' })
    await flush()
    shell.queue({ requestId: 'r2', instruction: 'two' }) // signalled while one is held
    timers.run()
    gate.finish({ text: 'ok' })
    state.idle = true
    await flush()
    timers.run()
    expect(state.started).toEqual(['one', 'two'])
  })

  it('a shell cancel drops a held request or stops the run without reporting it', async () => {
    const shell = fakeSource()
    const timers = fakeTimers()
    const gate = createHostedRunGate(shell.source, timers)
    const { state, runner } = fakeRunner()
    gate.setRunner(runner)
    shell.queue({ requestId: 'r1', instruction: 'one' })
    await flush()
    shell.cancel('r1')
    timers.run()
    expect(state.started).toEqual([])

    shell.queue({ requestId: 'r2', instruction: 'two' })
    await flush()
    timers.run()
    shell.cancel('other') // not ours: ignored
    expect(state.cancels).toBe(0)
    shell.cancel('r2')
    expect(state.cancels).toBe(1)
    expect(gate.active).toBe(false)
    gate.finish({ text: '', cancelled: true })
    expect(shell.reports).toEqual([])
  })

  it('keeps a run through a readiness flip, and fails everything on dispose', async () => {
    const shell = fakeSource()
    const timers = fakeTimers()
    const gate = createHostedRunGate(shell.source, timers)
    const { state, runner } = fakeRunner()
    gate.setRunner(runner)
    shell.queue({ requestId: 'r1', instruction: 'one' })
    await flush()
    timers.run()
    gate.setRunner(null) // e.g. the auto-save after the run flips a loading flag
    expect(shell.reports).toEqual([])
    gate.noteTool({ mutated: true })
    gate.finish({ text: 'done' })
    expect(shell.reports[0]).toEqual({ requestId: 'r1', ok: true, changes: 1, summary: 'done' })
    shell.reports.length = 0
    shell.queue({ requestId: 'r2', instruction: 'two' })
    await flush()
    expect(timers.count).toBe(0) // not taken while not ready
    state.idle = true
    gate.setRunner(runner) // ready again: takes it
    await flush()
    gate.dispose()
    expect(shell.reports[0]).toMatchObject({ requestId: 'r2', ok: false })
    expect(shell.subscribed).toBe(false)
    timers.run()
    expect(state.started).toEqual(['one'])
  })

  it('answers a take that resolves after dispose instead of dropping it', async () => {
    const reports: HostedRunOutcome[] = []
    let release: (r: HostedRunRequest | null) => void = () => undefined
    const gate = createHostedRunGate(
      {
        takeHostedRun: () => new Promise((resolve) => (release = resolve)),
        reportHostedRun: (o) => reports.push(o),
      },
      fakeTimers(),
    )
    gate.setRunner(fakeRunner().runner) // pulls; the take is in flight
    gate.dispose()
    release({ requestId: 'late', instruction: 'x' })
    await flush()
    expect(reports).toEqual([
      {
        requestId: 'late',
        ok: false,
        changes: 0,
        error: 'the document was closed or reloaded before the work finished',
      },
    ])
  })
})
