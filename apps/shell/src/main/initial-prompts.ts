/**
 * Requests from the Home composer waiting for their editor tab, keyed by the
 * tab's webContents id. Taking one deletes it, so a reload, a hibernation
 * restore or a second mount never runs the same request twice.
 */

/** a request not taken within this window is dropped (the tab never became ready) */
export const INITIAL_PROMPT_TTL_MS = 5 * 60 * 1000

export class InitialPromptStore {
  private readonly pending = new Map<number, { text: string; setAt: number }>()

  constructor(
    private readonly now: () => number = Date.now,
    private readonly ttlMs: number = INITIAL_PROMPT_TTL_MS,
  ) {}

  set(wcId: number, text: string): void {
    this.pending.set(wcId, { text, setAt: this.now() })
  }

  /** the request queued for this view, removed; null when none or expired */
  take(wcId: number): string | null {
    const entry = this.pending.get(wcId)
    if (!entry) return null
    this.pending.delete(wcId)
    return this.now() - entry.setAt > this.ttlMs ? null : entry.text
  }

  /** a live (unexpired) request is still waiting for this view */
  has(wcId: number): boolean {
    const entry = this.pending.get(wcId)
    return !!entry && this.now() - entry.setAt <= this.ttlMs
  }

  drop(wcId: number): void {
    this.pending.delete(wcId)
  }

  get size(): number {
    return this.pending.size
  }
}
