import type { AgentToolDef } from './types'
import type { AgentSkill, ExecutedToolCall } from './skill'

/**
 * Lets the one chat work on the documents that are open beside it. The chat
 * is the conductor: it reads documents to plan cross-document work and hands
 * each edit to that document's own editor AI (the same skills, undo history
 * and change record as typing the request into the editor's panel), so the
 * chat never re-implements editing.
 *
 * The host injects list/read/ask, so the skill knows nothing about tabs,
 * windows or IPC. The host validates every target again: the skill's own
 * resolution only gives the model a clear error early.
 */

export const WORK_DOCUMENT_KINDS = ['docs', 'sheets', 'slides', 'markdown', 'html', 'pdf'] as const
export type WorkDocumentKind = (typeof WORK_DOCUMENT_KINDS)[number]

/**
 * Where the document sits: one half of the split beside the chat, the one
 * document in front, or a tab behind the others.
 */
export type WorkDocumentPosition = 'left' | 'right' | 'front' | 'background'

export interface WorkDocument {
  /** the tab id; stable while the tab is open */
  id: string
  kind: WorkDocumentKind
  title: string
  position: WorkDocumentPosition
  /** the document's editor has an AI that can take an instruction */
  worker: boolean
  /** unsaved changes */
  dirty?: boolean
}

export interface WorkReadRequest {
  id: string
  /** spreadsheets: an A1 range ("A1:F40" or "Budget!A1:F40") to read values from */
  range?: string
  /** spreadsheets: the worksheet the range is on, when the range has no sheet prefix */
  sheet?: string
  /** documents: first block index of a range to read in full */
  startBlock?: number
  /** documents: last block index (inclusive) */
  endBlock?: number
}

export interface WorkReadResult {
  text: string
  /** the readout was cut to fit */
  truncated?: boolean
}

export interface WorkTask {
  /** the target's tab id, already resolved */
  id: string
  /** the self-contained instruction for that document's own AI */
  instruction: string
}

export interface WorkTaskResult {
  id: string
  ok: boolean
  /** the editor AI's own closing reply */
  summary?: string
  /** how many of its tool calls changed the document */
  changes?: number
  error?: string
  /** stopped before it finished (the user stopped the chat, or a timeout) */
  cancelled?: boolean
  timedOut?: boolean
  /**
   * Direct runs only: the editor AI handed the request back before changing
   * anything (it needs more than its own document); `error` holds its reason.
   */
  handBack?: boolean
}

export interface WorkRenameRequest {
  /** the target's tab id, already resolved */
  id: string
  /** the new name as the model gave it; the host keeps the document's extension */
  name: string
}

export interface WorkRenameResult {
  id: string
  ok: boolean
  /** the file name it has now */
  name?: string
  path?: string
  /** it had never been saved, and was saved under the new name */
  saved?: boolean
  /** after a first save: the tab now edits that file (false: the save made a copy) */
  adopted?: boolean
  error?: string
}

export interface OpenDocumentsWorkDeps {
  /** the documents open in this window, freshly read */
  list(): Promise<WorkDocument[]>
  read(request: WorkReadRequest): Promise<WorkReadResult>
  /** run every task on its document's AI concurrently; one result per task, same order */
  ask(tasks: WorkTask[], signal?: AbortSignal): Promise<WorkTaskResult[]>
  /** rename one open document's file (absent: the chat has no rename tool) */
  rename?(request: WorkRenameRequest): Promise<WorkRenameResult>
}

export const LIST_OPEN_DOCUMENTS_TOOL = 'list_open_documents'
export const READ_OPEN_DOCUMENT_TOOL = 'read_open_document'
export const ASK_DOCUMENT_AI_TOOL = 'ask_document_ai'
export const RENAME_OPEN_DOCUMENT_TOOL = 'rename_open_document'
const WORK_TOOLS: ReadonlySet<string> = new Set([
  LIST_OPEN_DOCUMENTS_TOOL,
  READ_OPEN_DOCUMENT_TOOL,
  ASK_DOCUMENT_AI_TOOL,
  RENAME_OPEN_DOCUMENT_TOOL,
])
/** the chat's other tools that make or write documents (their replies may say "added") */
const OTHER_WRITERS: ReadonlySet<string> = new Set([
  'open_documents',
  'create_document',
  'run_genoffice',
  RENAME_OPEN_DOCUMENT_TOOL,
])
/** longest new name the rename tool passes on */
export const RENAME_OPEN_DOCUMENT_NAME_MAX_CHARS = 200
/** tasks per ask_document_ai call: the two documents beside the chat, plus one behind */
export const ASK_DOCUMENT_AI_MAX_TASKS = 3
/** longest instruction handed to one editor AI */
export const ASK_DOCUMENT_AI_INSTRUCTION_MAX_CHARS = 8_000

