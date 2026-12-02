import { afterEach, expect, it, vi } from 'vitest'
import {
  AI_MEDIA_PROVIDERS,
  AI_PROVIDERS,
  AI_SEARCH_PROVIDERS,
  cloudToolsEnabled,
  defaultAiSettings,
  getProviderAdapter,
  resolveAiSettings,
} from '@genoffice/ai-provider'
import { aiFetch } from '../../ai-provider/src/fetch'
import { fetchRemoteImage } from '@genoffice/electron-utils/remote-image'
import { gskApiKey, resolveGskEntry } from '../src/gsk'
import { loadGenofficeAuth, startGenofficeLogin } from '../src/genoffice-auth'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('keeps the upstream account and proxy disabled with inherited credentials and settings', async () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  vi.stubEnv('GSK_API_KEY', 'inherited-key')
  vi.stubEnv('GSK_CLI_PATH', '/inherited/cli')
  const defaults = defaultAiSettings()
  const settings = resolveAiSettings(
    {
      ...defaults,
      provider: 'genspark',
      gskToolsEnabled: true,
    },
    defaults,
  )

  for (const catalog of [AI_PROVIDERS, AI_MEDIA_PROVIDERS, AI_SEARCH_PROVIDERS]) {
    expect(catalog.map(({ id }) => id)).not.toContain('genspark')
  }
  expect(AI_PROVIDERS.map(({ id }) => id)).toEqual(expect.arrayContaining(['openrouter', 'codex']))
  expect(settings.provider).toBe('openrouter')
  expect(cloudToolsEnabled(settings)).toBe(false)
  expect(loadGenofficeAuth()).toBeNull()
  expect(startGenofficeLogin()).toBe(false)
  expect(gskApiKey()).toBe('')
  expect(resolveGskEntry()).toBeNull()
  expect(() => getProviderAdapter('genspark')).toThrow('Choose an AI provider')
  await expect(
    aiFetch('https://www.genspark.ai/api/llm_proxy/v1/chat/completions', {}),
  ).rejects.toThrow('Choose an AI provider')
  await expect(fetchRemoteImage('https://sspark.genspark.ai/a.png')).resolves.toBeNull()
  expect(fetch).not.toHaveBeenCalled()
})
