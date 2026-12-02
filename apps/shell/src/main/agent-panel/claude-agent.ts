/**
 * Claude agent: drives the user's own installed, signed-in `claude` CLI in
 * print mode with stream-json input and output, tools on, cwd = the chosen
 * folder. Permission prompts come back over stdio as `can_use_tool` control
 * requests (`--permission-prompt-tool stdio`) and are answered from the
 * panel's Allow once / Deny cards.
 *
 * Boundaries:
 * - Sign-in stays in the CLI. Nothing here reads its config directory, the
 *   keychain or any token; `claude auth status --json` is the only check.
 * - The CLI is found on the machine, never bundled or changed.
 * - Billing and endpoint switches are removed from its environment (the same
 *   list as the Claude plan provider), so it runs on the user's own sign-in.
 * - `--setting-sources user`: settings and hooks of the chosen folder are not
 *   loaded, because print mode skips the CLI's folder-trust prompt.
 */
import { delimiter, dirname, isAbsolute } from 'node:path'
import {
  parseClaudeAuthStatus,
  resolveClaudeCliPath,
  scrubClaudePlanEnv,
} from '@genoffice/ai-provider/claude-plan'
import { attachBoundedRpcStdout } from '@genoffice/ai-provider/codex-app-server'
import type { AgentEvent } from '../../shared/agent-panel-api'
import { spawnAgentProcess, type AgentProcess } from './agent-process'
import {
  DENIED_MESSAGE,
  INTERRUPT_GRACE_MS,
  type AgentLaunch,
  type AgentSession,
  type AgentSessionOptions,
} from './agent-session'
import { PermissionBroker } from './permission-broker'
import { claudeToolSummary, clip, plainCliText, toolResultText } from './tool-summary'

const AUTH_TIMEOUT_MS = 20_000
const AUTH_CACHE_MS = 5 * 60_000
const DIAGNOSTIC_LIMIT = 8_000
const CONTROL_TIMEOUT_MS = 10_000
const SIGN_IN_HELP = 'Sign in to Claude in Settings › Models, then try again.'

/**
 * Arguments of the long-running session. `manual` is the permission mode that
 * asks before edits and commands; CLIs from before that name call it `default`.
 */
export function claudeAgentArgs(permissionMode: 'manual' | 'default' = 'manual'): string[] {
  return [
    '-p',
    '--input-format',
    'stream-json',
    '--output-format',
    'stream-json',
    '--verbose',
    '--include-partial-messages',
    '--permission-prompt-tool',
    'stdio',
    '--permission-mode',
    permissionMode,
    '--setting-sources',
    'user',
    '--strict-mcp-config',
    '--no-session-persistence',
  ]
}

export function claudeAgentEnv(cliPath: string, source = process.env): NodeJS.ProcessEnv {
  const env = scrubClaudePlanEnv(source)
  if (process.platform === 'win32' && !env.HOME && env.USERPROFILE) env.HOME = env.USERPROFILE
  if (isAbsolute(cliPath)) {
    const key = Object.keys(env).find((name) => name.toLowerCase() === 'path') ?? 'PATH'
    env[key] = `${dirname(cliPath)}${delimiter}${env[key] ?? ''}`
  }
  return env
}

const authCheckedAt = new Map<string, number>()

/** `claude auth status --json`, run once per few minutes per CLI. Throws a user-facing error. */
async function ensureSignedIn(launch: AgentLaunch, env: NodeJS.ProcessEnv, cwd: string) {
  const key = [launch.command, ...launch.prefixArgs].join('\0')
  const checked = authCheckedAt.get(key)
  if (checked !== undefined && Date.now() - checked < AUTH_CACHE_MS) return
  const proc = spawnAgentProcess(
    launch.command,
    [...launch.prefixArgs, 'auth', 'status', '--json'],
    { cwd, env },
  )
  let stdout = ''
  proc.child.stdout.on('data', (chunk: Buffer) => {
    stdout = (stdout + chunk.toString('utf8')).slice(-64_000)
  })
  proc.child.stderr.resume()
  let spawnError: NodeJS.ErrnoException | undefined
  proc.child.once('error', (error: NodeJS.ErrnoException) => {
    spawnError = error
  })
  const timer = setTimeout(() => void proc.stop(500), AUTH_TIMEOUT_MS)
  timer.unref?.()
  proc.child.stdin.end()
  await proc.done
  clearTimeout(timer)
  if (spawnError?.code === 'ENOENT') {
    throw new Error('The claude CLI was not found. Install it and sign in, then try again.')
  }
  const auth = parseClaudeAuthStatus(stdout)
  if (auth.ok) {
    authCheckedAt.set(key, Date.now())
    return
  }
  authCheckedAt.delete(key)
  if (auth.reason === 'signed-out')
    throw new Error(`The claude CLI is not signed in. ${SIGN_IN_HELP}`)
  if (auth.reason === 'not-subscription') {
    throw new Error(
      `The claude CLI is signed in with an API key or another provider, not a Claude subscription. ${SIGN_IN_HELP}`,
    )
  }
  throw new Error(
    'Could not read the sign-in status of the claude CLI. Update the CLI, then try again.',
  )
}

