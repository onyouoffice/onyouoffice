import { useCallback, useEffect, useRef, useState } from 'react'
import { useComposerPopover, useDismissablePopover, useEscapeLayer } from '@genoffice/ui'
import type { Lang } from '@genoffice/i18n'
import type { AgentSkill } from '@genoffice/agent-core'
import { CHAT_HOME_STRINGS, type ChatPermissionStrings } from './strings-chat-home'
import { connectionStrings } from '../../shared/i18n/strings-connections'
import { isMcpToolName, visibleText } from './connections-skill'

/**
 * The chat's permission mode: how much the Home chat may do without asking.
 * The pill in the composer footer picks it; the gate below enforces it on
 * every tool call and on a Direct Route turn. Main's own guards (the SSRF
 * check on read_url, path grants) apply in every mode.
 */
export const CHAT_PERMISSION_MODES = ['plan', 'ask', 'auto-edit', 'full'] as const
export type ChatPermissionMode = (typeof CHAT_PERMISSION_MODES)[number]
export const DEFAULT_CHAT_PERMISSION_MODE: ChatPermissionMode = 'auto-edit'
export const CHAT_PERMISSION_STORAGE_KEY = 'onyou.chatPermissionMode'

type ModeStorage = Pick<Storage, 'getItem' | 'setItem'>

function defaultStorage(): ModeStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

export function isChatPermissionMode(value: unknown): value is ChatPermissionMode {
  return typeof value === 'string' && (CHAT_PERMISSION_MODES as readonly string[]).includes(value)
}

export function loadChatPermissionMode(
  storage: ModeStorage | null = defaultStorage(),
): ChatPermissionMode {
  try {
    const stored = storage?.getItem(CHAT_PERMISSION_STORAGE_KEY)
    return isChatPermissionMode(stored) ? stored : DEFAULT_CHAT_PERMISSION_MODE
  } catch {
    return DEFAULT_CHAT_PERMISSION_MODE
  }
}

export function saveChatPermissionMode(
  mode: ChatPermissionMode,
  storage: ModeStorage | null = defaultStorage(),
): void {
  try {
    storage?.setItem(CHAT_PERMISSION_STORAGE_KEY, mode)
  } catch {
    // private mode or a full quota: the choice lasts for this session only
  }
}

/** what a tool does, as far as permissions go */
export type ToolCategory = 'read' | 'edit' | 'external'

/** tools that only look: everything else in the chat writes or reaches out */
const READ_ONLY_TOOLS: ReadonlySet<string> = new Set([
  // knowledge base and attachments
  'search_knowledge_base',
  'read_knowledge_file',
  'read_attachment',
  // open documents, read only
  'list_open_documents',
  'read_open_document',
  // project folder, read only
  'list_project_files',
  'search_project',
  'read_project_file',
  // the CLI's guide pages
  'load_guide',
])

/** tools that create, change, rename or save documents and project files */
const EDIT_TOOLS: ReadonlySet<string> = new Set([
  'open_documents',
  'ask_document_ai',
  'rename_open_document',
  'create_document',
  'run_genoffice',
  'append_project_memory',
])

/** tools that reach outside the app (a web page, an MCP server) */
export function isExternalTool(name: string): boolean {
  return name === 'read_url' || /^mcp(?:__|[_:.-])/i.test(name)
}

/** an external tool whose name says it only reads (get_, list_, search_ …) */
function looksReadOnly(name: string): boolean {
  const verb = name.split(/__|[:.]/).pop() ?? name
  return /^(?:get|list|read|search|find|fetch|query|describe|lookup|view)(?:_|-|$)/i.test(verb)
}

export function classifyTool(name: string): ToolCategory {
  if (isExternalTool(name)) return 'external'
  if (EDIT_TOOLS.has(name)) return 'edit'
  if (READ_ONLY_TOOLS.has(name)) return 'read'
  // a tool added later is not trusted to only read until it is listed above
  return 'external'
}

export type GateDecision = 'run' | 'ask' | 'block'

export interface GateInput {
  mode: ChatPermissionMode
  name: string
  /** the user chose "Always allow in this chat" for this tool */
  alwaysAllowed?: boolean
  /** read_url: the URL is one the user typed in this conversation */
  userTypedUrl?: boolean
}

