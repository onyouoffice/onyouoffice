import { describe, expect, it, vi } from 'vitest'
import {
  AgentLoop,
  compactionBudgetFor,
  isContextOverflowError,
  type AgentSkill,
  type AgentStreamCallbacks,
  type AgentStreamRequest,
  type AgentTransport,
} from '../src'

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

function controlledTransport() {
  const calls: Array<{
    request: AgentStreamRequest
    callbacks: AgentStreamCallbacks
    cancel: ReturnType<typeof vi.fn>
  }> = []
  const transport: AgentTransport = {
    stream(request, callbacks) {
      const cancel = vi.fn(() => queueMicrotask(() => callbacks.onDone()))
      calls.push({ request, callbacks, cancel })
      return { cancel }
    },
  }
  return { transport, calls }
}

const skill: AgentSkill = {
  id: 'test',
  systemPrompt: 'Test system prompt',
  tools: [{ name: 'read', description: 'Read', inputSchema: { type: 'object' } }],
  executeTool: () => ({ output: 'ok', summary: 'Read completed' }),
}

const isSummaryRequest = (request: AgentStreamRequest) =>
  request.system.startsWith('You are a conversation compressor')

const OVERFLOW =
  'Claude HTTP 400: {"type":"error","error":{"message":"prompt is too long: 210000 tokens > 200000 maximum"}}'

/** two finished runs whose answers weigh ~1KB each */
async function seedTwoRuns(
  loop: AgentLoop,
  calls: ReturnType<typeof controlledTransport>['calls'],
): Promise<void> {
  loop.run('First question')
  await flush()
  calls.at(-1)!.callbacks.onDelta('First answer '.repeat(80))
  calls.at(-1)!.callbacks.onDone()
  loop.run('Second question')
  await flush()
  calls.at(-1)!.callbacks.onDelta('Second answer '.repeat(80))
  calls.at(-1)!.callbacks.onDone()
}

describe('compactionBudgetFor', () => {
  it('keeps the defaults when the window is unknown', () => {
    const defaults = { maxBytes: 256 * 1024, keepRecentBytes: 96 * 1024 }
    expect(compactionBudgetFor(undefined)).toEqual(defaults)
    expect(compactionBudgetFor(0)).toEqual(defaults)
    expect(compactionBudgetFor(Number.NaN)).toEqual(defaults)
    expect(compactionBudgetFor(-5)).toEqual(defaults)
  })

  it('caps a large window at the default budget', () => {
    expect(compactionBudgetFor(200_000)).toEqual({
      maxBytes: 256 * 1024,
      keepRecentBytes: 96 * 1024,
    })
  })

  it('folds a small window at ~70% of it (3 bytes a token) and keeps 35% of that', () => {
    const maxBytes = Math.floor(32_768 * 0.7 * 3)
    expect(compactionBudgetFor(32_768)).toEqual({
      maxBytes,
      keepRecentBytes: Math.floor(maxBytes * 0.35),
    })
  })

  it('floors a tiny window so it does not fold every turn', () => {
    expect(compactionBudgetFor(2_048).maxBytes).toBe(12 * 1024)
  })
})

describe('isContextOverflowError', () => {
  it.each([
    OVERFLOW,
    'HTTP 400: {"error":{"code":"context_length_exceeded"}}',
    "HTTP 400: This model's maximum context length is 128000 tokens.",
    'Gemini HTTP 400: The input token count (1200000) exceeds the maximum number of tokens allowed (1048576).',
    'HTTP 400: the request exceeds the available context size',
    'HTTP 413: Request Entity Too Large',
    'HTTP 400: too many tokens in the prompt',
  ])('matches %s', (error) => {
    expect(isContextOverflowError(error)).toBe(true)
  })

  it.each([
    'HTTP 400: max_tokens: 64000 > 32000, which is the maximum allowed',
    'HTTP 429: rate limit: too many tokens per minute',
    'HTTP 401: invalid api key',
  ])('does not match %s', (error) => {
    expect(isContextOverflowError(error)).toBe(false)
  })
})

