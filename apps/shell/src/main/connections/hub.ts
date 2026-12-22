import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { UnauthorizedError } from '@modelcontextprotocol/sdk/client/auth.js'
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import type { FetchLike } from '@modelcontextprotocol/sdk/shared/transport.js'
import { ErrorCode, McpError } from '@modelcontextprotocol/sdk/types.js'
import {
  mcpToolName,
  shapeMcpResult,
  untrustedDescription,
  untrustedSchema,
  wrapUntrustedResult,
  type ShapedMcpResult,
} from '@genoffice/agent-core/connections'
import { CHAT_TOOL_LIMIT, type ConnectionChatTool } from '../../shared/connections-api'
import { ConnectionError, errorText } from './errors'
import {
  createOAuthProvider,
  SignInRequiredError,
  startLoopbackReceiver,
  type LoopbackReceiver,
} from './oauth'
import type { SecretStore } from './secrets'
import {
  applyToolList,
  approvalFingerprint,
  resolveConnectionTool,
  type ConnectionsFile,
  type ListedTool,
  type StoredConnection,
} from './store'

/**
 * The connections as a running client, through the official MCP TypeScript SDK
 * (Streamable HTTP, with HTTP+SSE as the fallback the SDK documents): the
 * check, the tools a chat is offered and the calls it makes. A call runs only
 * with the fingerprint of the approval the user gave, and only while the tool
 * is still on and still what the user approved.
 */

export const CALL_TIMEOUT_MS = 120_000
const CONNECT_TIMEOUT_MS = 30_000
/** OAuth discovery, registration and token requests */
const AUTH_REQUEST_TIMEOUT_MS = 20_000
/** a connection is closed after this long without a call */
const IDLE_CLOSE_MS = 10 * 60 * 1000
/** longest result handed to the chat model */
export const RESULT_MAX_CHARS = 40_000

export interface HubDeps {
  read(): ConnectionsFile
  write(file: ConnectionsFile): void
  secrets: SecretStore
  /** the guarded fetch (guarded-fetch.ts) */
  fetch: FetchLike
  openExternal(url: string): Promise<void>
  /** the page the browser shows when it comes back from a sign-in */
  signInPage(ok: boolean): string
  clientName: string
  version: string
  now?(): number
  callTimeoutMs?: number
}

type RemoteTransportClient = StreamableHTTPClientTransport | SSEClientTransport

interface Live {
  client: Client
  timer?: ReturnType<typeof setTimeout>
}

/**
 * A server's input schema as a model is given it: always an object, without
 * the dialect markers (`$schema`, `$id`) some providers and validators refuse.
 * The words in it are the server's: untrusted, like its descriptions.
 */
export function modelSchema(schema: Record<string, unknown>): Record<string, unknown> {
  const { $schema: _dialect, $id: _id, ...rest } = schema
  return { ...untrustedSchema(rest), type: 'object' }
}

/** A fetch that adds `headers` only to requests for `origin` */
export function scopedFetch(
  base: FetchLike,
  origin: string,
  headers: Record<string, string>,
): FetchLike {
  if (!Object.keys(headers).length) return base
  return (input, init) => {
    if (new URL(input instanceof URL ? input.href : String(input)).origin !== origin)
      return base(input, init)
    const merged = new Headers(init?.headers)
    for (const [name, value] of Object.entries(headers)) merged.set(name, value)
    return base(input, { ...init, headers: merged })
  }
}

function isTimeout(error: unknown): boolean {
  return (
    (error instanceof McpError && error.code === ErrorCode.RequestTimeout) ||
    (error instanceof Error && error.name === 'TimeoutError')
  )
}

export class ConnectionsHub {
  private live = new Map<string, Live>()
  private connecting = new Map<string, Promise<Live>>()
  private receivers = new Map<string, LoopbackReceiver>()
  /** bumped by close(): a connection still opening for an older generation is shut on arrival */
  private generation = new Map<string, number>()

  constructor(private readonly deps: HubDeps) {}

  private update(
    id: string,
    change: (server: StoredConnection) => StoredConnection,
  ): StoredConnection | null {
    const file = this.deps.read()
    const index = file.servers.findIndex((s) => s.id === id)
    if (index < 0) return null
    const next = change(file.servers[index]!)
    file.servers[index] = next
    this.deps.write(file)
    return next
  }

