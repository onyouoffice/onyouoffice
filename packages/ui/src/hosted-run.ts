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
  sheetDraft?: string
  /** the reader's own message, passed on as typed (the chat column's direct route) */
  direct?: boolean
  /**
   * The chat conversation a direct message was typed in. A panel that keeps
   * conversation memory starts it fresh when this changes, so one
   * conversation's messages never reach another's runs.
   */
  thread?: string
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
  /** a direct run handed its request back to the chat; `error` is the reason */
  handBack?: boolean
}

/**
 * Live progress of a direct run, for the chat that shows its answer as it is
 * written. `delta` carries the reply of the current model turn so far (it
 * replaces the previous one; a later turn starts over). `phase` says what the
 * run is doing; the gate derives it from the other events.
 */
export type HostedRunProgress =
  | { kind: 'delta'; text: string }
  | { kind: 'phase'; phase: HostedRunPhase }
  | { kind: 'toolStart'; name: string }
  | { kind: 'toolEnd'; name: string; isError: boolean }

export type HostedRunPhase = 'thinking' | 'responding' | 'tool'

/** a progress event on its way to the shell, tied to the request it belongs to */
export type HostedRunProgressMessage = HostedRunProgress & { requestId: string }

/** how the gate answered a hand-back (see agent-core's hand-back skill) */
export type HostedHandBackAnswer = 'accepted' | 'changed' | 'unavailable'

export interface HostedRunSource {
  /** the next request queued for this view, taken; null when none (or not yet) */
  takeHostedRun?: () => Promise<HostedRunRequest | null>
  /** the shell queued a request for this view */
  onHostedRunAvailable?: (handler: () => void) => () => void
  /** the shell gave up on a request (stop, timeout): drop it, or stop its run */
  onHostedRunCancel?: (handler: (requestId: string) => void) => () => void
  reportHostedRun?: (outcome: HostedRunOutcome) => void
  /** live progress of the direct run in flight (see HostedRunProgress) */
  reportHostedRunProgress?: (message: HostedRunProgressMessage) => void
  /** shell → editor: the shell's chat column hosts this tab's AI (hide the editor's panel) */
  onSetHosted?: (handler: (hosted: boolean) => void) => () => void
}

/** what the panel that owns the loop lends the gate */
export interface HostedRunner {
  /** nothing is running or about to run (the loop, a queued send, a follow-up pass) */
  canStart(): boolean
  /** start the instruction through the panel's own send path; false when it did not start */
  start(
    instruction: string,
    request?: { direct: boolean; thread?: string; sheetDraft?: string },
  ): boolean
  /** stop the run in flight */
  cancel(): void
}

export interface HostedRunGate {
  /** the panel can (runner) or can no longer (null) run requests */
  setRunner(runner: HostedRunner | null): void
  /**
   * The loop's onToolExecuted, for every run; counted only for a hosted one.
   * A mutation counts even when the tool also reports an error (a batch that
   * failed midway still committed its first operations).
   */
  noteTool(execution: { mutated?: boolean; isError?: boolean; sideEffect?: boolean }): void
  /**
   * Something of the run in flight may have taken effect outside the model's
   * reply: an apply started, a file is being written. Called when it starts,
   * not when it returns, so a run stopped meanwhile still counts it.
   */
  noteSideEffect(): void
  /**
   * Live progress of the run in flight: the loop's text, tool start and tool
   * end. Passed on only for a direct run the shell still waits for; text is
   * coalesced so a long reply is not sent once per token.
   */
  progress(event: Exclude<HostedRunProgress, { kind: 'phase' }>): void
  /** the run ended normally (call once the app's own after-run work settled) */
  finish(result: { text: string; cancelled?: boolean }): void
  /** the run ended in an error, or never reached the loop */
  fail(error: string): void
  /** a hosted run is in flight: prompts that wait for a person should answer themselves */
  readonly active: boolean
  /** the run in flight is a direct one (the reader's own message) */
  readonly direct: boolean
  /**
   * A direct run gives its request back to the chat. Accepted only before the
   * run changed anything (the document, or a file it wrote): the shell is
   * answered at once and the run is stopped. After that the request stays
   * with this editor.
   */
  handBack(reason: string): HostedHandBackAnswer
  dispose(): void
}

