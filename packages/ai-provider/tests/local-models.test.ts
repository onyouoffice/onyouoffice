import { describe, expect, it } from 'vitest'
import {
  detectLocalModels,
  parseLmStudioModels,
  parseOllamaShow,
  parseOllamaTags,
  probeOllama,
} from '../src/local-models'
import { LOCAL_AI_SERVERS, withLocalAiEndpoint } from '../src/local-presets'
import { defaultAiSettings } from '../src/providers'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

describe('parseOllamaTags', () => {
  it('reads model ids, sorted and de-duplicated', () => {
    expect(
      parseOllamaTags({
        models: [
          { name: 'qwen3:8b', model: 'qwen3:8b', size: 1, digest: 'a', details: {} },
          { name: 'llama3.2:latest', model: 'llama3.2:latest' },
          { name: 'qwen3:8b', model: 'qwen3:8b' },
          { name: 'old-only-name' },
          { model: '' },
          'junk',
        ],
      }),
    ).toEqual(['llama3.2:latest', 'old-only-name', 'qwen3:8b'])
  })
  it('returns nothing for an unexpected shape', () => {
    expect(parseOllamaTags({ models: 'x' })).toEqual([])
    expect(parseOllamaTags(null)).toEqual([])
  })
})

describe('parseOllamaShow', () => {
  it('reads capabilities and the architecture context length', () => {
    expect(
      parseOllamaShow('qwen3:8b', {
        capabilities: ['completion', 'tools', 'thinking'],
        model_info: { 'general.architecture': 'qwen3', 'qwen3.context_length': 40960 },
      }),
    ).toEqual({ id: 'qwen3:8b', chat: true, tools: true, vision: false, contextWindow: 40960 })
  })
  it('leaves the flags unknown on servers without capabilities', () => {
    expect(parseOllamaShow('m', { model_info: {} })).toEqual({ id: 'm' })
  })
})

describe('parseLmStudioModels', () => {
  it('reads the REST v1 shape and drops embedding models', () => {
    const out = parseLmStudioModels({
      models: [
        {
          type: 'embedding',
          key: 'text-embedding-nomic',
          display_name: 'Nomic',
          loaded_instances: [],
          max_context_length: 2048,
        },
        {
          type: 'llm',
          key: 'google/gemma-3-12b',
          display_name: 'Gemma 3 12B',
          loaded_instances: [],
          max_context_length: 131072,
          capabilities: { vision: true, trained_for_tool_use: false },
        },
        {
          type: 'llm',
          key: 'qwen/qwen3-8b',
          display_name: 'Qwen3 8B',
          loaded_instances: [{ config: { context_length: 8192 } }],
          max_context_length: 40960,
          capabilities: { vision: false, trained_for_tool_use: true },
        },
      ],
    })
    // tool-trained first; a loaded instance's context wins over the maximum
    expect(out).toEqual([
      { id: 'qwen/qwen3-8b', name: 'Qwen3 8B', tools: true, vision: false, contextWindow: 8192 },
      {
        id: 'google/gemma-3-12b',
        name: 'Gemma 3 12B',
        tools: false,
        vision: true,
        contextWindow: 131072,
      },
    ])
  })
  it('reads the older v0 shape', () => {
    expect(
      parseLmStudioModels({
        data: [
          { id: 'llava', type: 'vlm', max_context_length: 4096 },
          { id: 'emb', type: 'embeddings' },
        ],
      }),
    ).toEqual([{ id: 'llava', vision: true, contextWindow: 4096 }])
  })
})

describe('probe', () => {
  it('contacts only the fixed loopback origins, refusing redirects', async () => {
    const seen: { url: string; redirect?: RequestRedirect }[] = []
    const fake = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      seen.push({ url, ...(init?.redirect ? { redirect: init.redirect } : {}) })
      if (url.endsWith('/api/tags')) {
        return json({ models: [{ model: 'qwen3:8b' }, { model: 'gemma2:2b' }, { model: 'nomic' }] })
      }
      if (url.endsWith('/api/show')) {
        const model = JSON.parse(String(init?.body)).model as string
        if (model === 'qwen3:8b') return json({ capabilities: ['completion', 'tools'] })
        if (model === 'gemma2:2b') return json({ capabilities: ['completion'] })
        return json({ capabilities: ['embedding'] })
      }
      throw new TypeError('fetch failed') // LM Studio not running
    }) as typeof fetch
    const { servers } = await detectLocalModels(fake)
    for (const s of seen) {
      expect(
        s.url.startsWith(LOCAL_AI_SERVERS.ollama.origin) ||
          s.url.startsWith(LOCAL_AI_SERVERS.lmstudio.origin),
      ).toBe(true)
      expect(s.redirect).toBe('error')
    }
    // gemma2 cannot call tools and nomic cannot chat: both dropped
    expect(servers).toEqual([
      {
        kind: 'ollama',
        running: true,
        baseUrl: 'http://127.0.0.1:11434/v1',
        models: ['qwen3:8b'],
        profiles: [{ id: 'qwen3:8b', vision: false }],
      },
      { kind: 'lmstudio', running: false, baseUrl: 'http://127.0.0.1:1234/v1', models: [] },
    ])
  })

  it('keeps a model whose capabilities could not be read', async () => {
    const fake = (async (input: RequestInfo | URL) =>
      String(input).endsWith('/api/tags')
        ? json({ models: [{ model: 'm' }] })
        : json({}, 500)) as typeof fetch
    expect((await probeOllama(fake)).models).toEqual(['m'])
  })

  it('reports a non-JSON answer as not running', async () => {
    const fake = (async () => new Response('<html>', { status: 200 })) as typeof fetch
    expect((await probeOllama(fake)).running).toBe(false)
  })
})

describe('withLocalAiEndpoint', () => {
  it('saves the server as a selected custom endpoint and reuses it on the next click', () => {
    const server = {
      kind: 'ollama' as const,
      models: ['qwen3:8b', 'llama3.2'],
      profiles: [{ id: 'qwen3:8b', contextWindow: 40960 }],
    }
    const once = withLocalAiEndpoint(defaultAiSettings(), server, 'qwen3:8b')
    expect(once.provider).toBe('custom')
    expect(once.customEndpoints).toHaveLength(1)
    expect(once.providers.custom).toMatchObject({
      baseUrl: 'http://127.0.0.1:11434/v1',
      apiKey: 'ollama',
      model: 'qwen3:8b',
    })
    const twice = withLocalAiEndpoint(once, server, 'llama3.2')
    expect(twice.customEndpoints).toHaveLength(1)
    expect(twice.providers.custom?.model).toBe('llama3.2')
    expect(twice.customEndpoints?.[0]?.name).toBe('Ollama')
  })
})

describe('local preset through the save guard', () => {
  it('survives sanitizeAiSettings with its address, placeholder key, model and timeout', async () => {
    const { sanitizeAiSettings } = await import('../src/ai-settings-guard')
    const next = withLocalAiEndpoint(
      defaultAiSettings(),
      {
        kind: 'lmstudio',
        models: ['qwen/qwen3-8b'],
        profiles: [{ id: 'qwen/qwen3-8b', contextWindow: 8192 }],
      },
      'qwen/qwen3-8b',
    )
    const saved = sanitizeAiSettings(next)
    expect(saved).not.toBeNull()
    expect(saved!.provider).toBe('custom')
    expect(saved!.customEndpoints?.[0]).toMatchObject({
      name: 'LM Studio',
      baseUrl: 'http://127.0.0.1:1234/v1',
      apiKey: 'lm-studio',
      model: 'qwen/qwen3-8b',
      idleTimeoutMs: 300_000,
    })
  })
})
