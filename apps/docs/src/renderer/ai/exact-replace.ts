import type { Editor } from '@tiptap/core'
import { closeHistory } from '@tiptap/pm/history'
import type { Node } from '@tiptap/pm/model'
import { flashAiEdit } from '../editor/live-edit'
import { t } from '../i18n/locale'
import { executeOps } from './ops'
import { REDACT_MARK } from './redact'
import { aiRevisionAuthor } from './revision-author'
import { captureAiBody, noteAiEdit } from './save-guard'

interface Replacement {
  find: string
  replace: string
}

/** Only a complete imperative with two short, balanced, literal arguments. */
export function parseExactReplace(instruction: string): Replacement | null {
  if (instruction.length > 600 || /[\r\n\t\\]/.test(instruction)) return null
  const parts = instruction.trim().split(/("[^"]+"|'[^']+'|“[^”]+”|‘[^’]+’)/)
  if (parts.length !== 5) return null
  const [start, source, middle, target, end] = parts as [string, string, string, string, string]
  const command = (start + '#' + middle + '#' + end).replace(/ +/g, ' ')
  if (
    !/^(?:please )?(?:replace # with #|change # to #)[.!]?$/i.test(command) &&
    !/^# *(?:을|를)? *# *(?:으로|로) *(?:바꿔|변경해|교체해|수정해) *(?:줘|주세요)?[.!]?$/.test(
      command,
    )
  )
    return null
  const find = source.slice(1, -1)
  const replace = target.slice(1, -1)
  if (find === replace || !find.trim() || !replace.trim() || /["'“”‘’]/.test(find + replace)) {
    return null
  }
  return { find, replace }
}

/**
 * Refuse ambiguous hits (including overlapping ones) before findReplace can
 * change every occurrence. Keep the operation inside one plain text run so
 * the replacement cannot erase a formatting or pending revision boundary.
 */
export function applyExactReplace(
  editor: Editor,
  request: Replacement,
  before: Node,
  locked: boolean,
  track: boolean,
): { changed: boolean; text: string } {
  const unchanged = { changed: false, text: t('aiCmdReplacedCount', { count: 0 }) }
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

  const op = { op: 'findReplace', ...request, matchCase: true, target: { blockIndexes: [index] } }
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
  return { changed: true, text: t('aiCmdReplacedCount', { count: 1 }) }
}
