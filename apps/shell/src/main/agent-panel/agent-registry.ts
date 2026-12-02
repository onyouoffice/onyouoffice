import { randomUUID } from 'node:crypto'
import type { AgentEvent, AgentKind } from '../../shared/agent-panel-api'
import type { AgentSession, AgentSessionOptions } from './agent-session'
import { ClaudeAgentSession } from './claude-agent'
import { CodexAgentSession } from './codex-agent'

export type AgentSessionFactory = (kind: AgentKind, options: AgentSessionOptions) => AgentSession

export const defaultAgentSessionFactory: AgentSessionFactory = (kind, options) =>
  kind === 'claude' ? new ClaudeAgentSession(options) : new CodexAgentSession(options)

interface Entry {
  owner: number
  session: AgentSession
}

/**
 * Live panel sessions, each owned by the webContents that started it. A
 * session is reachable only from its owner, and goes away with it: panel
 * close, owner reload or destruction, and app quit all end the CLI process.
 */
export class AgentSessionRegistry {
  private readonly entries = new Map<string, Entry>()

  constructor(private readonly factory: AgentSessionFactory = defaultAgentSessionFactory) {}

  create(
    owner: number,
    kind: AgentKind,
    cwd: string,
    emit: (sessionId: string, event: AgentEvent) => void,
    extra: Partial<AgentSessionOptions> = {},
  ): string {
    const sessionId = randomUUID()
    const session = this.factory(kind, {
      ...extra,
      cwd,
      emit: (event) => emit(sessionId, event),
    })
    this.entries.set(sessionId, { owner, session })
    return sessionId
  }

  get(sessionId: string, owner: number): AgentSession | undefined {
    const entry = this.entries.get(sessionId)
    return entry && entry.owner === owner ? entry.session : undefined
  }

  async close(sessionId: string, owner?: number): Promise<void> {
    const entry = this.entries.get(sessionId)
    if (!entry || (owner !== undefined && entry.owner !== owner)) return
    this.entries.delete(sessionId)
    await entry.session.close()
  }

  async closeForOwner(owner: number): Promise<void> {
    const ids = [...this.entries].filter(([, entry]) => entry.owner === owner).map(([id]) => id)
    await Promise.all(ids.map((id) => this.close(id)))
  }

  async closeAll(): Promise<void> {
    await Promise.all([...this.entries.keys()].map((id) => this.close(id)))
  }

  get size(): number {
    return this.entries.size
  }
}
