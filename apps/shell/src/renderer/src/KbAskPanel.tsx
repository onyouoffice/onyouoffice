import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  AgentLoop,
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
  RUN_GENOFFICE_TOOL,
  withAttachedSkills,
  type AgentImage,
  type AttachmentInfo,
  type CliContext,
  type KbFileInfo,
  type WorkDocument,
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
  createBridgedProjectSkill,
  createFileNav,
  refreshProjects,
  useImeEnterGuard,
  Markdown,
  type AiTokenUsageView,
} from '@genoffice/ui'
import { RICH_MARKDOWN } from '@genoffice/ui/rich-markdown'
import {
  OnyouUsageButton,
  OnyouChooseAiCard,
  OnyouCreditsAddedNote,
  OnyouEstimateCard,
  OnyouStoppedDocCard,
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
import { aiSettingsUsable } from './AiSetupBanner'
import { AI_SETUP_STRINGS } from './strings-ai-setup'
import { CHAT_HOME_STRINGS } from './strings-chat-home'
import { ConfirmDialog } from './ConfirmDialog'
import { onyouMeterVisible, useOnyouAi } from './onyou-ai/use-onyou-ai'
import { useOnyouAiDialogs } from './onyou-ai/OnyouAiDialogs'
import { onyouPickerSections } from './onyou-ai/onyou-picker'
import { AskAttachments } from './AskAttachments'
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
import { documentWorkDeps } from './document-work-bridge'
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
import { noteChatDocument } from './chat-column/chat-column-store'
import {
  addChatDocument,
  autoOpenedTabsToClose,
  documentName,
  planChatReopen,
  renameChatDocument,
  touchChatDocument,
} from './chat-documents'
import { askChatStrings } from './ask-chat/ask-chat-strings'
import { selectedContextWindow } from './ask-chat/context-window'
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
const DOCUMENT_ACTION_KINDS = ['docx', 'xlsx', 'pptx'] as const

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
  /** one line right under the chips, e.g. the model setup prompt */
  setup?: ReactNode
  /** chips under the empty composer; a click fills the composer, it does not send */
  suggestions?: ReadonlyArray<{ ext: string; label: string; prompt: string }>
  /** Settings › AI Model, offered when a message is sent with no usable model */
  onSetUpAi: () => void
  /** open_documents opened at least one document: the conversation goes on beside them */
  onDocumentsOpened?: () => void
}

