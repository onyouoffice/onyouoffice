/**
 * The ask chat's view rules, kept out of the panel so they are testable
 * without a DOM: what the work-steps line says, when it is open, when the
 * thread follows the answer down, and how a follow-up typed while busy waits.
 */

/** what the answer being produced is doing now, as the work-steps line names it */
export type LivePhase = 'thinking' | 'tool' | 'responding'

/**
 * A phase from either source, as one of the three the line shows: the model
 * stream's (thinking, tool-input, responding…) or a direct turn's editor
 * (thinking, tool, responding). Unknown kinds read as thinking.
 */
export function livePhase(kind: string | undefined): LivePhase {
  if (kind === 'responding') return 'responding'
  if (kind === 'tool' || kind === 'tool-input' || kind === 'tool-running') return 'tool'
  return 'thinking'
}

export function formatWorkDuration(milliseconds: number, locale: string): string {
  const elapsed = Math.max(0, Math.floor(milliseconds / 1000))
  const unit = (value: number, unit: string) =>
    new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'narrow' }).format(value)
  const parts = []
  if (elapsed >= 3600) parts.push(unit(Math.floor(elapsed / 3600), 'hour'))
  if (elapsed >= 60) parts.push(unit(Math.floor(elapsed / 60) % 60, 'minute'))
  parts.push(unit(elapsed % 60, 'second'))
  return parts.join(' ')
}

/** the steps an answer took: folded repeats count once each */
export function workStepCount(notes: ReadonlyArray<{ count: number }>): number {
  return notes.reduce((sum, note) => sum + Math.max(1, note.count), 0)
}

/**
 * Whether the work-steps list is open: the reader's own toggle wins; else
 * open while the answer runs and after it failed, folded once it is done.
 */
export function workStepsOpen(state: {
  running: boolean
  failed: boolean
  userOpen: boolean | null
}): boolean {
  if (state.userOpen !== null) return state.userOpen
  return state.running || state.failed
}

/** how far from the bottom still counts as "at the bottom" (px) */
export const PIN_THRESHOLD_PX = 48

/**
 * Whether the thread keeps following the newest text after a scroll. Only a
 * move up (the reader's own) lets go; growth never lowers scrollTop, so a
 * streamed answer cannot unpin itself. Back near the bottom pins again.
 */
export function nextPinned(
  pinned: boolean,
  view: { scrollTop: number; lastTop: number; scrollHeight: number; clientHeight: number },
): boolean {
  const fromBottom = view.scrollHeight - view.clientHeight - view.scrollTop
  if (fromBottom <= PIN_THRESHOLD_PX) return true
  if (view.scrollTop < view.lastTop - 1) return false
  return pinned
}

/**
 * One follow-up waits while an answer runs: a second one typed meanwhile
 * joins it rather than replacing it, so nothing typed is lost.
 */
export function joinFollowUp(queued: string | undefined, next: string): string {
  const text = next.trim()
  if (!queued) return text
  return text ? `${queued}\n\n${text}` : queued
}

/** Escape at the panel stops the answer, unless something inside or a modal over it took the key */
export function stopsOnEscape(event: {
  key: string
  defaultPrevented: boolean
  isComposing?: boolean
  running: boolean
  /** a modal is open (Settings, a confirm): Escape closes it and nothing else */
  modalOpen?: boolean
}): boolean {
  return (
    event.key === 'Escape' &&
    event.running &&
    !event.defaultPrevented &&
    !event.isComposing &&
    !event.modalOpen
  )
}

/**
 * Retry starts a turn of its own, so it waits while one is running, while a
 * send is still being prepared (settings, estimate, document lookup) and
 * while a follow-up is queued to take the next turn.
 */
export function canRetry(state: { busy: boolean; preparing: boolean; queued: boolean }): boolean {
  return !state.busy && !state.preparing && !state.queued
}

/**
 * A run that failed: text already streamed stays, but the answer is marked
 * failed and carries the error, so a cut-off reply never reads as complete.
 * It was never stored either, so it is marked unstored.
 */
export function failedAnswer(
  text: string,
  error: string,
): { text: string; streaming: false; isError: true; unstored: true; failure?: string } {
  return text
    ? { text, streaming: false, isError: true, unstored: true, failure: error }
    : { text: error, streaming: false, isError: true, unstored: true }
}
