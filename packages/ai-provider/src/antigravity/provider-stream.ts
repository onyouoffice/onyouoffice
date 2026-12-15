/**
 * `streamForProvider` adapter for the Google AI plan (`agy acp`).
 *
 * The caller's AgentLoop runs one model step per call and executes the tools
 * itself, so this adapter keeps that contract:
 *  - Each step is one fresh interactive `agy` turn. The conversation so far,
 *    including earlier tool calls and their results, is replayed as the prompt.
 *  - When agy calls a panel tool through the loopback MCP bridge, the call is
 *    handed to `cb.onToolCall` and the step ends there: the turn is cancelled
 *    instead of waiting on a result the renderer has not produced yet. The
 *    AgentLoop runs the tool and starts the next step with its output.
 *  - Only callers with a chat session (`cb.sessionId`) get here; headless and
 *    background callers are refused with `chat-only` before anything launches.
 */
import { resolveThinkingEffort } from '../thinking-effort'
import { randomUUID } from 'node:crypto'
import type { AgentMessage, AgentToolCall, AgentToolDef } from '@genoffice/agent-core'
import type { StreamCallbacks } from '../protocols/shared'
import type { AiProviderConfig } from '../types'
import { AntigravityError, isAntigravityError } from './errors'
import type { McpToolOutcome } from './mcp-bridge'
import { streamAntigravity, type AntigravityImage, type AntigravityTurnRequest } from './runner'

/** Test seams and launch options the shared `streamForProvider` signature cannot carry. */
export type AntigravityStepDeps = Pick<
  AntigravityTurnRequest,
  | 'acceptMetered'
  | 'clientVersion'
  | 'env'
  | 'killGroup'
  | 'platform'
  | 'readVersion'
  | 'spawnImpl'
  | 'tempRoot'
  | 'turnTimeoutMs'
>

/** Stop reason reported when a step ends on a tool call. */
export const ANTIGRAVITY_TOOL_STOP_REASON = 'tool_use'

function chatOnly(): AntigravityError {
  return new AntigravityError('chat-only', 'Google AI plan runs interactive chat turns only.')
}

/** Images attached to the most recent user message, in agy's prompt-block shape. */
export function latestUserImages(messages: readonly AgentMessage[]): AntigravityImage[] {
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i]!
    if (message.role !== 'user') continue
    return (message.images ?? []).map((image) => ({ data: image.base64, mimeType: image.mime }))
  }
  return []
}

function json(value: unknown): string {
  try {
    return JSON.stringify(value ?? {})
  } catch {
    return '{}'
  }
}

/**
 * The prompt for one step. A first turn is the user's text as is; later steps
 * replay the whole conversation so a fresh agy session sees which tools
 * already ran and what they returned.
 */
export function antigravityPrompt(messages: readonly AgentMessage[]): string {
  if (messages.length === 1 && messages[0]!.role === 'user') return messages[0]!.text
  const parts: string[] = [
    'The app replays this conversation, oldest first. Tool calls listed here already ran; their results follow them. Do not repeat a finished tool call.',
  ]
  for (const message of messages) {
    if (message.role === 'user') {
      const images = message.images?.length ? ` (${message.images.length} image(s) attached)` : ''
      parts.push(`<user${images}>\n${message.text}\n</user>`)
    } else if (message.role === 'assistant') {
      if (message.text) parts.push(`<assistant>\n${message.text}\n</assistant>`)
      for (const call of message.toolCalls ?? []) {
        parts.push(
          `<tool_call id="${call.id}" name="${call.name}">\n${json(call.input)}\n</tool_call>`,
        )
      }
    } else {
      for (const result of message.results) {
        const status = result.isError ? ' status="error"' : ''
        parts.push(
          `<tool_result id="${result.id}" name="${result.name}"${status}>\n${result.output}\n</tool_result>`,
        )
      }
    }
  }
  const last = messages[messages.length - 1]
  parts.push(
    last?.role === 'tool'
      ? 'Continue from the latest tool results: answer the user, or call the next tool if more work is needed.'
      : 'Reply to the latest user message.',
  )
  return parts.join('\n\n')
}

/** One AgentLoop step on the Google AI plan. */
export async function streamAntigravityStep(
  config: AiProviderConfig,
  system: string,
  messages: AgentMessage[],
  tools: AgentToolDef[],
  _maxTokens: number,
  cb: StreamCallbacks,
  deps: AntigravityStepDeps = {},
): Promise<void> {
  // Proof of a human-started chat or test session; nothing launches without it.
  if (!cb.sessionId) throw chatOnly()

  /** Ends the agy turn once a tool call has been handed to the caller. */
  const yieldStep = new AbortController()
  let yielded = false
  let settled = false

  // The bridge waits on this; it is never answered. The turn is cancelled
  // right after the call is handed over, and the bridge closes with it.
  const executeTool = (call: AgentToolCall): Promise<McpToolOutcome> => {
    if (!settled && !cb.signal.aborted) {
      cb.onToolCall({ ...call, id: `agy-${randomUUID()}` })
      if (!yielded) {
        yielded = true
        yieldStep.abort()
      }
    }
    return new Promise<McpToolOutcome>(() => undefined)
  }

  const live = (): boolean => !yielded && !settled
  try {
    const effort = resolveThinkingEffort(config, 'antigravity-acp')
    const { stopReason } = await streamAntigravity(
      {
        interactive: true,
        prompt: antigravityPrompt(messages),
        images: latestUserImages(messages),
        tools,
        executeTool,
        ...(config.cliPath ? { cliPath: config.cliPath } : {}),
        ...(config.model ? { model: config.model } : {}),
        ...(effort ? { effort } : {}),
        ...(system ? { systemPromptAppend: system } : {}),
        ...deps,
      },
      {
        onDelta: (text) => {
          if (live()) cb.onDelta(text)
        },
        onReasoningDelta: (text) => {
          if (live()) cb.onReasoningDelta?.(text)
        },
        ...(cb.onActivity ? { onActivity: cb.onActivity } : {}),
        signal: AbortSignal.any([cb.signal, yieldStep.signal]),
      },
    )
    settled = true
    cb.onStopReason?.(yielded ? ANTIGRAVITY_TOOL_STOP_REASON : stopReason)
  } catch (error) {
    settled = true
    // The step's own cancel after a tool call is a clean end, not a failure.
    if (yielded && !cb.signal.aborted && isAntigravityError(error, 'aborted')) {
      cb.onStopReason?.(ANTIGRAVITY_TOOL_STOP_REASON)
      return
    }
    throw error
  }
}
