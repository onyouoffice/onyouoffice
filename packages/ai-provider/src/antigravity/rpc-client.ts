/**
 * Newline-delimited JSON-RPC 2.0 over a child's stdio, as the Agent Client
 * Protocol (ACP) uses it. Bounded: one frame may not exceed
 * MAX_ACP_LINE_BYTES, and a child that writes more without a newline is
 * killed instead of growing the buffer.
 */
import { StringDecoder } from 'node:string_decoder'
import { AntigravityError } from './errors'

export const MAX_ACP_LINE_BYTES = 16 * 1024 * 1024
const DEFAULT_REQUEST_TIMEOUT_MS = 30_000
const STDERR_LIMIT = 16_000

export interface AcpReadable {
  on(event: 'data', listener: (chunk: Buffer | string) => void): unknown
  on(event: 'end' | 'close', listener: () => void): unknown
}

export interface AcpWritable {
  write(chunk: string): unknown
  end(): unknown
  on(event: 'error', listener: (error: Error) => void): unknown
}

/** The parts of a ChildProcess the client uses; tests pass a mock. */
export interface AcpChildLike {
  stdin: AcpWritable
  stdout: AcpReadable
  stderr?: AcpReadable | null
  on(
    event: 'close',
    listener: (code: number | null, signal: NodeJS.Signals | null) => void,
  ): unknown
  on(event: 'error', listener: (error: Error) => void): unknown
  kill(signal?: NodeJS.Signals): unknown
}

export interface AcpRpcError {
  code: number
  message: string
  data?: unknown
}

export interface AcpIncomingRequest {
  id: string | number
  method: string
  params: unknown
}

export interface AcpNotification {
  method: string
  params: unknown
}

export interface AcpRpcClientOptions {
  /** Answers a request the agent sends to the client (session/request_permission, …). */
  onRequest?: (request: AcpIncomingRequest) => void
  onNotification?: (notification: AcpNotification) => void
  /** Any byte from the child, for keepalive watchdogs. */
  onActivity?: () => void
  /** The client stopped: process exit, protocol violation or close(). */
  onClose?: (error: Error | undefined) => void
  /** Kills the child's whole process tree; defaults to child.kill(). */
  killTree?: () => void
  requestTimeoutMs?: number
}

interface Pending {
  resolve: (value: unknown) => void
  reject: (error: Error) => void
  timer: ReturnType<typeof setTimeout> | undefined
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}

export class AcpRpcClient {
  private readonly pending = new Map<number, Pending>()
  private nextId = 1
  private closedError: Error | undefined
  private closed = false
  private stderrText = ''
  private readonly decoder = new StringDecoder('utf8')
  private buffer = ''
  private bufferBytes = 0

  constructor(
    private readonly child: AcpChildLike,
    private readonly options: AcpRpcClientOptions = {},
  ) {
    // A write after the child exited raises EPIPE on stdin; without a listener
    // that is an uncaught exception in the host process.
    child.stdin.on('error', (error) => this.shutdown(protocolError(`stdin: ${error.message}`)))
    child.stdout.on('data', (chunk) => this.onData(chunk))
    child.stdout.on('end', () => this.flushTail())
    child.stdout.on('close', () => this.flushTail())
    child.stderr?.on('data', (chunk) => {
      options.onActivity?.()
      if (this.stderrText.length < STDERR_LIMIT) {
        this.stderrText = (this.stderrText + chunk.toString()).slice(0, STDERR_LIMIT)
      }
    })
    child.on('error', (error) => this.shutdown(protocolError(`agy process: ${error.message}`)))
    // 'close' (not 'exit') fires after stdio drained, so a final frame written just before exit is kept.
    child.on('close', (code, signal) => {
      this.flushTail()
      this.shutdown(
        this.closed
          ? undefined
          : protocolError(
              `agy exited (${signal ?? `code ${code ?? 'unknown'}`})${this.stderrText ? `: ${this.stderrText.trim().slice(-2000)}` : ''}`,
            ),
      )
    })
  }

  /** Bounded stderr tail, for diagnostics. */
  get stderr(): string {
    return this.stderrText
  }

  get isClosed(): boolean {
    return this.closed
  }

  request<T = unknown>(
    method: string,
    params?: unknown,
    options: { timeoutMs?: number; signal?: AbortSignal } = {},
  ): Promise<T> {
    if (this.closed)
      return Promise.reject(this.closedError ?? protocolError('ACP client is closed'))
    const id = this.nextId++
    const timeoutMs =
      options.timeoutMs ?? this.options.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS
    return new Promise<T>((resolve, reject) => {
      const entry: Pending = {
        resolve: (value) => resolve(value as T),
        reject,
        timer:
          timeoutMs > 0 && Number.isFinite(timeoutMs)
            ? setTimeout(() => {
                this.pending.delete(id)
                reject(protocolError(`ACP request ${method} timed out after ${timeoutMs} ms`))
              }, timeoutMs)
            : undefined,
      }
      this.pending.set(id, entry)
      if (options.signal) {
        const onAbort = (): void => {
          if (!this.pending.delete(id)) return
          if (entry.timer) clearTimeout(entry.timer)
          reject(new AntigravityError('aborted', `ACP request ${method} was aborted`))
        }
        if (options.signal.aborted) onAbort()
        else options.signal.addEventListener('abort', onAbort, { once: true })
      }
      this.write({ jsonrpc: '2.0', id, method, ...(params === undefined ? {} : { params }) })
    })
  }