export interface HostedRunGateOptions {
  /** how often a held request re-checks whether the editor went idle */
  pollMs?: number
  /**
   * Wait after the panel became ready before a request's first start: the
   * Home brief this tab was opened for is taken in the same boot, and its run
   * starts a render later. Starting first would push the brief out (the busy
   * guard drops it). Past this window an idle panel starts a request at once.
   */
  settleMs?: number
  /** clock for the settle window (tests) */
  now?: () => number
  /** longest wait before streamed text is passed on (coalescing) */
  progressMs?: number
  /** longest closing reply passed back */
  summaryMaxChars?: number
  /**
   * After the shell gave up on the run in flight (stop, timeout) or took its
   * request back, the gate takes nothing new until the run's own end
   * (finish/fail) says its applies settled. This bounds that wait for a run
   * that never reports its end.
   */
  releaseMs?: number
  setTimer?: (fn: () => void, ms: number) => unknown
  clearTimer?: (handle: unknown) => void
}

/** longest closing reply the chat's model is given (the shell cuts to this) */
export const HOSTED_RUN_SUMMARY_MAX_CHARS = 2_000
/**
 * Longest closing reply the editor reports. A direct run's reply is the
 * answer the reader sees, so it is not cut to the model's allowance here; the
 * shell cuts it for the runs its own model asked for. Equal to the shell's
 * direct-reply cap and the chat store's message limit.
 */
export const HOSTED_RUN_REPLY_MAX_CHARS = 32_000

/** how many request ids cancelled before they were seen the gate remembers */
const CANCELLED_MEMORY = 32

