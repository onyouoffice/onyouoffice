import { useCallback, useEffect, useRef, useState } from 'react'

/** Poses the companion art can show; `error` is drawn with the thinking pose */
export type CompanionState = 'idle' | 'thinking' | 'working' | 'done' | 'approval' | 'error'

/** How long the done pose shows before the companion settles back to idle (one play) */
export const COMPANION_DONE_MS = 2800

/** What an AI panel knows about its current run, read from the panel's own state */
export interface CompanionRunInput {
  /** a request is in flight */
  readonly busy: boolean
  /** the live reply already has text or tool steps */
  readonly hasOutput: boolean
  /** the last reply ended in an error */
  readonly failed: boolean
  /** a confirm UI is waiting on the user (only where the panel has one) */
  readonly awaitingApproval?: boolean
}

/**
 * Maps panel state to a pose. A confirm card that waits on the user wins (the
 * run may be paused on it), then a run in flight (a new run replaces an old
 * error), then error, then the one-shot done; otherwise idle. The companion is
 * decoration: the panel's status text stays the source of truth.
 */
export function companionStateFor(run: CompanionRunInput, justFinished: boolean): CompanionState {
  if (run.awaitingApproval) return 'approval'
  if (run.busy) return run.hasOutput ? 'working' : 'thinking'
  if (run.failed) return 'error'
  if (justFinished) return 'done'
  return 'idle'
}

/**
 * Panel hook: derives the pose and plays `done` only after an observed run that
 * showed output and finished without error or a user stop — never on mount, so
 * a remounted panel body does not replay it. Once a run has shown output it
 * stays `working` until it ends, even while the panel opens a fresh empty reply
 * segment after a tool round. Call `noteStop` from the panel's stop action.
 */
export function useCompanionRunState(run: CompanionRunInput): {
  state: CompanionState
  noteStop: () => void
} {
  const wasBusy = useRef(run.busy)
  const stopped = useRef(false)
  const [doneUntil, setDoneUntil] = useState(0)
  const [sawOutput, setSawOutput] = useState(false)
  const outputNow = run.busy && run.hasOutput

  useEffect(() => {
    if (outputNow) setSawOutput(true)
  }, [outputNow])

  useEffect(() => {
    if (run.busy && !wasBusy.current) stopped.current = false
    if (!run.busy && wasBusy.current) {
      if (!run.failed && !stopped.current && (sawOutput || run.hasOutput)) {
        setDoneUntil(Date.now() + COMPANION_DONE_MS)
      }
      setSawOutput(false)
    }
    if (run.busy) setDoneUntil(0)
    wasBusy.current = run.busy
  }, [run.busy, run.failed, run.hasOutput, sawOutput])

  useEffect(() => {
    if (!doneUntil) return
    const timer = window.setTimeout(() => setDoneUntil(0), Math.max(0, doneUntil - Date.now()))
    return () => window.clearTimeout(timer)
  }, [doneUntil])

  const noteStop = useCallback(() => {
    stopped.current = true
  }, [])

  const effective = { ...run, hasOutput: run.hasOutput || (run.busy && sawOutput) }
  return { state: companionStateFor(effective, doneUntil > 0), noteStop }
}
