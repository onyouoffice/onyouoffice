import { describe, expect, it } from 'vitest'
import { AI_PROVIDERS, defaultAiSettings } from '@genoffice/ai-provider'
import {
  aiModelPickerGroups,
  aiModelPickerSelection,
  withAiModelSelection,
  withModelEffort,
} from '../src/ai-model-picker-options'

const anthropicModels = AI_PROVIDERS.find((m) => m.id === 'anthropic')!.models

describe('aiModelPickerGroups', () => {
  it('lists nothing while signed out with no keys', () => {
    expect(aiModelPickerGroups(defaultAiSettings(), false)).toEqual([])
  })

  it('omits the upstream provider even when an old session reports sign-in', () => {
    const ids = aiModelPickerGroups(defaultAiSettings(), true).map((g) => g.id)
    expect(ids).toEqual([])
  })

  it('adds a vendor once its key is set and puts an off-catalog model first', () => {
    const settings = defaultAiSettings()
    settings.providers.anthropic = { apiKey: 'k', model: 'claude-next' }
    const groups = aiModelPickerGroups(settings, false)
    expect(groups.map((g) => g.id)).toEqual(['anthropic'])
    expect(groups[0]!.models).toEqual(['claude-next', ...anthropicModels])
  })

  it('needs a base URL for custom endpoints', () => {
    const settings = defaultAiSettings()
    settings.providers.custom = { apiKey: '', model: 'llama', baseUrl: '' }
    expect(aiModelPickerGroups(settings, false)).toEqual([])
    settings.providers.custom = { apiKey: '', model: 'llama', baseUrl: 'http://localhost:11434/v1' }
    expect(aiModelPickerGroups(settings, false).map((g) => g.id)).toEqual(['custom'])
  })
})

describe('selection round trip', () => {
  it('switches provider and model in one write and reads back', () => {
    const settings = defaultAiSettings()
    settings.providers.anthropic = { apiKey: 'k', model: anthropicModels[0]! }
    const next = withAiModelSelection(settings, {
      provider: 'anthropic',
      model: anthropicModels[1]!,
    })
    expect(next.provider).toBe('anthropic')
    expect(next.providers.anthropic.apiKey).toBe('k')
    expect(aiModelPickerSelection(next)).toEqual({
      provider: 'anthropic',
      model: anthropicModels[1],
    })
    expect(settings.providers.anthropic.model).toBe(anthropicModels[0])
  })

  it('keeps the chosen provider while its credentials are missing', () => {
    const settings = defaultAiSettings()
    settings.provider = 'anthropic'
    expect(aiModelPickerSelection(settings).provider).toBe('anthropic')
  })
})

describe('CLI vendors', () => {
  it('lists Codex with Auto once the settings page stored a path', () => {
    const settings = defaultAiSettings()
    expect(aiModelPickerGroups(settings, false)).toEqual([])
    settings.providers.codex = { apiKey: '', model: '', cliPath: '/usr/local/bin/codex' }
    expect(aiModelPickerGroups(settings, false)).toEqual([
      { id: 'codex', label: 'ChatGPT plan', models: [''] },
    ])
  })

  it('keeps empty default entries for both plans hidden while neither is active or signed in', () => {
    const settings = defaultAiSettings()
    settings.providers.codex = { apiKey: '', model: '' }
    settings.providers.antigravity = { apiKey: '', model: '' }
    expect(aiModelPickerGroups(settings, false)).toEqual([])
    expect(
      aiModelPickerGroups(settings, false, false, {
        codex: { ready: false },
        antigravity: { ready: false, models: ['gemini-x'] },
      }),
    ).toEqual([])
  })

  it.each(['codex', 'antigravity'] as const)(
    'lists %s while it is the active provider with Auto model and no path',
    (id) => {
      const settings = defaultAiSettings()
      settings.provider = id
      settings.providers[id] = { apiKey: '', model: '', cliPath: '' }
      const groups = aiModelPickerGroups(settings, false)
      expect(groups.map((g) => g.id)).toEqual([id])
      expect(groups[0]!.models).toEqual([''])
      expect(aiModelPickerSelection(settings)).toEqual({ provider: id, model: '' })
    },
  )

  it.each(['codex', 'antigravity'] as const)(
    'hides a disconnected %s plan even when selected and restores Auto on reconnect',
    (id) => {
      const settings = defaultAiSettings()
      settings.provider = id
      settings.providers[id] = { apiKey: '', model: '', cliPath: '' }
      expect(aiModelPickerGroups(settings, false, false, { [id]: { ready: false } })).toEqual([])
      const groups = aiModelPickerGroups(settings, false, false, { [id]: { ready: true } })
      expect(groups).toMatchObject([{ id, models: [''] }])
    },
  )

  it('hides saved models and CLI paths when the plans are disconnected', () => {
    const settings = defaultAiSettings()
    settings.providers.codex = { apiKey: '', model: 'gpt-old' }
    settings.providers.antigravity = { apiKey: '', model: '', cliPath: '/usr/local/bin/agy' }
    expect(
      aiModelPickerGroups(settings, false, false, {
        codex: { ready: false },
        antigravity: { ready: false },
      }),
    ).toEqual([])
  })

  it('lists both signed-in plans with Auto first and their live models', () => {
    const settings = defaultAiSettings()
    settings.providers.codex = { apiKey: '', model: '' }
    settings.providers.antigravity = { apiKey: '', model: '' }
    const groups = aiModelPickerGroups(settings, false, false, {
      codex: { ready: true, models: ['gpt-a', 'gpt-b'] },
      antigravity: { ready: true, models: ['gemini-x', '', 'gemini-x', 'gemini-y'] },
    })
    expect(groups).toEqual([
      { id: 'codex', label: 'ChatGPT plan', models: ['', 'gpt-a', 'gpt-b'] },
      { id: 'antigravity', label: 'Google AI plan', models: ['', 'gemini-x', 'gemini-y'] },
    ])
  })

  it('keeps a stored model next to the live list without duplicates', () => {
    const settings = defaultAiSettings()
    settings.provider = 'codex'
    settings.providers.codex = { apiKey: '', model: 'gpt-old' }
    const groups = aiModelPickerGroups(settings, false, false, {
      codex: { ready: true, models: ['gpt-a', 'gpt-old'] },
    })
    expect(groups).toEqual([
      { id: 'codex', label: 'ChatGPT plan', models: ['', 'gpt-old', 'gpt-a'] },
    ])
  })

  it('lists only the plan that is ready', () => {
    const settings = defaultAiSettings()
    const groups = aiModelPickerGroups(settings, false, false, {
      codex: { ready: false, models: ['gpt-a'] },
      antigravity: { ready: true },
    })
    expect(groups).toEqual([{ id: 'antigravity', label: 'Google AI plan', models: [''] }])
  })
})

