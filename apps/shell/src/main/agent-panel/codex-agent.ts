/**
 * Codex agent: drives the user's own installed, signed-in `codex` CLI through
 * `codex app-server` (JSON-RPC over stdio), the same transport the Codex plan
 * provider uses, but as a real agent: one process per panel session, a thread
 * whose cwd is the chosen folder, the workspace-write sandbox and the
 * "untrusted" approval policy. Command and file-change approvals come back as
 * server requests and are answered from the panel's Allow once / Deny cards.
 *
 * Sign-in stays in the CLI (started from Settings › AI Model); `account/read` is the only check
 * and no account fields leave this file.
 */
import { delimiter, dirname, isAbsolute } from 'node:path'
import {
  attachBoundedRpcStdout,
  codexAppServerLaunchArgs,
  resolveCodexCliPath,
} from '@genoffice/ai-provider/codex-app-server'
import { PRODUCT_COMMAND, PRODUCT_NAME } from '@genoffice/i18n'
import type { AgentEvent, AgentToolStatus } from '../../shared/agent-panel-api'
import { spawnAgentProcess, type AgentProcess } from './agent-process'
import {
  INTERRUPT_GRACE_MS,
  type AgentLaunch,
  type AgentSession,
  type AgentSessionOptions,
} from './agent-session'
import { PermissionBroker } from './permission-broker'
import { clip, displayPath } from './tool-summary'

const REQUEST_TIMEOUT_MS = 60_000
const DIAGNOSTIC_LIMIT = 8_000

type Json = Record<string, unknown>

function obj(value: unknown): Json | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Json) : undefined
}

