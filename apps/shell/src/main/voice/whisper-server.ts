/**
 * Runs whisper.cpp's whisper-server as a separate local process and sends it audio.
 *
 * Adapted from OpenWhispr (https://github.com/OpenWhispr/openwhispr),
 * src/helpers/whisperServer.js, src/helpers/transcriptionTimeout.js and the port/process
 * helpers in src/utils/serverUtils.js and src/utils/process.js at commit 6d4a7d3.
 * Copyright (c) 2024 OpenWhispr Team. MIT License, full text in tools/notices/openwhispr.txt.
 *
 * Changes: ported to TypeScript with the binary locations injected (no Electron import).
 * Removed the CUDA/Vulkan GPU packs and their fallback cascade (the bundled macOS build uses
 * Metal itself), the remote/LAN server, FFmpeg conversion (only 16 kHz mono PCM16 WAV is
 * accepted), the enterprise policy gate, the sidecar pid file and the debug logger. Upstream
 * logged response previews and the first audio bytes; nothing about the audio or transcript
 * is logged here. The server is not spawned detached and the shell kills it on will-quit and
 * after ten idle minutes; a pid file (as upstream) lets the next launch reap a server left
 * behind by a crash or force-quit, after checking the process is still that server.
 */
import { execFile, spawn, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import net from 'node:net'
import os from 'node:os'
import { basename, dirname, win32 as winPath } from 'node:path'
import {
  DEFAULT_WHISPER_VAD_CONFIG,
  sanitizeWhisperVadConfig,
  type WhisperVadConfig,
} from './whisper-vad-config'
import { isPcm16Mono16kWav } from './wav-format'

const STARTUP_TIMEOUT_MS = 30000
const HEALTH_CHECK_INTERVAL_MS = 5000
const HEALTH_CHECK_TIMEOUT_MS = 2000
const STOP_TIMEOUT_MS = 5000
const DEFAULT_WHISPER_THREADS = 4
const MAX_AUTO_WHISPER_THREADS = 12
const MAX_MANUAL_WHISPER_THREADS = 64
const AUTO_THREAD_RATIO = 0.75
// Decoder anti-hallucination thresholds sent with /inference requests. whisper.cpp's
// defaults (entropy 2.4, logprob -1.0) let a mostly-silent 30s decode window pass the
// repetition check and emit training-data outro boilerplate ("Thank you for watching").
// Upstream measured these values cutting the hallucinated-tail rate from 2.25% to 0.06%
// over 4,814 real dictations.
export const INFERENCE_DECODER_FIELDS = Object.freeze({
  entropy_thold: '2.8',
  logprob_thold: '-1.25',
})

// Floor keeps short dictations on a 5-minute budget; 10x real time covers big models on
// slow CPUs; a 24-hour ceiling stays under the 32-bit setTimeout limit.
const TRANSCRIPTION_TIMEOUT_FLOOR_MS = 300000
const TRANSCRIPTION_TIMEOUT_PER_AUDIO_SECOND_MS = 10000
const UNKNOWN_DURATION_TIMEOUT_MS = 3600000
const TRANSCRIPTION_TIMEOUT_CEILING_MS = 86400000
export const PCM16_MONO_16K_BYTES_PER_SECOND = 16000 * 2

export function computeTranscriptionTimeoutMs(estimatedDurationSeconds: number): number {
  if (!Number.isFinite(estimatedDurationSeconds) || estimatedDurationSeconds <= 0) {
    return UNKNOWN_DURATION_TIMEOUT_MS
  }
  return Math.min(
    TRANSCRIPTION_TIMEOUT_CEILING_MS,
    Math.max(
      TRANSCRIPTION_TIMEOUT_FLOOR_MS,
      Math.ceil(estimatedDurationSeconds * TRANSCRIPTION_TIMEOUT_PER_AUDIO_SECOND_MS),
    ),
  )
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function parsePositiveInteger(value: unknown): number | null {
  const normalized = String(value ?? '').trim()
  if (!/^\d+$/.test(normalized)) return null
  const parsed = Number(normalized)
  return parsed > 0 ? parsed : null
}

export interface ThreadResolution {
  threads: number | null
  source: string
  availableParallelism: number
}

export function resolveWhisperThreads(
  options: { threads?: unknown } = {},
  runtime: { availableParallelism?: unknown; env?: Record<string, string | undefined> } = {},
): ThreadResolution {
  const availableParallelism =
    parsePositiveInteger(runtime.availableParallelism) || os.availableParallelism()

  const explicitThreads = parsePositiveInteger(options.threads)
  if (explicitThreads) {
    return {
      threads: clamp(explicitThreads, 1, MAX_MANUAL_WHISPER_THREADS),
      source: 'options',
      availableParallelism,
    }
  }

  const env = runtime.env || process.env
  const envThreads = env.WHISPER_THREADS
  const shouldAutoTune = !envThreads || String(envThreads).trim().toLowerCase() === 'auto'
  if (!shouldAutoTune) {
    const parsedEnvThreads = parsePositiveInteger(envThreads)
    if (parsedEnvThreads) {
      return {
        threads: clamp(parsedEnvThreads, 1, MAX_MANUAL_WHISPER_THREADS),
        source: 'env',
        availableParallelism,
      }
    }
  }

  const autoThreads = clamp(
    Math.floor(availableParallelism * AUTO_THREAD_RATIO),
    DEFAULT_WHISPER_THREADS,
    MAX_AUTO_WHISPER_THREADS,
  )
  if (autoThreads <= DEFAULT_WHISPER_THREADS) {
    return {
      threads: null,
      source: shouldAutoTune ? 'default' : 'invalid-env',
      availableParallelism,
    }
  }
  return {
    threads: autoThreads,
    source: shouldAutoTune ? 'auto' : 'invalid-env-auto',
    availableParallelism,
  }
}

function shouldFallbackToDefaultThreads(resolution: ThreadResolution): boolean {
  return (
    !!resolution.threads &&
    (resolution.source === 'auto' || resolution.source === 'invalid-env-auto')
  )
}

export interface ServerArgsInput {
  modelPath: string
  port: number
  /** secret prefix for every route; the server answers 404 anywhere else */
  requestPath?: string | undefined
  language?: string | null | undefined
  threads?: number | null | undefined
  vadEnabled?: boolean | undefined
  vadModelPath?: string | null | undefined
  vadConfig?: Partial<WhisperVadConfig> | null | undefined
}

export function buildWhisperServerArgs({
  modelPath,
  port,
  requestPath,
  language,
  threads,
  vadEnabled = false,
  vadModelPath = null,
  vadConfig,
}: ServerArgsInput): string[] {
  const args = ['--model', modelPath, '--host', '127.0.0.1', '--port', String(port)]
  if (requestPath) args.push('--request-path', requestPath)
  if (threads) args.push('--threads', String(threads))

  // whisper.cpp defaults to English when --language is omitted;
  // explicitly pass "auto" to enable language auto-detection
  args.push('--language', language || 'auto')

  // whisper.cpp v1.9.x forces max_len=60 when unset, so the server wraps segments at 60
  // characters on a token boundary and breaks words mid-word. Raising max_len switches the
  // wrap off without --no-timestamps, which would make whisper.cpp skip whole 30s windows.
  args.push('--max-len', '4096')

  if (vadEnabled && vadModelPath) {
    const cfg = sanitizeWhisperVadConfig(vadConfig || DEFAULT_WHISPER_VAD_CONFIG)
    args.push(
      '--vad',
      '--vad-model',
      vadModelPath,
      '--vad-threshold',
      String(cfg.threshold),
      '--vad-min-speech-duration-ms',
      String(cfg.minSpeechDurationMs),
      '--vad-min-silence-duration-ms',
      String(cfg.minSilenceDurationMs),
      '--vad-max-speech-duration-s',
      String(cfg.maxSpeechDurationS),
      '--vad-speech-pad-ms',
      String(cfg.speechPadMs),
      '--vad-samples-overlap',
      String(cfg.samplesOverlap),
    )
  }
  return args
}

/** Upstream's per-platform binary name: both mac arches can share one resources folder. */
export function whisperServerBinaryName(
  platform: NodeJS.Platform = process.platform,
  arch: string = process.arch,
): string {
  const platformArch = `${platform}-${arch}`
  return platform === 'win32'
    ? `whisper-server-${platformArch}.exe`
    : `whisper-server-${platformArch}`
}

/**
 * How to hand the model to whisper-server. On Windows the server reads its command line in
 * the system code page, so a model under a profile folder with characters outside it (a
 * Korean user name on an English system, say) arrives mangled and fails to open. There the
 * server starts in the model's folder and gets the plain ASCII file name instead.
 */
export function modelLaunch(
  modelPath: string,
  binaryDir: string,
  platform: NodeJS.Platform = process.platform,
): { modelArg: string; cwd: string } {
  // eslint-disable-next-line no-control-regex
  if (platform === 'win32' && /[^\x00-\x7f]/.test(modelPath)) {
    const name = winPath.basename(modelPath)
    // eslint-disable-next-line no-control-regex
    if (!/[^\x00-\x7f]/.test(name)) return { modelArg: name, cwd: winPath.dirname(modelPath) }
  }
  return { modelArg: modelPath, cwd: binaryDir }
}

/** a free loopback port the system picks, so the server's port is not guessable */
function freeLoopbackPort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = net.createServer()
    s.once('error', reject)
    s.listen(0, '127.0.0.1', () => {
      const address = s.address()
      const port = typeof address === 'object' && address ? address.port : 0
      s.close(() => (port ? resolve(port) : reject(new Error('No free loopback port'))))
    })
  })
}

