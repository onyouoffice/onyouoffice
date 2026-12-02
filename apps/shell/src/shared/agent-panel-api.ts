/**
 * Agent side panel: the shell drives the user's own installed, signed-in
 * agent CLI (claude or codex) inside a folder the user chose, and the panel
 * shows its replies, tool calls and permission requests.
 *
 * The event model follows the Agent Client Protocol's session updates
 * (agent message chunks, tool calls and their updates, permission requests
 * answered with allow once / reject once), so a later ACP transport can feed
 * the same panel. Phase 1 talks to each CLI directly.
 */

/** which CLI runs the session */
export type AgentKind = 'claude' | 'codex'

/** ACP tool kinds the panel draws an icon for */
export type AgentToolKind = 'read' | 'edit' | 'delete' | 'execute' | 'search' | 'fetch' | 'other'

export type AgentToolStatus = 'pending' | 'in_progress' | 'completed' | 'failed'

export type AgentStopReason = 'end_turn' | 'cancelled' | 'error'

export type AgentEvent =
  /** the CLI process is being started (first message of a session) */
  | { type: 'starting' }
  /** a piece of the agent's reply; chunks with the same id belong to one message */
  | { type: 'message-chunk'; messageId: string; text: string }
  | {
      type: 'tool-call'
      toolCallId: string
      title: string
      kind: AgentToolKind
      status: AgentToolStatus
      detail?: string
    }
  | {
      type: 'tool-call-update'
      toolCallId: string
      status?: AgentToolStatus
      title?: string
      detail?: string
    }
  /** the agent wants to run something that needs the user's yes */
  | {
      type: 'permission-request'
      requestId: string
      toolCallId?: string
      title: string
      detail?: string
    }
  /** a request was answered, or dropped because the turn was stopped */
  | { type: 'permission-resolved'; requestId: string; outcome: 'allowed' | 'denied' | 'cancelled' }
  | { type: 'turn-end'; stopReason: AgentStopReason }
  | { type: 'error'; message: string }
  /** the CLI process is gone; the next message starts a new one */
  | { type: 'closed' }

export interface AgentFolder {
  path: string
  /** last path segment, for the folder chip */
  name: string
}

export interface AgentStartResult {
  ok: boolean
  sessionId?: string
  error?: string
}

export interface AgentPanelApi {
  /** the active document's folder, or null (Home, untitled document) */
  defaultFolder(): Promise<AgentFolder | null>
  /** native folder picker; null when cancelled */
  pickFolder(): Promise<AgentFolder | null>
  /** a session bound to a folder returned by defaultFolder or pickFolder */
  start(agent: AgentKind, folderPath: string): Promise<AgentStartResult>
  prompt(sessionId: string, text: string): Promise<void>
  /** stop the running turn; pending permission requests are denied */
  cancel(sessionId: string): Promise<void>
  /** answer a permission card: allow once or deny */
  respondPermission(sessionId: string, requestId: string, allow: boolean): Promise<boolean>
  /** end the session and its CLI process */
  close(sessionId: string): Promise<void>
  /** reserve (or release) the panel's width beside the document views */
  setPanelOpen(open: boolean): void
  /** the composer has keyboard focus, so a window refocus keeps it there */
  setComposerFocused(focused: boolean): void
  onEvent(handler: (sessionId: string, event: AgentEvent) => void): () => void
}

export const AGENT_PANEL_CHANNELS = {
  defaultFolder: 'agent-panel:default-folder',
  pickFolder: 'agent-panel:pick-folder',
  start: 'agent-panel:start',
  prompt: 'agent-panel:prompt',
  cancel: 'agent-panel:cancel',
  respondPermission: 'agent-panel:respond-permission',
  close: 'agent-panel:close',
  setPanelOpen: 'agent-panel:set-open',
  setComposerFocused: 'agent-panel:composer-focused',
  event: 'agent-panel:event',
} as const

/** panel width in CSS px before the interface scale (agent-panel.css uses the same number) */
export const AGENT_PANEL_WIDTH = 360

/** a document view never gets narrower than this; the panel gives way instead */
export const MIN_DOCUMENT_WIDTH = 320

/**
 * Width (DIP) the panel takes from the document views at an interface scale.
 * The panel is `zoom`ed like the tab strip, so its rendered width grows with
 * the scale; on a window too narrow for both, the document keeps
 * MIN_DOCUMENT_WIDTH and the panel overlaps the rest.
 */
export function agentPanelInset(windowWidth: number, scale = 1): number {
  const wanted = Math.round(AGENT_PANEL_WIDTH * scale)
  return Math.max(0, Math.min(wanted, windowWidth - MIN_DOCUMENT_WIDTH))
}
