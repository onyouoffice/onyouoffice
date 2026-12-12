// The card's main-process steps with every process, resolver and browser
// call faked: no sign-in runs and no real home or credential store is touched.
import { describe, expect, it, vi } from 'vitest'
import {
  ANTIGRAVITY_INSTALL_URL,
  CODEX_INSTALL_URL,
  createSubscriptionService,
  signInUrl,
  type ConnectJob,
  type SubscriptionServiceDeps,
} from '../../src/main/ai-subscription/subscription-service'

const SCRUBBED = { PATH: '/scrubbed', HOME: '/home/fake' }

function service(overrides: Partial<SubscriptionServiceDeps> = {}) {
  const deps = {
    stored: vi.fn(() => ({})),
    openExternal: vi.fn(async () => undefined),
    resolveCli: vi.fn(async (): Promise<string> => {
      throw new Error('not found')
    }),
    run: vi.fn(async () => ({ code: 0, output: '' })),
    env: vi.fn(() => ({ ...SCRUBBED })),
    codexAccount: vi.fn(async () => ({})),
    codexLogin: vi.fn(async () => true),
    codexDefaultModel: vi.fn(async () => 'gpt-test'),
    chat: vi.fn(async () => ({ ok: true as const, content: 'OK' })),
    signInChanged: vi.fn(),
    ...overrides,
  }
  return { deps, svc: createSubscriptionService(deps) }
}

function job(): ConnectJob & { stages: string[]; urls: string[] } {
  const stages: string[] = []
  const urls: string[] = []
  return {
    signal: new AbortController().signal,
    stage: (stage) => stages.push(stage),
    browserUrl: (url) => urls.push(url),
    stages,
    urls,
  }
}

describe('Codex', () => {
  it('opens the official page when Codex is missing and installs nothing', async () => {
    const { deps, svc } = service()
    await expect(svc.connect('codex', job())).resolves.toEqual({ ok: false, code: 'missing' })
    expect(deps.openExternal).toHaveBeenCalledExactlyOnceWith(CODEX_INSTALL_URL)
    expect(deps.run).not.toHaveBeenCalled()
  })

  it('opens only an OpenAI sign-in URL from the app-server login', async () => {
    const codexLogin = vi.fn(
      async (_cli: string, _signal: AbortSignal, open: (url: string) => Promise<void>) => {
        await open('https://auth.openai.com/oauth/authorize?client_id=x')
        return true
      },
    )
    const { deps, svc } = service({
      resolveCli: vi.fn(async () => '/fake/codex'),
      codexLogin,
    })
    const connect = job()
    await expect(svc.connect('codex', connect)).resolves.toEqual({ ok: true })
    expect(connect.stages).toEqual(['browser'])
    expect(deps.signInChanged).toHaveBeenCalledWith('codex')
    expect(deps.openExternal).toHaveBeenCalledWith(
      'https://auth.openai.com/oauth/authorize?client_id=x',
    )
    expect(connect.urls).toHaveLength(1)

    codexLogin.mockImplementationOnce(async (_cli, _signal, open) => {
      await open('https://example.test/oauth/authorize')
      return true
    })
    await expect(svc.connect('codex', job())).rejects.toThrow('Unexpected sign-in URL')
  })

  it('reads plan details through account/read once signed in', async () => {
    const { svc } = service({
      resolveCli: vi.fn(async () => '/fake/codex'),
      run: vi.fn(async () => ({ code: 0, output: 'Logged in using ChatGPT' })),
      codexAccount: vi.fn(async () => ({ type: 'chatgpt', planType: 'pro' })),
    })
    await expect(svc.status('codex', new AbortController().signal)).resolves.toEqual({
      state: 'connected',
      plan: 'ChatGPT Pro',
    })
  })
})

