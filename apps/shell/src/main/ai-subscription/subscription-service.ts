// The subscription card's main-process steps, free of Electron so tests can
// drive them with fakes: status, browser sign-in, sign out and a test request. subscription-ipc.ts wires it to IPC and dialogs.
// Two plans: ChatGPT through the Codex CLI, and Google AI through Google
// Antigravity (`agy acp`).
//
// Ported from the earlier agent panel work (ai-connections-ipc.ts). The binary
// is found with the same resolver the provider uses for real turns, so the
// card and a chat always agree on which install is in use. Every process runs
// with the provider's own child environment.
import {
  chatCodexAppServer,
  codexChildEnv,
  listCodexModels,
  loginCodexWithBrowser,
  readCodexAccount,
  resolveCodexCliPath,
  shutdownCodexAppServers,
} from '@genoffice/ai-provider/codex-app-server'
import { randomUUID } from 'node:crypto'
import {
  clearAntigravityProbeCache,
  locateAgy,
  loginAntigravity,
  logoutAntigravity,
  probeAntigravity,
  resolveAgyCliPath,
  type AntigravityStatus,
} from '@genoffice/ai-provider/antigravity'
import { streamForProvider } from '@genoffice/ai-provider'
import type { AiChatResponse, AiProviderConfig, StreamCallbacks } from '@genoffice/ai-provider'
import type {
  SubscriptionProvider,
  SubscriptionResult,
  SubscriptionStatus,
} from '../../shared/ai-subscription-api'
import {
  runSubscriptionProcess,
  type ProcessOptions,
  type ProcessResult,
} from './subscription-process'
import {
  antigravitySubscriptionStatus,
  chatGptStatus,
  readSubscriptionStatus,
} from './subscription-status'

/** Official page for installing Codex; the app has no verified installer for it yet. */
export const CODEX_INSTALL_URL = 'https://developers.openai.com/codex/cli'
/** Official Google Antigravity download page (agy ships with it). */
export const ANTIGRAVITY_INSTALL_URL = 'https://antigravity.google'

const INSTALL_URL: Record<SubscriptionProvider, string> = {
  codex: CODEX_INSTALL_URL,
  antigravity: ANTIGRAVITY_INSTALL_URL,
}

const STATUS_TIMEOUT_MS = 15_000
const SIGN_IN_TIMEOUT_MS = 10 * 60_000
const TEST_TIMEOUT_MS = 90_000
const TEST_SYSTEM = 'You are a connectivity test. Reply with the single word OK.'

export interface SubscriptionServiceDeps {
  /** the stored (already sanitized) path override and model of a provider */
  stored(provider: SubscriptionProvider): { cliPath?: string; model?: string }
  openExternal(url: string): Promise<void>
  // the rest default to the real implementations; tests replace them
  resolveCli?(provider: SubscriptionProvider, cliPath: string | undefined): Promise<string>
  run?(
    executable: string,
    args: string[],
    signal: AbortSignal,
    options: ProcessOptions,
  ): Promise<ProcessResult>
  env?(provider: SubscriptionProvider, executable: string): NodeJS.ProcessEnv
  codexAccount?(
    executable: string,
  ): Promise<{ type?: unknown; email?: unknown; planType?: unknown }>
  codexLogin?(
    executable: string,
    signal: AbortSignal,
    openBrowser: (url: string) => Promise<void>,
  ): Promise<boolean>
  codexDefaultModel?(executable: string): Promise<string>
  chat?(
    provider: SubscriptionProvider,
    config: AiProviderConfig,
    system: string,
    user: string,
    signal: AbortSignal,
  ): Promise<AiChatResponse>
  /** a sign-in or sign-out happened: drop cached sign-in checks and pooled processes */
  signInChanged?(provider: SubscriptionProvider): void
  /** the app version agy sees in ACP `initialize` */
  clientVersion?: string
  /** agy's zero-model-call status probe */
  agyProbe?(cliPath: string, clientVersion: string | undefined): Promise<AntigravityStatus>
  /** a usable (present and new enough) agy; rejects when missing or outdated */
  agyLocate?(cliPath: string | undefined): Promise<string>
  /** Google's own sign-in through `agy acp --login`; agy opens the browser itself */
  agyLogin?(executable: string, signal: AbortSignal): Promise<void>
  agyLogout?(executable: string, clientVersion: string | undefined): Promise<void>
  /** one interactive step (the Google AI plan refuses one-shot chat calls) */
  stream?(
    provider: SubscriptionProvider,
    config: AiProviderConfig,
    system: string,
    user: string,
    cb: StreamCallbacks,
  ): Promise<void>
}