interface AskMessage {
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
  /** an answer not written to the store (it failed or was stopped before any text) */
  unstored?: boolean
  isError?: boolean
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
  return stored.find((message) => message.role === 'user')?.text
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

export function KbAskPanel({
  onOpenPath,
  onGoToRecents,
  onOpenModelSettings,
  onOpenOnyouSettings,
  home,
  column = false,
  onThreadTitle,
}: {
  onOpenPath: (path: string) => void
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
  const documentActions = homeText.documentActions ?? CHAT_HOME_STRINGS.en.documentActions!
  const switchText = homeText.switchConfirm ?? CHAT_HOME_STRINGS.en.switchConfirm!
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
  /** rejection / image-read messages, cleared after a few seconds */
  const [attachNotice, setAttachNotice] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [busy, setBusy] = useState(false)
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
  const settingsRef = useRef<AiSettings | null>(null)
  const loopRef = useRef<AgentLoop<unknown> | null>(null)
  /** the answer being produced: names the user turn on every model request (Onyou AI credit total) */
  const turnRef = useRef<string | undefined>(undefined)
  const scrollRef = useRef<HTMLDivElement>(null)
  /** bumped by Stop: an ask still refreshing the corpus must not start its run */
  const askSeqRef = useRef(0)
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
  const leaveThread = (): void => {
    loopRef.current?.reset()
    chatIdsRef.current = null
    pendingRef.current = []
    setThread(EMPTY_THREAD)
    leafStoredRef.current = false
    setEditing(null)
    setDocsKept(false)
    setAttachedSkills([])
    // staged files belong to the thread they were dropped into
    setAttachments([])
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
    leaveThread()
    setChatView(false)
    setActiveChat(chatId)
  }

  /** A fresh id, so a new thread does not append to the one being read. */
  const startThread = (view?: 'chat'): void => {
    leaveThread()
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
        await api.deleteChat({ projectId: ids.projectId, chatId })
        await refreshThreads(api)
      } catch {
        // A delete that did not happen leaves the list as it was, which is the
        // honest outcome; the reader sees the thread still listed.
      }
    }
    // leave the shown chat before deleting it, so a running answer is
    // stopped (after the same confirm as a switch) and cannot write it back
    const leaveAndRemove = (): void => {
      startThread()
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

  // the column header names the conversation like its chip: the reader's name,
  // else a short name from the first question
  const firstAsked = messages.find((m) => m.role === 'user')?.text
  const listed = threads.find((entry) => entry.chatId === activeChat)
  const listedLabel = listed?.label
  const threadTitle =
    listed?.title ||
    pendingTitles.get(activeChat) ||
    autoThreadTitle(firstAsked) ||
    (listedLabel && listedLabel !== activeChat ? listedLabel : '')
  useEffect(() => {
    onThreadTitle?.(threadTitle)
  }, [onThreadTitle, threadTitle])

  // Home lists the conversations in its sidebar (home-chats-store); the
  // listing and the actions come from here, where the transcripts are kept
  useEffect(() => {
    if (!homeRef.current) return
    // New chat stays marked until its conversation is stored and listed
    const newChat = chatView && !threads.some((entry) => entry.chatId === activeChat)
    publishHomeChats({ threads, activeChat, newChat })
  }, [threads, activeChat, chatView])
  /** chat id + path pairs already written to the chat's state this session */
  const rememberedDocsRef = useRef(new Set<string>())
  /** one write at a time: two documents of one turn must not overwrite each other's entry */
  const docWritesRef = useRef<Promise<void>>(Promise.resolve())
  /** change one conversation's remembered documents (queued behind earlier changes) */
  const updateChatDocuments = (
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
  }
  /**
   * Keep `path` with the conversation that created, edited or read it. A use
   * through the chat's tools makes it the newest; a tab the chat made is only
   * added once (tab events must not reshuffle the order).
   */
  const rememberChatDocument = (
    chatId: string,
    path: string,
    mode: 'use' | 'add' = 'use',
  ): Promise<void> => {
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
  }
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

  /** tab ids the last click on a past conversation opened by itself */
  const autoOpenedRef = useRef(new Set<string>())
  /** the clicked conversation's documents it did not open, and the ones that are gone */
  const [reopenNote, setReopenNote] = useState<{
    chatId: string
    others: string[]
    missing: string[]
  } | null>(null)

  /** close what the previous conversation opened by itself: never a tab with unsaved changes */
  const closeAutoOpened = async (keepPaths: ReadonlySet<string>): Promise<void> => {
    const autoOpened = autoOpenedRef.current
    autoOpenedRef.current = new Set()
    if (autoOpened.size === 0) return
    try {
      const [tabs, docs] = await Promise.all([
        window.aiOfficeTabs.list(),
        window.aiOffice.workList(),
      ])
      // only a tab known to be clean closes (a kind the work list does not cover stays)
      const clean = new Set(docs.filter((doc) => !doc.dirty).map((doc) => doc.id))
      const unknownOrDirty = new Set(tabs.filter((tab) => !clean.has(tab.id)).map((tab) => tab.id))
      const closing = autoOpenedTabsToClose(autoOpened, tabs, unknownOrDirty, keepPaths)
      // the ones the next conversation shows again stay its own to close later
      for (const tab of tabs)
        if (autoOpened.has(tab.id) && tab.filePath !== undefined && keepPaths.has(tab.filePath))
          autoOpenedRef.current.add(tab.id)
      for (const id of closing) await window.aiOfficeTabs.close(id)
    } catch {
      // the tabs stay open, which loses nothing
    }
  }

  const reopenChatDocuments = async (chatId: string, switching: boolean): Promise<void> => {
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
      const before = await window.aiOfficeTabs.list()
      const plan = planChatReopen(before, chatId, documents, missing)
      // the documents the user leaves go first, except the ones shown again now
      if (switching) await closeAutoOpened(new Set(plan.targets.map((target) => target.path)))
      const shown: string[] = []
      const notOpened: string[] = []
      for (const target of plan.targets) {
        if (target.tabId) {
          shown.push(target.tabId)
          continue
        }
        await window.aiOffice.openPath(target.path)
        const tab = (await window.aiOfficeTabs.list()).find((t) => t.filePath === target.path)
        if (tab) {
          shown.push(tab.id)
          if (!before.some((t) => t.id === tab.id)) autoOpenedRef.current.add(tab.id)
        } else notOpened.push(target.path)
      }
      // a click on the conversation the reader is in keeps its note when nothing changed
      setReopenNote(
        plan.others.length + notOpened.length + plan.missing.length > 0
          ? { chatId, others: [...notOpened, ...plan.others], missing: plan.missing }
          : null,
      )
      if (shown.length === 0) return
      // two: side by side, the most recently used on the right (in front)
      const [newest, second] = shown
      const split = second !== undefined && (await window.aiOfficeTabs.splitPair?.(second, newest!))
      if (!split) await window.aiOfficeTabs.activate(newest!)
      homePropsRef.current?.onDocumentsOpened?.()
    } catch {
      // the conversation is on Home either way
    }
  }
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
  }, [])

  const homeChatActionsRef = useRef<HomeChatsActions | null>(null)
  homeChatActionsRef.current = {
    open: (chatId) => {
      // a chat with documents goes on beside them; a text-only one stays on Home
      if (chatId === activeChatRef.current) {
        void reopenChatDocuments(chatId, false)
        return
      }
      guardSwitch(chatId, () => {
        setReopenNote(null)
        openThread(chatId)
        void reopenChatDocuments(chatId, true)
      })
    },
    start: (opts) =>
      guardSwitch(null, () => {
        setReopenNote(null)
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
      open: (chatId) => homeChatActionsRef.current?.open(chatId),
      start: (opts) => homeChatActionsRef.current?.start(opts),
      rename: (chatId, draft) => homeChatActionsRef.current?.rename(chatId, draft),
      remove: (chatId, label) => homeChatActionsRef.current?.remove(chatId, label),
    })
    return () => setHomeChatsActions(null)
  }, [])

  const refreshSettings = (): void => {
    void window.aiOffice
      .aiGetSettings()
      .then((settings) => {
        settingsRef.current = settings
        setProvider(activeProvider(settings))
        if (aiSettingsUsable(settings, onyouSignedInRef.current)) setNeedsAi(false)
      })
      .catch(() => undefined)
  }

  useEffect(() => window.aiOffice.onAiSettingsChanged?.(refreshSettings), [])

  const modelBridge = useMemo<AiModelPickerBridge>(
    () => ({
      getSettings: () => window.aiOffice.aiGetSettings(),
      setSettings: (settings) => window.aiOffice.setAiSettings(settings),
      onSettingsChanged: (handler) => window.aiOffice.onAiSettingsChanged(handler),
      gskLoggedIn: () => window.aiOffice.aiGskStatus().then((s) => !!s.loggedIn),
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
            open: async (request) => {
              const result = await window.aiOffice.openDocuments(request, activeChatRef.current)
              if (result.opened > 0) homePropsRef.current?.onDocumentsOpened?.()
              return result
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
              const results = await workDeps.ask(tasks, signal)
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
    loopRef.current = new AgentLoop({
      transport: createIpcTransport<AiSettings>({
        onStream: (listener) => window.aiOffice.onAiStream(listener),
        start: (request) => window.aiOffice.aiStream(request),
        cancel: (requestId) => void window.aiOffice.aiStreamCancel(requestId),
        getSettings: () => settingsRef.current as AiSettings,
        turnId: () => turnRef.current,
        unknownErrorText: () => t('askUnknownError'),
      }),
      skill: composeSkills('home-ask', '', [
        // the composer chip's project (shared with every editor panel); silent while none is picked
        createBridgedProjectSkill(),
        createKnowledgeBaseSkill({
          listFiles: () => corpusRef.current,
          search: (query, limit) => window.aiOffice.kbSearch({ q: query, limit }),
          read: (path, offset) => window.aiOffice.kbRead(path, offset),
          alsoCitable: () => [
            ...docSkill.createdPaths(),
            ...cliSkill.createdPaths(),
            ...availableAttachments().map((a) => a.path),
          ],
        }),
        filesSkill,
        ...openSkill,
        ...workSkill,
        docSkill,
        cliSkill,
      ]),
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
          if (built) {
            void rememberChatDocument(activeChatRef.current, built)
            void window.aiOffice
              .openPath(built)
              .then(() => homePropsRef.current?.onDocumentsOpened?.())
              .catch(() => undefined)
          }
        },
        onToolStart: (call) => {
          // the open tabs as of now, for the chips after this one
          if (homeRef.current)
            void window.aiOffice
              .workList()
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
                return t(TOOL_NOTE_LABEL[kind])
              })(),
              detail: toolNoteDetail(
                call,
                (index) => corpusRef.current[index]?.name,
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
          patchLast((last) => ({
            text: last.text || error,
            streaming: false,
            isError: !last.text,
          }))
          // a failed run (an Onyou AI credits refusal, say) ends here, not in
          // onDone: free the composer so the next message sends without Stop
          setBusy(false)
        },
      },
    })
    return () => loopRef.current?.cancel()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only; the loop reads live refs
  }, [])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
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
      all: prev.all.map((m) =>
        m.id === id ? { ...m, ...(typeof patch === 'function' ? patch(m) : patch) } : m,
      ),
    }))

  const patchLast = (
    patch: Partial<AskMessage> | ((last: AskMessage) => Partial<AskMessage>),
  ): void => {
    const path = currentPath()
    const last = path[path.length - 1]
    if (!last || last.role !== 'assistant') return
    patchById(last.id, patch)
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

  const ask = async (): Promise<void> => {
    const instruction = draft.trim()
    if (!instruction || busy) return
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
      if (!settings || !aiSettingsUsable(settings, onyou?.signedIn ?? false)) {
        setNeedsAi(true)
        return
      }
      setNeedsAi(false)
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
            return
          }
        }
        estimateConfirmedRef.current = null
        setOnyouEstimate(null)
        onyou.dismissCreditsAdded()
      }
    }
    setDraft('')
    // skills and files ride with this one question only: the chips clear like the draft does
    const skills = attachedSkills
    setAttachedSkills([])
    const files = attachments
    setAttachments([])
    return askWith(instruction, skills, files)
  }

  const askRef = useRef(ask)
  askRef.current = ask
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
    if (names.length === 0) return instruction
    const bodies = await Promise.all(
      names.map(async (name) => {
        try {
          return { name, body: await window.aiOffice.skillText(name) }
        } catch {
          return null
        }
      }),
    )
    return withAttachedSkills(
      instruction,
      bodies.filter((b): b is { name: string; body: string } => b !== null),
    )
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
     * model should remember; omitted, it continues the branch on screen
     */
    branch: { parentId: string | null; history: readonly AskMessage[] } | undefined = undefined,
  ): Promise<void> => {
    if (!instruction || busy) return
    setBusy(true)
    if (!branch) setDocsKept(false)
    refreshSettings()
    if (files.length > 0) {
      const seen = new Set(sentAttachmentsRef.current.map((a) => a.path))
      sentAttachmentsRef.current = [
        ...sentAttachmentsRef.current,
        ...files.filter((a) => !seen.has(a.path)),
      ]
    }
    const seq = ++askSeqRef.current
    runUsageRef.current = undefined
    // freshly starred files are answerable this very turn, and an AGENTS.md
    // edited since the last turn is the one this turn follows
    try {
      const [corpus] = await Promise.all([window.aiOffice.kbList(), refreshProjects()])
      applyCorpus(corpus)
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
          streaming: true,
        },
      ],
      leafId: answerId,
    }))
    persist({ role: 'user', text: instruction, id: questionId, parentId: storedParent })
    try {
      const [text, images] = await Promise.all([
        withSkillBodies(instruction, skills),
        collectImages(files),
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
    setDocsKept(branchEditedDocuments(path, original.parentId))
    const at = path.findIndex((m) => m.id === original.id)
    // the edited question keeps the skills and files the original carried
    void askWith(text, original.skills ?? [], original.attachments ?? [], {
      parentId: original.parentId,
      history: at >= 0 ? path.slice(0, at) : [],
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

  const fileNav = createFileNav((path) => onOpenPath(path))

  const hasFiles = (e: React.DragEvent): boolean => e.dataTransfer.types.includes('Files')
  // files dropped on the panel attach to the question; stopPropagation keeps
  // them from Home's drop-to-open bridge and its full-window overlay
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
      e.dataTransfer.dropEffect = 'copy'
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
      void addDroppedFiles(Array.from(e.dataTransfer.files))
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
        <div className="ai-setup chat-home-notice" role="status">
          <span className="ai-setup-text">{homeText.needsAi}</span>
          <span className="ai-setup-actions">
            <button type="button" className="ai-setup-primary" onClick={home?.onSetUpAi}>
              {(AI_SETUP_STRINGS[lang] ?? AI_SETUP_STRINGS.en).setUp}
            </button>
          </span>
        </div>
      )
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
            <AiModelPicker bridge={modelBridge} lang={lang} onyou={onyouPicker} />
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
        onStop={() => {
          askSeqRef.current++
          loopRef.current?.cancel()
          finishLast()
        }}
      />
    </div>
  )

  return (
    <div
      className={`kb-ask${home ? ' kb-ask-is-home' : ''}${column ? ' kb-ask-in-column' : ''}${dragOver ? ' kb-ask-dragover' : ''}`}
      {...dropProps}
    >
      {pendingSwitch && (
        <ConfirmDialog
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
      {/* Home's conversations are listed in its sidebar; the chat column beside
          documents shows only the open one (its header names, renames and starts) */}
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
      <div className="kb-ask-thread" ref={scrollRef}>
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
              {home.setup}
              {homeNotice}
            </div>
            {home.below && <div className="kb-ask-home-below">{home.below}</div>}
          </>
        )}
        {messages.map((m) => (
          <div
            key={m.id}
            className={`kb-ask-msg kb-ask-${m.role}${m.isError ? ' kb-ask-error' : ''}`}
          >
            {m.compacted && (
              <div className="kb-ask-compacted" role="note">
                {chatText.compacted}
              </div>
            )}
            {m.role === 'user' && m.attachments && <AskAttachments items={m.attachments} />}
            {m.role === 'user' && m.skills && <AiSkillChips lang={lang} names={m.skills} />}
            {m.role === 'assistant' && m.toolNotes.length > 0 && (
              <div className="kb-ask-tools">
                {m.toolNotes.map((note, j) => (
                  <span key={j} className="kb-ask-tool-note">
                    {note.kind === 'search' ? (
                      <IconSearch />
                    ) : note.kind === 'create' ||
                      note.kind === 'cli' ||
                      note.kind === 'open' ||
                      note.kind === 'rename' ? (
                      <IconFilePlus />
                    ) : (
                      <IconFileText />
                    )}
                    {note.label}
                    {note.detail && <span className="kb-ask-tool-detail">{note.detail}</span>}
                    {note.count > 1 && <span className="kb-ask-tool-count">×{note.count}</span>}
                    {m.streaming && j === m.toolNotes.length - 1 ? '…' : ''}
                  </span>
                ))}
              </div>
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
                        onClick={() => onOpenPath(a.path!)}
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
                <Markdown
                  text={m.text}
                  navs={[fileNav]}
                  rich={RICH_MARKDOWN}
                  streaming={!!m.streaming}
                  lang={lang}
                />
              ) : (
                m.text
              )
            ) : m.streaming ? (
              <AiTypingIndicator label={t('askHintBusy')} />
            ) : null}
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
              offersDocumentActions(m.text) && (
                <div className="kb-ask-actions">
                  {/* a follow-up in this conversation: the chat makes the
                      document and opens it like any other request */}
                  {DOCUMENT_ACTION_KINDS.map((kind) => {
                    const action = documentActions[kind]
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
              )}
          </div>
        ))}
        {home && reopenNote?.chatId === activeChat && (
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
                      onClick={() => {
                        void window.aiOffice
                          .openPath(path)
                          .then(() => homePropsRef.current?.onDocumentsOpened?.())
                          .catch(() => undefined)
                      }}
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
      </div>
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
  onOpenPath: (path: string) => void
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
