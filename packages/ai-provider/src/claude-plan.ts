/**
 * "Claude plan" bridge: drives the user's own installed, signed-in, unmodified
 * `claude` CLI, one process per model turn, in the same shape as the Codex
 * bridge. The app keeps the agent loop; the CLI answers once with
 * `{ text, toolCalls }` through its structured output, with its own tools off.
 *
 * Boundaries this file keeps:
 * - Sign-in stays in the user's CLI (`claude auth login`, started from
 *   Settings › AI Model by the shell). Nothing here reads
 *   the CLI's config directory, the keychain or any token, and no request goes
 *   anywhere but through the CLI process itself.
 * - The binary is found, never bundled or changed.
 *
 * Flags follow the CLI reference (https://code.claude.com/docs/en/cli-reference).
 */
import { PRODUCT_COMMAND, PRODUCT_NAME } from '../../i18n/src/product'
import { spawn } from 'node:child_process'
import { access, mkdtemp, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { delimiter, dirname, isAbsolute, join } from 'node:path'
import type { AgentMessage, AgentToolCall, AgentToolDef } from '@genoffice/agent-core'
import {
  buildCodexAppServerPrompt,
  codexAppServerOutputSchema,
  commonUnixBinDirs,
  parseCodexAppServerTurn,
} from './codex-app-server'
import type { StreamCallbacks } from './protocols/shared'
import type { AiChatResponse, AiProviderConfig, AiTokenUsage, CodexModelCatalog } from './types'
import { AI_WATCHDOG_MAX_TIMEOUT_MS, createStreamWatchdog } from './watchdog'

import { CLAUDE_PLAN_ALIASES, CLAUDE_PLAN_DEFAULT_MODEL, CLAUDE_PLAN_MODELS } from './model-names'

export { CLAUDE_PLAN_ALIASES, CLAUDE_PLAN_DEFAULT_MODEL, CLAUDE_PLAN_MODELS }

const LABEL = 'Claude plan'
const SIGN_IN_HELP = 'Sign in to Claude in Settings › Models, then try again.'
const AUTH_STATUS_TIMEOUT_MS = 20_000
const AUTH_CACHE_MS = 5 * 60_000
const HEARTBEAT_MS = 15_000
const DIAGNOSTIC_LIMIT = 16_000
/** The single result object is small; a larger stdout means something is wrong. */
const MAX_STDOUT_BYTES = 16 * 1024 * 1024
const TEMP_PREFIX = `${PRODUCT_COMMAND}-claude-plan-`
const BASE_INSTRUCTIONS = `You are the language-model backend embedded in ${PRODUCT_NAME}. You have no tools of your own: never try to inspect or modify local files, run commands or browse. The caller supplies the complete relevant conversation and a JSON Schema. Return exactly one assistant response matching that schema; ${PRODUCT_NAME} itself executes document tools.`

// ---------------------------------------------------------------------------
// Environment
// ---------------------------------------------------------------------------

/**
 * Variables that would move a turn off the user's subscription: another
 * credential, another endpoint, another cloud provider, or a remapped model
 * alias. Source: https://code.claude.com/docs/en/env-vars (read 2026-11-28).
 *
 * Every documented `ANTHROPIC_*` variable is one of those (API key, auth token,
 * base URL, custom headers and betas, Bedrock/Vertex/Foundry/Google Cloud/AWS
 * endpoints and ids, workload identity, profile, `ANTHROPIC_MODEL` and the
 * `ANTHROPIC_DEFAULT_*_MODEL` alias maps), so the whole prefix goes. The
 * `CLAUDE_CODE_*` names are listed one by one because that prefix also holds
 * harmless switches.
 *
 * Left alone on purpose: `CLAUDE_CONFIG_DIR`, proxy and certificate variables.
 * Those are the user's own machine setup, and the sign-in lives where they
 * point.
 */
const SCRUBBED_PREFIXES = ['ANTHROPIC_']
const SCRUBBED_NAMES = new Set([
  // provider switches
  'CLAUDE_CODE_USE_BEDROCK',
  'CLAUDE_CODE_USE_VERTEX',
  'CLAUDE_CODE_USE_FOUNDRY',
  'CLAUDE_CODE_USE_MANTLE',
  'CLAUDE_CODE_USE_ANTHROPIC_AWS',
  'CLAUDE_CODE_USE_ANTHROPIC_GOOGLE_CLOUD',
  'CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST',
  // gateway auth bypasses
  'CLAUDE_CODE_SKIP_BEDROCK_AUTH',
  'CLAUDE_CODE_SKIP_MANTLE_AUTH',
  'CLAUDE_CODE_SKIP_VERTEX_AUTH',
  'CLAUDE_CODE_SKIP_FOUNDRY_AUTH',
  'CLAUDE_CODE_SKIP_ANTHROPIC_AWS_AUTH',
  'CLAUDE_CODE_SKIP_ANTHROPIC_GOOGLE_CLOUD_AUTH',
  // credentials passed by environment instead of the user's sign-in
  'CLAUDE_CODE_OAUTH_TOKEN',
  'CLAUDE_CODE_OAUTH_REFRESH_TOKEN',
  'CLAUDE_CODE_OAUTH_SCOPES',
  'AWS_BEARER_TOKEN_BEDROCK',
  // request rewriting
  'CLAUDE_CODE_EXTRA_BODY',
  // minimal mode never reads the stored sign-in
  'CLAUDE_CODE_SIMPLE',
  // set by a parent session of the CLI when the app is started from its shell
  'CLAUDECODE',
  'CLAUDE_CODE_ENTRYPOINT',
])

/** A copy of `source` without the variables listed above (names compared case-insensitively). */
export function scrubClaudePlanEnv(source: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {}
  for (const [name, value] of Object.entries(source)) {
    const upper = name.toUpperCase()
    if (SCRUBBED_NAMES.has(upper)) continue
    if (SCRUBBED_PREFIXES.some((prefix) => upper.startsWith(prefix))) continue
    env[name] = value
  }
  return env
}

/** The environment every claude process of this provider runs with (turns, status, sign-in). */
export function claudePlanChildEnv(cliPath: string): NodeJS.ProcessEnv {
  const env = scrubClaudePlanEnv(process.env)
  // Electron on Windows can omit HOME; the CLI finds its sign-in under it.
  if (process.platform === 'win32' && !env.HOME && env.USERPROFILE) env.HOME = env.USERPROFILE
  if (isAbsolute(cliPath)) {
    const key = Object.keys(env).find((name) => name.toLowerCase() === 'path') ?? 'PATH'
    env[key] = `${dirname(cliPath)}${delimiter}${env[key] ?? ''}`
  }
  return env
}

// ---------------------------------------------------------------------------
// Binary discovery
// ---------------------------------------------------------------------------

interface ClaudeCliResolutionOptions {
  env?: NodeJS.ProcessEnv | undefined
  platform?: NodeJS.Platform | undefined
}

function cleanCliPath(value: string | undefined): string {
  const trimmed = (value ?? '').trim()
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1)
  }
  return trimmed
}

