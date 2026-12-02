import { describe, expect, it } from 'vitest'
import { convertDocxToOdt, convertOdtToDocx, ODF_MIME } from '../src/index'
import { nodeAttrs, nodeChildren, nodeName, parseOdfXml, type XNode } from '../src/xml'
import {
  CONTENT_TYPES,
  ROOT_RELS,
  buildZip,
  entryNames,
  expectValidOdf,
  findAll,
  hasSoffice,
  odfText,
  pngBytes,
  readEntry,
  rels,
  sofficeToPdf,
} from './write-fixtures'

const W =
  'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"' +
  ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"' +
  ' xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"' +
  ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"' +
  ' xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"'

const STYLES =
  `<?xml version="1.0" encoding="UTF-8"?><w:styles ${W}>` +
  '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="22"/></w:rPr></w:rPrDefault>' +
  '<w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="259" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
  '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>' +
  '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="32"/></w:rPr></w:style>' +
  '<w:style w:type="paragraph" w:styleId="Titel1"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/></w:style>' +
  '<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:pPr><w:jc w:val="center"/></w:pPr><w:rPr><w:i/><w:color w:val="404040"/></w:rPr></w:style>' +
  '<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="720"/></w:pPr></w:style>' +
  '<w:style w:type="character" w:styleId="Strong"><w:name w:val="Strong"/><w:rPr><w:b/></w:rPr></w:style>' +
  '<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4" w:color="000000"/></w:tblBorders></w:tblPr></w:style>' +
  '</w:styles>'

const NUMBERING =
  `<?xml version="1.0" encoding="UTF-8"?><w:numbering ${W}>` +
  '<w:abstractNum w:abstractNumId="0">' +
  '<w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="\uF0B7"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr><w:rPr><w:rFonts w:ascii="Symbol"/></w:rPr></w:lvl>' +
  '<w:lvl w:ilvl="1"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="o"/><w:pPr><w:ind w:left="1440" w:hanging="360"/></w:pPr></w:lvl>' +
  '</w:abstractNum>' +
  '<w:abstractNum w:abstractNumId="1">' +
  '<w:lvl w:ilvl="0"><w:start w:val="3"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl>' +
  '<w:lvl w:ilvl="1"><w:start w:val="1"/><w:numFmt w:val="lowerLetter"/><w:lvlText w:val="%2)"/></w:lvl>' +
  '</w:abstractNum>' +
  '<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num>' +
  '</w:numbering>'

const para = (inner: string, pPr = ''): string =>
  `<w:p>${pPr ? `<w:pPr>${pPr}</w:pPr>` : ''}${inner}</w:p>`
const run = (text: string, rPr = ''): string =>
  `<w:r>${rPr ? `<w:rPr>${rPr}</w:rPr>` : ''}<w:t xml:space="preserve">${text}</w:t></w:r>`
const item = (text: string, numId: number, ilvl: number): string =>
  para(
    run(text),
    `<w:pStyle w:val="ListParagraph"/><w:numPr><w:ilvl w:val="${ilvl}"/><w:numId w:val="${numId}"/></w:numPr>`,
  )
const cell = (text: string, tcPr = ''): string =>
  `<w:tc>${tcPr ? `<w:tcPr>${tcPr}</w:tcPr>` : ''}${para(run(text))}</w:tc>`

const IMAGE =
  '<w:r><w:drawing><wp:inline><wp:extent cx="914400" cy="457200"/><wp:docPr id="1" name="Picture 1" descr="red&#233;dot"/>' +
  '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic>' +
  '<pic:nvPicPr><pic:cNvPr id="0" name="dot.png"/><pic:cNvPicPr/></pic:nvPicPr>' +
  '<pic:blipFill><a:blip r:embed="rId5"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
  '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="914400" cy="457200"/></a:xfrm><a:prstGeom prst="rect"/></pic:spPr>' +
  '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>'

