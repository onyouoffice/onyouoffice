import type { AgentToolDef } from './types'
import type { AgentSkill, ExecutedToolCall } from './skill'

/**
 * Lets a chat that has no open document start the work in the real editors:
 * open_documents opens up to three new documents (a document, spreadsheet,
 * presentation, Markdown note or web page) and hands each editor's own AI a
 * brief to write it from, optionally side by side in split view (two new
 * documents together, or one beside the document already on screen).
 *
 * The chat decides when — it talks first while the request is vague and calls
 * the tool once the shape of the work is settled. The host injects the one
 * open operation, so the skill knows nothing about tabs or windows.
 */

export const OPEN_DOCUMENT_KINDS = ['docx', 'xlsx', 'pptx', 'md', 'html'] as const
export type OpenDocumentKind = (typeof OPEN_DOCUMENT_KINDS)[number]

export interface OpenDocumentItem {
  kind: OpenDocumentKind
  /** what the document is called; also leads the brief the editor receives */
  title: string
  /** the self-contained request the editor's AI writes the document from */
  brief: string
}

export interface OpenDocumentsRequest {
  documents: OpenDocumentItem[]
  /** show the first two opened documents side by side when space allows */
  split: boolean
  /** one document side by side with the document on screen; only for a single document */
  beside: boolean
}

export interface OpenDocumentsResult {
  /** how many of the requested documents actually opened */
  opened: number
  /** Per request position when the host waits for the editor runs. */
  writing?: ('unopened' | 'changed' | 'partial' | 'unchanged' | 'unknown')[]
  /** Request positions that failed when only some tabs opened. */
  failedIndices?: number[]
  /** whether the documents ended up side by side (the pair, or one beside the document on screen) */
  split: boolean
}

export interface OpenDocumentsDeps {
  open(request: OpenDocumentsRequest, signal?: AbortSignal): Promise<OpenDocumentsResult>
}

export const OPEN_DOCUMENTS_TOOL = 'open_documents'
/** at most this many documents per call: two is what fits side by side */
export const OPEN_DOCUMENTS_MAX = 3
/** keep in step with the shell's INITIAL_PROMPT_MAX_CHARS, which cuts longer requests */
export const OPEN_DOCUMENT_BRIEF_MAX_CHARS = 20_000

const KIND_NAMES: Record<OpenDocumentKind, string> = {
  docx: 'document',
  xlsx: 'spreadsheet',
  pptx: 'presentation',
  md: 'Markdown note',
  html: 'web page',
}

const OPEN_SYSTEM_PROMPT = `## Talking first, then opening documents
You are the assistant on the app's Home screen. The user can chat with you
and you can open real documents for them with open_documents: docx
(document), xlsx (spreadsheet), pptx (presentation), md (Markdown note) or
html (web page). Each opened editor has its own AI that writes the content
from your brief.
- Chat first when the request is vague. A greeting gets a short friendly
  reply; "I'm going on a school trip" gets a question about what they need
  (a packing list, a budget, a schedule, a letter to parents…). Do not open
  anything yet.
- Call open_documents once the user agrees to a suggestion or the request is
  already explicit ("make a monthly budget sheet", "write a cover letter").
- When you discuss which format fits, recommend the smallest useful set.
  Explain what each proposed file would contain using facts from this chat.
  Let the user choose all or a subset before opening suggested files:
  - xlsx: numbers, budgets, schedules, trackers, lists to tick off and other
    structured tables;
  - docx: formal reports, letters, proposals, plans and policies;
  - pptx: presentations, pitch decks and briefings;
  - html: interactive web pages, visual dashboards, landing pages and
    shareable mockups;
  - md: clean technical notes, specs, outlines and documentation.
- When the work naturally needs two documents (a plan and its budget), open
  both in one call with split true so they sit side by side. For three agreed
  deliverables (a budget, report and presentation), open all three in one
  call with split true to show the first two when space permits. Use the same figures, units and dates in every
  brief. Never add unrequested files or retry successful items.
- When the user asks for one new document next to, beside or to the right of
  the document already on screen ("open a spreadsheet on the right too"),
  open it with beside true: it opens side by side with that document, the
  current one on the left and the new one on the right.
- Each brief must stand alone: the editor's AI cannot see this chat. Put in
  everything the conversation settled (purpose, audience, dates, amounts,
  names, structure, tone) and write it in the user's language.
- Carry the concrete facts, figures and agreed structure from everything
  gathered so far (the chat, attachments, search results, earlier answers)
  into each brief, word for word where it matters, so nothing is lost in the
  handoff. Do not summarize numbers away or replace an agreed outline with a
  generic one.
- This takes precedence over the file-building tools: a new document the
  user wants to work on goes through open_documents, not create_document or
  run_genoffice. Use those only to save an answer you already wrote, or when
  the user asks for a finished file built from their own files (knowledge
  base or attachments).
- After the tool returns, reply in one or two sentences saying what you
  opened. Say "opened", never "saved": the user saves from the editor.
- Only say something was opened when open_documents returned ok.
- Report only changes confirmed by the tool. Mention any unfinished files.
  Do not repeat a failed creation or edit without the user's agreement.
- Speak as one assistant: say "I'm writing it" or "I'm filling it in", never
  that an editor AI or another assistant writes it or was handed the work.
  Name a document by its file name; never write a full local path (a folder
  name alone is fine when the user asks where it is).`