describe('custom endpoints', () => {
  const settings = () => ({
    ...defaultAiSettings(),
    customEndpoints: [
      {
        id: 'a',
        name: 'Ollama',
        baseUrl: 'http://localhost:11434/v1',
        apiKey: '',
        model: 'llama3',
      },
      {
        id: 'b',
        name: '',
        baseUrl: 'https://gw.example.com/v1',
        apiKey: 'k',
        model: 'gpt-x',
        models: ['gpt-y'],
      },
      { id: 'c', name: 'Empty', baseUrl: '', apiKey: '', model: 'm' },
    ],
    customEndpoint: 'a',
  })

  it('lists one group per configured endpoint with its cached models', () => {
    const groups = aiModelPickerGroups(settings(), false)
    expect(groups).toEqual([
      { id: 'custom', endpoint: 'a', label: 'Ollama', models: ['llama3'] },
      { id: 'custom', endpoint: 'b', label: 'gw.example.com', models: ['gpt-x', 'gpt-y'] },
    ])
  })

  it('picking a model on another endpoint activates that endpoint', () => {
    const start = { ...settings(), provider: 'custom' as const }
    expect(aiModelPickerSelection(start)).toEqual({
      provider: 'custom',
      endpoint: 'a',
      model: 'llama3',
    })
    const next = withAiModelSelection(start, { provider: 'custom', endpoint: 'b', model: 'gpt-y' })
    expect(aiModelPickerSelection(next)).toEqual({
      provider: 'custom',
      endpoint: 'b',
      model: 'gpt-y',
    })
    expect(next.providers.custom).toEqual({
      apiKey: 'k',
      model: 'gpt-y',
      baseUrl: 'https://gw.example.com/v1',
    })
    expect(next.customEndpoints!.find((e) => e.id === 'a')!.model).toBe('llama3')
  })
})

describe('withModelEffort', () => {
  it('keeps per-model choices through switching and resetting to the CLI default', () => {
    const select = (input: ReturnType<typeof defaultAiSettings>, model: string) =>
      withAiModelSelection(input, { provider: 'antigravity', model })
    const neon = withModelEffort(select(defaultAiSettings(), 'gemini-4-neon'), 'medium')
    const carbon = select(neon, 'gemini-4-carbon')
    expect(withModelEffort(carbon, 'xhigh')).toBe(carbon)
    const set = withModelEffort(carbon, 'low')
    expect(set.providers.antigravity?.thinking).toEqual({
      'gemini-4-neon': 'medium',
      'gemini-4-carbon': 'low',
    })
    const reset = withModelEffort(set, '')
    expect(reset.providers.antigravity?.thinking).toEqual({ 'gemini-4-neon': 'medium' })
    expect(neon.providers.antigravity?.thinking).toEqual({ 'gemini-4-neon': 'medium' })
    expect(
      withModelEffort(select(reset, 'gemini-4-neon'), '').providers.antigravity?.thinking,
    ).toBeUndefined()
  })

  it('updates only the selected custom endpoint and its active slot', () => {
    const config = { apiKey: '', baseUrl: 'https://example.org/v1', model: 'gpt-6-astra' }
    const settings = defaultAiSettings()
    settings.provider = 'custom'
    settings.customEndpoints = [
      { ...config, id: 'one', name: 'One' },
      { ...config, id: 'two', name: 'Two' },
    ]
    settings.customEndpoint = 'two'
    const next = withModelEffort(settings, 'medium')
    expect(next.customEndpoints?.[0]?.thinking).toBeUndefined()
    expect(next.customEndpoints?.[1]?.thinking).toEqual({ 'gpt-6-astra': 'medium' })
    expect(next.providers.custom?.thinking).toEqual({ 'gpt-6-astra': 'medium' })
  })
})
