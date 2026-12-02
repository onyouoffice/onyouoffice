import { describe, expect, it } from 'vitest'
import { convertRtfToDocx, parseRtf, RtfConvertError } from '../src/index'
import type { RtfParagraph } from '../src/parse'
import { rtfBytes } from './helpers'

const texts = (blocks: ReturnType<typeof parseRtf>['blocks']): string[] =>
  blocks
    .filter((block): block is RtfParagraph => block.kind === 'paragraph')
    .map((block) => block.inlines.map((i) => (i.kind === 'run' ? i.run.text : '')).join(''))

describe('rtf work caps', () => {
  it('ignores groups nested past the depth limit instead of cloning state for each', () => {
    const depth = 50_000
    const rtf = `{\\rtf1\\ansi top\\par ${'{'.repeat(depth)}deep${'}'.repeat(depth)} after\\par}`
    const doc = parseRtf(rtfBytes(rtf))
    expect(texts(doc.blocks)).toEqual(['top', ' after'])
    expect(doc.drops.list()).toContainEqual({ what: 'deep-groups', count: 1 })
  })

  it('keeps text in groups nested below the limit', () => {
    const rtf = `{\\rtf1\\ansi ${'{'.repeat(900)}deep${'}'.repeat(900)}\\par}`
    expect(texts(parseRtf(rtfBytes(rtf)).blocks)).toEqual(['deep'])
  })

  it('refuses input past the token budget with a typed error', () => {
    const rtf = `{\\rtf1\\ansi ${'\\b x'.repeat(1000)}\\par}`
    expect(() => parseRtf(rtfBytes(rtf), { maxTokens: 500 })).toThrow(RtfConvertError)
    try {
      parseRtf(rtfBytes(rtf), { maxTokens: 500 })
    } catch (error) {
      expect((error as RtfConvertError).reason).toBe('too-large')
    }
  })

  it('refuses output past the paragraph budget with a typed error', () => {
    const rtf = `{\\rtf1\\ansi ${'p\\par '.repeat(100)}}`
    expect(() => parseRtf(rtfBytes(rtf), { maxParagraphs: 50 })).toThrow(/too-large/)
    expect(texts(parseRtf(rtfBytes(rtf), { maxParagraphs: 200 }).blocks)).toHaveLength(100)
  })

  it('convertRtfToDocx surfaces the deep-group drop', async () => {
    const rtf = `{\\rtf1\\ansi ok\\par ${'{'.repeat(2000)}x${'}'.repeat(2000)}}`
    const result = await convertRtfToDocx(rtfBytes(rtf))
    expect(result.dropped).toContainEqual({ what: 'deep-groups', count: 1 })
  })
})