async function fileExists(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isFile()
  } catch {
    return false
  }
}

/**
 * Where the CLI is looked for, in order: PATH, then the install locations a
 * GUI launch's thin PATH misses. The native installer puts the launcher in
 * `~/.local/bin` (`%USERPROFILE%\.local\bin\claude.exe` on Windows) per
 * https://code.claude.com/docs/en/setup; Homebrew and npm global directories
 * come from the shared Unix list. Windows resolves `claude.exe` only: an npm
 * `.cmd` shim cannot be spawned without a shell.
 */
async function candidateDirs(platform: NodeJS.Platform, env: NodeJS.ProcessEnv): Promise<string[]> {
  const pathValue = env.PATH ?? env.Path ?? env.path ?? ''
  const dirs = pathValue ? pathValue.split(platform === 'win32' ? ';' : delimiter) : []
  if (platform === 'win32') {
    const home = env.USERPROFILE ?? env.HOME
    if (home) dirs.push(join(home, '.local', 'bin'))
    const localAppData = env.LOCALAPPDATA ?? env.LocalAppData
    if (localAppData) dirs.push(join(localAppData, 'Microsoft', 'WinGet', 'Links'))
  } else {
    dirs.push(...(await commonUnixBinDirs(env)))
  }
  return dirs
}

