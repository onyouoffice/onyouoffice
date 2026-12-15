import { describe, it, expect } from 'vitest'
import type { RenderSlide } from '@genoffice/pptx-render'
import { exactSlideCall } from '../src/renderer/ai/exact-slide-edit'

const makeNode = (text: string, extra = {}) => ({
  type: 'text',
  sourceId: 'e_1',
  text: { lines: [{ runs: [{ text, ...extra }] }] },
})
const page = (...nodes: unknown[]) => ({ nodes, partPath: 'ppt/slides/slide1.xml' }) as RenderSlide
const slide = page(makeNode('Alpha'))
const replace = '1번 슬라이드에서 "Alpha"를 "Beta"로 바꿔 줘.'
describe('explicit slide commands', () => {
  it('uses the numbered slide and preserves run formatting through setText', () => {
    const call = exactSlideCall(replace, [slide, page()], 1)
    expect(call?.name).toBe('apply_ops')
    expect(call?.expectedLabel).toEqual({
      slide: 0,
      partPath: slide.partPath,
      el: 'e_1',
      text: 'Alpha',
    })
    expect(call?.input.ops).toEqual([
      {
        op: 'setText',
        target: { slide: 0, el: 'e_1' },
        paragraphs: [{ runs: [{ text: 'Beta' }] }],
      },
    ])
  })
  it('targets the current slide when requested', () => {
    const call = exactSlideCall('On this slide, make "Alpha" bold', [page(), slide], 1)
    expect(call?.input.ops).toEqual([
      { op: 'setFont', target: { slide: 1, el: 'e_1' }, font: { bold: true } },
    ])
  })
  it.each([
    'Make "Alpha" bold',
    'On slide 0, make "Alpha" bold',
    'On slide 2, make "Alpha" bold',
    'On slide 1, do not make "Alpha" bold',
  ])('does not guess for %s', (command) => expect(exactSlideCall(command, [slide], 0)).toBeNull())
  it.each([
    { redact: 'held' },
    { link: 'link' },
    { field: 'time' },
    { srcText: 'different' },
    { cap: 'all' },
    { equation: {} },
    { numType: 'auto' },
  ])('skips nonliteral runs %j', (extra) =>
    expect(exactSlideCall(replace, [page(makeNode('Alpha', extra))], 0)).toBeNull(),
  )
  it('skips partial, repeated, locked, grouped or split matches', () => {
    const one = makeNode('Alpha')
    for (const candidate of [
      page(makeNode('Intro Alpha')),
      page(one, one),
      page({ ...one, locked: true }),
      page({ ...one, decoration: true }),
      page(one, { type: 'group', children: [] }),
      page({ ...one, text: { lines: [{ runs: [{ text: 'Al' }, { text: 'pha' }] }] } }),
    ])
      expect(exactSlideCall(replace, [candidate], 0)).toBeNull()
  })
})
