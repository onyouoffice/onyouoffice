import type { AgentEvent, AgentToolKind, AgentToolStatus } from '../../../shared/agent-panel-api'

/** notices the panel words itself (translated at render time) */
export type NoticeKey = 'stopped' | 'ended' | 'editsNote'

export type PermissionState = 'pending' | 'allowed' | 'denied' | 'cancelled'

export type TranscriptItem =
  | { kind: 'user'; id: string; text: string }
  | { kind: 'assistant'; id: string; text: string }
  | {
      kind: 'tool'
      id: string
      title: string
      toolKind: AgentToolKind
      status: AgentToolStatus
      detail?: string
    }
  | {
      kind: 'permission'
      id: string
      title: string
      detail?: string
      toolCallId?: string
      state: PermissionState
    }
  | { kind: 'notice'; id: string; tone: 'info' | 'error'; key?: NoticeKey; text?: string }

export type TranscriptPhase = 'idle' | 'starting' | 'working'

export interface TranscriptState {
  items: TranscriptItem[]
  phase: TranscriptPhase
  /** an edit tool finished in the running turn */
  editedThisTurn: boolean
  seq: number
}

export const EMPTY_TRANSCRIPT: TranscriptState = {
  items: [],
  phase: 'idle',
  editedThisTurn: false,
  seq: 0,
}

function nextId(state: TranscriptState, prefix: string): [string, number] {
  const seq = state.seq + 1
  return [`${prefix}${seq}`, seq]
}

function notice(
  state: TranscriptState,
  tone: 'info' | 'error',
  content: { key: NoticeKey } | { text: string },
): TranscriptState {
  const [id, seq] = nextId(state, 'n')
  return { ...state, seq, items: [...state.items, { kind: 'notice', id, tone, ...content }] }
}

/** Waiting permission cards turn into "dropped" ones (turn ended, process gone). */
function dropPending(items: TranscriptItem[]): TranscriptItem[] {
  return items.map((item) =>
    item.kind === 'permission' && item.state === 'pending'
      ? { ...item, state: 'cancelled' as const }
      : item,
  )
}

export function addUserMessage(state: TranscriptState, text: string): TranscriptState {
  const [id, seq] = nextId(state, 'u')
  return {
    ...state,
    seq,
    phase: 'working',
    editedThisTurn: false,
    items: [...state.items, { kind: 'user', id, text }],
  }
}

/** A message that never reached the agent (start or send failed). */
export function addError(state: TranscriptState, text: string): TranscriptState {
  return { ...notice(state, 'error', { text }), phase: 'idle' }
}

/**
 * A click on Allow once / Deny. Only a waiting card can be answered: a second
 * click, or a click on a card the agent already dropped, sends nothing.
 */
export function answerPermission(
  state: TranscriptState,
  requestId: string,
  allow: boolean,
): { state: TranscriptState; send: boolean } {
  const card = state.items.find((item) => item.kind === 'permission' && item.id === requestId)
  if (!card || card.kind !== 'permission' || card.state !== 'pending') return { state, send: false }
  return {
    send: true,
    state: {
      ...state,
      items: state.items.map((item) =>
        item === card
          ? { ...card, state: allow ? ('allowed' as const) : ('denied' as const) }
          : item,
      ),
    },
  }
}

export function applyAgentEvent(state: TranscriptState, event: AgentEvent): TranscriptState {
  switch (event.type) {
    case 'starting':
      return { ...state, phase: 'starting' }
    case 'message-chunk': {
      const last = state.items[state.items.length - 1]
      if (last?.kind === 'assistant' && last.id === event.messageId) {
        return {
          ...state,
          phase: 'working',
          items: [...state.items.slice(0, -1), { ...last, text: last.text + event.text }],
        }
      }
      const existing = state.items.findIndex(
        (item) => item.kind === 'assistant' && item.id === event.messageId,
      )
      if (existing >= 0) {
        const items = [...state.items]
        const item = items[existing] as Extract<TranscriptItem, { kind: 'assistant' }>
        items[existing] = { ...item, text: item.text + event.text }
        return { ...state, phase: 'working', items }
      }
      return {
        ...state,
        phase: 'working',
        items: [...state.items, { kind: 'assistant', id: event.messageId, text: event.text }],
      }
    }
    case 'tool-call': {
      const tool: TranscriptItem = {
        kind: 'tool',
        id: event.toolCallId,
        title: event.title,
        toolKind: event.kind,
        status: event.status,
        ...(event.detail ? { detail: event.detail } : {}),
      }
      const index = state.items.findIndex((item) => item.kind === 'tool' && item.id === tool.id)
      const items = [...state.items]
      if (index >= 0) items[index] = tool
      else items.push(tool)
      const edited = tool.toolKind === 'edit' && tool.status === 'completed'
      return {
        ...state,
        phase: 'working',
        items,
        editedThisTurn: state.editedThisTurn || edited,
      }
    }
    case 'tool-call-update': {
      let edited = false
      const items = state.items.map((item) => {
        if (item.kind !== 'tool' || item.id !== event.toolCallId) return item
        const next = {
          ...item,
          ...(event.status ? { status: event.status } : {}),
          ...(event.title ? { title: event.title } : {}),
          ...(event.detail ? { detail: event.detail } : {}),
        }
        if (next.toolKind === 'edit' && next.status === 'completed') edited = true
        return next
      })
      return { ...state, items, editedThisTurn: state.editedThisTurn || edited }
    }
    case 'permission-request': {
      if (state.items.some((item) => item.kind === 'permission' && item.id === event.requestId)) {
        return state
      }
      return {
        ...state,
        items: [
          ...state.items,
          {
            kind: 'permission',
            id: event.requestId,
            title: event.title,
            state: 'pending',
            ...(event.detail ? { detail: event.detail } : {}),
            ...(event.toolCallId ? { toolCallId: event.toolCallId } : {}),
          },
        ],
      }
    }
    case 'permission-resolved':
      return {
        ...state,
        items: state.items.map((item) =>
          item.kind === 'permission' && item.id === event.requestId && item.state === 'pending'
            ? {
                ...item,
                state:
                  event.outcome === 'allowed'
                    ? ('allowed' as const)
                    : event.outcome === 'denied'
                      ? ('denied' as const)
                      : ('cancelled' as const),
              }
            : item,
        ),
      }
    case 'turn-end': {
      let next: TranscriptState = { ...state, phase: 'idle', items: dropPending(state.items) }
      if (event.stopReason === 'cancelled') next = notice(next, 'info', { key: 'stopped' })
      if (state.editedThisTurn) next = notice(next, 'info', { key: 'editsNote' })
      return { ...next, editedThisTurn: false }
    }
    case 'error':
      return notice(state, 'error', { text: event.message })
    case 'closed': {
      const next: TranscriptState = { ...state, phase: 'idle', items: dropPending(state.items) }
      return state.items.length ? notice(next, 'info', { key: 'ended' }) : next
    }
    default:
      return state
  }
}

/** permission cards still waiting on the user */
export function pendingPermissions(state: TranscriptState): number {
  return state.items.filter((item) => item.kind === 'permission' && item.state === 'pending').length
}