const KIND_NAMES: Record<WorkDocumentKind, string> = {
  docs: 'document',
  sheets: 'spreadsheet',
  slides: 'presentation',
  markdown: 'Markdown note',
  html: 'web page',
  pdf: 'PDF',
}

const WORK_SYSTEM_PROMPT = `## Working on the open documents
Documents the user has open (including the ones you opened with
open_documents) can be read and changed from this chat:
- list_open_documents shows them with their position: left and right are the
  two halves of the split beside this chat, front is the one document on
  screen, background is a tab behind. Titles can repeat ("Untitled
  Spreadsheet"), so always name a document by position (left, right, front)
  or by its id, never by title alone.
- To change a document, call ask_document_ai. Its own editor AI makes the
  change with the editor's full tools, undo and change record. Give each
  document ONE self-contained instruction in the user's language: that AI
  cannot see this chat, so include every number, name, date and value it
  needs. When two documents change, put both tasks in one call so they run
  at the same time.
- For work across documents ("recalculate the budget for 30 students using
  the schedule"), first read the source with read_open_document, then put
  the facts you read into the instruction for the other document. For a
  spreadsheet, pass range to read real cell values.
- A document someone just opened may still be written by its editor AI;
  ask_document_ai waits for that to finish before it starts.
- What each editor AI can do: a document, spreadsheet or presentation is
  read and edited with that editor's full tools. A Markdown note or a web
  page is rewritten, extended or restyled by its AI. A PDF's AI reads,
  searches, summarizes and extracts its text (its reply comes back in the
  result), highlights and comments, fills its form fields, redacts and
  edits text on its pages; it cannot rewrite the file itself (split,
  extract, crop, merge or replace pages) from this chat, so tell the user to
  do those in the PDF editor.
- A PDF cannot be read with read_open_document: to learn what it says, ask
  its AI with ask_document_ai to summarize it or quote the parts you need,
  and use what its AI said.
- Afterwards report per document (by position) what changed, using the
  results ask_document_ai returned. Never claim a change it did not report
  as done; when a task failed or was stopped, say so plainly.
- When a task failed, tell the user in plain words that you could not read
  (or change) that document this time, and what to try: close and reopen
  its tab, or restart the app, then ask again. Leave out the tool's error
  text and how the work is routed: never mention an editor AI, an AI panel
  or a background run.
- To the user you are one assistant: say what you did ("I added the three
  agenda items"), never that you handed it to an editor AI. Name documents
  by file name; never write a full local path, only a folder name if needed.`

const RENAME_PROMPT = `
- To rename an open document, call rename_open_document with the new name.
  Give just the name, without a folder; the document keeps its type, so the
  extension may be left out. A document that was never saved is saved under
  that name in the default folder. Report the name the tool returns, which
  can differ (a taken name gets a number).`

const CLAIMS_CHANGED =
  /\bI(?:'ve| have)? (?:updated|added|changed|edited|recalculated|inserted|removed|deleted)\b/i

function cleanText(value: unknown): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : ''
}

function describe(doc: WorkDocument): string {
  return `${doc.position} "${doc.title}" (${KIND_NAMES[doc.kind]}, id ${doc.id})`
}

export function describeWorkDocuments(docs: readonly WorkDocument[]): string {
  if (docs.length === 0) return 'no documents are open'
  return docs
    .map((doc) => {
      const notes = [
        doc.worker
          ? doc.kind === 'pdf'
            ? 'its AI can read, summarize, annotate and fill it'
            : 'its AI can edit it'
          : 'read only from this chat',
        ...(doc.dirty ? ['unsaved changes'] : []),
      ]
      return `- ${describe(doc)}: ${notes.join(', ')}`
    })
    .join('\n')
}

const POSITION_ALIASES: Record<string, WorkDocumentPosition> = {
  left: 'left',
  right: 'right',
  front: 'front',
  active: 'front',
  current: 'front',
}

/**
 * The open document a model's `document` argument names: a position (left,
 * right, front), a tab id, or a title that matches exactly one document.
 * With exactly one document open, an empty target means that one.
 */
