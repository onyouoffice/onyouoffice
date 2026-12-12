/**
 * Status, plan tier and model list without a model call:
 * `initialize` → `session/new { cwd, mcpServers: [] }` → `session/close`.
 * Plus the sign-in and sign-out helpers.
 */
import { spawn } from 'node:child_process'
import {
  antigravityChildEnv,
  antigravityLaunchArgs,
  antigravityLoginArgs,
  antigravityLogoutArgs,
  createIsolatedAgyDir,
  killProcessTree,
  killTrackedAgyProcesses,
  locateAgy,
  resolveAgyCliPath,
  trackAgyProcess,
  type AgyResolutionOptions,
  type SpawnImpl,
  type VersionReader,
} from './cli'
import { AntigravityError, isAntigravityError } from './errors'
import { antigravityInitializeParams, startAgyProcess, type AgyProcess } from './launch'

/** Consumer Google AI plans report a `g1-…` tier id. */
export const CONSUMER_TIER_PATTERN = /^g1-[a-z0-9_-]{1,28}$/i
export const PROBE_CACHE_TTL_MS = 30_000
const PROBE_TIMEOUT_MS = 30_000
const LOGIN_TIMEOUT_MS = 10 * 60_000

export type AntigravityBilling = 'subscription' | 'metered' | 'unknown'

export type AntigravityState =
  /** Signed in on a plan this app may use. */
  | 'ready'
  /** Signed in, but the tier is not a consumer subscription (and was not explicitly accepted). */
  | 'metered'
  | 'signed-out'
  | 'cli-missing'
  | 'cli-outdated'
  | 'error'

export interface AntigravityModel {
  id: string
  name: string
}

export interface AntigravityEffortOption {
  value: string
  name: string
}

export interface AntigravityStatus {
  state: AntigravityState
  billing: AntigravityBilling
  tier?: string
  cliPath?: string
  version?: string
  models: AntigravityModel[]
  currentModelId?: string
  efforts: AntigravityEffortOption[]
  currentEffort?: string
  /** The agent advertises ACP `logout`. */
  supportsLogout: boolean
  message?: string
}

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

/** Tier id from a `session/new` result (`_meta.antigravity.tier.id`, or a bare string). */
export function readTierId(sessionResult: unknown): string | undefined {
  const tier = record(record(record(sessionResult)?._meta)?.antigravity)?.tier
  return text(tier) ?? text(record(tier)?.id)
}

export interface TierVerdict {
  billing: AntigravityBilling
  ready: boolean
}

/**
 * Only consumer `g1-*` tiers count as a subscription. Anything else bills
 * per use and is refused unless the user accepted metered use; a missing tier
 * is never ready.
 */
export function classifyTier(tierId: string | undefined, acceptMetered = false): TierVerdict {
  if (!tierId) return { billing: 'unknown', ready: false }
  if (CONSUMER_TIER_PATTERN.test(tierId)) return { billing: 'subscription', ready: true }
  return { billing: 'metered', ready: acceptMetered }
}

interface ConfigOption {
  id: string
  category?: string
  currentValue?: string
  options: Array<{ value: string; name: string }>
}

function configOptions(sessionResult: unknown): ConfigOption[] {
  const list = record(sessionResult)?.configOptions
  if (!Array.isArray(list)) return []
  const out: ConfigOption[] = []
  for (const entry of list) {
    const item = record(entry)
    const id = text(item?.id)
    if (!item || !id) continue
    const options: Array<{ value: string; name: string }> = []
    if (Array.isArray(item.options)) {
      for (const raw of item.options) {
        const option = record(raw)
        const value = text(option?.value)
        if (value) options.push({ value, name: text(option?.name) ?? value })
      }
    }
    const category = text(item.category)
    const currentValue = text(item.currentValue)
    out.push({
      id,
      options,
      ...(category ? { category } : {}),
      ...(currentValue ? { currentValue } : {}),
    })
  }
  return out
}

function findOption(options: ConfigOption[], key: string): ConfigOption | undefined {
  return (
    options.find((option) => option.id === key) ?? options.find((option) => option.category === key)
  )
}

export interface ParsedAntigravityModels {
  models: AntigravityModel[]
  currentModelId?: string
  efforts: AntigravityEffortOption[]
  currentEffort?: string
}

/** Models (from `configOptions` id `model`, else `models.availableModels`) and `thought_level` efforts. */
export function parseAntigravityModels(sessionResult: unknown): ParsedAntigravityModels {
  const options = configOptions(sessionResult)
  const modelOption = findOption(options, 'model')
  const effortOption = findOption(options, 'thought_level')
  const seen = new Set<string>()
  const models: AntigravityModel[] = []
  let currentModelId: string | undefined
  if (modelOption && modelOption.options.length > 0) {
    for (const option of modelOption.options) {
      if (seen.has(option.value)) continue
      seen.add(option.value)
      models.push({ id: option.value, name: option.name })
    }
    currentModelId = modelOption.currentValue
  } else {
    const legacy = record(record(sessionResult)?.models)
    if (Array.isArray(legacy?.availableModels)) {
      for (const raw of legacy.availableModels) {
        const model = record(raw)
        const id = text(model?.modelId) ?? text(model?.id)
        if (!id || seen.has(id)) continue
        seen.add(id)
        models.push({ id, name: text(model?.name) ?? id })
      }
    }
    currentModelId = text(legacy?.currentModelId)
  }
  const efforts = (effortOption?.options ?? []).map((option) => ({ ...option }))
  const currentEffort = effortOption?.currentValue
  return {
    models,
    efforts,
    ...(currentModelId ? { currentModelId } : {}),
    ...(currentEffort ? { currentEffort } : {}),
  }
}

