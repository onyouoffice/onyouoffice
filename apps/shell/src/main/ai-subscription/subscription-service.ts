// The subscription card's main-process steps, free of Electron so tests can
// drive them with fakes: status, install (Claude Code), browser sign-in, sign
// out and a test request. subscription-ipc.ts wires it to IPC and dialogs.
//
// Ported from the earlier agent panel work (ai-connections-ipc.ts). Binaries
// are found with the same resolvers the providers use for real turns, so the
// card and a chat always agree on which install is in use. Every process runs
// with that provider's own child environment.
import { stripVTControlCharacters } from 'node:util'
import {
  chatClaudePlan,
  claudePlanChildEnv,
  CLAUDE_PLAN_DEFAULT_MODEL,
  forgetClaudePlanSignIn,
  resolveClaudeCliPath,
} from '@genoffice/ai-provider/claude-plan'
import {
  chatCodexAppServer,
  codexChildEnv,
  listCodexModels,
  loginCodexWithBrowser,
  readCodexAccount,
  resolveCodexCliPath,
  shutdownCodexAppServers,
} from '@genoffice/ai-provider/codex-app-server'
import type { AiChatResponse, AiProviderConfig } from '@genoffice/ai-provider'
import type {
  SubscriptionProvider,
  SubscriptionResult,
  SubscriptionStatus,
} from '../../shared/ai-subscription-api'
import { ClaudeExecutableError, resolveVerifiedClaudeExecutable } from './claude-executable'
import {
  claudeInstallerCommand,
  claudeInstallerEnvironment,
  runSubscriptionProcess,
  type ProcessOptions,
  type ProcessResult,
} from './subscription-process'
import { chatGptStatus, readSubscriptionStatus } from './subscription-status'

/** Official page for installing Codex; the app has no verified installer for it yet. */
export const CODEX_INSTALL_URL = 'https://developers.openai.com/codex/cli'

const STATUS_TIMEOUT_MS = 15_000
const INSTALL_TIMEOUT_MS = 10 * 60_000
const SIGN_IN_TIMEOUT_MS = 10 * 60_000
const TEST_TIMEOUT_MS = 90_000
const TEST_SYSTEM = 'You are a connectivity test. Reply with the single word OK.'

export interface SubscriptionServiceDeps {
  /** userData, for the verified-release checksum cache */
  userData(): string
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
  verifyInstalledClaude?(userData: string): Promise<string>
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
}

/** A connect job's hooks into its window. */
export interface ConnectJob {
  signal: AbortSignal
  /** native confirmation before the Claude Code installer runs */
  confirmInstall(): Promise<boolean>
  stage(stage: 'installing' | 'browser'): void
  /** the provider's sign-in page, for "open the page again" */
  browserUrl(url: string): void
}

/**
 * Only the providers' own sign-in pages are opened or offered: https, the
 * vendor's hosts, no port or credentials, an OAuth authorize path.
 */
