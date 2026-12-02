import { describe, expect, it } from 'vitest'
import type { AgentEvent } from '../src/shared/agent-panel-api'
import {
  agentPanelInset,
  AGENT_PANEL_WIDTH,
  MIN_DOCUMENT_WIDTH,
} from '../src/shared/agent-panel-api'
import { PermissionBroker } from '../src/main/agent-panel/permission-broker'
import {
  EMPTY_TRANSCRIPT,
  addUserMessage,
  answerPermission,
  applyAgentEvent,
  pendingPermissions,
  type TranscriptState,
} from '../src/renderer/src/agent-panel/agent-transcript'

function run(events: AgentEvent[], from: TranscriptState = EMPTY_TRANSCRIPT): TranscriptState {
  return events.reduce(applyAgentEvent, from)
}

const askWrite: AgentEvent = {
  type: 'permission-request',
  requestId: 'r1',
  toolCallId: 't1',
  title: 'Write notes.txt',
  detail: 'hi',
}

describe('agent panel transcript', () => {
  it('joins streamed chunks of one message and keeps tool cards in place', () => {
    const state = run(
      [
        { type: 'starting' },
        { type: 'message-chunk', messageId: 'm1', text: 'Hel' },
        { type: 'message-chunk', messageId: 'm1', text: 'lo' },
        {
          type: 'tool-call',
          toolCallId: 't1',
          title: 'Read a.md',
          kind: 'read',
          status: 'in_progress',
        },
        { type: 'tool-call-update', toolCallId: 't1', status: 'completed', detail: 'text' },
        { type: 'message-chunk', messageId: 'm2', text: 'Done' },
      ],
      addUserMessage(EMPTY_TRANSCRIPT, 'hi'),
    )
    expect(state.items.map((item) => item.kind)).toEqual(['user', 'assistant', 'tool', 'assistant'])
    expect(state.items[1]).toMatchObject({ text: 'Hello' })
    expect(state.items[2]).toMatchObject({ status: 'completed', detail: 'text' })
    expect(state.phase).toBe('working')
  })

  it('Allow once answers a waiting card once; a second click sends nothing', () => {
    const state = run([askWrite], addUserMessage(EMPTY_TRANSCRIPT, 'write'))
    expect(pendingPermissions(state)).toBe(1)
    const first = answerPermission(state, 'r1', true)
    expect(first.send).toBe(true)
    expect(first.state.items.at(-1)).toMatchObject({ kind: 'permission', state: 'allowed' })
    const second = answerPermission(first.state, 'r1', false)
    expect(second.send).toBe(false)
    expect(second.state).toBe(first.state)
    // the main process confirms; the card stays allowed
    const confirmed = applyAgentEvent(first.state, {
      type: 'permission-resolved',
      requestId: 'r1',
      outcome: 'allowed',
    })
    expect(confirmed.items.at(-1)).toMatchObject({ state: 'allowed' })
  })

  it('Deny marks the card denied', () => {
    const state = run([askWrite])
    const result = answerPermission(state, 'r1', false)
    expect(result.send).toBe(true)
    expect(result.state.items.at(-1)).toMatchObject({ state: 'denied' })
  })

  it('an unknown or stale card is not answerable', () => {
    expect(answerPermission(EMPTY_TRANSCRIPT, 'nope', true).send).toBe(false)
    const dropped = run([
      askWrite,
      { type: 'permission-resolved', requestId: 'r1', outcome: 'cancelled' },
    ])
    expect(answerPermission(dropped, 'r1', true).send).toBe(false)
  })

  it('a stopped turn drops waiting cards and says it stopped', () => {
    const state = run([askWrite, { type: 'turn-end', stopReason: 'cancelled' }])
    expect(pendingPermissions(state)).toBe(0)
    expect(state.items.find((item) => item.kind === 'permission')).toMatchObject({
      state: 'cancelled',
    })
    expect(state.items.at(-1)).toMatchObject({ kind: 'notice', key: 'stopped' })
    expect(state.phase).toBe('idle')
  })

  it('a closed process drops waiting cards and announces a fresh conversation', () => {
    const state = run([askWrite, { type: 'closed' }])
    expect(pendingPermissions(state)).toBe(0)
    expect(state.items.at(-1)).toMatchObject({ kind: 'notice', key: 'ended' })
  })

  it('a turn that edited files ends with the reopen note', () => {
    const state = run([
      {
        type: 'tool-call',
        toolCallId: 't1',
        title: 'Write a.md',
        kind: 'edit',
        status: 'in_progress',
      },
      { type: 'tool-call-update', toolCallId: 't1', status: 'completed' },
      { type: 'turn-end', stopReason: 'end_turn' },
    ])
    expect(state.items.at(-1)).toMatchObject({ kind: 'notice', key: 'editsNote' })
    expect(state.editedThisTurn).toBe(false)
  })
})

describe('permission broker', () => {
  it('resolves each request once and denies the rest on cancel', async () => {
    const events: AgentEvent[] = []
    const broker = new PermissionBroker((event) => events.push(event))
    const a = broker.request({ title: 'A' })
    const b = broker.request({ title: 'B', toolCallId: 't' })
    expect(broker.answer(a.requestId, true)).toBe(true)
    expect(broker.answer(a.requestId, false)).toBe(false)
    broker.cancelAll()
    await expect(a.decision).resolves.toBe('allow')
    await expect(b.decision).resolves.toBe('deny')
    expect(broker.size).toBe(0)
    expect(events.map((event) => event.type)).toEqual([
      'permission-request',
      'permission-request',
      'permission-resolved',
      'permission-resolved',
    ])
    expect(events.at(-1)).toMatchObject({ requestId: b.requestId, outcome: 'cancelled' })
  })
})

describe('panel inset', () => {
  it('follows the interface scale and never squeezes the document below its minimum', () => {
    expect(agentPanelInset(1600, 1)).toBe(AGENT_PANEL_WIDTH)
    expect(agentPanelInset(1600, 1.5)).toBe(Math.round(AGENT_PANEL_WIDTH * 1.5))
    expect(agentPanelInset(500, 1)).toBe(500 - MIN_DOCUMENT_WIDTH)
    expect(agentPanelInset(200, 1)).toBe(0)
  })
})
