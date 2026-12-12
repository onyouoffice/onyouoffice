import type { AiSettings } from '@genoffice/ai-provider'
import { describe, expect, it, vi } from 'vitest'
import type { HomeApi } from '../src/shared/home-api'
import {
  QUICK_MODEL,
  quickSettings,
  quickSource,
  runQuickText,
} from '../src/renderer/src/quick-text'

const model = 'openai/gpt-4.1'
const task = '요약: 이번 주 금요일까지 제출합니다.'
function settings(name = model, apiKey = 'test', baseUrl = '') {
  return {
    provider: 'openrouter',
    providers: { openrouter: { model: name, apiKey, baseUrl } },
  } as AiSettings
}

describe('standalone text routing', () => {
  it('requires consent for the current model and leaves the original settings intact', () => {
    const original = settings()
    expect(quickSettings(original, undefined, task)).toBeUndefined()
    expect(quickSettings(settings('anthropic/claude-sonnet-4'), model, task)).toBeUndefined()
    for (const text of [
      task,
      '영어로 번역： 오늘은 날씨가 맑습니다.',
      'Summarize: the quick brown fox',
    ]) {
      expect(quickSettings(original, model, text)?.providers.openrouter?.model).toBe(QUICK_MODEL)
    }
    expect(quickSource(original)).toBe(model)
    expect(quickSource(settings('google/gemini-2.5-pro'))).toBe('google/gemini-2.5-pro')
  })
  it('excludes unkeyed, mirrored, free and already lightweight endpoints', () => {
    for (const config of [
      null,
      settings(model, ' '),
      settings(model, 'test', 'https://example.org'),
      settings(QUICK_MODEL),
      settings('openai/gpt-4.1-mini'),
      settings('openai/gpt-4.1-nano'),
      settings('openai/gpt-4.1:free'),
      settings('another/model'),
    ]) {
      expect(quickSource(config)).toBeUndefined()
    }
  })
  it.each([
    '요약해줘',
    '요약: 이전 대화',
    '요약: https://example.org',
    'Translate: report.xlsx',
    '문서 생성: 업무 계획을 작성해 주세요',
    'Translate: ' + 'x'.repeat(3001),
  ])('keeps contextual or unsupported work on the normal path (%#)', (instruction) => {
    expect(quickSettings(settings(), model, instruction)).toBeUndefined()
  })
})

function start() {
  let emit!: Parameters<HomeApi['onAiStream']>[0]
  const unsubscribe = vi.fn()
  const cancel = vi.fn(async () => {})
  const send = vi.fn(async (_request: Parameters<HomeApi['aiStream']>[0]) => {})
  const progress = vi.fn()
  const usage = vi.fn()
  const controller = new AbortController()
  const result = runQuickText(
    {
      onAiStream(listener) {
        emit = listener
        return unsubscribe
      },
      aiStream: send,
      aiStreamCancel: cancel,
    },
    settings(QUICK_MODEL),
    task,
    controller.signal,
    progress,
    'failed',
    'turn',
    usage,
  )
  const request = send.mock.calls[0]![0]
  return {
    emit,
    request,
    requestId: request.requestId,
    result,
    progress,
    controller,
    cancel,
    unsubscribe,
    usage,
  }
}

describe('lightweight streaming', () => {
  it('sends only the task, streams cumulative text and attributes usage', async () => {
    const { request, requestId, emit, result, progress, usage, unsubscribe } = start()
    expect(request).toMatchObject({
      turnId: 'turn',
      maxTokens: 2048,
      tools: [],
      messages: [{ role: 'user', text: task }],
    })
    emit({ requestId: 'other', type: 'delta', text: 'ignored' })
    emit({ requestId, type: 'delta', text: 'A' })
    emit({ requestId, type: 'delta', text: 'B' })
    emit({ requestId, type: 'usage', usage: { outputTokens: 2 } })
    emit({ requestId, type: 'done' })
    expect(await result).toEqual({ status: 'complete', text: 'AB' })
    expect(progress.mock.calls).toEqual([['A'], ['AB']])
    expect(usage).toHaveBeenCalledWith({ outputTokens: 2 })
    expect(unsubscribe).toHaveBeenCalledOnce()
  })
  it('cancels the active request and preserves the partial reply', async () => {
    const { requestId, emit, result, controller, cancel } = start()
    emit({ requestId, type: 'delta', text: 'A' })
    controller.abort()
    expect(await result).toMatchObject({ status: 'partial', text: 'A', reason: 'stopped' })
    expect(cancel).toHaveBeenCalledWith(requestId)
  })
  it('does not mark a truncated response as complete', async () => {
    const { requestId, emit, result } = start()
    emit({ requestId, type: 'delta', text: 'A' })
    emit({ requestId, type: 'done', stopReason: 'max_tokens' })
    expect(await result).toMatchObject({ status: 'partial', reason: 'max_tokens' })
  })
})
