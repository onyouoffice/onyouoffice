import { describe, expect, it } from 'vitest'
import { listCustomModels } from '../src/custom-models'
import { normalizeCustomProfile } from '../src/custom-profile'
import { freeModelIds, isFreeModel, pickFreeModel } from '../src/free-models'

describe('isFreeModel', () => {
  it('reads the :free suffix or zero prompt and completion prices', () => {
    expect(isFreeModel('minimax/minimax-m3.1-flash:free')).toBe(true)
    expect(isFreeModel('x/y', { prompt: '0', completion: '0' })).toBe(true)
    expect(isFreeModel('x/y', { prompt: '0.0000000', completion: 0 })).toBe(true)
    expect(isFreeModel('x/y', { prompt: '0', completion: '0.000002' })).toBe(false)
    // openrouter/auto is priced per routed model ("-1")
    expect(isFreeModel('openrouter/auto', { prompt: '-1', completion: '-1' })).toBe(false)
    expect(isFreeModel('x/y', { prompt: '', completion: '' })).toBe(false)
    expect(isFreeModel('x/y')).toBe(false)
  })
})

describe('free flag from the OpenRouter listing', () => {
  it('marks free and tool-capable models, and the flags survive the settings round trip', async () => {
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          data: [
            {
              id: 'qwen/qwen3-coder:free',
              pricing: { prompt: '0', completion: '0' },
              supported_parameters: ['tools', 'temperature'],
              context_length: 262144,
            },
            {
              id: 'anthropic/claude-sonnet-5',
              pricing: { prompt: '0.000003', completion: '0.000015' },
              supported_parameters: ['tools'],
            },
            { id: 'z/zero-priced', pricing: { prompt: '0', completion: '0' } },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      )) as typeof fetch
    const live = await listCustomModels('https://openrouter.ai/api/v1')
    expect(live.profiles).toEqual([
      { id: 'qwen/qwen3-coder:free', contextWindow: 262144, free: true, tools: true },
      { id: 'anthropic/claude-sonnet-5', tools: true },
      { id: 'z/zero-priced', free: true },
    ])
    expect(freeModelIds(live)).toEqual(['qwen/qwen3-coder:free', 'z/zero-priced'])
    expect(pickFreeModel(live)).toBe('qwen/qwen3-coder:free')
    expect(normalizeCustomProfile({ probedProfiles: live.profiles })!.probedProfiles).toEqual(
      live.profiles,
    )
  })

  it('falls back to the suffix when the catalog says nothing (shipped offline list)', () => {
    expect(freeModelIds({ models: ['openrouter/auto', 'a/b:free', 'c/d'] })).toEqual(['a/b:free'])
    expect(pickFreeModel({ models: ['openrouter/auto', 'a/b:free'], defaultModel: '' })).toBe(
      'a/b:free',
    )
    expect(pickFreeModel({ models: ['openrouter/auto'], defaultModel: '' })).toBeUndefined()
  })

  it('prefers a free model that takes tools over a larger one that does not', () => {
    expect(
      pickFreeModel({
        models: ['big:free', 'tools:free'],
        defaultModel: '',
        profiles: [
          { id: 'big:free', free: true, tools: false, contextWindow: 1_000_000 },
          { id: 'tools:free', free: true, tools: true, contextWindow: 32_000 },
        ],
      }),
    ).toBe('tools:free')
  })
})
