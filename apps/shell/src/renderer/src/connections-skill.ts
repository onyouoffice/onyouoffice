import type { AgentSkill } from '@genoffice/agent-core'
import { CONNECTIONS_SYSTEM_NOTE, isMcpToolName } from '@genoffice/agent-core/connections'
import type { ConnectionChatTool, ConnectionsApi } from '../../shared/connections-api'

/**
 * The tools of the user's MCP servers in the Home chat. The list is read from
 * the main process before each turn. A call goes out only with the approval
 * the permission gate recorded for that very call (`approve`), and the main
 * process checks it again against the tool as it is then.
 */
export interface ConnectionsSkill {
  skill: AgentSkill
  /** read the offered tools again; keeps the last list when that fails */
  refresh(): Promise<void>
  tool(name: string): ConnectionChatTool | undefined
  /** what "Always allow in this chat" remembers; undefined for a tool that is not offered */
  scope(name: string): string | undefined
  /** the gate let this call through under `scope` */
  approve(input: Record<string, unknown>, scope: string): void
}

export function createConnectionsSkill(
  api: Pick<ConnectionsApi, 'chatTools' | 'call' | 'cancelCall'>,
): ConnectionsSkill {
  let tools: ConnectionChatTool[] = []
  /** the approved fingerprint per call, keyed by the call's own input object */
  const approved = new WeakMap<object, string>()
  const tool = (name: string) => tools.find((t) => t.name === name)
  const scope = (name: string) => {
    const t = tool(name)
    return t && `${t.name}@${t.fingerprint}`
  }
  return {
    refresh: async () => {
      try {
        tools = (await api.chatTools()) ?? []
      } catch {
        // keep what was offered before; the main process still judges every call
      }
    },
    tool,
    scope,
    approve: (input, given) => {
      const at = given.lastIndexOf('@')
      if (at > 0) approved.set(input, given.slice(at + 1))
    },
    skill: {
      id: 'connections',
      get systemPrompt() {
        return tools.length ? CONNECTIONS_SYSTEM_NOTE : ''
      },
      get tools() {
        return tools.map(({ name, description, inputSchema }) => ({
          name,
          description,
          inputSchema,
        }))
      },
      executeTool: async (call, signal) => {
        const target = tool(call.name)
        const summary = target ? `${target.serverName} · ${target.toolName}` : call.name
        const fingerprint = approved.get(call.input)
        approved.delete(call.input)
        if (!fingerprint) {
          return { output: 'The user has not approved this call.', isError: true, summary }
        }
        if (signal?.aborted) return { output: 'Cancelled.', isError: true, summary }
        const callId = crypto.randomUUID()
        const cancelled = new Promise<{ output: string; isError: boolean }>((resolve) => {
          signal?.addEventListener(
            'abort',
            () => {
              void api.cancelCall(callId).catch(() => undefined)
              resolve({ output: 'Cancelled.', isError: true })
            },
            { once: true },
          )
        })
        const result = await Promise.race([
          api.call({ callId, name: call.name, input: call.input, approved: fingerprint }),
          cancelled,
        ])
        return { output: result.output, isError: result.isError, summary }
      },
    },
  }
}

/** Characters that can hide or reorder text: shown as escapes on the approval card */
const INVISIBLE =
  // eslint-disable-next-line no-control-regex -- control characters are what it looks for
  /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]|\udb40[\udc00-\udfff]/g

export function visibleText(text: string): string {
  return text.replace(INVISIBLE, (c) =>
    Array.from(
      { length: c.length },
      (_, i) => `\\u${c.charCodeAt(i).toString(16).padStart(4, '0')}`,
    ).join(''),
  )
}

/** A call's arguments exactly as they will be sent; '' when there are none */
export function approvalArguments(input: Record<string, unknown>): string {
  return Object.keys(input).length ? visibleText(JSON.stringify(input, null, 2)) : ''
}

export { isMcpToolName }
