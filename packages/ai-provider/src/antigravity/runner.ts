/**
 * One interactive chat turn on Google Antigravity through `agy acp`.
 *
 * Terms guard rails:
 *  - Only a turn a person started (`interactive: true`) runs. Batch, background
 *    and one-shot text calls fail with `chat-only` before anything launches.
 *  - The harness runs unmodified; its built-in tools are refused, and the only
 *    tools it may use are this turn's editor tools, served by a loopback MCP
 *    server and executed by the app.
 *  - A built-in or unknown tool reported as completed kills the process tree
 *    (`unsafe-tools`).
 */
import type { AgentToolCall, AgentToolDef } from '@genoffice/agent-core'
import {
  antigravityLaunchArgs,
  createIsolatedAgyDir,
  locateAgy,
  writeMcpConfig,
  type AgyResolutionOptions,
  type SpawnImpl,
  type VersionReader,
} from './cli'
import { AntigravityError } from './errors'
import { antigravityInitializeParams, startAgyProcess, type AgyProcess } from './launch'
import { startPanelMcpBridge, type McpToolOutcome, type PanelMcpBridge } from './mcp-bridge'
import { planModeLock } from './modes'
import { classifyTier, readTierId } from './probe'
import type { AcpIncomingRequest, AcpNotification } from './rpc-client'

export { ANTIGRAVITY_TERMS_NOTICE } from './terms'

export const ANTIGRAVITY_TURN_TIMEOUT_MS = 60 * 60_000
const CANCEL_GRACE_MS = 1_500

export interface AntigravityImage {
  data: string
  mimeType: string
}

export interface AntigravityTurnRequest extends AgyResolutionOptions {
  /** Must be true: set only for turns a person started (chat send, tool task button). */
  interactive?: boolean
  prompt: string
  images?: AntigravityImage[]
  tools: AgentToolDef[]
  /** Runs an editor tool through the app's normal review/undo path. */
  executeTool: (call: AgentToolCall) => Promise<McpToolOutcome>
  cliPath?: string
  model?: string
  effort?: string
  /** Appended to agy's own system prompt via `_meta.antigravity.systemPrompt.append`. */
  systemPromptAppend?: string
  /** User accepted pay-per-use tiers. */
  acceptMetered?: boolean
  clientVersion?: string
  turnTimeoutMs?: number
  tempRoot?: string
  readVersion?: VersionReader
  spawnImpl?: SpawnImpl
  killGroup?: (pid: number, signal: NodeJS.Signals) => void
}

export interface AntigravityCallbacks {
  onDelta: (text: string) => void
  onReasoningDelta?: (text: string) => void
  onActivity?: () => void
  onStopReason?: (reason: string) => void
  /** A tool call agy made through the bridge, before it runs. */
  onToolCall?: (call: AgentToolCall) => void
  signal: AbortSignal
}

export interface AntigravityTurnResult {
  text: string
  stopReason: string
}

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}

function str(value: unknown): string | undefined {
  return typeof value === 'string' && value ? value : undefined
}

/** Refuse anything that is not a human-started turn. Default-deny. */
export function assertInteractive(request: { interactive?: boolean }): void {
  if (request.interactive !== true) {
    throw new AntigravityError(
      'chat-only',
      'Google Antigravity is available only for chat turns you start. Choose another provider for this action.',
    )
  }
}

/** Any name the agent shows for a call (structured `name`, else the display `title`); used only to refuse. */
function shownToolName(toolCall: Record<string, unknown> | undefined): string | undefined {
  return str(toolCall?.name) ?? str(toolCall?.title)
}

/**
 * The panel tool a call verifiably is, or undefined. Only structured identity
 * counts, never the display `title`: an exact `mcp__<server>__<tool>` (or
 * `mcp_<server>_<tool>`) `name`, or MCP server + tool fields in `_meta` that
 * name this turn's loopback server and one of its registered tools.
 */