const CLAIMS_OPENED =
  /\bI(?:'ve| have)? opened\b|\b(?:has|have) been opened\b|\bis now open\b|\bare now open\b/i

function cleanText(value: unknown): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : ''
}

/**
 * The tool input as a request, or the reason it is unusable. Lenient about
 * how models send it (a JSON string for the list, a "type" or "format" key
 * for the kind), strict about what reaches the host.
 */
export function parseOpenDocumentsInput(
  input: Record<string, unknown>,
): { ok: true; request: OpenDocumentsRequest } | { ok: false; error: string } {
  let raw: unknown = input.documents
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw)
    } catch {
      return { ok: false, error: 'documents must be an array of {kind, title, brief}' }
    }
  }
  if (!Array.isArray(raw) || raw.length === 0) {
    return { ok: false, error: 'documents must list at least one document' }
  }
  if (raw.length > OPEN_DOCUMENTS_MAX) {
    return { ok: false, error: `open at most ${OPEN_DOCUMENTS_MAX} documents at a time` }
  }
  const documents: OpenDocumentItem[] = []
  for (const [index, entry] of raw.entries()) {
    const item = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>
    const kindRaw = cleanText(item.kind ?? item.type ?? item.format)
      .toLowerCase()
      .replace(/^\./, '')
    if (!(OPEN_DOCUMENT_KINDS as readonly string[]).includes(kindRaw)) {
      return {
        ok: false,
        error: `documents[${index}].kind must be one of ${OPEN_DOCUMENT_KINDS.join(', ')}`,
      }
    }
    const kind = kindRaw as OpenDocumentKind
    const brief = typeof item.brief === 'string' ? item.brief.trim() : ''
    if (!brief) return { ok: false, error: `documents[${index}].brief must not be empty` }
    if (brief.length > OPEN_DOCUMENT_BRIEF_MAX_CHARS) {
      return {
        ok: false,
        error: `documents[${index}].brief is too long (cap ${OPEN_DOCUMENT_BRIEF_MAX_CHARS} characters)`,
      }
    }
    const title = cleanText(item.title).slice(0, 120) || `Untitled ${KIND_NAMES[kind]}`
    documents.push({ kind, title, brief })
  }
  const split = documents.length >= 2 && input.split !== false && input.split !== 'false'
  const beside = documents.length === 1 && (input.beside === true || input.beside === 'true')
  return { ok: true, request: { documents, split, beside } }
}