/** whether one tool call runs at once, waits for the user, or is refused */
export function gateToolCall({
  mode,
  name,
  alwaysAllowed = false,
  userTypedUrl = false,
}: GateInput): GateDecision {
  const category = classifyTool(name)
  if (category === 'read') return 'run'
  // a connected MCP server is someone else's code: no mode skips its approval card
  if (mode === 'full') return isMcpToolName(name) && !alwaysAllowed ? 'ask' : 'run'
  if (mode === 'plan') {
    if (category === 'edit') return 'block'
    // reading a page or an MCP lookup is still planning; a changing MCP call is not
    if (name === 'read_url') return userTypedUrl || alwaysAllowed ? 'run' : 'ask'
    if (looksReadOnly(name)) return alwaysAllowed ? 'run' : 'ask'
    return 'block'
  }
  if (alwaysAllowed) return 'run'
  if (mode === 'ask') return 'ask'
  // auto-edit: documents change at once; outside the app the existing read_url
  // consent stays (a typed URL reads at once) and an MCP call asks
  if (category === 'edit') return 'run'
  if (name === 'read_url' && userTypedUrl) return 'run'
  return 'ask'
}

export type DirectRouteDecision = 'run' | 'ask' | 'bypass'

/** a typed message that would go straight to a document's AI */
export function gateDirectRoute(
  mode: ChatPermissionMode,
  alwaysAllowed = false,
): DirectRouteDecision {
  if (mode === 'plan') return 'bypass'
  if (mode === 'ask' && !alwaysAllowed) return 'ask'
  return 'run'
}

/** the scope "Always allow in this chat" remembers a Direct Route turn under */
export const DIRECT_ROUTE_SCOPE = 'ask_document_ai'

export const PLAN_MODE_SYSTEM_HINT = `## Plan mode
The user set this chat to Plan mode: read and plan only. Look things up and
read documents as needed, then explain step by step what you would change and
why. Do not create, open for writing, edit, rename or save any document or
file, and do not call tools that change anything; such calls are refused.
End by telling the user to switch the mode to Ask or Auto-edit to apply the plan.`

export const PLAN_MODE_BLOCKED =
  'Refused: Plan mode is active, so this chat is read-only and nothing was changed. ' +
  'Do not retry. Explain the proposed changes to the user instead, and tell them to ' +
  'switch the permission mode to Ask or Auto-edit to apply them.'

export const PERMISSION_DENIED =
  'The user declined this action, so it did not run and nothing was changed. ' +
  'Do not retry it; tell the user what it would have done and continue without it.'

export type ApprovalChoice = 'allow' | 'always' | 'deny'

/**
 * What "Always allow in this chat" remembers a call under: the tool, and for
 * read_url the site too, so one yes never opens every URL the model builds.
 */
export function approvalScope(name: string, input: Record<string, unknown>): string {
  if (name !== 'read_url') return name
  const raw = typeof input['url'] === 'string' ? input['url'].trim() : ''
  try {
    return `read_url@${new URL(raw).host.toLowerCase()}`
  } catch {
    return 'read_url@'
  }
}

export interface ApprovalRequest {
  /** the approval scope (approvalScope), or DIRECT_ROUTE_SCOPE for a Direct Route turn */
  scope: string
  /** the tool that asks */
  tool: string
  category: ToolCategory
  /** what will run, for the card: a document title, a host, a tool */
  detail?: string | undefined
  /** a connected MCP server's tool: who gets what */
  connection?: { server: string; host: string; tool: string; arguments: string } | undefined
}

export interface PermissionGateDeps {
  mode: () => ChatPermissionMode
  /** "Always allow in this chat" was chosen for this scope in the active chat */
  isAlwaysAllowed: (scope: string) => boolean
  /** remember "Always allow in this chat" for this scope in the active chat */
  allowAlways: (scope: string) => void
  /** read_url: the URL is one the user typed in this conversation */
  userTypedUrl: (url: string) => boolean
  /** the inline card; settles 'deny' when the signal aborts */
  approve: (request: ApprovalRequest, signal?: AbortSignal) => Promise<ApprovalChoice>
  /** a short description of the call for the card */
  describe?: (name: string, input: Record<string, unknown>) => string | undefined
  /** a narrower scope than approvalScope for this tool (an MCP tool as it is defined now) */
  scopeOf?: (name: string) => string | undefined
  /** the server, tool and arguments of an MCP call, for the card */
  connection?: (name: string, input: Record<string, unknown>) => ApprovalRequest['connection']
  /** a call the gate let through (read_url: so its own consent does not ask again) */
  onApproved?: (name: string, input: Record<string, unknown>, scope: string) => void
}

/**
 * The composed chat skill with the permission mode in front of every tool.
 * tools and systemPrompt are live getters on the inner skill, so they are
 * forwarded as getters (a spread would freeze them).
 */
