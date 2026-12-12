/**
 * Finding and launching the Google Antigravity CLI (`agy`) as an unmodified
 * ACP server. The process always runs from the real executable (no shell),
 * with a fixed argument list, a private `--gemini-dir` and an environment
 * without the variables that would switch it to API-key or Vertex billing.
 */
import { execFile, spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { chmod, mkdir, mkdtemp, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { delimiter, dirname, isAbsolute as hostIsAbsolute, join, posix, win32 } from 'node:path'
import { PRODUCT_COMMAND } from '../../../i18n/src/product'
import { commonUnixBinDirs } from '../codex-app-server'
import { AntigravityError } from './errors'

export const AGY_MIN_VERSION = '1.5.0'

/** Variables that make `agy` bill an API key, a Cloud project or Vertex instead of the signed-in plan. */
export const ANTIGRAVITY_BILLING_ENV_VARS = [
  'GEMINI_API_KEY',
  'GOOGLE_API_KEY',
  'GOOGLE_GEMINI_BASE_URL',
  'AGY_ADC_AUTH',
  'GOOGLE_CLOUD_PROJECT',
  'GOOGLE_CLOUD_QUOTA_PROJECT',
  'GOOGLE_CLOUD_LOCATION',
  'GOOGLE_GENAI_USE_VERTEXAI',
] as const

/**
 * Settings written into every isolated `--gemini-dir`; never read from the
 * user's own profile. `toolPermission: 'request-review'` is the execution-mode
 * lock: no auto-approve mode, so every tool goes through
 * `session/request_permission`. The runner also re-checks the ACP session mode
 * (modes.ts), and no launch passes `--agent` or an auto-approve flag.
 */
export const ANTIGRAVITY_REVIEW_PERMISSION = 'request-review'

export const ANTIGRAVITY_ISOLATED_SETTINGS = Object.freeze({
  toolPermission: ANTIGRAVITY_REVIEW_PERMISSION,
  allowNonWorkspaceAccess: false,
  enableTerminalSandbox: true,
  useG1Credits: false,
  notifications: false,
})

const VERSION_TIMEOUT_MS = 10_000
const ISOLATED_PREFIX = `${PRODUCT_COMMAND}-agy-`

/** Strip quotes a user may paste around a path. */
function cleanPath(value: string | undefined): string {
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

/** Copy of `base` without billing variables (case-insensitive, for Windows) and with the CLI's folder first on PATH. */
export function antigravityChildEnv(
  base: NodeJS.ProcessEnv = process.env,
  cliPath?: string,
  platform: NodeJS.Platform = process.platform,
): NodeJS.ProcessEnv {
  const blocked = new Set<string>(ANTIGRAVITY_BILLING_ENV_VARS)
  const env: NodeJS.ProcessEnv = {}
  for (const [key, value] of Object.entries(base)) {
    if (blocked.has(key.toUpperCase())) continue
    env[key] = value
  }
  if (platform === 'win32' && !env.HOME && env.USERPROFILE) env.HOME = env.USERPROFILE
  if (cliPath && hostIsAbsolute(cliPath)) {
    const key = Object.keys(env).find((name) => name.toLowerCase() === 'path') ?? 'PATH'
    const current = env[key]
    env[key] = current
      ? `${dirname(cliPath)}${platform === 'win32' ? ';' : delimiter}${current}`
      : dirname(cliPath)
  }
  return env
}

export interface AntigravityLaunchOptions {
  geminiDir: string
  /** One worker process per ACP session (panel runs). */
  processPerSession?: boolean
  /** Terminal-restricted sandbox (panel runs). */
  sandbox?: boolean
}

/** The fixed `agy acp` argument list. Nothing user-supplied is appended. */
export function antigravityLaunchArgs(options: AntigravityLaunchOptions): string[] {
  const args = ['acp']
  if (options.processPerSession) args.push('--process-per-session')
  if (options.sandbox) args.push('--sandbox')
  args.push(
    '--disable-telemetry',
    '--include-default-customizations=false',
    '--gemini-dir',
    options.geminiDir,
  )
  return args
}

/**
 * Interactive Google sign-in; `agy` exits when it is done. It runs with an
 * isolated `--gemini-dir` like every other launch, so hooks, plugins and
 * settings in the user's own `~/.gemini` never load during sign-in. The
 * credential itself goes to the OS keyring, which an isolated directory still
 * reaches (the status probe reads the sign-in through one).
 */
export function antigravityLoginArgs(geminiDir: string): string[] {
  return [
    'acp',
    '--login',
    '--disable-telemetry',
    '--include-default-customizations=false',
    '--gemini-dir',
    geminiDir,
  ]
}

/**
 * Sign-out is the one launch without `--gemini-dir`: the ACP `logout` call has
 * to clear the CLI's own auth store, and with an isolated directory it would
 * sign out of an empty profile. The process only runs `initialize` and
 * `logout`, never a session or a tool, and default customizations stay off.
 */
export function antigravityLogoutArgs(): string[] {
  return ['acp', '--disable-telemetry', '--include-default-customizations=false']
}

/** `1.5.28`, `agy 1.5.28`, `v1.5.28 (abc)` → `1.5.28`. */
export function parseAgyVersion(output: string): string | null {
  const match = /(?:^|[^\d.])v?(\d+)\.(\d+)\.(\d+)(?![\d])/.exec(` ${output}`)
  return match ? `${match[1]}.${match[2]}.${match[3]}` : null
}

/** Numeric per segment: 1.5.10 > 1.5.9. */
export function compareVersions(a: string, b: string): number {
  const left = a.split('.').map((part) => Number.parseInt(part, 10) || 0)
  const right = b.split('.').map((part) => Number.parseInt(part, 10) || 0)
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0)
    if (diff !== 0) return diff < 0 ? -1 : 1
  }
  return 0
}

async function isFile(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isFile()
  } catch {
    return false
  }
}

