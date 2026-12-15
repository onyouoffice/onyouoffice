import { describe, expect, it } from 'vitest'
import {
  createHostedRunGate,
  type HostedRunOutcome,
  type HostedRunProgressMessage,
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
  it('keeps a creation draft while waiting for the editor to settle', async () => {
    const shell = fakeSource()
    const timers = fakeTimers()
    const gate = createHostedRunGate(shell.source, timers)
    let draft: string | undefined
    gate.setRunner({
      ...fakeRunner().runner,
      start: (_, request) => {
        draft = request?.sheetDraft
        return true
      },
    })
    shell.queue({ requestId: 'r1', instruction: 'create', sheetDraft: '{}' })
    await flush()
    timers.run()
    expect(draft).toBe('{}')
    gate.dispose()
  })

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
    // a batch that failed midway still committed its first operations
    gate.noteTool({ mutated: true, isError: true })
    gate.noteTool({ mutated: false })
    gate.noteTool({ mutated: false, isError: true })
    gate.noteTool({ mutated: true })
    gate.finish({ text: '  Added the insurance row.  ' })
    expect(shell.reports).toEqual([
      { requestId: 'r1', ok: true, changes: 3, summary: 'Added the insurance row.' },
    ])
    expect(gate.active).toBe(false)
  })

  it('hands a direct run back before any change: reports at once and stops the run', async () => {
    const shell = fakeSource()
    const timers = fakeTimers()
    const gate = createHostedRunGate(shell.source, timers)
    const { state, runner } = fakeRunner()
    gate.setRunner(runner)
    shell.queue({ requestId: 'r1', instruction: 'compare with the notes tab', direct: true })
    await flush()
    timers.run()
    expect(gate.direct).toBe(true)

    gate.noteTool({ mutated: false })
    expect(gate.handBack('needs the notes tab')).toBe('accepted')
    expect(shell.reports).toEqual([
      { requestId: 'r1', ok: false, changes: 0, handBack: true, error: 'needs the notes tab' },
    ])
    // stopped at once, so a call after it in the same model turn does not run
    expect(state.cancels).toBe(1)
    // a second hand-back of the same run has nothing left to give back
    expect(gate.handBack('again')).toBe('unavailable')
    // the queue stays held until the stopped run's own end, which reports nothing more
    expect(gate.active).toBe(true)
    gate.finish({ text: '', cancelled: true })
    expect(shell.reports).toHaveLength(1)
    expect(gate.active).toBe(false)
  })

  it('keeps the request once a direct run changed the document', async () => {
    const shell = fakeSource()
    const timers = fakeTimers()
    const gate = createHostedRunGate(shell.source, timers)
    const { state, runner } = fakeRunner()
    gate.setRunner(runner)
    shell.queue({ requestId: 'r1', instruction: 'fix and compare', direct: true })
    await flush()
    timers.run()
    gate.noteTool({ mutated: true })
    expect(gate.handBack('needs another file')).toBe('changed')
    expect(shell.reports).toEqual([])
    expect(state.cancels).toBe(0)
    expect(gate.active).toBe(true)
  })

  it('has no hand-back outside a direct run', async () => {
    const shell = fakeSource()
    const timers = fakeTimers()
    const gate = createHostedRunGate(shell.source, timers)
    expect(gate.handBack('x')).toBe('unavailable')
    const { runner } = fakeRunner()
    gate.setRunner(runner)
    shell.queue({ requestId: 'r1', instruction: 'add a row' })
    await flush()
    timers.run()
    expect(gate.active).toBe(true)
    expect(gate.direct).toBe(false)
    expect(gate.handBack('x')).toBe('unavailable')
    expect(shell.reports).toEqual([])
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
    // still held: an apply of the stopped run may be committing
    expect(gate.active).toBe(true)
    gate.finish({ text: '', cancelled: true })
    expect(gate.active).toBe(false)
    expect(shell.reports).toEqual([])
  })

  it('a cancel that arrives while the take is on its way is not lost', async () => {
    const reports: HostedRunOutcome[] = []
    let cancel: (id: string) => void = () => undefined
    let release: (r: HostedRunRequest | null) => void = () => undefined
    const takes: string[] = []
    const timers = fakeTimers()
    const gate = createHostedRunGate(
      {
        takeHostedRun: () => {
          takes.push('take')
          return new Promise((resolve) => (release = resolve))
        },
        onHostedRunCancel: (handler) => {
          cancel = handler
          return () => undefined
        },
        reportHostedRun: (o) => reports.push(o),
      },
      timers,
    )
    const { state, runner } = fakeRunner()
    gate.setRunner(runner) // pulls; the take is in flight
    cancel('r1') // the shell gave up before the take came back
    release({ requestId: 'r1', instruction: 'delete the sheet' })
    await flush()
    timers.run()
    expect(state.started).toEqual([])
    expect(gate.active).toBe(false)
    expect(reports).toEqual([
      { requestId: 'r1', ok: false, changes: 0, cancelled: true, error: 'stopped' },
    ])
    // and it asks for the next one
    expect(takes).toHaveLength(2)
  })

  it('holds the queue after a cancel until the run ends, bounded by releaseMs', async () => {
    const shell = fakeSource()
    const timers = fakeTimers()
    const gate = createHostedRunGate(shell.source, { ...timers, releaseMs: 5_000 })
    const { state, runner } = fakeRunner()
    gate.setRunner(runner)
    shell.queue({ requestId: 'r1', instruction: 'one' })
    await flush()
    timers.run()
    shell.cancel('r1')
    state.idle = true
    shell.queue({ requestId: 'r2', instruction: 'two' })
    await flush()
    // nothing new is taken while the stopped run may still commit
    expect(state.started).toEqual(['one'])
    // a run that never reports its end does not block the queue forever
    timers.run()
    await flush()
    timers.run()
    expect(state.started).toEqual(['one', 'two'])
  })

  it('refuses a hand-back once anything may have taken effect', async () => {
    for (const touch of [
      (gate: ReturnType<typeof createHostedRunGate>) =>
        gate.noteTool({ mutated: true, isError: true }), // a batch that failed midway
      (gate: ReturnType<typeof createHostedRunGate>) =>
        gate.noteTool({ mutated: false, sideEffect: true }), // a file written
      (gate: ReturnType<typeof createHostedRunGate>) => gate.noteSideEffect(), // an apply started, then stopped
    ]) {
      const shell = fakeSource()
      const timers = fakeTimers()
      const gate = createHostedRunGate(shell.source, timers)
      const { state, runner } = fakeRunner()
      gate.setRunner(runner)
      shell.queue({ requestId: 'r1', instruction: 'export and compare', direct: true })
      await flush()
      timers.run()
      touch(gate)
      expect(gate.handBack('needs another file')).toBe('changed')
      expect(shell.reports).toEqual([])
      expect(state.cancels).toBe(0)
    }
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

describe('no dead air and live progress', () => {
  it('starts at once on an idle panel past the boot settle, and polls only while busy', async () => {
    const shell = fakeSource()
    const timers = fakeTimers()
    let clock = 0
    const gate = createHostedRunGate(shell.source, { ...timers, now: () => clock })
    const { state, runner } = fakeRunner()
    gate.setRunner(runner)
    clock = 5_000 // well past the 600 ms settle that guards the Home brief
    shell.queue({ requestId: 'r1', instruction: 'one' })
    await flush()
    expect(state.started).toEqual(['one']) // no timer needed
    gate.finish({ text: 'ok' })
    // busy: it waits for the poll instead
    shell.queue({ requestId: 'r2', instruction: 'two' })
    await flush()
    expect(state.started).toEqual(['one'])
    state.idle = true
    timers.run()
    expect(state.started).toEqual(['one', 'two'])
  })

  it('starts a direct request at once on a panel that just became ready and idle', async () => {
    const shell = fakeSource()
    const timers = fakeTimers()
    const gate = createHostedRunGate(shell.source, { ...timers, now: () => 0 })
    const { state, runner } = fakeRunner()
    // the request is taken in the same moment the panel becomes ready: inside the settle
    shell.queue({ requestId: 'r1', instruction: 'tidy', direct: true })
    gate.setRunner(runner)
    await flush()
    expect(state.started).toEqual(['tidy']) // no 600 ms of dead air
    expect(gate.direct).toBe(true)
    gate.finish({ text: 'ok' })

    // a busy panel holds it for the poll
    shell.queue({ requestId: 'r2', instruction: 'again', direct: true })
    await flush()
    expect(state.started).toEqual(['tidy'])
    // not ready, then ready and idle again: the held request starts without a timer turn
    gate.setRunner(null)
    state.idle = true
    gate.setRunner(runner)
    expect(state.started).toEqual(['tidy', 'again'])
  })

  it('keeps the boot settle for a request the chat model sent (the Home brief goes first)', async () => {
    const shell = fakeSource()
    const timers = fakeTimers()
    let clock = 0
    const gate = createHostedRunGate(shell.source, { ...timers, now: () => clock })
    const { state, runner } = fakeRunner()
    gate.setRunner(runner)
    shell.queue({ requestId: 'r1', instruction: 'add a row' })
    await flush()
    expect(state.started).toEqual([])
    clock = 600
    timers.run()
    expect(state.started).toEqual(['add a row'])
  })

  it('streams a direct run: coalesced text, tools and phases, then nothing after its end', async () => {
    const progress: HostedRunProgressMessage[] = []
    const shell = fakeSource()
    shell.source.reportHostedRunProgress = (m) => progress.push(m)
    const timers = fakeTimers()
    const gate = createHostedRunGate(shell.source, timers)
    const { runner } = fakeRunner()
    gate.setRunner(runner)
    shell.queue({ requestId: 'r1', instruction: 'tidy', direct: true })
    await flush()
    timers.run() // the settle; starts the run
    gate.progress({ kind: 'delta', text: 'Tid' })
    gate.progress({ kind: 'delta', text: 'Tidying' }) // coalesced with the one before
    gate.progress({ kind: 'toolStart', name: 'propose_operations' })
    gate.progress({ kind: 'toolEnd', name: 'propose_operations', isError: false })
    gate.progress({ kind: 'delta', text: 'Done' })
    gate.finish({ text: 'Done.' })
    gate.progress({ kind: 'delta', text: 'late' }) // after the end: dropped
    timers.run()
    expect(progress.map(({ requestId: _id, ...rest }) => rest)).toEqual([
      { kind: 'phase', phase: 'thinking' },
      { kind: 'phase', phase: 'responding' },
      { kind: 'delta', text: 'Tidying' },
      { kind: 'phase', phase: 'tool' },
      { kind: 'toolStart', name: 'propose_operations' },
      { kind: 'toolEnd', name: 'propose_operations', isError: false },
      { kind: 'phase', phase: 'thinking' },
      { kind: 'phase', phase: 'responding' },
      { kind: 'delta', text: 'Done' },
    ])
    expect(progress.every((m) => m.requestId === 'r1')).toBe(true)
    expect(shell.reports).toHaveLength(1)
  })

  it('sends no progress for a model-written run, nor after a cancel', async () => {
    const progress: HostedRunProgressMessage[] = []
    const shell = fakeSource()
    shell.source.reportHostedRunProgress = (m) => progress.push(m)
    const timers = fakeTimers()
    const gate = createHostedRunGate(shell.source, timers)
    const { state, runner } = fakeRunner()
    gate.setRunner(runner)
    shell.queue({ requestId: 'r1', instruction: 'add a row' })
    await flush()
    timers.run()
    gate.progress({ kind: 'delta', text: 'x' })
    gate.finish({ text: 'ok' })
    state.idle = true
    shell.queue({ requestId: 'r2', instruction: 'tidy', direct: true })
    await flush()
    timers.run()
    progress.length = 0
    shell.cancel('r2')
    gate.progress({ kind: 'delta', text: 'stale' })
    gate.progress({ kind: 'toolStart', name: 'read_range' })
    timers.run()
    expect(progress).toEqual([])
  })
})
