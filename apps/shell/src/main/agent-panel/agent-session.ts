import type { AgentEvent, AgentKind } from '../../shared/agent-panel-api'

/**
 * How a CLI is started. Normally the resolved CLI binary with no prefix;
 * tests run a fake CLI script through Node (`process.execPath` + script).
 */
export interface AgentLaunch {
  command: string
  prefixArgs: string[]
}

export interface AgentSessionOptions {
  /** the folder the agent works in (already validated by the caller) */
  cwd: string
  emit: (event: AgentEvent) => void
  /** user-configured CLI path; found on PATH and the usual install folders when absent */
  cliPath?: string
  launch?: AgentLaunch
  /** SIGTERM to SIGKILL grace when the process is stopped */
  stopGraceMs?: number
  /** how long a stopped turn may take to wind down before the process is ended */
  interruptGraceMs?: number
}

export interface AgentSession {
  readonly kind: AgentKind
  readonly cwd: string
  /** Send a user message; starts the CLI on first use. Rejects while a turn runs. */
  prompt(text: string): Promise<void>
  /** Stop the running turn. Waiting permission requests are denied. */
  cancel(): Promise<void>
  /** Answer a permission card. False when the request is not waiting any more. */
  respondPermission(requestId: string, allow: boolean): boolean
  /** End the session; resolves once the CLI process has exited. */
  close(): Promise<void>
  /** the CLI process id while it runs (tests, diagnostics) */
  readonly pid: number | undefined
}

export const DENIED_MESSAGE = 'The user denied this action in the panel.'
export const INTERRUPT_GRACE_MS = 5_000
