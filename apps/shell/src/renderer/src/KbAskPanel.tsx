import { checkedSheetDraft, sheetRequest, SHEET_DRAFT_PROMPT } from './sheet-draft'
import { quickSource, quickSettings, runQuickText } from './quick-text'
import { agentPanelStrings } from './agent-panel/agent-panel-strings'
import { appForPath } from '../../shared/app-routing'
import { titleQuestion } from '../../../../../packages/project-store/src/title-question'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  AgentLoop,
  ASK_DOCUMENT_AI_TOOL,
  OPEN_DOCUMENTS_TOOL,
  ATTACHMENT_IMAGE_EXTS,
  composeSkills,
  createAttachmentsSkill,
  createCliSkill,
  createDocumentSkill,
  createIpcTransport,
  createKnowledgeBaseSkill,
  createOpenDocumentsSkill,
  createOpenDocumentsWorkSkill,
  formatKbSize,
  parseAskDocumentAiInput,
  resolveWorkTarget,
  RUN_GENOFFICE_TOOL,
  withAttachedSkills,
  type AgentImage,
  type AgentSkill,
  type AttachmentInfo,
  type CliContext,
  type KbFileInfo,
  type WorkDocument,
  type OpenDocumentItem,
  type OpenDocumentsRequest,
  type OpenDocumentsResult,
  OPEN_DOCUMENT_BRIEF_MAX_CHARS,
  type WorkTaskResult,
} from '@genoffice/agent-core'
import {
  AiComposer,
  AiModelPicker,
  type AiModelPickerBridge,
  AiProjectChip,
  AiSkillChips,
  AiSkillsMenu,
  AiTypingIndicator,
  AiUsageChip,
  addTokenUsage,
  AI_QUEUE_LABELS,
  createBridgedProjectSkill,
  hasOpenModal,
  createFileNav,
  getProjectsState,
  refreshProjects,
  useChatRunQueue,
  useImeEnterGuard,
  type AiTokenUsageView,
} from '@genoffice/ui'
import { StreamingAnswer } from './ask-chat/StreamingAnswer'
import { RICH_MARKDOWN } from '@genoffice/ui/rich-markdown'
import {
  OnyouUsageButton,
  OnyouChooseAiCard,
  OnyouCreditsAddedNote,
  OnyouEstimateCard,
  OnyouStoppedDocCard,
  OnyouConsentCard,
  onyouEstimateKind,
  onyouT,
  type OnyouEstimateView,
  type OnyouStoppedDocView,
} from '@genoffice/ui/onyou-ai-ui'
import '@genoffice/ui/onyou-ai.css'
import type { AiSettings } from '@genoffice/ai-provider'
import { activeProvider } from '@genoffice/ai-provider/browser'
import type { ChatMessage, ChatMeta, ProjectApi } from '@genoffice/project-store'
import { useI18n } from './locale'
import type { AttachmentAddResult } from '../../shared/home-api'
import { AiSetupBanner, aiSettingsUsable, revealSetup } from './AiSetupBanner'
import { AI_SETUP_STRINGS } from './strings-ai-setup'
import { CHAT_HOME_STRINGS, documentActionFor } from './strings-chat-home'
import { ConfirmDialog } from './ConfirmDialog'
import type { OnyouDisclosure } from '@genoffice/ui/onyou-ai'
import { onyouMeterVisible, useOnyouAi } from './onyou-ai/use-onyou-ai'
import { useOnyouAiDialogs } from './onyou-ai/OnyouAiDialogs'
import { onyouPickerSections } from './onyou-ai/onyou-picker'
import { AskAttachments } from './AskAttachments'
import { AnswerFiles } from './AnswerFiles'
import { FileBadge } from './file-badge'
import {
  artifactFromCall,
  artifactOutputPath,
  retryInstruction,
  settleArtifact,
  type Artifact,
} from './ask-artifacts'
import {
  appendToolNote,
  openDocumentTitle,
  toolNoteDetail,
  toolNoteKind,
  type ToolNote,
} from './ask-tool-notes'
import { CHAT_DIRECT_ROUTE_ENABLED } from '@genoffice/ui/features'
import { directRouteTarget, flattenEditorLinks } from './direct-route'
import { askDocumentDirect, documentWorkDeps } from './document-work-bridge'
import {
  leafForVersion,
  linkStoredTurns,
  messageVersions,
  newMessageId,
  visiblePath,
  type MessageVersions,
} from './ask-branches'
import { autoThreadTitle, cleanThreadTitle, threadLabel } from './ask-thread-title'
import {
  publishHomeChats,
  setHomeChatsActions,
  takeStoredPendingTitles,
  withPendingTitle,
  type HomeChatsActions,
} from './home-chats-store'
import { failedOpens, writingStatus, updateFailedEdits, type FileRetry } from './file-retry'
import { ChatReview } from './ChatReview'
import { chatHostElement, noteChatDocument } from './chat-column/chat-column-store'
import {
  addChatDocument,
  documentName,
  chatFileLinks,
  renameChatDocument,
  touchChatDocument,
} from './chat-documents'
import { askChatStrings } from './ask-chat/ask-chat-strings'
import { skillLibrary, slashSkillInvocation, useSkillLibrary } from './skills/skill-library'
import { SlashSkillMenu, useSlashMenu } from './skills/SlashSkillMenu'
import { applySlashCompletion, type RegisteredSkill } from '@genoffice/agent-core/skills-engine'
import { createReadUrlSkill, READ_URL_TOOL } from '@genoffice/agent-core/web-read'
import { ensureReadUrlAllowed, normalizeReadUrl, userTypedUrls } from './read-url-consent'
import {
  ChatApprovalCard,
  ChatPermissionPill,
  createApprovalQueue,
  DIRECT_ROUTE_SCOPE,
  gateDirectRoute,
  gateToolCall,
  gateSkillWithPermissions,
  INTERNAL_PATHS_MIME,
  PLAN_MODE_BLOCKED,
  loadChatPermissionMode,
  parseDroppedInternalPaths,
  permissionStrings,
  saveChatPermissionMode,
  type ApprovalRequest,
  type ChatPermissionMode,
} from './chat-permission-mode'
import { connectionStrings } from '../../shared/i18n/strings-connections'
import {
  approvalArguments,
  createConnectionsSkill,
  type ConnectionsSkill,
} from './connections-skill'
import { selectedContextWindow } from './ask-chat/context-window'
import { WorkElapsed, WorkSteps } from './ask-chat/WorkSteps'
import {
  canRetry,
  failedAnswer,
  joinFollowUp,
  livePhase,
  nextPinned,
  stopsOnEscape,
  type LivePhase,
} from './ask-chat/chat-view'
import './ask-chat/ask-chat.css'
import sendEnterOn from './assets/send-enter-on.png'
import sendEnterOff from './assets/send-enter-off.png'
import sendStop from './assets/send-stop.png'

/**
 * The home screen's knowledge-base ask panel: chat with the reader's starred
 * corpus without opening a document. First app-side consumer of the shell's
 * kb:* gateway — the loop, streaming and rendering reuse what every editor's
 * AI panel uses (AgentLoop + createIpcTransport + Markdown with a filenav
 * nav), so answers cite the folder and file they came from and clicking a
 * citation opens that file in the app that owns it.
 *
 * The conversation persists through project-store under a fixed chat id, the
 * one place in the app where a conversation belongs to no file: with no
 * `filePath` the store takes the caller's id verbatim, so the panel passes a
 * constant and finds its own transcript again on the next launch. An empty
 * corpus gets an onboarding hero instead of a bare hint: the only useful move
 * there is going to Recents and starring files, so the panel says so and
 * offers the jump as a button.
 *
 * That constant is also the limit of what exists so far: one transcript, no
 * list, no name, and nothing to start a second conversation. A reader with two
 * questions on two days gets one long thread — a list, per-conversation ids
 * and a name are the next layer, not this one.
 */

/** The one transcript the panel keeps. Stable across launches by design. */
const CHAT_ID = 'kb-ask'

/**
 * Whether an answer is still being produced: a run holds the composer (`busy`)
 * from send until it ends, including the document work it hands to editors,
 * and the reply being written is marked `streaming`.
 */
export function isAnswerRunning(
  busy: boolean,
  messages: ReadonlyArray<{ streaming?: boolean }>,
): boolean {
  return busy || messages.some((m) => m.streaming)
}

/**
 * What a switch to another conversation does: nothing for the one already
 * shown, a confirm while an answer is running (switching stops it), else the
 * switch itself. `target` null is a new conversation.
 */
export function chatSwitchDecision(
  target: string | null,
  current: string,
  running: boolean,
): 'none' | 'ask' | 'switch' {
  if (target === current) return 'none'
  return running ? 'ask' : 'switch'
}

/**
 * Deleting a conversation: another one goes at once; the one shown is left
 * for a new chat first, which stops a running answer, so that asks like any
 * other switch.
 */
export function chatDeleteDecision(
  chatId: string,
  current: string,
  running: boolean,
): 'delete' | 'ask' | 'leave' {
  if (chatId !== current) return 'delete'
  return running ? 'ask' : 'leave'
}

/**
 * Home's start screen (greeting, centered composer, suggestions): every empty
 * Home conversation except the one the sidebar's New chat opened, which shows
 * the conversation layout with no messages yet (`chatView`). In the chat
 * column an empty thread is just the composer.
 */
export function showsHomeStart(
  home: boolean,
  messageCount: number,
  inColumn: boolean,
  chatView = false,
): boolean {
  return home && messageCount === 0 && !inColumn && !chatView
}

/** token counts are a developer readout, not shown in the chat (no setting yet) */
const SHOW_TOKEN_USAGE = false

/** an answer that opened, edited or created documents: they hold the result, no "save as" */
const DOCUMENT_NOTE_KINDS: ReadonlySet<ToolNote['kind']> = new Set([
  'open',
  'work',
  'rename',
  'create',
])

/**
 * An answer worth turning into a document: long enough, or shaped like one
 * (a heading, a list or a table), so short replies get no document buttons.
 */