export function signInUrl(candidate: string, provider: SubscriptionProvider): string | undefined {
  try {
    const url = new URL(candidate)
    const allowed =
      provider === 'claude-plan'
        ? ['claude.ai', 'claude.com', 'console.anthropic.com', 'platform.claude.com']
        : ['auth.openai.com', 'chatgpt.com']
    if (
      url.protocol === 'https:' &&
      !url.port &&
      !url.username &&
      !url.password &&
      allowed.includes(url.hostname) &&
      /(?:^|\/)oauth\/authorize\/?$/.test(url.pathname)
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
      provider === 'claude-plan' ? resolveClaudeCliPath(cliPath) : resolveCodexCliPath(cliPath))
  const run = deps.run ?? runSubscriptionProcess
  const verifyInstalledClaude =
    deps.verifyInstalledClaude ??
    ((userData: string) => resolveVerifiedClaudeExecutable({ userData }))
  const env =
    deps.env ??
    ((provider: SubscriptionProvider, executable: string) =>
      provider === 'claude-plan' ? claudePlanChildEnv(executable) : codexChildEnv(executable))
  const codexAccount = deps.codexAccount ?? readCodexAccount
  const codexLogin = deps.codexLogin ?? loginCodexWithBrowser
  const codexDefaultModel =
    deps.codexDefaultModel ??
    (async (executable: string) => (await listCodexModels(executable)).defaultModel)
  const chat =
    deps.chat ??
    ((provider, config, system, user, signal) =>
      provider === 'claude-plan'
        ? chatClaudePlan(config, system, user, signal)
        : chatCodexAppServer(config, system, user, signal))
  const signInChanged =
    deps.signInChanged ??
    ((provider: SubscriptionProvider) => {
      if (provider === 'claude-plan') forgetClaudePlanSignIn()
      else shutdownCodexAppServers()
    })

  const locate = async (provider: SubscriptionProvider): Promise<string | null> => {
    try {
      return await resolveCli(provider, deps.stored(provider).cliPath)
    } catch {
      return null
    }
  }

  // Set when the official installer finished but the installed binary failed
  // the strict check. Until a later check passes, no step runs that binary,
  // even though the provider's own resolver would find it. Kept for this
  // session only.
  let claudeHeld = false
  const held = async (provider: SubscriptionProvider): Promise<boolean> => {
    if (provider !== 'claude-plan' || !claudeHeld) return false
    try {
      await verifyInstalledClaude(deps.userData())
      claudeHeld = false
      return false
    } catch {
      return true
    }
  }

  async function status(
    provider: SubscriptionProvider,
    signal: AbortSignal,
  ): Promise<SubscriptionStatus> {
    if (await held(provider)) return { state: 'unverified' }
    const executable = await locate(provider)
    if (!executable) return { state: 'missing' }
    const timed = AbortSignal.any([signal, AbortSignal.timeout(STATUS_TIMEOUT_MS)])
    const result = await readSubscriptionStatus(provider, executable, (file, args) =>
      run(file, args, timed, { env: env(provider, file), stdoutOnly: provider === 'claude-plan' }),
    )
    if (result.state === 'connected' && provider === 'codex') {
      try {
        const account = await codexAccount(executable)
        if (account.type) return chatGptStatus(account)
      } catch {
        // older installs answer only the login status command
      }
    }
    return result
  }

  /** Run the official installer, then accept only a binary that passes the strict check. */
  async function installClaude(job: ConnectJob): Promise<string | SubscriptionResult> {
    if (!(await job.confirmInstall())) return failed('cancelled')
    job.signal.throwIfAborted()
    job.stage('installing')
    const installer = claudeInstallerCommand()
    const signal = AbortSignal.any([job.signal, AbortSignal.timeout(INSTALL_TIMEOUT_MS)])
    const result = await run(installer.executable, installer.args, signal, {
      env: claudeInstallerEnvironment(env('claude-plan', installer.executable)),
    })
    if (result.code !== 0) return failed('install-failed')
    try {
      return await verifyInstalledClaude(deps.userData())
    } catch (error) {
      claudeHeld = true
      return failed(
        error instanceof ClaudeExecutableError && error.code === 'unverified'
          ? 'unverified'
          : 'install-failed',
      )
    }
  }

  async function connect(
    provider: SubscriptionProvider,
    job: ConnectJob,
  ): Promise<SubscriptionResult> {
    if (await held(provider)) return failed('unverified')
    let executable = await locate(provider)
    if (!executable) {
      if (provider === 'codex') {
        await deps.openExternal(CODEX_INSTALL_URL).catch(() => undefined)
        return failed('missing')
      }
      const installed = await installClaude(job)
      if (typeof installed !== 'string') return installed
      executable = installed
    }
    job.signal.throwIfAborted()
    const signal = AbortSignal.any([job.signal, AbortSignal.timeout(SIGN_IN_TIMEOUT_MS)])
    job.stage('browser')
    let signedIn: boolean
    if (provider === 'codex') {
      signedIn = await codexLogin(executable, signal, async (raw) => {
        const url = signInUrl(raw, provider)
        if (!url) throw new Error('Unexpected sign-in URL')
        job.browserUrl(url)
        await deps.openExternal(url).catch(() => undefined)
      })
    } else {
      const result = await run(executable, ['auth', 'login'], signal, {
        env: env(provider, executable),
        onOutput: (output) => {
          for (const candidate of stripVTControlCharacters(output).match(/https:\/\/[^\s"'<>]+/g) ??
            []) {
            const url = signInUrl(candidate, provider)
            if (url) job.browserUrl(url)
          }
        },
      })
      signedIn = result.code === 0
    }
    signInChanged(provider)
    return signedIn ? { ok: true } : failed('sign-in-failed')
  }

  async function logout(
    provider: SubscriptionProvider,
    signal: AbortSignal,
  ): Promise<SubscriptionResult> {
    if (await held(provider)) return failed('unverified')
    const executable = await locate(provider)
    if (!executable) return failed('missing')
    const args = provider === 'codex' ? ['logout'] : ['auth', 'logout']
    const timed = AbortSignal.any([signal, AbortSignal.timeout(STATUS_TIMEOUT_MS)])
    const result = await run(executable, args, timed, { env: env(provider, executable) })
    signInChanged(provider)
    return result.code === 0 ? { ok: true } : failed('failed')
  }

  async function test(
    provider: SubscriptionProvider,
    signal: AbortSignal,
  ): Promise<SubscriptionResult> {
    if (await held(provider)) return failed('unverified')
    const executable = await locate(provider)
    if (!executable) return failed('missing')
    const stored = deps.stored(provider)
    let model = stored.model ?? ''
    if (!model) {
      model =
        provider === 'claude-plan'
          ? CLAUDE_PLAN_DEFAULT_MODEL
          : await codexDefaultModel(executable).catch(() => '')
    }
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