/** A connect job's hooks into its window. */
export interface ConnectJob {
  signal: AbortSignal
  stage(stage: 'browser'): void
  /** the provider's sign-in page, for "open the page again" */
  browserUrl(url: string): void
}

/**
 * Only the providers' own sign-in pages are opened or offered: https, the
 * vendor's hosts, no port or credentials, an OAuth authorize path.
 */
const SIGN_IN_PAGES: Record<SubscriptionProvider, { hosts: readonly string[]; path: RegExp }> = {
  codex: { hosts: ['auth.openai.com', 'chatgpt.com'], path: /(?:^|\/)oauth\/authorize\/?$/ },
  // Google's account sign-in host only (any of its sign-in / OAuth paths)
  antigravity: { hosts: ['accounts.google.com'], path: /^\// },
}

/** Raw scheme + authority: https, a bare host (no port, no credentials), then a path or the end. */
const BARE_HTTPS_AUTHORITY = /^https:\/\/[^/:?#@\\]+(?:[/?#]|$)/i

export function signInUrl(candidate: string, provider: SubscriptionProvider): string | undefined {
  // checked before URL parsing, which would drop a default port such as :443
  if (!BARE_HTTPS_AUTHORITY.test(candidate)) return undefined
  try {
    const url = new URL(candidate)
    const page = SIGN_IN_PAGES[provider]
    if (
      url.protocol === 'https:' &&
      !url.port &&
      !url.username &&
      !url.password &&
      page.hosts.includes(url.hostname) &&
      page.path.test(url.pathname)
    ) {
      return url.href
    }
  } catch {
    // tool output may hold unrelated text next to the sign-in URL
  }
  return undefined
}

function failed(code: Extract<SubscriptionResult, { ok: false }>['code']): SubscriptionResult {
  return { ok: false, code }
}

export function createSubscriptionService(deps: SubscriptionServiceDeps) {
  const resolveCli =
    deps.resolveCli ??
    ((provider: SubscriptionProvider, cliPath: string | undefined) =>
      provider === 'antigravity' ? resolveAgyCliPath(cliPath) : resolveCodexCliPath(cliPath))
  const run = deps.run ?? runSubscriptionProcess
  const env =
    deps.env ?? ((_provider: SubscriptionProvider, executable: string) => codexChildEnv(executable))
  const codexAccount = deps.codexAccount ?? readCodexAccount
  const codexLogin = deps.codexLogin ?? loginCodexWithBrowser
  const codexDefaultModel =
    deps.codexDefaultModel ??
    (async (executable: string) => (await listCodexModels(executable)).defaultModel)
  const chat =
    deps.chat ??
    ((_provider, config, system, user, signal) => chatCodexAppServer(config, system, user, signal))
  const signInChanged =
    deps.signInChanged ??
    ((provider: SubscriptionProvider) =>
      provider === 'antigravity' ? clearAntigravityProbeCache() : shutdownCodexAppServers())
  const clientVersion = deps.clientVersion
  const agyProbe =
    deps.agyProbe ??
    ((cliPath: string, version: string | undefined) =>
      probeAntigravity({ cliPath, ...(version ? { clientVersion: version } : {}) }))
  const agyLocate =
    deps.agyLocate ?? (async (cliPath: string | undefined) => (await locateAgy(cliPath)).path)
  const agyLogin =
    deps.agyLogin ??
    ((executable: string, signal: AbortSignal) => loginAntigravity({ cliPath: executable, signal }))
  const agyLogout =
    deps.agyLogout ??
    ((executable: string, version: string | undefined) =>
      logoutAntigravity({ cliPath: executable, ...(version ? { clientVersion: version } : {}) }))
  const stream =
    deps.stream ??
    ((provider, config, system, user, cb) =>
      streamForProvider(provider, config, system, [{ role: 'user', text: user }], [], 256, cb))

  const locate = async (provider: SubscriptionProvider): Promise<string | null> => {
    try {
      return await resolveCli(provider, deps.stored(provider).cliPath)
    } catch {
      return null
    }
  }

  async function status(
    provider: SubscriptionProvider,
    signal: AbortSignal,
  ): Promise<SubscriptionStatus> {
    const executable = await locate(provider)
    if (!executable) return { state: 'missing' }
    if (provider === 'antigravity') {
      try {
        return antigravitySubscriptionStatus(await agyProbe(executable, clientVersion))
      } catch {
        return { state: 'error' }
      }
    }
    const timed = AbortSignal.any([signal, AbortSignal.timeout(STATUS_TIMEOUT_MS)])
    const result = await readSubscriptionStatus(provider, executable, (file, args) =>
      run(file, args, timed, { env: env(provider, file) }),
    )
    if (result.state === 'connected') {
      try {
        const account = await codexAccount(executable)
        if (account.type) return chatGptStatus(account)
      } catch {
        // older installs answer only the login status command
      }
    }
    return result
  }

  /**
   * Google's sign-in runs inside agy (`agy acp --login`), which opens the
   * browser on its own and prints no URL to the app, so nothing here opens a
   * sign-in page; the app opens only the download page. agy runs with its
   * scrubbed child environment and is killed as soon as the job is cancelled.
   */
  async function connectAntigravity(job: ConnectJob): Promise<SubscriptionResult> {
    let executable: string
    try {
      // present and new enough: an outdated agy also gets the download page
      executable = await agyLocate(deps.stored('antigravity').cliPath)
    } catch {
      await deps.openExternal(ANTIGRAVITY_INSTALL_URL).catch(() => undefined)
      return failed('missing')
    }
    job.signal.throwIfAborted()
    const signal = AbortSignal.any([job.signal, AbortSignal.timeout(SIGN_IN_TIMEOUT_MS)])
    job.stage('browser')
    try {
      await agyLogin(executable, signal)
      return { ok: true }
    } catch {
      return job.signal.aborted ? failed('cancelled') : failed('sign-in-failed')
    } finally {
      signInChanged('antigravity')
    }
  }

  async function connect(
    provider: SubscriptionProvider,
    job: ConnectJob,
  ): Promise<SubscriptionResult> {
    if (provider === 'antigravity') return connectAntigravity(job)
    const executable = await locate(provider)
    if (!executable) {
      await deps.openExternal(INSTALL_URL[provider]).catch(() => undefined)
      return failed('missing')
    }
    job.signal.throwIfAborted()
    const signal = AbortSignal.any([job.signal, AbortSignal.timeout(SIGN_IN_TIMEOUT_MS)])
    job.stage('browser')
    const signedIn = await codexLogin(executable, signal, async (raw) => {
      const url = signInUrl(raw, provider)
      if (!url) throw new Error('Unexpected sign-in URL')
      job.browserUrl(url)
      await deps.openExternal(url).catch(() => undefined)
    })
    signInChanged(provider)
    return signedIn ? { ok: true } : failed('sign-in-failed')
  }

  async function logout(
    provider: SubscriptionProvider,
    signal: AbortSignal,
  ): Promise<SubscriptionResult> {
    const executable = await locate(provider)
    if (!executable) return failed('missing')
    if (provider === 'antigravity') {
      try {
        await agyLogout(executable, clientVersion)
        return { ok: true }
      } catch {
        return failed('failed')
      } finally {
        signInChanged(provider)
      }
    }
    const timed = AbortSignal.any([signal, AbortSignal.timeout(STATUS_TIMEOUT_MS)])
    const result = await run(executable, ['logout'], timed, { env: env(provider, executable) })
    signInChanged(provider)
    return result.code === 0 ? { ok: true } : failed('failed')
  }

  /** One interactive step marked as a connectivity check (the plan serves chat turns only). */
  async function testAntigravity(executable: string, signal: AbortSignal) {
    const timed = AbortSignal.any([signal, AbortSignal.timeout(TEST_TIMEOUT_MS)])
    let text = ''
    await stream(
      'antigravity',
      { apiKey: '', model: deps.stored('antigravity').model ?? '', cliPath: executable },
      TEST_SYSTEM,
      'ping',
      {
        sessionId: `subscription-test-${randomUUID()}`,
        signal: timed,
        onDelta: (delta) => {
          text += delta
        },
        onToolCall: () => undefined,
      },
    )
    return text.trim() ? ({ ok: true } as const) : failed('failed')
  }

  async function test(
    provider: SubscriptionProvider,
    signal: AbortSignal,
  ): Promise<SubscriptionResult> {
    const executable = await locate(provider)
    if (!executable) return failed('missing')
    if (provider === 'antigravity') return testAntigravity(executable, signal)
    const stored = deps.stored(provider)
    const model = stored.model || (await codexDefaultModel(executable).catch(() => ''))
    const timed = AbortSignal.any([signal, AbortSignal.timeout(TEST_TIMEOUT_MS)])
    const response = await chat(
      provider,
      { apiKey: '', model, cliPath: executable },
      TEST_SYSTEM,
      'ping',
      timed,
    )
    return response.ok ? { ok: true } : failed('failed')
  }

  return { status, connect, logout, test }
}

export type SubscriptionService = ReturnType<typeof createSubscriptionService>