const BODY =
  para(run('Quarterly Report'), '<w:pStyle w:val="Heading1"/>') +
  para(run('Section A'), '<w:outlineLvl w:val="1"/>') +
  para(run('By name'), '<w:pStyle w:val="Titel1"/>') +
  para(
    run('plain ') +
      run('bold', '<w:b/>') +
      run(' ') +
      run('italic', '<w:i/>') +
      run(' under', '<w:u w:val="single"/>') +
      run(' struck', '<w:strike/>') +
      run(' red', '<w:color w:val="FF0000"/>') +
      run(' arial', '<w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="28"/>') +
      run(' marked', '<w:highlight w:val="yellow"/>') +
      run(' strong', '<w:rStyle w:val="Strong"/>') +
      run('two  spaces'),
    '<w:jc w:val="both"/><w:spacing w:before="240" w:after="120"/><w:ind w:left="360" w:firstLine="180"/>',
  ) +
  para(run('quoted ') + run('upright', '<w:i w:val="0"/>'), '<w:pStyle w:val="Quote"/>') +
  para(
    'see <w:hyperlink r:id="rId6"><w:r><w:t>the site</w:t></w:r></w:hyperlink>'.replace(
      'see ',
      run('see '),
    ) + '<w:r><w:footnoteReference w:id="1"/></w:r>',
  ) +
  item('apple', 1, 0) +
  item('pear', 1, 0) +
  item('seed', 1, 1) +
  item('first', 2, 0) +
  item('second', 2, 0) +
  '<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="0" w:type="auto"/></w:tblPr>' +
  '<w:tblGrid><w:gridCol w:w="2000"/><w:gridCol w:w="2000"/><w:gridCol w:w="3000"/></w:tblGrid>' +
  `<w:tr>${cell('wide', '<w:gridSpan w:val="2"/>')}${cell('c1', '<w:shd w:val="clear" w:color="auto" w:fill="FFFF00"/>')}</w:tr>` +
  `<w:tr>${cell('tall', '<w:vMerge w:val="restart"/>')}${cell('b2')}${cell('c2')}</w:tr>` +
  `<w:tr>${cell('', '<w:vMerge/>')}${cell('b3')}${cell('c3')}</w:tr>` +
  '</w:tbl>' +
  para(IMAGE) +
  para(run('before break') + '<w:r><w:br w:type="page"/></w:r>' + run('after break')) +
  para(run('caf&#233; &#38; bar &#x1F600;')) +
  para(run('the end')) +
  '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1080" w:bottom="1440" w:left="1080" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>'

async function fixture(): Promise<Uint8Array> {
  return buildZip({
    '[Content_Types].xml': CONTENT_TYPES,
    '_rels/.rels': ROOT_RELS('word/document.xml'),
    'word/document.xml': `<?xml version="1.0" encoding="UTF-8"?><w:document ${W}><w:body>${BODY}</w:body></w:document>`,
    'word/styles.xml': STYLES,
    'word/numbering.xml': NUMBERING,
    'word/_rels/document.xml.rels': rels([
      { id: 'rId1', type: 'styles', target: 'styles.xml' },
      { id: 'rId2', type: 'numbering', target: 'numbering.xml' },
      { id: 'rId5', type: 'image', target: 'media/image1.png' },
      { id: 'rId6', type: 'hyperlink', target: 'https://example.com/doc', external: true },
    ]),
    'word/media/image1.png': pngBytes(),
  })
}

/** the automatic style of a name, as its props element attributes */
function styleProps(roots: XNode[], name: string): Record<string, string> {
  const style = findAll(roots, 'style:style').find((s) => nodeAttrs(s)['style:name'] === name)
  const out: Record<string, string> = {}
  for (const props of style ? nodeChildren(style) : []) Object.assign(out, nodeAttrs(props))
  return out
}

