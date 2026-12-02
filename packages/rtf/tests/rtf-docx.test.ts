import { describe, expect, it } from 'vitest'
import { convertRtfToDocx, parseRtf, RtfConvertError } from '../src/index'
import type { RtfParagraph, RtfTable } from '../src/parse'
import { PNG_HEX, docxMedia, docxPart, paragraphTexts, rtfBytes } from './helpers'

// esbuild cooks `\uXXXX` inside String.raw templates, so fixtures spell the
// RTF control word \u as `{U}` and this restores it
const U = (source: string): string => source.replaceAll('{U}', '\\u')

function texts(rtf: string): string[] {
  return parseRtf(rtfBytes(rtf))
    .blocks.filter((block): block is RtfParagraph => block.kind === 'paragraph')
    .map((block) =>
      block.inlines.map((inline) => (inline.kind === 'run' ? inline.run.text : '[img]')).join(''),
    )
}

const WORDPAD = String.raw`{\rtf1\ansi\ansicpg1252\deff0\nouicompat\deflang1033{\fonttbl{\f0\fnil\fcharset0 Calibri;}{\f1\fnil\fcharset2 Symbol;}}
{\colortbl ;\red255\green0\blue0;}
{\*\generator Riched20 10.0.19041}\viewkind4\uc1 
\pard\sa200\sl276\slmult1\f0\fs22\lang9 Hello \b bold\b0  \i italic\i0  \ul under\ulnone  \strike gone\strike0  \cf1 red\cf0\par
{\pntext\f1\'B7\tab}{\*\pn\pnlvlblt\pnf1\pnindent0{\pntxtb\'B7}}\fi-360\li720 first\par
{\pntext\f1\'B7\tab}second\par
\pard\qc centered\par
}
`

const TEXTEDIT = U(String.raw`{\rtf1\ansi\ansicpg1252\cocoartf2761
\cocoatextscaling0\cocoaplatform0{\fonttbl\f0\fswiss\fcharset0 Helvetica;\f1\fswiss\fcharset0 Helvetica-Bold;}
{\colortbl;\red255\green255\blue255;}
{\*\expandedcolortbl;;}
\paperw11900\paperh16840\margl1440\margr1440\vieww11520\viewh8400\viewkind0
\pard\tx566\tx1133\pardirnatural\partightenfactor0

\f0\fs24 \cf0 Plain text\
\f1\b Bold line\
caf\'e9 \uc0{U}8364  euro}`)