export function gateSkillWithPermissions(inner: AgentSkill, deps: PermissionGateDeps): AgentSkill {
  return {
    get id() {
      return inner.id
    },
    get systemPrompt() {
      const base = inner.systemPrompt
      return deps.mode() === 'plan' ? `${base}\n\n${PLAN_MODE_SYSTEM_HINT}` : base
    },
    get tools() {
      return inner.tools
    },
    buildContext: () => inner.buildContext?.() ?? '',
    executeTool: async (call, signal) => {
      const mode = deps.mode()
      const url = typeof call.input['url'] === 'string' ? call.input['url'] : ''
      const scope = deps.scopeOf?.(call.name) ?? approvalScope(call.name, call.input)
      const decision = gateToolCall({
        mode,
        name: call.name,
        alwaysAllowed: deps.isAlwaysAllowed(scope),
        userTypedUrl: call.name === 'read_url' && !!url && deps.userTypedUrl(url),
      })
      if (decision === 'block') {
        return { output: PLAN_MODE_BLOCKED, isError: true, summary: call.name }
      }
      if (decision === 'ask') {
        const choice = await deps.approve(
          {
            scope,
            tool: call.name,
            category: classifyTool(call.name),
            detail: deps.describe?.(call.name, call.input),
            connection: deps.connection?.(call.name, call.input),
          },
          signal,
        )
        if (choice === 'deny') {
          return { output: PERMISSION_DENIED, isError: true, summary: call.name }
        }
        if (choice === 'always') deps.allowAlways(scope)
      }
      deps.onApproved?.(call.name, call.input, scope)
      return inner.executeTool(call, signal)
    },
    verifyResponse: (finalText, executed) => inner.verifyResponse?.(finalText, executed) ?? null,
  }
}

/**
 * One pending approval at a time. The promise always settles: with the
 * user's choice, or 'deny' on abort, on cancel() (Stop, a thread switch, the
 * panel closing) or when a newer request replaces it.
 */
export interface ApprovalQueue {
  request: (req: ApprovalRequest, signal?: AbortSignal) => Promise<ApprovalChoice>
  answer: (choice: ApprovalChoice) => void
  cancel: () => void
  pending: () => ApprovalRequest | null
}

export function createApprovalQueue(
  onChange: (pending: ApprovalRequest | null) => void,
): ApprovalQueue {
  let current: {
    req: ApprovalRequest
    settle: (choice: ApprovalChoice) => void
  } | null = null
  const settleCurrent = (choice: ApprovalChoice): void => {
    const was = current
    if (!was) return
    current = null
    onChange(null)
    was.settle(choice)
  }
  return {
    request: (req, signal) => {
      settleCurrent('deny')
      if (signal?.aborted) return Promise.resolve('deny')
      return new Promise<ApprovalChoice>((resolve) => {
        const onAbort = (): void => {
          if (current?.req === req) settleCurrent('deny')
        }
        signal?.addEventListener('abort', onAbort, { once: true })
        current = {
          req,
          settle: (choice) => {
            signal?.removeEventListener('abort', onAbort)
            resolve(choice)
          },
        }
        onChange(req)
      })
    },
    answer: (choice) => settleCurrent(choice),
    cancel: () => settleCurrent('deny'),
    pending: () => current?.req ?? null,
  }
}

/**
 * Paths dragged from the Folders sidebar or Recent (Home's
 * application/x-genoffice-paths payload, a JSON array of absolute paths).
 * Anything else is dropped: non-strings, blanks, relative paths, duplicates.
 */
export const INTERNAL_PATHS_MIME = 'application/x-genoffice-paths'

export function parseDroppedInternalPaths(raw: string): string[] {
  if (!raw) return []
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return []
  }
  if (!Array.isArray(parsed)) return []
  const out: string[] = []
  for (const item of parsed) {
    if (typeof item !== 'string') continue
    const path = item.trim()
    if (!path || !(path.startsWith('/') || /^[A-Za-z]:[\\/]/.test(path) || path.startsWith('\\\\')))
      continue
    if (!out.includes(path)) out.push(path)
  }
  return out
}

export function permissionStrings(lang: Lang): ChatPermissionStrings {
  return (CHAT_HOME_STRINGS[lang] ?? CHAT_HOME_STRINGS.en).permission
}