export function verifiedPanelTool(
  toolCall: Record<string, unknown> | undefined,
  allowed: ReadonlySet<string>,
): string | undefined {
  const name = str(toolCall?.name)
  if (name && allowed.has(name)) return name
  const meta = record(toolCall?._meta)
  for (const source of [meta, record(meta?.antigravity), record(meta?.mcp)]) {
    const server = str(source?.mcpServer) ?? str(source?.serverName) ?? str(source?.server)
    const tool = str(source?.toolName) ?? str(source?.mcpTool) ?? str(source?.tool)
    if (!server || !tool) continue
    const canonical = `mcp__${server}__${tool}`
    if (allowed.has(canonical)) return canonical
  }
  return undefined
}

/**
 * Tool name for the guard: the verified panel tool, else whatever name is
 * shown (a title-only or spoofed call counts as disallowed).
 */
function classify(
  toolCall: Record<string, unknown> | undefined,
  allowed: ReadonlySet<string>,
): { allowed?: string; disallowed?: string } {
  const verified = verifiedPanelTool(toolCall, allowed)
  const structured = str(toolCall?.name)
  // a structured name that is not ours taints even a call whose _meta looks right
  if (structured && !allowed.has(structured)) return { disallowed: structured }
  if (verified) return { allowed: verified }
  const shown = shownToolName(toolCall)
  return shown ? { disallowed: shown } : {}
}

/** Answer to `session/request_permission`: allow_once for verified panel tools, reject_once for all else. Never "always". */
export function decidePermission(
  params: unknown,
  allowed: ReadonlySet<string>,
): { outcome: { outcome: 'selected'; optionId: string } | { outcome: 'cancelled' } } {
  const p = record(params)
  const verdict = classify(record(p?.toolCall), allowed)
  const options = Array.isArray(p?.options) ? p.options.map(record).filter((o) => !!o) : []
  const pick = (kinds: string[]): string | undefined => {
    for (const kind of kinds) {
      const option = options.find((o) => o.kind === kind && str(o.optionId))
      if (option) return option.optionId as string
    }
    return undefined
  }
  const optionId = verdict.allowed ? pick(['allow_once', 'allow']) : pick(['reject_once', 'reject'])
  return optionId
    ? { outcome: { outcome: 'selected', optionId } }
    : { outcome: { outcome: 'cancelled' } }
}

/**
 * Tracks every tool name seen per toolCallId (later updates may omit it).
 * Taint is sticky: once a disallowed or unverified name appears on a call id,
 * no earlier or later allowed name or permission grant can clear it. A tainted
 * call that completes, or a granted call that is renamed to a disallowed tool,
 * is reported as unsafe.
 */
export class ToolCallGuard {
  private readonly seen = new Map<string, { allowedName?: string; tainted?: string }>()
  private readonly granted = new Set<string>()

  constructor(private readonly allowed: ReadonlySet<string>) {}

  private observe(id: string | undefined, toolCall: Record<string, unknown>): void {
    if (!id) return
    const verdict = classify(toolCall, this.allowed)
    if (!verdict.allowed && !verdict.disallowed) return
    const entry = this.seen.get(id) ?? {}
    if (verdict.allowed) entry.allowedName ??= verdict.allowed
    if (verdict.disallowed) entry.tainted ??= verdict.disallowed
    this.seen.set(id, entry)
  }

  /** Record a permission request; returns the reply to send. */
  permission(params: unknown): ReturnType<typeof decidePermission> {
    const toolCall = record(record(params)?.toolCall) ?? {}
    const id = str(toolCall.toolCallId)
    this.observe(id, toolCall)
    const tainted = id ? this.seen.get(id)?.tainted : undefined
    // A call id that ever carried a disallowed name is refused, whatever it is called now.
    const reply = decidePermission(params, tainted ? new Set<string>() : this.allowed)
    if (id && !tainted && reply.outcome.outcome === 'selected') {
      const optionId = reply.outcome.optionId
      const options = record(params)?.options
      const chosen = (Array.isArray(options) ? options : [])
        .map(record)
        .find((o) => o?.optionId === optionId)
      if (chosen?.kind === 'allow_once' || chosen?.kind === 'allow') this.granted.add(id)
    }
    return reply
  }

