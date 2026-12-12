/** The shell checks this count before it even asks the tab to close.
 * A temporary backing file or restored copy may contain the only edits. */
export function pendingChangesForClose(
  reported: number,
  sessions: Iterable<{ pendingFirstSave?: boolean; restoreTarget?: string; emptySource?: boolean }>,
): number {
  if (reported > 0) return reported
  for (const session of sessions) {
    if (session.pendingFirstSave || (!session.emptySource && session.restoreTarget !== undefined))
      return 1
  }
  return 0
}

/**
 * Close-guard decision, kept free of Electron so it can be reasoned about (and
 * tested) on its own.
 *
 * 'proceed' lets the window go without writing anything; 'prompt' asks the user
 * Save / Don't Save / Cancel. Shutdown must always be 'proceed': a dialog raised
 * while the app is quitting resolves to its default button, and a previous Save
 * default silently overwrote the user's original file on SIGTERM — a restart,
 * an installer, or killall could rewrite a model nobody chose to save.
 * Unsaved work is covered by the periodic recovery copy, which the next launch
 * offers to restore.
 */
export function closeGuardDecision(state: {
  /** Pending edits the renderer last reported */
  pendingEdits: number
  /** The renderer is already gone */
  destroyed: boolean
  /** forced shutdown (SIGTERM / SIGINT) */
  shuttingDown: boolean
}): 'proceed' | 'prompt' {
  if (state.pendingEdits <= 0) return 'proceed'
  if (state.destroyed) return 'proceed'
  if (state.shuttingDown) return 'proceed'
  return 'prompt'
}

/**
 * Tracks an in-flight quit for the close guard. Set by SIGTERM /
 * SIGINT; MUST be reset when the quit is vetoed (a prevented window close that
 * ends up not proceeding). Left set after a cancelled quit, every later
 * interactive close would read `shuttingDown: true` and silently discard the
 * user's unsaved edits.
 */
export class ShutdownLatch {
  private shuttingDown = false

  /** forced shutdown (SIGTERM / SIGINT) */
  mark(): void {
    this.shuttingDown = true
  }

  /** the quit was vetoed (window close prevented and not proceeding) */
  reset(): void {
    this.shuttingDown = false
  }

  get active(): boolean {
    return this.shuttingDown
  }
}