export interface AgyResolutionOptions {
  env?: NodeJS.ProcessEnv
  platform?: NodeJS.Platform
}

/**
 * The `agy` executable: a configured absolute path first, then PATH and the
 * usual install folders (a Dock-launched app inherits a minimal PATH). On
 * Windows only a real `.exe` is accepted: a `.cmd` shim would need a shell.
 */
export async function resolveAgyCliPath(
  configuredPath?: string,
  options: AgyResolutionOptions = {},
): Promise<string> {
  const platform = options.platform ?? process.platform
  const env = options.env ?? process.env
  const name = platform === 'win32' ? 'agy.exe' : 'agy'
  const isAbsolute =
    platform === process.platform
      ? hostIsAbsolute
      : platform === 'win32'
        ? win32.isAbsolute
        : posix.isAbsolute
  const configured = cleanPath(configuredPath)
  if (configured) {
    if (!isAbsolute(configured)) {
      throw new AntigravityError('cli-missing', 'The agy path must be absolute.')
    }
    const info = await stat(configured).catch(() => null)
    const candidate = info?.isDirectory() ? join(configured, name) : configured
    if (platform === 'win32' && !candidate.toLowerCase().endsWith('.exe')) {
      throw new AntigravityError('cli-missing', 'On Windows the agy path must point to agy.exe.')
    }
    if (await isFile(candidate)) return candidate
    throw new AntigravityError('cli-missing', `agy was not found at ${candidate}.`)
  }
  const pathValue = env.PATH ?? env.Path ?? env.path ?? ''
  const directories = pathValue ? pathValue.split(platform === 'win32' ? ';' : delimiter) : []
  if (platform !== 'win32') directories.push(...(await commonUnixBinDirs(env)))
  for (const directory of directories) {
    const clean = cleanPath(directory)
    if (!clean || !isAbsolute(clean)) continue
    const candidate = join(clean, name)
    if (await isFile(candidate)) return candidate
  }
  throw new AntigravityError(
    'cli-missing',
    'Google Antigravity CLI (agy) was not found. Install it, or set the path to the agy executable.',
  )
}

/** Runs `<cli> --version` without a shell; injectable for tests. */
export type VersionReader = (cliPath: string, env: NodeJS.ProcessEnv) => Promise<string>