describe('AgentLoop model-aware compaction', () => {
  it('re-reads the context window before each run', async () => {
    const { transport, calls } = controlledTransport()
    let window: number | undefined = undefined
    const onCompact = vi.fn()
    const loop = new AgentLoop({
      transport,
      skill,
      events: { onCompact },
      compaction: { contextWindow: () => window, disableLlmSummary: true },
    })
    await seedTwoRuns(loop, calls)
    // ~2KB of history: far under the default budget
    loop.run('Third question')
    await flush()
    expect(onCompact).not.toHaveBeenCalled()
    calls.at(-1)!.callbacks.onDelta('Third answer '.repeat(2_000))
    calls.at(-1)!.callbacks.onDone()

    // the user switches to a tiny local model: the same history now folds
    window = 4_096
    loop.run('Fourth question')
    await flush()
    expect(onCompact).toHaveBeenCalledTimes(1)
    expect(onCompact).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'digest', reason: 'budget' }),
    )
    expect(loop.messages[0]).toMatchObject({ role: 'user' })
    expect((loop.messages[0] as { text: string }).text).toMatch(/^\[Summary of earlier/)
  })

  it('reports a model-written summary as kind summary', async () => {
    const { transport, calls } = controlledTransport()
    const onCompact = vi.fn()
    const loop = new AgentLoop({
      transport,
      skill,
      events: { onCompact },
      compaction: { maxBytes: 500, keepRecentBytes: 100 },
    })
    await seedTwoRuns(loop, calls)
    loop.run('Third question')
    await flush()
    const summary = calls.at(-1)!
    expect(isSummaryRequest(summary.request)).toBe(true)
    summary.callbacks.onDelta('- Earlier work summarized')
    summary.callbacks.onDone()
    await flush()
    expect(onCompact).toHaveBeenCalledTimes(1)
    expect(onCompact.mock.calls[0]![0]).toMatchObject({ kind: 'summary', reason: 'budget' })
    expect(onCompact.mock.calls[0]![0].folded).toBeGreaterThan(0)
  })

  it('folds a restored history silently', () => {
    const { transport } = controlledTransport()
    const onCompact = vi.fn()
    const loop = new AgentLoop({
      transport,
      skill,
      events: { onCompact },
      compaction: { maxBytes: 500, keepRecentBytes: 100 },
    })
    loop.restore([
      { role: 'user', text: 'Old question' },
      { role: 'assistant', text: 'Old answer '.repeat(100) },
      { role: 'user', text: 'Recent question' },
      { role: 'assistant', text: 'Recent answer' },
    ])
    expect((loop.messages[0] as { text: string }).text).toMatch(/^\[Summary of earlier/)
    expect(onCompact).not.toHaveBeenCalled()
  })
})

