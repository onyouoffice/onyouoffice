import { describe, expect, it } from 'vitest'
import { TextFlow, odfTextContent } from '../src/write/package'

describe('ODF text flow', () => {
  it('collapses space runs into one text:s with a count', () => {
    expect(odfTextContent(' a  b   c\t d')).toBe(
      '<text:s/>a <text:s/>b <text:s text:c="2"/>c<text:tab/> d',
    )
    expect(odfTextContent('a \r  b')).toBe('a <text:s text:c="2"/>b')
    expect(odfTextContent('a\n  b')).toBe('a<text:line-break/><text:s text:c="2"/>b')
  })

  it('keeps the space state across spans', () => {
    const flow = new TextFlow()
    expect(flow.text('a ')).toBe('a ')
    expect(flow.text(' b')).toBe('<text:s/>b')
  })

  it('writes a long run in linear time', () => {
    // 240 KB of words and space runs took over a minute when every space
    // re-scanned the output written so far
    const run = 'word   '.repeat(35_000) + ' '.repeat(50_000)
    const started = performance.now()
    const xml = odfTextContent(run)
    expect(performance.now() - started).toBeLessThan(2000)
    expect(xml.endsWith('<text:s text:c="50002"/>')).toBe(true)
    expect(xml.match(/<text:s text:c="2"\/>/g)).toHaveLength(34_999)
  })
})