/**
 * A random route prefix per start. whisper-server has no authentication and answers every
 * origin (CORS *), so any web page could otherwise reach it on localhost: without the
 * prefix every route is a 404.
 */
export function newRequestPath(): string {
  return `/${randomBytes(16).toString('hex')}`
}

/** whisper-server's health route answers {"status":"ok"} once the model is loaded */
export function isHealthyResponse(statusCode: number | undefined, body: string): boolean {
  if (statusCode !== 200) return false
  try {
    return (JSON.parse(body) as { status?: unknown }).status === 'ok'
  } catch {
    return false
  }
}

function killProcess(proc: ChildProcess | null, signal: NodeJS.Signals = 'SIGTERM'): void {
  if (!proc || proc.exitCode !== null) return
  try {
    if (process.platform === 'win32' && signal === 'SIGKILL' && proc.pid) {
      const taskkill = spawn('taskkill', ['/pid', String(proc.pid), '/f', '/t'], {
        stdio: 'ignore',
        windowsHide: true,
      })
      taskkill.on('error', () => {})
    } else {
      proc.kill(signal)
    }
  } catch {
    // Process may already be dead
  }
}

function abortError(message: string): Error {
  const error = new Error(message)
  error.name = 'AbortError'
  return error
}

export interface WhisperServerStartOptions {
  language?: string | null
  threads?: unknown
  vadEnabled?: boolean
  vadModelPath?: string | null
  vadConfig?: Partial<WhisperVadConfig> | null
}