/** The user's path when it is set and usable, else the first `claude` found. */
export async function resolveClaudeCliPath(
  configuredPath?: string,
  options: ClaudeCliResolutionOptions = {},
): Promise<string> {
  const platform = options.platform ?? process.platform
  const env = options.env ?? process.env
  const executable = platform === 'win32' ? 'claude.exe' : 'claude'
  const configured = cleanCliPath(configuredPath)
  if (configured) {
    // a bare command name resolves through PATH at spawn time
    if (!isAbsolute(configured)) return configured
    const target = (await stat(configured).catch(() => null))?.isDirectory()
      ? join(configured, executable)
      : configured
    if (await fileExists(target)) return target
  }
  for (const directory of await candidateDirs(platform, env)) {
    const cleanDirectory = cleanCliPath(directory)
    if (!cleanDirectory) continue
    const candidate = join(cleanDirectory, executable)
    if (!(await fileExists(candidate))) continue
    if (platform !== 'win32') {
      try {
        await access(candidate)
      } catch {
        continue
      }
    }
    return candidate
  }
  throw new Error(
    `${LABEL}: the claude CLI was not found. Install it and sign in, or set the path to the claude executable.`,
  )
}

// ---------------------------------------------------------------------------
// Process helper
// ---------------------------------------------------------------------------

interface RunResult {
  code: number | null
  stdout: string
  stderr: string
}

function cancelledError(): Error {
  const error = new Error(`${LABEL} request was cancelled`)
  error.name = 'AbortError'
  return error
}

const liveChildren = new Set<{ kill(): unknown }>()

/** Stop every running CLI process (app shutdown, test cleanup). */
export function shutdownClaudePlan(): void {
  for (const child of [...liveChildren]) {
    try {
      child.kill()
    } catch {
      /* already gone */
    }
  }
  liveChildren.clear()
}
process.once('exit', shutdownClaudePlan)

function runCli(
  cliPath: string,
  args: string[],
  options: { cwd?: string; stdin?: string; signal?: AbortSignal; timeoutMs?: number },
): Promise<RunResult> {
  const { signal } = options
  if (signal?.aborted) return Promise.reject(cancelledError())
  return new Promise<RunResult>((resolve, reject) => {
    const child = spawn(cliPath, args, {
      cwd: options.cwd,
      env: claudePlanChildEnv(cliPath),
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    })
    liveChildren.add(child)
    const chunks: Buffer[] = []
    let stdoutBytes = 0
    let stderr = ''
    let settled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const finish = (error: Error | null, result?: RunResult) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      signal?.removeEventListener('abort', onAbort)
      liveChildren.delete(child)
      if (error) {
        try {
          child.kill()
        } catch {
          /* already gone */
        }
        reject(error)
      } else {
        resolve(result!)
      }
    }
    const onAbort = () => finish(cancelledError())
    signal?.addEventListener('abort', onAbort, { once: true })
    if (options.timeoutMs) {
      timer = setTimeout(
        () => finish(new Error(`${LABEL}: the claude CLI did not answer in time`)),
        options.timeoutMs,
      )
      timer.unref?.()
    }
    child.stdout.on('data', (chunk: Buffer) => {
      stdoutBytes += chunk.length
      if (stdoutBytes > MAX_STDOUT_BYTES) {
        finish(new Error(`${LABEL}: the claude CLI wrote more output than expected`))
        return
      }
      chunks.push(chunk)
    })
    child.stderr.on('data', (chunk: Buffer) => {
      stderr = (stderr + chunk.toString()).slice(-DIAGNOSTIC_LIMIT)
    })
    child.once('error', (error: NodeJS.ErrnoException) => {
      finish(
        error.code === 'ENOENT'
          ? new Error(
              `${LABEL}: the claude CLI was not found. Install it and sign in, or set the path to the claude executable.`,
            )
          : error,
      )
    })
    child.once('close', (code) => {
      finish(null, { code, stdout: Buffer.concat(chunks).toString('utf8'), stderr })
    })
    // a child that exits before reading its input must not crash the host (EPIPE)
    child.stdin.on('error', () => undefined)
    child.stdin.end(options.stdin ?? '')
  })
}

// ---------------------------------------------------------------------------
// Sign-in check
// ---------------------------------------------------------------------------

export type ClaudePlanAuth =
  { ok: true } | { ok: false; reason: 'signed-out' | 'not-subscription' | 'unreadable' }

/**
 * Read `claude auth status --json`. Usable only when the CLI is signed in with
 * a claude.ai account against Anthropic's own API. The exit code is not
 * trusted on its own, and account fields (email, organization) are ignored.
 */
