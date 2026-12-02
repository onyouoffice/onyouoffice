import { describe, expect, it } from 'vitest'
import type { AiSettings } from '@genoffice/ai-provider'
import { resolveCustomEndpoints } from '@genoffice/ai-provider/browser'
import { selectedContextWindow } from '../src/renderer/src/ask-chat/context-window'

function settingsWith(provider: string, endpoint?: Record<string, unknown>): AiSettings {
  return resolveCustomEndpoints({
    provider,
    providers: {
      anthropic: { apiKey: 'test-key', model: 'claude-sonnet-4-5' },
    },
    ...(endpoint ? { customEndpoints: [endpoint], customEndpoint: 'local' } : {}),
  } as unknown as AiSettings)
}

describe('selectedContextWindow', () => {
  it("reads the active custom endpoint's probed context window", () => {
    const settings = settingsWith('custom', {
      id: 'local',
      name: 'Local',
      baseUrl: 'http://127.0.0.1:11434/v1',
      apiKey: '',
      model: 'qwen3:8b',
      probedProfiles: [{ id: 'qwen3:8b', contextWindow: 32768 }],
    })
    expect(selectedContextWindow(settings)).toBe(32768)
  })

  it('prefers the model the user declared over the probe', () => {
    const settings = settingsWith('custom', {
      id: 'local',
      name: 'Local',
      baseUrl: 'http://127.0.0.1:11434/v1',
      apiKey: '',
      model: 'qwen3:8b',
      modelProfiles: [{ id: 'qwen3:8b', contextWindow: 8192 }],
      probedProfiles: [{ id: 'qwen3:8b', contextWindow: 32768 }],
    })
    expect(selectedContextWindow(settings)).toBe(8192)
  })

  it('is unknown for a built-in provider and for no settings', () => {
    expect(selectedContextWindow(settingsWith('anthropic'))).toBeUndefined()
    expect(selectedContextWindow(null)).toBeUndefined()
  })
})
