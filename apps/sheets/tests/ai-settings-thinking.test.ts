import { readFileSync } from 'node:fs'

import { defaultAiSettings, resolveAiSettings } from '@genoffice/ai-provider'
import { describe, expect, it } from 'vitest'

import { aiChatRequestSchema, aiSettingsInputSchema } from '../src/shared/desktop-api'

/// Docs and Slides (and the shell settings pane) store per-model thinking
/// picks in the shared ai-settings.json. Sheets reads the same file and its
/// renderer sends the settings back on every AI request and settings save.
const stored = {
  provider: 'custom',
  providers: {
    custom: {
      apiKey: 'sk-test',
      model: 'reasoner-1',
      baseUrl: 'https://api.example.test/v1',
      thinking: { 'reasoner-1': 'high' },
    },
  },
  customEndpoints: [
    {
      id: 'lab',
      name: 'Lab',
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'sk-test',
      model: 'reasoner-1',
      thinking: { 'reasoner-1': 'high' },
    },
  ],
  customEndpoint: 'lab',
}

describe('Sheets accepts the thinking picks other editors store', () => {
  it('parses the settings its own get-settings handler returns', () => {
    const settings = resolveAiSettings(stored, defaultAiSettings())
    expect(settings.providers.custom.thinking).toEqual({ 'reasoner-1': 'high' })
    const parsed = aiSettingsInputSchema.parse(settings)
    expect(parsed.providers.custom?.thinking).toEqual({ 'reasoner-1': 'high' })
    expect(parsed.customEndpoints?.[0]?.thinking).toEqual({ 'reasoner-1': 'high' })
  })

  it('lets an AI request carry them', () => {
    const settings = resolveAiSettings(stored, defaultAiSettings())
    expect(() => aiChatRequestSchema.parse({ settings, system: 's', user: 'u' })).not.toThrow()
  })

  it('still refuses unknown provider-config keys', () => {
    expect(() =>
      aiSettingsInputSchema.parse({
        provider: 'custom',
        providers: { custom: { apiKey: '', model: '', planted: '/tmp/x' } },
      }),
    ).toThrow()
  })

  it('sanitizes and merges with the file before it writes', () => {
    const main = readFileSync(new URL('../src/main/sheets-main.ts', import.meta.url), 'utf8')
    const handler = main.slice(main.indexOf('ipcMain.handle(IPC_CHANNELS.aiSetSettings'))
    const body = handler.slice(0, handler.indexOf('ipcMain.handle(', 10))
    expect(body).toContain('sanitizeAiSettings(')
    expect(body).toContain('mergeStoredAiSettings(')
  })
})