describe('AgentLoop retry after a too-long refusal', () => {
  it('compacts once and retries the turn', async () => {
    const { transport, calls } = controlledTransport()
    const onCompact = vi.fn()
    const onError = vi.fn()
    const onDone = vi.fn()
    const loop = new AgentLoop({
      transport,
      skill,
      events: { onCompact, onError, onDone },
    })
    await seedTwoRuns(loop, calls)
    loop.run('Third question')
    await flush()
    const refused = calls.length
    calls.at(-1)!.callbacks.onError(OVERFLOW)
    await flush()

    // the forced fold asks the model for a summary first
    expect(calls).toHaveLength(refused + 1)
    const summary = calls.at(-1)!
    expect(isSummaryRequest(summary.request)).toBe(true)
    summary.callbacks.onDelta('- First two questions answered')
    summary.callbacks.onDone()
    await flush()

    expect(onCompact).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'summary', reason: 'overflow' }),
    )
    // …then resends the turn on the folded history, which still ends with this run's question
    expect(calls).toHaveLength(refused + 2)
    const retry = calls.at(-1)!
    expect(isSummaryRequest(retry.request)).toBe(false)
    expect(retry.request.messages.at(-1)).toMatchObject({ role: 'user', text: 'Third question' })
    expect(retry.request.messages[0]).toMatchObject({ role: 'user' })
    retry.callbacks.onDelta('Third answer')
    retry.callbacks.onDone()
    await flush()

    expect(onError).not.toHaveBeenCalled()
    expect(onDone).toHaveBeenLastCalledWith(
      expect.objectContaining({ text: 'Third answer', cancelled: false }),
    )
  })

  it('surfaces the original error when the retry fails too', async () => {
    const { transport, calls } = controlledTransport()
    const onError = vi.fn()
    const loop = new AgentLoop({
      transport,
      skill,
      events: { onError },
      compaction: { disableLlmSummary: true },
    })
    await seedTwoRuns(loop, calls)
    loop.run('Third question')
    await flush()
    const refused = calls.length
    calls.at(-1)!.callbacks.onError(OVERFLOW)
    await flush()
    // mechanical digest: no summary request, straight to the retry
    expect(calls).toHaveLength(refused + 1)
    calls.at(-1)!.callbacks.onError('HTTP 400: maximum context length is 8192 tokens')
    await flush()

    expect(calls).toHaveLength(refused + 1) // retried once, never twice
    expect(onError).toHaveBeenCalledTimes(1)
    expect(onError).toHaveBeenCalledWith(OVERFLOW)
    expect(loop.busy).toBe(false)
    // the failed question is rolled back out of history
    expect(loop.messages.at(-1)).not.toMatchObject({ role: 'user', text: 'Third question' })
  })

  it('does not retry an unrelated error', async () => {
    const { transport, calls } = controlledTransport()
    const onError = vi.fn()
    const onCompact = vi.fn()
    const loop = new AgentLoop({ transport, skill, events: { onError, onCompact } })
    await seedTwoRuns(loop, calls)
    loop.run('Third question')
    await flush()
    const refused = calls.length
    calls.at(-1)!.callbacks.onError('HTTP 401: invalid api key')
    await flush()
    expect(calls).toHaveLength(refused)
    expect(onCompact).not.toHaveBeenCalled()
    expect(onError).toHaveBeenCalledWith('HTTP 401: invalid api key')
  })

  it('surfaces the error at once when nothing can be folded', async () => {
    const { transport, calls } = controlledTransport()
    const onError = vi.fn()
    const onCompact = vi.fn()
    const loop = new AgentLoop({ transport, skill, events: { onError, onCompact } })
    loop.run('Only question')
    await flush()
    calls[0]!.callbacks.onError(OVERFLOW)
    await flush()
    expect(calls).toHaveLength(1)
    expect(onCompact).not.toHaveBeenCalled()
    expect(onError).toHaveBeenCalledWith(OVERFLOW)
    expect(loop.busy).toBe(false)
  })

  it('ends the run when Stop lands during the forced compaction', async () => {
    const { transport, calls } = controlledTransport()
    const onError = vi.fn()
    const onDone = vi.fn()
    const loop = new AgentLoop({ transport, skill, events: { onError, onDone } })
    await seedTwoRuns(loop, calls)
    onDone.mockClear()
    loop.run('Third question')
    await flush()
    const refused = calls.length
    calls.at(-1)!.callbacks.onError(OVERFLOW)
    await flush()
    const summary = calls.at(-1)!
    expect(isSummaryRequest(summary.request)).toBe(true)

    loop.cancel()
    expect(summary.cancel).toHaveBeenCalled()
    await flush()

    expect(calls).toHaveLength(refused + 1) // no retry after Stop
    expect(onError).not.toHaveBeenCalled()
    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ cancelled: true }))
    expect(loop.busy).toBe(false)
    // the unanswered question does not stay in history
    expect(loop.messages.at(-1)).not.toMatchObject({ role: 'user', text: 'Third question' })
  })
})
