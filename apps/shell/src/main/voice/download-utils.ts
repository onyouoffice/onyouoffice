/**
 * Resumable, verified downloads for the speech models.
 *
 * Adapted from OpenWhispr (https://github.com/OpenWhispr/openwhispr),
 * src/helpers/downloadUtils.js at commit 6d4a7d3.
 * Copyright (c) 2024 OpenWhispr Team. MIT License, full text in tools/notices/openwhispr.txt.
 *
 * Changes: ported to TypeScript. The HTTP request goes through an injected transport
 * (Electron's `net` in the app, Node's http/https in tests and tooling) so this module has
 * no Electron dependency. A missing or malformed expected SHA-256 is now an error instead of
 * a skipped check. Removed the zip/tar extraction helpers (whisper models are single files),
 * fetchJson and the debug logger.
 */
import { createReadStream, createWriteStream, promises as fsPromises } from 'node:fs'
import type { WriteStream } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { pipeline, type Readable } from 'node:stream'

const PROGRESS_THROTTLE_MS = 100
const DEFAULT_MAX_RETRIES = 3
const MAX_BACKOFF_MS = 30000
const STALL_TIMEOUT_MS = 30000
const STALE_TMP_AGE_MS = 24 * 60 * 60 * 1000 // 24 hours

const RETRYABLE_CODES = new Set([
  'ECONNRESET',
  'ETIMEDOUT',
  'EPIPE',
  'EAI_AGAIN',
  'ECONNREFUSED',
  'ENOTFOUND',
  'ERR_STREAM_PREMATURE_CLOSE',
  'ERR_DOWNLOAD_INCOMPLETE',
])

const TLS_ERROR_CODES = new Set([
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'SELF_SIGNED_CERT_IN_CHAIN',
  'CERT_HAS_EXPIRED',
  'ERR_TLS_CERT_ALTNAME_INVALID',
  'CERT_UNTRUSTED',
])

export interface DownloadError extends Error {
  code?: string
  isAbort?: boolean
  isHttpError?: boolean
  isTlsError?: boolean
  statusCode?: number
}

export interface TransportResponse {
  readonly statusCode: number
  readonly headers: Record<string, string | string[] | undefined>
  readonly body: Readable
}

/** One GET request. Redirects are followed by the transport. */
export interface TransportRequest {
  readonly response: Promise<TransportResponse>
  abort(): void
}

export type DownloadTransport = (url: string, headers: Record<string, string>) => TransportRequest

/** Plain cancellation flag shared by a download and its caller (upstream's createDownloadSignal). */
export interface DownloadSignal {
  aborted: boolean
  onAbort: (() => void) | null
}

export interface DownloadOptions {
  readonly transport: DownloadTransport
  readonly userAgent: string
  readonly expectedSha256: string
  readonly expectedSize?: number
  readonly maxRetries?: number
  readonly signal?: DownloadSignal
  readonly onProgress?: (downloadedBytes: number, totalBytes: number) => void
}

function withProps(error: Error, props: Partial<DownloadError>): DownloadError {
  return Object.assign(error, props)
}

const cancelled = (): DownloadError => withProps(new Error('Download cancelled'), { isAbort: true })

function isTlsError(error: DownloadError): boolean {
  return (
    TLS_ERROR_CODES.has(error.code ?? '') ||
    (error.message ?? '').includes('unable to get local issuer certificate')
  )
}

function isRetryable(error: DownloadError): boolean {
  if (error.isAbort || error.isHttpError || isTlsError(error)) return false
  return RETRYABLE_CODES.has(error.code ?? '')
}

function headerValue(headers: TransportResponse['headers'], name: string): string | undefined {
  const raw = headers[name]
  return Array.isArray(raw) ? raw[0] : raw
}