  /** Returns the offending tool name if this update makes the call unsafe. */
  update(update: Record<string, unknown>): string | null {
    const id = str(update.toolCallId)
    this.observe(id, update)
    const entry = id ? this.seen.get(id) : undefined
    // Renamed after a grant: stop now, before it can run as something else.
    if (id && entry?.tainted && this.granted.has(id)) return entry.tainted
    if (update.status !== 'completed') return null
    if (entry?.tainted) return entry.tainted
    if (entry?.allowedName) return null
    const verdict = classify(update, this.allowed)
    if (!id && verdict.allowed) return null
    return verdict.disallowed ?? '(unnamed tool)'
  }
}

function promptBlocks(request: AntigravityTurnRequest): Array<Record<string, unknown>> {
  const blocks: Array<Record<string, unknown>> = [{ type: 'text', text: request.prompt }]
  for (const image of request.images ?? []) {
    blocks.push({ type: 'image', data: image.data, mimeType: image.mimeType })
  }
  return blocks
}

/** Keep the session in a review-required mode; refuse the turn if agy offers none. */
async function lockReviewMode(
  proc: AgyProcess,
  sessionId: string,
  session: unknown,
): Promise<void> {
  const lock = planModeLock(session)
  if (lock.action === 'keep') return
  if (lock.action === 'refuse') {
    throw new AntigravityError(
      'unsafe-tools',
      `Google Antigravity is in an auto-approving mode (${lock.current}) with no review mode to switch to.`,
    )
  }
  if (lock.via === 'set_mode') {
    await proc.rpc.request('session/set_mode', { sessionId, modeId: lock.modeId })
  } else {
    await proc.rpc.request('session/set_config_option', {
      sessionId,
      configId: lock.configId,
      value: lock.modeId,
    })
  }
}

async function selectModel(
  proc: AgyProcess,
  sessionId: string,
  model?: string,
  effort?: string,
): Promise<void> {
  if (model) {
    try {
      await proc.rpc.request('session/set_config_option', {
        sessionId,
        configId: 'model',
        value: model,
      })
    } catch {
      await proc.rpc.request('session/set_model', { sessionId, modelId: model })
    }
  }
  if (effort) {
    await proc.rpc.request('session/set_config_option', {
      sessionId,
      configId: 'thought_level',
      value: effort,
    })
  }
}