describe('rtf → docx', () => {
  it('reads a WordPad file: formatting, \\pn bullets, alignment, no generator text', async () => {
    const doc = parseRtf(rtfBytes(WORDPAD))
    expect(texts(WORDPAD)).toEqual([
      'Hello bold italic under gone red',
      'first',
      'second',
      'centered',
    ])
    const first = doc.blocks[0] as RtfParagraph
    const runs = first.inlines.flatMap((inline) => (inline.kind === 'run' ? [inline.run] : []))
    expect(runs.find((run) => run.text === 'bold')?.bold).toBe(true)
    expect(runs.find((run) => run.text === 'italic')?.italic).toBe(true)
    expect(runs.find((run) => run.text === 'under')?.underline).toBe(true)
    expect(runs.find((run) => run.text === 'gone')?.strike).toBe(true)
    expect(runs.find((run) => run.text === 'red')?.color).toBe('FF0000')
    expect(runs[0].font).toBe('Calibri')
    expect(runs[0].sizeHalfPoints).toBe(22)
    const [, a, b, c] = doc.blocks as RtfParagraph[]
    expect(a.list?.key).toBeDefined()
    expect(b.list?.key).toBe(a.list?.key)
    expect(c.list).toBeUndefined()
    expect(c.format.align).toBe('center')
    expect(first.format.lineSpacing).toBeCloseTo(276 / 240)

    const { docx } = await convertRtfToDocx(rtfBytes(WORDPAD))
    const xml = await docxPart(docx, 'word/document.xml')
    expect(xml).not.toContain('Riched20')
    expect(xml).toContain('<w:numPr>')
    expect(xml).toContain('<w:jc w:val="center"/>')
    expect(paragraphTexts(xml).join('|')).not.toContain('·')
    const numbering = await docxPart(docx, 'word/numbering.xml')
    expect(numbering).toContain('w:val="bullet"')
  })

  it('reads a TextEdit file: font table without groups, \\ line breaks, \\uc0', () => {
    const doc = parseRtf(rtfBytes(TEXTEDIT))
    expect(texts(TEXTEDIT)).toEqual(['Plain text', 'Bold line', 'café € euro'])
    const bold = (doc.blocks[1] as RtfParagraph).inlines[0]
    expect(bold.kind === 'run' && bold.run.font).toBe('Helvetica-Bold')
    expect(bold.kind === 'run' && bold.run.bold).toBe(true)
    expect(doc.page?.width).toBe(11900)
  })

  it('decodes cp949 double-byte \\hh runs, including the font name', async () => {
    const rtf = String.raw`{\rtf1\ansi\ansicpg949\deff0{\fonttbl{\f0\fnil\fcharset129 \'b1\'bc\'b8\'b2;}}\pard\f0\fs20 \'c7\'d1\'b1\'b9\'be\'ee\par}`
    const doc = parseRtf(rtfBytes(rtf))
    const run = (doc.blocks[0] as RtfParagraph).inlines[0]
    expect(run.kind === 'run' && run.run.text).toBe('한국어')
    expect(run.kind === 'run' && run.run.font).toBe('굴림')
    const { docx } = await convertRtfToDocx(rtfBytes(rtf))
    expect(await docxPart(docx, 'word/document.xml')).toContain('한국어')
  })

  it('decodes shift_jis, with a 0x5C trail byte written as an escaped backslash', () => {
    const rtf = String.raw`{\rtf1\ansi\ansicpg932\deff0{\fonttbl{\f0\fmodern\fcharset128 \'82\'6c\'82\'72 \'83\'53\'83\'56\'83\'62\'83\'4e;}}\pard\f0 \'95\\\'8e\'a6\'83\'5c\par}`
    const doc = parseRtf(rtfBytes(rtf))
    const run = (doc.blocks[0] as RtfParagraph).inlines[0]
    expect(run.kind === 'run' && run.run.text).toBe('表示ソ')
    expect(run.kind === 'run' && run.run.font).toBe('ＭＳ ゴシック')
  })

  it('honours \\uN with \\uc1, \\uc0, \\uc2 and surrogate pairs', () => {
    const rtf = U(
      String.raw`{\rtf1\ansi\deff0{\fonttbl{\f0 Arial;}}\pard\uc1{U}54620?{U}44397?|{\uc0{U}54620{U}44397 x}|{\uc2{U}54620\'c7\'d1}|{U}-10179?{U}-8704?\par}`,
    )
    expect(texts(rtf)).toEqual(['한국|한국x|한|\u{1f600}'])
  })

  it('skips \\* destinations, \\listtext and hidden text', () => {
    const rtf = String.raw`{\rtf1\ansi{\*\generator Msftedit 5.41;}{\*\unknownthing secret}{\*\bkmkstart b1}a{\v hidden}b\par}`
    expect(texts(rtf)).toEqual(['ab'])
    const doc = parseRtf(rtfBytes(rtf))
    expect(doc.drops.list()).toContainEqual({ what: 'hidden-text', count: 1 })
  })

  it('builds a table from \\trowd/\\cellx/\\cell/\\row', async () => {
    const rtf = String.raw`{\rtf1\ansi\deff0{\fonttbl{\f0 Arial;}}
\trowd\trgaph108\cellx2000\cellx4000\pard\intbl A1\cell B1\cell\row
\trowd\trgaph108\cellx2000\cellx4000\pard\intbl A2\cell \b B2\b0\cell\row
\pard after\par}`
    const doc = parseRtf(rtfBytes(rtf))
    const table = doc.blocks[0] as RtfTable
    expect(table.kind).toBe('table')
    expect(table.rows).toHaveLength(2)
    expect(table.rows[1].cells.map((cell) => cell.right)).toEqual([2000, 4000])
    const { docx } = await convertRtfToDocx(rtfBytes(rtf))
    const xml = await docxPart(docx, 'word/document.xml')
    expect(xml.match(/<w:tr>/g)).toHaveLength(2)
    expect(xml).toContain('<w:gridCol w:w="2000"/>')
    const tableXml = /<w:tbl>[\s\S]*<\/w:tbl>/.exec(xml)![0]
    expect(paragraphTexts(tableXml)).toEqual(['A1', 'B1', 'A2', 'B2'])
    expect(tableXml).toMatch(/<w:b\/>[\s\S]*B2/)
    expect(paragraphTexts(xml)).toContain('after')
  })

  it('maps \\listtable/\\ls to numbered and bullet lists without duplicating \\listtext', async () => {
    const rtf = U(String.raw`{\rtf1\ansi\deff0{\fonttbl{\f0 Arial;}}
{\*\listtable{\list\listtemplateid1{\listlevel\levelnfc0\levelstartat1{\leveltext\'02\'00.;}{\levelnumbers\'01;}\fi-360\li720}\listid100}{\list\listtemplateid2{\listlevel\levelnfc23{\leveltext\'01{U}8226 ?;}{\levelnumbers;}\fi-360\li720}\listid200}}
{\*\listoverridetable{\listoverride\listid100\listoverridecount0\ls1}{\listoverride\listid200\listoverridecount0\ls2}}
\pard\ls1\ilvl0{\listtext 1.\tab}one\par{\listtext 2.\tab}two\par\pard\ls2{\listtext \'95\tab}bullet\par}`)
    expect(texts(rtf)).toEqual(['one', 'two', 'bullet'])
    const { docx } = await convertRtfToDocx(rtfBytes(rtf))
    const xml = await docxPart(docx, 'word/document.xml')
    expect(xml.match(/<w:numPr>/g)).toHaveLength(3)
    const ids = [...xml.matchAll(/<w:numId w:val="(\d+)"\/>/g)].map((m) => m[1])
    expect(ids[0]).toBe(ids[1])
    expect(ids[2]).not.toBe(ids[0])
    const numbering = await docxPart(docx, 'word/numbering.xml')
    expect(numbering).toContain('w:val="decimal"')
    expect(numbering).toContain('w:val="bullet"')
    expect(numbering).toContain('w:val="%1."')
  })

  it('reads a \\pngblip picture as an inline image sized from \\picwgoal', async () => {
    const rtf = `{\\rtf1\\ansi{\\*\\shppict{\\pict\\pngblip\\picw2\\pich3\\picwgoal300\\pichgoal450\n${PNG_HEX}\n}}{\\nonshppict{\\pict\\wmetafile8 0102}}\\par}`
    const doc = parseRtf(rtfBytes(rtf))
    const inline = (doc.blocks[0] as RtfParagraph).inlines
    expect(inline).toHaveLength(1)
    expect(inline[0].kind === 'image' && inline[0].image.widthPx).toBe(20)
    expect(inline[0].kind === 'image' && inline[0].image.heightPx).toBe(30)
    const { docx } = await convertRtfToDocx(rtfBytes(rtf))
    expect((await docxMedia(docx)).some((name) => name.endsWith('.png'))).toBe(true)
    expect(await docxPart(docx, 'word/document.xml')).toContain(`cx="${20 * 9525}"`)
  })

  it('reads \\bin picture data', () => {
    const png = Uint8Array.from(PNG_HEX.match(/../g)!, (hex) => parseInt(hex, 16))
    const head = rtfBytes(`{\\rtf1\\ansi{\\pict\\pngblip\\bin${png.length} `)
    const tail = rtfBytes('}\\par}')
    const bytes = new Uint8Array(head.length + png.length + tail.length)
    bytes.set(head)
    bytes.set(png, head.length)
    bytes.set(tail, head.length + png.length)
    const inline = (parseRtf(bytes).blocks[0] as RtfParagraph).inlines[0]
    expect(inline.kind === 'image' && inline.image.widthPx).toBe(2)
  })

  it('turns a HYPERLINK field into a link and counts other fields', async () => {
    const rtf = String.raw`{\rtf1\ansi{\colortbl;\red5\green99\blue193;}Go {\field{\*\fldinst{HYPERLINK "https://example.com/a?b=1"}}{\fldrslt{\ul\cf1 here}}} p{\field{\*\fldinst PAGE}{\fldrslt 3}}\par}`
    const { docx, dropped } = await convertRtfToDocx(rtfBytes(rtf))
    const xml = await docxPart(docx, 'word/document.xml')
    expect(xml).toMatch(/<w:hyperlink [^>]*r:id="rId\d+"/)
    const rels = await docxPart(docx, 'word/_rels/document.xml.rels')
    expect(rels).toContain('https://example.com/a?b=1')
    expect(paragraphTexts(xml)).toContain('Go here p3')
    expect(dropped).toContainEqual({ what: 'fields-flattened', count: 1 })
  })

  it('maps \\outlinelevel and heading styles to Heading N, and keeps \\info metadata', async () => {
    const rtf = String.raw`{\rtf1\ansi{\stylesheet{\s0 Normal;}{\s2\sbasedon0 heading 2;}}{\info{\title My Title}{\author Ann}{\company X}}
\pard\outlinelevel0\b\fs32 Title\par\pard\s2 Sub\par\pard body\par}`
    const { docx } = await convertRtfToDocx(rtfBytes(rtf))
    const xml = await docxPart(docx, 'word/document.xml')
    expect(xml).toMatch(/<w:pStyle w:val="Heading1"\/>[\s\S]*Title/)
    expect(xml).toMatch(/<w:pStyle w:val="Heading2"\/>[\s\S]*Sub/)
    const core = await docxPart(docx, 'docProps/core.xml')
    expect(core).toContain('My Title')
    expect(core).toContain('Ann')
  })

  it('counts headers, footnotes and unsupported pictures as dropped', async () => {
    const rtf = String.raw`{\rtf1\ansi{\header head}body{\footnote note}{\pict\wmetafile8 0102}\par}`
    const { docx, dropped } = await convertRtfToDocx(rtfBytes(rtf))
    expect(paragraphTexts(await docxPart(docx, 'word/document.xml'))).toContain('body')
    expect(dropped).toEqual(
      expect.arrayContaining([
        { what: 'headers-footers', count: 1 },
        { what: 'footnotes', count: 1 },
        { what: 'images-unsupported-format', count: 1 },
      ]),
    )
  })

  it('rejects input that is not RTF', async () => {
    await expect(convertRtfToDocx(rtfBytes('hello'))).rejects.toBeInstanceOf(RtfConvertError)
  })

  it('keeps the properties of a last paragraph that has no \\par', () => {
    const doc = parseRtf(rtfBytes(String.raw`{\rtf1\ansi\pard\qc last}`))
    expect(doc.blocks).toHaveLength(1)
    expect((doc.blocks[0] as RtfParagraph).format.align).toBe('center')
  })

  it('strips characters XML cannot carry', async () => {
    const rtf = U(String.raw`{\rtf1\ansi a\'01b{U}0?c{U}-10179?d{U}-10179?{U}-8704?\par}`)
    expect(texts(rtf)).toEqual(['abcd\u{1f600}'])
    const { docx } = await convertRtfToDocx(rtfBytes(rtf))
    expect(await docxPart(docx, 'word/document.xml')).toContain('abcd\u{1f600}')
  })
})