describe('convertDocxToOdt', () => {
  it('writes headings, formatting, lists, tables, images and the page', async () => {
    const result = await convertDocxToOdt(await fixture())
    await expectValidOdf(result.odt, ODF_MIME.text)
    const content = await readEntry(result.odt, 'content.xml')
    const roots = parseOdfXml(content)!

    // headings: style chain (Heading1), outlineLvl, and a localized style id whose name is "heading 3"
    const headings = findAll(roots, 'text:h')
    expect(headings.map((h) => [nodeAttrs(h)['text:outline-level'], odfText(h)])).toEqual([
      ['1', 'Quarterly Report'],
      ['2', 'Section A'],
      ['3', 'By name'],
    ])
    expect(nodeAttrs(headings[0])['text:style-name']).toMatch(/^P\d+$/)
    expect(content).toContain('style:parent-style-name="Heading_20_1"')
    // Heading1's inherited bold / size and keep-with-next
    const h1 = styleProps(roots, nodeAttrs(headings[0])['text:style-name'])
    expect(h1).toMatchObject({
      'fo:font-weight': 'bold',
      'fo:font-size': '16pt',
      'fo:keep-with-next': 'always',
    })

    // the formatted paragraph: run styles and the preserved single-space run
    const paragraphs = findAll(roots, 'text:p')
    const formatted = paragraphs.find((p) => odfText(p).startsWith('plain'))!
    expect(odfText(formatted)).toBe(
      'plain bold italic under struck red arial marked strongtwo  spaces',
    )
    const spanStyle = (text: string): Record<string, string> => {
      const span = findAll([formatted], 'text:span').find((s) => odfText(s).includes(text))!
      return styleProps(roots, nodeAttrs(span)['text:style-name'])
    }
    expect(spanStyle('bold')['fo:font-weight']).toBe('bold')
    expect(spanStyle('italic')['fo:font-style']).toBe('italic')
    expect(spanStyle('under')['style:text-underline-style']).toBe('solid')
    expect(spanStyle('struck')['style:text-line-through-style']).toBe('solid')
    expect(spanStyle('red')['fo:color']).toBe('#ff0000')
    expect(spanStyle('arial')).toMatchObject({ 'style:font-name': 'Arial', 'fo:font-size': '14pt' })
    expect(spanStyle('marked')['fo:background-color']).toBe('#ffff00')
    expect(spanStyle('strong')['fo:font-weight']).toBe('bold')
    expect(spanStyle('plain')).toMatchObject({
      'style:font-name': 'Calibri',
      'fo:font-size': '11pt',
    })
    expect(content).toContain('<style:font-face style:name="Arial" svg:font-family="Arial"/>')
    const formattedStyle = styleProps(roots, nodeAttrs(formatted)['text:style-name'])
    expect(formattedStyle).toMatchObject({
      'fo:text-align': 'justify',
      'fo:margin-top': '0.4233cm',
      'fo:margin-bottom': '0.2117cm',
      'fo:margin-left': '0.635cm',
      'fo:text-indent': '0.3175cm',
      'fo:line-height': '108%',
    })

    // basedOn inheritance: Quote is italic and centered, `w:i w:val="0"` switches italic off
    const quote = paragraphs.find((p) => odfText(p).startsWith('quoted'))!
    expect(styleProps(roots, nodeAttrs(quote)['text:style-name'])).toMatchObject({
      'fo:text-align': 'center',
      'fo:font-style': 'italic',
      'fo:color': '#404040',
    })
    const upright = findAll([quote], 'text:span').find((s) => odfText(s) === 'upright')!
    expect(styleProps(roots, nodeAttrs(upright)['text:style-name'])['fo:font-style']).toBe('normal')

    // hyperlink
    const link = findAll(roots, 'text:a')[0]
    expect(nodeAttrs(link)['xlink:href']).toBe('https://example.com/doc')
    expect(odfText(link)).toBe('the site')

    // lists: a bullet list with a nested level, then a numbered list starting at 3
    const lists = findAll(roots, 'text:list').filter((l) => nodeAttrs(l)['text:style-name'])
    expect(lists).toHaveLength(2)
    const topItems = (list: XNode): XNode[] =>
      nodeChildren(list).filter((n) => nodeName(n) === 'text:list-item')
    expect(topItems(lists[0]).map((i) => odfText(findAll([i], 'text:p')[0]))).toEqual([
      'apple',
      'pear',
    ])
    const nested = findAll([topItems(lists[0])[1]], 'text:list')[0]
    expect(odfText(findAll([nested], 'text:p')[0])).toBe('seed')
    expect(topItems(lists[1]).map((i) => odfText(i))).toEqual(['first', 'second'])
    expect(content).toMatch(/<text:list-level-style-bullet text:level="1" text:bullet-char="•">/)
    expect(content).toMatch(/<text:list-level-style-bullet text:level="2" text:bullet-char="o">/)
    expect(content).toMatch(
      /<text:list-level-style-number text:level="1" style:num-suffix="\." style:num-format="1" text:start-value="3">/,
    )
    expect(content).toMatch(
      /<text:list-level-style-number text:level="2" style:num-suffix="\)" style:num-format="a">/,
    )
    // list paragraphs do not carry ListParagraph's indent (the list level owns it)
    const apple = findAll(roots, 'text:p').find((p) => odfText(p) === 'apple')!
    expect(styleProps(roots, nodeAttrs(apple)['text:style-name'])['fo:margin-left']).toBeUndefined()

    // table: spans, covered cells, fill, border from the table style
    const table = findAll(roots, 'table:table')[0]
    expect(findAll([table], 'table:table-column')).toHaveLength(3)
    const rows = findAll([table], 'table:table-row').map((row) =>
      nodeChildren(row).map((c) => ({ name: nodeName(c), attrs: nodeAttrs(c), text: odfText(c) })),
    )
    expect(
      rows.map((r) => r.map((c) => (c.name === 'table:covered-table-cell' ? '-' : c.text))),
    ).toEqual([
      ['wide', '-', 'c1'],
      ['tall', 'b2', 'c2'],
      ['-', 'b3', 'c3'],
    ])
    expect(rows[0][0].attrs['table:number-columns-spanned']).toBe('2')
    expect(rows[1][0].attrs['table:number-rows-spanned']).toBe('2')
    expect(styleProps(roots, rows[0][2].attrs['table:style-name'])).toMatchObject({
      'fo:background-color': '#ffff00',
      'fo:border': '0.5pt solid #000000',
    })
    expect(content).toContain('style:column-width="5.2917cm"')

    // image: copied, sized from wp:extent, listed in the manifest
    const frame = findAll(roots, 'draw:frame')[0]
    expect(nodeAttrs(frame)).toMatchObject({
      'svg:width': '2.54cm',
      'svg:height': '1.27cm',
      'text:anchor-type': 'as-char',
    })
    expect(nodeAttrs(findAll([frame], 'draw:image')[0])['xlink:href']).toBe('Pictures/image1.png')
    expect(await entryNames(result.odt)).toContain('Pictures/image1.png')
    expect(await readEntry(result.odt, 'META-INF/manifest.xml')).toContain(
      'manifest:full-path="Pictures/image1.png" manifest:media-type="image/png"',
    )

    // numeric character references in text and attributes
    expect(paragraphs.some((p) => odfText(p) === 'café & bar \u{1F600}')).toBe(true)
    expect(odfText(findAll([frame], 'svg:desc')[0])).toBe('redédot')

    // page break splits the paragraph; the second half starts a page
    const after = paragraphs.find((p) => odfText(p) === 'after break')!
    expect(styleProps(roots, nodeAttrs(after)['text:style-name'])['fo:break-before']).toBe('page')
    expect(paragraphs.some((p) => odfText(p) === 'before break')).toBe(true)

    // page geometry (US Letter, 0.75in side margins)
    const styles = await readEntry(result.odt, 'styles.xml')
    expect(styles).toContain('fo:page-width="21.59cm"')
    expect(styles).toContain('fo:page-height="27.94cm"')
    expect(styles).toContain('fo:margin-left="1.905cm"')
    expect(styles.indexOf('<style:master-page')).toBeGreaterThan(0)

    expect(result.dropped).toEqual([{ what: 'footnotes', count: 1 }])
  })

  it('round-trips through convertOdtToDocx', async () => {
    const { odt } = await convertDocxToOdt(await fixture())
    await expectValidOdf(odt, ODF_MIME.text)
    const back = await convertOdtToDocx(odt)
    const document = await readEntry(back.docx, 'word/document.xml')
    expect(document).toContain('w:pStyle w:val="Heading1"')
    expect(document).toContain('w:pStyle w:val="Heading2"')
    expect(document).toContain('Quarterly Report')
    expect(document).toContain('<w:b/>')
    expect(document).toContain('<w:i/>')
    // list membership: five list paragraphs, two numbering instances
    const numPrs = [...document.matchAll(/<w:numId w:val="(\d+)"\/>/g)].map((m) => m[1])
    expect(numPrs).toHaveLength(5)
    expect(new Set(numPrs).size).toBe(2)
    expect(document).toMatch(/<w:ilvl w:val="1"\/>/)
    // table text and spans
    expect(document).toContain('<w:tbl>')
    for (const text of ['wide', 'tall', 'b3', 'c3']) expect(document).toContain(`>${text}<`)
    expect(document).toContain('<w:gridSpan w:val="2"/>')
    expect(document).toContain('<w:vMerge w:val="restart"/>')
    // image and link
    expect((await entryNames(back.docx)).some((name) => name.startsWith('word/media/'))).toBe(true)
    expect(document).toContain('<w:hyperlink')
    expect(back.dropped).toEqual([])
  })

  it('rejects a package that is not a Word document', async () => {
    await expect(convertDocxToOdt(await buildZip({ 'a.txt': 'x' }))).rejects.toMatchObject({
      code: 'unreadable',
    })
    await expect(convertDocxToOdt(new Uint8Array([1, 2, 3]))).rejects.toMatchObject({
      code: 'unreadable',
    })
  })

  it.skipIf(!hasSoffice())('opens in LibreOffice (headless pdf)', async () => {
    const { odt } = await convertDocxToOdt(await fixture())
    expect(sofficeToPdf(odt, 'odt')).toBe(true)
  })
})
