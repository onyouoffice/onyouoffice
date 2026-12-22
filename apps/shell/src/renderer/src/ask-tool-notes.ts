import { appForPath } from '../../shared/app-routing'
import {
  ASK_DOCUMENT_AI_TOOL,
  CREATE_DOCUMENT_TOOL,
  LOAD_GUIDE_TOOL,
  OPEN_DOCUMENTS_TOOL,
  parseAskDocumentAiInput,
  parseOpenDocumentsInput,
  READ_OPEN_DOCUMENT_TOOL,
  READ_ATTACHMENT_TOOL,
  RENAME_OPEN_DOCUMENT_TOOL,
  RUN_GENOFFICE_TOOL,
  type AgentToolCall,
} from '@genoffice/agent-core'

import { isMcpToolName, toolStepLabel } from '@genoffice/agent-core/connections'

/**
 * The activity chips of one Ask AI answer: one per tool call, labelled with
 * what the call actually did (the CLI command and the file it touches, the
 * knowledge-base file read), and folded with the previous chip when a turn
 * repeats the same action on the same target.
 */

export type ToolNoteKind =
  'search' | 'read' | 'create' | 'cli' | 'open' | 'work' | 'rename' | 'connection'

export interface ToolNote {
  label: string
  kind: ToolNoteKind
  /** the command / file behind the generic label, when the call names one */
  detail?: string
  /** consecutive calls folded into this chip */
  count: number
}

/** the shell's tab ids (t1, t2…): internal, never shown */
const TAB_ID = /^t\d+$/

function baseName(path: string): string {
  return path.split(/[\\/]/).pop() ?? path
}

export function toolNoteKind(call: AgentToolCall): ToolNoteKind {
  // the project's own search reads as a search; its list, read and memory note as reads
  if (call.name === 'search_knowledge_base' || call.name === 'search_project') return 'search'
  if (call.name === CREATE_DOCUMENT_TOOL) return 'create'
  if (call.name === OPEN_DOCUMENTS_TOOL) return 'open'
  if (call.name === ASK_DOCUMENT_AI_TOOL) return 'work'
  if (call.name === RENAME_OPEN_DOCUMENT_TOOL) return 'rename'
  if (call.name === RUN_GENOFFICE_TOOL || call.name === LOAD_GUIDE_TOOL) return 'cli'
  if (isMcpToolName(call.name)) return 'connection'
  return 'read'
}

/**
 * `slides create · deck.pptx` for a CLI run, `guide slides` for a guide load,
 * the file name for a read or create; undefined when the call carries none.
 */
export function toolNoteDetail(
  call: AgentToolCall,
  readName?: (index: number) => string | undefined,
  attachmentName?: (index: number) => string | undefined,
  documentTitle?: (ref: string) => string | undefined,
): string | undefined {
  // an open document as the reader knows it: its title, never the tab id the
  // model names it by ("t1"); a position or title the model gave stays
  const openDocument = (raw: unknown): string => {
    const ref = typeof raw === 'string' ? raw.trim() : ''
    if (!ref) return ''
    return documentTitle?.(ref) ?? (TAB_ID.test(ref) ? '' : ref)
  }
  if (isMcpToolName(call.name)) return toolStepLabel(call.name)
  if (call.name === LOAD_GUIDE_TOOL) {
    const domain = typeof call.input.domain === 'string' ? call.input.domain : ''
    return domain ? `guide ${domain}` : undefined
  }
  if (call.name === RUN_GENOFFICE_TOOL) {
    const args = Array.isArray(call.input.args)
      ? (call.input.args as unknown[]).filter((a): a is string => typeof a === 'string')
      : []
    const verb = args.slice(0, 2).filter((a) => !a.startsWith('-') && !appForPath(a))
    const at = args.indexOf('--out')
    const target = at >= 0 ? args[at + 1] : args.find((a) => appForPath(a))
    const file = target ? baseName(target) : args.includes('--help') ? '--help' : ''
    return [verb.join(' '), file].filter(Boolean).join(' · ') || undefined
  }
  if (call.name === CREATE_DOCUMENT_TOOL) {
    const title = typeof call.input.title === 'string' ? call.input.title.trim() : ''
    return title || undefined
  }
  if (call.name === OPEN_DOCUMENTS_TOOL) {
    const parsed = parseOpenDocumentsInput(call.input)
    if (!parsed.ok) return undefined
    return parsed.request.documents.map((d) => `${d.title}.${d.kind}`).join(' · ')
  }
  if (call.name === ASK_DOCUMENT_AI_TOOL) {
    // the positions beside the chat ("left · right"): titles can repeat
    const parsed = parseAskDocumentAiInput(call.input)
    if (!parsed.ok) return undefined
    return (
      parsed.tasks
        .map((task) => openDocument(task.document))
        .filter(Boolean)
        .join(' · ') || undefined
    )
  }
  if (call.name === RENAME_OPEN_DOCUMENT_TOOL) {
    // "left → Q3 report": where it is, and what it is to be called
    const target = openDocument(call.input.document)
    const name = typeof call.input.name === 'string' ? call.input.name.trim() : ''
    return [target, name].filter(Boolean).join(' → ') || undefined
  }
  if (call.name === READ_OPEN_DOCUMENT_TOOL) {
    return openDocument(call.input.document) || undefined
  }
  if (call.name === 'read_project_file') {
    const path = typeof call.input.path === 'string' ? call.input.path.trim() : ''
    return path ? baseName(path) : undefined
  }
  if (call.name === 'read_knowledge_file' || call.name === READ_ATTACHMENT_TOOL) {
    const index = Number(call.input.index)
    const lookup = call.name === READ_ATTACHMENT_TOOL ? attachmentName : readName
    const name = Number.isInteger(index) ? lookup?.(index) : undefined
    return name ? baseName(name) : undefined
  }
  return undefined
}

/** an open document's title from the model's reference: its tab id, or a position only one holds */
export function openDocumentTitle(
  docs: readonly { id: string; title: string; position: string }[],
  ref: string,
): string | undefined {
  const byId = docs.find((doc) => doc.id === ref)
  if (byId) return byId.title
  const at = docs.filter((doc) => doc.position === ref.toLowerCase())
  return at.length === 1 ? at[0]!.title : undefined
}

export function appendToolNote(notes: readonly ToolNote[], note: ToolNote): ToolNote[] {
  const last = notes[notes.length - 1]
  if (last && last.kind === note.kind && last.detail === note.detail) {
    return [...notes.slice(0, -1), { ...last, count: last.count + note.count }]
  }
  return [...notes, note]
}
