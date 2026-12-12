import { describe, expect, it } from 'vitest'
import { modelDisplayName, modelDisplayNames } from '../src/model-names'
import {
  defaultAiSettings,
  providerSelectionNeeded,
  resolveAiSettings,
  withProviderPicked,
} from '../src/providers'
import { localEndpointKind } from '../src/local-presets'
import { mergeStoredAiSettings, sanitizeAiSettings } from '../src/ai-settings-guard'
import type { AiSettings } from '../src/types'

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

describe('a removed Claude plan selection', () => {
  const legacy = {
    provider: 'claude-plan',
    providers: {
      'claude-plan': { apiKey: '', model: 'sonnet', cliPath: '/usr/local/bin/claude' },
      anthropic: { apiKey: 'sk-ant-test', model: 'claude-sonnet-5-5' },
      openrouter: { apiKey: 'sk-or-test', model: 'openrouter/auto' },
    },
  }

  /** what an `ai:set-settings` write puts on disk: sanitized, merged over the file */
  const saved = (file: unknown, settings: AiSettings): unknown =>
    JSON.parse(JSON.stringify(mergeStoredAiSettings(file, sanitizeAiSettings(settings)!)))

  it('drops the retired config and waits for the user to pick a provider', () => {
    const resolved = resolveAiSettings(legacy, defaultAiSettings())
    expect(Object.keys(resolved.providers)).not.toContain('claude-plan')
    expect(resolved.providers.anthropic).toMatchObject({ apiKey: 'sk-ant-test' })
    // the configured OpenRouter key is not silently used in its place
    expect(resolved.retiredProvider).toBe('claude-plan')
    expect(providerSelectionNeeded(resolved)).toBe(true)
  })

  it('keeps waiting through an unrelated settings write', () => {
    const resolved = resolveAiSettings(legacy, defaultAiSettings())
    // e.g. the output-token cap changed in Settings, provider untouched
    const file = saved(legacy, { ...resolved, maxOutputTokens: 9_000 })
    const reread = resolveAiSettings(file, defaultAiSettings())
    expect(providerSelectionNeeded(reread)).toBe(true)
    expect(providerSelectionNeeded(sanitizeAiSettings(reread))).toBe(true)
  })

  it('sends again once the user picks a provider, even the placeholder one', () => {
    const resolved = resolveAiSettings(legacy, defaultAiSettings())
    const picked = { ...withProviderPicked(resolved), provider: resolved.provider }
    expect(providerSelectionNeeded(picked)).toBe(false)
    const reread = resolveAiSettings(saved(legacy, picked), defaultAiSettings())
    expect(providerSelectionNeeded(reread)).toBe(false)
    expect(reread.provider).toBe(resolved.provider)
  })

  it('treats an id no build knows the same way', () => {
    const resolved = resolveAiSettings({ provider: 'nope', providers: {} }, defaultAiSettings())
    expect(resolved.provider).toBe(defaultAiSettings().provider)
    expect(resolved.retiredProvider).toBe('nope')
  })

  it('leaves a runnable selection alone', () => {
    const resolved = resolveAiSettings(
      { provider: 'anthropic', providers: legacy.providers },
      defaultAiSettings(),
    )
    expect(resolved.provider).toBe('anthropic')
    expect(providerSelectionNeeded(resolved)).toBe(false)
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
