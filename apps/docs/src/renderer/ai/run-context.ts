/**
 * Whose conversation the AI panel's loop memory holds. The panel's own turns
 * (and the requests the shell chat's model writes) share one memory, as
 * before. A message typed in a shell conversation and sent straight to this
 * document (the direct route) runs in that conversation's memory only, so one
 * conversation's messages never reach the model in another, or in the panel.
 */

/** the panel's own conversation */
export const PANEL_RUN_CONTEXT = 'panel'

/** the memory a direct message of shell conversation `thread` runs in */
export function directRunContext(thread: string | undefined): string {
  return `direct:${thread ?? ''}`
}

/** whether starting a run in `next` must clear the memory `current` left behind */
export function runContextSwitchResets(current: string, next: string): boolean {
  if (current === next) return false
  return current.startsWith('direct:') || next.startsWith('direct:')
}
