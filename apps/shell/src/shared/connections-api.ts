/**
 * Connected MCP servers as the renderer sees them. Secrets (OAuth tokens,
 * header values, the query part of an address) never cross to the renderer;
 * only whether one is set.
 */

/** Remote transport: Streamable HTTP, or the older HTTP+SSE */
export type RemoteTransport = 'http' | 'sse'

export type ConnectionStatus = 'not-checked' | 'connected' | 'needs-sign-in' | 'failed'

/** Why the last check or save failed; the renderer words it */
export type ConnectionErrorCode =
  | 'url'
  | 'header'
  | 'limit'
  | 'private'
  | 'redirect'
  | 'token'
  | 'sign-in'
  | 'sign-in-unsupported'
  | 'sign-in-unsafe'
  | 'unreachable'
  | 'timeout'
  | 'storage'
  | 'cancelled'
  | 'server'

export interface ConnectionTool {
  /** the name the server reported */
  name: string
  description: string
  /** the server marked it read-only (its own word, never trusted) */
  readOnly: boolean
  /** offered to the chat; every call still asks first */
  on: boolean
  /** the chat can take it (its name fits the model limits and is unambiguous) */
  usable: boolean
}

export interface ConnectionView {
  id: string
  name: string
  /** the address without its query part */
  url: string
  host: string
  transport: RemoteTransport
  enabled: boolean
  status: ConnectionStatus
  error?: { code: ConnectionErrorCode; detail?: string }
  /** the user signed in to it (OAuth tokens are stored) */
  signedIn: boolean
  /** the header a token is sent in, when one is set */
  headerName?: string
  hasToken: boolean
  tools: ConnectionTool[]
  /** when the tool list was last read, epoch ms; 0 before the first check */
  checkedAt: number
}

export interface ConnectionInput {
  /** present when editing */
  id?: string
  /** the host name when left empty */
  name: string
  url: string
  /** Authorization when left out */
  headerName?: string
  /** undefined keeps the stored token, '' removes it */
  token?: string
}

export type ConnectionResult =
  { ok: true; view: ConnectionView } | { ok: false; error: ConnectionErrorCode; detail?: string }

/** One tool as the chat is offered it */
export interface ConnectionChatTool {
  /** mcp__<server>__<tool> */
  name: string
  description: string
  inputSchema: Record<string, unknown>
  serverName: string
  host: string
  toolName: string
  /** identifies the server address and the tool definition an approval is given for */
  fingerprint: string
}

export interface ConnectionCall {
  callId: string
  name: string
  input: Record<string, unknown>
  /** the fingerprint shown on the approval card */
  approved: string
}

export interface ConnectionCallResult {
  output: string
  isError: boolean
}

export interface ConnectionsApi {
  list(): Promise<ConnectionView[]>
  save(input: ConnectionInput): Promise<ConnectionResult>
  remove(id: string): Promise<void>
  setEnabled(id: string, enabled: boolean): Promise<ConnectionResult>
  setTool(id: string, tool: string, on: boolean): Promise<ConnectionResult>
  /** connect and read the tool list; `signIn` lets it open the server's sign-in page */
  test(id: string, signIn: boolean): Promise<ConnectionResult>
  /** stop a check (or a sign-in still waiting for the browser) */
  cancelTest(id: string): Promise<void>
  /** forget the sign-in */
  signOut(id: string): Promise<ConnectionResult>
  /** the tools the Home chat is offered now */
  chatTools(): Promise<ConnectionChatTool[]>
  /** run one tool the user approved */
  call(call: ConnectionCall): Promise<ConnectionCallResult>
  cancelCall(callId: string): Promise<void>
}

/** Most tools offered to one chat (several providers refuse more than 128 in all) */
export const CHAT_TOOL_LIMIT = 80

export const CONNECTIONS_CHANNELS = {
  list: 'connections:list',
  save: 'connections:save',
  remove: 'connections:remove',
  setEnabled: 'connections:set-enabled',
  setTool: 'connections:set-tool',
  test: 'connections:test',
  cancelTest: 'connections:cancel-test',
  signOut: 'connections:sign-out',
  chatTools: 'connections:chat-tools',
  call: 'connections:call',
  cancelCall: 'connections:cancel-call',
} as const
