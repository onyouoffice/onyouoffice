import type { ToolExecution } from '@genoffice/agent-core'

/**
 * What one finished tool call did, as the hosted-run gate counts it. A direct
 * run may hand its request back to the chat only while nothing took effect,
 * so the count must not miss a change:
 *
 * - `mutated` is the tool's own word. A call that failed (or threw) after
 *   part of its work landed reports no mutation itself, so for a failed call
 *   the editor's content is compared with what it was when the call started.
 *   A successful call is taken at its word: the reader may be typing while it
 *   runs, and that is not the run's change.
 * - `sideEffect` is anything else that stays: a new file, document state
 *   written on save (header/footer, page setup, styles), a command that ran.
 */
export function hostedToolEffect(
  execution: Pick<ToolExecution, 'isError' | 'mutated' | 'sideEffect'>,
  /** the editor's content differs from when the call started (read only on failure) */
  contentChanged: () => boolean,
): { mutated: boolean; isError: boolean; sideEffect: boolean } {
  const isError = execution.isError === true
  return {
    mutated: execution.mutated === true || (isError && contentChanged()),
    isError,
    sideEffect: execution.sideEffect === true,
  }
}
