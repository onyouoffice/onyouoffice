/**
 * Slide text and speaker notes split lines on CRLF and a lone CR as well as
 * LF: text pasted from Windows or old Mac sources must not gain an empty line
 * per line (CRLF) or run its lines together (CR).
 */
import { describe, expect, it } from 'vitest'
import { generateParagraphXml } from '../src/generate'
import { createBlankPptx, getSlideNotes, openPptx, setSlideNotes } from '../src/index'

describe('speaker notes with Windows and classic Mac line endings', () => {
  it.each([
    ['LF', 'first\nsecond\n\nfourth'],
    ['CRLF', 'first\r\nsecond\r\n\r\nfourth'],
    ['CR', 'first\rsecond\r\rfourth'],
    ['mixed', 'first\r\nsecond\n\rfourth'],
  ])('%s gives one paragraph per line', async (_, text) => {
    const opened = await openPptx(await createBlankPptx())
    expect(setSlideNotes(opened, 0, text)).toBe(true)
    expect(getSlideNotes(opened.archive, opened.deck.slides[0]!.path)).toBe(
      'first\nsecond\n\nfourth',
    )
  })

  it('writes no carriage return into the notes text', async () => {
    const opened = await openPptx(await createBlankPptx())
    setSlideNotes(opened, 0, 'a\r\nb\rc')
    const xml = [...opened.archive.entries.entries()]
      .filter(([path]) => path.startsWith('ppt/notesSlides/'))
      .map(([, bytes]) => Buffer.from(bytes).toString('utf8'))
      .join('')
    expect([...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)].some((m) => m[1]!.includes('\r'))).toBe(false)
    expect(xml.match(/<a:t>[abc]<\/a:t>/g)).toEqual([
      '<a:t>a</a:t>',
      '<a:t>b</a:t>',
      '<a:t>c</a:t>',
    ])
  })
})

describe('slide text runs with Windows and classic Mac line endings', () => {
  const runXml = (text: string) => generateParagraphXml({ runs: [{ text }] })

  it.each([
    ['CRLF', 'one\r\ntwo'],
    ['CR', 'one\rtwo'],
  ])('%s becomes one line break, like LF', (_, text) => {
    const xml = runXml(text)
    expect(xml).toBe(runXml('one\ntwo'))
    expect(xml.match(/<a:br\/>/g)).toHaveLength(1)
    expect(xml).not.toContain('\r')
  })
})
