import { useEffect, useRef, useState } from 'react'

/**
 * The editor side of the shell chat's ask_document_ai: the shell queues an
 * instruction for this view, the editor takes it once its AI panel can run,
 * runs it through the panel's own loop (same skills, journal, undo and chat
 * record as a typed request) and reports how that one run ended.
 *
 * The shell keeps requests per editor webContents until taken, like the Home
 * hand-off (initial-prompt.ts), so a renderer that is still booting or busy
 * with its brief misses nothing. Each editor's preload exposes these calls.
 */

export interface HostedRunRequest {
  requestId: string
  instruction: string
}

export interface HostedRunOutcome {
  requestId: string
  ok: boolean
  /** the editor AI's closing reply */
  summary?: string
  /** tool calls of this run that changed the document */
  changes: number
  error?: string
  cancelled?: boolean
}

export interface HostedRunSource {
  /** the next request queued for this view, taken; null when none (or not yet) */
  takeHostedRun?: () => Promise<HostedRunRequest | null>
  /** the shell queued a request for this view */
  onHostedRunAvailable?: (handler: () => void) => () => void
  /** the shell gave up on a request (stop, timeout): drop it, or stop its run */
  onHostedRunCancel?: (handler: (requestId: string) => void) => () => void
  reportHostedRun?: (outcome: HostedRunOutcome) => void
  /** shell → editor: the shell's chat column hosts this tab's AI (hide the editor's panel) */
  onSetHosted?: (handler: (hosted: boolean) => void) => () => void
}

/** what the panel that owns the loop lends the gate */
export interface HostedRunner {
  /** nothing is running or about to run (the loop, a queued send, a follow-up pass) */
  canStart(): boolean
  /** start the instruction through the panel's own send path; false when it did not start */
  start(instruction: string): boolean
  /** stop the run in flight */
  cancel(): void
}

export interface HostedRunGate {
  /** the panel can (runner) or can no longer (null) run requests */
  setRunner(runner: HostedRunner | null): void
  /** the loop's onToolExecuted, for every run; counted only for a hosted one */
  noteTool(execution: { mutated?: boolean; isError?: boolean }): void
  /** the run ended normally (call once the app's own after-run work settled) */
  finish(result: { text: string; cancelled?: boolean }): void
  /** the run ended in an error, or never reached the loop */
  fail(error: string): void
  /** a hosted run is in flight: prompts that wait for a person should answer themselves */
  readonly active: boolean
  dispose(): void
}

export interface HostedRunGateOptions {
  /** how often a held request re-checks whether the editor went idle */
  pollMs?: number
  /**
   * Wait after taking a request before the first start: the Home brief this
   * tab was opened for is taken in the same boot, and its run starts a render
   * later. Starting first would push the brief out (the busy guard drops it).
   */
  settleMs?: number
  /** longest closing reply passed back */
  summaryMaxChars?: number
  setTimer?: (fn: () => void, ms: number) => unknown
  clearTimer?: (handle: unknown) => void
}

export const HOSTED_RUN_SUMMARY_MAX_CHARS = 2_000