export function offersDocumentActions(text: string): boolean {
  if (text.trim().length >= 200) return true
  return /^\s*(#{1,6}\s|[-*+]\s|\d+[.)]\s|\|.*\|)/m.test(text)
}

/** the answer's document buttons, in order: kind, then the strings' key */
export const DOCUMENT_ACTION_KINDS = ['docx', 'xlsx', 'pptx', 'md', 'html'] as const

/**
 * The starred files a conversation's knowledge-base skill may use. No project
 * folder selected (`root` null): every starred file. A project folder
 * selected (or selected but unavailable, root ''): none, so starred files
 * never leak into that project's chat. Attached files and open tabs are not
 * starred files and are not filtered here.
 */
export function scopeKbToProject<T extends { path: string }>(
  files: readonly T[],
  root: string | null,
): T[] {
  if (root === null) return [...files]
  // A selected project reads its own folder through the project skill, whose
  // confinement main checks on real paths. A starred path can be a symlink
  // that only looks inside the folder, so no starred file is offered here.
  return []
}

/**
 * The project folder the conversation is scoped to: null while none is
 * selected, '' while one is selected but its context is not loaded (its
 * folder is missing), else the folder's real path.
 */
export function selectedProjectRoot(state: {
  activeId: string | null
  context: { id: string; root: string } | null
}): string | null {
  if (!state.activeId) return null
  return state.context?.id === state.activeId ? state.context.root : ''
}

/**
 * The Direct Route target once the open-documents lookup has answered: the
 * permission mode may have changed to Plan while it ran, and Plan mode never
 * hands a message to a document's AI.
 */
export function directTargetAfterLookup<T>(target: T | null, mode: ChatPermissionMode): T | null {
  return target && gateDirectRoute(mode) !== 'bypass' ? target : null
}

/**
 * An ask_document_ai call bound to the documents its references name right
 * now: each task's `document` becomes that document's immutable id, so an
 * approval card answered after the reader switched tabs still edits the
 * document it was shown for. A reference that names no single document
 * fails here, before anyone is asked.
 */
export function pinWorkTargets(
  input: Record<string, unknown>,
  docs: readonly WorkDocument[],
): { ok: true; input: Record<string, unknown>; ids: string[] } | { ok: false; error: string } {
  const parsed = parseAskDocumentAiInput(input)
  if (!parsed.ok) return parsed
  const tasks: Array<{ document: string; instruction: string }> = []
  for (const task of parsed.tasks) {
    const resolved = resolveWorkTarget(docs, task.document)
    if (!resolved.ok) return resolved
    tasks.push({ document: resolved.doc.id, instruction: task.instruction })
  }
  return { ok: true, input: { tasks }, ids: tasks.map((task) => task.document) }
}

/** whether every pinned document is still open, after an approval wait */
export function pinnedTargetsOpen(ids: readonly string[], docs: readonly WorkDocument[]): boolean {
  return ids.every((id) => docs.some((doc) => doc.id === id))
}

export const PINNED_TARGET_GONE =
  'Cancelled: a document this change was approved for is no longer open, so nothing was changed. ' +
  'List the open documents again before asking for the change.'

/**
 * The project-scope and target-pinning layers around the gated chat skill:
 * ask_document_ai is pinned to document ids before any approval card shows,
 * and checked against a fresh list once it is approved.
 */
export function pinDocumentWork(deps: {
  /** the open documents now (refreshes the panel's snapshot) */
  list: () => Promise<WorkDocument[]>
  /** the call's approval is skipped in Plan mode: nothing to pin */
  planMode: () => boolean
}): { outer: (gated: AgentSkill) => AgentSkill; check: (inner: AgentSkill) => AgentSkill } {
  const pins = new Map<string, readonly string[]>()
  const outer = (gated: AgentSkill): AgentSkill => ({
    get id() {
      return gated.id
    },
    get systemPrompt() {
      return gated.systemPrompt
    },
    get tools() {
      return gated.tools
    },
    buildContext: () => gated.buildContext?.() ?? '',
    executeTool: async (call, signal) => {
      if (call.name !== ASK_DOCUMENT_AI_TOOL || deps.planMode())
        return gated.executeTool(call, signal)
      let docs: WorkDocument[]
      try {
        docs = await deps.list()
      } catch {
        // no list, no pin: an unpinned call could be approved for one document and edit another
        return {
          output: 'Could not list the open documents; nothing was changed. Try again.',
          isError: true,
          summary: call.name,
        }
      }
      const pinned = pinWorkTargets(call.input, docs)
      if (!pinned.ok) return { output: pinned.error, isError: true, summary: call.name }
      pins.set(call.id, pinned.ids)
      try {
        return await gated.executeTool({ ...call, input: pinned.input }, signal)
      } finally {
        pins.delete(call.id)
      }
    },
    verifyResponse: (finalText, executed) => gated.verifyResponse?.(finalText, executed) ?? null,
  })
  const check = (inner: AgentSkill): AgentSkill => ({
    get id() {
      return inner.id
    },
    get systemPrompt() {
      return inner.systemPrompt
    },
    get tools() {
      return inner.tools
    },
    buildContext: () => inner.buildContext?.() ?? '',
    executeTool: async (call, signal) => {
      const ids = call.name === ASK_DOCUMENT_AI_TOOL ? pins.get(call.id) : undefined
      if (ids) {
        let docs: WorkDocument[]
        try {
          docs = await deps.list()
        } catch {
          docs = []
        }
        if (!pinnedTargetsOpen(ids, docs))
          return { output: PINNED_TARGET_GONE, isError: true, summary: call.name }
      }
      // Plan mode chosen while the approval card waited: nothing is changed
      if (call.name === ASK_DOCUMENT_AI_TOOL && deps.planMode())
        return { output: PLAN_MODE_BLOCKED, isError: true, summary: call.name }
      return inner.executeTool(call, signal)
    },
    verifyResponse: (finalText, executed) => inner.verifyResponse?.(finalText, executed) ?? null,
  })
  return { outer, check }
}

/** main's optional grant for paths dragged in from the app's own lists: the paths it allowed */
type GrantInternalDrop = (paths: readonly string[]) => Promise<string[]>

/**
 * Whether an internal drop that was granted asynchronously may still attach:
 * only to the conversation (and the visit of it) it was dropped on.
 */
export function dropStillApplies(
  origin: { chatId: string; generation: number },
  now: { chatId: string; generation: number },
): boolean {
  return origin.chatId === now.chatId && origin.generation === now.generation
}

/** the answer worked on documents, this session or (stored) before */
export function touchedDocuments(m: Pick<AskMessage, 'toolNotes' | 'touchedDocuments'>): boolean {
  return (
    m.touchedDocuments === true || m.toolNotes.some((note) => DOCUMENT_NOTE_KINDS.has(note.kind))
  )
}

/**
 * Whether leaving the branch shown from the question under `parentId` (an
 * edit sent again, another version picked) leaves document changes behind:
 * an answer on that branch already edited documents, and those edits stay.
 */
export function branchEditedDocuments(
  path: ReadonlyArray<Pick<AskMessage, 'role' | 'parentId' | 'toolNotes' | 'touchedDocuments'>>,
  parentId: string | null,
): boolean {
  const at = path.findIndex((m) => m.role === 'user' && m.parentId === parentId)
  return at >= 0 && path.slice(at).some((m) => m.role === 'assistant' && touchedDocuments(m))
}

/** the host a read_url call names, for its tool note; never the query or path */
function urlHost(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined
  try {
    return new URL(raw.trim()).host || undefined
  } catch {
    return undefined
  }
}

const TOOL_NOTE_LABEL = {
  search: 'askToolSearch',
  read: 'askToolRead',
  create: 'askToolCreate',
  cli: 'askToolCli',
} as const

/**
 * The panel as Home's chat: a fresh conversation on every launch (the stored
 * ones stay one chip away), no starred-files gate on a question, and the
 * open_documents tool, so the chat can talk a request through and then open
 * the documents it settles on. `hero` and `below` are the empty state around
 * the composer: the greeting above it, the Featured templates under it.
 */
export interface KbAskHome {
  hero: ReactNode
  below?: ReactNode
  /** the quick-create bar right under the empty composer */
  quickCreate?: ReactNode
  /** chips under the empty composer; a click fills the composer, it does not send */
  suggestions?: ReadonlyArray<{ ext: string; label: string; prompt: string }>
  /** Settings › AI Model, offered when a message is sent with no usable model */
  onSetUpAi: () => void
  /** open_documents opened at least one document: the conversation goes on beside them */
  onShowHome?: () => void
  onDocumentsOpened?: () => void
}

interface AskMessage {
  /** Live turn only. Tab identities and editor briefs do not survive a restart. */
  fileRetries?: FileRetry[]
  retriedTitles?: string[]
  quickText?: boolean
  fileStages?: { id: string; kind: string; title: string; changed?: boolean }[] | undefined
  filesStopped?: boolean
  /** this turn's id in the conversation tree (see ask-branches.ts) */
  id: string
  /** the turn it follows; null starts the conversation */
  parentId: string | null
  role: 'user' | 'assistant'
  text: string
  toolNotes: ToolNote[]
  /** the files this answer set out to build, with their progress (task card) */
  artifacts: Artifact[]
  streaming?: boolean
  /** Monotonic timestamps for this live session only. */
  startedAt?: number
  finishedAt?: number
  /** what the answer being produced is doing now (display only, never stored) */
  phase?: LivePhase
  /** an answer not written to the store (it failed or was stopped before any text) */
  unstored?: boolean
  isError?: boolean
  /** why an answer that had already written some text failed (shown under that text) */
  failure?: string
  /** tokens the provider billed for this answer, summed across its turns (absent when unreported) */
  usage?: AiTokenUsageView
  /** skills the user attached to this question from the composer menu */
  skills?: string[]
  /** files the user attached to this question */
  attachments?: AttachmentInfo[]
  /** earlier turns were folded into a summary while this answer was prepared (display only, never stored) */
  compacted?: boolean
  /** a stored answer that opened, edited or created documents (its chips are not kept) */
  touchedDocuments?: boolean
}

// Only the single open-documents step is replaced by the inline file progress row.
function showFileTimer(m: AskMessage): boolean {
  return (
    !!m.streaming &&
    !m.filesStopped &&
    m.toolNotes.length === 1 &&
    m.toolNotes[0]?.kind === 'open' &&
    !!m.fileStages?.some((stage) => stage.changed === undefined)
  )
}

/**
 * The panel's conversations, newest first, labelled by their own first question.
 *
 * A stored conversation has no title — the store writes `<chat-id>.jsonl` and
 * nothing else — so the first thing said in it is the only honest label. A
 * blank one falls back to the id, which at least is unique and copyable.
 *
 * The list is sorted here rather than trusting the store to: `listChats`
 * returns directory order, and a reader opening the panel expects the thread
 * they were just in to be on top.
 */
export interface ListedThread {
  readonly chatId: string
  readonly label: string
  /** the name the reader gave it, when they did */
  readonly title?: string
  readonly updatedAt: string
  readonly approxCount: number
}

export function listThreads(
  metas: readonly ChatMeta[],
  firstQuestionOf: (chatId: string) => string | undefined,
): ListedThread[] {
  return metas
    .map((meta) => ({
      chatId: meta.chatId,
      // the reader's name wins; otherwise a short name made from the first question
      label: threadLabel(meta.title, firstQuestionOf(meta.chatId)) || meta.chatId,
      ...(meta.title ? { title: meta.title } : {}),
      updatedAt: meta.updatedAt,
      approxCount: meta.approxCount,
    }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

/**
 * This panel's threads, and nothing else. Unsaved editor documents write
 * their AI history into the same default project under `unsaved-` ids, and a
 * list that showed those would offer deleting a document's transcript from a
 * panel that has nothing to do with it.
 */
export function panelThreads(metas: readonly ChatMeta[]): ChatMeta[] {
  return metas.filter((meta) => meta.chatId === CHAT_ID || meta.chatId.startsWith(`${CHAT_ID}-`))
}

/** The first question in a stored conversation, which is how it is labelled. */
export function firstQuestionOf(stored: readonly ChatMessage[]): string | undefined {
  return titleQuestion(stored)
}

/**
 * Claims the panel's transcript: resolves its ids, reads back what is already
 * stored, then writes whatever turns were asked before the ids landed — the
 * stored thread is older than anything asked meanwhile, so it is shown and
 * written first. `queued` is drained; a turn queued after the drain is the
 * caller's to flush once the ids are in hand.
 *
 * Split out of the effect so the ordering is testable without a DOM — the
 * panel is the only conversation in the app that belongs to no file, so
 * nothing else exercises the file-less `resolveChat` path end to end.
 */
export async function claimThread(
  api: ProjectApi,
  chatId: string,
  queued: PersistEntry[],
  show: (messages: AskMessage[], leafId: string | null) => void,
  stillCurrent: () => boolean,
): Promise<{ projectId: string; chatId: string }> {
  const ids = await api.resolveChat({ filePath: null, tempChatId: chatId })
  // edited questions keep their old branches in the same file, so read deeper than one thread
  const stored = await api.loadChat({ ...ids, limit: STORED_TURN_LIMIT })
  const state = (await api.getChatState?.(ids).catch(() => undefined)) ?? {}
  if (!stillCurrent()) return ids
  if (stored.length > 0) show(restoreAskMessages(stored), state.leafId ?? null)
  for (const entry of queued.splice(0)) {
    await api.appendChat({ ...ids, ...entry })
  }
  return ids
}

/** the active conversation: every turn in append order, and the leaf on screen */
interface AskThread {
  all: AskMessage[]
  leafId: string | null
}

const EMPTY_THREAD: AskThread = { all: [], leafId: null }

/**
 * The nearest turn at or above `id` that is on disk: an answer that failed or
 * was stopped before any text is not, so a question after it hangs, on disk,
 * under the question that answer belonged to.
 */
export function storedAncestor(
  all: readonly Pick<AskMessage, 'id' | 'parentId' | 'unstored'>[],
  id: string | null,
): string | null {
  const byId = new Map(all.map((m) => [m.id, m]))
  const seen = new Set<string>()
  let current = id
  while (current !== null && !seen.has(current)) {
    seen.add(current)
    const node = byId.get(current)
    if (!node || !node.unstored) return current
    current = node.parentId
  }
  return null
}

/** one turn as written to the store */
export interface PersistEntry {
  role: 'user' | 'assistant'
  text: string
  id?: string
  parentId?: string | null
  /** an answer's activity by kind, so a reopened answer still knows it worked on documents */
  tools?: { name: string; summary: string }[]
}

/** stored turns read back per thread: the visible branch plus the ones edits left behind */
const STORED_TURN_LIMIT = 1000

/**
 * The stored turns as the panel renders them, linked into the conversation
 * tree (older transcripts without ids read as one chain). Only role and text come back:
 * a turn read from disk has this session's badges, token chip and "save as"
 * outcome long gone, and rendering them as absent is truer than guessing.
 */
export function restoreAskMessages(stored: ChatMessage[]): AskMessage[] {
  return linkStoredTurns(
    stored.filter((message) => message.role === 'user' || message.role === 'assistant'),
  ).map((message) => ({
    id: message.id,
    parentId: message.parentId,
    role: message.role,
    text: message.text,
    toolNotes: [],
    artifacts: [],
    ...(message.tools?.some((tool) => DOCUMENT_NOTE_KINDS.has(tool.name as ToolNote['kind']))
      ? { touchedDocuments: true }
      : {}),
  }))
}

type LiveSubscriptions = Awaited<
  ReturnType<NonNullable<AiModelPickerBridge['getSubscriptionProviders']>>
>

/** how long one plan CLI probe answers every model chip (focus and settings writes refresh often) */
const SUBSCRIPTION_PROBE_TTL_MS = 60_000
let subscriptionProbe: {
  at: number
  result: Promise<LiveSubscriptions>
  live?: LiveSubscriptions
} | null = null
let subscriptionWatch = false

/**
 * Which plan CLIs (ChatGPT plan through codex, Google AI plan through agy)
 * are signed in on this machine, with the models each offers. Only `ready`
 * and the model ids leave this function; the codex model list is asked for
 * only once its status says it is connected, so no CLI the user never set
 * up is started for a listing.
 */
function probeSubscriptions(): Promise<LiveSubscriptions> {
  if (!subscriptionWatch) {
    subscriptionWatch = true
    // a finished sign-in or sign-out in this window answers fresh at once
    try {
      window.aiOffice.onSubscriptionEvent?.((event) => {
        if (event.stage === 'done') subscriptionProbe = null
      })
    } catch {
      // no event channel: the TTL alone refreshes
    }
  }
  const now = Date.now()
  if (subscriptionProbe && now - subscriptionProbe.at < SUBSCRIPTION_PROBE_TTL_MS) {
    return subscriptionProbe.result
  }
  const api = window.aiOffice
  const status = (provider: 'codex' | 'antigravity') =>
    Promise.resolve()
      .then(() => api.subscriptionStatus(provider))
      .catch(() => null)
  const result = (async (): Promise<LiveSubscriptions> => {
    const [codex, antigravity] = await Promise.all([status('codex'), status('antigravity')])
    const live: LiveSubscriptions = {}
    if (codex) {
      const ready = codex.state === 'connected'
      let models: readonly string[] | undefined
      if (ready && api.getCodexModels) {
        const settings = await api.aiGetSettings().catch(() => null)
        const catalog = await api
          .getCodexModels(settings?.providers.codex?.cliPath ?? '')
          .catch(() => null)
        models = catalog?.models
      }
      live.codex = models ? { ready, models } : { ready }
    }
    if (antigravity) {
      const ready = antigravity.state === 'connected'
      const models = antigravity.state === 'connected' ? antigravity.models : undefined
      live.antigravity = models ? { ready, models } : { ready }
    }
    return live
  })()
  subscriptionProbe = { at: now, result }
  // Sending can use an already settled status without waiting for model discovery.
  void result.then(
    (live) => {
      if (subscriptionProbe?.result === result) subscriptionProbe.live = live
    },
    () => {},
  )
  // a probe that failed outright is not kept for the next chip
  result.catch(() => {
    if (subscriptionProbe?.result === result) subscriptionProbe = null
  })
  return result
}

export function KbAskPanel({
  onOpenPath,
  onGoToRecents,
  onOpenModelSettings,
  onOpenOnyouSettings,
  home,
  column = false,
  onThreadTitle,
}: {
  onOpenPath: (path: string, page?: number) => void
  onGoToRecents: () => void
  /** Settings › AI Model, the model chip's last row */
  onOpenModelSettings: () => void
  /** Settings › Onyou AI (only while ONYOU_AI_ENABLED is on) */
  onOpenOnyouSettings?: (() => void) | undefined
  /** present when the panel is Home's chat (see KbAskHome) */
  home?: KbAskHome
  /**
   * Home's chat is shown in the chat column beside documents: the same
   * conversation, laid out for a narrow column without Home's greeting.
   */
  column?: boolean
  /** the conversation's label (its first question), for the chat column header */
  onThreadTitle?: (title: string) => void
}): React.JSX.Element {
  const { t, lang } = useI18n()
  const chatText = askChatStrings(lang)
  const homeText = CHAT_HOME_STRINGS[lang] ?? CHAT_HOME_STRINGS.en
  const switchText = homeText.switchConfirm
  const homeTextRef = useRef(homeText)
  homeTextRef.current = homeText
  /** the UI language, for the mount-only loop's chip labels */
  const langRef = useRef(lang)
  langRef.current = lang
  /** whether the panel is Home's chat; fixed for the mount like the loop it shapes */
  const homeRef = useRef(home !== undefined)
  /** the latest Home callbacks, for the mount-only loop's tools */
  const homePropsRef = useRef(home)
  homePropsRef.current = home
  /** a send with no usable model: the setup offer shows instead of an answer */
  const [needsAi, setNeedsAi] = useState(false)
  const needsAiRef = useRef(false)
  needsAiRef.current = needsAi
  /**
   * Every turn of the active conversation in append order, and the leaf of the
   * branch on screen. The ref is the synchronous copy: stream patches can land
   * twice in one tick, before React renders.
   */
  const [thread, setThreadState] = useState<AskThread>(EMPTY_THREAD)
  const threadRef = useRef<AskThread>(EMPTY_THREAD)
  const setThread = (next: AskThread | ((prev: AskThread) => AskThread)): void => {
    threadRef.current = typeof next === 'function' ? next(threadRef.current) : next
    setThreadState(threadRef.current)
  }
  /** the branch on screen, oldest first */
  const messages = useMemo(() => visiblePath(thread.all, thread.leafId), [thread])
  const currentPath = (): AskMessage[] =>
    visiblePath(threadRef.current.all, threadRef.current.leafId)
  /** the question being edited in place, and its draft */
  const [editing, setEditing] = useState<{ id: string; draft: string } | null>(null)
  const editingRef = useRef(editing)
  editingRef.current = editing
  /** an edit or a version switch left an earlier answer's document changes in place */
  const [docsKept, setDocsKept] = useState(false)
  /** the conversation chip being renamed, and its draft */
  const [renaming, setRenamingState] = useState<{ chatId: string; draft: string } | null>(null)
  /** the synchronous copy: a blur right after Escape must not commit the abandoned draft */
  const renamingRef = useRef<{ chatId: string; draft: string } | null>(null)
  const setRenaming = (next: { chatId: string; draft: string } | null): void => {
    renamingRef.current = next
    setRenamingState(next)
  }
  /** a branch choice is stored for this thread (a send clears it again) */
  const leafStoredRef = useRef(false)
  const [draft, setDraft] = useState('')
  /** highlighted row in the @ mention list */
  const [mentionIndex, setMentionIndex] = useState(0)
  const [attachedSkills, setAttachedSkills] = useState<string[]>([])
  const [attachments, setAttachments] = useState<AttachmentInfo[]>([])
  // An unsent composer belongs to its conversation. Keep it in this window
  // only, never in the transcript, on disk or in another chat's request.
  const stagedInputRef = useRef({ draft, attachments, attachedSkills })
  stagedInputRef.current = { draft, attachments, attachedSkills }
  const [drafts, setDrafts] = useState(
    () => new Map<string, typeof stagedInputRef.current & { updatedAt: string }>(),
  )
  /** rejection / image-read messages, cleared after a few seconds */
  const [attachNotice, setAttachNotice] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [busy, setBusy] = useState(false)
  const [editedTabs, setEditedTabs] = useState<ReadonlyMap<string, string>>(() => new Map())
  const noteChanges = (chat: string, results: WorkTaskResult[]) => {
    const changed = results.filter((result) => (result.changes ?? 0) > 0)
    if (!changed.length) return
    void window.aiOfficeTabs
      .linkEdited(
        changed.map((result) => result.id),
        chat,
      )
      .catch(() => {})
    setEditedTabs((previous) => {
      const next = new Map(previous)
      for (const result of changed) next.set(result.id, chat)
      return next
    })
  }
  const [corpusCount, setCorpusCount] = useState<number | null>(null)
  /** the corpus files themselves: the ref holds the same snapshot for the skill */
  const [corpusFiles, setCorpusFiles] = useState<KbFileInfo[]>([])
  /** whether the file list under the header is open */
  const [corpusOpen, setCorpusOpen] = useState(false)
  const [gskEmail, setGskEmail] = useState<string | null>(null)
  const [provider, setProvider] = useState<string | null>(null)
  const corpusRef = useRef<KbFileInfo[]>([])
  /** the open documents as last listed, to name the chips by title */
  const openDocsRef = useRef<WorkDocument[]>([])
  /** the @ token open at the end of the draft (null when none is being typed) */
  const mention = useMemo(() => mentionToken(draft), [draft])
  /** corpus files matching the typed mention, in starred order */
  const mentionFiles = useMemo(
    () => (mention ? matchMentionFiles(corpusFiles, mention.query) : []),
    [mention, corpusFiles],
  )
  /** whether the reader has moved into the list; Enter picks only after that */
  const [mentionNavigated, setMentionNavigated] = useState(false)
  /** Escape closes the list without deleting what the reader typed */
  const [mentionDismissed, setMentionDismissed] = useState(false)
  // a new query is a new list: the highlight restarts at the top and the
  // dismissal lifts, so typing reopens what Escape closed
  useEffect(() => {
    setMentionIndex(0)
    setMentionNavigated(false)
    setMentionDismissed(false)
  }, [mention])
  /** the `/` skill menu: closed while an @ list is open */
  const librarySkills = useSkillLibrary()
  const slashMenu = useSlashMenu(librarySkills, draft, mention !== null)
  const composerRef = useRef<HTMLTextAreaElement | null>(null)
  const settingsRef = useRef<AiSettings | null>(null)
  const [quickModel, setQuickModel] = useState<string>()
  const [quickEnabledFor, setQuickEnabledFor] = useState<string>()
  const loopRef = useRef<AgentLoop<unknown> | null>(null)
  /** the answer being produced: names the user turn on every model request (Onyou AI credit total) */
  const turnRef = useRef<string | undefined>(undefined)
  const scrollRef = useRef<HTMLDivElement>(null)
  /** bumped by Stop: an ask still refreshing the corpus must not start its run */
  const askSeqRef = useRef(0)
  /** stops the direct-route turn in flight (the editor run it started) */
  const directAbortRef = useRef<AbortController | null>(null)
  /** how much the chat may do without asking (the composer's permission pill) */
  const [permissionMode, setPermissionModeState] = useState<ChatPermissionMode>(() =>
    loadChatPermissionMode(),
  )
  const permissionModeRef = useRef(permissionMode)
  permissionModeRef.current = permissionMode
  const setPermissionMode = (mode: ChatPermissionMode): void => {
    permissionModeRef.current = mode
    setPermissionModeState(mode)
    saveChatPermissionMode(mode)
  }
  /** "Always allow in this chat": the tool scopes allowed, per conversation */
  const alwaysAllowedRef = useRef<Map<string, Set<string>>>(new Map())
  /** the approval card on screen, if any (never stored with the thread) */
  const [pendingApproval, setPendingApproval] = useState<ApprovalRequest | null>(null)
  const approvalsRef = useRef<ReturnType<typeof createApprovalQueue> | null>(null)
  if (!approvalsRef.current) approvalsRef.current = createApprovalQueue(setPendingApproval)
  const approvals = approvalsRef.current
  const connectionsRef = useRef<ConnectionsSkill | null>(null)
  /** read_url calls the permission gate let through, so its own consent does not ask twice */
  const approvedUrlsRef = useRef<Set<string>>(new Set())
  const isAlwaysAllowed = (scope: string, chatId = activeChatRef.current): boolean =>
    alwaysAllowedRef.current.get(chatId)?.has(scope) ?? false
  const allowAlways = (scope: string, chatId = activeChatRef.current): void => {
    const scopes = alwaysAllowedRef.current.get(chatId) ?? new Set<string>()
    scopes.add(scope)
    alwaysAllowedRef.current.set(chatId, scopes)
  }
  /** what the user typed in the branch on screen (read_url's typed-URL check) */
  const userTexts = (): string[] =>
    currentPath()
      .filter((m) => m.role === 'user')
      .map((m) => m.text)
  /**
   * The send whose message is still being matched to a document
   * (directTarget): a token per send, so a lookup that was stopped or left
   * behind can tell that a newer send owns the turn now.
   */
  const directLookupRef = useRef<object | null>(null)
  /** the tab in front now, kept current from the tab strip (read synchronously on Send) */
  const activeTabRef = useRef<string | undefined>(undefined)
  /** tokens billed so far in the in-flight answer (summed across turns) */
  const runUsageRef = useRef<AiTokenUsageView | undefined>(undefined)
  /** tokens billed across the panel's session (the composer chip) */
  const [sessionUsage, setSessionUsage] = useState<AiTokenUsageView | undefined>(undefined)
  /** where this panel's transcript lives, once project-store has answered */
  // Home's chat opens on a fresh thread; the stored ones are listed as chips
  const [activeChat, setActiveChat] = useState<string>(() =>
    homeRef.current ? `${CHAT_ID}-${Date.now()}` : CHAT_ID,
  )
  const [threads, setThreads] = useState<ListedThread[]>([])
  // Only the transcript is persisted. Match finished work to the same
  // conversation and turn when it is reopened in this window.
  type WorkSummary = Pick<AskMessage, 'startedAt' | 'finishedAt' | 'toolNotes'>
  const finishedWork = useRef(new Map<string, Map<string, WorkSummary>>())
  /** names typed for conversations not stored yet, written on their first question */
  const [pendingTitles, setPendingTitlesState] = useState<ReadonlyMap<string, string>>(new Map())
  const pendingTitlesRef = useRef<ReadonlyMap<string, string>>(pendingTitles)
  const setPendingTitles = (next: ReadonlyMap<string, string>): void => {
    pendingTitlesRef.current = next
    setPendingTitlesState(next)
  }
  /** the active conversation was started by the sidebar's New chat: conversation layout even while empty */
  const [chatView, setChatView] = useState(false)
  const chatIdsRef = useRef<{ projectId: string; chatId: string } | null>(null)
  /** the thread id the CLI tools key their work directory on */
  const activeChatRef = useRef<string>(CHAT_ID)
  /** bumped on every conversation switch, so A → B → A still counts as left */
  const chatGenerationRef = useRef(0)
  if (activeChatRef.current !== activeChat) chatGenerationRef.current++
  activeChatRef.current = activeChat
  const cliContextRef = useRef<CliContext | null>(null)
  const attachmentsRef = useRef<AttachmentInfo[]>([])
  attachmentsRef.current = attachments
  /** attachments of earlier questions in this thread: a follow-up may still read them */
  const sentAttachmentsRef = useRef<AttachmentInfo[]>([])
  /** composer attachments plus everything already sent this thread (deduped by path) */
  const availableAttachments = (): AttachmentInfo[] => {
    const seen = new Set<string>()
    return [...sentAttachmentsRef.current, ...attachmentsRef.current].filter((a) =>
      seen.has(a.path) ? false : (seen.add(a.path), true),
    )
  }
  /** turns asked before the ids came back, written once they do */
  const pendingRef = useRef<PersistEntry[]>([])

  const persist = (entry: PersistEntry): void => {
    const ids = chatIdsRef.current
    if (!ids) {
      pendingRef.current.push(entry)
      return
    }
    const api = window.projectApi
    void api
      ?.appendChat({ ...ids, ...entry })
      .then(() => {
        // Home's chat starts on an unlisted thread: once its first question is
        // stored it gets a chip, and with it the way back to a new chat
        if (homeRef.current && entry.role === 'user') void refreshThreads(api)
      })
      .catch(() => undefined)
  }

  /** remember which branch is on screen, so a reload opens the same one */
  const storeLeaf = (leafId: string | null): void => {
    leafStoredRef.current = leafId !== null
    const ids = chatIdsRef.current
    if (!ids) return
    void window.projectApi?.setChatState?.({ ...ids, patch: { leafId } }).catch(() => undefined)
  }

  useEffect(() => {
    // Claim whichever thread is active — the fixed home thread on mount, the
    // chosen id after a chip click or a new thread. The ids resolve in the
    // background, so a turn asked before they land is queued by persist() and
    // flushed here rather than lost.
    const api = window.projectApi
    if (!api) return
    let current = true
    // a question asked while the thread was loading stays on screen, below it
    const show = (restored: AskMessage[], leafId: string | null): void => {
      const summaries = finishedWork.current.get(activeChat)
      if (summaries) {
        for (const message of restored) {
          const summary = summaries.get(message.id)
          if (summary && message.role === 'assistant') Object.assign(message, summary)
        }
      }
      const storedPath = visiblePath(restored, leafId)
      const tail = storedPath[storedPath.length - 1]?.id ?? null
      // a question asked while the stored thread loaded continues it, on disk too
      const session = threadRef.current.all.map((m) =>
        m.parentId === null && tail ? { ...m, parentId: tail } : m,
      )
      for (const entry of pendingRef.current) {
        if (entry.parentId === null && tail) entry.parentId = tail
      }
      leafStoredRef.current = leafId !== null && session.length === 0
      setThread({
        all: [...restored, ...session],
        leafId: session.length > 0 ? threadRef.current.leafId : leafId,
      })
      loopRef.current?.restore(storedPath.map((m) => ({ role: m.role, text: m.text })))
    }
    cliContextRef.current = null
    sentAttachmentsRef.current = []
    void window.aiOffice
      .kbCliContext?.(activeChat)
      .then((ctx) => {
        if (current) cliContextRef.current = ctx
      })
      .catch(() => undefined)
    void claimThread(api, activeChat, pendingRef.current, show, () => current)
      .then((ids) => {
        if (!current) return
        chatIdsRef.current = ids
        for (const entry of pendingRef.current.splice(0)) persist(entry)
        // a question queued before the ids landed stored the thread: give it its waiting name
        if (homeRef.current && pendingTitlesRef.current.has(ids.chatId)) void refreshThreads(api)
      })
      .catch(() => undefined)
    void refreshThreads(api)
    return () => {
      current = false
    }
  }, [activeChat])

  const refreshThreads = async (api: ProjectApi): Promise<void> => {
    try {
      const ids = await api.resolveChat({ filePath: null, tempChatId: CHAT_ID })
      // Only this panel's own threads belong in the list: the default project
      // also keeps every editor document's AI history, and listing those
      // would offer deleting them from here.
      let metas = panelThreads(await api.listChats({ projectId: ids.projectId }))
      // a name typed before the first question goes on once the thread is stored
      const { apply } = takeStoredPendingTitles(
        pendingTitlesRef.current,
        metas.map((meta) => meta.chatId),
      )
      const applied = api.setChatState ? apply : []
      if (applied.length > 0 && api.setChatState) {
        for (const [chatId, title] of applied) {
          await api.setChatState({ projectId: ids.projectId, chatId, patch: { title } })
        }
        metas = panelThreads(await api.listChats({ projectId: ids.projectId }))
      }
      // Labels ride on the listing itself, so a refresh is one call however
      // many threads are stored.
      setThreads(
        listThreads(metas, (chatId) => metas.find((meta) => meta.chatId === chatId)?.firstQuestion),
      )
      // the waiting name goes only once the listing carries it, so the header
      // never shows the automatic name in between (a name typed meanwhile stays)
      if (applied.length > 0) {
        const written = new Map(applied)
        const { rest } = takeStoredPendingTitles(
          pendingTitlesRef.current,
          [...written.keys()].filter((id) => pendingTitlesRef.current.get(id) === written.get(id)),
        )
        setPendingTitles(rest)
      }
    } catch {
      setThreads([])
    }
  }

  // The model's history and the stored ids belong to the thread being left;
  // a question typed before the next claim resolves queues in pendingRef.
  const leaveThread = (destination?: string, discard = false): void => {
    const source = activeChatRef.current
    const staged = stagedInputRef.current
    const next = destination ? drafts.get(destination) : undefined
    if (homeRef.current) {
      if (!discard) {
        const summaries = new Map<string, WorkSummary>()
        for (const { id, startedAt, finishedAt, toolNotes } of threadRef.current.all) {
          if (finishedAt !== undefined) summaries.set(id, { startedAt, finishedAt, toolNotes })
        }
        if (summaries.size) finishedWork.current.set(source, summaries)
      }
      const saved = new Map(drafts)
      if (destination) saved.delete(destination)
      if (
        !discard &&
        (staged.draft ||
          staged.attachments.length ||
          staged.attachedSkills.length ||
          pendingTitlesRef.current.has(source))
      ) {
        saved.set(source, { ...staged, updatedAt: new Date().toISOString() })
      }
      setDrafts(saved)
      setDraft(next?.draft ?? '')
      setNeedsAi(false)
      setOnyouEstimate(null)
      estimateConfirmedRef.current = null
      setAttachNotice(null)
    }
    // A direct turn (or the lookup before it) belongs to the thread being
    // left: stop its editor run, so its reply is never shown or stored in
    // the thread that comes next.
    if (directAbortRef.current || directLookupRef.current) {
      directAbortRef.current?.abort()
      directAbortRef.current = null
      directLookupRef.current = null
    }
    // an approval card belongs to the thread being left
    approvalsRef.current?.cancel()
    // whatever was running (a chat answer too) belongs to the thread being
    // left: a send still preparing never starts, and the next thread's
    // composer opens ready to send, not stuck on Stop
    askSeqRef.current++
    setBusy(false)
    // a follow-up typed for this thread does not go to the next one
    msgQueueRef.current?.clear()
    pinnedRef.current = true
    loopRef.current?.reset()
    chatIdsRef.current = null
    pendingRef.current = []
    setThread(EMPTY_THREAD)
    leafStoredRef.current = false
    setEditing(null)
    setDocsKept(false)
    setAttachedSkills(next?.attachedSkills ?? [])
    setAttachments(next?.attachments ?? [])
    sentAttachmentsRef.current = []
    // the composer's running total belongs to the conversation being left
    setSessionUsage(undefined)
  }

  /** a switch waiting on the stop-the-answer confirm */
  const [pendingSwitch, setPendingSwitch] = useState<(() => void) | null>(null)
  /** Runs `go` for a switch to `target` (null: a new chat), asking first while an answer runs. */
  const guardSwitch = (target: string | null, go: () => void): void => {
    const decision = chatSwitchDecision(
      target,
      activeChatRef.current,
      isAnswerRunning(busy, messages),
    )
    if (decision === 'switch') go()
    else if (decision === 'ask') setPendingSwitch(() => go)
  }

  /** Switching is a state change: the effect re-reads whichever thread is now active. */
  const openThread = (chatId: string): void => {
    leaveThread(chatId)
    setChatView(true)
    setActiveChat(chatId)
  }

  /** A fresh id, so a new thread does not append to the one being read. */
  const startThread = (view?: 'chat', discard = false): void => {
    leaveThread(undefined, discard)
    setChatView(view === 'chat')
    setActiveChat(`kb-ask-${Date.now()}`)
  }

  const removeThread = async (chatId: string, label: string): Promise<void> => {
    // A transcript gone is gone; the ×  on a chip should not be a hair-trigger.
    const thread = threads.find((entry) => entry.chatId === chatId)
    if (!window.confirm(t('askThreadDeleteConfirm', { label: thread?.label ?? label }))) {
      return
    }
    const api = window.projectApi
    if (!api) return
    const remove = async (): Promise<void> => {
      try {
        const ids = await api.resolveChat({ filePath: null, tempChatId: CHAT_ID })
        if (thread) await api.deleteChat({ projectId: ids.projectId, chatId })
        finishedWork.current.delete(chatId)
        setDrafts((current) => {
          const remaining = new Map(current)
          remaining.delete(chatId)
          return remaining
        })
        setPendingTitles(withPendingTitle(pendingTitlesRef.current, chatId, ''))
        await refreshThreads(api)
      } catch {
        // A delete that did not happen leaves the list as it was, which is the
        // honest outcome; the reader sees the thread still listed.
      }
    }
    // leave the shown chat before deleting it, so a running answer is
    // stopped (after the same confirm as a switch) and cannot write it back
    const leaveAndRemove = (): void => {
      startThread(undefined, true)
      void remove()
    }
    const decision = chatDeleteDecision(
      chatId,
      activeChatRef.current,
      isAnswerRunning(busy, messages),
    )
    if (decision === 'delete') await remove()
    else if (decision === 'leave') leaveAndRemove()
    else setPendingSwitch(() => leaveAndRemove)
  }

  // Keep the column label in sync with the sidebar, including greeting-only starts.
  const firstAsked = useMemo(() => titleQuestion(messages), [messages])
  const listed = threads.find((entry) => entry.chatId === activeChat)
  const listedLabel = listed?.label
  const threadTitle =
    listed?.title ||
    pendingTitles.get(activeChat) ||
    autoThreadTitle(firstAsked) ||
    (listedLabel && listedLabel !== activeChat ? listedLabel : '') ||
    (chatView && !listed ? autoThreadTitle(draft.slice(0, 120)) : '')
  useEffect(() => {
    onThreadTitle?.(threadTitle)
  }, [onThreadTitle, threadTitle])

  const newThreadLabel = t('askThreadNew')
  // Home lists the conversations in its sidebar (home-chats-store); the
  // listing and the actions come from here, where the transcripts are kept
  useEffect(() => {
    if (!homeRef.current) return
    // New chat stays marked until its conversation is stored and listed
    const newChat = chatView && !threads.some((entry) => entry.chatId === activeChat)
    // A conversation with only a draft has no project-store record yet.
    // Make it reachable from both selectors and replace it on first send.
    const stored = new Set(threads.map((entry) => entry.chatId))
    const unsent: ListedThread[] = []
    for (const [chatId, saved] of drafts) {
      if (stored.has(chatId) || chatId === activeChat) continue
      const title = pendingTitles.get(chatId)
      unsent.push({
        chatId,
        label: title || autoThreadTitle(saved.draft) || newThreadLabel,
        ...(title ? { title } : {}),
        updatedAt: saved.updatedAt,
        approxCount: 0,
      })
    }
    publishHomeChats({
      threads: unsent.length ? [...unsent.reverse(), ...threads] : threads,
      activeChat,
      newChat,
    })
  }, [threads, activeChat, chatView, drafts, pendingTitles, newThreadLabel])
  /** chat id + path pairs already written to the chat's state this session */
  const rememberedDocsRef = useRef(new Set<string>())
  /** one write at a time: two documents of one turn must not overwrite each other's entry */
  const docWritesRef = useRef<Promise<void>>(Promise.resolve())
  /** change one conversation's remembered documents (queued behind earlier changes) */
  const updateChatDocuments = useCallback(
    (
      chatId: string,
      change: (documents: readonly string[]) => string[],
      onFail?: () => void,
    ): Promise<void> => {
      const api = window.projectApi
      if (!api?.setChatState) return Promise.resolve()
      docWritesRef.current = docWritesRef.current.then(async () => {
        try {
          const ids = await api.resolveChat({ filePath: null, tempChatId: CHAT_ID })
          const state = (await api.getChatState?.({ projectId: ids.projectId, chatId })) ?? {}
          await api.setChatState!({
            projectId: ids.projectId,
            chatId,
            patch: { documents: change(state.documents ?? []) },
          })
        } catch {
          onFail?.()
        }
      })
      return docWritesRef.current
    },
    [],
  )
  /**
   * Keep `path` with the conversation that created, edited or read it. A use
   * through the chat's tools makes it the newest; a tab the chat made is only
   * added once (tab events must not reshuffle the order).
   */
  const rememberChatDocument = useCallback(
    (chatId: string, path: string, mode: 'use' | 'add' = 'use'): Promise<void> => {
      noteChatDocument(path)
      const key = `${chatId}\n${path}`
      if (mode === 'add') {
        if (rememberedDocsRef.current.has(key)) return Promise.resolve()
        rememberedDocsRef.current.add(key)
        return updateChatDocuments(
          chatId,
          (documents) => addChatDocument(documents, path),
          () => rememberedDocsRef.current.delete(key),
        )
      }
      rememberedDocsRef.current.add(key)
      return updateChatDocuments(chatId, (documents) => touchChatDocument(documents, path))
    },
    [updateChatDocuments],
  )
  /** the conversation renamed one of its files: the record follows the new name */
  const renameChatDocumentPath = (chatId: string, from: string, to: string): Promise<void> => {
    noteChatDocument(to)
    rememberedDocsRef.current.add(`${chatId}\n${to}`)
    return updateChatDocuments(chatId, (documents) => renameChatDocument(documents, from, to))
  }
  /** the file behind an open tab, as the work tools name tabs by id */
  const tabFilePath = async (tabId: string): Promise<string | undefined> => {
    try {
      const tab = (await window.aiOfficeTabs.list()).find((t) => t.id === tabId)
      // a temporary file the user never saved to is not one to reopen
      return tab && !tab.scratch ? tab.filePath : undefined
    } catch {
      return undefined
    }
  }
  const rememberTabDocument = async (chatId: string, tabId: string): Promise<void> => {
    const path = await tabFilePath(tabId)
    if (path) await rememberChatDocument(chatId, path)
  }

  const [reopenNote, setReopenNote] = useState<{
    chatId: string
    others: string[]
    missing: string[]
  } | null>(null)

  // A conversation opens on its own. The reader chooses which files to show.
  const listChatDocuments = async (chatId: string): Promise<void> => {
    const api = window.projectApi
    try {
      const ids = api ? await api.resolveChat({ filePath: null, tempChatId: CHAT_ID }) : null
      const state = ids
        ? ((await api?.getChatState?.({ projectId: ids.projectId, chatId })) ?? {})
        : {}
      const documents = state.documents ?? []
      for (const path of documents) noteChatDocument(path)
      const stats = documents.length > 0 ? await window.aiOffice.statPaths(documents) : []
      const missing = new Set(stats.filter((entry) => entry.missing).map((entry) => entry.path))
      const plan = chatFileLinks(documents, missing)
      if (activeChatRef.current === chatId)
        setReopenNote(plan.others.length || plan.missing.length ? { chatId, ...plan } : null)
    } catch {
      // the conversation is on Home either way
    }
  }
  useEffect(() => {
    if (homeRef.current && !column) void listChatDocuments(activeChat)
  }, [activeChat, column])

  // the tab in front, so Send knows synchronously which document it was pressed beside
  useEffect(() => {
    const onTabs = (tabs: Awaited<ReturnType<typeof window.aiOfficeTabs.list>>): void => {
      activeTabRef.current = tabs.find((tab) => tab.active)?.id
    }
    void window.aiOfficeTabs
      ?.list?.()
      .then(onTabs)
      .catch(() => undefined)
    return window.aiOfficeTabs?.onChanged?.(onTabs)
  }, [])

  // the chat's documents as they get a file (a new one is saved after its first AI run)
  useEffect(() => {
    if (!homeRef.current) return
    const onTabs = (tabs: Awaited<ReturnType<typeof window.aiOfficeTabs.list>>): void => {
      for (const tab of tabs)
        if (tab.chat && tab.filePath && !tab.scratch)
          void rememberChatDocument(tab.chat, tab.filePath, 'add')
    }
    void window.aiOfficeTabs.list().then(onTabs)
    return window.aiOfficeTabs.onChanged(onTabs)
  }, [rememberChatDocument])

  const homeChatActionsRef = useRef<HomeChatsActions | null>(null)
  const canLeaveForTab = () =>
    !busy &&
    !draft &&
    !attachments.length &&
    !attachedSkills.length &&
    !pendingApproval &&
    !editing &&
    !preparingRef.current &&
    !msgQueueRef.current.queued.length
  homeChatActionsRef.current = {
    showHome: (view) => {
      homePropsRef.current?.onShowHome?.()
      // Expansion only changes placement. A Home click must not interrupt
      // generation or discard a staged message or a pending approval.
      if (view === 'start' && canLeaveForTab()) {
        setReopenNote(null)
        startThread()
      }
      void window.aiOfficeTabs
        .activate('home')
        .then(() =>
          requestAnimationFrame(() =>
            document.querySelector<HTMLTextAreaElement>('.home-chat-view textarea')?.focus(),
          ),
        )
    },
    resumeTab: (chatId) => {
      if (chatId === activeChatRef.current || !canLeaveForTab()) return
      if (!threads.some((t) => t.chatId === chatId)) return
      setReopenNote(null)
      openThread(chatId)
    },
    open: (chatId) => {
      if (chatId === activeChatRef.current) {
        void listChatDocuments(chatId)
        return
      }
      guardSwitch(chatId, () => {
        setReopenNote(null)
        openThread(chatId)
      })
    },
    start: (opts) =>
      guardSwitch(null, () => {
        setReopenNote(null)
        // Repeated presses on + keep an empty conversation and its previous tab.
        if (
          !chatView ||
          messages.length ||
          !canLeaveForTab() ||
          pendingTitles.has(activeChat) ||
          threads.some((entry) => entry.chatId === activeChat)
        )
          startThread(opts?.view)
        if (opts?.focus)
          requestAnimationFrame(() =>
            document.querySelector<HTMLTextAreaElement>('.kb-ask-is-home textarea')?.focus(),
          )
      }),
    rename: (chatId, draft) => void renameThread(chatId, draft),
    remove: (chatId, label) => void removeThread(chatId, label),
  }
  useEffect(() => {
    if (!homeRef.current) return
    setHomeChatsActions({
      showHome: (view) => homeChatActionsRef.current?.showHome?.(view),
      resumeTab: (id) => homeChatActionsRef.current?.resumeTab?.(id),
      open: (chatId) => homeChatActionsRef.current?.open(chatId),
      start: (opts) => homeChatActionsRef.current?.start(opts),
      rename: (chatId, draft) => homeChatActionsRef.current?.rename(chatId, draft),
      remove: (chatId, label) => homeChatActionsRef.current?.remove(chatId, label),
    })
    return () => setHomeChatsActions(null)
  }, [])

  const refreshSettings = () => {
    return window.aiOffice
      .aiGetSettings()
      .then((settings) => {
        settingsRef.current = settings
        const source = quickSource(settings)
        setQuickModel(source)
        setQuickEnabledFor((prev) => (prev === source ? prev : undefined))
        setProvider(activeProvider(settings))
        if (aiSettingsUsable(settings, onyouSignedInRef.current)) setNeedsAi(false)
        return settings
      })
      .catch(() => null)
  }

  useEffect(() => window.aiOffice.onAiSettingsChanged?.(refreshSettings), [])

  const modelBridge = useMemo<AiModelPickerBridge>(
    () => ({
      getSettings: () => window.aiOffice.aiGetSettings(),
      setSettings: (settings) => window.aiOffice.setAiSettings(settings),
      onSettingsChanged: (handler) => window.aiOffice.onAiSettingsChanged(handler),
      gskLoggedIn: () => window.aiOffice.aiGskStatus().then((s) => !!s.loggedIn),
      getSubscriptionProviders: probeSubscriptions,
      openModelSettings: onOpenModelSettings,
    }),
    [onOpenModelSettings],
  )
  // Onyou AI: null while the switch is off, and nothing below renders
  const onyou = useOnyouAi()
  const onyouSignedInRef = useRef(false)
  onyouSignedInRef.current = onyou?.signedIn ?? false
  /** the large-run estimate waiting for the user's choice, and the question it is for */
  const [onyouEstimate, setOnyouEstimate] = useState<{
    view: OnyouEstimateView
    instruction: string
  } | null>(null)
  /** the services Onyou sends to, waiting for the user's agreement, and the message behind it */
  const [onyouConsent, setOnyouConsent] = useState<{
    notice: OnyouDisclosure
    state?: 'busy' | 'failed'
    send: () => void
    giveUp?: () => void
  } | null>(null)
  const pendingConsent = async (): Promise<OnyouDisclosure | null> =>
    onyou?.signedIn && settingsRef.current?.provider === 'onyou' ? onyou.pendingDisclosure() : null
  /** agrees to the list on the card, then sends; a list that changed meanwhile shows instead */
  const agreeConsent = async (): Promise<void> => {
    if (!onyou || !onyouConsent) return
    const { notice, send } = onyouConsent
    // the card may have been closed, or another thread opened, meanwhile
    const update = (next: typeof onyouConsent): void =>
      setOnyouConsent((current) => (current?.send === send ? next : current))
    update({ ...onyouConsent, state: 'busy' })
    if (await onyou.agreeDisclosure(notice.revision)) {
      if (consentSendRef.current !== send) return
      setOnyouConsent(null)
      send()
      return
    }
    const latest = await onyou.pendingDisclosure()
    const changed = latest !== null && latest.revision !== notice.revision
    update({ ...onyouConsent, notice: latest ?? notice, state: changed ? undefined : 'failed' })
  }
  const consentSendRef = useRef<(() => void) | undefined>(undefined)
  consentSendRef.current = onyouConsent?.send
  // the message belongs to the thread it was typed in
  useEffect(() => setOnyouConsent(null), [activeChat])
  /** the question the user already confirmed an estimate for */
  const estimateConfirmedRef = useRef<string | null>(null)
  /** stopped-document cards already retried (turn id + name) */
  const [retriedDocs, setRetriedDocs] = useState<ReadonlySet<string>>(() => new Set())
  // a sign-in from the "which AI" card answers it: Onyou on Fast (the default), then the kept question
  const resumeAfterSignIn = (): void => {
    if (!needsAiRef.current || !onyou) return
    void (async () => {
      const settings = await window.aiOffice.aiGetSettings().catch(() => null)
      if (!settings || !aiSettingsUsable(settings, false)) await onyou.pickTier('fast')
      settingsRef.current = await window.aiOffice.aiGetSettings()
      await askRef.current()
    })().catch(() => {})
  }
  const onyouDialogs = useOnyouAiDialogs(onyou, lang, resumeAfterSignIn)
  const onyouPicker = onyouPickerSections(onyou, lang, {
    openSignIn: onyouDialogs.openSignIn,
    openPlans: onyouDialogs.openPlans,
    openSettings: onOpenOnyouSettings,
  })

  /**
   * One corpus snapshot in both places the panel needs it: the ref the
   * knowledge-base skill reads synchronously, and the state the file list
   * renders. The count comes from the same snapshot, so the header and the
   * list can never disagree about what is in the corpus.
   */
  const applyCorpus = (files: KbFileInfo[]): void => {
    corpusRef.current = files
    setCorpusFiles(files)
    setCorpusCount(files.length)
  }

  useEffect(() => {
    // one corpus snapshot per mount; sends refresh it again (see ask()).
    // A bridge without the kb channel (defensive: the shell always exposes
    // it) leaves the corpus empty, which keeps the panel on its guidance.
    if (typeof window.aiOffice?.kbList !== 'function') {
      setCorpusCount(0)
      return
    }
    void window.aiOffice
      .kbList()
      .then(applyCorpus)
      .catch(() => applyCorpus([]))
    refreshSettings()
    void window.aiOffice
      .aiGskStatus()
      .then((status) => setGskEmail(status.loggedIn ? (status.email ?? '') : null))
      .catch(() => undefined)
    const cliSkill = createCliSkill({
      context: () => cliContextRef.current,
      run: (request) =>
        window.aiOffice.kbRunCli(activeChatRef.current, {
          ...request,
          sources: availableAttachments().map((a) => a.path),
        }),
    })
    const filesSkill = createAttachmentsSkill({
      list: availableAttachments,
      read: async (path, offset, maxChars) => {
        const result = await window.aiOffice.readAttachment(path, offset, maxChars)
        if (!result.ok) throw new Error(result.error ?? 'read failed')
        return {
          text: result.text ?? '',
          totalChars: result.totalChars ?? 0,
          offset: result.offset ?? 0,
        }
      },
      pathsInContext: true,
    })
    const docSkill = createDocumentSkill({
      create: (request) => window.aiOffice.kbCreateDocument(request),
      alsoSaves: [RUN_GENOFFICE_TOOL],
    })
    // Home's chat opens the documents it talks through, in their own editors
    const openSkill = homeRef.current
      ? [
          createOpenDocumentsSkill({
            open: async (request, signal) => {
              const answerId = turnRef.current
              const chatId = activeChatRef.current
              if (!answerId || signal?.aborted) throw new Error('Cancelled')
              return writeNewFiles(
                answerId,
                chatId,
                request,
                signal,
                () => answerId === turnRef.current,
              )
            },
          }),
        ]
      : []
    // …and then works on them (and any other open document) through each editor's own AI
    const workDeps = documentWorkDeps(window.aiOffice)
    const workSkill = homeRef.current
      ? [
          createOpenDocumentsWorkSkill({
            ...workDeps,
            // every listing also names the chips by document title
            list: async () => (openDocsRef.current = await workDeps.list()),
            // a document the chat read or edited stays with the conversation
            read: async (request) => {
              const chatId = activeChatRef.current
              const result = await workDeps.read(request)
              void rememberTabDocument(chatId, request.id)
              return result
            },
            ask: async (tasks, signal) => {
              const chatId = activeChatRef.current
              const answerId = turnRef.current
              const docs = openDocsRef.current
              const results = await workDeps.ask(tasks, signal)
              if (
                answerId &&
                !signal?.aborted &&
                activeChatRef.current === chatId &&
                answerId === turnRef.current
              ) {
                patchById(answerId, (m) =>
                  tasks.length > 1 || m.fileRetries || results.some((r) => !r.ok)
                    ? { fileRetries: updateFailedEdits(m.fileRetries ?? [], tasks, results, docs) }
                    : {},
                )
              }
              noteChanges(chatId, results)
              for (const result of results)
                if (result.ok || (result.changes ?? 0) > 0)
                  void rememberTabDocument(chatId, result.id)
              return results
            },
            ...(workDeps.rename
              ? {
                  rename: async (request) => {
                    const chatId = activeChatRef.current
                    const from = await tabFilePath(request.id)
                    const result = await workDeps.rename!(request)
                    if (result.ok && result.path) {
                      if (from) void renameChatDocumentPath(chatId, from, result.path)
                      else void rememberChatDocument(chatId, result.path)
                    }
                    return result
                  },
                }
              : {}),
          }),
        ]
      : []
    // a pasted http(s) link is read by main behind the SSRF guard (public
    // addresses only); the renderer never fetches it. Stop ends the wait at once.
    const webRead = window.onyouWebRead
    const webReadSkill = webRead
      ? [
          createReadUrlSkill({
            read: async (url, signal) => {
              // a URL the user did not type here (model-built, or a typed one with
              // a changed query) could carry chat or document text out: ask first
              // the permission gate asked already (or the mode needs no asking);
              // anything that reaches here without it is refused, never prompted twice
              await ensureReadUrlAllowed(url, userTexts(), () =>
                approvedUrlsRef.current.delete(normalizeReadUrl(url)),
              )
              return new Promise((resolve, reject) => {
                if (signal?.aborted) return reject(new Error('Cancelled.'))
                const onAbort = () => reject(new Error('Cancelled.'))
                signal?.addEventListener('abort', onAbort, { once: true })
                webRead
                  .readUrl(url)
                  .then(resolve, reject)
                  .finally(() => signal?.removeEventListener('abort', onAbort))
              })
            },
          }),
        ]
      : []
    // ONYOU-SEAM: external-mcp, tools of the user's MCP servers (Home chat only)
    const connections =
      homeRef.current && window.onyouConnections
        ? createConnectionsSkill(window.onyouConnections)
        : null
    connectionsRef.current = connections
    void connections?.refresh()
    // the starred files this turn's knowledge-base skill sees (see scopeKbToProject)
    const kbFiles = (): KbFileInfo[] =>
      scopeKbToProject(corpusRef.current, selectedProjectRoot(getProjectsState()))
    // ask_document_ai edits the documents its approval card named (see pinDocumentWork)
    const pinning = pinDocumentWork({
      list: async () => (openDocsRef.current = await window.aiOffice.workList()),
      planMode: () => permissionModeRef.current === 'plan',
    })
    const ipcTransport = createIpcTransport<AiSettings>({
      onStream: (listener) => window.aiOffice.onAiStream(listener),
      start: (request) => window.aiOffice.aiStream(request),
      cancel: (requestId) => void window.aiOffice.aiStreamCancel(requestId),
      getSettings: () => settingsRef.current as AiSettings,
      turnId: () => turnRef.current,
      unknownErrorText: () => t('askUnknownError'),
    })
    loopRef.current = new AgentLoop({
      // the work-steps line reads the phase off each model turn: a transport
      // that reports phases says so itself, the rest is read from what streams
      transport: {
        stream: (request, callbacks) => {
          setLivePhase('thinking')
          return ipcTransport.stream(request, {
            ...callbacks,
            onDelta: (text) => {
              if (text) setLivePhase('responding')
              callbacks.onDelta(text)
            },
            onReasoning: (text) => {
              setLivePhase('thinking')
              callbacks.onReasoning?.(text)
            },
            onToolCall: (call) => {
              setLivePhase('tool')
              callbacks.onToolCall(call)
            },
            onPhase: (phase) => {
              setLivePhase(livePhase(phase.kind))
              callbacks.onPhase?.(phase)
            },
          })
        },
      },
      skill: pinning.outer(
        gateSkillWithPermissions(
          composeSkills('home-ask', '', [
            // the composer chip's project (shared with every editor panel); silent while none is picked
            createBridgedProjectSkill(),
            createKnowledgeBaseSkill({
              // a selected project folder scopes the starred files to it
              listFiles: kbFiles,
              search: async (query, limit) => {
                const root = selectedProjectRoot(getProjectsState())
                // a selected project searches its own folder through the project skill
                if (root !== null) return []
                return window.aiOffice.kbSearch({ q: query, limit })
              },
              read: (path, offset) => window.aiOffice.kbRead(path, offset),
              alsoCitable: () => [
                ...docSkill.createdPaths(),
                ...cliSkill.createdPaths(),
                ...availableAttachments().map((a) => a.path),
              ],
            }),
            filesSkill,
            ...openSkill,
            ...workSkill.map(pinning.check),
            docSkill,
            cliSkill,
            ...webReadSkill,
            ...(connections ? [connections.skill] : []),
          ]),
          {
            mode: () => permissionModeRef.current,
            isAlwaysAllowed: (scope) => isAlwaysAllowed(scope),
            allowAlways: (scope) => allowAlways(scope),
            userTypedUrl: (url) => userTypedUrls(userTexts()).has(normalizeReadUrl(url)),
            approve: (request, signal) => approvalsRef.current!.request(request, signal),
            describe: (name, input) =>
              name === READ_URL_TOOL
                ? typeof input['url'] === 'string'
                  ? input['url']
                  : undefined
                : (toolNoteDetail(
                    { id: '', name, input },
                    (index) => kbFiles()[index]?.name,
                    (index) => availableAttachments()[index]?.name,
                    (ref) => openDocumentTitle(openDocsRef.current, ref),
                  ) ?? name.replace(/[_-]+/g, ' ')),
            scopeOf: (name) => connections?.scope(name),
            connection: (name, input) => {
              const tool = connections?.tool(name)
              return (
                tool && {
                  server: tool.serverName,
                  host: tool.host,
                  tool: tool.toolName,
                  arguments: approvalArguments(input),
                }
              )
            },
            onApproved: (name, input, scope) => {
              if (connections?.tool(name)) connections.approve(input, scope)
              if (name === READ_URL_TOOL && typeof input['url'] === 'string')
                approvedUrlsRef.current.add(normalizeReadUrl(input['url']))
            },
          },
        ),
      ),
      // fold earlier turns sooner for a model with a small declared context window
      compaction: { contextWindow: () => selectedContextWindow(settingsRef.current) },
      events: {
        onText: (text) => patchLast({ text }),
        onCompact: () => patchLast({ compacted: true }),
        onToolExecuted: ({ call, execution }) => {
          patchLast((last) => ({ artifacts: settleArtifact(last.artifacts, call, execution) }))
          // a file the Home chat built opens, and the chat goes on beside it
          const built =
            homeRef.current &&
            !execution.isError &&
            artifactFromCall(call, cliContextRef.current?.outDir)
              ? artifactOutputPath(execution.output)
              : undefined
          if (built && appForPath(built)) {
            void rememberChatDocument(activeChatRef.current, built)
            void window.aiOffice
              .openPath(built, activeChatRef.current)
              .then(() => homePropsRef.current?.onDocumentsOpened?.())
              .catch(() => undefined)
          }
        },
        onToolStart: (call) => {
          setLivePhase('tool')
          // the open tabs as of now, for the chips after this one
          if (homeRef.current)
            void window.aiOffice
              .workList('routing')
              .then((docs) => (openDocsRef.current = docs))
              .catch(() => undefined)
          patchLast((last) => ({
            artifacts: (() => {
              const started = artifactFromCall(call, cliContextRef.current?.outDir)
              return started ? [...last.artifacts, started] : last.artifacts
            })(),
            toolNotes: appendToolNote(last.toolNotes, {
              kind: toolNoteKind(call),
              label: (() => {
                const kind = toolNoteKind(call)
                if (kind === 'open') return homeTextRef.current.toolOpen
                if (kind === 'work') return homeTextRef.current.toolWork
                if (kind === 'rename') return askChatStrings(langRef.current).toolRename
                if (kind === 'connection')
                  return (connectionStrings[langRef.current] ?? connectionStrings.en).chatNote
                return t(TOOL_NOTE_LABEL[kind])
              })(),
              detail:
                call.name === READ_URL_TOOL
                  ? urlHost(call.input['url'])
                  : toolNoteDetail(
                      call,
                      (index) => kbFiles()[index]?.name,
                      (index) => availableAttachments()[index]?.name,
                      (ref) => openDocumentTitle(openDocsRef.current, ref),
                    ),
              count: 1,
            }),
          }))
        },
        onDone: () => finishLast(),
        onUsage: (usage) => {
          runUsageRef.current = addTokenUsage(runUsageRef.current, usage)
          setSessionUsage((prev) => addTokenUsage(prev, usage))
          patchLast({ usage: runUsageRef.current })
        },
        onError: (error) => {
          // text already streamed stays, marked failed with the error under it
          patchLast((last) => failedAnswer(last.text, error))
          // a failed run (an Onyou AI credits refusal, say) ends here, not in
          // onDone: free the composer so the next message sends without Stop.
          // A follow-up waiting would most likely fail the same way: it goes
          // back into the composer for the reader to send when ready.
          restoreFollowUpRef.current()
          setBusy(false)
        },
      },
    })
    return () => {
      // a send still preparing (settings, estimate, document lookup) never
      // starts its run after the panel is gone (the live counter is the point)
      // eslint-disable-next-line react-hooks/exhaustive-deps
      askSeqRef.current++
      directLookupRef.current = null
      loopRef.current?.cancel()
      // a direct turn's editor run stops with the panel
      directAbortRef.current?.abort()
      approvalsRef.current?.cancel()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only; the loop reads live refs
  }, [])

  /**
   * The thread follows the answer down only while the reader is at the
   * bottom: scrolling up to read lets go (and offers the jump back), a send
   * or a thread switch takes hold again.
   */
  const pinnedRef = useRef(true)
  const lastScrollTopRef = useRef(0)
  const [awayFromBottom, setAwayFromBottom] = useState(false)
  const onThreadScroll = (): void => {
    const el = scrollRef.current
    if (!el) return
    pinnedRef.current = nextPinned(pinnedRef.current, {
      scrollTop: el.scrollTop,
      lastTop: lastScrollTopRef.current,
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
    })
    lastScrollTopRef.current = el.scrollTop
    setAwayFromBottom(!pinnedRef.current)
  }
  const jumpToBottom = (): void => {
    const el = scrollRef.current
    pinnedRef.current = true
    setAwayFromBottom(false)
    el?.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    if (pinnedRef.current) {
      el.scrollTo({ top: el.scrollHeight })
      lastScrollTopRef.current = el.scrollTop
    }
    setAwayFromBottom(!pinnedRef.current && el.scrollHeight - el.clientHeight > el.scrollTop + 1)
  }, [messages])

  // Stream patches land on the ref synchronously as well as on state: onText
  // and onDone can arrive in one tick, and finishLast must see the final text
  // before React has rendered it.
  const patchById = (
    id: string,
    patch: Partial<AskMessage> | ((message: AskMessage) => Partial<AskMessage>),
  ): void =>
    setThread((prev) => ({
      ...prev,
      all: prev.all.map((m) => {
        if (m.id !== id) return m
        const update = typeof patch === 'function' ? patch(m) : patch
        // Stop, an error and normal completion all end the same clock, exactly once.
        if (m.streaming && update.streaming === false)
          return { ...m, ...update, finishedAt: performance.now() }
        return { ...m, ...update }
      }),
    }))

  const patchLast = (
    patch: Partial<AskMessage> | ((last: AskMessage) => Partial<AskMessage>),
  ): void => {
    const path = currentPath()
    const last = path[path.length - 1]
    if (!last || last.role !== 'assistant') return
    patchById(last.id, patch)
  }

  /** the running answer's phase, patched only when it changes (deltas arrive per token) */
  const setLivePhase = (phase: LivePhase): void => {
    const path = currentPath()
    const last = path[path.length - 1]
    if (!last || last.role !== 'assistant' || !last.streaming || last.phase === phase) return
    patchById(last.id, { phase })
  }

  const finishLast = (): void => {
    // The answer is whole for the first time here; streaming it as it grows
    // would store every intermediate state. The `streaming` guard is what
    // keeps a second finish (Stop, then the loop's own onDone) from storing
    // the same turn twice.
    const path = currentPath()
    const last = path[path.length - 1]
    if (last?.role === 'assistant' && last.streaming && last.text) {
      persist({
        role: 'assistant',
        text: last.text,
        id: last.id,
        parentId: last.parentId,
        ...(last.toolNotes.length > 0
          ? {
              tools: last.toolNotes.map((note) => ({
                name: note.kind,
                summary: note.detail ?? note.label,
              })),
            }
          : {}),
      })
    }
    patchLast((m) => ({ streaming: false, ...(m.streaming && !m.text ? { unstored: true } : {}) }))
    setBusy(false)
  }

  /**
   * Send a message: the composer's draft, or (`queued`) a follow-up typed
   * while the last answer ran, with the skills and files it was queued with.
   * A queued one that cannot go yet (no model, an estimate to confirm) moves
   * back into the composer, so nothing typed is lost.
   */
  /** a message that could not go yet back in the composer, ahead of what is typed there */
  const returnToComposer = (
    text: string,
    skills: readonly string[],
    files: readonly AttachmentInfo[],
  ): void => {
    setDraft((current) => joinFollowUp(text, current))
    if (skills.length > 0) setAttachedSkills((prev) => [...new Set([...prev, ...skills])])
    if (files.length > 0) mergeAttachments({ accepted: [...files], rejected: [] })
  }

  /** sends being prepared (settings, estimate, document lookup): they own the next turn */
  const preparingRef = useRef(0)
  const [preparing, setPreparing] = useState(false)
  const ask = async (queued?: {
    text: string
    skills: readonly string[]
    files: readonly AttachmentInfo[]
  }): Promise<void> => {
    // claimed synchronously, before the first await, so a Retry clicked
    // while this send reads its settings cannot take the turn from it
    preparingRef.current++
    setPreparing(true)
    let start: (() => Promise<void>) | undefined
    try {
      start = await prepareAndSend(queued)
    } finally {
      if (--preparingRef.current === 0) setPreparing(false)
    }
    // in the same tick: the run marks itself busy before anything else can start
    await start?.()
  }

  /** everything before the turn starts; resolves to the run to start, or nothing */
  const prepareAndSend = async (queued?: {
    text: string
    skills: readonly string[]
    files: readonly AttachmentInfo[]
  }): Promise<(() => Promise<void>) | undefined> => {
    const instruction = queued ? queued.text.trim() : draft.trim()
    if (!instruction || busy) return
    const backToComposer = (): void => {
      if (queued) returnToComposer(instruction, queued.skills, queued.files)
    }
    // the thread this message was typed in: every await below re-checks it
    const thread = activeChatRef.current
    const seq = askSeqRef.current
    // the document in front when Send was pressed: only it may get the message directly
    const sentTo = activeTabRef.current
    const stillHere = (): boolean => askSeqRef.current === seq && activeChatRef.current === thread
    if (homeRef.current) {
      // Home's chat without a usable model offers the setup and keeps the draft
      let settings = settingsRef.current
      if (!settings) {
        try {
          settings = await window.aiOffice.aiGetSettings()
          settingsRef.current = settings
        } catch {
          settings = null
        }
      }
      // Reuse the picker probe. Sending must not start unrelated provider CLIs.
      const plan = settings?.provider === 'codex' || settings?.provider === 'antigravity'
      const probe = subscriptionProbe
      const live =
        plan && probe && Date.now() - probe.at < SUBSCRIPTION_PROBE_TTL_MS ? probe.live : undefined
      if (!stillHere()) return
      if (!settings || !aiSettingsUsable(settings, onyou?.signedIn ?? false, live)) {
        setNeedsAi(true)
        backToComposer()
        return
      }
      setNeedsAi(false)
      // Onyou AI: the services it sends to need the user's agreement, and the
      // message waits in the composer for it
      const consent = await pendingConsent()
      if (!stillHere()) return
      if (consent) {
        setOnyouConsent({ notice: consent, send: () => void askRef.current() })
        backToComposer()
        return
      }
      setOnyouConsent(null)
      // Onyou AI: a run that may not fit the balance, or a large one, asks first
      if (onyou?.signedIn && settings.provider === 'onyou') {
        // sending again while the card shows runs it anyway
        if (
          estimateConfirmedRef.current !== instruction &&
          onyouEstimate?.instruction !== instruction
        ) {
          const documents = await window.aiOffice
            .workList()
            .then((docs) => docs.filter((doc) => doc.worker).length)
            .catch(() => 0)
          const view = await onyou.estimate(documents).catch(() => null)
          if (view && onyouEstimateKind(view) !== 'none') {
            setOnyouEstimate({ view, instruction })
            backToComposer()
            return
          }
        }
        estimateConfirmedRef.current = null
        setOnyouEstimate(null)
        onyou.dismissCreditsAdded()
      }
    }
    // left for another thread (or stopped) while the settings or the estimate
    // were read: the draft stays, nothing is sent
    if (!stillHere()) return
    // skills and files ride with this one question only: the chips clear like the draft does
    let skills: readonly string[]
    let files: readonly AttachmentInfo[]
    if (queued) {
      ;({ skills, files } = queued)
    } else {
      setDraft('')
      skills = attachedSkills
      setAttachedSkills([])
      files = attachments
      setAttachments([])
    }
    // The turn is reserved for this thread before the document lookup: a
    // switch meanwhile asks first (an answer counts as running) and drops it,
    // so the message never lands in the thread switched to.
    const lookup = {}
    directLookupRef.current = lookup
    setBusy(true)
    // a `/command` message runs its skill in the chat, never straight in a document
    const slashSkill = slashSkillInvocation(skillLibrary.getSnapshot(), instruction) ? 1 : 0
    // Plan mode never hands a message to a document's AI: the chat model plans it read-only
    const found =
      gateDirectRoute(permissionModeRef.current) === 'bypass'
        ? null
        : await directTarget(instruction, skills.length + slashSkill, files.length, sentTo)
    // the mode may have turned to Plan during the lookup: then the chat model
    // answers read-only and no document's AI is handed the message
    const target = directTargetAfterLookup(found, permissionModeRef.current)
    // Stop, a switch or an unmount took the turn back, and a newer send may
    // hold it now: the flag and `busy` are that send's, so leave them be
    const owned = directLookupRef.current === lookup
    if (owned) {
      directLookupRef.current = null
      setBusy(false)
    }
    if (!owned || !stillHere()) return
    if (target) return () => askDirect(instruction, target)
    return () => askWith(instruction, skills, files)
  }

  /**
   * The document a typed message goes straight to (direct-route.ts), or null
   * for the chat's own model. Only a typed message is routed: a retry or an
   * edited question carries text or history that is the chat model's own.
   */
  const directTarget = async (
    text: string,
    skills: number,
    files: number,
    /** the tab in front when Send was pressed */
    sentTo: string | undefined,
  ): Promise<WorkDocument | null> => {
    if (!CHAT_DIRECT_ROUTE_ENABLED || !column || !homeRef.current) return null
    try {
      if (skills || files || !sentTo || settingsRef.current?.provider === 'onyou') return null
      const docs = await window.aiOffice.workList('routing')
      return directRouteTarget({
        enabled: true,
        column,
        provider: settingsRef.current?.provider,
        text,
        skills,
        files,
        docs,
        sentTo,
      })
    } catch {
      return null
    }
  }

  /**
   * One direct turn: the message runs in the document's own AI as typed and
   * its reply is the answer. The chat's model is not asked, so afterwards its
   * history is rebuilt from the thread and a later turn of its own remembers
   * this one.
   */
  const askDirect = async (instruction: string, doc: WorkDocument): Promise<void> => {
    if (!instruction || busy) return
    // Plan mode chosen since the route was decided: the chat model answers read-only
    if (gateDirectRoute(permissionModeRef.current) === 'bypass') return askWith(instruction)
    const startedAt = performance.now()
    setBusy(true)
    setDocsKept(false)
    refreshSettings()
    const seq = ++askSeqRef.current
    runUsageRef.current = undefined
    const path = currentPath()
    const parentId = path[path.length - 1]?.id ?? null
    const storedParent = storedAncestor(threadRef.current.all, parentId)
    const questionId = newMessageId()
    const answerId = newMessageId()
    if (leafStoredRef.current) storeLeaf(null)
    setThread((prev) => ({
      all: [
        ...prev.all,
        {
          id: questionId,
          parentId,
          role: 'user',
          text: instruction,
          toolNotes: [],
          artifacts: [],
        },
        {
          id: answerId,
          parentId: questionId,
          role: 'assistant',
          text: '',
          toolNotes: [
            { kind: 'work', label: homeTextRef.current.toolWork, detail: doc.title, count: 1 },
          ],
          artifacts: [],
          startedAt,
          streaming: true,
          phase: 'thinking',
        },
      ],
      leafId: answerId,
    }))
    // a new question brings the thread back to its bottom
    pinnedRef.current = true
    persist({ role: 'user', text: instruction, id: questionId, parentId: storedParent })
    turnRef.current = answerId
    const chatId = activeChatRef.current
    const controller = new AbortController()
    directAbortRef.current = controller
    // Ask mode: the document edit waits for the card; Stop, a switch or the
    // panel closing abort the controller, which settles the card as a no
    if (
      gateDirectRoute(permissionModeRef.current, isAlwaysAllowed(DIRECT_ROUTE_SCOPE, chatId)) ===
      'ask'
    ) {
      const choice = await approvals.request(
        {
          scope: DIRECT_ROUTE_SCOPE,
          tool: DIRECT_ROUTE_SCOPE,
          category: 'edit',
          detail: doc.title,
        },
        controller.signal,
      )
      if (askSeqRef.current !== seq || activeChatRef.current !== chatId) {
        if (directAbortRef.current === controller) directAbortRef.current = null
        return
      }
      if (choice === 'deny') {
        if (directAbortRef.current === controller) directAbortRef.current = null
        patchById(answerId, {
          text: permissionStrings(langRef.current).declined,
          toolNotes: [],
        })
        finishLast()
        rewindLoop(currentPath().filter((m) => !m.unstored))
        return
      }
      if (choice === 'always') allowAlways(DIRECT_ROUTE_SCOPE, chatId)
    }
    // Plan mode chosen while the card waited: no document edit, the chat
    // model answers the same turn read-only
    if (gateDirectRoute(permissionModeRef.current) === 'bypass') {
      if (directAbortRef.current === controller) directAbortRef.current = null
      patchById(answerId, { toolNotes: [], text: '' })
      try {
        await loopRef.current!.run(instruction, [])
      } catch {
        finishLast()
      }
      return
    }
    let result: WorkTaskResult
    /** the editor's reply as streamed so far */
    let streamed = ''
    try {
      result = await askDocumentDirect(
        window.aiOffice,
        { id: doc.id, instruction },
        answerId,
        controller.signal,
        // the editor keeps this conversation's direct turns apart from others'
        chatId,
        // the answer streams in as the editor writes it; a stopped or left
        // turn takes no more of it
        (progress) => {
          if (askSeqRef.current !== seq || activeChatRef.current !== chatId) return
          if (progress.kind === 'delta') {
            streamed = flattenEditorLinks(progress.text)
            patchById(answerId, { text: streamed, phase: 'responding' })
            return
          }
          if (progress.kind === 'phase') {
            patchById(answerId, (m) => (m.streaming ? { phase: livePhase(progress.phase) } : {}))
            return
          }
          // each tool the editor's AI runs is one step on the work-steps line
          if (progress.kind !== 'toolStart') return
          const tool = progress.name.replace(/[_-]+/g, ' ')
          patchById(answerId, (m) => ({
            phase: 'tool',
            toolNotes: appendToolNote(m.toolNotes, {
              kind: 'work',
              label: homeTextRef.current.toolWork,
              detail: `${doc.title} · ${tool}`,
              count: 1,
            }),
          }))
        },
      )
    } catch {
      result = { id: doc.id, ok: false }
    } finally {
      if (directAbortRef.current === controller) directAbortRef.current = null
    }
    noteChanges(chatId, [result])
    if (result.ok || (result.changes ?? 0) > 0) void rememberTabDocument(chatId, doc.id)
    // Stop already closed the answer (and a later turn may have started), or
    // the thread was left. The chat model's history needs nothing here: a
    // question left without an answer is not part of it, as after a reload.
    if (askSeqRef.current !== seq || activeChatRef.current !== chatId) return
    if (result.handBack) {
      // The document's AI found the request needs more than its document and
      // changed nothing: the same turn goes on with the chat's own model.
      // anything the editor streamed before giving the request back is not the answer
      patchById(answerId, { toolNotes: [], text: '' })
      try {
        await loopRef.current!.run(instruction, [])
      } catch {
        finishLast()
      }
      return
    }
    const reply = result.summary ? flattenEditorLinks(result.summary) : ''
    const failed = !result.ok && !reply
    patchById(answerId, {
      text: reply || (result.ok ? streamed : result.error || t('askUnknownError')),
      ...(failed ? { isError: true } : {}),
    })
    // as after a failed chat answer, a waiting follow-up goes back to the composer
    if (failed) restoreFollowUpRef.current()
    finishLast()
    // an answer that was not stored (no reply came back) is not history either
    rewindLoop(currentPath().filter((m) => !m.unstored))
  }

  const askRef = useRef(ask)
  askRef.current = ask

  /**
   * A follow-up typed while an answer runs waits in a pill above the
   * composer (one at a time: a second joins the first) and goes the moment
   * the answer ends. Stop clears it; a failed answer holds it.
   */
  const msgQueue = useChatRunQueue<{
    skills: readonly string[]
    files: readonly AttachmentInfo[]
  }>({
    busy,
    submit: (text, meta) => {
      if (directLookupRef.current || directAbortRef.current || loopRef.current?.busy) return false
      void askRef.current({ text, skills: meta.skills, files: meta.files })
      return true
    },
    resetKey: activeChat,
  })
  const msgQueueRef = useRef(msgQueue)
  msgQueueRef.current = msgQueue
  /** the waiting follow-up back into the composer, with its skills and files */
  const restoreFollowUp = (): void => {
    const waiting = msgQueueRef.current.queued[0]
    if (!waiting) return
    msgQueueRef.current.clear()
    returnToComposer(waiting.text, waiting.meta.skills, waiting.meta.files)
  }
  const restoreFollowUpRef = useRef(restoreFollowUp)
  restoreFollowUpRef.current = restoreFollowUp
  const queuedFollowUp = msgQueue.queued[0]
  const enqueueDraft = (): void => {
    const text = draft.trim()
    if (!text) return
    const prev = msgQueue.queued[0]
    const files = [...(prev?.meta.files ?? [])]
    for (const file of attachments) if (!files.some((f) => f.path === file.path)) files.push(file)
    const meta = { skills: [...new Set([...(prev?.meta.skills ?? []), ...attachedSkills])], files }
    if (prev) msgQueue.remove(prev.id)
    msgQueue.enqueue(joinFollowUp(prev?.text, text), meta)
    setDraft('')
    setAttachedSkills([])
    setAttachments([])
  }

  /** Stop: the answer, the document lookup before it and the follow-up after it */
  const stop = (): void => {
    // Snapshot actual progress before cancellation finalizes the streaming turn.
    patchLast((m) =>
      m.fileStages
        ? {
            filesStopped: true,
            ...(m.streaming && !m.text ? { text: agentPanelStrings(lang).stopped } : {}),
          }
        : {},
    )
    askSeqRef.current++
    directLookupRef.current = null
    directAbortRef.current?.abort()
    approvals.cancel()
    loopRef.current?.cancel()
    msgQueue.clear()
    finishLast()
  }

  /** Escape anywhere in the panel stops the answer, unless a menu, edit or dialog took it */
  const onPanelKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (
      !stopsOnEscape({
        key: event.key,
        defaultPrevented: event.defaultPrevented,
        isComposing: event.nativeEvent.isComposing,
        running: isAnswerRunning(busy, messages),
        modalOpen: hasOpenModal(),
      })
    )
      return
    // Esc there closes what is open (a menu, a popover, a confirm) or belongs
    // to a field; the composer's own textarea already stops the run itself
    if (pendingSwitch) return
    if ((event.target as HTMLElement).closest?.(ESCAPE_OWNERS)) return
    event.preventDefault()
    stop()
  }

  /** Retry waits for a turn being prepared and for a queued follow-up, which own the next turn */
  const retryAllowed = (): boolean =>
    canRetry({
      busy,
      preparing: preparingRef.current > 0,
      queued: msgQueueRef.current.queued.length > 0,
    })

  // Both the agent tool and the picker have already passed the permission
  // gate. Prepare tabs once and wait for the editors before reporting success.
  const writeNewFiles = async (
    answerId: string,
    chatId: string,
    request: OpenDocumentsRequest,
    signal: AbortSignal | undefined,
    ownsTurn: () => boolean,
    sheetDraft?: string,
  ): Promise<OpenDocumentsResult> => {
    const { documents } = request
    const current = () => !signal?.aborted && activeChatRef.current === chatId && ownsTurn()
    const mode = permissionModeRef.current
    if (!current() || mode === 'plan') throw new Error('Cancelled')
    patchById(answerId, { fileStages: [], filesStopped: false })
    try {
      const opened = await window.aiOffice.openDocuments(request, chatId, 'prepare')
      const ids = opened.prepared ?? []
      const report = (results: WorkTaskResult[]): OpenDocumentsResult => ({
        ...opened,
        writing: writingStatus(ids, results),
      })
      if (!current()) return report([])
      const missing = failedOpens(documents, opened)
      patchById(answerId, (m) => ({
        touchedDocuments: true,
        fileRetries: [
          ...(m.fileRetries ?? []).filter(
            (r) =>
              r.type !== 'open' ||
              !documents.some(
                (d) =>
                  d.kind === r.item.kind && d.title === r.item.title && d.brief === r.item.brief,
              ),
          ),
          ...missing,
        ],
      }))
      if (!opened.opened) return report([])
      homePropsRef.current?.onDocumentsOpened?.()
      const batch = ids.flatMap((id, index) => {
        const item = documents[index]
        if (!id || !item) return []
        const full = item.title + '\n\n' + item.brief
        return [
          {
            id,
            kind: item.kind,
            title: item.title,
            instruction: full.length <= OPEN_DOCUMENT_BRIEF_MAX_CHARS ? full : item.brief,
          },
        ]
      })
      if (!batch.length || !current() || permissionModeRef.current !== mode) return report([])
      patchById(answerId, (m) => ({
        fileStages: batch.map(({ id, kind, title }) => ({ id, kind, title })),
        toolNotes: m.toolNotes.map((note, index) =>
          index === m.toolNotes.length - 1 && note.kind === 'open'
            ? { ...note, label: homeTextRef.current.toolWork }
            : note,
        ),
      }))
      const work = documentWorkDeps(
        window.aiOffice,
        (id, changed) => {
          if (current())
            patchById(answerId, (m) => ({
              fileStages: m.fileStages?.map((stage) =>
                stage.id === id ? { ...stage, changed } : stage,
              ),
            }))
        },
        true,
        sheetDraft,
      )
      const tasks = batch.map(({ id, instruction }) => ({ id, instruction }))
      // A lost bridge reply is not evidence that no changes landed.
      const results = await work.ask(tasks, signal).catch(() => [])
      noteChanges(chatId, results)
      if (!current()) return report(results)
      for (const result of results)
        if ((result.changes ?? 0) > 0) void rememberTabDocument(chatId, result.id)
      // Only a confirmed zero-change result can be retried. Do not probe
      // every background editor again just to label a successful creation.
      const docs = results.some((r) => r.changes === 0)
        ? await window.aiOffice.workList('routing').catch(() => [])
        : []
      if (!current()) return report(results)
      const result = report(results)
      const retries = updateFailedEdits([], tasks, results, docs, true)
      if (retries.length)
        patchById(answerId, (m) => ({ fileRetries: [...(m.fileRetries ?? []), ...retries] }))
      for (const { id, kind } of batch) {
        if (
          result.writing?.[ids.indexOf(id)] !== 'changed' &&
          !retries.some((r) => r.type === 'edit' && r.task.id === id)
        )
          notice(t('askArtifactFailed') + ' · ' + kind.toUpperCase())
      }
      return result
    } finally {
      if (activeChatRef.current === chatId && ownsTurn())
        patchById(answerId, (m) => (m.filesStopped ? {} : { fileStages: undefined }))
    }
  }
  const createAnswerFiles = async (answerId: string, documents: OpenDocumentItem[]) => {
    if (
      !retryAllowed() ||
      directAbortRef.current ||
      currentPath().at(-1)?.id !== answerId ||
      !documents.length ||
      documents.some((d) => d.brief.length > 8000)
    )
      return
    const chatId = activeChatRef.current
    const scope = OPEN_DOCUMENTS_TOOL
    const gate = () =>
      gateToolCall({
        mode: permissionModeRef.current,
        name: scope,
        alwaysAllowed: isAlwaysAllowed(scope, chatId),
      })
    const decision = gate()
    if (decision === 'block') return
    const controller = new AbortController()
    directAbortRef.current = controller
    const { signal } = controller
    const current = () =>
      !signal.aborted && activeChatRef.current === chatId && currentPath().at(-1)?.id === answerId
    setBusy(true)
    try {
      if (decision === 'ask') {
        const choice = await approvals.request(
          {
            scope,
            tool: scope,
            category: 'edit',
            detail: documents.map((d) => d.kind.toUpperCase()).join(', '),
          },
          signal,
        )
        if (choice === 'deny' || !current()) return
        if (choice === 'always') allowAlways(scope, chatId)
      }
      if (!current() || gate() === 'block') return
      if (decision === 'run' && gate() !== 'run') return
      await writeNewFiles(
        answerId,
        chatId,
        { documents, split: documents.length >= 2, beside: false },
        signal,
        () => directAbortRef.current === controller,
      )
    } catch {
      if (current()) notice(t('askArtifactFailed'))
    } finally {
      if (directAbortRef.current === controller) {
        directAbortRef.current = null
        setBusy(false)
      }
    }
  }
  const [retryingFile, setRetryingFile] = useState<FileRetry | null>(null)
  const retryFile = async (answerId: string, retry: FileRetry): Promise<void> => {
    const answer = currentPath().at(-1)
    if (
      !retryAllowed() ||
      directAbortRef.current ||
      answer?.id !== answerId ||
      !answer.fileRetries?.includes(retry)
    )
      return
    const chatId = activeChatRef.current
    const scope = retry.type === 'open' ? OPEN_DOCUMENTS_TOOL : ASK_DOCUMENT_AI_TOOL
    const gate = () =>
      gateToolCall({
        mode: permissionModeRef.current,
        name: scope,
        alwaysAllowed: isAlwaysAllowed(scope, chatId),
      })
    if (gate() === 'block') return
    const controller = new AbortController()
    const { signal } = controller
    directAbortRef.current = controller
    setBusy(true)
    setRetryingFile(retry)
    const current = () =>
      !signal.aborted && activeChatRef.current === chatId && currentPath().at(-1)?.id === answerId
    let dispatched = false
    const remove = (confirmed = false) =>
      patchById(answerId, (m) => ({
        fileRetries: m.fileRetries?.filter((r) => r !== retry) ?? [],
        ...(confirmed ? { retriedTitles: [...(m.retriedTitles ?? []), retry.title] } : {}),
      }))
    try {
      const decision = gate()
      if (decision === 'ask') {
        const choice = await approvals.request(
          { scope, tool: scope, category: 'edit', detail: retry.title },
          signal,
        )
        if (choice === 'deny' || !current()) return
        if (choice === 'always') allowAlways(scope, chatId)
      }
      if (!current() || gate() === 'block') return
      if (retry.type === 'open') {
        if (decision === 'run' && gate() !== 'run') return
        dispatched = true
        const opened = await writeNewFiles(
          answerId,
          chatId,
          { documents: [retry.item], split: false, beside: false },
          signal,
          () => directAbortRef.current === controller,
        )
        if (current() && opened.writing?.[0] === 'changed') remove(true)
        return
      }
      // Address only the original tab. Never resolve by title, focus or position.
      const work = documentWorkDeps(window.aiOffice, undefined, retry.creation)
      const doc = (await work.list()).find((d) => d.id === retry.task.id && d.worker)
      if (!current() || gate() === 'block') return
      if (decision === 'run' && gate() !== 'run') return
      if (!doc || doc.title !== retry.title) {
        notice(t('askArtifactFailed') + ' · ' + retry.title)
        return
      }
      dispatched = true
      const results = await work.ask([retry.task], signal)
      const result = results.find((r) => r.id === retry.task.id)
      if (!result) throw new Error('Missing document result')
      noteChanges(chatId, [result])
      if (activeChatRef.current !== chatId) return
      const changed = (result.changes ?? 0) > 0
      const uncertain =
        signal.aborted ||
        result.cancelled ||
        result.timedOut ||
        result.handBack ||
        (retry.creation && result.changes === undefined)
      if (changed || uncertain || (result.ok && !retry.creation))
        remove(changed && result.ok && !uncertain)
      if (changed || (result.ok && !retry.creation)) void rememberTabDocument(chatId, doc.id)
      if ((!result.ok || (retry.creation && !result.changes)) && current())
        notice(t('askArtifactFailed') + ' · ' + retry.title)
    } catch {
      // A lost reply after dispatch cannot authorize another replay.
      if (dispatched && activeChatRef.current === chatId) remove()
      if (current()) notice(t('askArtifactFailed') + ' · ' + retry.title)
    } finally {
      if (directAbortRef.current === controller) {
        directAbortRef.current = null
        setRetryingFile(null)
        setBusy(false)
      }
    }
  }

  /** an answer asked again: the same question as a new version beside it, like an edit */
  const retryAnswer = (answer: AskMessage): void => {
    if (!retryAllowed()) return
    const question = threadRef.current.all.find((m) => m.id === answer.parentId)
    if (!question || question.role !== 'user') return
    setEditing(null)
    const path = currentPath()
    setDocsKept(branchEditedDocuments(path, question.parentId))
    const at = path.findIndex((m) => m.id === question.id)
    void askWith(question.text, question.skills ?? [], question.attachments ?? [], {
      parentId: question.parentId,
      history: at >= 0 ? path.slice(0, at) : [],
    })
  }

  /** the answer last copied, for the brief "Copied" */
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const copyAnswer = (answer: AskMessage): void => {
    void navigator.clipboard
      .writeText(answer.text)
      .then(() => {
        setCopiedId(answer.id)
        window.setTimeout(() => setCopiedId((cur) => (cur === answer.id ? null : cur)), 1500)
      })
      .catch(() => undefined)
  }
  // the estimate belongs to the question it was made for
  useEffect(() => {
    if (onyouEstimate && draft.trim() !== onyouEstimate.instruction) setOnyouEstimate(null)
  }, [draft, onyouEstimate])
  /** run the question the estimate card is about: as asked, or on another tier */
  const runEstimated = (tier?: Parameters<NonNullable<typeof onyou>['pickTier']>[0]): void => {
    if (!onyouEstimate || !onyou) return
    estimateConfirmedRef.current = onyouEstimate.instruction
    setOnyouEstimate(null)
    void (async () => {
      if (tier) {
        await onyou.pickTier(tier)
        settingsRef.current = await window.aiOffice.aiGetSettings()
      }
      await askRef.current()
    })().catch(() => {})
  }
  /** a stopped document's retry: a follow-up for that document only, on a click */
  const retryStoppedDoc = (turnId: string, doc: OnyouStoppedDocView): void => {
    const label = onyouT(
      lang,
      doc.kind === 'sheet'
        ? 'updateSheet'
        : doc.kind === 'slides'
          ? 'updateSlides'
          : doc.kind === 'document'
            ? 'updateDocument'
            : 'updateFile',
    )
    setRetriedDocs((prev) => new Set(prev).add(turnId + '\n' + doc.name))
    void askWith(`${label}: ${doc.name}`)
  }

  const notice = (text: string): void => {
    setAttachNotice(text)
    window.setTimeout(() => setAttachNotice((cur) => (cur === text ? null : cur)), 5000)
  }

  const mergeAttachments = (result: AttachmentAddResult | null): void => {
    if (!result) return
    if (result.rejected.length > 0) notice(result.rejected.join('; '))
    if (result.accepted.length === 0) return
    setAttachments((prev) => {
      const seen = new Set(prev.map((a) => a.path))
      return [...prev, ...result.accepted.filter((a) => !seen.has(a.path))]
    })
  }

  const addDroppedFiles = async (files: File[]): Promise<void> => {
    const paths: string[] = []
    for (const f of files) {
      const p = window.aiOffice.pathForFile(f)
      if (p) {
        paths.push(p)
        continue
      }
      // a pasted screenshot has no path: the main process saves it to a temp file first
      const ext = f.type.split('/')[1]?.replace('jpeg', 'jpg') ?? ''
      mergeAttachments(await window.aiOffice.addPastedImage(await f.arrayBuffer(), ext))
    }
    if (paths.length > 0) mergeAttachments(await window.aiOffice.addAttachmentPaths(paths))
  }

  /**
   * Paths dragged in from the Folders sidebar or Recent, attached like an @
   * pick. Main lets the chat read a renderer-named path only once it is
   * granted, and grants a starred file: any other file would show a chip the
   * model cannot open, so it is named in a notice instead.
   */
  const addDroppedPaths = async (paths: readonly string[]): Promise<void> => {
    // the conversation the paths were dropped on: a switch while main grants
    // them must not attach them to the one switched to
    const origin = { chatId: activeChatRef.current, generation: chatGenerationRef.current }
    const stillHere = (): boolean =>
      dropStillApplies(origin, {
        chatId: activeChatRef.current,
        generation: chatGenerationRef.current,
      })
    try {
      // main grants a dragged internal path when it offers that; else only starred ones
      const grantDrop = (window.aiOffice as { grantInternalDrop?: GrantInternalDrop })
        .grantInternalDrop
      let granted: boolean[]
      if (typeof grantDrop === 'function') {
        const allowed = new Set(await grantDrop([...paths]).catch(() => [] as string[]))
        granted = paths.map((path) => allowed.has(path))
      } else {
        granted = await Promise.all(
          paths.map((path) => window.aiOffice.kbGrantMention(path).catch(() => false)),
        )
      }
      if (!stillHere()) return
      const readable = paths.filter((_, index) => granted[index])
      const refused = paths.filter((_, index) => !granted[index])
      if (refused.length > 0)
        notice(
          permissionStrings(lang).dropUnreadable.replace(
            '{names}',
            refused.map(documentName).join(', '),
          ),
        )
      if (readable.length === 0) return
      const added = await window.aiOffice.addAttachmentPaths(readable)
      if (stillHere()) mergeAttachments(added)
    } catch {
      // nothing attached: the drop is ignored, as a failed OS drop is
    }
  }

  const removeAttachment = (path: string): void =>
    setAttachments((prev) => prev.filter((a) => a.path !== path))

  /** pick a corpus file out of the @ list: drop the token and attach the file */
  const pickMention = (file: KbFileInfo): void => {
    if (!mention) return
    setDraft(removeMentionToken(draft, mention.start))
    void window.aiOffice
      .kbGrantMention(file.path)
      .then(() => window.aiOffice.addAttachmentPaths([file.path]))
      .then(mergeAttachments)
      .catch(() => {})
  }

  /** @ list keys: captured before the composer's own Enter/Escape handling */
  const imeEnter = useImeEnterGuard()
  const mentionRows = Math.min(mentionFiles.length, MENTION_LIST_CAP)
  const onMentionKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (slashMenu.open) {
      onSlashKeyDown(event)
      return
    }
    const decided = mentionKeyAction({
      key: event.key,
      shiftKey: event.shiftKey,
      isImeConfirm: imeEnter.isImeConfirm(event.nativeEvent),
      listOpen: mention !== null && !mentionDismissed,
      listLength: mentionRows,
      navigated: mentionNavigated,
    })
    if (decided.action === 'none') return
    if (decided.action === 'dismiss') {
      // close the list and keep the text: the token stays for further typing
      event.preventDefault()
      event.stopPropagation()
      setMentionDismissed(true)
      return
    }
    if (decided.action === 'move') {
      event.preventDefault()
      event.stopPropagation()
      setMentionNavigated(true)
      setMentionIndex((index) => nextMentionIndex(index, decided.step, mentionRows))
      return
    }
    event.preventDefault()
    event.stopPropagation()
    const file = mentionFiles[Math.min(mentionIndex, mentionRows - 1)]
    if (file) pickMention(file)
  }

  /** pick a skill out of the / menu: the token becomes `/command ` and the caret follows it */
  const pickSlash = (skill: RegisteredSkill): void => {
    if (!slashMenu.token) return
    const next = applySlashCompletion(draft, slashMenu.token, skill)
    setDraft(next.text)
    requestAnimationFrame(() => {
      const el = composerRef.current
      if (!el) return
      el.focus()
      el.setSelectionRange(next.caret, next.caret)
    })
  }

  /** / menu keys: arrows move, Tab or Enter picks, Escape closes; Enter sends when nothing matches */
  const onSlashKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    const rows = slashMenu.items.length
    const decided = mentionKeyAction({
      key: event.key,
      shiftKey: event.shiftKey,
      isImeConfirm: imeEnter.isImeConfirm(event.nativeEvent),
      listOpen: true,
      listLength: rows,
      navigated: true,
    })
    if (decided.action === 'none') return
    // an open modal (Settings, a confirm) gets Escape first
    if (decided.action === 'dismiss' && hasOpenModal()) return
    event.preventDefault()
    event.stopPropagation()
    if (decided.action === 'dismiss') {
      slashMenu.dismiss()
      return
    }
    if (decided.action === 'move') {
      slashMenu.setIndex((index) => nextMentionIndex(index, decided.step, rows))
      return
    }
    const skill = slashMenu.items[Math.min(slashMenu.index, rows - 1)]?.skill
    if (skill) pickSlash(skill)
  }

  /** image attachments go multimodal with the question; a failed read is reported, not fatal */
  const collectImages = async (atts: readonly AttachmentInfo[]): Promise<AgentImage[]> => {
    const images: AgentImage[] = []
    const failures: string[] = []
    for (const att of atts.filter((a) => ATTACHMENT_IMAGE_EXTS.has(a.ext))) {
      try {
        const result = await window.aiOffice.readAttachmentImage(att.path)
        if (result.ok && result.base64 && result.mime) {
          images.push({ base64: result.base64, mime: result.mime })
          continue
        }
        failures.push(result.error ?? t('askImageReadFail', { name: att.name }))
      } catch {
        failures.push(t('askImageReadFail', { name: att.name }))
      }
    }
    if (failures.length > 0) notice(failures.join('; '))
    return images
  }

  /** the attached skills' full text in front of the question; a skill that vanished is skipped */
  const withSkillBodies = async (instruction: string, names: readonly string[]) => {
    // a message that starts with a skill's `/command` carries that skill's
    // instructions; the bubble and the saved thread keep the text as typed
    const slash = slashSkillInvocation(skillLibrary.getSnapshot(), instruction)
    if (slash) instruction = slash.request
    if (names.length === 0)
      return slash ? withAttachedSkills(instruction, [slash.skill]) : instruction
    const bodies = await Promise.all(
      names.map(async (name) => {
        try {
          return { name, body: await window.aiOffice.skillText(name) }
        } catch {
          return null
        }
      }),
    )
    return withAttachedSkills(instruction, [
      ...(slash ? [slash.skill] : []),
      ...bodies.filter((b): b is { name: string; body: string } => b !== null),
    ])
  }

  const listSkillsForMenu = async () =>
    (await window.aiOffice.skillsList()).map(({ name, description }) => ({ name, description }))
  const toggleSkill = (name: string) =>
    setAttachedSkills((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name],
    )

  // Retry and other programmatic turns: the composer draft is not theirs to clear
  const askWith = async (
    instruction: string,
    skills: readonly string[] = [],
    files: readonly AttachmentInfo[] = [],
    /**
     * where the question hangs in the tree, and the turns before it that the
     * model should remember; omitted, it continues the branch on screen.
     * `giveUp` takes the text back when the user cancels before it is sent.
     */
    branch:
      | { parentId: string | null; history: readonly AskMessage[]; giveUp?: () => void }
      | undefined = undefined,
  ): Promise<void> => {
    if (!instruction || busy) return
    const startedAt = performance.now()
    setBusy(true)
    if (!branch) setDocsKept(false)
    const freshSettings = refreshSettings()
    if (files.length > 0) {
      const seen = new Set(sentAttachmentsRef.current.map((a) => a.path))
      sentAttachmentsRef.current = [
        ...sentAttachmentsRef.current,
        ...files.filter((a) => !seen.has(a.path)),
      ]
    }
    const seq = ++askSeqRef.current
    // a retry, an edited question or a suggested step asks here; a typed one already did
    const consent = await pendingConsent()
    if (askSeqRef.current !== seq) return
    if (consent) {
      setBusy(false)
      setOnyouConsent({
        notice: consent,
        send: () => void askWithRef.current(instruction, skills, files, branch),
        giveUp: branch ? branch.giveUp : () => returnToComposer(instruction, skills, files),
      })
      return
    }
    runUsageRef.current = undefined
    const quick =
      quickEnabledFor &&
      homeRef.current &&
      !column &&
      !branch &&
      !skills.length &&
      !files.length &&
      permissionModeRef.current !== 'plan'
        ? quickSettings(await freshSettings, quickEnabledFor, instruction)
        : undefined
    // freshly starred files are answerable this very turn, and an AGENTS.md
    // edited since the last turn is the one this turn follows
    try {
      if (!quick) {
        const [corpus] = await Promise.all([window.aiOffice.kbList(), refreshProjects()])
        applyCorpus(corpus)
      }
    } catch {
      // keep the mount snapshot
    }
    if (askSeqRef.current !== seq) return
    const path = currentPath()
    const parentId = branch ? branch.parentId : (path[path.length - 1]?.id ?? null)
    // on disk the question follows the nearest turn that was written: an answer
    // that failed before any text never was, and a reload must not orphan what follows
    const storedParent = storedAncestor(threadRef.current.all, parentId)
    const questionId = newMessageId()
    const answerId = newMessageId()
    // a send shows the branch it starts, so a stored branch choice no longer applies
    if (leafStoredRef.current) storeLeaf(null)
    // a question about an attached file needs no starred corpus; Home's chat needs neither
    if (!homeRef.current && corpusRef.current.length === 0 && availableAttachments().length === 0) {
      const reply = t('askEmptyCorpus')
      setThread((prev) => ({
        all: [
          ...prev.all,
          {
            id: questionId,
            parentId,
            role: 'user',
            text: instruction,
            toolNotes: [],
            artifacts: [],
          },
          {
            id: answerId,
            parentId: questionId,
            role: 'assistant',
            text: reply,
            toolNotes: [],
            artifacts: [],
          },
        ],
        leafId: answerId,
      }))
      persist({ role: 'user', text: instruction, id: questionId, parentId: storedParent })
      persist({ role: 'assistant', text: reply, id: answerId, parentId: questionId })
      setBusy(false)
      return
    }
    setThread((prev) => ({
      all: [
        ...prev.all,
        {
          id: questionId,
          parentId,
          role: 'user',
          text: instruction,
          toolNotes: [],
          artifacts: [],
          ...(skills.length > 0 ? { skills: [...skills] } : {}),
          ...(files.length > 0 ? { attachments: [...files] } : {}),
        },
        {
          id: answerId,
          parentId: questionId,
          role: 'assistant',
          text: '',
          toolNotes: [],
          artifacts: [],
          startedAt,
          streaming: true,
          phase: 'thinking',
        },
      ],
      leafId: answerId,
    }))
    // a new question brings the thread back to its bottom
    pinnedRef.current = true
    persist({ role: 'user', text: instruction, id: questionId, parentId: storedParent })
    const canCreateSheet = () =>
      homeRef.current &&
      !column &&
      !branch &&
      !path.length &&
      !skills.length &&
      !files.length &&
      !availableAttachments().length &&
      !getProjectsState().activeId &&
      gateToolCall({ mode: permissionModeRef.current, name: OPEN_DOCUMENTS_TOOL }) === 'run'
    const sheet = !quick && canCreateSheet() ? sheetRequest(instruction) : undefined
    if (sheet) {
      const settings = await freshSettings
      if (askSeqRef.current !== seq) return
      if (
        settings &&
        !settings.retiredProvider &&
        settings.provider !== 'onyou' &&
        canCreateSheet()
      ) {
        const controller = new AbortController()
        const chatId = activeChatRef.current
        directAbortRef.current = controller
        turnRef.current = answerId
        const current = () =>
          !controller.signal.aborted &&
          askSeqRef.current === seq &&
          activeChatRef.current === chatId &&
          directAbortRef.current === controller
        // The first Home message can leave focus on the page between composers.
        const stopDraft = (event: KeyboardEvent) => {
          if (
            event.target === document.body &&
            event.key === 'Escape' &&
            current() &&
            !event.defaultPrevented &&
            !event.isComposing &&
            !hasOpenModal()
          ) {
            event.preventDefault()
            stop()
          }
        }
        window.addEventListener('keydown', stopDraft)
        try {
          const result = await runQuickText(
            window.aiOffice,
            settings,
            instruction,
            controller.signal,
            () => {},
            t('askUnknownError'),
            answerId,
            (usage) => {
              if (!current()) return
              runUsageRef.current = addTokenUsage(runUsageRef.current, usage)
              setSessionUsage((prev) => addTokenUsage(prev, usage))
              patchById(answerId, { usage: runUsageRef.current })
            },
            SHEET_DRAFT_PROMPT,
          )
          if (!current()) return
          if (result.status !== 'complete') throw new Error(result.error || t('askUnknownError'))
          const draft = checkedSheetDraft(sheet, result.text)
          // Invalid or out-of-scope drafts fall through before any tab opens.
          // Once dispatched, never replay a possibly committed edit.
          if (draft && canCreateSheet()) {
            patchById(answerId, {
              phase: 'tool',
              toolNotes: [
                {
                  kind: 'open',
                  label: homeTextRef.current.toolOpen,
                  detail: draft.title,
                  count: 1,
                },
              ],
            })
            const opened = await writeNewFiles(
              answerId,
              chatId,
              {
                documents: [{ kind: 'xlsx', title: draft.title, brief: instruction }],
                split: false,
                beside: false,
              },
              controller.signal,
              current,
              result.text,
            )
            if (!current()) return
            if (opened.writing?.[0] !== 'changed') throw new Error(t('askArtifactFailed'))
            patchById(answerId, { text: draft.title + '.xlsx · A1:B' + draft.values.length })
            finishLast()
            rewindLoop(currentPath().filter((m) => !m.unstored))
            return
          }
        } catch (error) {
          if (current()) {
            patchById(
              answerId,
              failedAnswer('', error instanceof Error ? error.message : t('askUnknownError')),
            )
            restoreFollowUpRef.current()
            setBusy(false)
          }
          return
        } finally {
          window.removeEventListener('keydown', stopDraft)
          if (directAbortRef.current === controller) directAbortRef.current = null
        }
      }
    }
    if (quick) {
      const controller = new AbortController()
      directAbortRef.current = controller
      turnRef.current = answerId
      patchById(answerId, { quickText: true })
      const current = () => askSeqRef.current === seq && !controller.signal.aborted
      try {
        const result = await runQuickText(
          window.aiOffice,
          quick,
          instruction,
          controller.signal,
          (text) => {
            if (current()) patchById(answerId, { text, phase: 'responding' })
          },
          t('askUnknownError'),
          answerId,
          (usage) => {
            if (!current()) return
            runUsageRef.current = addTokenUsage(runUsageRef.current, usage)
            setSessionUsage((prev) => addTokenUsage(prev, usage))
            patchById(answerId, { usage: runUsageRef.current })
          },
        )
        if (!current()) return
        if (result.status !== 'complete') {
          patchById(
            answerId,
            failedAnswer(
              result.status === 'partial' ? result.text : '',
              result.error || t('askUnknownError'),
            ),
          )
          restoreFollowUpRef.current()
          setBusy(false)
          return
        }
        patchById(answerId, { text: result.text })
        finishLast()
        rewindLoop(currentPath().filter((m) => !m.unstored))
      } catch {
        if (!current()) return
        patchById(answerId, failedAnswer('', t('askUnknownError')))
        restoreFollowUpRef.current()
        setBusy(false)
      } finally {
        if (directAbortRef.current === controller) directAbortRef.current = null
      }
      return
    }
    try {
      const [text, images] = await Promise.all([
        withSkillBodies(instruction, skills),
        collectImages(files),
        connectionsRef.current?.refresh(),
      ])
      if (askSeqRef.current !== seq) return
      // an edit rewinds the model to the turns before the edited question, last,
      // so a Stop that landed while the question was being prepared leaves it alone
      if (branch) rewindLoop(branch.history)
      turnRef.current = answerId
      await loopRef.current!.run(text, images)
    } catch {
      finishLast()
    }
  }
  const askWithRef = useRef(askWith)
  askWithRef.current = askWith

  /** the model's history becomes `path`: what the reader sees is what the model remembers */
  const rewindLoop = (path: readonly AskMessage[]): void => {
    loopRef.current?.reset()
    loopRef.current?.restore(
      path.filter((m) => !m.streaming).map((m) => ({ role: m.role, text: m.text })),
    )
  }

  /**
   * Send an edited question as a new version beside the original: same
   * parent, a fresh answer under it. The original and everything after it
   * stay in the tree, one click away in the version switcher.
   */
  const submitEdit = (): void => {
    if (!editing || busy) return
    const text = editing.draft.trim()
    const original = threadRef.current.all.find((m) => m.id === editing.id)
    if (!text || !original) return
    setEditing(null)
    const path = currentPath()
    const keptBefore = docsKept
    setDocsKept(branchEditedDocuments(path, original.parentId))
    const at = path.findIndex((m) => m.id === original.id)
    /** not sent after all: the edit box opens again, or the composer takes the text when it cannot */
    const giveUp = (): void => {
      if (editingRef.current || !currentPath().some((m) => m.id === original.id)) {
        returnToComposer(text, original.skills ?? [], original.attachments ?? [])
        return
      }
      setDocsKept(keptBefore)
      setEditing({ id: original.id, draft: text })
    }
    // the edited question keeps the skills and files the original carried
    void askWith(text, original.skills ?? [], original.attachments ?? [], {
      parentId: original.parentId,
      history: at >= 0 ? path.slice(0, at) : [],
      giveUp,
    })
  }

  /** show another version of a question, with the newest branch that follows it */
  const switchVersion = (id: string): void => {
    if (busy) return
    setEditing(null)
    const target = threadRef.current.all.find((m) => m.id === id)
    if (target) setDocsKept(branchEditedDocuments(currentPath(), target.parentId))
    const leafId = leafForVersion(threadRef.current.all, id)
    setThread((prev) => ({ ...prev, leafId }))
    rewindLoop(currentPath())
    storeLeaf(leafId)
  }

  const onEditKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      setEditing(null)
      return
    }
    if (event.key === 'Enter' && !event.shiftKey && !imeEnter.isImeConfirm(event.nativeEvent)) {
      event.preventDefault()
      submitEdit()
    }
  }

  /** a typed name for a conversation; an empty one goes back to the automatic name */
  const commitRename = async (): Promise<void> => {
    const current = renamingRef.current
    if (!current) return
    setRenaming(null)
    await renameThread(current.chatId, current.draft)
  }

  const renameThread = async (chatId: string, draft: string): Promise<void> => {
    // a conversation with nothing stored keeps the name until its first question stores it
    if (!threads.some((entry) => entry.chatId === chatId)) {
      setPendingTitles(withPendingTitle(pendingTitlesRef.current, chatId, draft))
      // its first question may be stored already and just not listed yet
      if (window.projectApi) void refreshThreads(window.projectApi)
      return
    }
    const api = window.projectApi
    if (!api?.setChatState) return
    try {
      const ids = await api.resolveChat({ filePath: null, tempChatId: CHAT_ID })
      await api.setChatState({
        projectId: ids.projectId,
        chatId,
        patch: { title: cleanThreadTitle(draft) || null },
      })
      await refreshThreads(api)
    } catch {
      // the old name stays listed, which is what happened
    }
  }

  const openChatFile = (path: string, page?: number): void => {
    if (!homeRef.current || !appForPath(path)) return onOpenPath(path, page)
    void window.aiOffice
      .openPath(path, activeChat, page ? { page } : undefined)
      .then(() => homePropsRef.current?.onDocumentsOpened?.())
      .catch(() => undefined)
  }
  const fileNav = createFileNav(openChatFile)

  const hasFiles = (e: React.DragEvent): boolean => {
    const types = e.dataTransfer.types
    return types.includes('Files') || types.includes(INTERNAL_PATHS_MIME)
  }
  // files dropped on the panel attach to the question; stopPropagation keeps
  // them from Home's drop-to-open bridge and its full-window overlay. Rows
  // dragged from the Folders sidebar or Recent carry their paths instead of
  // files, and Home starts that drag as a move, so it is accepted as one.
  const dropProps = {
    onDragEnter: (e: React.DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      e.stopPropagation()
      setDragOver(true)
    },
    onDragOver: (e: React.DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      e.stopPropagation()
      e.dataTransfer.dropEffect = e.dataTransfer.types.includes('Files') ? 'copy' : 'move'
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!hasFiles(e)) return
      e.stopPropagation()
      if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
      setDragOver(false)
    },
    onDrop: (e: React.DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      e.stopPropagation()
      setDragOver(false)
      const internal = parseDroppedInternalPaths(e.dataTransfer.getData(INTERNAL_PATHS_MIME))
      const files = Array.from(e.dataTransfer.files)
      if (files.length > 0) void addDroppedFiles(files)
      if (internal.length > 0) void addDroppedPaths(internal)
    },
  }

  // Home's chat with nothing said yet: the greeting, the composer and the
  // Featured strip take the middle of the panel instead of an empty thread
  // in the chat column an empty thread is just the composer, without Home's greeting
  const homeEmpty = home !== undefined && showsHomeStart(true, messages.length, column, chatView)
  // signing in to Onyou AI answers the card even before the AI settings name it
  const homeNotice =
    needsAi && !onyou?.signedIn ? (
      onyou ? (
        // with Onyou AI the reply area asks once which AI should answer
        <OnyouChooseAiCard
          lang={lang}
          freeCredits={20}
          onSignIn={onyouDialogs.openSignIn}
          onConnectOwn={() => home?.onSetUpAi()}
        />
      ) : (
        <div className="ai-setup chat-home-notice" role="status" ref={revealSetup}>
          <span className="ai-setup-text">{homeText.needsAi}</span>
          <span className="ai-setup-actions">
            <button type="button" className="ai-setup-primary" onClick={home?.onSetUpAi}>
              {(AI_SETUP_STRINGS[lang] ?? AI_SETUP_STRINGS.en).setUp}
            </button>
          </span>
        </div>
      )
    ) : onyouConsent ? (
      <OnyouConsentCard
        lang={lang}
        processors={onyouConsent.notice.processors}
        busy={onyouConsent.state === 'busy'}
        failed={onyouConsent.state === 'failed'}
        onAgree={() => void agreeConsent()}
        onCancel={() => {
          setOnyouConsent(null)
          onyouConsent.giveUp?.()
        }}
      />
    ) : onyou && onyouEstimate ? (
      <OnyouEstimateCard
        lang={lang}
        estimate={onyouEstimate.view}
        onRun={() => runEstimated()}
        onUseTier={(tier) => runEstimated(tier)}
        onAddCredits={onyouDialogs.openPlans}
      />
    ) : null
  const composer = (
    <div
      className="kb-ask-input-wrap"
      onKeyDownCapture={onMentionKeyDown}
      onCompositionStart={imeEnter.handleCompositionStart}
      onCompositionEnd={imeEnter.handleCompositionEnd}
    >
      <SlashSkillMenu lang={lang} menu={slashMenu} onPick={pickSlash} />
      {mention &&
        !mentionDismissed &&
        (mentionFiles.length > 0 ? (
          <div className="kb-ask-mention" role="listbox" aria-label={t('askMentionTitle')}>
            {mentionFiles.slice(0, MENTION_LIST_CAP).map((file, index) => (
              <button
                key={file.path}
                type="button"
                role="option"
                aria-selected={index === mentionIndex}
                className={
                  index === mentionIndex ? 'kb-ask-mention-row active' : 'kb-ask-mention-row'
                }
                title={file.path}
                ref={
                  index === mentionIndex
                    ? (el) => el?.scrollIntoView({ block: 'nearest' })
                    : undefined
                }
                onMouseDown={(event) => {
                  event.preventDefault()
                  pickMention(file)
                }}
              >
                <FileBadge ext={file.ext} size={14} />
                <span className="kb-ask-mention-name">{file.name}</span>
                {file.folder && <span className="kb-ask-mention-folder">{file.folder}</span>}
              </button>
            ))}
          </div>
        ) : (
          <div className="kb-ask-mention kb-ask-mention-none" role="status">
            {t('askMentionEmpty')}
          </div>
        ))}
      <AiComposer
        lang={lang}
        dictationShortcut
        value={draft}
        textareaRef={composerRef}
        busy={busy}
        placeholder={home ? homeText.placeholder : t('askPlaceholder')}
        hintIdle={t('askHintIdle')}
        hintBusy={t('askHintBusy')}
        sendLabel={t('askSend')}
        stopLabel={t('askStop')}
        ariaLabel={home ? homeText.placeholder : t('askPlaceholder')}
        iconOnly
        sendIconEnabled={<img src={sendEnterOn} alt="" aria-hidden />}
        sendIconDisabled={<img src={sendEnterOff} alt="" aria-hidden />}
        stopIcon={<img src={sendStop} alt="" aria-hidden />}
        queueStrip={
          queuedFollowUp && (
            <div className="kb-ask-queued" role="status">
              <span className="kb-ask-queued-tag">{chatText.queuedNext}</span>
              <span className="kb-ask-queued-text" title={queuedFollowUp.text}>
                {queuedFollowUp.text}
              </span>
              <button
                type="button"
                className="kb-ask-queued-remove"
                aria-label={AI_QUEUE_LABELS[lang].removeTitle}
                title={AI_QUEUE_LABELS[lang].removeTitle}
                onClick={() => msgQueue.remove(queuedFollowUp.id)}
              >
                ×
              </button>
            </div>
          )
        }
        onQueue={enqueueDraft}
        queuePlaceholder={AI_QUEUE_LABELS[lang].queuePlaceholder}
        header={
          <>
            <AskAttachments
              items={attachments}
              onRemove={removeAttachment}
              removeLabel={t('askRemoveAttachment')}
            />
            <AiSkillChips lang={lang} names={attachedSkills} onRemove={toggleSkill} />
          </>
        }
        footerStart={
          <>
            <AiModelPicker
              bridge={modelBridge}
              lang={lang}
              onyou={onyouPicker}
              extraOption={
                home && !column && quickModel ? (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={quickEnabledFor === quickModel}
                    className="ai-model-item kb-quick-toggle"
                    disabled={busy}
                    title={
                      lang === 'ko'
                        ? '요약: 또는 번역: 뒤에 붙인 본문만 이번 세션에서 Gemini 2.5 Flash Lite로 보냅니다.'
                        : 'For this session, send only text pasted after Summarize: or Translate: to Gemini 2.5 Flash Lite.'
                    }
                    onClick={() =>
                      setQuickEnabledFor((current) =>
                        current === quickModel ? undefined : quickModel,
                      )
                    }
                  >
                    <span className="ai-model-item-text">
                      {lang === 'ko'
                        ? '요약·번역 · Gemini 2.5 Flash Lite'
                        : 'Quick text · Gemini 2.5 Flash Lite'}
                    </span>
                    <span className="kb-quick-track" aria-hidden="true" />
                  </button>
                ) : null
              }
            />
            <ChatPermissionPill lang={lang} mode={permissionMode} onChange={setPermissionMode} />
            <AiProjectChip lang={lang} />
            {onyou && onyouMeterVisible(onyou) && (
              <OnyouUsageButton
                lang={lang}
                balanceUnits={onyou.balanceUnits}
                loadSettings={onyou.loadSettings}
                onAddCredits={onyouDialogs.openPlans}
                onOpenBilling={onyou.openPortal}
              />
            )}
            {SHOW_TOKEN_USAGE && sessionUsage && (
              <AiUsageChip usage={sessionUsage} session lang={lang} />
            )}
            <AiSkillsMenu
              lang={lang}
              listSkills={listSkillsForMenu}
              selected={attachedSkills}
              onToggle={toggleSkill}
              onAddFile={() =>
                void window.aiOffice
                  .pickAttachments()
                  .then(mergeAttachments)
                  .catch(() => {})
              }
              onManage={() => void window.aiOffice.openSkillsSettings?.().catch(() => {})}
            />
          </>
        }
        onChange={setDraft}
        onPasteFiles={(files) => void addDroppedFiles(files)}
        // the voice menu's "Onyou credits" choice signs in here; absent while Onyou is off
        onVoiceSignIn={onyou ? onyouDialogs.openSignIn : undefined}
        onSend={() => void ask()}
        onStop={stop}
      />
    </div>
  )

  return (
    <div
      className={`kb-ask${home ? ' kb-ask-is-home' : ''}${column ? ' kb-ask-in-column' : ''}${dragOver ? ' kb-ask-dragover' : ''}`}
      {...dropProps}
      onKeyDown={onPanelKeyDown}
    >
      {pendingSwitch && (
        <ConfirmDialog
          portalTarget={column ? chatHostElement() : undefined}
          title={switchText.title}
          body={switchText.body}
          confirmLabel={switchText.confirm}
          cancelLabel={switchText.cancel}
          onConfirm={() => {
            const go = pendingSwitch
            setPendingSwitch(null)
            go()
          }}
          onCancel={() => setPendingSwitch(null)}
        />
      )}
      {dragOver && (
        <div className="kb-ask-drop" aria-hidden="true">
          {t('askDropFiles')}
        </div>
      )}
      {corpusCount !== null && corpusCount > 0 && (
        <>
          <div className="kb-ask-headbar">
            <b>{t('askTitle')}</b>
            <span>{t('askCorpusCount', { n: String(corpusCount) })}</span>
            <button
              type="button"
              className="kb-ask-corpus-toggle"
              aria-expanded={corpusOpen}
              aria-controls="kb-ask-corpus"
              onClick={() => setCorpusOpen((open) => !open)}
            >
              <IconChevron open={corpusOpen} />
              {corpusOpen ? t('askCorpusHide') : t('askCorpusShow')}
            </button>
          </div>
          {corpusOpen && (
            <KbCorpusList files={corpusFiles} onOpenPath={onOpenPath} label={t('askCorpusList')} />
          )}
        </>
      )}
      {/* Home and the document column own their own conversation selectors. */}
      {home === undefined && threads.length > 0 && (
        <div className="kb-ask-threads" role="tablist" aria-label={t('askThreadsTitle')}>
          {threads.map((thread) => (
            <div
              key={thread.chatId}
              className={`kb-ask-thread-chip${thread.chatId === activeChat ? ' active' : ''}`}
            >
              {renaming?.chatId === thread.chatId ? (
                <input
                  className="kb-ask-thread-rename"
                  aria-label={chatText.threadNameInput}
                  value={renaming.draft}
                  maxLength={120}
                  autoFocus
                  onFocus={(event) => event.currentTarget.select()}
                  onChange={(event) =>
                    setRenaming({ chatId: thread.chatId, draft: event.target.value })
                  }
                  onCompositionStart={imeEnter.handleCompositionStart}
                  onCompositionEnd={imeEnter.handleCompositionEnd}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      event.preventDefault()
                      event.stopPropagation()
                      setRenaming(null)
                    } else if (event.key === 'Enter' && !imeEnter.isImeConfirm(event.nativeEvent)) {
                      event.preventDefault()
                      void commitRename()
                    }
                  }}
                  onBlur={() => void commitRename()}
                />
              ) : (
                <button
                  type="button"
                  role="tab"
                  aria-selected={thread.chatId === activeChat}
                  title={thread.label}
                  onClick={() => guardSwitch(thread.chatId, () => openThread(thread.chatId))}
                  onDoubleClick={() =>
                    setRenaming({ chatId: thread.chatId, draft: thread.title ?? thread.label })
                  }
                  onKeyDown={(event) => {
                    if (event.key !== 'F2') return
                    event.preventDefault()
                    setRenaming({ chatId: thread.chatId, draft: thread.title ?? thread.label })
                  }}
                >
                  {thread.label}
                </button>
              )}
              <button
                type="button"
                className="kb-ask-thread-ren"
                aria-label={chatText.threadRenameLabel.replace('{label}', thread.label)}
                title={chatText.threadRename}
                onClick={() =>
                  setRenaming({ chatId: thread.chatId, draft: thread.title ?? thread.label })
                }
              >
                <IconPencil />
              </button>
              <button
                type="button"
                className="kb-ask-thread-del"
                aria-label={t('askThreadDelete', { label: thread.label })}
                onClick={() => void removeThread(thread.chatId, thread.label)}
              >
                ×
              </button>
            </div>
          ))}
          <button
            type="button"
            className="kb-ask-thread-new"
            aria-label={t('askThreadNew')}
            title={t('askThreadNew')}
            onClick={() => guardSwitch(null, () => startThread())}
          >
            +
          </button>
        </div>
      )}
      <div className="kb-ask-thread" ref={scrollRef} onScroll={onThreadScroll}>
        {!home && messages.length === 0 && corpusCount === 0 && (
          <div className="kb-ask-hero">
            <div className="kb-ask-hero-icon" aria-hidden="true">
              <IconBookOpen />
            </div>
            <h3>{t('askTitle')}</h3>
            <p>{t('askHeroTagline')}</p>
            <div className="kb-ask-steps">
              <div className="kb-ask-step">
                <span className="kb-ask-step-num">1</span>
                <div>
                  <b>{t('askStep1Title')}</b>
                  <span>{t('askStep1Desc')}</span>
                </div>
              </div>
              <div className="kb-ask-step">
                <span className="kb-ask-step-num">2</span>
                <div>
                  <b>{t('askStep2Title')}</b>
                  <span>{t('askStep2Desc')}</span>
                </div>
              </div>
              <div className="kb-ask-step">
                <span className="kb-ask-step-num">3</span>
                <div>
                  <b>{t('askStep3Title')}</b>
                  <span>{t('askStep3Desc')}</span>
                </div>
              </div>
            </div>
            <button className="kb-ask-cta" type="button" onClick={onGoToRecents}>
              <IconStar />
              {t('askCtaRecents')}
            </button>
          </div>
        )}
        {!home && messages.length === 0 && corpusCount !== null && corpusCount > 0 && (
          <p className="kb-ask-hint">{t('askIntro')}</p>
        )}
        {homeEmpty && (
          <>
            {/* the greeting and composer fill the first screen, centred like a
                fresh chat; Featured waits below, one scroll away */}
            <div className="kb-ask-home">
              {home.hero}
              {composer}
              {home.quickCreate}
              {home.suggestions && home.suggestions.length > 0 && (
                <div className="home-suggestions">
                  {home.suggestions.map((sug) => (
                    <button
                      key={sug.label}
                      type="button"
                      className="home-suggestion"
                      onClick={() => {
                        setDraft(sug.prompt)
                        requestAnimationFrame(() => {
                          const box =
                            document.querySelector<HTMLTextAreaElement>('.kb-ask-home textarea')
                          box?.focus()
                          box?.setSelectionRange(sug.prompt.length, sug.prompt.length)
                        })
                      }}
                    >
                      <FileBadge ext={sug.ext} size={16} />
                      {sug.label}
                    </button>
                  ))}
                </div>
              )}
              {onyou && homeNotice ? (
                homeNotice
              ) : (
                <AiSetupBanner
                  onSetUp={home.onSetUpAi}
                  fallback={homeNotice}
                  onDismiss={() => setNeedsAi(false)}
                />
              )}
            </div>
            {home.below && <div className="kb-ask-home-below">{home.below}</div>}
          </>
        )}
        {messages.map((m) => (
          <div
            key={m.id}
            className={`kb-ask-msg kb-ask-${m.role}${m.isError ? (m.failure ? ' kb-ask-failed' : ' kb-ask-error') : ''}`}
          >
            {m.compacted && (
              <div className="kb-ask-compacted" role="note">
                {chatText.compacted}
              </div>
            )}
            {m.quickText && <div className="kb-file-stage">Gemini 2.5 Flash Lite</div>}
            {m.role === 'user' && m.attachments && <AskAttachments items={m.attachments} />}
            {m.role === 'user' && m.skills && <AiSkillChips lang={lang} names={m.skills} />}
            {m.role === 'assistant' && !showFileTimer(m) && (
              <WorkSteps
                notes={m.toolNotes}
                phase={m.phase}
                startedAt={m.startedAt}
                finishedAt={m.finishedAt}
                running={!!m.streaming}
                failed={!!m.isError}
                text={chatText}
                icon={toolNoteIcon}
              />
            )}
            {m.role === 'assistant' && m.artifacts.length > 0 && (
              <div className="kb-ask-card" role="list">
                {m.artifacts.map((a) => (
                  <div
                    key={a.callId}
                    className={`kb-ask-card-row kb-ask-card-${a.status}`}
                    role="listitem"
                  >
                    {a.status === 'done' && a.path ? (
                      <button
                        type="button"
                        className="kb-ask-card-name"
                        onClick={() => openChatFile(a.path!)}
                      >
                        <IconFileText />
                        {a.name}
                      </button>
                    ) : (
                      <span className="kb-ask-card-name">
                        <IconFileText />
                        {a.name}
                      </span>
                    )}
                    {a.status === 'building' && (
                      <span className="kb-ask-card-status">{t('askArtifactBuilding')}…</span>
                    )}
                    {a.status === 'failed' && (
                      <>
                        <span className="kb-ask-card-status kb-ask-card-error" title={a.error}>
                          {t('askArtifactFailed')}
                        </span>
                        <button
                          type="button"
                          className="kb-ask-action"
                          disabled={busy}
                          onClick={() => void askWith(retryInstruction(a))}
                        >
                          {t('askArtifactRetry')}
                        </button>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
            {m.role === 'user' && editing?.id === m.id ? (
              <div className="kb-ask-edit">
                <textarea
                  className="kb-ask-edit-input"
                  aria-label={chatText.editMessage}
                  value={editing.draft}
                  autoFocus
                  rows={Math.min(8, Math.max(2, editing.draft.split('\n').length))}
                  onChange={(event) => setEditing({ id: m.id, draft: event.target.value })}
                  onKeyDown={onEditKeyDown}
                  onCompositionStart={imeEnter.handleCompositionStart}
                  onCompositionEnd={imeEnter.handleCompositionEnd}
                />
                <div className="kb-ask-edit-bar">
                  <span className="kb-ask-edit-hint">{chatText.editHint}</span>
                  <button type="button" className="kb-ask-action" onClick={() => setEditing(null)}>
                    {chatText.editCancel}
                  </button>
                  <button
                    type="button"
                    className="kb-ask-action kb-ask-edit-send"
                    disabled={busy || !editing.draft.trim()}
                    onClick={submitEdit}
                  >
                    {chatText.editSend}
                  </button>
                </div>
              </div>
            ) : m.text ? (
              m.role === 'assistant' ? (
                <StreamingAnswer
                  text={m.text}
                  navs={[fileNav]}
                  rich={RICH_MARKDOWN}
                  streaming={!!m.streaming}
                  lang={lang}
                />
              ) : (
                m.text
              )
            ) : m.streaming && m.phase === undefined ? (
              <AiTypingIndicator label={t('askHintBusy')} />
            ) : null}
            {m.role === 'assistant' && m.isError && m.failure && (
              <p className="kb-ask-failure" role="alert">
                {m.failure}
              </p>
            )}
            {m.fileStages && (m.filesStopped || busy) && (
              <div className="kb-file-retry kb-file-stages" role="status">
                {!!m.fileStages.length &&
                  !m.filesStopped &&
                  m.fileStages.some((stage) => stage.changed === undefined) && (
                    <span className="kb-file-progress">
                      <span className="kb-ask-steps-pulse" aria-hidden="true" />
                      {homeText.toolWork}
                      {showFileTimer(m) && <WorkElapsed startedAt={m.startedAt} />}
                    </span>
                  )}
                {m.filesStopped && m.text !== agentPanelStrings(lang).stopped && (
                  <span>{agentPanelStrings(lang).stopped}</span>
                )}
                {m.fileStages.length
                  ? m.fileStages.map(({ id, kind, title, changed }) => (
                      <span key={id} className="kb-file-stage" title={title}>
                        <FileBadge ext={kind} size={14} />
                        <span>{title || kind.toUpperCase()}</span>
                        {changed === undefined
                          ? m.filesStopped
                            ? '⏸︎'
                            : null
                          : changed
                            ? '✓'
                            : '!'}
                      </span>
                    ))
                  : m.filesStopped
                    ? null
                    : lang === 'ko'
                      ? '파일 준비 중…'
                      : 'Preparing files…'}
              </div>
            )}
            {m.retriedTitles?.map((title, index) => (
              <div key={index} className="kb-file-retry" role="status">
                <span title={title}>✓ {title}</span>
              </div>
            ))}
            {m === messages.at(-1) &&
              !m.streaming &&
              m.fileRetries?.map((retry, index) => (
                <div className="kb-file-retry" key={index}>
                  <FileBadge
                    ext={
                      retry.type === 'open'
                        ? retry.item.kind
                        : (retry.title.split('.').pop()?.toLowerCase() ?? '')
                    }
                    size={18}
                  />
                  <span title={retry.title}>{retry.title}</span>
                  <button
                    type="button"
                    className="kb-ask-action"
                    disabled={
                      permissionMode === 'plan' ||
                      !canRetry({ busy, preparing, queued: queuedFollowUp !== undefined })
                    }
                    aria-label={t('askArtifactRetry') + ' · ' + retry.title}
                    onClick={() => void retryFile(m.id, retry)}
                  >
                    {retryingFile === retry ? t('askHintBusy') : t('askArtifactRetry')}
                  </button>
                </div>
              ))}
            {m.role === 'assistant' && !m.streaming && (m.text || m.isError) && (
              <div className={`kb-ask-reply-tools${m === messages.at(-1) ? ' latest' : ''}`}>
                {m.toolNotes.length === 0 && m.finishedAt !== undefined && (
                  <WorkElapsed startedAt={m.startedAt} finishedAt={m.finishedAt} />
                )}
                {m.text && (!m.isError || m.failure) && (
                  <button
                    type="button"
                    className="kb-ask-reply-btn"
                    aria-label={chatText.copyReply}
                    title={chatText.copyReply}
                    onClick={() => copyAnswer(m)}
                  >
                    {copiedId === m.id ? <IconCheck /> : <IconCopy />}
                    {copiedId === m.id && (
                      <span className="kb-ask-reply-copied" role="status">
                        {chatText.copied}
                      </span>
                    )}
                  </button>
                )}
                {m.parentId !== null && !m.fileRetries && !m.touchedDocuments && (
                  <button
                    type="button"
                    className="kb-ask-reply-btn"
                    aria-label={t('askArtifactRetry')}
                    title={t('askArtifactRetry')}
                    disabled={!canRetry({ busy, preparing, queued: queuedFollowUp !== undefined })}
                    onClick={() => retryAnswer(m)}
                  >
                    <IconRetry />
                  </button>
                )}
              </div>
            )}
            {m.role === 'user' && editing?.id !== m.id && (
              <div className="kb-ask-user-tools">
                <VersionSwitcher
                  versions={messageVersions(thread.all, m.id)}
                  disabled={busy}
                  label={chatText.versions}
                  prevLabel={chatText.versionPrev}
                  nextLabel={chatText.versionNext}
                  onSelect={switchVersion}
                />
                <button
                  type="button"
                  className="kb-ask-edit-btn"
                  aria-label={chatText.editMessage}
                  title={chatText.editMessage}
                  disabled={busy}
                  onClick={() => setEditing({ id: m.id, draft: m.text })}
                >
                  <IconPencil />
                </button>
              </div>
            )}
            {/* an Onyou AI receipt is the turn's only readout */}
            {SHOW_TOKEN_USAGE && m.role === 'assistant' && m.usage && !onyou?.receipts[m.id] && (
              <div className="ai-message-usage">
                <AiUsageChip usage={m.usage} lang={lang} />
              </div>
            )}
            {m.role === 'assistant' &&
              onyou?.stopped[m.id]
                ?.filter((doc) => !retriedDocs.has(m.id + '\n' + doc.name))
                .map((doc) => (
                  <OnyouStoppedDocCard
                    key={doc.name}
                    lang={lang}
                    doc={doc}
                    onAddCredits={onyouDialogs.openPlans}
                    onRetry={() => retryStoppedDoc(m.id, doc)}
                  />
                ))}
            {m.role === 'assistant' &&
              m.text &&
              !m.streaming &&
              !m.isError &&
              !touchedDocuments(m) &&
              // the follow-up says "your previous answer": only the latest one
              m === messages.at(-1) &&
              offersDocumentActions(m.text) &&
              (home && m.text.length <= 7800 ? (
                <AnswerFiles
                  key={m.id}
                  lang={lang}
                  text={m.text}
                  disabled={busy || permissionMode === 'plan'}
                  onCreate={(items) => void createAnswerFiles(m.id, items)}
                  surfaceId={m.id}
                />
              ) : (
                <div className="kb-ask-actions">
                  {/* a follow-up in this conversation: the chat makes the
                      document and opens it like any other request */}
                  {DOCUMENT_ACTION_KINDS.map((kind) => {
                    const action = documentActionFor(lang, kind)
                    return (
                      <button
                        key={kind}
                        type="button"
                        className="kb-ask-action"
                        disabled={busy}
                        onClick={() => void askWith(action.prompt)}
                      >
                        <FileBadge ext={kind} size={14} />
                        {action.label}
                      </button>
                    )
                  })}
                </div>
              ))}
          </div>
        ))}
        {home && !column && reopenNote?.chatId === activeChat && (
          <div className="kb-ask-chat-docs" role="status">
            {reopenNote.others.length > 0 && (
              <p>
                {chatText.otherDocuments}{' '}
                {reopenNote.others.map((path, index) => (
                  <span key={path}>
                    {index > 0 && ', '}
                    <button
                      type="button"
                      className="kb-ask-chat-doc"
                      title={documentName(path)}
                      onClick={() => openChatFile(path)}
                    >
                      {documentName(path)}
                    </button>
                  </span>
                ))}
              </p>
            )}
            {reopenNote.missing.map((path) => (
              <p key={path}>{chatText.missingDocument.replace('{name}', documentName(path))}</p>
            ))}
          </div>
        )}
        {pendingApproval && (
          <ChatApprovalCard lang={lang} request={pendingApproval} onAnswer={approvals.answer} />
        )}
        {awayFromBottom && messages.length > 0 && (
          <div className="kb-ask-jump-wrap">
            <button
              type="button"
              className="kb-ask-jump"
              aria-label={chatText.jumpToBottom}
              onClick={jumpToBottom}
            >
              <IconArrowDown />
              {chatText.jumpToBottom}
            </button>
          </div>
        )}
      </div>
      {home && !homeEmpty && (
        <ChatReview
          key={activeChat}
          chat={activeChat}
          edited={editedTabs}
          busy={busy}
          onOpened={() => home.onDocumentsOpened?.()}
        />
      )}
      {onyou?.creditsAdded && onyou.balanceUnits !== null && messages.length > 0 && (
        <OnyouCreditsAddedNote
          lang={lang}
          addedUnits={onyou.creditsAdded.addedUnits}
          balanceUnits={onyou.balanceUnits}
        />
      )}
      {docsKept && messages.length > 0 && (
        <p className="kb-ask-nosave" role="status">
          <IconInfo />
          {chatText.docsKept}
        </p>
      )}
      {!home && messages.length > 0 && (
        <p className="kb-ask-nosave">
          <IconInfo />
          {t('askNoSave')}
        </p>
      )}
      {gskEmail === null && provider === 'genspark' && (
        <p className="kb-ask-login">{t('askNeedsLogin')}</p>
      )}
      {attachNotice && (
        <p className="kb-ask-notice" role="status">
          {attachNotice}
        </p>
      )}
      {!homeEmpty && corpusCount !== null && corpusCount > 0 && (
        <p
          className="kb-ask-mention-hint"
          style={draft === '' ? undefined : { visibility: 'hidden' }}
        >
          {t('askMentionHint')}
        </p>
      )}
      {!homeEmpty && homeNotice}
      {!homeEmpty && composer}
      {onyouDialogs.dialogs}
    </div>
  )
}

/**
 * `‹ 2 / 3 ›` under a question that was edited: moves between its versions.
 * Renders nothing for a question with one version.
 */
export function VersionSwitcher({
  versions,
  disabled,
  label,
  prevLabel,
  nextLabel,
  onSelect,
}: {
  versions: MessageVersions
  disabled: boolean
  label: string
  prevLabel: string
  nextLabel: string
  onSelect: (id: string) => void
}): React.JSX.Element | null {
  const { ids, index } = versions
  if (ids.length <= 1) return null
  return (
    <div className="kb-ask-versions" role="group" aria-label={label}>
      <button
        type="button"
        aria-label={prevLabel}
        title={prevLabel}
        disabled={disabled || index <= 0}
        onClick={() => onSelect(ids[index - 1]!)}
      >
        <IconStep dir="prev" />
      </button>
      <span className="kb-ask-versions-count" aria-live="polite">
        {index + 1} / {ids.length}
      </span>
      <button
        type="button"
        aria-label={nextLabel}
        title={nextLabel}
        disabled={disabled || index >= ids.length - 1}
        onClick={() => onSelect(ids[index + 1]!)}
      >
        <IconStep dir="next" />
      </button>
    </div>
  )
}

function IconStep({ dir }: { dir: 'prev' | 'next' }): React.JSX.Element {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={dir === 'prev' ? 'm15 6-6 6 6 6' : 'm9 6 6 6-6 6'} />
    </svg>
  )
}

/** where Escape belongs to what has focus, not to the running answer */
const ESCAPE_OWNERS = [
  '[role="dialog"]',
  '[role="alertdialog"]',
  '[role="menu"]',
  '[role="listbox"]',
  '[aria-expanded="true"]',
  '.ai-input-footer',
  'input',
  'select',
  'textarea',
  '[contenteditable="true"]',
].join(', ')

/** a tool step's icon on the work-steps line */
function toolNoteIcon(note: ToolNote): React.JSX.Element {
  if (note.kind === 'search') return <IconSearch />
  if (
    note.kind === 'create' ||
    note.kind === 'cli' ||
    note.kind === 'open' ||
    note.kind === 'rename'
  )
    return <IconFilePlus />
  return <IconFileText />
}

function ReplyIcon({ children }: { children: ReactNode }): React.JSX.Element {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

function IconCopy(): React.JSX.Element {
  return (
    <ReplyIcon>
      <rect x="9" y="9" width="12" height="12" rx="2" />
      <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
    </ReplyIcon>
  )
}

function IconCheck(): React.JSX.Element {
  return (
    <ReplyIcon>
      <path d="M20 6 9 17l-5-5" />
    </ReplyIcon>
  )
}

function IconRetry(): React.JSX.Element {
  return (
    <ReplyIcon>
      <path d="M3 12a9 9 0 0 1 15.5-6.2L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-15.5 6.2L3 16" />
      <path d="M3 21v-5h5" />
    </ReplyIcon>
  )
}

function IconArrowDown(): React.JSX.Element {
  return (
    <ReplyIcon>
      <path d="M12 5v14" />
      <path d="m19 12-7 7-7-7" />
    </ReplyIcon>
  )
}

function IconPencil(): React.JSX.Element {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
    </svg>
  )
}

/** open book for the empty-corpus hero (inline, like every Home icon) */
function IconBookOpen(): React.JSX.Element {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 6.8C10.2 5.4 7.9 4.7 5.5 4.7c-.4 0-.8 0-1.2.1v12.9c.4-.1.8-.1 1.2-.1 2.4 0 4.7.7 6.5 2.1 1.8-1.4 4.1-2.1 6.5-2.1.4 0 .8 0 1.2.1V4.8c-.4-.1-.8-.1-1.2-.1-2.4 0-4.7.7-6.5 2.1z" />
      <path d="M12 6.8v12.9" />
    </svg>
  )
}

function IconStar(): React.JSX.Element {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3.6l2.6 5.2 5.8.9-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.6 9.7l5.8-.9z" />
    </svg>
  )
}

/**
 * The starred files the knowledge-base answer can draw from: the list behind
 * the header's count. Each row opens the file the way a citation does; the
 * list is deliberately a plain exported component so it can be tested without
 * mounting the whole panel.
 */
export function KbCorpusList({
  files,
  onOpenPath,
  label,
}: {
  files: readonly KbFileInfo[]
  onOpenPath: (path: string, page?: number) => void
  label: string
}): React.JSX.Element {
  return (
    <div id="kb-ask-corpus" className="kb-ask-corpus" role="list" aria-label={label}>
      {files.map((file) => (
        <div key={file.path} role="listitem" className="kb-ask-corpus-item">
          <button
            type="button"
            className="kb-ask-corpus-row"
            title={file.path}
            onClick={() => onOpenPath(file.path)}
          >
            <FileBadge ext={file.ext} size={16} />
            <span className="kb-ask-corpus-name">{file.name}</span>
            {file.folder && <span className="kb-ask-corpus-folder">{file.folder}</span>}
            <span className="kb-ask-corpus-size">{formatKbSize(file.sizeBytes)}</span>
          </button>
        </div>
      ))}
    </div>
  )
}

/** the disclosure chevron on the corpus toggle */
function IconChevron({ open }: { open: boolean }): React.JSX.Element {
  return (
    <svg
      className={open ? 'kb-ask-corpus-chevron open' : 'kb-ask-corpus-chevron'}
      width="10"
      height="10"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

export interface MentionToken {
  /** index of the '@' in the draft */
  start: number
  /** the text typed after it (may be empty) */
  query: string
}

/**
 * The @ token open at the end of the draft, if any: '@' at the start or after
 * whitespace with no whitespace after it, so '@lease' matches and 'a@b' does
 * not. Only the tail matters: the token is whatever the reader is typing now.
 */
export function mentionToken(value: string): MentionToken | null {
  const match = /(^|\s)@([^\s@]*)$/.exec(value)
  if (!match) return null
  return { start: value.length - match[2]!.length - 1, query: match[2]! }
}

/** Corpus files matching the typed mention: name, folder or extension; blank lists all. */
export function matchMentionFiles(files: readonly KbFileInfo[], query: string): KbFileInfo[] {
  const q = query.trim().toLowerCase()
  if (q === '') return [...files]
  return files.filter(
    (file) =>
      file.name.toLowerCase().includes(q) ||
      file.folder.toLowerCase().includes(q) ||
      file.ext.toLowerCase() === q,
  )
}

/** Drop the open token (and its '@') from the draft. */
export function removeMentionToken(value: string, start: number): string {
  return value.slice(0, Math.max(0, start))
}

/** Move the highlighted row in the @ list, wrapping at both ends. */
export function nextMentionIndex(index: number, step: number, length: number): number {
  if (length <= 0) return 0
  return (((index + step) % length) + length) % length
}

/** Rendered rows of the @ list; the corpus can be bigger than the popup. */
export const MENTION_LIST_CAP = 50

export type MentionKeyAction =
  { action: 'pick' } | { action: 'move'; step: 1 | -1 } | { action: 'dismiss' } | { action: 'none' }

/**
 * One keydown against the open @ list, decided before the composer sees it.
 *
 * An IME confirmation (the event's isComposing, the legacy 229 keyCode, or the
 * guard's composition flag) belongs to the candidate window, never to the
 * list — Enter or Escape during composition must leave the token alone.
 * Escape closes the list and keeps the typed text. Enter picks only once the
 * reader has moved into the list with the arrow keys; a bare Enter (and
 * Shift+Enter always) belongs to the composer even when a trailing token
 * matches a corpus file — otherwise "what did we send to @acme" could never
 * be sent with a folder named acme. Tab is an explicit pick anywhere.
 */
export function mentionKeyAction(input: {
  key: string
  shiftKey: boolean
  isImeConfirm: boolean
  listOpen: boolean
  listLength: number
  navigated: boolean
}): MentionKeyAction {
  if (!input.listOpen || input.isImeConfirm) return { action: 'none' }
  if (input.key === 'Escape') return { action: 'dismiss' }
  if (input.listLength === 0) return { action: 'none' }
  if (input.key === 'ArrowDown') return { action: 'move', step: 1 }
  if (input.key === 'ArrowUp') return { action: 'move', step: -1 }
  if (input.key === 'Tab' || (input.key === 'Enter' && !input.shiftKey && input.navigated))
    return { action: 'pick' }
  return { action: 'none' }
}

function IconInfo(): React.JSX.Element {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8.2v.01M12 11.5V16" />
    </svg>
  )
}

function IconSearch(): React.JSX.Element {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.8-3.8" />
    </svg>
  )
}

function IconFilePlus(): React.JSX.Element {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="12" y1="18" x2="12" y2="12" />
      <line x1="9" y1="15" x2="15" y2="15" />
    </svg>
  )
}

function IconFileText(): React.JSX.Element {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h6" />
    </svg>
  )
}