  /** One way in: connect over `kind`, signing in through `receiver` when there is one */
  private async attempt(
    server: StoredConnection,
    kind: 'http' | 'sse',
    receiver: LoopbackReceiver | undefined,
  ): Promise<Live> {
    const secrets = this.deps.secrets.get(server.id)
    const url = new URL(server.url)
    if (secrets.urlQuery) url.search = secrets.urlQuery
    const headers: Record<string, string> = {}
    if (server.headerName && secrets.headerValue) headers[server.headerName] = secrets.headerValue
    const hasToken = Object.keys(headers).length > 0

    let refused = false
    let redirected = false
    const base: FetchLike = async (input, init) => {
      const target = new URL(input instanceof URL ? input.href : String(input))
      const own = target.origin === url.origin && target.pathname === url.pathname
      const deadline = AbortSignal.timeout(AUTH_REQUEST_TIMEOUT_MS)
      const response = await this.deps.fetch(
        target,
        // the MCP endpoint answers under the call's own timeout
        own
          ? init
          : { ...init, signal: init?.signal ? AbortSignal.any([init.signal, deadline]) : deadline },
      )
      if (own && response.status === 401) refused = true
      return response
    }
    // the token goes only to the server's own origin, never to OAuth discovery or an
    // authorization server elsewhere
    const scoped = scopedFetch(base, url.origin, headers)
    const oauth = hasToken
      ? undefined
      : createOAuthProvider({
          id: server.id,
          secrets: this.deps.secrets,
          clientName: this.deps.clientName,
          fetch: scoped,
          ...(receiver
            ? {
                interactive: {
                  receiver,
                  open: async (page: string) => {
                    redirected = true
                    await this.deps.openExternal(page)
                  },
                },
              }
            : {}),
        })
    const options = oauth ? { fetch: oauth.fetch, authProvider: oauth.provider } : { fetch: scoped }
    const connect = async (): Promise<{ client: Client; transport: RemoteTransportClient }> => {
      const transport =
        kind === 'sse'
          ? new SSEClientTransport(url, options)
          : new StreamableHTTPClientTransport(url, options)
      const client = new Client(
        { name: this.deps.clientName, version: this.deps.version },
        { capabilities: {} },
      )
      try {
        await client.connect(transport, { timeout: CONNECT_TIMEOUT_MS })
      } catch (error) {
        if (error instanceof UnauthorizedError && receiver && redirected) {
          redirected = false
          // the browser is on the server's sign-in page: wait for it to come back
          await transport.finishAuth(await receiver.code)
          await client.close().catch(() => undefined)
          return connect()
        }
        await client.close().catch(() => undefined)
        throw error
      }
      return { client, transport }
    }
    try {
      return { client: (await connect()).client }
    } catch (error) {
      if (error instanceof ConnectionError) throw error
      if (isTimeout(error))
        throw new ConnectionError('timeout', 'The server did not answer in time.')
      if (refused && hasToken) {
        throw new ConnectionError('token', 'The server did not accept the token.')
      }
      if (error instanceof SignInRequiredError || (error instanceof UnauthorizedError && !receiver))
        throw error
      if (refused) {
        throw new ConnectionError(
          'sign-in-unsupported',
          'This server uses a sign-in this app does not support.',
          errorText(error),
        )
      }
      throw error
    }
  }

  private async open(server: StoredConnection, signIn: boolean): Promise<Live> {
    const receiver = signIn ? await startLoopbackReceiver(this.deps.signInPage) : undefined
    if (receiver) {
      this.receivers.set(server.id, receiver)
      // a client registered for an earlier sign-in names another return port: register again
      if (!this.deps.secrets.get(server.id).tokens) {
        this.deps.secrets.clear(server.id, ['client', 'codeVerifier'])
      }
    }
    try {
      try {
        return await this.attempt(server, server.transport, receiver)
      } catch (error) {
        const status = (error as { code?: unknown } | null)?.code
        if (server.transport !== 'http' || (status !== 404 && status !== 405)) throw error
        // an older server that only speaks HTTP+SSE (the SDK's documented fallback)
        const live = await this.attempt(server, 'sse', receiver).catch(() => {
          throw error
        })
        this.update(server.id, (s) => ({ ...s, transport: 'sse' }))
        return live
      }
    } catch (error) {
      if (error instanceof ConnectionError) throw error
      if (error instanceof UnauthorizedError || error instanceof SignInRequiredError) {
        throw new ConnectionError('sign-in', 'Sign in to use this connection.')
      }
      throw new ConnectionError('server', errorText(error), errorText(error))
    } finally {
      receiver?.close()
      if (this.receivers.get(server.id) === receiver) this.receivers.delete(server.id)
    }
  }