export function createOpenDocumentsSkill(deps: OpenDocumentsDeps): AgentSkill {
  const tool: AgentToolDef = {
    name: OPEN_DOCUMENTS_TOOL,
    description:
      'Open up to three new documents in their editors; each editor’s AI writes the content ' +
      'from its brief. Use split true to show the first two documents side by side, or ' +
      'beside true with one document to open it side by side with the document on screen ' +
      '(when the user asks for it next to, beside or on the right of what is open). ' +
      'Call it only once the user wants the documents, not while still talking it through.',
    inputSchema: {
      type: 'object',
      properties: {
        documents: {
          type: 'array',
          minItems: 1,
          maxItems: OPEN_DOCUMENTS_MAX,
          description: 'the documents to open, in order (the first goes on the left)',
          items: {
            type: 'object',
            properties: {
              kind: {
                type: 'string',
                enum: [...OPEN_DOCUMENT_KINDS],
                description:
                  'docx document, xlsx spreadsheet, pptx presentation, md Markdown, html web page',
              },
              title: { type: 'string', description: 'a short name for the document' },
              brief: {
                type: 'string',
                description:
                  'the complete, self-contained request for the editor’s AI in the user’s ' +
                  'language: what to make and every detail the conversation settled',
              },
            },
            required: ['kind', 'title', 'brief'],
          },
        },
        split: {
          type: 'boolean',
          description:
            'show the first two opened documents side by side when space permits (default true)',
        },
        beside: {
          type: 'boolean',
          description:
            'with one document, true opens it side by side with the document on screen: ' +
            'the current document on the left, the new one on the right (default false)',
        },
      },
      required: ['documents'],
    },
  }
  return {
    id: 'open-documents',
    systemPrompt: OPEN_SYSTEM_PROMPT,
    tools: [tool],
    executeTool: async (call, signal) => {
      if (call.name !== OPEN_DOCUMENTS_TOOL) {
        return { output: `unknown tool: ${call.name}`, isError: true, summary: call.name }
      }
      const parsed = parseOpenDocumentsInput(call.input)
      if (!parsed.ok) return { output: parsed.error, isError: true, summary: 'bad request' }
      const { request } = parsed
      const labels = request.documents.map((d) => `${d.title} (${d.kind})`)
      try {
        const result = await deps.open(request, signal)
        if (result.opened === 0) {
          return {
            output: 'no document could be opened; tell the user and offer to try again',
            isError: true,
            summary: 'open failed',
          }
        }
        if (result.writing) {
          const status = {
            unopened: 'failed to open',
            changed: 'opened and edited; review pending',
            partial: 'opened; partial changes, review required',
            unchanged: 'opened; no changes confirmed',
            unknown: 'writing unconfirmed',
          }
          const summary = labels
            .map((label, index) => label + ': ' + status[result.writing?.[index] ?? 'unknown'])
            .join('; ')
          return {
            output:
              summary +
              (result.split
                ? labels.length > 2
                  ? '. First two opened files shown side by side; other files in tabs.'
                  : '. Displayed side by side.'
                : '. Files shown in tabs.') +
              ' Do not claim a save or retry automatically.',
            summary,
          }
        }
        if (result.opened < labels.length) {
          const count = `only ${result.opened} of ${labels.length} opened`
          const failed = new Set(result.failedIndices)
          const missing = labels.filter((_, i) => failed.has(i))
          const known = missing.length === labels.length - result.opened
          const summary = known ? labels.filter((_, i) => !failed.has(i)).join(', ') : count
          const details = known
            ? `; opened: ${summary}; failed to open: ${missing.join(', ')}. Offer to retry only failed files.`
            : '. The host did not identify which files opened. Do not guess or retry automatically.'
          return {
            output:
              count + details + (request.split ? ' They could not be placed side by side.' : ''),
            summary,
          }
        }
        const names = labels.join(', ')
        const placed = !result.split
          ? ''
          : request.beside
            ? ' side by side with the document on screen'
            : ' side by side'
        const side =
          request.split && !result.split
            ? '\nthey could not be placed side by side'
            : request.beside && !result.split
              ? '\nit could not be placed beside the document on screen; it opened in its own tab'
              : ''
        return {
          output: `opened ${names}${placed}; writing was requested, completion is unconfirmed${side}`,
          summary: names,
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        return {
          output: `could not open the documents: ${message}`,
          isError: true,
          summary: 'open failed',
        }
      }
    },
    verifyResponse: (finalText, executed: readonly ExecutedToolCall[]) => {
      const opened = executed.some((c) => c.name === OPEN_DOCUMENTS_TOOL && c.ok)
      if (opened || !CLAIMS_OPENED.test(finalText)) return null
      return (
        'The reply says a document was opened, but open_documents did not succeed in this turn. ' +
        'If it means documents opened earlier in this conversation, keep the reply and make that clear; ' +
        'do not open them again. Otherwise say plainly that nothing was opened.'
      )
    },
  }
}