function backoffDelay(attempt: number): number {
  return Math.min(1000 * Math.pow(2, attempt), MAX_BACKOFF_MS)
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

interface AttemptOptions {
  transport: DownloadTransport
  userAgent: string
  onProgress?: ((downloadedBytes: number, totalBytes: number) => void) | undefined
  signal?: DownloadSignal | undefined
  startOffset: number
  expectedSize: number
}

function downloadAttempt(
  url: string,
  tempPath: string,
  options: AttemptOptions,
): Promise<{ downloadedSize: number; totalSize: number }> {
  const { onProgress, signal, startOffset, expectedSize } = options

  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(cancelled())
      return
    }

    const headers: Record<string, string> = { 'User-Agent': options.userAgent }
    if (startOffset > 0) headers['Range'] = `bytes=${startOffset}-`

    let request: TransportRequest | null = null
    let activeFile: WriteStream | null = null
    let stallTimer: ReturnType<typeof setTimeout> | null = null
    let downloadedSize = startOffset
    let totalSize = 0
    let lastProgressUpdate = 0
    let settled = false

    const cleanup = (): Promise<void> => {
      if (stallTimer) {
        clearTimeout(stallTimer)
        stallTimer = null
      }
      if (request) {
        request.abort()
        request = null
      }
      if (!activeFile) return Promise.resolve()
      const file = activeFile
      activeFile = null
      if (file.closed) return Promise.resolve()
      // createWriteStream() opens asynchronously. Wait for close so callers
      // never unlink the temp path before a pending open can recreate it.
      return new Promise((done) => {
        file.once('close', () => done())
        file.destroy()
      })
    }

    const fail = (error: DownloadError) => {
      if (settled) return
      settled = true
      if (signal) signal.onAbort = null
      void cleanup().then(() => reject(error))
    }

    if (signal) signal.onAbort = () => fail(cancelled())

    request = options.transport(url, headers)
    request.response.then(
      (response) => {
        if (settled) {
          response.body.resume()
          return
        }
        if (signal?.aborted) {
          response.body.resume()
          fail(cancelled())
          return
        }

        const statusCode = response.statusCode
        let file: WriteStream
        if (statusCode === 200 && startOffset > 0) {
          // Server doesn't support Range — restart from beginning
          downloadedSize = 0
          file = createWriteStream(tempPath, { flags: 'w' })
          totalSize = parseInt(headerValue(response.headers, 'content-length') ?? '', 10) || 0
        } else if (statusCode === 206) {
          file = createWriteStream(tempPath, { flags: 'a' })
          const contentRange = headerValue(response.headers, 'content-range')
          const match = contentRange?.match(/\/(\d+)$/)
          if (match) totalSize = parseInt(match[1] ?? '', 10)
          if (!totalSize) {
            const contentLength =
              parseInt(headerValue(response.headers, 'content-length') ?? '', 10) || 0
            totalSize = startOffset + contentLength
          }
        } else if (statusCode === 200) {
          file = createWriteStream(tempPath, { flags: 'w' })
          totalSize = parseInt(headerValue(response.headers, 'content-length') ?? '', 10) || 0
        } else {
          response.body.resume()
          fail(withProps(new Error(`HTTP ${statusCode}`), { isHttpError: true, statusCode }))
          return
        }
        activeFile = file

        // Fall back to caller-provided expected size when Content-Length is missing
        if (totalSize <= 0 && expectedSize > 0) totalSize = expectedSize

        const resetStallTimer = () => {
          if (stallTimer) clearTimeout(stallTimer)
          stallTimer = setTimeout(() => {
            fail(
              withProps(new Error('Download stalled — no data received for 30s'), {
                code: 'ETIMEDOUT',
              }),
            )
          }, STALL_TIMEOUT_MS)
        }
        resetStallTimer()

        const emitProgress = () => {
          if (!onProgress) return
          const now = Date.now()
          if (
            now - lastProgressUpdate >= PROGRESS_THROTTLE_MS ||
            (totalSize > 0 && downloadedSize >= totalSize)
          ) {
            lastProgressUpdate = now
            onProgress(downloadedSize, totalSize)
          }
        }

        response.body.on('data', (chunk: Uint8Array) => {
          if (signal?.aborted) {
            fail(cancelled())
            return
          }
          downloadedSize += chunk.length
          resetStallTimer()
          emitProgress()
        })

        pipeline(response.body, file, (err) => {
          if (settled) return
          if (stallTimer) {
            clearTimeout(stallTimer)
            stallTimer = null
          }
          if (signal) signal.onAbort = null
          if (err) {
            fail(signal?.aborted ? cancelled() : (err as DownloadError))
          } else if (totalSize > 0 && downloadedSize < totalSize) {
            fail(
              withProps(
                new Error(`Download incomplete: received ${downloadedSize} of ${totalSize} bytes`),
                { code: 'ERR_DOWNLOAD_INCOMPLETE' },
              ),
            )
          } else {
            settled = true
            resolve({ downloadedSize, totalSize })
          }
        })
      },
      (err: DownloadError) => {
        if (signal?.aborted) fail(cancelled())
        else if (isTlsError(err))
          fail(
            withProps(new Error(`Certificate error: ${err.message}`), {
              code: 'TLS_ERROR',
              isTlsError: true,
            }),
          )
        else fail(err)
      },
    )
  })
}

export async function verifyFileSha256(
  filePath: string,
  expectedSha256: string,
  signal?: DownloadSignal,
): Promise<void> {
  if (!/^[a-f0-9]{64}$/.test(expectedSha256)) throw new Error('Invalid expected SHA-256')
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(filePath)) {
    if (signal?.aborted) throw cancelled()
    hash.update(chunk as Buffer)
  }
  if (hash.digest('hex') !== expectedSha256) {
    throw withProps(new Error('Model SHA-256 verification failed'), {
      code: 'ERR_MODEL_INTEGRITY',
    })
  }
}