export const readAgyVersionOutput: VersionReader = (cliPath, env) =>
  new Promise((resolve, reject) => {
    execFile(
      cliPath,
      ['--version'],
      { env, timeout: VERSION_TIMEOUT_MS, windowsHide: true, shell: false, maxBuffer: 64 * 1024 },
      (error, stdout, stderr) => {
        if (error) reject(error)
        else resolve(`${stdout}\n${stderr}`)
      },
    )
  })

export interface AgyInstallation {
  path: string
  version: string
}

/** Locate `agy` and require at least AGY_MIN_VERSION. */
export async function locateAgy(
  configuredPath?: string,
  options: AgyResolutionOptions & { readVersion?: VersionReader } = {},
): Promise<AgyInstallation> {
  const path = await resolveAgyCliPath(configuredPath, options)
  const env = antigravityChildEnv(options.env ?? process.env, path, options.platform)
  let output: string
  try {
    output = await (options.readVersion ?? readAgyVersionOutput)(path, env)
  } catch (error) {
    throw new AntigravityError(
      'cli-missing',
      `agy did not report its version: ${(error as Error).message}`,
    )
  }
  const version = parseAgyVersion(output)
  if (!version) throw new AntigravityError('cli-missing', 'agy did not report a version number.')
  if (compareVersions(version, AGY_MIN_VERSION) < 0) {
    throw new AntigravityError(
      'cli-outdated',
      `agy ${version} is older than the supported ${AGY_MIN_VERSION}. Run "agy update".`,
    )
  }
  return { path, version }
}

export interface IsolatedAgyDir {
  /** Temporary root (mode 0700); removed by cleanup(). */
  root: string
  /** Passed as `--gemini-dir`. */
  geminiDir: string
  /** Empty working directory used as the ACP session cwd. */
  workDir: string
  cleanup(): Promise<void>
}

async function writePrivateFile(path: string, content: string): Promise<void> {
  await writeFile(path, content, { encoding: 'utf8', mode: 0o600 })
  // The mode above is filtered by the umask; set it explicitly.
  await chmod(path, 0o600).catch(() => undefined)
}

/**
 * A fresh private directory per process: user hooks, plugins, settings and
 * MCP servers from the user's own profile never load, while the OS keyring
 * sign-in still works. It also ends up holding the session transcript and the
 * MCP bearer token, so callers must run cleanup() when the process ends.
 */
export async function createIsolatedAgyDir(parent: string = tmpdir()): Promise<IsolatedAgyDir> {
  const root = await mkdtemp(join(parent, ISOLATED_PREFIX))
  await chmod(root, 0o700).catch(() => undefined)
  const geminiDir = join(root, 'gemini')
  const workDir = join(root, 'work')
  await mkdir(join(geminiDir, 'antigravity-cli'), { recursive: true, mode: 0o700 })
  await mkdir(join(geminiDir, 'config'), { recursive: true, mode: 0o700 })
  await mkdir(workDir, { recursive: true, mode: 0o700 })
  await writePrivateFile(
    join(geminiDir, 'antigravity-cli', 'settings.json'),
    `${JSON.stringify(ANTIGRAVITY_ISOLATED_SETTINGS, null, 2)}\n`,
  )
  return {
    root,
    geminiDir,
    workDir,
    cleanup: () => rm(root, { recursive: true, force: true }),
  }
}

export interface McpConfigServer {
  name: string
  url: string
  token: string
  tools: string[]
  timeoutSeconds: number
}

/** Path of the private MCP config inside an isolated `--gemini-dir`. */
export function mcpConfigPath(geminiDir: string): string {
  return join(geminiDir, 'config', 'mcp_config.json')
}

/**
 * MCP servers go through the isolated config file rather than ACP
 * `session/new`, because only the file honors `timeoutSeconds` (agy otherwise
 * drops a tool call after 180 s).
 */
export async function writeMcpConfig(geminiDir: string, server: McpConfigServer): Promise<string> {
  const path = mcpConfigPath(geminiDir)
  await mkdir(dirname(path), { recursive: true, mode: 0o700 })
  const tools: Record<string, { eager: boolean; background: string }> = {}
  for (const tool of server.tools) tools[tool] = { eager: true, background: 'off' }
  const config = {
    mcpServers: {
      [server.name]: {
        serverUrl: server.url,
        headers: { Authorization: `Bearer ${server.token}` },
        timeoutSeconds: server.timeoutSeconds,
        enabledTools: server.tools,
        tools,
      },
    },
  }
  await writePrivateFile(path, `${JSON.stringify(config, null, 2)}\n`)
  return path
}

