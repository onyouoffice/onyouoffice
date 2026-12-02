import { buildBlankDocx, parseDocx, saveDocx } from '@genoffice/docx-engine'
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { convertDocxToRtf, convertRtfToDocx, escapeRtfText, parseRtf } from '../src/index'
import { PNG_BASE64, decodeXml, docxMedia, docxPart, paragraphTexts } from './helpers'

const TABLE_XML =
  '<w:tbl><w:tblPr><w:tblW w:w="4000" w:type="dxa"/></w:tblPr><w:tblGrid><w:gridCol w:w="2000"/><w:gridCol w:w="2000"/></w:tblGrid>' +
  '<w:tr><w:tc><w:p><w:r><w:t>A1</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>B1</w:t></w:r></w:p></w:tc></w:tr>' +
  '<w:tr><w:tc><w:p><w:r><w:t>A2</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>B2</w:t></w:r></w:p></w:tc></w:tr></w:tbl>'

async function sourceDocx(): Promise<Uint8Array> {
  const parsed = await parseDocx(await buildBlankDocx())
  return saveDocx(
    parsed,
    [
      { kind: 'generated', block: { type: 'heading', level: 1, runs: [{ text: 'Chapter One' }] } },
      {
        kind: 'generated',
        block: {
          type: 'paragraph',
          format: { align: 'center' },
          runs: [
            { text: 'Bold ', bold: true },
            { text: 'Italic ', italic: true },
            { text: 'Under ', underline: true },
            { text: 'Strike ', strike: true },
            {
              text: 'Styled',
              font: 'Arial',
              fontAscii: 'Arial',
              sizeHalfPoints: 28,
              color: 'FF0000',
            },
          ],
        },
      },
      {
        kind: 'generated',
        block: {
          type: 'paragraph',
          runs: [
            { text: '한국어 \u{1f600} {braces} \\ back' },
            { text: ' site', link: { href: 'https://example.com/x' } },
          ],
        },
      },
      {
        kind: 'generated',
        block: {
          type: 'listItem',
          list: { kind: 'ordered', numId: '5001', ilvl: 0 },
          runs: [{ text: 'first' }],
        },
      },
      {
        kind: 'generated',
        block: {
          type: 'listItem',
          list: { kind: 'ordered', numId: '5001', ilvl: 0 },
          runs: [{ text: 'second' }],
        },
      },
      {
        kind: 'generated',
        block: {
          type: 'listItem',
          list: { kind: 'bullet', numId: '5002', ilvl: 0 },
          runs: [{ text: 'dot' }],
        },
      },
      { kind: 'xml', xml: TABLE_XML },
      {
        kind: 'image',
        image: { base64: PNG_BASE64, mime: 'image/png', widthPx: 40, heightPx: 60 },
      },
      { kind: 'generated', block: { type: 'paragraph', runs: [{ text: 'end' }] } },
    ],
    {
      numbering: {
        newDefs: [
          { numId: '5001', kind: 'ordered' },
          { numId: '5002', kind: 'bullet' },
        ],
      },
      properties: { core: { title: 'Round Trip', creator: 'Tester' } },
    },
  )
}