function ShieldIcon({ mode }: { mode: ChatPermissionMode }): React.JSX.Element {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M8 1.75 2.75 3.6v4.1c0 3.1 2.2 5.6 5.25 6.55 3.05-.95 5.25-3.45 5.25-6.55V3.6z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {mode === 'plan' && (
        <path d="M5.75 7.75h4.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      )}
      {mode === 'ask' && <circle cx="8" cy="7.75" r="1.1" fill="currentColor" />}
      {mode === 'auto-edit' && (
        <path
          d="m5.6 7.9 1.7 1.7 3.2-3.4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {mode === 'full' && (
        <path
          d="M8.6 4.75 6.2 8.4h2.1l-.9 3 2.4-3.65H7.7z"
          fill="currentColor"
          stroke="currentColor"
          strokeWidth="0.6"
          strokeLinejoin="round"
        />
      )}
    </svg>
  )
}

/** the composer footer's permission pill and its upward menu */
export function ChatPermissionPill({
  lang,
  mode,
  onChange,
}: {
  lang: Lang
  mode: ChatPermissionMode
  onChange: (mode: ChatPermissionMode) => void
}): React.JSX.Element {
  const L = permissionStrings(lang)
  const [open, setOpen] = useState(false)
  const btnRef = useRef<HTMLButtonElement | null>(null)
  const popRef = useRef<HTMLDivElement | null>(null)
  const close = useCallback(() => setOpen(false), [])
  useComposerPopover(open, btnRef, popRef)
  useDismissablePopover(open, close, { inside: () => [btnRef.current, popRef.current] })
  useEscapeLayer(open, () => {
    close()
    btnRef.current?.focus({ preventScroll: true })
  })
  const toggle = (): void => {
    setOpen((v) => !v)
  }
  const current = L.modes[mode]
  return (
    <div className="chat-perm">
      <button
        ref={btnRef}
        type="button"
        className={`chat-perm-chip chat-perm-${mode}${open ? ' open' : ''}`}
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${L.title}: ${current.label}`}
        data-tip={`${L.title}: ${current.label} · ${current.description}`}
      >
        <ShieldIcon mode={mode} />
        <span className="chat-perm-label">{current.label}</span>
      </button>
      {open && (
        <div ref={popRef} className="ai-plus-pop chat-perm-pop" role="menu" aria-label={L.title}>
          <div className="chat-perm-head">{L.title}</div>
          {CHAT_PERMISSION_MODES.map((m) => (
            <button
              key={m}
              type="button"
              role="menuitemradio"
              aria-checked={m === mode}
              className={`ai-plus-item chat-perm-item${m === mode ? ' current' : ''}`}
              onClick={() => {
                setOpen(false)
                if (m !== mode) onChange(m)
              }}
            >
              <span className={`chat-perm-item-icon chat-perm-${m}`}>
                <ShieldIcon mode={m} />
              </span>
              <span className="chat-perm-item-text">
                <span className="chat-perm-item-label">{L.modes[m].label}</span>
                <span className="chat-perm-item-desc">{L.modes[m].description}</span>
              </span>
              {m === mode && (
                <svg
                  className="chat-perm-check"
                  width="12"
                  height="12"
                  viewBox="0 0 16 16"
                  aria-hidden="true"
                >
                  <path
                    d="m3.5 8.5 3 3 6-7"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** the approval card in the thread while a tool or a document edit waits for the user */
export function ChatApprovalCard({
  lang,
  request,
  onAnswer,
}: {
  lang: Lang
  request: ApprovalRequest
  onAnswer: (choice: ApprovalChoice) => void
}): React.JSX.Element {
  const L = permissionStrings(lang)
  const cardRef = useRef<HTMLDivElement | null>(null)
  // the card appears under the running answer: bring it into view, without
  // taking focus (a key typed into the composer must never answer it)
  useEffect(() => {
    cardRef.current?.scrollIntoView({ block: 'nearest' })
  }, [request])
  const M = connectionStrings[lang] ?? connectionStrings.en
  const outside = request.connection
  const title = outside
    ? M.approvalTitle.replace(/\{(tool|server)\}/g, (_, key: 'tool' | 'server') =>
        visibleText(outside[key]),
      )
    : request.category === 'edit'
      ? L.approveEdit
      : request.tool === 'read_url'
        ? L.approveUrl
        : L.approveTool
  return (
    <div
      ref={cardRef}
      className="chat-approval"
      role="alertdialog"
      aria-label={title}
      onKeyDown={(event) => {
        // Escape on the card answers it (no); Escape elsewhere in the panel stops the run
        if (event.key !== 'Escape' || event.nativeEvent.isComposing) return
        event.preventDefault()
        onAnswer('deny')
      }}
    >
      <div className="chat-approval-text">
        <span className="chat-approval-title">{title}</span>
        {outside && (
          <>
            <span className="chat-approval-detail">
              {M.approvalSent.replace('{host}', () => outside.host)}
            </span>
            <pre
              className="chat-approval-args"
              tabIndex={0}
              aria-label={M.approvalSent.replace('{host}', () => outside.host)}
            >
              {outside.arguments || M.approvalEmpty}
            </pre>
          </>
        )}
        {!outside && request.detail && (
          <span className="chat-approval-detail" title={request.detail}>
            {request.detail}
          </span>
        )}
      </div>
      <div className="chat-approval-actions">
        <button
          type="button"
          className="chat-approval-btn primary"
          onClick={() => onAnswer('allow')}
        >
          {L.allow}
        </button>
        <button type="button" className="chat-approval-btn" onClick={() => onAnswer('always')}>
          {L.always}
        </button>
        <button type="button" className="chat-approval-btn" onClick={() => onAnswer('deny')}>
          {L.deny}
        </button>
      </div>
    </div>
  )
}