export function createHostedRunGate(
  source: HostedRunSource | undefined,
  options: HostedRunGateOptions = {},
): HostedRunGate {
  const pollMs = options.pollMs ?? 400
  const settleMs = options.settleMs ?? 600
  const summaryMax = options.summaryMaxChars ?? HOSTED_RUN_SUMMARY_MAX_CHARS
  const setTimer = options.setTimer ?? ((fn, ms) => setTimeout(fn, ms))
  const clearTimer =
    options.clearTimer ?? ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>))

  let runner: HostedRunner | null = null
  /** the runner that started the run in flight, for a cancel while not ready */
  let lastRunner: HostedRunner | null = null
  let disposed = false
  let taking = false
  let again = false
  let held: HostedRunRequest | null = null
  let running: { requestId: string; changes: number } | null = null
  let timer: unknown = null

  const report = (outcome: HostedRunOutcome): void => {
    try {
      source?.reportHostedRun?.(outcome)
    } catch {
      // the shell's own timeout settles a reply that could not be sent
    }
  }

  const schedule = (ms: number): void => {
    if (timer !== null) clearTimer(timer)
    timer = setTimer(() => {
      timer = null
      tryStart()
    }, ms)
  }

  const tryStart = (): void => {
    if (disposed || !held || running) return
    if (!runner) return
    if (!runner.canStart()) {
      schedule(pollMs)
      return
    }
    const request = held
    running = { requestId: request.requestId, changes: 0 }
    held = null
    let started: boolean
    try {
      started = runner.start(request.instruction)
    } catch {
      started = false
    }
    if (!started) {
      // lost a race with a run that started meanwhile: hold it and try again
      running = null
      held = request
      schedule(pollMs)
    }
  }

  const pull = (): void => {
    if (disposed || !runner || held || running || !source?.takeHostedRun) return
    if (taking) {
      again = true
      return
    }
    taking = true
    source
      .takeHostedRun()
      .catch(() => null)
      .then((request) => {
        taking = false
        const valid =
          !!request && typeof request.requestId === 'string' && !!request.instruction?.trim()
        if (disposed) {
          // main already counts it as taken: answer now rather than at its run timeout
          if (valid) {
            report({
              requestId: request!.requestId,
              ok: false,
              changes: 0,
              error: 'the document was closed or reloaded before the work finished',
            })
          }
          return
        }
        if (valid && request) {
          held = { requestId: request.requestId, instruction: request.instruction.trim() }
          schedule(settleMs)
          return
        }
        if (again) {
          again = false
          pull()
        }
      })
  }

  const offAvailable = source?.onHostedRunAvailable?.(pull)
  const offCancel = source?.onHostedRunCancel?.((requestId) => {
    if (held?.requestId === requestId) {
      held = null
      if (timer !== null) clearTimer(timer)
      timer = null
      pull()
      return
    }
    if (running?.requestId === requestId) {
      // the shell already answered its caller; the run's own end no longer reports
      running = null
      try {
        lastRunner?.cancel()
      } catch {
        // a panel that is already gone has nothing to stop
      }
    }
  })

  const settle = (outcome: Omit<HostedRunOutcome, 'requestId' | 'changes'>): void => {
    const done = running
    if (!done) return
    running = null
    report({ requestId: done.requestId, changes: done.changes, ...outcome })
    pull()
  }

  const dropAll = (error: string): void => {
    if (timer !== null) clearTimer(timer)
    timer = null
    if (held) report({ requestId: held.requestId, ok: false, changes: 0, error })
    held = null
    settle({ ok: false, error })
  }

  return {
    setRunner(next) {
      if (disposed) return
      // Not ready only stops taking and starting: a run in flight still ends
      // through the loop (finish/fail), and a held request waits for the panel
      // to be ready again (the shell's timeout bounds that). Unmount is dispose.
      runner = next
      if (next) lastRunner = next
      if (runner) {
        if (held) schedule(0)
        else pull()
      }
    },
    noteTool(execution) {
      if (running && execution.mutated && !execution.isError) running.changes++
    },
    finish({ text, cancelled }) {
      const summary = text.trim().slice(0, summaryMax)
      settle(
        cancelled
          ? {
              ok: false,
              cancelled: true,
              error: 'the run was stopped',
              ...(summary ? { summary } : {}),
            }
          : { ok: true, ...(summary ? { summary } : {}) },
      )
    },
    fail(error) {
      settle({ ok: false, error: error || 'the run failed' })
    },
    get active() {
      return running !== null
    },
    dispose() {
      if (disposed) return
      dropAll('the document was closed or reloaded before the work finished')
      disposed = true
      offAvailable?.()
      offCancel?.()
    },
  }
}

/**
 * React wrapper for the panel that owns the loop. `runner` is read through a
 * ref (its closures may change every render); `ready` says whether it can run
 * requests at all (document loaded, AI settings read). The returned ref is
 * what the loop's events call (noteTool / finish / fail / active).
 */
export function useHostedRuns(
  source: HostedRunSource | undefined,
  ready: boolean,
  runner: HostedRunner,
): { readonly current: HostedRunGate | null } {
  const runnerRef = useRef(runner)
  runnerRef.current = runner
  const readyRef = useRef(ready)
  readyRef.current = ready
  const gateRef = useRef<HostedRunGate | null>(null)
  const proxy = useRef<HostedRunner>({
    canStart: () => runnerRef.current.canStart(),
    start: (instruction) => runnerRef.current.start(instruction),
    cancel: () => runnerRef.current.cancel(),
  }).current

  useEffect(() => {
    const gate = createHostedRunGate(source)
    gateRef.current = gate
    gate.setRunner(readyRef.current ? proxy : null)
    return () => {
      gate.dispose()
      if (gateRef.current === gate) gateRef.current = null
    }
  }, [source, proxy])

  useEffect(() => {
    gateRef.current?.setRunner(ready ? proxy : null)
  }, [ready, proxy])

  return gateRef
}

/** whether the shell's chat column currently hosts this editor's AI */
export function useAiHosted(source: HostedRunSource | undefined): boolean {
  const [hosted, setHosted] = useState(false)
  useEffect(() => source?.onSetHosted?.((next) => setHosted(next === true)), [source])
  return hosted
}