type Json = Record<string, unknown>

function obj(value: unknown): Json | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Json) : undefined
}

export class ClaudeAgentSession implements AgentSession {
  readonly kind = 'claude' as const
  readonly cwd: string
  private readonly emit: (event: AgentEvent) => void
  private readonly broker: PermissionBroker
  private readonly options: AgentSessionOptions
  private proc: AgentProcess | null = null
  private starting: Promise<void> | null = null
  private closed = false
  private busy = false
  private cancelling = false
  /** the process is being ended on purpose (stop fallback or close) */
  private stopping = false
  private sawInit = false
  private permissionMode: 'manual' | 'default' = 'manual'
  private stderr = ''
  private controlSeq = 1
  private readonly controlWaiters = new Map<string, (response: Json | undefined) => void>()
  /** CLI control request id -> broker request id */
  private readonly cliRequests = new Map<string, string>()
  private messageSeq = 0
  private currentMessageId = ''
  private readonly streamedMessages = new Set<string>()
  private interruptTimer: ReturnType<typeof setTimeout> | undefined
  /** re-sent when the process had to be restarted before it read anything */
  private lastUserMessage: unknown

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
    } catch (error) {
      this.busy = false
      throw error
    }
    this.lastUserMessage = {
      type: 'user',
      session_id: '',
      parent_tool_use_id: null,
      message: { role: 'user', content: [{ type: 'text', text }] },
    }
    this.write(this.lastUserMessage)
  }

  async cancel(): Promise<void> {
    if (!this.busy || !this.proc) return
    this.cancelling = true
    this.broker.cancelAll()
    void this.control({ subtype: 'interrupt' })
    clearTimeout(this.interruptTimer)
    this.interruptTimer = setTimeout(() => {
      // the CLI did not wind the turn down: end the process; the next message starts afresh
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
    if (this.proc && !this.proc.exited) return
    if (!this.starting) {
      this.starting = this.startProcess().finally(() => {
        this.starting = null
      })
    }
    await this.starting
  }

  private async resolveLaunch(): Promise<AgentLaunch> {
    if (this.options.launch) return this.options.launch
    return { command: await resolveClaudeCliPath(this.options.cliPath), prefixArgs: [] }
  }

  private async startProcess(): Promise<void> {
    this.emit({ type: 'starting' })
    const launch = await this.resolveLaunch().catch(() => {
      throw new Error('The claude CLI was not found. Install it and sign in, then try again.')
    })
    const env = claudeAgentEnv(launch.command)
    await ensureSignedIn(launch, env, this.cwd)
    if (this.closed) throw new Error('This agent session is closed.')
    this.spawn(launch, env)
  }

  private spawn(launch: AgentLaunch, env: NodeJS.ProcessEnv): void {
    const proc = spawnAgentProcess(
      launch.command,
      [...launch.prefixArgs, ...claudeAgentArgs(this.permissionMode)],
      { cwd: this.cwd, env },
    )
    this.proc = proc
    this.stopping = false
    this.sawInit = false
    this.stderr = ''
    attachBoundedRpcStdout(
      proc.child,
      (line) => this.onLine(line),
      () => {
        this.emit({ type: 'error', message: 'The claude CLI wrote more output than expected.' })
        void this.stopProcess()
      },
    )
    proc.child.stderr.on('data', (chunk: Buffer) => {
      this.stderr = (this.stderr + chunk.toString('utf8')).slice(-DIAGNOSTIC_LIMIT)
    })
    proc.child.once('error', (error: NodeJS.ErrnoException) => {
      this.stderr +=
        error.code === 'ENOENT' ? '\nThe claude CLI was not found.' : `\n${error.message}`
    })
    void proc.done.then(() => this.onExit(proc, launch, env))
    // the SDK handshake: written before any user message, so it is read first
    void this.control({ subtype: 'initialize', hooks: null })
  }

  private onExit(proc: AgentProcess, launch: AgentLaunch, env: NodeJS.ProcessEnv): void {
    if (this.proc !== proc) return
    this.proc = null
    clearTimeout(this.interruptTimer)
    for (const waiter of this.controlWaiters.values()) waiter(undefined)
    this.controlWaiters.clear()
    this.cliRequests.clear()
    this.broker.cancelAll()
    // a CLI from before the `manual` mode name rejects it while parsing arguments
    if (
      !this.stopping &&
      !this.closed &&
      !this.sawInit &&
      this.permissionMode === 'manual' &&
      /permission-mode/i.test(this.stderr) &&
      this.busy
    ) {
      this.permissionMode = 'default'
      this.spawn(launch, env)
      this.write(this.lastUserMessage)
      return
    }
    const wasBusy = this.busy
    this.busy = false
    if (wasBusy) {
      if (this.stopping || this.cancelling) {
        this.emit({ type: 'turn-end', stopReason: 'cancelled' })
      } else {
        const detail = clip(plainCliText(this.stderr), 500)
        this.emit({
          type: 'error',
          message: `The claude CLI stopped unexpectedly${detail ? `: ${detail}` : '.'}`,
        })
        this.emit({ type: 'turn-end', stopReason: 'error' })
      }
    }
    this.cancelling = false
    this.stopping = false
    this.emit({ type: 'closed' })
  }

  private write(message: unknown): void {
    const proc = this.proc
    if (!proc || proc.exited || !proc.child.stdin.writable) return
    proc.child.stdin.write(`${JSON.stringify(message)}\n`)
  }

  private control(request: Json): Promise<Json | undefined> {
    const requestId = `onyou-${this.controlSeq++}`
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.controlWaiters.delete(requestId)
        resolve(undefined)
      }, CONTROL_TIMEOUT_MS)
      timer.unref?.()
      this.controlWaiters.set(requestId, (response) => {
        clearTimeout(timer)
        resolve(response)
      })
      this.write({ type: 'control_request', request_id: requestId, request })
    })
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
    switch (message.type) {
      case 'control_response': {
        const response = obj(message.response)
        const id = typeof response?.request_id === 'string' ? response.request_id : ''
        const waiter = this.controlWaiters.get(id)
        if (waiter) {
          this.controlWaiters.delete(id)
          waiter(response)
        }
        return
      }
      case 'control_request':
        this.onControlRequest(message)
        return
      case 'control_cancel_request': {
        const id = typeof message.request_id === 'string' ? message.request_id : ''
        const brokerId = this.cliRequests.get(id)
        if (brokerId) this.broker.drop(brokerId)
        return
      }
      case 'system':
        if (message.subtype === 'init') this.sawInit = true
        return
      case 'stream_event':
        this.onStreamEvent(message)
        return
      case 'assistant':
        this.onAssistant(message)
        return
      case 'user':
        this.onToolResults(message)
        return
      case 'result':
        this.onResult(message)
        return
      default:
        return
    }
  }

  private onControlRequest(message: Json): void {
    const cliRequestId = typeof message.request_id === 'string' ? message.request_id : ''
    const request = obj(message.request)
    if (!cliRequestId || !request) return
    if (request.subtype !== 'can_use_tool') {
      this.write({
        type: 'control_response',
        response: {
          subtype: 'error',
          request_id: cliRequestId,
          error: 'Not supported by this client',
        },
      })
      return
    }
    const toolName = typeof request.tool_name === 'string' ? request.tool_name : 'tool'
    const input = obj(request.input) ?? {}
    const summary = claudeToolSummary(this.cwd, toolName, input)
    const reason = typeof request.decision_reason === 'string' ? request.decision_reason : ''
    const detail = [summary.detail, reason].filter(Boolean).join('\n\n')
    const toolCallId = typeof request.tool_use_id === 'string' ? request.tool_use_id : undefined
    const { requestId, decision } = this.broker.request({
      title: summary.title,
      ...(detail ? { detail } : {}),
      ...(toolCallId ? { toolCallId } : {}),
    })
    this.cliRequests.set(cliRequestId, requestId)
    void decision.then((answer) => {
      if (!this.cliRequests.has(cliRequestId)) return
      this.cliRequests.delete(cliRequestId)
      this.write({
        type: 'control_response',
        response: {
          subtype: 'success',
          request_id: cliRequestId,
          response:
            answer === 'allow'
              ? { behavior: 'allow', updatedInput: input }
              : { behavior: 'deny', message: DENIED_MESSAGE },
        },
      })
    })
  }

  /** Messages of subagents carry a parent tool id; the panel shows the main thread only. */
  private isSubagent(message: Json): boolean {
    return typeof message.parent_tool_use_id === 'string' && message.parent_tool_use_id !== ''
  }

  private onStreamEvent(message: Json): void {
    if (this.isSubagent(message)) return
    const event = obj(message.event)
    if (!event) return
    if (event.type === 'message_start') {
      const id = obj(event.message)?.id
      this.currentMessageId = typeof id === 'string' ? id : `m${++this.messageSeq}`
      return
    }
    if (event.type !== 'content_block_delta') return
    const delta = obj(event.delta)
    if (delta?.type !== 'text_delta' || typeof delta.text !== 'string' || !delta.text) return
    if (!this.currentMessageId) this.currentMessageId = `m${++this.messageSeq}`
    this.streamedMessages.add(this.currentMessageId)
    this.emit({ type: 'message-chunk', messageId: this.currentMessageId, text: delta.text })
  }

  private onAssistant(message: Json): void {
    if (this.isSubagent(message)) return
    const body = obj(message.message)
    const id = typeof body?.id === 'string' ? body.id : `m${++this.messageSeq}`
    const content = Array.isArray(body?.content) ? body.content : []
    for (const raw of content) {
      const block = obj(raw)
      if (!block) continue
      if (block.type === 'text' && typeof block.text === 'string' && block.text) {
        // without partial messages (older CLI), the whole text arrives here
        if (!this.streamedMessages.has(id)) {
          this.emit({ type: 'message-chunk', messageId: id, text: block.text })
        }
      } else if (block.type === 'tool_use' && typeof block.id === 'string') {
        const name = typeof block.name === 'string' ? block.name : 'tool'
        const summary = claudeToolSummary(this.cwd, name, block.input)
        this.emit({
          type: 'tool-call',
          toolCallId: block.id,
          title: summary.title,
          kind: summary.kind,
          status: 'in_progress',
          ...(summary.detail ? { detail: summary.detail } : {}),
        })
      }
    }
  }

  private onToolResults(message: Json): void {
    if (this.isSubagent(message)) return
    const content = obj(message.message)?.content
    if (!Array.isArray(content)) return
    for (const raw of content) {
      const block = obj(raw)
      if (block?.type !== 'tool_result' || typeof block.tool_use_id !== 'string') continue
      const text = clip(plainCliText(toolResultText(block.content)), 600)
      this.emit({
        type: 'tool-call-update',
        toolCallId: block.tool_use_id,
        status: block.is_error === true ? 'failed' : 'completed',
        ...(text ? { detail: text } : {}),
      })
    }
  }

  private onResult(message: Json): void {
    if (!this.busy) return
    clearTimeout(this.interruptTimer)
    this.busy = false
    this.broker.cancelAll()
    const cancelled = this.cancelling
    this.cancelling = false
    this.streamedMessages.clear()
    this.currentMessageId = ''
    if (cancelled) {
      this.emit({ type: 'turn-end', stopReason: 'cancelled' })
      return
    }
    const failed =
      message.is_error === true || (message.subtype !== undefined && message.subtype !== 'success')
    if (failed) {
      const text = typeof message.result === 'string' ? plainCliText(message.result) : ''
      const signedOut = /not logged in|\/login/i.test(text)
      this.emit({
        type: 'error',
        message: signedOut
          ? `The claude CLI is not signed in. ${SIGN_IN_HELP}`
          : clip(text || `The turn failed (${String(message.subtype)}).`, 800),
      })
      this.emit({ type: 'turn-end', stopReason: 'error' })
      return
    }
    this.emit({ type: 'turn-end', stopReason: 'end_turn' })
  }
}

/** Forget cached sign-in checks (tests). */
export function resetClaudeAgentAuthCache(): void {
  authCheckedAt.clear()
}