/** -32000 or an "auth required" message: the CLI has no usable sign-in. */
export function isAuthRequiredError(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code
  const message = error instanceof Error ? error.message : String(error)
  return (
    code === -32000 || /auth(?:entication)?\s+required|not\s+(?:signed|logged)\s+in/i.test(message)
  )
}

function supportsLogout(initializeResult: unknown): boolean {
  const auth = record(record(record(initializeResult)?.agentCapabilities)?.auth)
  return !!auth && 'logout' in auth
}

export interface ProbeOptions extends AgyResolutionOptions {
  cliPath?: string
  /** User explicitly accepted pay-per-use tiers. */
  acceptMetered?: boolean
  clientVersion?: string
  /** Skip the 30 s cache. */
  force?: boolean
  readVersion?: VersionReader
  spawnImpl?: SpawnImpl
  killGroup?: (pid: number, signal: NodeJS.Signals) => void
  now?: () => number
  tempRoot?: string
}

function cacheKeyOf(path: string, acceptMetered: boolean | undefined): string {
  return `${path}\u0000${acceptMetered ? 1 : 0}`
}

const probeCache = new Map<string, { at: number; status: AntigravityStatus }>()

export function clearAntigravityProbeCache(): void {
  probeCache.clear()
}

/** App shutdown: kill every live `agy` tree (sign-in, probe, sign-out, chat) and drop cached state. */
export function shutdownAntigravityProcesses(): void {
  killTrackedAgyProcesses()
  clearAntigravityProbeCache()
}

function emptyStatus(state: AntigravityState, message: string): AntigravityStatus {
  return { state, billing: 'unknown', models: [], efforts: [], supportsLogout: false, message }
}

/** Zero-model-call status probe, cached for 30 s per CLI path. */
export async function probeAntigravity(options: ProbeOptions = {}): Promise<AntigravityStatus> {
  const now = options.now ?? Date.now
  let installation
  try {
    // Resolve the path first so a cache hit starts no process at all (not even `--version`).
    const path = await resolveAgyCliPath(options.cliPath, options)
    const cached = probeCache.get(cacheKeyOf(path, options.acceptMetered))
    if (!options.force && cached && now() - cached.at < PROBE_CACHE_TTL_MS) return cached.status
    installation = await locateAgy(path, options)
  } catch (error) {
    if (isAntigravityError(error, 'cli-outdated')) return emptyStatus('cli-outdated', error.message)
    return emptyStatus('cli-missing', (error as Error).message)
  }
  const cacheKey = cacheKeyOf(installation.path, options.acceptMetered)

  const dir = await createIsolatedAgyDir(options.tempRoot)
  let proc: AgyProcess | undefined
  const base = { cliPath: installation.path, version: installation.version }
  let status: AntigravityStatus
  try {
    proc = startAgyProcess({
      cliPath: installation.path,
      args: antigravityLaunchArgs({ geminiDir: dir.geminiDir }),
      cwd: dir.workDir,
      requestTimeoutMs: PROBE_TIMEOUT_MS,
      ...(options.env ? { env: options.env } : {}),
      ...(options.platform ? { platform: options.platform } : {}),
      ...(options.spawnImpl ? { spawnImpl: options.spawnImpl } : {}),
      ...(options.killGroup ? { killGroup: options.killGroup } : {}),
    })
    const init = await proc.rpc.request(
      'initialize',
      antigravityInitializeParams(options.clientVersion),
    )
    const logout = supportsLogout(init)
    let session: unknown
    try {
      session = await proc.rpc.request('session/new', { cwd: dir.workDir, mcpServers: [] })
    } catch (error) {
      if (!isAuthRequiredError(error)) throw error
      status = {
        ...emptyStatus('signed-out', 'Sign in to Google Antigravity.'),
        ...base,
        supportsLogout: logout,
      }
      probeCache.set(cacheKey, { at: now(), status })
      return status
    }
    const sessionId = text(record(session)?.sessionId)
    if (sessionId) {
      await proc.rpc
        .request('session/close', { sessionId }, { timeoutMs: 5_000 })
        .catch(() => undefined)
    }
    const tier = readTierId(session)
    const verdict = classifyTier(tier, options.acceptMetered)
    const parsed = parseAntigravityModels(session)
    status = {
      state: verdict.ready ? 'ready' : verdict.billing === 'metered' ? 'metered' : 'error',
      billing: verdict.billing,
      ...base,
      ...parsed,
      ...(tier ? { tier } : {}),
      supportsLogout: logout,
      ...(verdict.ready
        ? {}
        : {
            message:
              verdict.billing === 'metered'
                ? `The signed-in Google plan (${tier}) is not a Google AI subscription and bills per use.`
                : 'Google Antigravity did not report a subscription plan.',
          }),
    }
  } catch (error) {
    status = { ...emptyStatus('error', (error as Error).message), ...base }
  } finally {
    proc?.rpc.close()
    proc?.killTree()
    await dir.cleanup().catch(() => undefined)
  }
  // A transient failure must not stick for the whole TTL.
  if (status.state !== 'error') probeCache.set(cacheKey, { at: now(), status })
  return status
}