export function parseClaudeAuthStatus(stdout: string): ClaudePlanAuth {
  let status: Record<string, unknown>
  try {
    const parsed: unknown = JSON.parse(stdout.trim())
    if (!parsed || typeof parsed !== 'object') return { ok: false, reason: 'unreadable' }
    status = parsed as Record<string, unknown>
  } catch {
    return { ok: false, reason: 'unreadable' }
  }
  if (status.loggedIn !== true) return { ok: false, reason: 'signed-out' }
  if (status.authMethod !== 'claude.ai') return { ok: false, reason: 'not-subscription' }
  if (status.apiProvider !== undefined && status.apiProvider !== 'firstParty') {
    return { ok: false, reason: 'not-subscription' }
  }
  return { ok: true }
}

function authError(auth: Exclude<ClaudePlanAuth, { ok: true }>): Error {
  if (auth.reason === 'signed-out') {
    return new Error(`${LABEL}: the claude CLI is not signed in. ${SIGN_IN_HELP}`)
  }
  if (auth.reason === 'not-subscription') {
    return new Error(
      `${LABEL}: the claude CLI is signed in with an API key or another provider, not a Claude subscription. ${SIGN_IN_HELP}`,
    )
  }
  return new Error(
    `${LABEL}: could not read the sign-in status of the claude CLI. Update the CLI, then try again.`,
  )
}

/**
 * Display-only account details from the same `claude auth status --json`
 * output: the plan name and the signed-in email, both optional. Shown to the
 * user on the connection card; never logged.
 */
export function readClaudeAccount(stdout: string): { plan?: string; email?: string } {
  let status: Record<string, unknown>
  try {
    const parsed: unknown = JSON.parse(stdout.trim())
    if (!parsed || typeof parsed !== 'object') return {}
    status = parsed as Record<string, unknown>
  } catch {
    return {}
  }
  const plans: Record<string, string> = {
    pro: 'Claude Pro',
    max: 'Claude Max',
    team: 'Claude Team',
    enterprise: 'Claude Enterprise',
  }
  const tier =
    typeof status.subscriptionType === 'string' ? status.subscriptionType.toLowerCase() : ''
  const email =
    typeof status.email === 'string' && /^[^\s@]{1,100}@[^\s@]{1,150}$/.test(status.email)
      ? status.email
      : undefined
  return {
    ...(Object.hasOwn(plans, tier) ? { plan: plans[tier] } : {}),
    ...(email ? { email } : {}),
  }
}

const authCheckedAt = new Map<string, number>()

/** Forget cached sign-in checks, after the user signs in or out from the app. */
export function forgetClaudePlanSignIn(): void {
  authCheckedAt.clear()
}

async function ensureSignedIn(cliPath: string, signal?: AbortSignal, fresh = false): Promise<void> {
  const checked = authCheckedAt.get(cliPath)
  if (!fresh && checked !== undefined && Date.now() - checked < AUTH_CACHE_MS) return
  const result = await runCli(cliPath, ['auth', 'status', '--json'], {
    ...(signal ? { signal } : {}),
    timeoutMs: AUTH_STATUS_TIMEOUT_MS,
  })
  const auth = parseClaudeAuthStatus(result.stdout)
  if (!auth.ok) {
    authCheckedAt.delete(cliPath)
    throw authError(auth)
  }
  authCheckedAt.set(cliPath, Date.now())
}

/**
 * Probe for the settings page and the Home banner: resolves with the exact
 * model ids when the CLI is installed and signed in with a subscription, and
 * throws a "not found" or "not signed in" error otherwise.
 */
export async function listClaudePlanModels(cliPath?: string): Promise<CodexModelCatalog> {
  const resolved = await resolveClaudeCliPath(cliPath)
  await ensureSignedIn(resolved, undefined, true)
  return { models: [...CLAUDE_PLAN_MODELS], defaultModel: CLAUDE_PLAN_DEFAULT_MODEL }
}

// ---------------------------------------------------------------------------
// One turn
// ---------------------------------------------------------------------------

/** `--json-schema` falls back to plain text when the schema carries a top-level `$schema`. */
export function claudePlanOutputSchema(tools: AgentToolDef[]): Record<string, unknown> {
  const { $schema: _dialect, ...schema } = codexAppServerOutputSchema(tools)
  return schema
}

