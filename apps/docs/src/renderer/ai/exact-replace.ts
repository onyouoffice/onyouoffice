import { parseExactTextEdit, type ExactTextEdit } from '@genoffice/agent-core'
import type { Editor } from '@tiptap/core'
import { closeHistory } from '@tiptap/pm/history'
import type { Node } from '@tiptap/pm/model'
import { flashAiEdit } from '../editor/live-edit'
import { t } from '../i18n/locale'
import { executeOps } from './ops'
import { REDACT_MARK } from './redact'
import { aiRevisionAuthor } from './revision-author'
import { captureAiBody, noteAiEdit } from './save-guard'

export function parseExactReplace(instruction: string) {
  const edit = parseExactTextEdit(instruction)
  return edit && 'replace' in edit ? edit : null
}

/**
 * Refuse ambiguous hits (including overlapping ones) before findReplace can
 * change every occurrence. Keep the operation inside one plain text run so
 * the replacement cannot erase a formatting or pending revision boundary.
 */
export function applyExactReplace(
  editor: Editor,
  request: ExactTextEdit,
  before: Node,
  locked: boolean,
  track: boolean,
): { changed: boolean; text: string } {
  const unchanged = {
    changed: false,
    text:
      'style' in request
        ? t('aiCmdMatchedStyle', { count: 0, blocks: 0 })
        : t('aiCmdReplacedCount', { count: 0 }),
  }
  if (editor.isDestroyed || locked || !editor.isEditable) {
    return { changed: false, text: t('aiSumProtectedBlocked') }
  }
  if (editor.state.doc !== before || !editor.state.selection.empty || editor.view.composing) {
    return unchanged
  }
  const { find } = request
  let index = -1
  let ambiguous = false
  before.forEach((block, _offset, i) => {
    if (ambiguous) return
    const text =
      block.type.name === 'docProtected' ? String(block.attrs.previewText ?? '') : block.textContent
    const at = text.indexOf(find)
    if (at < 0) return
    if (
      index !== -1 ||
      text.indexOf(find, at + 1) !== -1 ||
      !block.isTextblock ||
      block.attrs.blockRevision
    ) {
      ambiguous = true
      return
    }
    block.forEach((child) => {
      if (
        child.text?.includes(find) &&
        !child.marks.some((mark) => [REDACT_MARK, 'ins', 'del'].includes(mark.type.name))
      )
        index = i
    })
    if (index < 0) ambiguous = true
  })
  if (ambiguous) return unchanged
  if (index < 0) return { changed: false, text: t('aiCmdNone') }

  const target = { blockIndexes: [index] }
  const op =
    'style' in request
      ? { op: 'setMatchedFont', text: find, matchCase: true, target, [request.style]: true }
      : { op: 'findReplace', ...request, matchCase: true, target }
  const snapshot = captureAiBody(editor)
  // Keep adjacent keystrokes out of this undo step, even on an instant reply.
  editor.view.dispatch(closeHistory(editor.state.tr))
  const outcome = executeOps(editor, [op], {
    track: track ? { author: aiRevisionAuthor() } : undefined,
    markAi: track,
  })
  if (!outcome.ok || editor.state.doc.eq(before)) return unchanged
  noteAiEdit({ ...snapshot, after: editor.state.doc })
  editor.view.dispatch(closeHistory(editor.state.tr))
  flashAiEdit(editor, before)
  return {
    changed: true,
    text:
      'style' in request
        ? t('aiCmdMatchedStyle', { count: 1, blocks: 1 })
        : t('aiCmdReplacedCount', { count: 1 }),
  }
}