export function resolveWorkTarget(
  docs: readonly WorkDocument[],
  target: unknown,
): { ok: true; doc: WorkDocument } | { ok: false; error: string } {
  const raw = cleanText(target)
  const key = raw.toLowerCase()
  const known =
    docs.length === 0 ? 'no documents are open' : `open: ${docs.map(describe).join('; ')}`
  if (!key) {
    if (docs.length === 1) return { ok: true, doc: docs[0]! }
    return {
      ok: false,
      error: `name the document by position (left, right, front) or id; ${known}`,
    }
  }
  const byId = docs.find((doc) => doc.id === raw)
  if (byId) return { ok: true, doc: byId }
  const position = POSITION_ALIASES[key]
  if (position) {
    const matches = docs.filter((doc) => doc.position === position)
    // "front" with no single document on screen but one half of a split in focus is ambiguous
    if (matches.length === 1) return { ok: true, doc: matches[0]! }
    if (position === 'front' && matches.length === 0 && docs.length === 1) {
      return { ok: true, doc: docs[0]! }
    }
    return { ok: false, error: `no document is on the ${key}; ${known}` }
  }
  const byTitle = docs.filter((doc) => doc.title.trim().toLowerCase() === key)
  if (byTitle.length === 1) return { ok: true, doc: byTitle[0]! }
  if (byTitle.length > 1) {
    return {
      ok: false,
      error: `${byTitle.length} documents are called "${raw}"; name it by position or id; ${known}`,
    }
  }
  return { ok: false, error: `no open document matches "${raw}"; ${known}` }
}

export interface ParsedWorkTask {
  document: string
  instruction: string
}

/**
 * The ask_document_ai input as a task list, or the reason it is unusable.
 * Lenient about shape (a JSON string, a single {document, instruction} at the
 * top level), strict about content.
 */
export function parseAskDocumentAiInput(
  input: Record<string, unknown>,
): { ok: true; tasks: ParsedWorkTask[] } | { ok: false; error: string } {
  let raw: unknown = input.tasks
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw)
    } catch {
      return { ok: false, error: 'tasks must be an array of {document, instruction}' }
    }
  }
  if (raw === undefined && (input.document !== undefined || input.instruction !== undefined)) {
    raw = [{ document: input.document, instruction: input.instruction }]
  }
  if (!Array.isArray(raw) || raw.length === 0) {
    return { ok: false, error: 'tasks must list at least one {document, instruction}' }
  }
  if (raw.length > ASK_DOCUMENT_AI_MAX_TASKS) {
    return { ok: false, error: `at most ${ASK_DOCUMENT_AI_MAX_TASKS} tasks per call` }
  }
  const tasks: ParsedWorkTask[] = []
  for (const [index, entry] of raw.entries()) {
    const item = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>
    const instruction = typeof item.instruction === 'string' ? item.instruction.trim() : ''
    if (!instruction) return { ok: false, error: `tasks[${index}].instruction must not be empty` }
    if (instruction.length > ASK_DOCUMENT_AI_INSTRUCTION_MAX_CHARS) {
      return {
        ok: false,
        error: `tasks[${index}].instruction is too long (cap ${ASK_DOCUMENT_AI_INSTRUCTION_MAX_CHARS} characters)`,
      }
    }
    tasks.push({ document: cleanText(item.document ?? item.target), instruction })
  }
  return { ok: true, tasks }
}

function nonNegativeInt(value: unknown): number | undefined {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 ? n : undefined
}

/** one finished task as the model reads it */
export function formatWorkTaskResult(doc: WorkDocument, result: WorkTaskResult): string {
  const head = `${doc.position} "${doc.title}" (${KIND_NAMES[doc.kind]})`
  if (result.ok) {
    const changes = result.changes ?? 0
    const what =
      changes === 0
        ? 'finished without changing the document'
        : `done, ${changes} change${changes === 1 ? '' : 's'} applied`
    const said = result.summary?.trim() ? `\n  its AI said: ${result.summary.trim()}` : ''
    return `${head}: ${what}${said}`
  }
  const partial = (result.changes ?? 0) > 0 || result.cancelled || result.timedOut
  const why = result.timedOut
    ? 'timed out'
    : result.cancelled
      ? 'stopped'
      : `failed: ${result.error ?? 'unknown error'}`
  const note = partial ? ' (some changes may already be applied; check before retrying)' : ''
  return `${head}: ${why}${note}`
}

/** one finished rename as the model reads it */
export function formatWorkRenameResult(doc: WorkDocument, result: WorkRenameResult): string {
  const head = `${doc.position} "${doc.title}" (${KIND_NAMES[doc.kind]})`
  if (!result.ok) return `${head}: not renamed: ${result.error ?? 'unknown error'}`
  const name = result.name ?? ''
  if (!result.saved) return `${head}: renamed to "${name}"${result.path ? ` (${result.path})` : ''}`
  const where = result.path ? ` at ${result.path}` : ''
  const copy =
    result.adopted === false
      ? '; note: the tab still shows the unsaved draft, so tell the user to keep working in the saved file'
      : ''
  return `${head}: it had never been saved, so it was saved as "${name}"${where}${copy}`
}