export interface WhisperTranscribeOptions {
  language?: string | null
  initialPrompt?: string | null
  signal?: AbortSignal
  skipDecoderThresholds?: boolean
}

export interface WhisperServerManagerOptions {
  /** absolute candidates for the whisper-server binary, tried in order */
  readonly binaryCandidates: () => readonly string[]
  /** where the running server's pid is recorded, so a crash does not leave it behind */
  readonly pidFile?: () => string
}

interface PidRecord {
  pid: number
  binary: string
  port: number
}

function readPidRecord(file: string): PidRecord | null {
  try {
    const raw = JSON.parse(readFileSync(file, 'utf8')) as Partial<PidRecord>
    if (
      Number.isInteger(raw.pid) &&
      (raw.pid as number) > 0 &&
      typeof raw.binary === 'string' &&
      raw.binary &&
      Number.isInteger(raw.port)
    )
      return raw as PidRecord
  } catch {
    // missing or unreadable: nothing to reap
  }
  return null
}

function run(file: string, args: string[]): Promise<string> {
  return new Promise((resolve) => {
    execFile(file, args, { windowsHide: true, timeout: 5000 }, (error, stdout) =>
      resolve(error ? '' : String(stdout)),
    )
  })
}

/**
 * Is `record.pid` still the whisper-server this app started? A pid can be reused by an
 * unrelated program after a reboot, so the process must run our binary (and, where the
 * command line is visible, on the recorded port).
 */
export async function isRecordedServer(record: PidRecord): Promise<boolean> {
  const name = basename(record.binary)
  if (process.platform === 'win32') {
    const out = await run('tasklist', ['/FI', `PID eq ${record.pid}`, '/FO', 'CSV', '/NH'])
    const image = /^"([^"]+)"/.exec(out.trim())?.[1] ?? ''
    return image.toLowerCase() === name.toLowerCase()
  }
  const command = (await run('ps', ['-p', String(record.pid), '-o', 'command='])).trim()
  return command.includes(name) && command.includes(`--port ${record.port}`)
}

/**
 * Kill a whisper-server recorded in `file` by an earlier run that did not stop it (a crash
 * or force-quit), then remove the record. Resolves true when one was killed.
 */
