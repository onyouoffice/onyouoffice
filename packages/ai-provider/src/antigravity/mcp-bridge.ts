/**
 * Loopback MCP server (streamable HTTP, JSON responses) that exposes exactly
 * the current turn's editor tools to `agy`. It listens on 127.0.0.1 with an
 * ephemeral port and accepts only requests carrying the session's bearer
 * token. The app, not `agy`, executes every tool.
 */
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { AgentToolDef } from '@genoffice/agent-core'
import { PRODUCT_COMMAND } from '../../../i18n/src/product'

/** Server name agy sees; its tools surface as `mcp_<server>_<tool>`. */
export const PANEL_MCP_SERVER_NAME = `${PRODUCT_COMMAND}_panel`
const MCP_PATH = '/mcp'
const MAX_BODY_BYTES = 16 * 1024 * 1024
const MCP_PROTOCOL_FALLBACK = '2025-06-18'

export interface McpToolOutcome {
  text: string
  isError?: boolean
}

export interface McpToolInvocation {
  name: string
  input: Record<string, unknown>
}

export interface PanelMcpBridge {
  url: string
  token: string
  serverName: string
  /** Every name agy may use for an allowed tool. */
  allowedToolNames: ReadonlySet<string>
  close(): Promise<void>
}

/** `mcp_<server>_<tool>` and the double-underscore spelling, built exactly (never parsed by prefix). */
export function panelToolNames(serverName: string, tools: readonly AgentToolDef[]): Set<string> {
  const names = new Set<string>()
  for (const tool of tools) {
    names.add(`mcp_${serverName}_${tool.name}`)
    names.add(`mcp__${serverName}__${tool.name}`)
  }
  return names
}

function tokenMatches(header: string | undefined, token: string): boolean {
  const match = /^Bearer\s+(.+)$/i.exec(header ?? '')
  if (!match) return false
  const given = Buffer.from(match[1]!.trim(), 'utf8')
  const expected = Buffer.from(token, 'utf8')
  return given.length === expected.length && timingSafeEqual(given, expected)
}

function readBody(req: IncomingMessage): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        resolve(null)
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function send(res: ServerResponse, status: number, body?: unknown): void {
  if (body === undefined) {
    res.writeHead(status).end()
    return
  }
  const payload = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json',
    'content-length': Buffer.byteLength(payload),
  })
  res.end(payload)
}

function rpcResult(id: unknown, result: unknown): Record<string, unknown> {
  return { jsonrpc: '2.0', id, result }
}

function rpcError(id: unknown, code: number, message: string): Record<string, unknown> {
  return { jsonrpc: '2.0', id: id ?? null, error: { code, message } }
}

export async function startPanelMcpBridge(options: {
  tools: readonly AgentToolDef[]
  execute: (call: McpToolInvocation) => Promise<McpToolOutcome>
  serverName?: string
  token?: string
}): Promise<PanelMcpBridge> {
  const serverName = options.serverName ?? PANEL_MCP_SERVER_NAME
  const token = options.token ?? randomBytes(24).toString('base64url')
  const byName = new Map(options.tools.map((tool) => [tool.name, tool]))

  const handle = async (
    message: Record<string, unknown>,
  ): Promise<Record<string, unknown> | null> => {
    const { id, method } = message
    const params = (message.params ?? {}) as Record<string, unknown>
    if (typeof method !== 'string') return rpcError(id, -32600, 'Invalid request')
    if (id === undefined) return null // notification
    switch (method) {
      case 'initialize':
        return rpcResult(id, {
          protocolVersion:
            typeof params.protocolVersion === 'string'
              ? params.protocolVersion
              : MCP_PROTOCOL_FALLBACK,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: serverName, version: '1.0.0' },
        })
      case 'ping':
        return rpcResult(id, {})
      case 'tools/list':
        return rpcResult(id, {
          tools: options.tools.map((tool) => ({
            name: tool.name,
            description: tool.description,
            inputSchema: tool.inputSchema,
          })),
        })
      case 'tools/call': {
        const name = typeof params.name === 'string' ? params.name : ''
        if (!byName.has(name)) return rpcError(id, -32602, `Unknown tool: ${name}`)
        const input =
          params.arguments &&
          typeof params.arguments === 'object' &&
          !Array.isArray(params.arguments)
            ? (params.arguments as Record<string, unknown>)
            : {}
        try {
          const outcome = await options.execute({ name, input })
          return rpcResult(id, {
            content: [{ type: 'text', text: outcome.text }],
            isError: outcome.isError === true,
          })
        } catch (error) {
          return rpcResult(id, {
            content: [{ type: 'text', text: `Tool failed: ${(error as Error).message}` }],
            isError: true,
          })
        }
      }
      default:
        return rpcError(id, -32601, `Method not found: ${method}`)
    }
  }

  const server = createServer((req, res) => {
    void (async () => {
      if (!tokenMatches(req.headers.authorization, token)) return send(res, 401)
      const path = (req.url ?? '').split('?')[0]
      if (path !== MCP_PATH) return send(res, 404)
      if (req.method === 'DELETE') return send(res, 200)
      if (req.method !== 'POST') return send(res, 405)
      const body = await readBody(req)
      if (body === null) return send(res, 413)
      let parsed: unknown
      try {
        parsed = JSON.parse(body)
      } catch {
        return send(res, 400, rpcError(null, -32700, 'Parse error'))
      }
      if (Array.isArray(parsed)) {
        const replies = (
          await Promise.all(parsed.map((item) => handle(item as Record<string, unknown>)))
        ).filter((reply) => reply !== null)
        return replies.length ? send(res, 200, replies) : send(res, 202)
      }
      const reply = await handle((parsed ?? {}) as Record<string, unknown>)
      return reply ? send(res, 200, reply) : send(res, 202)
    })().catch(() => {
      if (!res.headersSent) send(res, 500)
      else res.end()
    })
  })
  // A tool can wait on the user's review for a long time; let it.
  server.requestTimeout = 0
  server.headersTimeout = 60_000

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      server.off('error', reject)
      resolve()
    })
  })
  const { port } = server.address() as AddressInfo
  return {
    url: `http://127.0.0.1:${port}${MCP_PATH}`,
    token,
    serverName,
    allowedToolNames: panelToolNames(serverName, options.tools),
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections?.()
        server.close(() => resolve())
      }),
  }
}
