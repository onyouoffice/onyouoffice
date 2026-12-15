import { IUndoRedoService } from '@univerjs/core'
import {
  REVIEW_LIMIT,
  reviewExcerpt,
  reviewPair,
  type ReviewChange,
  type ReviewPreview,
} from '@genoffice/ui/chat-column-bridge'
import type { CellState, ChangePlan } from '@genoffice/xlsx-gateway/domain/workbook.types'
import { snapshotJournalCells, type EditJournal, type JournalCellSnapshot } from './edit-journal'
import { uncarriedSignature } from './save-window-gate'
import { undoHistory } from './undo-carry'
import { AI_UNDO_CELL_BUDGET, type LazyWorkbookState, type UniverRuntime } from './univer-state'

/** A manual edit may replace the same cell without changing the journal size.
 * Every write allocates a fresh entry, so compare the entries themselves. */
function sameCells(journal: EditJournal, snapshot: JournalCellSnapshot): boolean {
  if (journal.cells.size !== snapshot.cells.size) return false
  for (const [id, entries] of snapshot.cells) {
    const current = journal.cells.get(id)
    if (!current || current.size !== entries.size) return false
    for (const [key, entry] of entries) if (current.get(key) !== entry) return false
  }
  return true
}

function sameStack(actual: readonly unknown[] | null, expected: readonly unknown[]): boolean {
  return (
    !!actual && actual.length === expected.length && actual.every((item, i) => item === expected[i])
  )
}

/** Only contiguous AI batches with one intact undo entry each are reversible.
 * A missing entry, mixed structural operation or intervening edit requires
 * inspection in the editor. Never replay a guessed number of undo commands. */
export class AiReview {
  private readonly changes = new Map<string, ReviewChange>()
  private limited = false
  private readonly original: JournalCellSnapshot
  private readonly other: string
  private expected: JournalCellSnapshot
  private readonly history: unknown[]
  private readonly base: number

  private constructor(
    private readonly state: LazyWorkbookState,
    history: unknown[],
  ) {
    this.history = history
    this.base = history.length
    this.original = snapshotJournalCells(state.editJournal)
    this.expected = this.original
    this.other = uncarriedSignature(state)
  }

  static begin(
    runtime: UniverRuntime,
    state: LazyWorkbookState,
    plan: ChangePlan,
    previous: AiReview | null,
    pending: boolean,
  ): AiReview | null {
    if (plan.structuralChanges.length || plan.sheetRenames.length) return null
    let cells = plan.cellChanges.length
    for (const entries of state.editJournal.cells.values()) cells += entries.size
    if (cells > AI_UNDO_CELL_BUDGET) return null
    // Univer merges overlapping writes in forward order. Undoing those can
    // leave an intermediate value in place.
    const targets = new Set(plan.cellChanges.map((c) => JSON.stringify([c.sheetId, c.address])))
    if (targets.size !== plan.cellChanges.length || plan.formatChanges.length > 1) return null
    const history = undoHistory(runtime)
    if (!history) return null
    if (!pending) return new AiReview(state, history)
    return previous?.matches(state, history) ? previous : null
  }

  private matches(state: LazyWorkbookState, history: readonly unknown[] | null): boolean {
    return (
      state === this.state &&
      sameStack(history, this.history) &&
      sameCells(state.editJournal, this.expected) &&
      uncarriedSignature(state) === this.other
    )
  }

  preview(runtime: UniverRuntime, state: LazyWorkbookState): ReviewPreview | null {
    if (!this.matches(state, undoHistory(runtime))) return null
    const pairs = [...this.changes.values()].filter((c) => c.before !== c.after).map(reviewPair)
    return pairs.length
      ? {
          changes: pairs.map((p) => p.change),
          limited: this.limited || pairs.some((p) => p.limited),
        }
      : null
  }

  finish(runtime: UniverRuntime, plan: ChangePlan | null): AiReview | null {
    const history = undoHistory(runtime)
    if (!history || !sameStack(history.slice(0, -1), this.history)) return null
    const added = history.at(-1)
    if (!added?.undoMutations.length || !added.redoMutations.length) return null
    if (uncarriedSignature(this.state) !== this.other) return null
    // A repeated write keeps the value from before the first AI batch.
    const value = (cell: CellState) => cell.formula ?? String(cell.value ?? '')
    if (!plan) {
      this.changes.clear()
      this.limited = true
    }
    for (const cell of plan?.cellChanges ?? []) {
      const key = JSON.stringify([cell.sheetId, cell.address])
      const first = this.changes.get(key)
      if (!first && this.changes.size >= REVIEW_LIMIT) {
        this.limited = true
        continue
      }
      const sheet = this.state.file.sheets.find((s) => s.id === cell.sheetId)?.name ?? cell.sheetId
      this.changes.set(key, {
        location: reviewExcerpt(sheet + ' · ' + cell.address),
        before: first?.before ?? value(cell.before),
        after: value(cell.after),
      })
    }
    this.history.push(added)
    this.expected = snapshotJournalCells(this.state.editJournal)
    return this
  }

  async discard(runtime: UniverRuntime, current: () => LazyWorkbookState | null): Promise<boolean> {
    const state = current()
    if (!state || !this.matches(state, undoHistory(runtime)) || this.history.length <= this.base) {
      return false
    }
    const service = runtime.univer.__getInjector().get(IUndoRedoService)
    const expected = this.history.slice()
    while (expected.length > this.base) {
      if (current() !== state || service.pitchTopUndoElement() !== expected.pop()) return false
      if (!(await runtime.univerAPI.undo())) return false
      if (current() !== state || !sameStack(undoHistory(runtime), expected)) return false
    }
    // Undo itself journals the old values. Restore the exact pre-AI overlay
    // so untouched source cells stay clean and earlier manual edits survive.
    state.editJournal.cells.clear()
    for (const [sheet, cells] of this.original.cells) {
      state.editJournal.cells.set(sheet, new Map(cells))
    }
    return true
  }
}
