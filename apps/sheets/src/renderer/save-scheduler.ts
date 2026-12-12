/**
 * One workbook save at a time. Two saves in flight race in the main process:
 * the first finisher tears the workbook session down while the second is
 * still reading, and the survivor fails with "Unknown workbook session."
 * although the file was written. Manual saves queue behind the running one;
 * the periodic ticks below skip and retry on their next wake-up.
 */
export interface SaveGate {
  readonly busy: boolean
  run<T>(task: () => Promise<T>): Promise<T>
  /** resolves once no save is running or queued */
  idle(): Promise<void>
}

export function createSaveGate(): SaveGate {
  let inFlight: Promise<unknown> | null = null
  return {
    get busy() {
      return inFlight !== null
    },
    run(task) {
      const next = (inFlight ?? Promise.resolve()).catch(() => undefined).then(task)
      inFlight = next
      next
        .finally(() => {
          if (inFlight === next) inFlight = null
        })
        .catch(() => undefined)
      return next
    },
    async idle() {
      while (inFlight !== null) await inFlight.catch(() => undefined)
    },
  }
}

export interface SaveTickState {
  /** AI edits awaiting a manual save still need crash recovery. */
  pendingAiReview?: boolean
  /** a save of either kind is currently running */
  saveInFlight: boolean
  /** no workbook open */
  hasWorkbook: boolean
  /** nothing unsaved since the last flush */
  journalEmpty: boolean
  /**
   * The reader's marks differ from what the file was opened with.
   *
   * A mark is not in the journal, so a workbook whose only edit is a
   * newly withheld cell would otherwise look clean to both ticks: no
   * AutoSave, no crash-recovery copy, and the mark lost when the tab
   * closes — with the reader having seen it drawn on the grid.
   */
  redactionsPendingSave: boolean
  /** the in-cell editor is open (its pending text is not in the journal yet; a save reloads the workbook and would wipe the edit) */
  editingCell: boolean
  /** converted .xls import whose first save must open a Save As dialog (a new unsaved workbook saves its backing file quietly instead) */
  needsSaveAsNotUnsavedNew: boolean
  /** CSV sessions: AutoSave would silently flatten the user's file */
  isCsv: boolean
  kind: 'save' | 'recovery'
  /** Recovery bytes may contain unapproved edits. Require an explicit save before either timer resumes. */
  restoredFromRecovery: boolean
  /** recovery-only: the user declined recovery for this workbook */
  automaticRecoveryDisabled: boolean
}

export function shouldRunSaveTick(s: SaveTickState): boolean {
  if (s.restoredFromRecovery || (s.kind === 'save' && s.pendingAiReview)) return false
  if (s.saveInFlight || !s.hasWorkbook) return false
  if (s.journalEmpty && !s.redactionsPendingSave) return false
  if (s.editingCell || s.needsSaveAsNotUnsavedNew || s.isCsv) return false
  if (s.kind === 'recovery' && s.automaticRecoveryDisabled) return false
  return true
}

/**
 * How long a change batch may go without any progress (no await came back,
 * nothing applied) before a save gives up on it (op-executor waitForApplies).
 * A slow batch that keeps moving, such as a fill loading chunk after chunk,
 * is never cut; one stalled on a picture download or a sidecar read is.
 * Above the sidecar's own 30-second request timeout, so a slow single read
 * fails on its own before the save gives up on the batch.
 */
export const APPLY_STALL_MS = 45_000

/** Resolves true once `pending` settles, or false if `ms` pass first. */
export function settledWithin(pending: Promise<unknown>, ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), ms)
    pending.then(
      () => {
        clearTimeout(timer)
        resolve(true)
      },
      () => {
        clearTimeout(timer)
        resolve(true)
      },
    )
  })
}