describe('docx → rtf', () => {
  it('escapes to 7-bit: \\uN? with negative values and surrogate pairs', () => {
    expect(escapeRtfText('a{b}\\c')).toBe('a\\{b\\}\\\\c')
    expect(escapeRtfText('한')).toBe('\\u-10916?')
    expect(escapeRtfText('é')).toBe('\\u233?')
    expect(escapeRtfText('\u{1f600}')).toBe('\\u-10179?\\u-8704?')
    expect(escapeRtfText('a\tb\nc')).toBe('a\\tab b\\line c')
  })

  it('writes pure ASCII RTF with tables, lists, fallback list text and a picture', async () => {
    const { rtf, dropped } = await convertDocxToRtf(await sourceDocx())
    expect(rtf.every((byte) => byte < 0x80)).toBe(true)
    const text = new TextDecoder().decode(rtf)
    expect(text.startsWith('{\\rtf1\\ansi')).toBe(true)
    expect(text).toContain('\\uc1')
    expect(text).toContain('{\\*\\listtable')
    expect(text).toContain('{\\listtext\\pard\\plain\\f0 1.\\tab}')
    expect(text).toContain('{\\listtext\\pard\\plain\\f0 2.\\tab}')
    expect(text).toContain('\\trowd')
    expect(text).toContain('\\pngblip')
    expect(text).toContain('HYPERLINK "https://example.com/x"')
    expect(text).toContain('{\\title Round Trip}')
    expect(dropped).toEqual([])
    // the RTF reader sees the same structure
    const doc = parseRtf(rtf)
    expect(doc.title).toBe('Round Trip')
    expect(doc.author).toBe('Tester')
  })

  it('survives docx → rtf → docx: text, formatting, fonts, lists, table, image, link', async () => {
    const { rtf } = await convertDocxToRtf(await sourceDocx())
    const { docx } = await convertRtfToDocx(rtf)
    const xml = await docxPart(docx, 'word/document.xml')
    const paragraphs = paragraphTexts(xml).map(decodeXml)
    expect(paragraphs).toContain('Chapter One')
    expect(paragraphs).toContain('Bold Italic Under Strike Styled')
    expect(paragraphs).toContain('한국어 \u{1f600} {braces} \\ back site')
    expect(paragraphs).toEqual(
      expect.arrayContaining(['first', 'second', 'dot', 'A1', 'B1', 'A2', 'B2', 'end']),
    )
    // list markers come back as numbering, not as duplicated text
    expect(paragraphs.some((text) => /^1\.|^•/.test(text))).toBe(false)

    expect(xml).toMatch(/<w:pStyle w:val="Heading1"\/>[\s\S]*?Chapter One/)
    expect(xml).toMatch(/<w:jc w:val="center"\/>/)
    const runOf = (word: string): string => {
      const match = new RegExp(`<w:r>(?:(?!<w:r>)[\\s\\S])*?<w:t(?:\\s[^>]*)?>${word}`).exec(xml)
      return match?.[0] ?? ''
    }
    expect(runOf('Bold')).toContain('<w:b/>')
    expect(runOf('Italic')).toContain('<w:i/>')
    expect(runOf('Under')).toMatch(/<w:u w:val="single"\/>/)
    expect(runOf('Strike')).toContain('<w:strike/>')
    const styled = runOf('Styled')
    expect(styled).toContain('w:ascii="Arial"')
    expect(styled).toContain('<w:sz w:val="28"/>')
    expect(styled).toContain('<w:color w:val="FF0000"/>')

    expect(xml.match(/<w:numPr>/g)).toHaveLength(3)
    const numbering = await docxPart(docx, 'word/numbering.xml')
    expect(numbering).toContain('w:val="decimal"')
    expect(numbering).toContain('w:val="bullet"')

    const table = /<w:tbl>[\s\S]*<\/w:tbl>/.exec(xml)?.[0] ?? ''
    expect(table.match(/<w:tr>/g)).toHaveLength(2)
    expect(table).toContain('<w:gridCol w:w="2000"/>')
    expect(table).toMatch(/<w:b\/>[\s\S]*?B1/)

    expect((await docxMedia(docx)).some((name) => name.endsWith('.png'))).toBe(true)
    expect(xml).toContain(`cx="${40 * 9525}"`)

    expect(xml).toContain('<w:hyperlink')
    expect(await docxPart(docx, 'word/_rels/document.xml.rels')).toContain('https://example.com/x')
    const core = await docxPart(docx, 'docProps/core.xml')
    expect(core).toContain('Round Trip')
  })

  it('carries pictures that sit inside a text paragraph or a table cell', async () => {
    const zip = await JSZip.loadAsync(await sourceDocx())
    let xml = await zip.file('word/document.xml')!.async('string')
    const drawing = /<w:r>(?:(?!<w:r>)[\s\S])*?<w:drawing>[\s\S]*?<\/w:drawing><\/w:r>/.exec(
      xml,
    )![0]
    xml = xml.replace('end</w:t></w:r>', `end</w:t></w:r>${drawing}`)
    xml = xml.replace('A2</w:t></w:r>', `A2</w:t></w:r>${drawing}`)
    zip.file('word/document.xml', xml)
    const docx = await zip.generateAsync({ type: 'uint8array' })
    const { rtf, dropped } = await convertDocxToRtf(docx)
    expect(dropped).toEqual([])
    const text = new TextDecoder().decode(rtf)
    expect(text.match(/\\pngblip/g)).toHaveLength(3)
    expect(text).toMatch(/end\}\{\\pict\\pngblip/)
    expect(text).toMatch(/A2\}\{\\pict\\pngblip/)
  })
})
