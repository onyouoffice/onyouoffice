import { describe, expect, it } from 'vitest'
import {
  AgentLoop,
  createIpcTransport,
  type AgentSkill,
  type IpcStreamChunk,
  type IpcStreamStart,
} from '../src'

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

/**
 * A main process whose provider serves chat turns only (the Google AI plan):
 * it refuses any request that carries no chat session id, and counts the
 * requests it would actually have sent to the provider.
 */
function chatOnlyMain() {
  let listener: ((chunk: IpcStreamChunk) => void) | undefined
  const started: IpcStreamStart<{ provider: string }>[] = []
  const providerCalls: IpcStreamStart<{ provider: string }>[] = []
  const transport = createIpcTransport<{ provider: string }>({
    onStream: (l) => {
      listener = l
      return () => {
        listener = undefined
      }
    },
    start: (request) => {
      started.push(request)
      queueMicrotask(() => {
        if (!request.sessionId) {
          listener?.({ requestId: request.requestId, type: 'error', error: 'chat-only' })
          return
        }
        providerCalls.push(request)
        listener?.({ requestId: request.requestId, type: 'delta', text: 'Answer '.repeat(80) })
        listener?.({ requestId: request.requestId, type: 'done' })
      })
    },
    cancel: () => undefined,
    getSettings: () => ({ provider: 'antigravity' }),
    unknownErrorText: () => 'unknown error',
  })
  return { transport, started, providerCalls }
}

describe('history compaction is never sent to a chat-only provider', () => {
  it('sends the summary request without a session id and falls back to the local digest', async () => {
    const { transport, started, providerCalls } = chatOnlyMain()
    const skill: AgentSkill = {
      id: 'test',
      systemPrompt: 'sys',
      tools: [],
      executeTool: () => ({ output: 'ok', summary: 'ok' }),
    }
    const done: string[] = []
    const loop = new AgentLoop({
      transport,
      skill,
      events: { onDone: (r) => done.push(r.text) },
      compaction: { maxBytes: 500, keepRecentBytes: 100 },
    })
    for (const text of ['First question', 'Second question', 'Third question']) {
      loop.run(text)
      for (let i = 0; i < 10 && done.length < started.filter((s) => s.sessionId).length; i++)
        await flush()
      await flush()
    }
    const summaries = started.filter((s) => !s.sessionId)
    // the over-budget history asked for a summary, as a background request
    expect(summaries.length).toBeGreaterThan(0)
    for (const summary of summaries) expect(summary.tools).toEqual([])
    // every request the provider saw was a person's chat turn
    expect(providerCalls).toHaveLength(3)
    expect(providerCalls.every((call) => call.sessionId === providerCalls[0]!.sessionId)).toBe(true)
    // the third turn still ran on the mechanical digest
    expect(done).toHaveLength(3)
  })
})