function str(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

/** Thread settings: work in the folder, write only inside it, ask before anything else. */
export function codexAgentThreadParams(cwd: string): Json {
  return {
    cwd,
    approvalPolicy: 'untrusted',
    sandbox: 'workspace-write',
    ephemeral: true,
  }
}

/**
 * The thread's effective settings, as the server echoes them: a user or managed
 * config can override what was asked for. The panel refuses a thread that
 * would never ask or that can write anywhere, since its cards would then not
 * stand between the agent and the machine.
 */
export function codexUnsafeThread(started: Json | undefined): string | null {
  const policy = started?.approvalPolicy
  const sandbox = str(obj(started?.sandbox)?.type)
  if (policy === 'never') {
    return 'The codex CLI is set never to ask for approval (approval_policy = "never"). Change that in your Codex settings to use it here.'
  }
  if (sandbox === 'dangerFullAccess') {
    return 'The codex CLI is set to full disk access (sandbox_mode = "danger-full-access"). Change that in your Codex settings to use it here.'
  }
  return null
}

export function codexAgentEnv(cliPath: string, source = process.env): NodeJS.ProcessEnv {
  const env = { ...source }
  if (process.platform === 'win32' && !env.HOME && env.USERPROFILE) env.HOME = env.USERPROFILE
  if (isAbsolute(cliPath)) {
    const key = Object.keys(env).find((name) => name.toLowerCase() === 'path') ?? 'PATH'
    env[key] = `${dirname(cliPath)}${delimiter}${env[key] ?? ''}`
  }
  return env
}

function itemStatus(value: unknown): AgentToolStatus {
  if (value === 'completed') return 'completed'
  if (value === 'failed' || value === 'declined') return 'failed'
  return 'in_progress'
}

interface TrackedItem {
  title: string
  detail?: string
}

interface Pending {
  resolve: (value: unknown) => void
  reject: (error: Error) => void
  timer: ReturnType<typeof setTimeout>
}

export class CodexAgentSession implements AgentSession {
  readonly kind = 'codex' as const
  readonly cwd: string
  private readonly emit: (event: AgentEvent) => void
  private readonly broker: PermissionBroker
  private readonly options: AgentSessionOptions
  private proc: AgentProcess | null = null
  private starting: Promise<void> | null = null
  private closed = false
  private busy = false
  private cancelling = false
  private stopping = false
  private stderr = ''
  private nextId = 1
  private readonly pending = new Map<number, Pending>()
  private threadId = ''
  private turnId = ''
  private readonly streamed = new Set<string>()
  /** tool items by id, so an approval card can show what it is about */
  private readonly items = new Map<string, TrackedItem>()
  /** server request id -> broker request id */
  private readonly serverRequests = new Map<string, string>()
  private interruptTimer: ReturnType<typeof setTimeout> | undefined

  constructor(options: AgentSessionOptions) {
    this.options = options
    this.cwd = options.cwd
    this.emit = options.emit
    this.broker = new PermissionBroker(options.emit)
  }

  get pid(): number | undefined {
    return this.proc?.pid
  }

  async prompt(text: string): Promise<void> {
    if (this.closed) throw new Error('This agent session is closed.')
    if (this.busy) throw new Error('The agent is still working. Stop it or wait for the reply.')
    this.busy = true
    try {
      await this.ensureProcess()
      const result = obj(
        await this.request('turn/start', {
          threadId: this.threadId,
          input: [{ type: 'text', text, text_elements: [] }],
        }),
      )
      const id = obj(result?.turn)?.id
      if (typeof id === 'string') this.turnId = id
    } catch (error) {
      this.busy = false
      throw error
    }
  }

  async cancel(): Promise<void> {
    if (!this.busy || !this.proc) return
    this.cancelling = true
    this.broker.cancelAll()
    if (this.threadId && this.turnId) {
      void this.request('turn/interrupt', { threadId: this.threadId, turnId: this.turnId }).catch(
        () => undefined,
      )
    }
    clearTimeout(this.interruptTimer)
    this.interruptTimer = setTimeout(() => {
      if (this.busy) void this.stopProcess()
    }, this.options.interruptGraceMs ?? INTERRUPT_GRACE_MS)
    this.interruptTimer.unref?.()
  }

  respondPermission(requestId: string, allow: boolean): boolean {
    return this.broker.answer(requestId, allow)
  }

  async close(): Promise<void> {
    if (this.closed) return
    this.closed = true
    this.broker.cancelAll()
    await this.starting?.catch(() => undefined)
    await this.stopProcess()
  }

  // -------------------------------------------------------------------------

  private async stopProcess(): Promise<void> {
    const proc = this.proc
    if (!proc) return
    this.stopping = true
    clearTimeout(this.interruptTimer)
    await proc.stop(this.options.stopGraceMs)
  }

  private async ensureProcess(): Promise<void> {
    if (this.proc && !this.proc.exited && this.threadId) return
    if (!this.starting) {
      this.starting = this.startProcess().finally(() => {
        this.starting = null
      })
    }
    await this.starting
  }

  private async resolveLaunch(): Promise<AgentLaunch> {
    if (this.options.launch) return this.options.launch
    return { command: await resolveCodexCliPath(this.options.cliPath), prefixArgs: [] }
  }

  private async startProcess(): Promise<void> {
    this.emit({ type: 'starting' })
    const launch = await this.resolveLaunch().catch(() => {
      throw new Error('The codex CLI was not found. Install it and sign in, then try again.')
    })
    const proc = spawnAgentProcess(
      launch.command,
      [...launch.prefixArgs, ...codexAppServerLaunchArgs()],
      { cwd: this.cwd, env: codexAgentEnv(launch.command) },
    )
    this.proc = proc
    this.stopping = false
    this.stderr = ''
    this.threadId = ''
    attachBoundedRpcStdout(
      proc.child,
      (line) => this.onLine(line),
      () => {
        this.emit({ type: 'error', message: 'The codex CLI wrote more output than expected.' })
        void this.stopProcess()
      },
    )
    proc.child.stderr.on('data', (chunk: Buffer) => {
      this.stderr = (this.stderr + chunk.toString('utf8')).slice(-DIAGNOSTIC_LIMIT)
    })
    proc.child.once('error', (error: NodeJS.ErrnoException) => {
      this.stderr +=
        error.code === 'ENOENT' ? '\nThe codex CLI was not found.' : `\n${error.message}`
    })
    void proc.done.then(() => this.onExit(proc))

    await this.request('initialize', {
      clientInfo: { name: PRODUCT_COMMAND, title: PRODUCT_NAME, version: '0.1.0' },
      capabilities: { experimentalApi: false, requestAttestation: false },
    })
    this.notify('initialized')
    const account = obj(await this.request('account/read', { refreshToken: false }))
    if (account && !account.account && account.requiresOpenaiAuth === true) {
      await this.stopProcess()
      throw new Error(
        'Codex is not signed in. Sign in to ChatGPT in Settings › Models, then try again.',
      )
    }
    const started = obj(await this.request('thread/start', codexAgentThreadParams(this.cwd)))
    const threadId = obj(started?.thread)?.id
    if (typeof threadId !== 'string') throw new Error('The codex CLI did not start a conversation.')
    const unsafe = codexUnsafeThread(started)
    if (unsafe) {
      await this.stopProcess()
      throw new Error(unsafe)
    }
    this.threadId = threadId
  }

  private onExit(proc: AgentProcess): void {
    if (this.proc !== proc) return
    this.proc = null
    // gone before the thread existed: the failing prompt() reports it instead
    const duringStart = !this.threadId
    this.threadId = ''
    clearTimeout(this.interruptTimer)
    const detail = clip(this.stderr, 500)
    const exitError = new Error(`The codex CLI stopped${detail ? `: ${detail}` : '.'}`)
    for (const entry of this.pending.values()) {
      clearTimeout(entry.timer)
      entry.reject(exitError)
    }
    this.pending.clear()
    this.serverRequests.clear()
    this.broker.cancelAll()
    if (duringStart) {
      this.cancelling = false
      this.stopping = false
      return
    }
    const wasBusy = this.busy
    this.busy = false
    if (wasBusy) {
      if (this.stopping || this.cancelling) {
        this.emit({ type: 'turn-end', stopReason: 'cancelled' })
      } else {
        this.emit({ type: 'error', message: exitError.message })
        this.emit({ type: 'turn-end', stopReason: 'error' })
      }
    }
    this.cancelling = false
    this.stopping = false
    this.emit({ type: 'closed' })
  }

  private write(message: unknown): void {
    const proc = this.proc
    if (!proc || proc.exited || !proc.child.stdin.writable) {
      throw new Error('The codex CLI is not running.')
    }
    proc.child.stdin.write(`${JSON.stringify(message)}\n`)
  }

  private notify(method: string, params?: unknown): void {
    this.write(params === undefined ? { method } : { method, params })
  }

  private request(method: string, params: unknown): Promise<unknown> {
    const id = this.nextId++
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error(`The codex CLI did not answer in time (${method}).`))
      }, REQUEST_TIMEOUT_MS)
      timer.unref?.()
      this.pending.set(id, { resolve, reject, timer })
      try {
        this.write({ method, id, params })
      } catch (error) {
        clearTimeout(timer)
        this.pending.delete(id)
        reject(error instanceof Error ? error : new Error(String(error)))
      }
    })
  }

  private reply(id: unknown, result: unknown): void {
    try {
      this.write({ id, result })
    } catch {
      /* process gone; the request died with it */
    }
  }

  private replyError(id: unknown, message: string): void {
    try {
      this.write({ id, error: { code: -32601, message } })
    } catch {
      /* process gone */
    }
  }

  private onLine(line: string): void {
    let message: Json
    try {
      const parsed = obj(JSON.parse(line))
      if (!parsed) return
      message = parsed
    } catch {
      return
    }
    const method = typeof message.method === 'string' ? message.method : ''
    if (method && message.id !== undefined) {
      this.onServerRequest(method, message.id, obj(message.params) ?? {})
      return
    }
    if (typeof message.id === 'number') {
      const entry = this.pending.get(message.id)
      if (!entry) return
      clearTimeout(entry.timer)
      this.pending.delete(message.id)
      if (message.error !== undefined) {
        const error = obj(message.error)
        entry.reject(new Error(str(error?.message) || 'The codex CLI reported an error.'))
      } else {
        entry.resolve(message.result)
      }
      return
    }
    if (method) this.onNotification(method, obj(message.params) ?? {})
  }

  private onServerRequest(method: string, id: unknown, params: Json): void {
    const isCommand = method === 'item/commandExecution/requestApproval'
    const isFileChange = method === 'item/fileChange/requestApproval'
    if (!isCommand && !isFileChange) {
      // every other request (user input, MCP elicitation, extra permissions) is declined
      // instead of left waiting, so a turn never hangs on something the panel cannot show
      this.replyError(id, `Not supported by ${PRODUCT_NAME}: ${method}`)
      return
    }
    const itemId = str(params.itemId)
    const tracked = this.items.get(itemId)
    const reason = str(params.reason)
    let title: string
    let detail: string
    if (isCommand) {
      title = tracked?.title ?? 'Run a command'
      const command = str(params.command)
      const cwd = displayPath(this.cwd, params.cwd)
      detail = [command || tracked?.detail, cwd && cwd !== '.' ? `in ${cwd}` : '', reason]
        .filter(Boolean)
        .join('\n\n')
    } else {
      title = tracked?.title ?? 'Change files'
      detail = [tracked?.detail, reason].filter(Boolean).join('\n\n')
    }
    const { requestId, decision } = this.broker.request({
      title,
      ...(detail ? { detail: clip(detail, 1_200) } : {}),
      ...(itemId ? { toolCallId: itemId } : {}),
    })
    const key = JSON.stringify(id)
    this.serverRequests.set(key, requestId)
    void decision.then((answer) => {
      if (!this.serverRequests.has(key)) return
      this.serverRequests.delete(key)
      this.reply(id, { decision: answer === 'allow' ? 'accept' : 'decline' })
    })
  }

  private onNotification(method: string, params: Json): void {
    switch (method) {
      case 'turn/started': {
        const id = obj(params.turn)?.id
        if (typeof id === 'string') this.turnId = id
        return
      }
      case 'item/agentMessage/delta': {
        const itemId = str(params.itemId)
        const delta = str(params.delta)
        if (!itemId || !delta) return
        this.streamed.add(itemId)
        this.emit({ type: 'message-chunk', messageId: itemId, text: delta })
        return
      }
      case 'item/started':
        this.onItem(obj(params.item), false)
        return
      case 'item/completed':
        this.onItem(obj(params.item), true)
        return
      case 'serverRequest/resolved': {
        const brokerId = this.serverRequests.get(JSON.stringify(params.requestId))
        if (brokerId) {
          this.serverRequests.delete(JSON.stringify(params.requestId))
          this.broker.drop(brokerId)
        }
        return
      }
      case 'error': {
        if (params.willRetry === true) return
        const message = str(obj(params.error)?.message)
        if (message) this.emit({ type: 'error', message: clip(message, 800) })
        return
      }
      case 'turn/completed':
        this.onTurnCompleted(obj(params.turn))
        return
      default:
        return
    }
  }

  private onItem(item: Json | undefined, completed: boolean): void {
    if (!item) return
    const id = str(item.id)
    if (!id) return
    switch (item.type) {
      case 'agentMessage': {
        const text = str(item.text)
        if (completed && text && !this.streamed.has(id)) {
          this.emit({ type: 'message-chunk', messageId: id, text })
        }
        return
      }
      case 'commandExecution': {
        const command = str(item.command)
        const entry = { title: 'Run a command', detail: clip(command, 800) }
        this.toolItem(id, entry, 'execute', item, completed, str(item.aggregatedOutput))
        return
      }
      case 'fileChange': {
        const changes = Array.isArray(item.changes) ? item.changes.map(obj) : []
        const paths = changes.map((change) => displayPath(this.cwd, change?.path)).filter(Boolean)
        const diff = changes.map((change) => str(change?.diff)).join('\n')
        const entry = {
          title: paths.length ? `Edit ${paths.join(', ')}` : 'Change files',
          detail: clip(diff, 800),
        }
        this.toolItem(id, entry, 'edit', item, completed, '')
        return
      }
      case 'mcpToolCall': {
        const entry = { title: `${str(item.server)}: ${str(item.tool)}` }
        this.toolItem(id, entry, 'other', item, completed, '')
        return
      }
      case 'webSearch': {
        const query = str(item.query)
        const entry = { title: query ? `Search the web: ${query}` : 'Search the web' }
        this.toolItem(id, entry, 'fetch', item, completed, '')
        return
      }
      default:
        return
    }
  }

  private toolItem(
    id: string,
    entry: TrackedItem,
    kind: 'execute' | 'edit' | 'other' | 'fetch',
    item: Json,
    completed: boolean,
    output: string,
  ): void {
    const status = completed ? itemStatus(item.status) : 'in_progress'
    if (!this.items.has(id)) {
      this.items.set(id, entry)
      this.emit({
        type: 'tool-call',
        toolCallId: id,
        title: entry.title,
        kind,
        status,
        ...(entry.detail ? { detail: entry.detail } : {}),
      })
      if (!completed) return
    }
    if (completed) {
      const detail = output ? clip(output, 600) : undefined
      this.emit({
        type: 'tool-call-update',
        toolCallId: id,
        status,
        ...(detail ? { detail } : {}),
      })
    }
  }

  private onTurnCompleted(turn: Json | undefined): void {
    if (!this.busy) return
    clearTimeout(this.interruptTimer)
    this.busy = false
    this.broker.cancelAll()
    this.streamed.clear()
    const cancelled = this.cancelling
    this.cancelling = false
    const status = str(turn?.status)
    if (cancelled || status === 'interrupted') {
      this.emit({ type: 'turn-end', stopReason: 'cancelled' })
      return
    }
    if (status === 'failed') {
      const message = str(obj(turn?.error)?.message)
      this.emit({ type: 'error', message: clip(message || 'The turn failed.', 800) })
      this.emit({ type: 'turn-end', stopReason: 'error' })
      return
    }
    this.emit({ type: 'turn-end', stopReason: 'end_turn' })
  }
}
