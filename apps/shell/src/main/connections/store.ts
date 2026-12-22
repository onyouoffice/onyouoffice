import { createHash, randomUUID } from 'node:crypto'
import { mcpToolName, parseMcpToolName, suggestServerSlug } from '@genoffice/agent-core/connections'
import type {
  ConnectionErrorCode,
  ConnectionStatus,
  ConnectionTool,
  ConnectionView,
  RemoteTransport,
} from '../../shared/connections-api'

/**
 * The user's MCP servers as kept in userData/connections.json. Everything
 * secret (OAuth tokens, a header value, the query part of an address) lives in
 * a separate sealed file (secrets.ts), never here.
 *
 * Reading treats the file as untrusted: a malformed entry is dropped, never
 * repaired into something that runs.
 */

export const CONNECTIONS_KEY = 'connections'
export const MAX_SERVERS = 30
const MAX_TOOLS = 200
const MAX_SCHEMA_CHARS = 32_768

export interface StoredTool {
  name: string
  description: string
  inputSchema: Record<string, unknown>
  readOnly: boolean
}

export interface StoredConnection {
  id: string
  name: string
  slug: string
  /** without its query part (sealed) */
  url: string
  transport: RemoteTransport
  /** the header name a token is sent in (its value is sealed) */
  headerName?: string
  enabled: boolean
  tools: StoredTool[]
  /** names of the tools the user turned off; kept while a tool is missing from the list */
  off: string[]
  checkedAt: number
  status: ConnectionStatus
  error?: { code: ConnectionErrorCode; detail?: string }
}

export interface ConnectionsFile {
  v: 1
  servers: StoredConnection[]
}

const STATUSES: ReadonlySet<string> = new Set([
  'not-checked',
  'connected',
  'needs-sign-in',
  'failed',
])

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, max = 2_048): string => (typeof v === 'string' ? v.slice(0, max) : '')

function parseTool(raw: unknown): StoredTool | null {
  if (!isRecord(raw) || typeof raw.name !== 'string' || !raw.name || raw.name.length > 128)
    return null
  return {
    name: raw.name,
    description: str(raw.description, 4_096),
    inputSchema: isRecord(raw.inputSchema) ? raw.inputSchema : { type: 'object' },
    readOnly: raw.readOnly === true,
  }
}

function parseServer(raw: unknown): StoredConnection | null {
  if (!isRecord(raw)) return null
  if (typeof raw.id !== 'string' || !raw.id) return null
  if (typeof raw.slug !== 'string' || !raw.slug) return null
  if (typeof raw.url !== 'string' || !URL.canParse(raw.url)) return null
  return {
    id: str(raw.id, 64),
    name: str(raw.name, 120) || str(raw.slug, 64),
    slug: str(raw.slug, 64),
    url: str(raw.url),
    transport: raw.transport === 'sse' ? 'sse' : 'http',
    ...(typeof raw.headerName === 'string' && raw.headerName
      ? { headerName: str(raw.headerName, 64) }
      : {}),
    enabled: raw.enabled === true,
    tools: Array.isArray(raw.tools)
      ? raw.tools.map(parseTool).filter((t): t is StoredTool => t !== null)
      : [],
    off: Array.isArray(raw.off) ? raw.off.filter((n): n is string => typeof n === 'string') : [],
    checkedAt: typeof raw.checkedAt === 'number' ? raw.checkedAt : 0,
    status: STATUSES.has(raw.status as string) ? (raw.status as ConnectionStatus) : 'not-checked',
    ...(isRecord(raw.error) && typeof raw.error.code === 'string'
      ? {
          error: {
            code: raw.error.code as ConnectionErrorCode,
            ...(typeof raw.error.detail === 'string' ? { detail: str(raw.error.detail, 240) } : {}),
          },
        }
      : {}),
  }
}

/** The stored list as read from disk; anything malformed is left out */
export function parseConnectionsFile(raw: unknown): ConnectionsFile {
  const servers = isRecord(raw) && Array.isArray(raw.servers) ? raw.servers : []
  const ids = new Set<string>()
  const slugs = new Set<string>()
  const out: StoredConnection[] = []
  for (const entry of servers) {
    const s = parseServer(entry)
    if (!s || ids.has(s.id) || slugs.has(s.slug)) continue
    ids.add(s.id)
    slugs.add(s.slug)
    out.push(s)
  }
  return { v: 1, servers: out }
}

