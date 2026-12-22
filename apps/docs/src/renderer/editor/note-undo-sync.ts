/**
 * The document holds only the reference marks of footnotes and endnotes; their
 * content is app state. This keeps the two together where the marks move on
 * their own: undoing a deletion brings the note back with its mark, redo takes
 * it out again, and a mark that was cut is pasted as the same reference.
 */
import type { Editor } from '@tiptap/core'
import type { Node as PmNode } from '@tiptap/pm/model'
import { nextNoteId, readNoteEntries, type NoteInfo, type NoteKind } from '@genoffice/docx-engine'

type NoteLists = Record<NoteKind, readonly NoteInfo[]>
type Marks = Map<string, Record<string, unknown>>

const KINDS = ['footnote', 'endnote'] as const
const keyOf = (kind: unknown, id: unknown): string => `${String(kind)}:${String(id)}`
const splitKey = (key: string): [NoteKind, string] => {
  const at = key.indexOf(':')
  return [key.slice(0, at) as NoteKind, key.slice(at + 1)]
}

/** every note this document has had, as it was last */
const known = new Map<string, NoteInfo>()
/** the marks that left the body, for a paste to bring back */
const gone: Marks = new Map()
let session = 0

/** another document took the place of this one: its ids mean other notes */
export function resetNoteUndoStore(): void {
  known.clear()
  gone.clear()
  session++
}

/** which document a copied mark belongs to; its id means nothing in another one */
const origin = Math.random().toString(36).slice(2)
export const noteMarkSource = (): string => `${origin}-${session}`

/** the reference a copied mark stands for while it is not in the body: it was cut */
export function cutNoteRef(el: HTMLElement): Record<string, unknown> | null {
  if (el.getAttribute('data-note-doc') !== noteMarkSource()) return null
  return (
    gone.get(keyOf(el.getAttribute('data-note-kind'), el.getAttribute('data-note-ref'))) ?? null
  )
}

export function rememberNotes(lists: NoteLists): void {
  for (const kind of KINDS) for (const note of lists[kind]) known.set(keyOf(kind, note.id), note)
}

/** an id no note of this document has had: undo may still bring an old one back */
export function freshNoteId(kind: NoteKind, list: readonly NoteInfo[]): string {
  const past = [...known].filter(([key]) => splitKey(key)[0] === kind).map(([, note]) => note)
  return nextNoteId([...list, ...past])
}

/** a save is leaving deleted notes out of the file: keep their XML from the file as it was */
export async function holdDroppedNotes(bytes: Uint8Array, saved: NoteLists): Promise<void> {
  for (const [key, note] of [...known]) {
    const [kind, id] = splitKey(key)
    if (note.created || note.entryXml || saved[kind]?.some((n) => n.id === id)) continue
    const from = note.origin ?? { kind, id }
    const entryXml = (await readNoteEntries(bytes, from.kind)).get(from.id)
    if (entryXml && known.get(key) === note) known.set(key, { ...note, entryXml })
  }
}

function marksIn(doc: PmNode): Marks {
  const marks: Marks = new Map()
  doc.descendants((node) => {
    if (node.type.name === 'docNoteRef')
      marks.set(keyOf(node.attrs.kind, node.attrs.id), node.attrs)
  })
  return marks
}

export function attachNoteUndoSync(
  editor: Editor,
  getNotes: () => NoteLists,
  update: (kind: NoteKind, change: (list: NoteInfo[]) => NoteInfo[]) => void,
): () => void {
  let before = marksIn(editor.state.doc)
  const follow = ({
    transaction,
  }: {
    transaction: { docChanged: boolean; getMeta(key: string): unknown }
  }): void => {
    if (!transaction.docChanged) return
    const now = marksIn(editor.state.doc)
    const removed = [...before].filter(([key]) => !now.has(key))
    const added = [...now.keys()].filter((key) => !before.has(key))
    before = now
    for (const [key, attrs] of removed) {
      gone.set(key, attrs)
      const [kind, id] = splitKey(key)
      // typing over or cutting a mark leaves its note in the list; only a step of
      // the history takes out what the step had brought in
      if (transaction.getMeta('history$') && getNotes()[kind].some((n) => n.id === id))
        update(kind, (list) => list.filter((n) => n.id !== id))
    }
    for (const key of added) {
      gone.delete(key)
      const note = known.get(key)
      const [kind, id] = splitKey(key)
      if (note && !getNotes()[kind].some((n) => n.id === id))
        update(kind, (list) => (list.some((n) => n.id === id) ? list : [...list, note]))
    }
  }
  editor.on('transaction', follow)
  return () => editor.off('transaction', follow)
}
