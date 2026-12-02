import { describe, expect, it } from 'vitest'
import {
  collapseHtmlSpace,
  parseHtmlFragment,
  parseInlineFragment,
  trimHtmlSpace,
} from '../src/renderer/ai/protocol'

const NUM_IDS = { bullet: null, ordered: null }
const NBSP = ' '
const EM = ' '
const IDEO = '　'

type Node = { type: string; text?: string; content?: Node[] }
const texts = (nodes: Node[]): string[] =>
  nodes.flatMap((n) => (n.type === 'text' ? [n.text ?? ''] : texts(n.content ?? [])))

describe('HTML insert keeps the non-ASCII spaces HTML treats as text', () => {
  it('collapses only space, tab, LF, FF and CR', () => {
    expect(collapseHtmlSpace(`a \t\n\f\r b`)).toBe('a b')
    expect(collapseHtmlSpace(`a${NBSP}${NBSP}b${EM}${EM}c${IDEO}${IDEO}d`)).toBe(
      `a${NBSP}${NBSP}b${EM}${EM}c${IDEO}${IDEO}d`,
    )
    expect(trimHtmlSpace(` \n${IDEO}indent${NBSP} \n`)).toBe(`${IDEO}indent${NBSP}`)
  })

  it('keeps an ideographic-space indent and NBSP runs in a paragraph', () => {
    const nodes = parseHtmlFragment(
      `<p>${IDEO}${IDEO}첫 문단입니다.</p><p>a${NBSP}${NBSP}${NBSP}b   c</p>`,
      NUM_IDS,
    ) as Node[]
    expect(texts(nodes)).toEqual([`${IDEO}${IDEO}첫 문단입니다.`, `a${NBSP}${NBSP}${NBSP}b c`])
  })

  it('keeps em spaces in headings and list items', () => {
    const nodes = parseHtmlFragment(
      `<h2>Title${EM}${EM}Part</h2><ul><li>${EM}item</li></ul>`,
      NUM_IDS,
    ) as Node[]
    expect(texts(nodes)).toEqual([`Title${EM}${EM}Part`, `${EM}item`])
  })

  it('keeps a leading ideographic space in a table cell and a plain-text answer', () => {
    const table = parseHtmlFragment(
      `<table><tr><td>${IDEO}cell${NBSP}${NBSP}x</td></tr></table>`,
      NUM_IDS,
    ) as Node[]
    expect(texts(table)).toContain(`${IDEO}cell${NBSP}${NBSP}x`)
    const plain = parseHtmlFragment(`${IDEO}line one\n\n${IDEO}line two`, NUM_IDS) as Node[]
    expect(texts(plain)).toEqual([`${IDEO}line one`, `${IDEO}line two`])
  })

  it('keeps a bare text node and a selection replacement that start with NBSP', () => {
    expect(texts(parseHtmlFragment(`${NBSP}${NBSP}loose text`, NUM_IDS) as Node[])).toEqual([
      `${NBSP}${NBSP}loose text`,
    ])
    expect(texts(parseInlineFragment(`${NBSP}<b>bold</b>${IDEO}`) as Node[])).toEqual([
      NBSP,
      'bold',
      IDEO,
    ])
  })

  it('still drops a cell or a gap between blocks holding only NBSP', () => {
    const between = parseHtmlFragment(`<p>one</p>${NBSP}<p>two</p>`, NUM_IDS) as Node[]
    expect(texts(between)).toEqual(['one', 'two'])
    const cell = parseHtmlFragment(
      `<table><tr><td>${NBSP}</td><td>x</td></tr></table>`,
      NUM_IDS,
    ) as Node[]
    expect(texts(cell)).not.toContain(NBSP)
  })
})
