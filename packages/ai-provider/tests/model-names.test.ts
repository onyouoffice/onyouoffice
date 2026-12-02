import { describe, expect, it } from 'vitest'
import { modelDisplayName, modelDisplayNames } from '../src/model-names'
import { defaultAiSettings, resolveAiSettings } from '../src/providers'
import { localEndpointKind } from '../src/local-presets'

describe('modelDisplayName', () => {
  it('names Claude ids with family and version', () => {
    expect(modelDisplayName('claude-sonnet-5-5')).toBe('Claude Sonnet 5.5')
    expect(modelDisplayName('claude-opus-5-5')).toBe('Claude Opus 5.5')
    expect(modelDisplayName('claude-haiku-5-5')).toBe('Claude Haiku 5.5')
    expect(modelDisplayName('claude-fable-5-2')).toBe('Claude Fable 5.2')
    expect(modelDisplayName('claude-sonnet-5')).toBe('Claude Sonnet 5')
    expect(modelDisplayName('anthropic/claude-opus-5.5')).toBe('Claude Opus 5.5')
  })

  it('names GPT ids in OpenAI spelling', () => {
    expect(modelDisplayName('gpt-6.1-terra')).toBe('GPT-6.1 Terra')
    expect(modelDisplayName('gpt-6-astra')).toBe('GPT-6 Astra')
    expect(modelDisplayName('gpt-5.5')).toBe('GPT-5.5')
    expect(modelDisplayName('gpt-5.4-mini')).toBe('GPT-5.4 mini')
    expect(modelDisplayName('gpt-5.1-codex-max')).toBe('GPT-5.1-Codex-Max')
    expect(modelDisplayName('openai/gpt-6-sol')).toBe('GPT-6 Sol')
  })

  it('keeps unknown, dated and suffixed ids readable', () => {
    expect(modelDisplayName('gemini-3.8-flash')).toBe('gemini-3.8-flash')
    expect(modelDisplayName('claude-sonnet-4-5-20250929')).toBe('claude-sonnet-4-5-20250929')
    expect(modelDisplayName('sonnet')).toBe('sonnet')
    expect(modelDisplayName('minimax/minimax-m3.1-flash:free')).toBe(
      'minimax/minimax-m3.1-flash:free',
    )
    expect(modelDisplayName('gpt-5.5-2026-04-23')).toBe('gpt-5.5-2026-04-23')
    expect(modelDisplayName('gpt-5.4-mini-tts')).toBe('gpt-5.4-mini-tts')
    expect(modelDisplayName('openrouter/auto')).toBe('Auto (best available)')
    expect(modelDisplayName('openrouter/auto', 'Automatisch')).toBe('Automatisch')
  })
})

describe('modelDisplayNames', () => {
  it('keeps raw ids where two rows would read the same', () => {
    expect(modelDisplayNames(['openai/gpt-6-sol', 'azure/gpt-6-sol', 'gpt-6-luna'])).toEqual([
      'openai/gpt-6-sol',
      'azure/gpt-6-sol',
      'GPT-6 Luna',
    ])
  })
})

describe('Claude plan alias migration', () => {
  it.each([
    ['sonnet', 'claude-sonnet-5-5'],
    ['opus', 'claude-opus-5-5'],
    ['haiku', 'claude-haiku-5-5'],
    ['claude-fable-5-2', 'claude-fable-5-2'],
  ])('rewrites a saved %s to %s on load', (saved, exact) => {
    const resolved = resolveAiSettings(
      { provider: 'claude-plan', providers: { 'claude-plan': { apiKey: '', model: saved } } },
      defaultAiSettings(),
    )
    expect(resolved.providers['claude-plan']?.model).toBe(exact)
  })
})

describe('localEndpointKind', () => {
  it('recognizes the two loopback presets only', () => {
    expect(localEndpointKind('http://127.0.0.1:11434/v1')).toBe('ollama')
    expect(localEndpointKind('http://127.0.0.1:1234/v1/')).toBe('lmstudio')
    expect(localEndpointKind('https://example.com/v1')).toBeUndefined()
    expect(localEndpointKind(undefined)).toBeUndefined()
  })
})
