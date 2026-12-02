// The card's main-process steps with every process, resolver and browser
// call faked: nothing is installed, no sign-in runs and no real home or
// credential store is touched.
import { describe, expect, it, vi } from 'vitest'
import { ClaudeExecutableError } from '../../src/main/ai-subscription/claude-executable'
import {
  CODEX_INSTALL_URL,
  createSubscriptionService,
  signInUrl,
  type ConnectJob,
  type SubscriptionServiceDeps,
} from '../../src/main/ai-subscription/subscription-service'
import {
  claudeInstallerCommand,
  claudeInstallerEnvironment,
} from '../../src/main/ai-subscription/subscription-process'

const SCRUBBED = { PATH: '/scrubbed', HOME: '/home/fake' }

function service(overrides: Partial<SubscriptionServiceDeps> = {}) {
  const deps = {
    userData: () => '/fake/user-data',
    stored: vi.fn(() => ({})),
    openExternal: vi.fn(async () => undefined),
    resolveCli: vi.fn(async (): Promise<string> => {
      throw new Error('not found')
    }),
    run: vi.fn(async () => ({ code: 0, output: '' })),
    verifyInstalledClaude: vi.fn(async () => '/fake/home/.local/share/claude/versions/2.1.400'),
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

function job(confirm = true): ConnectJob & { stages: string[]; urls: string[] } {
  const stages: string[] = []
  const urls: string[] = []
  return {
    signal: new AbortController().signal,
    confirmInstall: vi.fn(async () => confirm),
    stage: (stage) => stages.push(stage),
    browserUrl: (url) => urls.push(url),
    stages,
    urls,
  }
}

describe('Claude Code install', () => {
  it('runs nothing when the user declines the install', async () => {
    const { deps, svc } = service()
    await expect(svc.connect('claude-plan', job(false))).resolves.toEqual({
      ok: false,
      code: 'cancelled',
    })
    expect(deps.run).not.toHaveBeenCalled()
    expect(deps.verifyInstalledClaude).not.toHaveBeenCalled()
  })

  it('runs the official installer, verifies the result, then signs in with that binary', async () => {
    const { deps, svc } = service()
    const connect = job()
    await expect(svc.connect('claude-plan', connect)).resolves.toEqual({ ok: true })
    const installer = claudeInstallerCommand()
    expect(deps.run).toHaveBeenNthCalledWith(
      1,
      installer.executable,
      installer.args,
      expect.any(AbortSignal),
      { env: expect.objectContaining({ HOME: '/home/fake' }) },
    )
    const installEnv = vi.mocked(deps.run).mock.calls[0]![3].env
    expect(installEnv.PATH).not.toBe('/scrubbed')
    expect(deps.verifyInstalledClaude).toHaveBeenCalledWith('/fake/user-data')
    expect(deps.run).toHaveBeenNthCalledWith(
      2,
      '/fake/home/.local/share/claude/versions/2.1.400',
      ['auth', 'login'],
      expect.any(AbortSignal),
      expect.objectContaining({ env: SCRUBBED }),
    )
    expect(connect.stages).toEqual(['installing', 'browser'])
    expect(deps.signInChanged).toHaveBeenCalledWith('claude-plan')
  })

  it('never runs an installed binary that fails verification', async () => {
    const { deps, svc } = service({
      verifyInstalledClaude: vi.fn(async (): Promise<string> => {
        throw new ClaudeExecutableError('unverified', 'no')
      }),
    })
    await expect(svc.connect('claude-plan', job())).resolves.toEqual({
      ok: false,
      code: 'unverified',
    })
    expect(deps.run).toHaveBeenCalledTimes(1)
  })

  it('keeps an unverified install out of every later step until a check passes', async () => {
    const verifyInstalledClaude = vi.fn(async (): Promise<string> => {
      throw new ClaudeExecutableError('unverified', 'no')
    })
    const resolveCli = vi.fn(async (): Promise<string> => {
      throw new Error('not found')
    })
    const { deps, svc } = service({ verifyInstalledClaude, resolveCli })
    await svc.connect('claude-plan', job())
    expect(deps.run).toHaveBeenCalledTimes(1)
    // the installer left a binary the provider resolver would now find
    resolveCli.mockResolvedValue('/fake/home/.local/bin/claude')
    const signal = new AbortController().signal
    await expect(svc.status('claude-plan', signal)).resolves.toEqual({ state: 'unverified' })
    const again = job()
    await expect(svc.connect('claude-plan', again)).resolves.toEqual({
      ok: false,
      code: 'unverified',
    })
    await expect(svc.logout('claude-plan', signal)).resolves.toEqual({
      ok: false,
      code: 'unverified',
    })
    await expect(svc.test('claude-plan', signal)).resolves.toEqual({
      ok: false,
      code: 'unverified',
    })
    expect(deps.run).toHaveBeenCalledTimes(1)
    expect(deps.chat).not.toHaveBeenCalled()
    expect(again.confirmInstall).not.toHaveBeenCalled()

    verifyInstalledClaude.mockResolvedValueOnce('/fake/home/.local/share/claude/versions/2.1.400')
    vi.mocked(deps.run).mockResolvedValueOnce({
      code: 1,
      output: JSON.stringify({ loggedIn: false }),
    })
    await expect(svc.status('claude-plan', signal)).resolves.toEqual({ state: 'signed-out' })
  })

  it('reports a failed installer without verifying or signing in', async () => {
    const { deps, svc } = service({ run: vi.fn(async () => ({ code: 1, output: 'curl: (6)' })) })
    await expect(svc.connect('claude-plan', job())).resolves.toEqual({
      ok: false,
      code: 'install-failed',
    })
    expect(deps.verifyInstalledClaude).not.toHaveBeenCalled()
  })

  it('keeps the installer command a constant with only the official source', () => {
    for (const platform of ['darwin', 'linux', 'win32'] as const) {
      const { args } = claudeInstallerCommand(platform)
      const line = args.at(-1)!
      expect(line).toMatch(/https:\/\/claude\.ai\/install\.(sh|ps1)/)
      expect(line).not.toMatch(/\$\{|\$[A-Za-z_]/)
      expect(line.match(/https?:\/\/[^\s|]+/g)).toHaveLength(1)
    }
  })

  it('resets PATH and drops shell start-up hooks for the installer', () => {
    const env = claudeInstallerEnvironment(
      { PATH: '/evil', BASH_ENV: '/evil.sh', ENV: '/evil.sh', HOME: '/h' },
      'darwin',
    )
    expect(env).toEqual({ PATH: '/usr/bin:/bin:/usr/sbin:/sbin', HOME: '/h' })
  })
})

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
      stored: vi.fn(() => ({ cliPath: '/custom/claude' })),
      resolveCli: vi.fn(async (_provider, cliPath) => cliPath ?? '/auto/claude'),
      run: vi.fn(async () => ({ code: 1, output: JSON.stringify({ loggedIn: false }) })),
    })
    await expect(svc.status('claude-plan', new AbortController().signal)).resolves.toEqual({
      state: 'signed-out',
    })
    expect(deps.resolveCli).toHaveBeenCalledWith('claude-plan', '/custom/claude')
    expect(deps.env).toHaveBeenCalledWith('claude-plan', '/custom/claude')
    expect(deps.run).toHaveBeenCalledWith(
      '/custom/claude',
      ['auth', 'status', '--json'],
      expect.any(AbortSignal),
      { env: SCRUBBED, stdoutOnly: true },
    )
  })

  it('reports missing without running anything', async () => {
    const { deps, svc } = service()
    await expect(svc.status('claude-plan', new AbortController().signal)).resolves.toEqual({
      state: 'missing',
    })
    expect(deps.run).not.toHaveBeenCalled()
  })

  it('keeps only official Claude sign-in pages from the login output', async () => {
    const connect = job()
    const { svc } = service({
      resolveCli: vi.fn(async () => '/fake/claude'),
      run: vi.fn(async (_file, _args, _signal, options) => {
        options.onOutput?.(
          'Open https://evil.test/oauth/authorize or \u001b[1mhttps://claude.ai/oauth/authorize?code=true\u001b[0m',
        )
        return { code: 0, output: '' }
      }),
    })
    await expect(svc.connect('claude-plan', connect)).resolves.toEqual({ ok: true })
    expect(connect.urls).toEqual(['https://claude.ai/oauth/authorize?code=true'])
  })

  it('signs out with each tool’s own command and clears cached sign-in checks', async () => {
    const { deps, svc } = service({ resolveCli: vi.fn(async (provider) => `/fake/${provider}`) })
    await svc.logout('claude-plan', new AbortController().signal)
    await svc.logout('codex', new AbortController().signal)
    expect(vi.mocked(deps.run).mock.calls.map(([file, args]) => [file, args])).toEqual([
      ['/fake/claude-plan', ['auth', 'logout']],
      ['/fake/codex', ['logout']],
    ])
    expect(deps.signInChanged).toHaveBeenCalledTimes(2)
  })

  it('tests through the provider with the resolved binary and a default model', async () => {
    const { deps, svc } = service({ resolveCli: vi.fn(async () => '/fake/claude') })
    await expect(svc.test('claude-plan', new AbortController().signal)).resolves.toEqual({
      ok: true,
    })
    expect(deps.chat).toHaveBeenCalledWith(
      'claude-plan',
      { apiKey: '', model: 'claude-sonnet-5-5', cliPath: '/fake/claude' },
      expect.any(String),
      'ping',
      expect.any(AbortSignal),
    )
  })
})

describe('sign-in URL allow-list', () => {
  it.each([
    ['claude-plan', 'https://claude.ai/oauth/authorize?x=1', true],
    ['claude-plan', 'https://platform.claude.com/oauth/authorize', true],
    ['claude-plan', 'http://claude.ai/oauth/authorize', false],
    ['claude-plan', 'https://claude.ai:8443/oauth/authorize', false],
    ['claude-plan', 'https://user@claude.ai/oauth/authorize', false],
    ['claude-plan', 'https://claude.ai/login', false],
    ['claude-plan', 'https://auth.openai.com/oauth/authorize', false],
    ['codex', 'https://auth.openai.com/oauth/authorize?a=b', true],
    ['codex', 'https://auth.openai.com.evil.test/oauth/authorize', false],
  ] as const)('%s %s → %s', (provider, url, allowed) => {
    expect(signInUrl(url, provider) !== undefined).toBe(allowed)
  })
})