  private async client(server: StoredConnection, signIn = false): Promise<Live> {
    const existing = this.live.get(server.id)
    if (existing) return existing
    const pending = this.connecting.get(server.id)
    if (pending) return pending
    const born = this.generation.get(server.id) ?? 0
    const opening = this.open(server, signIn)
      .then(async (live) => {
        if ((this.generation.get(server.id) ?? 0) !== born) {
          await live.client.close().catch(() => undefined)
          throw new ConnectionError('cancelled', 'This connection was closed while connecting.')
        }
        this.live.set(server.id, live)
        live.client.onclose = () => {
          if (this.live.get(server.id) === live) this.live.delete(server.id)
        }
        return live
      })
      .finally(() => {
        if (this.connecting.get(server.id) === opening) this.connecting.delete(server.id)
      })
    this.connecting.set(server.id, opening)
    return opening
  }

  /**
   * A stored sign-in is tried without the browser first (refresh included).
   * When it cannot be used any more, the stored tokens and the client
   * registered for an earlier return port are dropped before the browser
   * sign-in, so a stale registration never meets a new port.
   */
  private async connectForCheck(server: StoredConnection, signIn: boolean): Promise<Live> {
    if (!signIn || !this.deps.secrets.get(server.id).tokens) return this.client(server, signIn)
    try {
      return await this.client(server, false)
    } catch (error) {
      if (!(error instanceof ConnectionError) || error.code !== 'sign-in') throw error
      this.deps.secrets.clear(server.id, ['tokens', 'client', 'codeVerifier'])
      return this.client(server, true)
    }
  }

  private touch(id: string): void {
    const live = this.live.get(id)
    if (!live) return
    if (live.timer) clearTimeout(live.timer)
    live.timer = setTimeout(() => void this.close(id), IDLE_CLOSE_MS)
    live.timer.unref?.()
  }

  /** Close the connection, or stop one that is still opening or waiting for a sign-in */
  async close(id: string): Promise<void> {
    this.generation.set(id, (this.generation.get(id) ?? 0) + 1)
    this.receivers.get(id)?.cancel()
    this.connecting.delete(id)
    const live = this.live.get(id)
    this.live.delete(id)
    if (live?.timer) clearTimeout(live.timer)
    await live?.client.close().catch(() => undefined)
  }

  async closeAll(): Promise<void> {
    const ids = new Set([...this.live.keys(), ...this.connecting.keys()])
    await Promise.all([...ids].map((id) => this.close(id)))
  }

  /**
   * The connection check: connect (through the browser when the user pressed
   * Sign in), read the tool list, and keep the outcome.
   */
  async test(id: string, signIn: boolean): Promise<StoredConnection | null> {
    const server = this.deps.read().servers.find((s) => s.id === id)
    if (!server) return null
    await this.close(id)
    const born = this.generation.get(id)
    const current = (s: StoredConnection) =>
      this.generation.get(id) === born && s.url === server.url
    try {
      const live = await this.connectForCheck(server, signIn)
      const tools: ListedTool[] = []
      let cursor: string | undefined
      for (let page = 0; page < 10; page++) {
        const listed = await live.client.listTools(cursor ? { cursor } : undefined, {
          timeout: CONNECT_TIMEOUT_MS,
        })
        tools.push(...(listed.tools as ListedTool[]))
        cursor = listed.nextCursor
        if (!cursor) break
      }
      this.touch(id)
      return this.update(id, (s) => {
        if (!current(s)) return s
        const next = applyToolList(s, tools, this.deps.now?.() ?? Date.now())
        delete next.error
        return { ...next, status: 'connected' }
      })
    } catch (error) {
      const failure =
        error instanceof ConnectionError
          ? error
          : isTimeout(error)
            ? new ConnectionError('timeout', 'The server did not answer in time.')
            : new ConnectionError('server', errorText(error), errorText(error))
      return this.update(id, (s) => {
        if (failure.code === 'cancelled' || !current(s)) return s
        // a server that merely wants a sign-in has not failed
        const needsSignIn = failure.code === 'sign-in'
        const next: StoredConnection = { ...s, status: needsSignIn ? 'needs-sign-in' : 'failed' }
        delete next.error
        if (!needsSignIn || signIn) {
          next.error = {
            code: failure.code,
            ...(failure.detail ? { detail: failure.detail } : {}),
          }
        }
        return next
      })
    }
  }

