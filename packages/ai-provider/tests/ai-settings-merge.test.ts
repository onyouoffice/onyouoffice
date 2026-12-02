import { describe, expect, it } from 'vitest'

import { mergeStoredAiSettings, sanitizeAiSettings } from '../src/ai-settings-guard'
import type { AiSettings } from '../src/types'

/// ai-settings.json is shared by every editor and by the backend; each
/// editor's ai:set-settings persists its renderer copy. Fields that copy does
/// not model must survive the write.
const onDisk = {
  provider: 'custom',
  providers: {
    custom: {
      apiKey: 'sk-disk',
      model: 'gpt-x',
      thinking: { 'gpt-x': 'high' },
      // written by a newer build: not modelled here
      routingHint: 'eu',
    },
    // a provider this build does not ship
    futurecloud: { apiKey: 'fc-key', model: 'fc-1' },
  },
  customEndpoints: [
    {
      id: 'lab',
      name: 'Lab',
      baseUrl: 'http://127.0.0.1:8080/v1',
      apiKey: '',
      model: 'm',
      pinnedOrder: 3,
    },
  ],
  customEndpoint: 'lab',
  // backend-only bookkeeping
  lastModelProbe: 1_764_288_000_000,
}

const incoming = (overrides: Partial<AiSettings> = {}): AiSettings =>
  sanitizeAiSettings({
    provider: 'custom',
    providers: { custom: { apiKey: 'sk-new', model: 'gpt-x' } },
    customEndpoints: [
      {
        id: 'lab',
        name: 'Lab renamed',
        baseUrl: 'http://127.0.0.1:8080/v1',
        apiKey: '',
        model: 'm',
      },
    ],
    customEndpoint: 'lab',
    ...overrides,
  })!

describe('mergeStoredAiSettings', () => {
  it('drops nothing another writer stored that this payload does not model', () => {
    // what every editor wrote until now: the sanitized renderer copy alone
    expect(incoming()).not.toHaveProperty('lastModelProbe')
    const merged = mergeStoredAiSettings(onDisk, incoming()) as unknown as typeof onDisk
    expect(merged.lastModelProbe).toBe(1_764_288_000_000)
    expect(merged.providers.custom.routingHint).toBe('eu')
    expect(merged.providers.futurecloud).toEqual({ apiKey: 'fc-key', model: 'fc-1' })
    expect(merged.customEndpoints[0]?.pinnedOrder).toBe(3)
  })

  it('lets the payload decide every field it models, absence included', () => {
    const merged = mergeStoredAiSettings(onDisk, incoming())
    expect(merged.providers.custom.apiKey).toBe('sk-new')
    // the settings pane clears a pick by leaving `thinking` out
    expect(merged.providers.custom.thinking).toBeUndefined()
    expect(merged.customEndpoints?.[0]?.name).toBe('Lab renamed')
  })

  it('keeps a removed endpoint removed', () => {
    const merged = mergeStoredAiSettings(onDisk, incoming({ customEndpoints: [] }))
    expect(merged.customEndpoints).toBeUndefined()
    expect(merged.customEndpoint).toBeUndefined()
  })

  it('never carries unknown keys from the payload itself', () => {
    const merged = mergeStoredAiSettings(
      {},
      sanitizeAiSettings({
        provider: 'custom',
        providers: { custom: { apiKey: '', model: '', cliPathOverride: '/tmp/x' } },
        injected: true,
      })!,
    )
    expect(merged).not.toHaveProperty('injected')
    expect(merged.providers.custom).not.toHaveProperty('cliPathOverride')
  })

  it('treats a missing or unreadable file as empty', () => {
    expect(mergeStoredAiSettings(null, incoming())).toEqual(incoming())
    expect(mergeStoredAiSettings('garbage', incoming())).toEqual(incoming())
  })
})