export async function reapStaleWhisperServer(file: string): Promise<boolean> {
  const record = readPidRecord(file)
  if (!record) {
    rmSync(file, { force: true })
    return false
  }
  let killed = false
  if (record.pid !== process.pid && (await isRecordedServer(record))) {
    try {
      if (process.platform === 'win32') {
        await run('taskkill', ['/pid', String(record.pid), '/f', '/t'])
      } else {
        process.kill(record.pid, 'SIGKILL')
      }
      killed = true
    } catch {
      // already gone
    }
  }
  rmSync(file, { force: true })
  return killed
}

export class WhisperServerManager {
  private process: ChildProcess | null = null
  private readonly hostname = '127.0.0.1'
  port: number | null = null
  /** the secret route prefix of the running server ('' when none) */
  requestPath = ''
  ready = false
  modelPath: string | null = null
  private startupPromise: Promise<void> | null = null
  private healthCheckInterval: ReturnType<typeof setInterval> | null = null
  private cachedServerBinaryPath: string | null = null
  private stopRequested = false
  private startSignature = ''
  private staleReap: Promise<unknown> | null = null

  constructor(private readonly options: WhisperServerManagerOptions) {}

  getServerBinaryPath(): string | null {
    if (this.cachedServerBinaryPath && existsSync(this.cachedServerBinaryPath)) {
      return this.cachedServerBinaryPath
    }
    for (const candidate of this.options.binaryCandidates()) {
      if (existsSync(candidate)) {
        this.cachedServerBinaryPath = candidate
        return candidate
      }
    }
    return null
  }

  isAvailable(): boolean {
    return this.getServerBinaryPath() !== null
  }

  /** Kill a server an earlier run left behind (once per manager; later calls share it). */
  reapStale(): Promise<unknown> {
    const file = this.options.pidFile?.()
    if (!file) return Promise.resolve(false)
    return (this.staleReap ??= reapStaleWhisperServer(file).catch(() => false))
  }

  private writePidFile(child: ChildProcess, binary: string, port: number): void {
    const file = this.options.pidFile?.()
    if (!file || !child.pid) return
    try {
      writeFileSync(file, JSON.stringify({ pid: child.pid, binary, port }), { mode: 0o600 })
    } catch {
      // best effort: without it a crash may leave the server running until reboot
    }
  }

  private removePidFile(pid: number | undefined): void {
    const file = this.options.pidFile?.()
    if (!file || !pid) return
    if (readPidRecord(file)?.pid === pid) rmSync(file, { force: true })
  }

  findAvailablePort(): Promise<number> {
    return freeLoopbackPort()
  }

  async start(modelPath: string, options: WhisperServerStartOptions = {}): Promise<void> {
    if (this.startupPromise) return this.startupPromise

    const threadResolution = resolveWhisperThreads(options)
    const signature = JSON.stringify({
      modelPath,
      threads: threadResolution.threads,
      vad: options.vadEnabled === true && !!options.vadModelPath,
      language: options.language || 'auto',
    })
    if (this.ready && this.process && this.startSignature === signature) return

    if (this.process) await this.stop()

    this.startupPromise = this.doStart(modelPath, options, threadResolution)
    try {
      await this.startupPromise
      this.startSignature = signature
    } finally {
      this.startupPromise = null
    }
  }

