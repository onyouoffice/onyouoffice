import { REVIEW_CHARS, reviewExcerpt, type ReviewPreview } from '@genoffice/ui/chat-column-bridge'
import { REDACT_MARK } from './redact'
import type { Editor } from '@tiptap/core'
import type { Node } from '@tiptap/pm/model'

// Each Docs renderer owns one document. A save can span another tool call
// or even a document swap, so only a complete save of the same revision may
// release the hold. Recovery copies never release it.
let revision = 0
let pending = false
const writes = new Set<symbol>()
const listeners = new Set<() => void>()
const bodyDirty = new WeakMap<Editor, { current: boolean }>()

interface BodyEdit {
  before: Node
  dirty: boolean
  after: Node
  name?: { original: string; proposed: string }
}

let checkpoint: BodyEdit | undefined

export function bindBodyDirty(editor: Editor, dirty: { current: boolean }): () => void {
  bodyDirty.set(editor, dirty)
  return () => bodyDirty.delete(editor)
}

/** Capture the actual unsaved buffer, including work done before the first AI edit. */
export function captureAiBody(editor: Editor): Omit<BodyEdit, 'after'> {
  return { before: editor.state.doc, dirty: bodyDirty.get(editor)?.current ?? true }
}

/** The panel clears transient highlights immediately after an untracked edit. */
export function carryAiBody(before: Node, after: Node): void {
  if (checkpoint?.after === before) checkpoint.after = after
}

export function discardableBody(current: Node): BodyEdit | undefined {
  return writes.size === 0 && checkpoint?.after === current ? checkpoint : undefined
}

/** Compare just the changed span. A long manuscript never crosses IPC. */
export function previewAiBody(current: Node): ReviewPreview | null {
  const edit = discardableBody(current)
  if (!edit) return null
  const { before, after } = edit
  const start = before.content.findDiffStart(after.content)
  const end = before.content.findDiffEnd(after.content)
  if (start === null || !end) return null
  // Repeated text can make the common prefix and suffix overlap.
  const overlap = Math.max(0, start - Math.min(end.a, end.b))
  // Keep the context inside the affected paragraphs. A change to a title
  // should not include a fragment of the time or date on the next line.
  const left = before.resolve(start)
  const from = left.parent.isTextblock ? Math.max(left.start(), start - 24) : start
  const read = (doc: Node, to: number) => {
    const right = doc.resolve(to + overlap)
    const contextEnd = right.parent.isTextblock ? Math.min(right.end(), right.pos + 24) : right.pos
    const stop = Math.min(contextEnd, from + REVIEW_CHARS + 1)
    let text = ''
    doc.nodesBetween(from, stop, (node, pos) => {
      if (node.isTextblock && text) text += '\n'
      if (!node.isText || node.marks.some((m) => m.type.name === 'del' || m.attrs.vanish)) return
      if (node.marks.some((m) => m.type.name === REDACT_MARK)) text += '•••'
      else text += node.text!.slice(Math.max(0, from - pos), stop - pos)
    })
    return text
  }
  const a = read(before, end.a)
  const b = read(after, end.b)
  const limited =
    Math.max(a.length, b.length) > REVIEW_CHARS ||
    Math.max(end.a, end.b) + overlap - from > REVIEW_CHARS
  const change = { location: '', before: reviewExcerpt(a), after: reviewExcerpt(b) }
  return change.before === change.after ? null : { changes: [change], limited }
}

export function onAutoSavePauseChange(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function notify(): void {
  for (const listener of listeners) listener()
}

export function aiEditRevision(): number {
  return revision
}

export function autoSavePaused(): boolean {
  return pending || writes.size > 0
}

export function resetAiEdits(): void {
  revision++
  pending = false
  checkpoint = undefined
  writes.clear()
  notify()
}

export function noteAiEdit(edit?: BodyEdit): void {
  // Never rewind across a manual edit between two tools or drop a change
  // outside the body (comments, headers, styles, etc.) by restoring only it.
  if (!pending) checkpoint = edit
  else if (edit && checkpoint?.after === edit.before) checkpoint.after = edit.after
  else checkpoint = undefined
  revision++
  pending = true
  notify()
}

export function manualSaveCompleted(savedRevision: number): void {
  if (revision === savedRevision && pending) {
    pending = false
    checkpoint = undefined
    notify()
  }
}

/** A streamed draft can reach the editor before its tool reports a result. */
export function beginAiWrite(): (changed: boolean, edit?: BodyEdit) => void {
  const token = Symbol()
  writes.add(token)
  notify()
  return (changed, edit) => {
    if (!writes.delete(token)) return
    if (changed) noteAiEdit(edit)
    else notify()
  }
}

/** Schedule a private recovery copy after a burst of changes, never during a tool write. */
export function onSettledAiEdits(saveCopy: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined
  const off = onAutoSavePauseChange(() => {
    clearTimeout(timer)
    if (pending && !writes.size) timer = setTimeout(saveCopy, 1500)
  })
  return () => {
    clearTimeout(timer)
    off()
  }
}
