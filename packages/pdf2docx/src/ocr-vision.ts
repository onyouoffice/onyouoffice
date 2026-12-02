/**
 * Node-side OcrEngines backed by the platform system-OCR helper binaries in
 * ocr-helper/ (macOS Vision: vision-ocr.swift; Windows.Media.Ocr:
 * win-ocr.cs). Both helpers speak the same protocol — PNG on stdin, JSON
 * lines with normalized bottom-left boxes and a paper-tone share on stdout —
 * so one spawn wrapper serves every platform.
 *
 * Kept OUT of src/index.ts on purpose: it pulls in node:child_process, which
 * browser/renderer bundles must not see — consumers that run in Node
 * (Electron main, tests, eval scripts) import this module directly and pass
 * the engine via ConvertOptions.ocr.
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { constants as osConstants, setPriority } from 'node:os'
import type { Rect } from './geometry'
import type { OcrEngine, OcrRecognition } from './ocr'

/** helper output caps: a page render is a few MB, JSON a few hundred KB */
const HELPER_MAX_BUFFER = 64 * 1024 * 1024
const HELPER_TIMEOUT_MS = 30_000

interface HelperChar {
  t: string
  b: [number, number, number, number]
}
interface HelperLine {
  t: string
  c: number
  b: [number, number, number, number]
  chars?: HelperChar[]
}

const toRect = (b: [number, number, number, number]): Rect => ({
  x0: b[0],
  y0: b[1],
  x1: b[2],
  y1: b[3],
})

/** helper stdout (JSON) → recognition; null when the output is not the protocol */
function parseHelperOutput(stdout: Buffer): OcrRecognition | null {
  let parsed: { lines?: HelperLine[]; paper?: number }
  try {
    // defense in depth: .NET Framework consoles can prepend a UTF-8 BOM
    const text = stdout.toString('utf8').replace(/^\uFEFF/, '')
    parsed = JSON.parse(text) as { lines?: HelperLine[]; paper?: number }
  } catch {
    return null
  }
  if (!Array.isArray(parsed.lines)) return null
  return {
    lines: parsed.lines.map((l) => ({
      text: l.t,
      confidence: l.c,
      box: toRect(l.b),
      ...(l.chars ? { chars: l.chars.map((c) => ({ text: c.t, box: toRect(c.b) })) } : {}),
    })),
    ...(typeof parsed.paper === 'number' ? { paperShare: parsed.paper } : {}),
  }
}

const helperArgs = (languages?: string[]): string[] =>
  languages && languages.length > 0 ? [languages.join(',')] : []

/** spawn wrapper shared by the platform engines (protocol is identical). Blocks
    the calling thread for the whole recognition: fine for the CLI and the
    conversion worker, not for an Electron main process serving windows. */
function createHelperOcrEngine(helperPath: string, languages?: string[]): OcrEngine {
  return (png: Uint8Array): OcrRecognition | null => {
    const res = spawnSync(helperPath, helperArgs(languages), {
      input: png,
      maxBuffer: HELPER_MAX_BUFFER,
      timeout: HELPER_TIMEOUT_MS,
    })
    if (res.status !== 0 || res.stdout == null) return null
    return parseHelperOutput(res.stdout)
  }
}

/** Why an async helper run produced no recognition. `aborted` is the caller's
    own cancel; every other reason is a failure of this one image. */
export type HelperRunFailure = 'aborted' | 'timeout' | 'overflow' | 'exit' | 'spawn' | 'parse'

export type HelperRunResult =
  { ok: true; recognition: OcrRecognition } | { ok: false; reason: HelperRunFailure }

export interface HelperRunOptions {
  /** Kills the helper and settles with `aborted` */
  signal?: AbortSignal
  /** Kill after this long (default 30 s, same as the sync engine) */
  timeoutMs?: number
  /** Kill once stdout grows past this (default 64 MB, same as the sync engine) */
  maxBuffer?: number
  /** Run the helper below normal scheduling priority where the OS allows (default true) */
  lowPriority?: boolean
}

/**
 * Run one OCR helper process without blocking the calling thread: PNG on
 * stdin, protocol JSON on stdout. Platform-neutral on purpose (the command
 * is whatever binary or interpreter the caller names), so tests can drive it
 * with a fake helper script. Settles exactly once; a timeout, an abort or an
 * oversized output kills the process.
 */
