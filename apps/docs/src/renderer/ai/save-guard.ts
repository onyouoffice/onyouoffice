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