/** A model id is passed as an argument, so it must not be able to read as a flag. */
export function claudePlanModelArg(model: string): string {
  const value = model.trim()
  if (!value) return CLAUDE_PLAN_DEFAULT_MODEL
  // a family alias saved before exact ids runs as the model its label names
  const exact = CLAUDE_PLAN_ALIASES[value.toLowerCase()]
  if (exact) return exact
  if (!/^[A-Za-z0-9][A-Za-z0-9._:[\]-]*$/.test(value)) {
    throw new Error(`${LABEL}: "${value}" is not a valid model name`)
  }
  return value
}

/**
 * Arguments of one print-mode turn. The prompt is not here: it goes in on
 * stdin, so document text never shows in a process list or hits an argument
 * length limit.
 * - `--tools ""` removes every built-in tool; `--strict-mcp-config` without
 *   `--mcp-config` loads no MCP server.
 * - `--setting-sources ""` loads no user, project or local settings, so the
 *   user's hooks, plugins and permission rules do not run in our turns.
 * - `--system-prompt` replaces the CLI's coding-agent prompt.
 */
export function claudePlanTurnArgs(model: string, tools: AgentToolDef[]): string[] {
  return [
    '-p',
    '--output-format',
    'json',
    '--json-schema',
    JSON.stringify(claudePlanOutputSchema(tools)),
    '--tools',
    '',
    '--strict-mcp-config',
    '--setting-sources',
    '',
    '--no-session-persistence',
    '--disable-slash-commands',
    '--model',
    claudePlanModelArg(model),
    '--system-prompt',
    BASE_INSTRUCTIONS,
  ]
}

/** The Codex prompt with its one Codex-specific sentence reworded. */
export function buildClaudePlanPrompt(
  system: string,
  messages: AgentMessage[],
  tools: AgentToolDef[],
  maxTokens: number,
): string {
  return buildCodexAppServerPrompt(system, messages, tools, maxTokens).replace(
    'Do not use Codex tools.',
    'Do not use tools of your own.',
  )
}

/** Images would need another input format; say so instead of dropping them. */
export function throwIfClaudePlanImages(messages: AgentMessage[]): void {
  if (messages.some((message) => message.role === 'user' && (message.images?.length ?? 0) > 0)) {
    throw new Error(
      `${LABEL} cannot read images yet. Remove the image, or pick another model for this request.`,
    )
  }
}

function usageCount(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined
}

function usageFrom(value: unknown): AiTokenUsage | undefined {
  if (!value || typeof value !== 'object') return undefined
  const raw = value as Record<string, unknown>
  const fresh = usageCount(raw.input_tokens)
  const cacheRead = usageCount(raw.cache_read_input_tokens)
  const cacheWrite = usageCount(raw.cache_creation_input_tokens)
  const output = usageCount(raw.output_tokens)
  if (fresh === undefined && output === undefined) return undefined
  const usage: AiTokenUsage = {}
  if (fresh !== undefined) usage.inputTokens = fresh + (cacheRead ?? 0) + (cacheWrite ?? 0)
  if (output !== undefined) usage.outputTokens = output
  if (cacheRead !== undefined) usage.cacheReadTokens = cacheRead
  if (cacheWrite !== undefined) usage.cacheWriteTokens = cacheWrite
  return usage
}

export interface ClaudePlanTurn {
  text: string
  toolCalls: AgentToolCall[]
  usage?: AiTokenUsage | undefined
}

/** The CLI's own messages name its product; errors reach the UI, which uses the plain "claude CLI". */
function cliText(value: string, limit = 500): string {
  return value
    .trim()
    .replace(/Claude Code/gi, 'the claude CLI')
    .slice(-limit)
}

function relabel(error: unknown): Error {
  const message = error instanceof Error ? error.message : String(error)
  return new Error(message.replace(/Codex app-server/g, LABEL), { cause: error })
}