describe('status, sign-in, sign-out and test', () => {
  it('uses the stored path override and the provider environment', async () => {
    const { deps, svc } = service({
      stored: vi.fn(() => ({ cliPath: '/custom/codex' })),
      resolveCli: vi.fn(async (_provider, cliPath) => cliPath ?? '/auto/codex'),
      run: vi.fn(async () => ({ code: 1, output: 'Not logged in' })),
    })
    await expect(svc.status('codex', new AbortController().signal)).resolves.toEqual({
      state: 'signed-out',
    })
    expect(deps.resolveCli).toHaveBeenCalledWith('codex', '/custom/codex')
    expect(deps.env).toHaveBeenCalledWith('codex', '/custom/codex')
    expect(deps.run).toHaveBeenCalledWith(
      '/custom/codex',
      ['login', 'status'],
      expect.any(AbortSignal),
      { env: SCRUBBED },
    )
  })

  it('reports missing without running anything', async () => {
    const { deps, svc } = service()
    await expect(svc.status('codex', new AbortController().signal)).resolves.toEqual({
      state: 'missing',
    })
    expect(deps.run).not.toHaveBeenCalled()
  })

  it('signs out with the tool’s own command and clears pooled processes', async () => {
    const { deps, svc } = service({ resolveCli: vi.fn(async (provider) => `/fake/${provider}`) })
    await svc.logout('codex', new AbortController().signal)
    expect(vi.mocked(deps.run).mock.calls.map(([file, args]) => [file, args])).toEqual([
      ['/fake/codex', ['logout']],
    ])
    expect(deps.signInChanged).toHaveBeenCalledExactlyOnceWith('codex')
  })

  it('tests through the provider with the resolved binary and the account default model', async () => {
    const { deps, svc } = service({ resolveCli: vi.fn(async () => '/fake/codex') })
    await expect(svc.test('codex', new AbortController().signal)).resolves.toEqual({ ok: true })
    expect(deps.chat).toHaveBeenCalledWith(
      'codex',
      { apiKey: '', model: 'gpt-test', cliPath: '/fake/codex' },
      expect.any(String),
      'ping',
      expect.any(AbortSignal),
    )
  })
})

describe('sign-in URL allow-list', () => {
  it.each([
    ['codex', 'https://auth.openai.com/oauth/authorize?a=b', true],
    ['codex', 'https://chatgpt.com/oauth/authorize', true],
    ['codex', 'http://auth.openai.com/oauth/authorize', false],
    ['codex', 'https://auth.openai.com:8443/oauth/authorize', false],
    ['codex', 'https://user@auth.openai.com/oauth/authorize', false],
    ['codex', 'https://auth.openai.com/login', false],
    ['codex', 'https://claude.ai/oauth/authorize', false],
    ['codex', 'https://auth.openai.com.evil.test/oauth/authorize', false],
    ['codex', 'https://accounts.google.com/o/oauth2/v2/auth', false],
    ['antigravity', 'https://accounts.google.com/o/oauth2/v2/auth?client_id=x', true],
    ['antigravity', 'https://accounts.google.com/signin', true],
    ['antigravity', 'http://accounts.google.com/o/oauth2/v2/auth', false],
    ['antigravity', 'https://accounts.google.com.evil.test/o/oauth2/v2/auth', false],
    ['antigravity', 'https://auth.openai.com/oauth/authorize', false],
    ['antigravity', 'https://antigravity.google/', false],
    ['antigravity', 'https://accounts.google.com:443/o/oauth2/v2/auth', false],
    ['codex', 'https://auth.openai.com:443/oauth/authorize', false],
    ['antigravity', 'https://user:pw@accounts.google.com/o/oauth2/v2/auth', false],
    ['antigravity', 'https://accounts.google.com?next=/x', true],
    ['antigravity', 'https:\\\\accounts.google.com/o/oauth2/v2/auth', false],
  ] as const)('%s %s → %s', (provider, url, allowed) => {
    expect(signInUrl(url, provider) !== undefined).toBe(allowed)
  })
})