export type SpawnImpl = typeof spawn

/** Every live `agy` this process started, with the kill that stops its whole tree. */
const liveAgy = new Map<object, () => void>()

/**
 * Track a spawned `agy` until it exits, so app shutdown can stop it.
 * Returns the untrack function (call it once the child is known to be gone).
 */
export function trackAgyProcess(
  child: { once(event: 'exit' | 'close', listener: () => void): unknown },
  killTree: () => void,
): () => void {
  const untrack = (): void => {
    liveAgy.delete(child)
  }
  liveAgy.set(child, killTree)
  child.once('exit', untrack)
  child.once('close', untrack)
  return untrack
}

/** Number of tracked live `agy` processes (diagnostics and tests). */
export function liveAgyProcessCount(): number {
  return liveAgy.size
}

/** Kill every tracked `agy` tree now (synchronously started) and forget them. */
export function killTrackedAgyProcesses(): void {
  const kills = [...liveAgy.values()]
  liveAgy.clear()
  for (const kill of kills) {
    try {
      kill()
    } catch {
      /* one failed kill must not spare the rest */
    }
  }
}

/** Start `agy` directly (no shell). POSIX children lead their own process group so the tree can be killed. */
export function spawnAgy(
  cliPath: string,
  args: string[],
  options: {
    cwd: string
    env: NodeJS.ProcessEnv
    platform?: NodeJS.Platform
    spawnImpl?: SpawnImpl
  },
): ChildProcessWithoutNullStreams {
  const platform = options.platform ?? process.platform
  return (options.spawnImpl ?? spawn)(cliPath, args, {
    cwd: options.cwd,
    env: options.env,
    shell: false,
    windowsHide: true,
    detached: platform !== 'win32',
    stdio: ['pipe', 'pipe', 'pipe'],
  }) as ChildProcessWithoutNullStreams
}

/** Kill a child and everything it started (`--process-per-session` workers). */
export function killProcessTree(
  child: { pid?: number | undefined; kill(signal?: NodeJS.Signals): unknown },
  options: {
    platform?: NodeJS.Platform
    spawnImpl?: SpawnImpl
    killGroup?: (pid: number, signal: NodeJS.Signals) => void
    /** Reports a tree kill that failed (the direct kill has already been tried). */
    onFailure?: (error: Error) => void
  } = {},
): void {
  const platform = options.platform ?? process.platform
  const pid = child.pid
  const directKill = (): void => {
    try {
      child.kill('SIGKILL')
    } catch {
      /* already gone */
    }
  }
  if (pid !== undefined) {
    try {
      if (platform === 'win32') {
        const killer = (options.spawnImpl ?? spawn)('taskkill', ['/PID', String(pid), '/T', '/F'], {
          shell: false,
          windowsHide: true,
          stdio: 'ignore',
        })
        let reported = false
        const fail = (reason: string): void => {
          if (reported) return
          reported = true
          // Never let the tree survive silently: kill the direct child and say so.
          directKill()
          options.onFailure?.(new Error(`taskkill could not stop agy (pid ${pid}): ${reason}`))
        }
        killer.on('error', (error: Error) => fail(error.message))
        killer.on('exit', (code: number | null, signal: NodeJS.Signals | null) => {
          // 128: the process had already exited, which is the outcome we wanted.
          if (code !== 0 && code !== 128)
            fail(signal ? `signal ${signal}` : `exit code ${code ?? 'unknown'}`)
        })
        return
      }
      ;(options.killGroup ?? ((target, signal) => process.kill(target, signal)))(-pid, 'SIGKILL')
      return
    } catch (error) {
      if (platform === 'win32') {
        directKill()
        options.onFailure?.(new Error(`taskkill could not start: ${(error as Error).message}`))
        return
      }
      /* POSIX: the group is gone; fall through to the direct kill */
    }
  }
  directKill()
}