export function createOpenDocumentsWorkSkill(deps: OpenDocumentsWorkDeps): AgentSkill {
  const documentArg = {
    type: 'string',
    description: 'left, right or front (position beside the chat), or the document id',
  }
  const tools: AgentToolDef[] = [
    {
      name: LIST_OPEN_DOCUMENTS_TOOL,
      description:
        'List the documents open in this window with their position (left/right beside the ' +
        'chat, front, background), kind, title, id and whether their AI can edit them.',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: READ_OPEN_DOCUMENT_TOOL,
      description:
        'Read an open document’s live content, unsaved edits included: a document’s blocks, a ' +
        'spreadsheet’s sheets and cells, a presentation’s slide text. Use range for real cell ' +
        'values, start_block/end_block for full document blocks.',
      inputSchema: {
        type: 'object',
        properties: {
          document: documentArg,
          range: {
            type: 'string',
            description: 'spreadsheets: A1 range to read values from, e.g. A1:F40 or Budget!A1:F40',
          },
          sheet: { type: 'string', description: 'spreadsheets: worksheet name for range' },
          start_block: { type: 'integer', minimum: 0, description: 'documents: first block index' },
          end_block: { type: 'integer', minimum: 0, description: 'documents: last block index' },
        },
        required: ['document'],
      },
    },
    {
      name: ASK_DOCUMENT_AI_TOOL,
      description:
        'Have an open document’s own editor AI make a change, with the editor’s full tools and ' +
        'undo. One self-contained instruction per document; tasks in one call run at the same ' +
        'time. Returns per document whether it finished, how many changes it applied and what ' +
        'its AI said.',
      inputSchema: {
        type: 'object',
        properties: {
          tasks: {
            type: 'array',
            minItems: 1,
            maxItems: ASK_DOCUMENT_AI_MAX_TASKS,
            items: {
              type: 'object',
              properties: {
                document: documentArg,
                instruction: {
                  type: 'string',
                  description:
                    'the complete request for that document’s AI in the user’s language, with ' +
                    'every value it needs (it cannot see this chat)',
                },
              },
              required: ['document', 'instruction'],
            },
          },
        },
        required: ['tasks'],
      },
    },
    ...(deps.rename
      ? [
          {
            name: RENAME_OPEN_DOCUMENT_TOOL,
            description:
              'Rename an open document’s file. The document keeps its type (the extension is ' +
              'kept or added); a never-saved document is saved under the name in the default ' +
              'folder. Returns the name it has now.',
            inputSchema: {
              type: 'object',
              properties: {
                document: documentArg,
                name: {
                  type: 'string',
                  description: 'the new file name, without a folder; the extension may be omitted',
                },
              },
              required: ['document', 'name'],
            },
          } satisfies AgentToolDef,
        ]
      : []),
  ]

  const listTool = async () => {
    const docs = await deps.list()
    return { output: describeWorkDocuments(docs), summary: `${docs.length} open` }
  }

  const readTool = async (input: Record<string, unknown>) => {
    const docs = await deps.list()
    const resolved = resolveWorkTarget(docs, input.document)
    if (!resolved.ok) return { output: resolved.error, isError: true, summary: 'no such document' }
    const { doc } = resolved
    if (doc.kind === 'pdf') {
      return {
        output:
          `${describe(doc)} is a PDF; read_open_document cannot read it. ` +
          (doc.worker
            ? 'Ask its AI with ask_document_ai to summarize it or quote the parts you need.'
            : 'Its content cannot be read from this chat.'),
        isError: true,
        summary: doc.title,
      }
    }
    const range = cleanText(input.range)
    const sheet = cleanText(input.sheet)
    const startBlock = nonNegativeInt(input.start_block)
    const endBlock = nonNegativeInt(input.end_block)
    const result = await deps.read({
      id: doc.id,
      ...(range ? { range } : {}),
      ...(sheet ? { sheet } : {}),
      ...(startBlock !== undefined ? { startBlock } : {}),
      ...(endBlock !== undefined ? { endBlock } : {}),
    })
    const cut = result.truncated ? '\n(cut to fit: read a narrower range for the rest)' : ''
    return { output: `${describe(doc)}\n${result.text}${cut}`, summary: doc.title }
  }

  const askTool = async (input: Record<string, unknown>, signal?: AbortSignal) => {
    const parsed = parseAskDocumentAiInput(input)
    if (!parsed.ok) return { output: parsed.error, isError: true, summary: 'bad request' }
    const docs = await deps.list()
    const lines: Array<string | undefined> = parsed.tasks.map(() => undefined)
    const runnable: Array<{ index: number; doc: WorkDocument; instruction: string }> = []
    const seen = new Set<string>()
    for (const [index, task] of parsed.tasks.entries()) {
      const resolved = resolveWorkTarget(docs, task.document)
      if (!resolved.ok) {
        lines[index] = `tasks[${index}]: ${resolved.error}`
        continue
      }
      const { doc } = resolved
      if (!doc.worker) {
        lines[index] =
          `${describe(doc)}: a ${KIND_NAMES[doc.kind]} cannot be changed from this chat; ` +
          'tell the user it cannot be changed from here'
        continue
      }
      if (seen.has(doc.id)) {
        lines[index] =
          `${describe(doc)}: already has a task in this call; merge both into one instruction`
        continue
      }
      seen.add(doc.id)
      runnable.push({ index, doc, instruction: task.instruction })
    }
    let anyOk = false
    if (runnable.length > 0) {
      let results: WorkTaskResult[]
      try {
        results = await deps.ask(
          runnable.map((r) => ({ id: r.doc.id, instruction: r.instruction })),
          signal,
        )
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        results = runnable.map((r) => ({ id: r.doc.id, ok: false, error: message }))
      }
      for (const [i, r] of runnable.entries()) {
        const result = results[i] ?? { id: r.doc.id, ok: false, error: 'no result' }
        if (result.ok) anyOk = true
        lines[r.index] = formatWorkTaskResult(r.doc, result)
      }
    }
    const names = runnable.map((r) => r.doc.position).join(' · ') || 'none'
    return {
      output: lines.filter(Boolean).join('\n'),
      isError: !anyOk,
      summary: names,
    }
  }

  const renameTool = async (input: Record<string, unknown>) => {
    if (!deps.rename)
      return { output: 'renaming is not available here', isError: true, summary: 'unavailable' }
    const name = typeof input.name === 'string' ? input.name.trim() : ''
    if (!name) return { output: 'name must not be empty', isError: true, summary: 'bad request' }
    if (name.length > RENAME_OPEN_DOCUMENT_NAME_MAX_CHARS) {
      return {
        output: `name is too long (cap ${RENAME_OPEN_DOCUMENT_NAME_MAX_CHARS} characters)`,
        isError: true,
        summary: 'bad request',
      }
    }
    const docs = await deps.list()
    const resolved = resolveWorkTarget(docs, input.document)
    if (!resolved.ok) return { output: resolved.error, isError: true, summary: 'no such document' }
    const { doc } = resolved
    const result = await deps.rename({ id: doc.id, name })
    return {
      output: formatWorkRenameResult(doc, result),
      isError: !result.ok,
      summary: result.ok ? (result.name ?? name) : doc.title,
    }
  }

  return {
    id: 'open-documents-work',
    systemPrompt: deps.rename ? WORK_SYSTEM_PROMPT + RENAME_PROMPT : WORK_SYSTEM_PROMPT,
    tools,
    executeTool: async (call, signal) => {
      try {
        switch (call.name) {
          case LIST_OPEN_DOCUMENTS_TOOL:
            return await listTool()
          case READ_OPEN_DOCUMENT_TOOL:
            return await readTool(call.input)
          case ASK_DOCUMENT_AI_TOOL:
            return await askTool(call.input, signal)
          case RENAME_OPEN_DOCUMENT_TOOL:
            return await renameTool(call.input)
          default:
            return { output: `unknown tool: ${call.name}`, isError: true, summary: call.name }
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        return { output: message, isError: true, summary: call.name }
      }
    },
    verifyResponse: (finalText, executed: readonly ExecutedToolCall[]) => {
      // only a turn that worked on open documents is checked: "I've added…" is a
      // normal reply after the chat's other tools (open_documents, create_document)
      const worked = executed.some((c) => WORK_TOOLS.has(c.name))
      const asked = executed.some((c) => c.name === ASK_DOCUMENT_AI_TOOL && c.ok)
      if (!worked || asked || !CLAIMS_CHANGED.test(finalText)) return null
      const otherWrote = executed.some((c) => c.ok && OTHER_WRITERS.has(c.name))
      if (otherWrote) return null
      return (
        'The reply says a document was changed, but ask_document_ai did not succeed in this turn. ' +
        'If it refers to an earlier turn, keep the reply and make that clear. Otherwise say ' +
        'plainly that nothing was changed, or call ask_document_ai now.'
      )
    },
  }
}
