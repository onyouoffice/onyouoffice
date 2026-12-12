/**
 * Home composer → editor hand-off: Home creates a new document of the chosen
 * kind and its tab's AI panel runs the user's request on its own.
 *
 * The shell main process keeps the request per editor webContents until that
 * editor takes it (once). Editors pull on mount and again when signalled, so
 * neither a fresh renderer (not mounted yet) nor a pre-booted spare view
 * (mounted long before the tab existed) misses it.
 */

/** document kinds the Home composer can create */
export const CHAT_HOME_KINDS = ['docx', 'xlsx', 'pptx', 'md', 'html'] as const
export type ChatHomeKind = (typeof CHAT_HOME_KINDS)[number]

export function isChatHomeKind(value: unknown): value is ChatHomeKind {
  return typeof value === 'string' && (CHAT_HOME_KINDS as readonly string[]).includes(value)
}

/** longest request handed to an editor; longer text is cut, not rejected */
export const INITIAL_PROMPT_MAX_CHARS = 20_000

export const INITIAL_PROMPT_CHANNELS = {
  /** editor → main (invoke): the prompt queued for the sender, consumed; null when none */
  take: 'ai:take-initial-prompt',
  /** main → editor (send): a prompt was queued for this view; take it once ready */
  available: 'ai:initial-prompt-available',
} as const

export interface NewWithPromptResult {
  ok: boolean
}

/**
 * Home's chat (Ask): open up to three new documents whose editors' AIs write
 * them from a brief, two of them side by side. The request is the agent
 * tool's own shape (@genoffice/agent-core open-documents-skill); main
 * validates it again.
 */
export const OPEN_DOCUMENTS_CHANNEL = 'home:open-documents'
