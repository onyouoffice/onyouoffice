import { liveEditsEnabled } from './ai-panel-prefs-store'

/**
 * Shared timing for "show AI edits as they happen": each editor briefly marks
 * the block, cell range or slide element an AI tool call just changed, so a
 * viewer can follow the edit. The marks are screen-only chrome (decorations,
 * canvas highlights) and never enter the document model.
 */

/** How long a live-edit mark stays on screen, fade included */
export const LIVE_EDIT_MS = 1500

/** Keystrokes this recent mean the user is typing: the editor must not scroll away */
export const LIVE_EDIT_TYPING_GRACE_MS = 2000

export function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

/** UI theme as the canvas editors see it: an explicit data-theme wins, else the OS setting */
export function liveEditTheme(): 'light' | 'dark' {
  const attr = document.documentElement.getAttribute('data-theme')
  if (attr === 'dark' || attr === 'light') return attr
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export { liveEditsEnabled }