/** An address split for storage: what may be shown and saved, and the query kept sealed */
export function splitSecretUrl(raw: string): { url: string; query: string } | null {
  let parsed: URL
  try {
    parsed = new URL(raw)
  } catch {
    return null
  }
  if (parsed.username || parsed.password) return null
  const query = parsed.search
  parsed.search = ''
  parsed.hash = ''
  return { url: parsed.toString(), query }
}

/** A new entry: on, unchecked, with a slug no other entry has */
export function newConnection(
  file: ConnectionsFile,
  input: { name: string; url: string; headerName?: string },
): StoredConnection {
  const name = input.name.trim().slice(0, 120)
  const slug = suggestServerSlug(
    name,
    file.servers.map((s) => s.slug),
  )
  return {
    id: randomUUID(),
    name: name || slug,
    slug,
    url: input.url,
    transport: 'http',
    ...(input.headerName ? { headerName: input.headerName } : {}),
    enabled: true,
    tools: [],
    off: [],
    checkedAt: 0,
    status: 'not-checked',
  }
}

export interface ListedTool {
  name: string
  title?: string
  description?: string
  inputSchema?: unknown
  annotations?: { readOnlyHint?: unknown } | undefined
}

/** Take a fresh tool list; what the user turned off stays off, listed or not */
export function applyToolList(
  server: StoredConnection,
  listed: readonly ListedTool[],
  now: number,
): StoredConnection {
  const tools: StoredTool[] = []
  const seen = new Set<string>()
  for (const raw of listed) {
    if (tools.length >= MAX_TOOLS) break
    if (!raw || typeof raw.name !== 'string' || !raw.name || raw.name.length > 128) continue
    if (seen.has(raw.name)) continue
    seen.add(raw.name)
    const inputSchema = isRecord(raw.inputSchema) ? raw.inputSchema : { type: 'object' }
    if (JSON.stringify(inputSchema).length > MAX_SCHEMA_CHARS) continue
    tools.push({
      name: raw.name,
      description: str(raw.description, 4_096) || str(raw.title, 200),
      inputSchema,
      readOnly: raw.annotations?.readOnlyHint === true,
    })
  }
  return { ...server, tools, checkedAt: now }
}

/**
 * What an approval is given for: this server at this address and the tool as
 * its server described it then. When any of it changes, the chat asks again.
 */
export function approvalFingerprint(server: StoredConnection, tool: StoredTool): string {
  return createHash('sha256')
    .update(JSON.stringify([server.id, server.url, tool.name, tool.description, tool.inputSchema]))
    .digest('hex')
    .slice(0, 32)
}

/** The single item that matches; undefined when none or several do */
function single<T>(items: readonly T[], matches: (item: T) => boolean): T | undefined {
  const hits = items.filter(matches)
  return hits.length === 1 ? hits[0] : undefined
}

/** The server and tool an AI-facing name stands for, when it stands for exactly one */
export function resolveConnectionTool(
  file: ConnectionsFile,
  fullName: string,
): { server: StoredConnection; tool: StoredTool } | null {
  const parts = parseMcpToolName(fullName)
  if (parts === null) return null
  const server = single(file.servers, (s) => s.slug === parts.server)
  if (server === undefined) return null
  const tool = single(server.tools, (t) => mcpToolName(server.slug, t.name) === fullName)
  return tool === undefined ? null : { server, tool }
}

export function connectionView(
  server: StoredConnection,
  secret: { signedIn: boolean; hasToken: boolean },
): ConnectionView {
  const file: ConnectionsFile = { v: 1, servers: [server] }
  const tools: ConnectionTool[] = server.tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    readOnly: tool.readOnly,
    on: !server.off.includes(tool.name),
    usable: resolveConnectionTool(file, mcpToolName(server.slug, tool.name)) !== null,
  }))
  return {
    id: server.id,
    name: server.name,
    url: server.url,
    host: new URL(server.url).host,
    transport: server.transport,
    enabled: server.enabled,
    status: server.status,
    ...(server.error ? { error: server.error } : {}),
    ...(server.headerName ? { headerName: server.headerName } : {}),
    ...secret,
    tools,
    checkedAt: server.checkedAt,
  }
}