export function createHostedRunGate(
  source: HostedRunSource | undefined,
  options: HostedRunGateOptions = {},
): HostedRunGate {
  const pollMs = options.pollMs ?? 400
  const settleMs = options.settleMs ?? 600
  const summaryMax = options.summaryMaxChars ?? HOSTED_RUN_REPLY_MAX_CHARS
  const releaseMs = options.releaseMs ?? 60_000
  const now = options.now ?? (() => Date.now())
  const progressMs = options.progressMs ?? 80
  /** streamed text not yet passed on, and the timer that will pass it */
  let pendingDelta: { requestId: string; text: string } | null = null
  let deltaTimer: unknown = null
  let lastPhase: HostedRunPhase | null = null
  /** when the panel last became ready; the settle window runs from here */
  let readyAt = now()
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
  let running: {
    requestId: string
    changes: number
    /** something may have taken effect, whatever the tools reported */
    touched: boolean
    direct: boolean
    /** the shell was already answered (cancel, hand-back); the end only releases */
    answered: boolean
  } | null = null
  let timer: unknown = null
  let releaseTimer: unknown = null
  /**
   * Cancels for a request this gate has not seen yet: one can arrive while
   * its take is still on the way back, and the request must not run then.
   */
  const cancelled = new Set<string>()

  const report = (outcome: HostedRunOutcome): void => {
    try {
      source?.reportHostedRun?.(outcome)
    } catch {
      // the shell's own timeout settles a reply that could not be sent
    }
  }

  const sendProgress = (message: HostedRunProgressMessage): void => {
    try {
      source?.reportHostedRunProgress?.(message)
    } catch {
      // progress is a courtesy: the run's own report carries the answer
    }
  }

  /** pass the coalesced text on now (before any other event, and at the end) */
  const flushDelta = (): void => {
    if (deltaTimer !== null) clearTimer(deltaTimer)
    deltaTimer = null
    const delta = pendingDelta
    pendingDelta = null
    if (delta && running?.requestId === delta.requestId && !running.answered) {
      sendProgress({ requestId: delta.requestId, kind: 'delta', text: delta.text })
    }
  }

  const sendPhase = (requestId: string, phase: HostedRunPhase): void => {
    if (lastPhase === phase) return
    lastPhase = phase
    sendProgress({ requestId, kind: 'phase', phase })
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
    running = {
      requestId: request.requestId,
      changes: 0,
      touched: false,
      direct: request.direct === true,
      answered: false,
    }
    held = null
    lastPhase = null
    if (running.direct) sendPhase(request.requestId, 'thinking')
    let started: boolean
    try {
      started = runner.start(request.instruction, {
        direct: request.direct === true,
        ...(request.sheetDraft && !request.direct ? { sheetDraft: request.sheetDraft } : {}),
        ...(request.thread ? { thread: request.thread } : {}),
      })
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
        if (valid && request && cancelled.delete(request.requestId)) {
          // stopped while the take was on its way: never run it
          report({
            requestId: request.requestId,
            ok: false,
            changes: 0,
            cancelled: true,
            error: 'stopped',
          })
          pull()
          return
        }
        if (valid && request) {
          held = {
            requestId: request.requestId,
            instruction: request.instruction.trim(),
            ...(request.sheetDraft && !request.direct ? { sheetDraft: request.sheetDraft } : {}),
            ...(request.direct === true ? { direct: true } : {}),
            ...(request.direct === true && typeof request.thread === 'string' && request.thread
              ? { thread: request.thread }
              : {}),
          }
          // an idle panel past its boot settle starts at once: no dead air. A
          // direct request (the reader's own message, waiting in the chat)
          // skips the settle too: it goes to a document already in front,
          // whose Home brief the shell had handed over before offering this
          const settleLeft = readyAt + settleMs - now()
          if ((settleLeft <= 0 || held.direct === true) && runner?.canStart()) tryStart()
          else schedule(Math.max(settleLeft, 0) || pollMs)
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
      // The shell already answered its caller; the run's own end no longer
      // reports, but it still releases: an apply in flight settles first.
      if (!running.answered) {
        running.answered = true
        holdRelease()
      }
      try {
        lastRunner?.cancel()
      } catch {
        // a panel that is already gone has nothing to stop
      }
      return
    }
    // not seen yet: its take may still be on the way back
    cancelled.add(requestId)
    if (cancelled.size > CANCELLED_MEMORY) {
      cancelled.delete(cancelled.values().next().value as string)
    }
  })

  /** the run ended: its applies settled, so the next request may be taken */
  const release = (): void => {
    pendingDelta = null
    if (deltaTimer !== null) clearTimer(deltaTimer)
    deltaTimer = null
    if (releaseTimer !== null) clearTimer(releaseTimer)
    releaseTimer = null
    running = null
    pull()
  }

  /** bound the wait for the end of a run the shell no longer waits for */
  const holdRelease = (): void => {
    if (releaseTimer !== null) clearTimer(releaseTimer)
    releaseTimer = setTimer(() => {
      releaseTimer = null
      if (running?.answered) release()
    }, releaseMs)
  }

  const settle = (outcome: Omit<HostedRunOutcome, 'requestId' | 'changes'>): void => {
    const done = running
    if (!done) return
    if (!done.answered) {
      // the last of the streamed text lands before the answer itself
      flushDelta()
      report({ requestId: done.requestId, changes: done.changes, ...outcome })
    }
    release()
  }

  const dropAll = (error: string): void => {
    if (timer !== null) clearTimer(timer)
    timer = null
    if (held) report({ requestId: held.requestId, ok: false, changes: 0, error })
    held = null
    settle({ ok: false, error })
    if (releaseTimer !== null) clearTimer(releaseTimer)
    releaseTimer = null
    cancelled.clear()
  }

  return {
    setRunner(next) {
      if (disposed) return
      // Not ready only stops taking and starting: a run in flight still ends
      // through the loop (finish/fail), and a held request waits for the panel
      // to be ready again (the shell's timeout bounds that). Unmount is dispose.
      if (next && !runner) readyAt = now()
      runner = next
      if (next) lastRunner = next
      if (runner) {
        // a direct request held while the editor was not ready starts the
        // moment it is ready and idle, without a timer turn in between
        if (held?.direct === true && runner.canStart()) tryStart()
        else if (held) schedule(0)
        else pull()
      }
    },
    noteTool(execution) {
      if (!running) return
      if (execution.mutated) running.changes++
      if (execution.mutated || execution.sideEffect) running.touched = true
    },
    noteSideEffect() {
      if (running) running.touched = true
    },
    progress(event) {
      // only a direct run's answer is shown live, and only while the shell waits for it
      if (!running?.direct || running.answered) return
      const { requestId } = running
      if (event.kind === 'delta') {
        sendPhase(requestId, 'responding')
        pendingDelta = { requestId, text: event.text.slice(0, summaryMax) }
        if (deltaTimer === null) {
          deltaTimer = setTimer(() => {
            deltaTimer = null
            flushDelta()
          }, progressMs)
        }
        return
      }
      flushDelta()
      if (event.kind === 'toolStart') {
        sendPhase(requestId, 'tool')
        sendProgress({ requestId, kind: 'toolStart', name: event.name.slice(0, 100) })
      } else {
        sendProgress({
          requestId,
          kind: 'toolEnd',
          name: event.name.slice(0, 100),
          isError: event.isError === true,
        })
        sendPhase(requestId, 'thinking')
      }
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
    get direct() {
      return running?.direct === true
    },
    handBack(reason) {
      if (!running?.direct || running.answered) return 'unavailable'
      if (running.changes > 0 || running.touched) return 'changed'
      const stop = lastRunner
      report({
        requestId: running.requestId,
        ok: false,
        changes: 0,
        handBack: true,
        error: reason || 'the request needs more than this document',
      })
      // the shell has its answer; the queue waits for the stopped run's end
      running.answered = true
      holdRelease()
      // Stopped before the asking tool call returns: a call that follows it in
      // the same model turn must not run (it could change the document after
      // the shell was told nothing changed). The run's own end no longer reports.
      try {
        stop?.cancel()
      } catch {
        // a panel that is already gone has nothing to stop
      }
      return 'accepted'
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
    start: (instruction, request) => runnerRef.current.start(instruction, request),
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
