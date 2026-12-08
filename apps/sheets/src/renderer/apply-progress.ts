/**
 * Progress signal for the change batch that is applying (op-executor.ts).
 *
 * A save gives up on a batch that makes no progress for a while
 * (waitForApplies). Loops that wait on the sidecar for many rounds inside one
 * step of a batch (a large copy source, precedent pinning, formula reads)
 * call noteApplyProgress after each round, so a slow batch that keeps moving
 * is not mistaken for a stalled one. Kept apart from op-executor so those
 * loops can report without importing it.
 */
let sink: (() => void) | null = null

export function setApplyProgressSink(next: (() => void) | null): void {
  sink = next
}

export function noteApplyProgress(): void {
  sink?.()
}
