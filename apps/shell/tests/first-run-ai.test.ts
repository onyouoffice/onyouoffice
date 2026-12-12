import { describe, expect, it, vi } from 'vitest'
import type { LocalAiServer } from '@genoffice/ai-provider/browser'
import { defaultAiSettings } from '@genoffice/ai-provider'
import {
  aiSettingsUsable,
  applyFirstRunChoice,
  detectFirstRun,
  firstRunChoices,
  planFromCatalog,
  usableLocalServers,
  type FirstRunApi,
} from '../src/renderer/src/first-run-ai'

/** a fresh install: the default provider has no key, so nothing is usable */
const fresh = defaultAiSettings()

const ollama: LocalAiServer = {
  kind: 'ollama',
  running: true,
  baseUrl: 'http://127.0.0.1:11434/v1',
  models: ['llama3.2'],
}
const lmEmpty: LocalAiServer = {
  kind: 'lmstudio',
  running: true,
  baseUrl: 'http://127.0.0.1:1234/v1',
  models: [],
}
const catalog = (defaultModel: string, models: string[] = []) => ({ defaultModel, models })

function api(over: Partial<FirstRunApi> = {}): FirstRunApi {
  return {
    getAiSettings: vi.fn(async () => fresh),
    getCodexModels: vi.fn(async () => {
      throw new Error('not signed in')
    }),
    getLocalModels: vi.fn(async () => ({ servers: [] })),
    ...over,
  }
}

describe('first-run choices', () => {
  it('starts from an unusable fresh install', () => {
    expect(aiSettingsUsable(fresh)).toBe(false)
  })

  it('offers nothing when settings already work', () => {
    expect(firstRunChoices({ usable: true, plans: [], local: [ollama] })).toEqual([])
    expect(firstRunChoices(null)).toEqual([])
  })

  it('lists plans first, then local servers', () => {
    const choices = firstRunChoices({
      usable: false,
      plans: [{ provider: 'codex', model: 'gpt-5' }],
      local: [ollama],
    })
    expect(choices.map((c) => (c.kind === 'plan' ? c.plan.provider : c.server.kind))).toEqual([
      'codex',
      'ollama',
    ])
  })

  it('takes the plan default model, else the first listed', () => {
    expect(planFromCatalog('codex', null)).toBeNull()
    expect(planFromCatalog('codex', catalog('gpt-5', ['a']))).toEqual({
      provider: 'codex',
      model: 'gpt-5',
    })
    expect(planFromCatalog('codex', catalog('', ['gpt-mini']))!.model).toBe('gpt-mini')
  })

  it('keeps only running local servers with a model', () => {
    expect(
      usableLocalServers({ servers: [ollama, lmEmpty, { ...ollama, running: false }] }),
    ).toEqual([ollama])
  })

  it('a retired provider is not usable until a choice resolves it', () => {
    const pending = { ...fresh, retiredProvider: 'claude-plan' }
    expect(aiSettingsUsable(pending)).toBe(false)
    const next = applyFirstRunChoice(pending, {
      kind: 'plan',
      plan: { provider: 'codex', model: 'gpt-5' },
    })
    expect(next.retiredProvider).toBeUndefined()
    expect(aiSettingsUsable(next)).toBe(true)
    const local = applyFirstRunChoice(pending, { kind: 'local', server: ollama })
    expect(local.retiredProvider).toBeUndefined()
  })

  it('makes the chosen plan the active provider, which is then usable', () => {
    const next = applyFirstRunChoice(fresh, {
      kind: 'plan',
      plan: { provider: 'codex', model: 'gpt-5' },
    })
    expect(next.provider).toBe('codex')
    expect(aiSettingsUsable(next, false, { codex: { ready: false } })).toBe(false)
    expect(aiSettingsUsable(next, false, { codex: { ready: true } })).toBe(true)
    expect(aiSettingsUsable(next)).toBe(true)
  })

  it('saves a local server as a custom endpoint and selects it', () => {
    const next = applyFirstRunChoice(fresh, { kind: 'local', server: ollama })
    expect(next.provider).toBe('custom')
    expect(next.customEndpoints?.[0]).toMatchObject({
      baseUrl: 'http://127.0.0.1:11434/v1',
      model: 'llama3.2',
    })
    expect(aiSettingsUsable(next)).toBe(true)
  })
})

describe('first-run detection', () => {
  it('returns null without the settings bridge', async () => {
    await expect(detectFirstRun(undefined)).resolves.toBeNull()
    await expect(detectFirstRun({})).resolves.toBeNull()
  })

  it('does not probe anything when settings already work', async () => {
    const a = api({
      getAiSettings: vi.fn(async () =>
        applyFirstRunChoice(fresh, { kind: 'plan', plan: { provider: 'codex', model: 'x' } }),
      ),
    })
    const found = await detectFirstRun(a)
    expect(found?.usable).toBe(true)
    expect(a.getCodexModels).not.toHaveBeenCalled()
    expect(a.getLocalModels).not.toHaveBeenCalled()
  })

  it('finds plans and local servers together for onboarding', async () => {
    const a = api({
      getCodexModels: vi.fn(async () => catalog('gpt-5')),
      getLocalModels: vi.fn(async () => ({ servers: [ollama, lmEmpty] })),
    })
    const found = await detectFirstRun(a, 'always', { cli: true })
    expect(found?.plans).toEqual([{ provider: 'codex', model: 'gpt-5' }])
    expect(found?.local).toEqual([ollama])
  })

  it('skips the local probe when a plan is found for the banner', async () => {
    const a = api({ getCodexModels: vi.fn(async () => catalog('gpt-5')) })
    const found = await detectFirstRun(a, 'no-plan', { cli: true })
    expect(found?.plans.map((p) => p.provider)).toEqual(['codex'])
    expect(a.getLocalModels).not.toHaveBeenCalled()

    const b = api({ getLocalModels: vi.fn(async () => ({ servers: [ollama] })) })
    expect((await detectFirstRun(b, 'no-plan'))?.local).toEqual([ollama])
  })

  it('never runs the codex program unless asked to', async () => {
    const a = api({
      getCodexModels: vi.fn(async () => catalog('gpt-5')),
      getLocalModels: vi.fn(async () => ({ servers: [ollama] })),
    })
    for (const found of [await detectFirstRun(a), await detectFirstRun(a, 'no-plan')]) {
      expect(found?.plans).toEqual([])
      expect(found?.local).toEqual([ollama])
    }
    expect(a.getCodexModels).not.toHaveBeenCalled()
  })

  it('treats failing probes as not found', async () => {
    const a = api({
      getLocalModels: vi.fn(async () => {
        throw new Error('refused')
      }),
    })
    const found = await detectFirstRun(a)
    expect(found).toMatchObject({ usable: false, plans: [], local: [] })
    expect(firstRunChoices(found)).toEqual([])
  })
})

describe('first-run probe sharing', () => {
  it('runs one CLI probe for concurrent callers', async () => {
    let resolve!: (v: { defaultModel: string; models: string[] }) => void
    const getCodexModels = vi.fn(
      () => new Promise<{ defaultModel: string; models: string[] }>((r) => (resolve = r)),
    )
    const a = api({ getCodexModels })
    const both = Promise.all([
      detectFirstRun(a, 'always', { cli: true }),
      detectFirstRun(a, 'no-plan', { cli: true }),
    ])
    await new Promise((r) => setTimeout(r, 0))
    resolve(catalog('gpt-5'))
    const [one, two] = await both
    expect(getCodexModels).toHaveBeenCalledTimes(1)
    expect(one?.plans).toEqual(two?.plans)
  })
})
