import { placeholderInstruction } from './redact'
import { redactLabelsOf } from './redact-view'
import type { Editor } from '@tiptap/core'
import type { AgentSkill } from '@genoffice/agent-core'
import {
  AGENT_SYSTEM_PROMPT,
  ASSIGNED_DOCUMENT_PROMPT,
  buildDocContext,
  buildSelectionOnlyContext,
  getSelectionScope,
  type AiTrack,
  type NumIds,
} from './protocol'
import type { AiDocWriter } from './doc-writer'
import type { AiPageSetupAccess } from './page-setup'
import {
  AGENT_TOOLS,
  executeTool,
  markDocSeen,
  type AiCommentsAccess,
  type AiHeaderFooterAccess,
  type FrozenSelection,
  type AiDocExtras,
} from './tools'
import type { AiNotesAccess } from './note-ops'
import { beginAiWrite, captureAiBody } from './save-guard'
import { DRAFT_META } from './doc-writer'
import type { Transaction } from '@tiptap/pm/state'
import { SCOPE_OFF_TOOLS, runScopedTool } from './selection-scope'
import { clearAiScope, setAiScope } from '../editor/ai-scope-guard'

const IMAGE_GEN_OFF_NOTE =
  '\n\nNote: generate_image is currently unavailable (no image provider: no media API key in Settings). Do not call or promise it; use image_search for imagery.'

const MEDIA_ANALYSIS_OFF_NOTE =
  '\n\nNote: analyze_media is currently unavailable (no media provider: no media API key in Settings). You cannot see what a picture inside the document shows — tell the user that instead of guessing at its content.'

/**
 * The docx capability as an AgentSkill: document skeleton context, the five
 * document tools, and the local executor. Future apps register their own
 * skills (Excel / PPT) against the same agent loop.
 */
