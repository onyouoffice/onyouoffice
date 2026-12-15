import { useEffect, useId, useState, type ReactNode } from 'react'
import type { ToolNote } from '../ask-tool-notes'
import { useI18n } from '../locale'
import { formatWorkDuration, workStepCount, workStepsOpen, type LivePhase } from './chat-view'

interface WorkTiming {
  startedAt?: number
  finishedAt?: number
}

// Keep the tick local to this label. Home and the document sidebar share
// the turn's start time even when they mount different progress rows.
export function WorkElapsed({ startedAt, finishedAt }: WorkTiming) {
  const { dateLocale } = useI18n()
  const [now, setNow] = useState(() => performance.now())
  useEffect(() => {
    if (startedAt === undefined || finishedAt !== undefined) return
    let timeout: number
    const tick = () => {
      const time = performance.now()
      setNow(time)
      timeout = window.setTimeout(tick, 1000 - ((time - startedAt) % 1000))
    }
    tick()
    return () => window.clearTimeout(timeout)
  }, [startedAt, finishedAt])
  if (startedAt === undefined) return null
  return (
    <span className="kb-ask-elapsed" role="timer" aria-live="off">
      {formatWorkDuration((finishedAt ?? now) - startedAt, dateLocale)}
    </span>
  )
}

export interface WorkStepsText {
  phaseThinking: string
  phaseTool: string
  phaseResponding: string
  /** "Worked · {n} steps" */
  workedSteps: string
  workedStep: string
}

/**
 * An answer's work as one quiet line above it: while it runs, what it is
 * doing now and the steps so far (open); once done, "Worked · N steps",
 * folded and one click from the list; after a failure it stays open.
 */
export function WorkSteps({
  notes,
  phase,
  startedAt,
  finishedAt,
  running,
  failed,
  text,
  icon,
}: WorkTiming & {
  notes: readonly ToolNote[]
  phase: LivePhase | undefined
  running: boolean
  failed: boolean
  text: WorkStepsText
  icon: (note: ToolNote) => ReactNode
}): React.JSX.Element | null {
  const [userOpen, setUserOpen] = useState<boolean | null>(null)
  const listId = useId()
  // a finished answer folds itself, whatever the reader toggled while it ran
  useEffect(() => {
    if (!running) setUserOpen(null)
  }, [running])
  const steps = workStepCount(notes)
  if (!running && steps === 0) return null
  const open = workStepsOpen({ running, failed, userOpen }) && notes.length > 0
  const phaseLabel =
    phase === 'tool'
      ? text.phaseTool
      : phase === 'responding'
        ? text.phaseResponding
        : text.phaseThinking
  const summary = running
    ? phaseLabel
    : steps === 1
      ? text.workedStep
      : text.workedSteps.replace('{n}', String(steps))
  return (
    <div className={`kb-ask-steps-line${running ? ' running' : ''}${failed ? ' failed' : ''}`}>
      <button
        type="button"
        className="kb-ask-steps-head"
        aria-expanded={notes.length > 0 ? open : undefined}
        aria-controls={notes.length > 0 ? listId : undefined}
        disabled={notes.length === 0}
        onClick={() => setUserOpen(!open)}
      >
        {running ? (
          <span className="kb-ask-steps-pulse" aria-hidden="true" />
        ) : (
          <svg
            className="kb-ask-steps-chevron"
            width="10"
            height="10"
            viewBox="0 0 10 10"
            aria-hidden="true"
          >
            <path
              d={open ? 'M2 3.5 5 6.5 8 3.5' : 'M3.5 2 6.5 5 3.5 8'}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
        <span className="kb-ask-steps-summary" aria-live={running ? 'polite' : undefined}>
          {summary}
        </span>
        <WorkElapsed startedAt={startedAt} finishedAt={finishedAt} />
        {running && steps > 0 && <span className="kb-ask-steps-count">{steps}</span>}
      </button>
      {open && (
        <ol className="kb-ask-steps-list" id={listId}>
          {notes.map((note, index) => (
            <li
              key={index}
              className={
                running && index === notes.length - 1
                  ? 'kb-ask-steps-item current'
                  : 'kb-ask-steps-item'
              }
            >
              {icon(note)}
              <span className="kb-ask-steps-label">{note.label}</span>
              {note.detail && <span className="kb-ask-tool-detail">{note.detail}</span>}
              {note.count > 1 && <span className="kb-ask-tool-count">×{note.count}</span>}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