  private async doStart(
    modelPath: string,
    options: WhisperServerStartOptions,
    threadResolution: ThreadResolution,
  ): Promise<void> {
    this.stopRequested = false
    const serverBinary = this.getServerBinaryPath()
    if (!serverBinary) throw new Error('whisper-server binary not found')
    if (!existsSync(modelPath)) throw new Error('Model file not found')
    await this.reapStale()

    this.port = await this.findAvailablePort()
    this.requestPath = newRequestPath()
    this.modelPath = modelPath

    const serverBinaryDir = dirname(serverBinary)
    const launch = modelLaunch(modelPath, serverBinaryDir)
    const args = buildWhisperServerArgs({
      modelPath: launch.modelArg,
      port: this.port,
      requestPath: this.requestPath,
      language: options.language,
      threads: threadResolution.threads,
      vadEnabled: options.vadEnabled === true,
      vadModelPath: options.vadModelPath || null,
      vadConfig: options.vadConfig,
    })
    const pathSep = process.platform === 'win32' ? ';' : ':'
    const spawnEnv = { ...process.env, PATH: serverBinaryDir + pathSep + (process.env.PATH || '') }

    const child = spawn(serverBinary, args, {
      stdio: ['ignore', 'ignore', 'pipe'],
      windowsHide: true,
      env: spawnEnv,
      cwd: launch.cwd,
    })
    this.process = child
    this.writePidFile(child, serverBinary, this.port)

    // Kept only to explain a failed start; the server prints model and system info here,
    // never audio or transcript text.
    let stderrBuffer = ''
    let exitCode: number | null = null
    child.stderr?.on('data', (data: Buffer) => {
      if (stderrBuffer.length < 64 * 1024) stderrBuffer += data.toString()
    })
    child.on('error', () => {
      this.ready = false
    })
    child.on('close', (code) => {
      exitCode = code
      this.removePidFile(child.pid)
      if (this.process === child) {
        this.ready = false
        this.process = null
        this.stopHealthCheck()
      }
    })

    try {
      await this.waitForReady(() => ({ stderr: stderrBuffer, exitCode }), STARTUP_TIMEOUT_MS)
    } catch (err) {
      if ((err as { isStopped?: boolean }).isStopped) throw err
      if (shouldFallbackToDefaultThreads(threadResolution)) {
        await this.stop()
        this.stopRequested = false
        return this.doStart(modelPath, options, {
          threads: null,
          source: 'auto-fallback',
          availableParallelism: threadResolution.availableParallelism,
        })
      }
      await this.stop()
      throw err
    }
    this.startHealthCheck()
  }

  async waitForReady(
    getProcessInfo: () => { stderr: string; exitCode: number | null },
    timeoutMs = STARTUP_TIMEOUT_MS,
  ): Promise<void> {
    const startTime = Date.now()
    // Poll every 100ms during startup (faster than ongoing health checks at 5000ms)
    const STARTUP_POLL_INTERVAL_MS = 100
    while (Date.now() - startTime < timeoutMs) {
      if (this.stopRequested) {
        throw Object.assign(new Error('whisper-server startup interrupted by stop'), {
          isStopped: true,
        })
      }
      if (!this.process || this.process.killed) {
        const info = getProcessInfo()
        const stderr = info.stderr ? info.stderr.trim().slice(-200) : ''
        const details = stderr || (info.exitCode !== null ? `exit code: ${info.exitCode}` : '')
        throw new Error(
          `whisper-server process died during startup${details ? `: ${details}` : ''}`,
        )
      }
      if (await this.checkHealth()) {
        this.ready = true
        return
      }
      await new Promise((resolve) => setTimeout(resolve, STARTUP_POLL_INTERVAL_MS))
    }
    throw new Error(`whisper-server failed to start within ${timeoutMs}ms`)
  }

  checkHealth(): Promise<boolean> {
    return new Promise((resolve) => {
      if (!this.port) {
        resolve(false)
        return
      }
      const req = http.request(
        {
          hostname: this.hostname,
          port: this.port,
          path: `${this.requestPath}/health`,
          method: 'GET',
          timeout: HEALTH_CHECK_TIMEOUT_MS,
        },
        (res) => {
          // another program on the port, or the model still loading, is not ready
          let body = ''
          res.setEncoding('utf8')
          res.on('data', (chunk: string) => {
            if (body.length < 1024) body += chunk
          })
          res.on('end', () => resolve(isHealthyResponse(res.statusCode, body)))
          res.on('error', () => resolve(false))
        },
      )
      req.on('error', () => resolve(false))
      req.on('timeout', () => {
        req.destroy()
        resolve(false)
      })
      req.end()
    })
  }

  private startHealthCheck(): void {
    this.stopHealthCheck()
    this.healthCheckInterval = setInterval(async () => {
      if (!this.process) {
        this.stopHealthCheck()
        return
      }
      if (!(await this.checkHealth())) this.ready = false
    }, HEALTH_CHECK_INTERVAL_MS)
    this.healthCheckInterval.unref?.()
  }