  notify(method: string, params?: unknown): void {
    if (this.closed) return
    this.write({ jsonrpc: '2.0', method, ...(params === undefined ? {} : { params }) })
  }

  respond(id: string | number, result: unknown): void {
    if (this.closed) return
    this.write({ jsonrpc: '2.0', id, result })
  }

  respondError(id: string | number, error: AcpRpcError): void {
    if (this.closed) return
    this.write({ jsonrpc: '2.0', id, error })
  }

  /** Orderly stop: end stdin and fail pending requests; the child exits on EOF. */
  close(): void {
    if (this.closed) return
    try {
      this.child.stdin.end()
    } catch {
      /* already gone */
    }
    this.shutdown(undefined)
  }

  /** Hard stop: kill the process tree, then close. */
  kill(reason?: Error): void {
    try {
      if (this.options.killTree) this.options.killTree()
      else this.child.kill('SIGKILL')
    } catch {
      /* already gone */
    }
    this.shutdown(reason)
  }

  private write(message: Record<string, unknown>): void {
    try {
      this.child.stdin.write(`${JSON.stringify(message)}\n`)
    } catch (error) {
      this.shutdown(protocolError(`stdin write failed: ${(error as Error).message}`))
    }
  }

  private onData(chunk: Buffer | string): void {
    if (this.closed) return
    this.options.onActivity?.()
    const bytes = typeof chunk === 'string' ? Buffer.byteLength(chunk, 'utf8') : chunk.length
    this.buffer += typeof chunk === 'string' ? chunk : this.decoder.write(chunk)
    const parts = this.buffer.split('\n')
    this.buffer = parts.pop() ?? ''
    if (parts.length === 0) this.bufferBytes += bytes
    else this.bufferBytes = Buffer.byteLength(this.buffer, 'utf8')
    for (const part of parts) {
      // A complete frame is bounded too, before it is parsed.
      if (
        part.length > MAX_ACP_LINE_BYTES / 4 &&
        Buffer.byteLength(part, 'utf8') > MAX_ACP_LINE_BYTES
      ) {
        this.buffer = ''
        this.bufferBytes = 0
        this.kill(protocolError(`ACP frame exceeded ${MAX_ACP_LINE_BYTES} bytes; agy was stopped`))
        return
      }
      this.handleLine(part)
      if (this.closed) return
    }
    if (this.bufferBytes > MAX_ACP_LINE_BYTES) {
      this.buffer = ''
      this.bufferBytes = 0
      this.kill(
        protocolError(
          `ACP stdout line exceeded ${MAX_ACP_LINE_BYTES} bytes without a newline; agy was stopped`,
        ),
      )
    }
  }

  private flushTail(): void {
    if (this.closed) return
    const tail = this.buffer + this.decoder.end()
    this.buffer = ''
    this.bufferBytes = 0
    if (Buffer.byteLength(tail, 'utf8') > MAX_ACP_LINE_BYTES) {
      this.kill(protocolError(`ACP frame exceeded ${MAX_ACP_LINE_BYTES} bytes; agy was stopped`))
      return
    }
    if (tail.trim()) this.handleLine(tail)
  }

  private handleLine(raw: string): void {
    const line = raw.endsWith('\r') ? raw.slice(0, -1) : raw
    if (!line.trim()) return
    let message: Record<string, unknown> | undefined
    try {
      message = asRecord(JSON.parse(line))
    } catch {
      // agy may print a stray log line; it is not a frame.
      return
    }
    if (!message) return
    try {
      this.dispatch(message)
    } catch (error) {
      // A throwing listener must fail the session, not crash the host.
      this.kill(protocolError(`ACP handler failed: ${(error as Error).message}`))
    }
  }

  private dispatch(message: Record<string, unknown>): void {
    const { id, method } = message
    const hasId = typeof id === 'number' || typeof id === 'string'
    if (typeof method === 'string') {
      if (hasId) {
        if (this.options.onRequest) {
          this.options.onRequest({ id: id as string | number, method, params: message.params })
        } else {
          this.respondError(id as string | number, {
            code: -32601,
            message: `Method not found: ${method}`,
          })
        }
      } else {
        this.options.onNotification?.({ method, params: message.params })
      }
      return
    }
    if (typeof id !== 'number') return
    const entry = this.pending.get(id)
    if (!entry) return
    this.pending.delete(id)
    if (entry.timer) clearTimeout(entry.timer)
    const error = asRecord(message.error)
    if (error) {
      const rpcError = new Error(
        typeof error.message === 'string' ? error.message : 'ACP request failed',
      ) as Error & { code?: unknown; data?: unknown }
      rpcError.code = error.code
      rpcError.data = error.data
      entry.reject(rpcError)
    } else {
      entry.resolve(message.result)
    }
  }

  private shutdown(error: Error | undefined): void {
    if (this.closed) return
    this.closed = true
    this.closedError = error
    const failure = error ?? protocolError('ACP client closed')
    for (const entry of this.pending.values()) {
      if (entry.timer) clearTimeout(entry.timer)
      entry.reject(failure)
    }
    this.pending.clear()
    this.options.onClose?.(error)
  }
}

function protocolError(message: string): AntigravityError {
  return new AntigravityError('protocol', message)
}