export async function downloadFile(
  url: string,
  destPath: string,
  options: DownloadOptions,
): Promise<string> {
  const { onProgress, maxRetries = DEFAULT_MAX_RETRIES, signal, expectedSize = 0 } = options
  // Refuse before any byte is fetched: there would be nothing to check the file against.
  if (!/^[a-f0-9]{64}$/.test(options.expectedSha256)) throw new Error('Invalid expected SHA-256')

  const tempPath = `${destPath}.tmp`

  let startOffset = 0
  try {
    const stats = await fsPromises.stat(tempPath)
    if (stats.size > 0) startOffset = stats.size
  } catch {
    // No existing temp file
  }

  let lastError: DownloadError | null = null

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (signal?.aborted) throw cancelled()

    if (attempt > 0) {
      await sleep(backoffDelay(attempt - 1))
      // Update startOffset from temp file in case partial data was written
      try {
        const stats = await fsPromises.stat(tempPath)
        if (stats.size > 0) startOffset = stats.size
      } catch {
        startOffset = 0
      }
    }

    try {
      try {
        await downloadAttempt(url, tempPath, {
          transport: options.transport,
          userAgent: options.userAgent,
          onProgress,
          signal,
          startOffset,
          expectedSize,
        })
      } catch (error) {
        // A temp file that is already whole (the app quit while hashing it) gets 416 for
        // a Range request past its end; the hash check below decides if it is complete.
        if (!((error as DownloadError).statusCode === 416 && startOffset > 0)) throw error
      }

      await verifyFileSha256(tempPath, options.expectedSha256, signal)
      if (signal?.aborted) throw cancelled()

      // Atomic move to final path
      try {
        await fsPromises.rename(tempPath, destPath)
      } catch (renameError) {
        if ((renameError as DownloadError).code === 'EXDEV') {
          await fsPromises.copyFile(tempPath, destPath)
          await fsPromises.unlink(tempPath).catch(() => {})
        } else {
          throw renameError
        }
      }
      return destPath
    } catch (error) {
      lastError = error as DownloadError
      if (lastError.isAbort) {
        await fsPromises.unlink(tempPath).catch(() => {})
        throw lastError
      }
      if (!isRetryable(lastError) || attempt >= maxRetries) {
        await fsPromises.unlink(tempPath).catch(() => {})
        throw lastError
      }
    }
  }

  await fsPromises.unlink(tempPath).catch(() => {})
  throw lastError ?? new Error('Download failed')
}

export function createDownloadSignal(): { signal: DownloadSignal; abort: () => void } {
  const signal: DownloadSignal = { aborted: false, onAbort: null }
  return {
    signal,
    abort() {
      signal.aborted = true
      if (typeof signal.onAbort === 'function') signal.onAbort()
    },
  }
}

export function createDownloadInProgressError(model: string, activeModel: string): DownloadError {
  return Object.assign(new Error('A model is already being downloaded'), {
    code: 'DOWNLOAD_IN_PROGRESS',
    details: { model, activeModel },
  })
}

export async function validateFileSize(
  filePath: string,
  expectedSizeBytes: number,
  tolerancePercent = 10,
): Promise<number> {
  const stats = await fsPromises.stat(filePath)
  const minSize = expectedSizeBytes * (1 - tolerancePercent / 100)
  if (stats.size < minSize) {
    await fsPromises.unlink(filePath).catch(() => {})
    throw withProps(
      new Error(
        `Download appears corrupted: file is ${Math.round(stats.size / 1_000_000)}MB, ` +
          `expected at least ${Math.round(minSize / 1_000_000)}MB`,
      ),
      { code: 'ERR_FILE_TOO_SMALL' },
    )
  }
  return stats.size
}

export async function cleanupStaleDownloads(directory: string): Promise<void> {
  try {
    const entries = await fsPromises.readdir(directory)
    const now = Date.now()
    for (const entry of entries) {
      if (!entry.endsWith('.tmp')) continue
      const fullPath = join(directory, entry)
      try {
        const stats = await fsPromises.stat(fullPath)
        if (now - stats.mtimeMs > STALE_TMP_AGE_MS) await fsPromises.unlink(fullPath)
      } catch {
        // Skip files we can't stat or delete
      }
    }
  } catch {
    // Directory may not exist yet
  }
}

export async function checkDiskSpace(
  directory: string,
  requiredBytes: number,
): Promise<{ ok: boolean; availableBytes: number }> {
  try {
    const stats = await fsPromises.statfs(directory)
    const availableBytes = stats.bavail * stats.bsize
    return { ok: availableBytes >= requiredBytes, availableBytes }
  } catch {
    // statfs not supported or directory doesn't exist — skip check
    return { ok: true, availableBytes: Infinity }
  }
}