  private stopHealthCheck(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval)
      this.healthCheckInterval = null
    }
  }

  async transcribe(
    audio: Uint8Array,
    options: WhisperTranscribeOptions = {},
  ): Promise<Record<string, unknown>> {
    if (!this.ready || !this.process) throw new Error('whisper-server is not running')
    const { language, initialPrompt, signal, skipDecoderThresholds } = options
    if (signal?.aborted) throw abortError('whisper-server transcription cancelled')
    // whisper.cpp wants 16 kHz mono PCM16; the renderer records exactly that.
    if (!isPcm16Mono16kWav(audio)) throw new Error('Audio must be 16 kHz mono PCM16 WAV')

    const boundary = `----WhisperBoundary${Date.now()}`
    const parts: (string | Uint8Array)[] = []
    parts.push(
      `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="file"; filename="audio.wav"\r\n` +
        `Content-Type: audio/wav\r\n\r\n`,
    )
    parts.push(audio)
    parts.push('\r\n')
    parts.push(
      `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="language"\r\n\r\n` +
        `${language || 'auto'}\r\n`,
    )
    if (!skipDecoderThresholds) {
      for (const [name, value] of Object.entries(INFERENCE_DECODER_FIELDS)) {
        parts.push(
          `--${boundary}\r\n` +
            `Content-Disposition: form-data; name="${name}"\r\n\r\n` +
            `${value}\r\n`,
        )
      }
    }
    if (initialPrompt) {
      parts.push(
        `--${boundary}\r\n` +
          `Content-Disposition: form-data; name="prompt"\r\n\r\n` +
          `${initialPrompt}\r\n`,
      )
    }
    parts.push(
      `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="response_format"\r\n\r\n` +
        `json\r\n`,
    )
    parts.push(`--${boundary}--\r\n`)
    const body = Buffer.concat(
      parts.map((part) => (typeof part === 'string' ? Buffer.from(part) : Buffer.from(part))),
    )
    return this.postInference(body, boundary, signal)
  }

  private postInference(
    body: Buffer,
    boundary: string,
    signal?: AbortSignal,
  ): Promise<Record<string, unknown>> {
    // Multipart boilerplate adds under a kilobyte, so body length tracks audio length.
    const timeoutMs = computeTranscriptionTimeoutMs(body.length / PCM16_MONO_16K_BYTES_PER_SECOND)
    return new Promise((resolve, reject) => {
      if (signal?.aborted) {
        reject(abortError('whisper-server request cancelled'))
        return
      }
      const req = http.request(
        {
          hostname: this.hostname,
          port: this.port ?? undefined,
          path: `${this.requestPath}/inference`,
          method: 'POST',
          headers: {
            'Content-Type': `multipart/form-data; boundary=${boundary}`,
            'Content-Length': body.length,
          },
          timeout: timeoutMs,
        },
        (res) => {
          let data = ''
          res.setEncoding('utf8')
          res.on('data', (chunk: string) => {
            data += chunk
          })
          res.on('end', () => {
            removeAbortListener()
            if (res.statusCode !== 200) {
              reject(new Error(`whisper-server returned status ${res.statusCode}`))
              return
            }
            try {
              resolve(JSON.parse(data) as Record<string, unknown>)
            } catch {
              reject(new Error('Failed to parse whisper-server response'))
            }
          })
        },
      )
      // whisper-server has no mid-inference cancellation: destroying the
      // request frees this pipeline immediately, but the server finishes its
      // in-flight decode on its own.
      const onAbort = () => {
        req.destroy()
        reject(abortError('whisper-server request cancelled'))
      }
      signal?.addEventListener('abort', onAbort, { once: true })
      const removeAbortListener = () => signal?.removeEventListener('abort', onAbort)
      req.on('error', (error) => {
        removeAbortListener()
        reject(new Error(`whisper-server request failed: ${error.message}`))
      })
      req.on('timeout', () => {
        removeAbortListener()
        req.destroy()
        reject(new Error('whisper-server request timed out'))
      })
      req.write(body)
      req.end()
    })
  }

  async stop(): Promise<void> {
    this.stopRequested = true
    this.stopHealthCheck()
    const proc = this.process
    this.ready = false
    this.startSignature = ''
    if (!proc) return
    killProcess(proc, 'SIGTERM')
    await new Promise<void>((resolve) => {
      const timeout = setTimeout(() => {
        killProcess(proc, 'SIGKILL')
        resolve()
      }, STOP_TIMEOUT_MS)
      if (proc.exitCode !== null || proc.signalCode !== null) {
        clearTimeout(timeout)
        resolve()
        return
      }
      proc.once('close', () => {
        clearTimeout(timeout)
        resolve()
      })
    })
    if (this.process === proc) this.process = null
    this.port = null
    this.requestPath = ''
    this.modelPath = null
  }

  /** Synchronous kill for app quit, where an await may not finish. */
  killNow(): void {
    this.stopHealthCheck()
    const pid = this.process?.pid
    killProcess(this.process, 'SIGKILL')
    this.removePidFile(pid)
    this.process = null
    this.ready = false
  }
}