export interface LoginOptions extends AgyResolutionOptions {
  cliPath?: string
  tempRoot?: string
  readVersion?: VersionReader
  spawnImpl?: SpawnImpl
  /** Test seam: process-group kill. */
  killGroup?: (pid: number, signal: NodeJS.Signals) => void
  timeoutMs?: number
  signal?: AbortSignal
}

function signInCancelled(): AntigravityError {
  return new AntigravityError('aborted', 'Google sign-in was cancelled.')
}

/** `agy acp --login`: Google's own interactive sign-in. The app never sees the credential. */
export async function loginAntigravity(options: LoginOptions = {}): Promise<void> {
  if (options.signal?.aborted) throw signInCancelled()
  const { path } = await locateAgy(options.cliPath, options)
  const platform = options.platform ?? process.platform
  const env = antigravityChildEnv(options.env ?? process.env, path, platform)
  const dir = await createIsolatedAgyDir(options.tempRoot)
  try {
    // cancelled while locating agy or preparing its directory: never start a sign-in
    if (options.signal?.aborted) throw signInCancelled()
    const child = (options.spawnImpl ?? spawn)(path, antigravityLoginArgs(dir.geminiDir), {
      cwd: dir.workDir,
      env,
      shell: false,
      windowsHide: true,
      // POSIX: lead a process group so the browser helper dies with it
      detached: platform !== 'win32',
      stdio: 'ignore',
    })
    await waitForLogin(child, options, platform)
  } finally {
    await dir.cleanup().catch(() => undefined)
  }
}

function waitForLogin(
  child: ReturnType<SpawnImpl>,
  options: LoginOptions,
  platform: NodeJS.Platform,
): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    let done = false
    const killTree = (): void =>
      killProcessTree(child, {
        platform,
        ...(options.spawnImpl ? { spawnImpl: options.spawnImpl } : {}),
        ...(options.killGroup ? { killGroup: options.killGroup } : {}),
      })
    const untrack = trackAgyProcess(child, killTree)
    const finish = (error?: Error): void => {
      if (done) return
      done = true
      clearTimeout(timer)
      options.signal?.removeEventListener('abort', onAbort)
      if (error) reject(error)
      else resolve()
    }
    const stop = (error: Error): void => {
      untrack()
      killTree()
      finish(error)
    }
    const timer = setTimeout(
      () => stop(new AntigravityError('aborted', 'Google sign-in timed out.')),
      options.timeoutMs ?? LOGIN_TIMEOUT_MS,
    )
    const onAbort = (): void => stop(signInCancelled())
    options.signal?.addEventListener('abort', onAbort, { once: true })
    // aborted between the last check and the listener: stop right away
    if (options.signal?.aborted) {
      onAbort()
      return
    }
    child.on('error', (error) => {
      untrack()
      finish(error)
    })
    child.on('exit', (code) => {
      // Cleared on exit, not at spawn, so a probe during sign-in cannot pin "signed-out".
      clearAntigravityProbeCache()
      if (code === 0) finish()
      else finish(new Error(`agy sign-in exited with code ${code ?? 'unknown'}`))
    })
  })
}

export interface LogoutOptions extends LoginOptions {
  killGroup?: (pid: number, signal: NodeJS.Signals) => void
  clientVersion?: string
}

/**
 * ACP `logout` (falling back to `auth/logout`) on a process started without
 * `--gemini-dir`, so it clears the CLI's own sign-in.
 */
export async function logoutAntigravity(options: LogoutOptions = {}): Promise<void> {
  const { path } = await locateAgy(options.cliPath, options)
  const dir = await createIsolatedAgyDir(options.tempRoot)
  const proc = startAgyProcess({
    cliPath: path,
    args: antigravityLogoutArgs(),
    cwd: dir.workDir,
    requestTimeoutMs: PROBE_TIMEOUT_MS,
    ...(options.env ? { env: options.env } : {}),
    ...(options.platform ? { platform: options.platform } : {}),
    ...(options.spawnImpl ? { spawnImpl: options.spawnImpl } : {}),
    ...(options.killGroup ? { killGroup: options.killGroup } : {}),
  })
  try {
    await proc.rpc.request('initialize', antigravityInitializeParams(options.clientVersion))
    try {
      await proc.rpc.request('logout', {})
    } catch (error) {
      if ((error as { code?: unknown }).code !== -32601) throw error
      await proc.rpc.request('auth/logout', {})
    }
  } finally {
    clearAntigravityProbeCache()
    proc.rpc.close()
    proc.killTree()
    await dir.cleanup().catch(() => undefined)
  }
}
