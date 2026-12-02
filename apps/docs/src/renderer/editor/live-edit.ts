import { Extension, type Editor } from '@tiptap/core'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view'
import {
  LIVE_EDIT_MS,
  LIVE_EDIT_TYPING_GRACE_MS,
  liveEditsEnabled,
  prefersReducedMotion,
} from '@genoffice/ui/live-edit'

/**
 * "Show AI edits as they happen": after an AI tool call changes the document,
 * the top-level blocks it touched get a short accent tint and left bar (see
 * `.ai-live-edit` in styles.css) that fades out. Node decorations only — the
 * marks never enter the document model, travel through later edits via
 * DecorationSet.map(), and the transactions that add and drop them carry no
 * steps and stay out of undo history, so save, export, print and the AI's own
 * "doc seen" baseline are untouched.
 */

export interface BlockRange {
  readonly from: number
  readonly to: number
}

interface LiveEditMeta {
  add?: { gen: number; ranges: readonly BlockRange[] }
  clear?: number
}

/** a whole-document rewrite would tint every page; past this many blocks only the first ones flash */
export const MAX_LIVE_EDIT_BLOCKS = 200

export const liveEditKey = new PluginKey<DecorationSet>('aiLiveEdit')

/**
 * Top-level blocks of `after` that differ from `before`, as node ranges in
 * `after`: the run between the longest equal prefix and suffix of blocks
 * (unchanged blocks keep their identity, so Node.eq is cheap). A pure
 * deletion marks the block the cut landed in.
 */
export function changedBlockRanges(
  before: ProseMirrorNode,
  after: ProseMirrorNode,
  max = MAX_LIVE_EDIT_BLOCKS,
): BlockRange[] {
  if (before.eq(after)) return []
  const nb = before.childCount
  const na = after.childCount
  let head = 0
  while (head < nb && head < na && before.child(head).eq(after.child(head))) head++
  let tail = 0
  while (
    tail < nb - head &&
    tail < na - head &&
    before.child(nb - 1 - tail).eq(after.child(na - 1 - tail))
  )
    tail++
  let first = head
  let last = na - tail
  if (last <= first) {
    if (na === 0) return []
    first = Math.min(head, na - 1)
    last = first + 1
  }
  last = Math.min(last, first + max)
  const ranges: BlockRange[] = []
  after.forEach((node, offset, index) => {
    if (index >= first && index < last) ranges.push({ from: offset, to: offset + node.nodeSize })
  })
  return ranges
}

/** Plugin state transition, exported for tests: map, add one generation, drop one generation */
export function applyLiveEditMeta(
  set: DecorationSet,
  doc: ProseMirrorNode,
  meta: LiveEditMeta | undefined,
): DecorationSet {
  if (!meta) return set
  if (meta.clear !== undefined) {
    const gen = meta.clear
    set = set.remove(set.find(undefined, undefined, (spec) => spec.liveEditGen === gen))
  }
  if (meta.add) {
    const { gen, ranges } = meta.add
    // two animation names alternate, so a block flashed again restarts its fade
    const cls = `ai-live-edit ai-live-edit-${gen % 2 ? 'odd' : 'even'}`
    const decos = ranges
      .filter((r) => r.from >= 0 && r.to <= doc.content.size && r.from < r.to)
      .map((r) => Decoration.node(r.from, r.to, { class: cls }, { liveEditGen: gen }))
    // a block already flashing gives way to the newer generation
    const fresh = new Set(decos.map((d) => d.from))
    set = set.remove(set.find(undefined, undefined, () => true).filter((d) => fresh.has(d.from)))
    set = set.add(doc, decos)
  }
  return set
}

/** last user keystroke per view, so an AI edit never scrolls away from a user who is typing */
const lastUserInput = new WeakMap<EditorView, number>()

export function userIsTyping(view: EditorView, now = Date.now()): boolean {
  if (view.composing) return true
  const last = lastUserInput.get(view)
  return last !== undefined && now - last < LIVE_EDIT_TYPING_GRACE_MS
}

export function liveEditPlugin(): Plugin<DecorationSet> {
  const touch = (view: EditorView) => {
    lastUserInput.set(view, Date.now())
    return false
  }
  return new Plugin<DecorationSet>({
    key: liveEditKey,
    state: {
      init: () => DecorationSet.empty,
      apply(tr, old) {
        const set = old === DecorationSet.empty ? old : old.map(tr.mapping, tr.doc)
        return applyLiveEditMeta(set, tr.doc, tr.getMeta(liveEditKey) as LiveEditMeta | undefined)
      },
    },
    props: {
      decorations(state) {
        return this.getState(state)
      },
      handleKeyDown: touch,
      handleTextInput: touch,
      handleDOMEvents: { compositionstart: touch },
    },
  })
}

export const LiveEditExtension = Extension.create({
  name: 'aiLiveEdit',
  addProseMirrorPlugins() {
    return [liveEditPlugin()]
  },
})

let generation = 0

/**
 * Flash the blocks an AI tool call changed since `before`. A no-op when the
 * setting is off, nothing changed, or the editor runs without the plugin.
 */
export function flashAiEdit(editor: Editor, before: ProseMirrorNode): void {
  if (editor.isDestroyed || !liveEditsEnabled()) return
  const { state, view } = editor
  if (state.doc === before || !liveEditKey.getState(state)) return
  const ranges = changedBlockRanges(before, state.doc)
  if (ranges.length === 0) return
  const gen = ++generation
  view.dispatch(
    state.tr.setMeta(liveEditKey, { add: { gen, ranges } }).setMeta('addToHistory', false),
  )
  const reduced = prefersReducedMotion()
  if (!userIsTyping(view)) {
    const dom = view.nodeDOM(ranges[0].from)
    if (dom instanceof HTMLElement)
      dom.scrollIntoView?.({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' })
  }
  window.setTimeout(() => {
    if (editor.isDestroyed) return
    editor.view.dispatch(
      editor.state.tr.setMeta(liveEditKey, { clear: gen }).setMeta('addToHistory', false),
    )
  }, LIVE_EDIT_MS)
}
