import { randomUUID } from 'node:crypto'
import type { AgentEvent } from '../../shared/agent-panel-api'

export type PermissionDecision = 'allow' | 'deny'

interface Pending {
  resolve: (decision: PermissionDecision) => void
}

/**
 * Permission requests waiting on a card in the panel. Each request resolves
 * exactly once: with the user's answer, or with "deny" when the turn is
 * stopped or the session closes. Nothing is ever allowed without a click.
 */
export class PermissionBroker {
  private readonly pending = new Map<string, Pending>()

  constructor(private readonly emit: (event: AgentEvent) => void) {}

  /** Show a card and wait for its answer. */
  request(info: { title: string; detail?: string; toolCallId?: string }): {
    requestId: string
    decision: Promise<PermissionDecision>
  } {
    const requestId = randomUUID()
    const decision = new Promise<PermissionDecision>((resolve) => {
      this.pending.set(requestId, { resolve })
    })
    this.emit({
      type: 'permission-request',
      requestId,
      title: info.title,
      ...(info.detail ? { detail: info.detail } : {}),
      ...(info.toolCallId ? { toolCallId: info.toolCallId } : {}),
    })
    return { requestId, decision }
  }

  /** The user's click. False when the request is no longer waiting (stale or double click). */
  answer(requestId: string, allow: boolean): boolean {
    const entry = this.pending.get(requestId)
    if (!entry) return false
    this.pending.delete(requestId)
    entry.resolve(allow ? 'allow' : 'deny')
    this.emit({ type: 'permission-resolved', requestId, outcome: allow ? 'allowed' : 'denied' })
    return true
  }

  /** The agent settled the request itself (for one, the turn it belonged to ended). */
  drop(requestId: string): void {
    const entry = this.pending.get(requestId)
    if (!entry) return
    this.pending.delete(requestId)
    entry.resolve('deny')
    this.emit({ type: 'permission-resolved', requestId, outcome: 'cancelled' })
  }

  /** Stop or close: every waiting request is denied and its card cleared. */
  cancelAll(): void {
    for (const requestId of [...this.pending.keys()]) this.drop(requestId)
  }

  get size(): number {
    return this.pending.size
  }
}
