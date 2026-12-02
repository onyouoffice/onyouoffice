import type { OnyouDocumentKind, OnyouTurnUsage } from '@genoffice/ui/onyou-ai'

/**
 * Per-turn Onyou AI credit totals, kept in the main process because one user
 * turn spans several renderers: the Home chat's own requests (tool rounds)
 * and the editor runs its ask_document_ai hands work to. Every relay request
 * names its turn; the ledger sums what the relay charged and keeps the
 * wallet balance the last request left. Electron-free (unit-tested).
 *
 * Which turn a request belongs to:
 *   1. an editor view running a hosted instruction → the chat turn that asked
 *      for it (dispatcher.turnFor), so the chat shows the whole cost once;
 *   2. otherwise the request's own turn id (the renderer transport's);
 *   3. otherwise the request id (a single-request turn).
 */

/** recent turns kept for turnUsage lookups */
const KEEP_TURNS = 64

export interface OnyouTurnLedgerOptions {
  /** an editor view's running hosted instruction's chat turn */
  hostedTurn?(senderId: number): string | undefined
  /** called on every change, for the renderer push */
  onChange?(usage: OnyouTurnUsage): void
  /** the document an editor view shows (its tab name and kind); undefined for the chat itself */
  describeSender?(senderId: number): { name: string; kind: OnyouDocumentKind } | undefined
}

export class OnyouTurnLedger {
  private readonly turns = new Map<string, OnyouTurnUsage>()
  /** the latest turn each view sent a request for (the conductor's fallback) */
  private readonly latestBySender = new Map<number, string>()
  /** views whose last request the relay finally refused for credits */
  private readonly shortBySender = new Map<number, string>()
  /** per turn, each editor view's row in `documents` */
  private readonly docsByTurn = new Map<string, Map<number, OnyouTurnUsage['documents'][number]>>()

  constructor(private readonly options: OnyouTurnLedgerOptions = {}) {}

  /** the turn a request from `senderId` counts toward */
  resolveTurn(request: { requestId: string; turnId?: string | undefined; senderId?: number }) {
    const hosted =
      request.senderId === undefined ? undefined : this.options.hostedTurn?.(request.senderId)
    return hosted ?? request.turnId ?? request.requestId
  }

  /** a relay request of `turnId` starts */
  begin(turnId: string, senderId?: number): void {
    const turn = this.turn(turnId)
    turn.requests += 1
    turn.active += 1
    if (senderId !== undefined) {
      this.latestBySender.set(senderId, turnId)
      this.shortBySender.delete(senderId)
      this.documentRow(turnId, turn, senderId)
    }
    this.changed(turn)
  }

  /**
   * The request ended. `chargedUnits` is the relay's final figure, undefined
   * when none arrived (stopped, cut off, failed after admission). A request
   * the relay refused before running it is `refused`: nothing was charged.
   */
  end(
    turnId: string,
    outcome: {
      chargedUnits?: number | undefined
      refused?: boolean
      balanceUnits?: number | null
      /** the view that sent the request, for the per-document rows */
      senderId?: number | undefined
    },
  ): OnyouTurnUsage {
    const turn = this.turn(turnId)
    turn.active = Math.max(0, turn.active - 1)
    if (outcome.chargedUnits !== undefined) {
      turn.chargedUnits += outcome.chargedUnits
      const row =
        outcome.senderId === undefined
          ? undefined
          : this.docsByTurn.get(turnId)?.get(outcome.senderId)
      if (row) row.units += outcome.chargedUnits
    } else if (!outcome.refused) turn.unconfirmed += 1
    if (outcome.balanceUnits !== undefined && outcome.balanceUnits !== null) {
      turn.balanceUnits = outcome.balanceUnits
    }
    this.changed(turn)
    return snapshot(turn)
  }

  /**
   * The relay kept refusing this view's request; the conductor reports it for
   * that document. Kept only while the view runs a hosted instruction, so a
   * refusal in the editor's own run never explains a later hosted failure.
   */
  noteShortfall(
    senderId: number | undefined,
    reason: string,
    /** credits refusals: about what the document's work needs, wallet units */
    neededUnits?: number,
  ): void {
    const turnId = senderId === undefined ? undefined : this.options.hostedTurn?.(senderId)
    if (senderId === undefined || turnId === undefined) return
    this.shortBySender.set(senderId, reason)
    if (neededUnits === undefined) return
    const doc = this.options.describeSender?.(senderId)
    const turn = this.turns.get(turnId)
    if (!doc || !turn) return
    // a document that charged nothing is listed as stopped, not as a zero row
    const rows = this.docsByTurn.get(turnId)
    const row = rows?.get(senderId)
    if (row && row.units === 0) {
      rows!.delete(senderId)
      turn.documents = turn.documents.filter((entry) => entry !== row)
    }
    if (!turn.stopped.some((entry) => entry.name === doc.name)) {
      turn.stopped.push({ ...doc, neededUnits: Math.max(0, Math.round(neededUnits)) })
    }
    this.changed(turn)
  }

  /** why the view's last run failed, when it was the relay's refusal (read once) */
  takeShortfall(senderId: number): string | undefined {
    const reason = this.shortBySender.get(senderId)
    this.shortBySender.delete(senderId)
    return reason
  }

  /** the latest turn the view made a request for */
  latestTurn(senderId: number): string | undefined {
    return this.latestBySender.get(senderId)
  }

  forgetSender(senderId: number): void {
    this.latestBySender.delete(senderId)
    this.shortBySender.delete(senderId)
  }

  get(turnId: string): OnyouTurnUsage | null {
    const turn = this.turns.get(turnId)
    return turn ? snapshot(turn) : null
  }

  private documentRow(turnId: string, turn: OnyouTurnUsage, senderId: number): void {
    let rows = this.docsByTurn.get(turnId)
    if (rows?.has(senderId)) return
    const doc = this.options.describeSender?.(senderId)
    if (!doc) return
    const row = { ...doc, units: 0 }
    if (!rows) this.docsByTurn.set(turnId, (rows = new Map()))
    rows.set(senderId, row)
    turn.documents.push(row)
  }

  private turn(turnId: string): OnyouTurnUsage {
    let turn = this.turns.get(turnId)
    if (turn) {
      // most recently used last, so the oldest is dropped first
      this.turns.delete(turnId)
    } else {
      turn = {
        turnId,
        chargedUnits: 0,
        requests: 0,
        active: 0,
        unconfirmed: 0,
        balanceUnits: null,
        documents: [],
        stopped: [],
      }
    }
    this.turns.set(turnId, turn)
    while (this.turns.size > KEEP_TURNS) {
      const oldest = this.turns.keys().next().value as string
      this.turns.delete(oldest)
      this.docsByTurn.delete(oldest)
    }
    return turn
  }

  private changed(turn: OnyouTurnUsage): void {
    this.options.onChange?.(snapshot(turn))
  }
}

function snapshot(turn: OnyouTurnUsage): OnyouTurnUsage {
  return {
    ...turn,
    documents: turn.documents.map((row) => ({ ...row })),
    stopped: turn.stopped.map((row) => ({ ...row })),
  }
}