/** Run one interactive turn. Rejects with AntigravityError for chat-only, unsafe-tools, tier and protocol failures. */
export async function streamAntigravity(
  request: AntigravityTurnRequest,
  callbacks: AntigravityCallbacks,
): Promise<AntigravityTurnResult> {
  assertInteractive(request)
  const throwIfAborted = (): void => {
    if (callbacks.signal.aborted)
      throw new AntigravityError('aborted', 'The request was cancelled.')
  }
  throwIfAborted()

  const turnTimeoutMs = request.turnTimeoutMs ?? ANTIGRAVITY_TURN_TIMEOUT_MS
  const installation = await locateAgy(request.cliPath, request)
  throwIfAborted()
  const dir = await createIsolatedAgyDir(request.tempRoot)
  let bridge: PanelMcpBridge | undefined
  let proc: AgyProcess | undefined
  let failure: AntigravityError | undefined
  let sessionId: string | undefined
  let text = ''
  let callSeq = 0
  let cancelTimer: ReturnType<typeof setTimeout> | undefined
  const onAbort = (): void => {
    if (!proc) return // not launched yet: the next step checks the signal
    const target = proc
    if (!sessionId) {
      // Nothing to cancel on the agent side yet; stop before a prompt can go out.
      target.rpc.kill(new AntigravityError('aborted', 'The request was cancelled.'))
      return
    }
    target.rpc.notify('session/cancel', { sessionId })
    cancelTimer = setTimeout(
      () => target.rpc.kill(new AntigravityError('aborted', 'The request was cancelled.')),
      CANCEL_GRACE_MS,
    )
  }

  try {
    throwIfAborted()
    bridge = await startPanelMcpBridge({
      tools: request.tools,
      execute: async ({ name, input }) => {
        const call: AgentToolCall = { id: `agy-${++callSeq}`, name, input }
        callbacks.onToolCall?.(call)
        return request.executeTool(call)
      },
    })
    await writeMcpConfig(dir.geminiDir, {
      name: bridge.serverName,
      url: bridge.url,
      token: bridge.token,
      tools: request.tools.map((tool) => tool.name),
      timeoutSeconds: Math.ceil(turnTimeoutMs / 1000),
    })
    const guard = new ToolCallGuard(bridge.allowedToolNames)
    const fail = (error: AntigravityError): void => {
      if (failure) return
      failure = error
      proc?.rpc.kill(error)
    }

    const onRequest = (incoming: AcpIncomingRequest): void => {
      if (incoming.method === 'session/request_permission') {
        proc?.rpc.respond(incoming.id, guard.permission(incoming.params))
        return
      }
      // No file system, terminal or other client capability is offered.
      proc?.rpc.respondError(incoming.id, {
        code: -32601,
        message: `Method not found: ${incoming.method}`,
      })
    }
    const onNotification = (note: AcpNotification): void => {
      if (note.method !== 'session/update') return
      const update = record(record(note.params)?.update)
      if (!update) return
      switch (update.sessionUpdate) {
        case 'agent_message_chunk': {
          const chunk = str(record(update.content)?.text)
          if (chunk) {
            text += chunk
            callbacks.onDelta(chunk)
          }
          break
        }
        case 'agent_thought_chunk': {
          const chunk = str(record(update.content)?.text)
          if (chunk) callbacks.onReasoningDelta?.(chunk)
          break
        }
        case 'tool_call':
        case 'tool_call_update': {
          const offending = guard.update(update)
          if (offending) {
            fail(
              new AntigravityError(
                'unsafe-tools',
                `Google Antigravity ran a tool this app does not allow (${offending}); the session was stopped.`,
              ),
            )
          }
          break
        }
      }
    }

    proc = startAgyProcess({
      cliPath: installation.path,
      args: antigravityLaunchArgs({
        geminiDir: dir.geminiDir,
        processPerSession: true,
        sandbox: true,
      }),
      cwd: dir.workDir,
      onRequest,
      onNotification,
      ...(callbacks.onActivity ? { onActivity: callbacks.onActivity } : {}),
      ...(request.env ? { env: request.env } : {}),
      ...(request.platform ? { platform: request.platform } : {}),
      ...(request.spawnImpl ? { spawnImpl: request.spawnImpl } : {}),
      ...(request.killGroup ? { killGroup: request.killGroup } : {}),
    })
    callbacks.signal.addEventListener('abort', onAbort, { once: true })
    throwIfAborted()

    await proc.rpc.request('initialize', antigravityInitializeParams(request.clientVersion))
    const session = await proc.rpc.request('session/new', {
      cwd: dir.workDir,
      mcpServers: [],
      ...(request.systemPromptAppend
        ? { _meta: { antigravity: { systemPrompt: { append: request.systemPromptAppend } } } }
        : {}),
    })
    sessionId = str(record(session)?.sessionId)
    if (!sessionId) throw new AntigravityError('protocol', 'agy did not return a session id.')
    const tier = readTierId(session)
    const verdict = classifyTier(tier, request.acceptMetered)
    if (!verdict.ready) {
      throw new AntigravityError(
        'not-subscription',
        tier
          ? `The signed-in Google plan (${tier}) is not a Google AI subscription.`
          : 'Google Antigravity did not report a subscription plan.',
      )
    }
    await lockReviewMode(proc, sessionId, session)
    await selectModel(proc, sessionId, request.model, request.effort)
    throwIfAborted()
    const result = await proc.rpc.request(
      'session/prompt',
      { sessionId, prompt: promptBlocks(request) },
      { timeoutMs: turnTimeoutMs },
    )
    if (failure) throw failure
    const stopReason = str(record(result)?.stopReason) ?? 'end_turn'
    callbacks.onStopReason?.(stopReason)
    if (callbacks.signal.aborted)
      throw new AntigravityError('aborted', 'The request was cancelled.')
    return { text, stopReason }
  } catch (error) {
    if (failure) throw failure
    if (callbacks.signal.aborted)
      throw new AntigravityError('aborted', 'The request was cancelled.')
    throw error
  } finally {
    callbacks.signal.removeEventListener('abort', onAbort)
    if (cancelTimer) clearTimeout(cancelTimer)
    proc?.rpc.close()
    proc?.killTree()
    await bridge?.close().catch(() => undefined)
    await dir.cleanup().catch(() => undefined)
  }
}