export function createDocsSkill(
  getEditor: () => Editor,
  getNumIds: () => NumIds,
  getTrack?: () => AiTrack | undefined,
  getComments?: () => AiCommentsAccess | undefined,
  getHf?: () => AiHeaderFooterAccess | undefined,
  /** live predicate (gsk login && cloud-tools toggle, or a BYOK media key); false hides generate_image */
  imageGenAvailable?: () => boolean,
  /** streaming long-form writer behind write_document (panel-owned: progress chip, partial keep/discard) */
  getWriter?: () => AiDocWriter | undefined,
  getPageSetup?: () => AiPageSetupAccess | undefined,
  /** styles.xml catalog + page watermark stores (define_style / applyStyle / set_watermark) */
  getExtras?: () => AiDocExtras | undefined,
  getNotes?: () => AiNotesAccess | undefined,
  /** same as imageGenAvailable, for analyze_media (seeing pictures that are in the document) */
  mediaAnalysisAvailable?: () => boolean,
  /** the panel's "Selection only" toggle (genoffice#3161): a run with a selection sends and may change only that selection */
  selectionOnly?: () => boolean,
  assignedDocument?: () => boolean,
): AgentSkill {
  // Selection frozen per run: tools act on the range the prompt described,
  // not on wherever the user's live selection has wandered mid-run. The doc
  // snapshot bounds the freeze's validity (see FrozenSelection).
  let frozen: FrozenSelection | null = null
  /** this run is limited to the selection (set when its context is built) */
  let scoped = false
  /** tools that need a media provider: Genspark login + cloud tools, or a BYOK media key in Settings */
  const mediaToolsOff = (): Set<string> => {
    const hidden = new Set<string>()
    if (imageGenAvailable?.() === false) hidden.add('generate_image')
    if (mediaAnalysisAvailable?.() === false) hidden.add('analyze_media')
    return hidden
  }
  const mediaOffNote = (): string =>
    [...mediaToolsOff()]
      .map((name) => (name === 'generate_image' ? IMAGE_GEN_OFF_NOTE : MEDIA_ANALYSIS_OFF_NOTE))
      .join('')
  return {
    id: 'docx',
    // live: the predicate is re-read before every model request
    get systemPrompt() {
      // only when the open document actually withholds something, so a
      // document without spans pays nothing and the model is not told to
      // look for markers that are not there
      const editor = getEditor()
      const labels = editor
        ? redactLabelsOf(editor.getJSON() as unknown as Parameters<typeof redactLabelsOf>[0])
        : []
      const redact = labels.length > 0 ? `\n\n${placeholderInstruction(labels)}` : ''
      return (
        (assignedDocument?.() ? ASSIGNED_DOCUMENT_PROMPT : AGENT_SYSTEM_PROMPT) +
        mediaOffNote() +
        redact
      )
    },
    get tools() {
      const hidden = mediaToolsOff()
      if (assignedDocument?.()) hidden.add('create_document')
      if (scoped) for (const name of SCOPE_OFF_TOOLS) hidden.add(name)
      return hidden.size === 0 ? AGENT_TOOLS : AGENT_TOOLS.filter((t) => !hidden.has(t.name))
    },
    buildContext: () => {
      const editor = getEditor()
      markDocSeen(editor) // the context the model receives is the freshness baseline for index-addressed writes
      frozen = { scope: getSelectionScope(editor), doc: editor.state.doc }
      scoped = selectionOnly?.() === true && frozen.scope.isRange
      if (scoped) {
        setAiScope(editor, frozen.scope.startIndex, frozen.scope.endIndex)
        return buildSelectionOnlyContext(editor, frozen.scope)
      }
      clearAiScope(editor)
      return buildDocContext(
        editor,
        frozen.scope,
        getComments?.()?.list(),
        getHf?.()?.read(),
        getPageSetup?.()?.list(),
      )
    },
    executeTool: async (call, signal) => {
      if (assignedDocument?.() && call.name === 'create_document') {
        return {
          isError: true,
          mutated: false,
          summary: 'Document already open',
          output: 'Use replace_blocks or write_document in the assigned tab.',
        }
      }
      const editor = getEditor()
      const snapshot = captureAiBody(editor)
      const before = snapshot.before
      // A standalone document owns its own hold. Lookups never pause the
      // reader's autosave, including while waiting for a network response.
      const read =
        /^(?:read_|list_|get_|web_search|image_search|analyze_media|create_document)/.test(
          call.name,
        )
      const finish = read ? undefined : beginAiWrite()
      // A streamed writer can run alongside typing. Only the final body
      // transaction belongs to the tool, apart from its temporary drafts.
      let edits = 0
      const count = ({ transaction }: { transaction: Transaction }) => {
        if (transaction.docChanged && !transaction.getMeta(DRAFT_META)) edits++
      }
      if (finish) editor.on('transaction', count)
      let result: Awaited<ReturnType<typeof executeTool>> | undefined
      try {
        const run = () =>
          executeTool(
            editor,
            call,
            getNumIds(),
            getTrack?.(),
            signal,
            frozen,
            getComments?.(),
            getHf?.(),
            getWriter?.(),
            getPageSetup?.(),
            getExtras?.(),
            getNotes?.(),
          )
        result = await (scoped ? runScopedTool(editor, call, run) : run())
        return result
      } finally {
        if (finish) editor.off('transaction', count)
        const bodyOnly = [
          'apply_ops',
          'replace_blocks',
          'replace_selection',
          'insert_content',
          'write_document',
          'insert_image',
          'insert_picture',
          'generate_image',
        ].includes(call.name)
        // Header, comment and page settings can change outside ProseMirror.
        finish?.(
          !!result?.sideEffect ||
            !!result?.mutated ||
            ((!result || result.isError === true) &&
              !editor.isDestroyed &&
              !editor.state.doc.eq(before)),
          bodyOnly && edits === 1 && result?.mutated && !result.sideEffect && !editor.isDestroyed
            ? { ...snapshot, after: editor.state.doc }
            : undefined,
        )
      }
    },
  }
}
