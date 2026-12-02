import { describe, expect, it } from 'vitest'
import { Schema } from '@tiptap/pm/model'
import { EditorState } from '@tiptap/pm/state'
import { DecorationSet } from '@tiptap/pm/view'
import {
  applyLiveEditMeta,
  changedBlockRanges,
  liveEditKey,
  liveEditPlugin,
} from '../src/renderer/editor/live-edit'

const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { group: 'block', content: 'text*', toDOM: () => ['p', 0] },
    text: {},
  },
})
const doc = (...texts: string[]) =>
  schema.node(
    'doc',
    null,
    texts.map((t) => schema.node('paragraph', null, t ? [schema.text(t)] : [])),
  )
// paragraph i of three-letter paragraphs starts at 5 * i
const block = (i: number) => ({ from: 5 * i, to: 5 * i + 5 })

describe('changedBlockRanges', () => {
  it('finds nothing for an unchanged document', () => {
    expect(changedBlockRanges(doc('aaa', 'bbb'), doc('aaa', 'bbb'))).toEqual([])
  })

  it('marks the one rewritten block', () => {
    expect(changedBlockRanges(doc('aaa', 'bbb', 'ccc'), doc('aaa', 'bXb', 'ccc'))).toEqual([
      block(1),
    ])
  })

  it('marks every inserted block in the final document', () => {
    expect(
      changedBlockRanges(doc('aaa', 'ccc'), doc('aaa', 'new', 'two', 'ccc')).map((r) => r.from),
    ).toEqual([5, 10])
  })

  it('marks the block a deletion landed in', () => {
    expect(changedBlockRanges(doc('aaa', 'bbb', 'ccc'), doc('aaa', 'ccc'))).toHaveLength(1)
  })

  it('handles repeated content where the diff scans cross', () => {
    const ranges = changedBlockRanges(doc('aaa', 'aaa'), doc('aaa', 'aaa', 'aaa'))
    expect(ranges.length).toBeGreaterThan(0)
    for (const r of ranges) expect(r.to).toBeLessThanOrEqual(15)
  })

  it('caps the number of blocks', () => {
    const many = Array.from({ length: 10 }, () => 'zzz')
    expect(changedBlockRanges(doc('aaa'), doc(...many), 3)).toHaveLength(3)
  })
})

describe('live-edit decorations', () => {
  const start = () =>
    EditorState.create({ doc: doc('aaa', 'bbb', 'ccc'), plugins: [liveEditPlugin()] })
  const decos = (state: EditorState) =>
    (liveEditKey.getState(state) ?? DecorationSet.empty).find().map((d) => [d.from, d.to])

  it('adds node decorations without changing the document or history', () => {
    const state = start()
    const tr = state.tr.setMeta(liveEditKey, { add: { gen: 1, ranges: [block(1)] } })
    expect(tr.docChanged).toBe(false)
    expect(decos(state.apply(tr))).toEqual([[5, 10]])
  })

  it('maps through later edits and clears only its own generation', () => {
    let state = start()
    state = state.apply(state.tr.setMeta(liveEditKey, { add: { gen: 1, ranges: [block(1)] } }))
    state = state.apply(state.tr.setMeta(liveEditKey, { add: { gen: 2, ranges: [block(2)] } }))
    state = state.apply(state.tr.insertText('XY', 1))
    expect(decos(state)).toEqual([
      [7, 12],
      [12, 17],
    ])
    state = state.apply(state.tr.setMeta(liveEditKey, { clear: 1 }))
    expect(decos(state)).toEqual([[12, 17]])
  })

  it('replaces an older flash on the same block and drops out-of-range ranges', () => {
    const d = doc('aaa', 'bbb')
    let set = applyLiveEditMeta(DecorationSet.empty, d, { add: { gen: 1, ranges: [block(0)] } })
    set = applyLiveEditMeta(set, d, { add: { gen: 2, ranges: [block(0), { from: 8, to: 99 }] } })
    const found = set.find()
    expect(found).toHaveLength(1)
    expect(found[0]!.spec.liveEditGen).toBe(2)
  })
})