  // ---- the AI side -----------------------------------------------------

  /** The tools a chat is offered: every tool that is on, of every server that is on */
  chatTools(): ConnectionChatTool[] {
    const out: ConnectionChatTool[] = []
    const file = this.deps.read()
    for (const server of file.servers) {
      if (!server.enabled) continue
      for (const tool of server.tools) {
        if (out.length >= CHAT_TOOL_LIMIT) return out
        if (server.off.includes(tool.name)) continue
        const name = mcpToolName(server.slug, tool.name)
        // offer only a name that leads back to this very tool (two tools may sanitise alike)
        if (resolveConnectionTool(file, name)?.tool !== tool) continue
        out.push({
          name,
          description: untrustedDescription(server.name, tool.name, tool.description),
          inputSchema: modelSchema(tool.inputSchema),
          serverName: server.name,
          host: new URL(server.url).host,
          toolName: tool.name,
          fingerprint: approvalFingerprint(server, tool),
        })
      }
    }
    return out
  }

  /**
   * Run one tool the user approved. `approved` is the fingerprint shown on the
   * approval card; it is checked again here, before and after connecting. The
   * answer (or the server's error) comes back wrapped as untrusted content.
   */
  async call(
    fullName: string,
    input: Record<string, unknown>,
    approved: string,
    signal: AbortSignal,
  ): Promise<ShapedMcpResult> {
    const refuse = (output: string): ShapedMcpResult => ({ output, isError: true })
    const judge = () => {
      const target = resolveConnectionTool(this.deps.read(), fullName)
      if (!target) return refuse('No such connection tool is available.')
      if (!target.server.enabled || target.server.off.includes(target.tool.name)) {
        return refuse('The user has turned this tool off. Do not call it again.')
      }
      if (!approved || approvalFingerprint(target.server, target.tool) !== approved) {
        return refuse('This tool changed since the user approved it, so it did not run. Ask again.')
      }
      return target
    }
    const first = judge()
    if ('output' in first) return first
    const { server, tool } = first
    try {
      const live = await this.client(server)
      signal.throwIfAborted()
      const now = judge()
      if ('output' in now) return now
      const result = await live.client.callTool({ name: tool.name, arguments: input }, undefined, {
        signal,
        timeout: this.deps.callTimeoutMs ?? CALL_TIMEOUT_MS,
      })
      this.touch(server.id)
      return wrapUntrustedResult(server.name, tool.name, shapeMcpResult(result, RESULT_MAX_CHARS))
    } catch (error) {
      signal.throwIfAborted()
      if (isTimeout(error)) {
        // the answer may still be on its way: start clean next time
        await this.close(server.id)
        return refuse(
          `${server.name} did not answer in time. The tool may or may not have finished; tell the user before trying again.`,
        )
      }
      if (
        error instanceof UnauthorizedError ||
        error instanceof SignInRequiredError ||
        (error instanceof ConnectionError && error.code === 'sign-in')
      ) {
        await this.close(server.id)
        this.update(server.id, (s) => ({ ...s, status: 'needs-sign-in' }))
        return refuse(`${server.name} needs the user to sign in again under Home › Plugins.`)
      }
      if (error instanceof ConnectionError && error.code !== 'server') {
        return refuse(`Could not use ${server.name}: ${error.message}`)
      }
      // a dropped session is opened again by the next call
      if (!(error instanceof McpError)) await this.close(server.id)
      // the server's own error words are untrusted too
      return wrapUntrustedResult(server.name, tool.name, {
        output: errorText(error),
        isError: true,
      })
    }
  }
}