export function runOcrHelper(
  command: string,
  args: readonly string[],
  png: Uint8Array,
  opts: HelperRunOptions = {},
): Promise<HelperRunResult> {
  const { signal } = opts
  if (signal?.aborted) return Promise.resolve({ ok: false, reason: 'aborted' })
  const timeoutMs = opts.timeoutMs ?? HELPER_TIMEOUT_MS
  const maxBuffer = opts.maxBuffer ?? HELPER_MAX_BUFFER
  return new Promise<HelperRunResult>((resolve) => {
    let settled = false
    let failure: HelperRunFailure | null = null
    const chunks: Buffer[] = []
    let size = 0
    let child: ReturnType<typeof spawn>
    try {
      child = spawn(command, [...args], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true })
    } catch {
      resolve({ ok: false, reason: 'spawn' })
      return
    }
    const finish = (result: HelperRunResult): void => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      signal?.removeEventListener('abort', onAbort)
      resolve(result)
    }
    const kill = (reason: HelperRunFailure): void => {
      failure ??= reason
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL')
    }
    const onAbort = (): void => kill('aborted')
    const timer = setTimeout(() => kill('timeout'), timeoutMs)
    signal?.addEventListener('abort', onAbort, { once: true })
    if (opts.lowPriority !== false && child.pid !== undefined) {
      try {
        setPriority(child.pid, osConstants.priority.PRIORITY_BELOW_NORMAL)
      } catch {
        // the helper already exited, or the OS refused: normal priority is fine
      }
    }
    child.on('error', () => {
      // ENOENT/EACCES: no 'close' may follow, so settle here
      kill('spawn')
      finish({ ok: false, reason: failure ?? 'spawn' })
    })
    child.stdout?.on('data', (chunk: Buffer) => {
      if (failure) return
      size += chunk.length
      if (size > maxBuffer) {
        chunks.length = 0
        kill('overflow')
        return
      }
      chunks.push(chunk)
    })
    child.on('close', (code) => {
      if (failure) return finish({ ok: false, reason: failure })
      if (code !== 0) return finish({ ok: false, reason: 'exit' })
      const recognition = parseHelperOutput(Buffer.concat(chunks))
      finish(recognition ? { ok: true, recognition } : { ok: false, reason: 'parse' })
    })
    // a helper that exits before reading its input breaks the pipe: that is the
    // helper's failure, reported through its exit code, never a main-process crash
    child.stdin?.on('error', () => undefined)
    child.stdin?.end(png)
  })
}

/** Non-blocking OcrEngine counterpart: resolves null when this image produced
    no recognition (failure, timeout or abort; the caller's own signal tells an
    abort apart). */
export type AsyncOcrEngine = (
  png: Uint8Array,
  opts?: { signal?: AbortSignal },
) => Promise<OcrRecognition | null>

function createAsyncHelperOcrEngine(helperPath: string, languages?: string[]): AsyncOcrEngine {
  return async (png, opts) => {
    const res = await runOcrHelper(
      helperPath,
      helperArgs(languages),
      png,
      opts?.signal ? { signal: opts.signal } : {},
    )
    return res.ok ? res.recognition : null
  }
}

/**
 * Build an OcrEngine that shells out to the compiled macOS Vision helper.
 * Returns null when the platform or binary cannot serve (caller converts
 * without OCR — scanned pages keep the bitmap fallback).
 *
 * @param helperPath absolute path to the compiled vision-ocr binary
 * @param languages  optional recognition hints, e.g. ['zh-Hans', 'en-US'];
 *                   omit to let Vision auto-detect
 */
export function createVisionOcrEngine(helperPath: string, languages?: string[]): OcrEngine | null {
  if (process.platform !== 'darwin') return null
  if (!existsSync(helperPath)) return null
  return createHelperOcrEngine(helperPath, languages)
}

/**
 * Build an OcrEngine that shells out to the compiled Windows.Media.Ocr
 * helper (win-ocr.exe). Same null-on-unavailable contract as the Vision
 * engine; machines without any OCR recognizer language make the helper exit
 * non-zero, which the wrapper already maps to "no result" per page.
 *
 * @param helperPath absolute path to the compiled win-ocr.exe
 * @param languages  optional BCP-47 hints tried in order, e.g. ['zh-Hans-CN'];
 *                   omit to use the user-profile languages
 */
export function createWindowsOcrEngine(helperPath: string, languages?: string[]): OcrEngine | null {
  if (process.platform !== 'win32') return null
  if (!existsSync(helperPath)) return null
  return createHelperOcrEngine(helperPath, languages)
}

/** Non-blocking Vision engine for processes that must stay responsive (the
    Electron main process). Same availability contract as createVisionOcrEngine. */
export function createVisionOcrEngineAsync(
  helperPath: string,
  languages?: string[],
): AsyncOcrEngine | null {
  if (process.platform !== 'darwin') return null
  if (!existsSync(helperPath)) return null
  return createAsyncHelperOcrEngine(helperPath, languages)
}

/** Non-blocking Windows.Media.Ocr engine; same contract as createWindowsOcrEngine. */
export function createWindowsOcrEngineAsync(
  helperPath: string,
  languages?: string[],
): AsyncOcrEngine | null {
  if (process.platform !== 'win32') return null
  if (!existsSync(helperPath)) return null
  return createAsyncHelperOcrEngine(helperPath, languages)
}