describe('Google AI plan (Antigravity)', () => {
  const READY = {
    state: 'ready' as const,
    billing: 'subscription' as const,
    tier: 'g1-pro-tier',
    models: [
      { id: 'model-alpha', name: 'Model Alpha' },
      { id: 'model-beta', name: 'Model Beta' },
    ],
    currentModelId: 'model-beta',
    efforts: [],
    supportsLogout: true,
  }

  it('maps the probe to the card state with the plan tier and live models', async () => {
    const agyProbe = vi.fn(async () => READY)
    const { svc } = service({
      resolveCli: vi.fn(async () => '/fake/agy'),
      agyProbe,
      clientVersion: '9.9.9',
    })
    await expect(svc.status('antigravity', new AbortController().signal)).resolves.toEqual({
      state: 'connected',
      plan: 'g1-pro-tier',
      models: ['model-alpha', 'model-beta'],
      defaultModel: 'model-beta',
    })
    expect(agyProbe).toHaveBeenCalledWith('/fake/agy', '9.9.9')
    for (const [state, expected] of [
      ['cli-missing', 'missing'],
      ['cli-outdated', 'missing'],
      ['metered', 'metered'],
      ['signed-out', 'signed-out'],
      ['error', 'error'],
    ] as const) {
      agyProbe.mockResolvedValueOnce({ ...READY, state })
      await expect(svc.status('antigravity', new AbortController().signal)).resolves.toEqual({
        state: expected,
      })
    }
  })

  it('opens the official download page when agy is missing or outdated', async () => {
    const agyLogin = vi.fn(async () => undefined)
    const { deps, svc } = service({
      agyLocate: vi.fn(async () => {
        throw new Error('agy 1.0.0 is older than the supported 1.5.0')
      }),
      agyLogin,
    })
    await expect(svc.connect('antigravity', job())).resolves.toEqual({
      ok: false,
      code: 'missing',
    })
    expect(deps.openExternal).toHaveBeenCalledExactlyOnceWith(ANTIGRAVITY_INSTALL_URL)
    expect(agyLogin).not.toHaveBeenCalled()
  })

  it('signs in through agy and reports failure and cancellation', async () => {
    const agyLogin = vi.fn(async () => undefined)
    const { deps, svc } = service({ agyLocate: vi.fn(async () => '/fake/agy'), agyLogin })
    const connect = job()
    await expect(svc.connect('antigravity', connect)).resolves.toEqual({ ok: true })
    expect(connect.stages).toEqual(['browser'])
    expect(agyLogin).toHaveBeenCalledWith('/fake/agy', expect.any(AbortSignal))
    expect(deps.signInChanged).toHaveBeenCalledWith('antigravity')
    expect(deps.openExternal).not.toHaveBeenCalled()

    agyLogin.mockRejectedValueOnce(new Error('exited with code 1'))
    await expect(svc.connect('antigravity', job())).resolves.toEqual({
      ok: false,
      code: 'sign-in-failed',
    })

    const controller = new AbortController()
    agyLogin.mockImplementationOnce(async () => {
      controller.abort()
      throw new Error('cancelled')
    })
    await expect(
      svc.connect('antigravity', { ...job(), signal: controller.signal }),
    ).resolves.toEqual({ ok: false, code: 'cancelled' })
  })

  it('signs out through ACP logout', async () => {
    const agyLogout = vi.fn(async () => undefined)
    const { deps, svc } = service({
      resolveCli: vi.fn(async () => '/fake/agy'),
      agyLogout,
      clientVersion: '9.9.9',
    })
    await expect(svc.logout('antigravity', new AbortController().signal)).resolves.toEqual({
      ok: true,
    })
    expect(agyLogout).toHaveBeenCalledWith('/fake/agy', '9.9.9')
    expect(deps.run).not.toHaveBeenCalled()
    expect(deps.signInChanged).toHaveBeenCalledExactlyOnceWith('antigravity')
    agyLogout.mockRejectedValueOnce(new Error('boom'))
    await expect(svc.logout('antigravity', new AbortController().signal)).resolves.toEqual({
      ok: false,
      code: 'failed',
    })
  })

  it('tests with one interactive step marked by a subscription-test session id', async () => {
    const stream = vi.fn(async (_p, _c, _s, _u, cb: { onDelta: (t: string) => void }) => {
      cb.onDelta('OK')
    })
    const { deps, svc } = service({
      resolveCli: vi.fn(async () => '/fake/agy'),
      stored: vi.fn(() => ({ model: 'model-beta' })),
      stream,
    })
    await expect(svc.test('antigravity', new AbortController().signal)).resolves.toEqual({
      ok: true,
    })
    expect(deps.chat).not.toHaveBeenCalled()
    expect(stream).toHaveBeenCalledWith(
      'antigravity',
      { apiKey: '', model: 'model-beta', cliPath: '/fake/agy' },
      expect.any(String),
      'ping',
      expect.objectContaining({ sessionId: expect.stringMatching(/^subscription-test-/) }),
    )
    stream.mockImplementationOnce(async () => undefined)
    await expect(svc.test('antigravity', new AbortController().signal)).resolves.toEqual({
      ok: false,
      code: 'failed',
    })
  })
})