/** Turn the CLI's single `--output-format json` result into the bridge's turn. */
export function parseClaudePlanResult(
  stdout: string,
  tools: AgentToolDef[],
  stderr = '',
): ClaudePlanTurn {
  const detail = stderr.trim() ? `: ${cliText(stderr)}` : ''
  let result: Record<string, unknown> | undefined
  const text = stdout.trim()
  for (const candidate of [text, text.split('\n').pop() ?? '']) {
    try {
      const parsed: unknown = JSON.parse(candidate)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        result = parsed as Record<string, unknown>
        break
      }
    } catch {
      /* try the next shape */
    }
  }
  if (!result) throw new Error(`${LABEL}: the claude CLI returned no readable result${detail}`)
  if (result.is_error === true || (result.subtype !== undefined && result.subtype !== 'success')) {
    const message = typeof result.result === 'string' ? cliText(result.result) : ''
    if (/not logged in|\/login/i.test(message)) throw authError({ ok: false, reason: 'signed-out' })
    throw new Error(`${LABEL}: ${message || `the turn failed (${String(result.subtype)})`}`)
  }
  const structured = result.structured_output
  if (!structured || typeof structured !== 'object') {
    throw new Error(
      `${LABEL}: the claude CLI returned no structured output. Update the CLI, then try again.`,
    )
  }
  let turn: { text: string; toolCalls: AgentToolCall[] }
  try {
    turn = parseCodexAppServerTurn(JSON.stringify(structured), tools)
  } catch (error) {
    throw relabel(error)
  }
  return { ...turn, usage: usageFrom(result.usage) }
}

async function runClaudePlanTurn(
  config: AiProviderConfig,
  system: string,
  messages: AgentMessage[],
  tools: AgentToolDef[],
  maxTokens: number,
  signal: AbortSignal,
): Promise<ClaudePlanTurn> {
  throwIfClaudePlanImages(messages)
  const args = claudePlanTurnArgs(config.model, tools)
  const cliPath = await resolveClaudeCliPath(config.cliPath)
  await ensureSignedIn(cliPath, signal)
  // an empty directory of our own: no project instructions or files to pick up
  const cwd = await mkdtemp(join(tmpdir(), TEMP_PREFIX))
  try {
    const result = await runCli(cliPath, args, {
      cwd,
      stdin: buildClaudePlanPrompt(system, messages, tools, maxTokens),
      signal,
    })
    if (!result.stdout.trim()) {
      authCheckedAt.delete(cliPath)
      const detail = cliText(result.stderr)
      throw new Error(
        `${LABEL}: the claude CLI exited (${result.code ?? 'unknown'})${detail ? `: ${detail}` : ''}`,
      )
    }
    try {
      return parseClaudePlanResult(result.stdout, tools, result.stderr)
    } catch (error) {
      // a failed turn may be an expired sign-in: check again next time
      authCheckedAt.delete(cliPath)
      throw error
    }
  } finally {
    await rm(cwd, { recursive: true, force: true }).catch(() => undefined)
  }
}

/**
 * Streaming entry point. The CLI answers once, so the text arrives as a single
 * delta. Nothing is written before the result, hence the long first-byte budget.
 */
export async function streamClaudePlan(
  config: AiProviderConfig,
  system: string,
  messages: AgentMessage[],
  tools: AgentToolDef[],
  maxTokens: number,
  cb: StreamCallbacks,
): Promise<void> {
  const wd = createStreamWatchdog(cb.signal, AI_WATCHDOG_MAX_TIMEOUT_MS, AI_WATCHDOG_MAX_TIMEOUT_MS)
  return wd.guard(async () => {
    // The CLI is silent until it is done, so the renderer's silence watchdog
    // gets a heartbeat while the process runs; the budget above still ends a
    // turn that never returns.
    const heartbeat = setInterval(() => cb.onActivity?.(), HEARTBEAT_MS)
    heartbeat.unref?.()
    let turn: ClaudePlanTurn
    try {
      turn = await runClaudePlanTurn(config, system, messages, tools, maxTokens, wd.signal)
    } finally {
      clearInterval(heartbeat)
    }
    cb.onActivity?.()
    if (turn.text) cb.onDelta(turn.text)
    for (const call of turn.toolCalls) cb.onToolCall(call)
    if (turn.usage) cb.onUsage?.(turn.usage)
  })
}

/** One-shot chat (connection test, naming): no tools, text only. */
export async function chatClaudePlan(
  config: AiProviderConfig,
  system: string,
  user: string,
  signal: AbortSignal,
): Promise<AiChatResponse> {
  const turn = await runClaudePlanTurn(
    config,
    system,
    [{ role: 'user', text: user }],
    [],
    1024,
    signal,
  )
  return turn.text
    ? { ok: true, content: turn.text }
    : { ok: false, error: `${LABEL} returned no content` }
}
