/**
 * Open → Save As → reopen, the way the apps use these filters: an ODF file
 * opens as an OOXML copy, Save As writes ODF back, and that file opens again.
 * Text and basic formatting must survive the whole loop. Fixtures are small
 * hand-written packages.
 */

import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import {
  ODF_MIME,
  convertDocxToOdt,
  convertOdpToPptx,
  convertOdtToDocx,
  convertPptxToOdp,
  convertXlsxToOds,
} from '../src/index'
import {
  CONTENT_TYPES,
  ROOT_RELS,
  buildZip,
  expectValidOdf,
  readEntry,
  rels,
} from './write-fixtures'

const NS =
  'xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"' +
  ' xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"' +
  ' xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0"' +
  ' xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0"' +
  ' xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0"' +
  ' xmlns:presentation="urn:oasis:names:tc:opendocument:xmlns:presentation:1.0"' +
  ' xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0"'

async function odfPackage(mime: string, content: string, styles: string): Promise<Uint8Array> {
  const zip = new JSZip()
  zip.file('mimetype', mime)
  zip.file('content.xml', content)
  zip.file('styles.xml', styles)
  return zip.generateAsync({ type: 'uint8array' })
}

/** the run text of each w:p / a:p, joined */
function paragraphs(xml: string, tag: 'w' | 'a'): string[] {
  const re = tag === 'w' ? /<w:p[\s>][\s\S]*?<\/w:p>/g : /<a:p>[\s\S]*?<\/a:p>/g
  const textRe = tag === 'w' ? /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g : /<a:t>([^<]*)<\/a:t>/g
  return [...xml.matchAll(re)]
    .map((m) => [...m[0].matchAll(textRe)].map((t) => t[1]).join(''))
    .filter((text) => text.length > 0)
}

/** the w:r holding `text`, with its properties */
function runWith(documentXml: string, text: string): string {
  return [...documentXml.matchAll(/<w:r>[\s\S]*?<\/w:r>/g)]
    .map((m) => m[0])
    .find((run) => run.includes(`>${text}<`))!
}

describe('ODT: open, save as .odt, reopen', () => {
  const sample = () =>
    odfPackage(
      ODF_MIME.text,
      `<?xml version="1.0" encoding="UTF-8"?><office:document-content ${NS} office:version="1.3">` +
        '<office:automatic-styles>' +
        '<style:style style:name="T1" style:family="text"><style:text-properties fo:font-weight="bold"/></style:style>' +
        '<style:style style:name="T2" style:family="text"><style:text-properties fo:font-style="italic"/></style:style>' +
        '</office:automatic-styles><office:body><office:text>' +
        '<text:h text:style-name="Heading_20_1" text:outline-level="1">Trip notes</text:h>' +
        '<text:p>Pack <text:span text:style-name="T1">boots</text:span> and a <text:span text:style-name="T2">map</text:span>.</text:p>' +
        '<text:p>Second paragraph — café, 서울, 東京.</text:p>' +
        '</office:text></office:body></office:document-content>',
      `<?xml version="1.0" encoding="UTF-8"?><office:document-styles ${NS} office:version="1.3">` +
        '<office:automatic-styles><style:page-layout style:name="PM1"><style:page-layout-properties fo:page-width="21cm" fo:page-height="29.7cm"/></style:page-layout></office:automatic-styles>' +
        '<office:master-styles><style:master-page style:name="Standard" style:page-layout-name="PM1"/></office:master-styles>' +
        '</office:document-styles>',
    )

  it('keeps the text, the heading and bold/italic runs', async () => {
    const opened = await convertOdtToDocx(await sample())
    const { odt } = await convertDocxToOdt(opened.docx)
    await expectValidOdf(odt, ODF_MIME.text)
    const reopened = await convertOdtToDocx(odt)
    const document = await readEntry(reopened.docx, 'word/document.xml')
    expect(paragraphs(document, 'w')).toEqual([
      'Trip notes',
      'Pack boots and a map.',
      'Second paragraph — café, 서울, 東京.',
    ])
    expect(document).toContain('w:pStyle w:val="Heading1"')
    expect(runWith(document, 'boots')).toContain('<w:b/>')
    expect(runWith(document, 'map')).toContain('<w:i/>')
    expect(runWith(document, 'map')).not.toContain('<w:b/>')
    expect(reopened.dropped).toEqual([])
  })
})

describe('ODP: open, save as .odp, reopen', () => {
  const sample = () =>
    odfPackage(
      ODF_MIME.presentation,
      `<?xml version="1.0" encoding="UTF-8"?><office:document-content ${NS} office:version="1.3">` +
        '<office:automatic-styles><style:style style:name="T1" style:family="text"><style:text-properties fo:font-weight="bold"/></style:style></office:automatic-styles>' +
        '<office:body><office:presentation>' +
        '<draw:page draw:name="one"><draw:frame svg:x="2cm" svg:y="2cm" svg:width="20cm" svg:height="3cm"><draw:text-box>' +
        '<text:p>Hello <text:span text:style-name="T1">team</text:span></text:p></draw:text-box></draw:frame></draw:page>' +
        '<draw:page draw:name="two"><draw:frame svg:x="2cm" svg:y="6cm" svg:width="20cm" svg:height="3cm"><draw:text-box>' +
        '<text:p>Agenda for Monday</text:p></draw:text-box></draw:frame></draw:page>' +
        '</office:presentation></office:body></office:document-content>',
      `<?xml version="1.0" encoding="UTF-8"?><office:document-styles ${NS} office:version="1.3">` +
        '<office:automatic-styles><style:page-layout style:name="PM1"><style:page-layout-properties fo:page-width="25.4cm" fo:page-height="19.05cm"/></style:page-layout></office:automatic-styles>' +
        '<office:master-styles><style:master-page style:name="Default" style:page-layout-name="PM1"/></office:master-styles>' +
        '</office:document-styles>',
    )

  it('keeps every slide, its text and a bold run', async () => {
    const opened = await convertOdpToPptx(await sample())
    const { odp } = await convertPptxToOdp(opened.pptx)
    await expectValidOdf(odp, ODF_MIME.presentation)
    const reopened = await convertOdpToPptx(odp)
    expect(reopened.slides).toBe(2)
    const slide1 = await readEntry(reopened.pptx, 'ppt/slides/slide1.xml')
    const slide2 = await readEntry(reopened.pptx, 'ppt/slides/slide2.xml')
    expect(paragraphs(slide1, 'a')).toEqual(['Hello team'])
    expect(paragraphs(slide2, 'a')).toEqual(['Agenda for Monday'])
    const teamRun = [...slide1.matchAll(/<a:r>[\s\S]*?<\/a:r>/g)]
      .map((m) => m[0])
      .find((run) => run.includes('>team<'))!
    expect(teamRun).toMatch(/<a:rPr[^>]*\bb="1"/)
    const presentation = await readEntry(reopened.pptx, 'ppt/presentation.xml')
    expect(presentation).toContain('sldSz cx="9144000" cy="6858000"')
  })
})

/**
 * .ods opens through the Sheets sidecar's native importer (not this package),
 * so the reopen half is asserted on the written content.xml: the values, the
 * formula and the bold cell style a reader gets back.
 */
describe('ODS: save as .ods', () => {
  const SML = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
  const sample = () =>
    buildZip({
      '[Content_Types].xml': CONTENT_TYPES,
      '_rels/.rels': ROOT_RELS('xl/workbook.xml'),
      'xl/workbook.xml':
        `<?xml version="1.0" encoding="UTF-8"?><workbook ${SML} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
        '<sheets><sheet name="Budget" sheetId="1" r:id="rId1"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels': rels([
        { id: 'rId1', type: 'worksheet', target: 'worksheets/sheet1.xml' },
        { id: 'rId2', type: 'styles', target: 'styles.xml' },
      ]),
      'xl/styles.xml':
        `<?xml version="1.0" encoding="UTF-8"?><styleSheet ${SML}>` +
        '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
        '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
        '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0"/><xf numFmtId="0" fontId="1" fillId="0" applyFont="1"/></cellXfs></styleSheet>',
      'xl/worksheets/sheet1.xml':
        `<?xml version="1.0" encoding="UTF-8"?><worksheet ${SML}><sheetData>` +
        '<row r="1"><c r="A1" t="inlineStr" s="1"><is><t>Item</t></is></c><c r="B1" t="inlineStr" s="1"><is><t>Cost</t></is></c></row>' +
        '<row r="2"><c r="A2" t="inlineStr"><is><t>Tent</t></is></c><c r="B2"><v>120</v></c></row>' +
        '<row r="3"><c r="A3" t="inlineStr"><is><t>Total</t></is></c><c r="B3"><f>SUM(B2:B2)</f><v>120</v></c></row>' +
        '</sheetData></worksheet>',
    })

  it('writes the sheet, values, formula and bold header', async () => {
    const { ods, dropped } = await convertXlsxToOds(await sample())
    await expectValidOdf(ods, ODF_MIME.spreadsheet)
    expect(dropped).toEqual([])
    const content = await readEntry(ods, 'content.xml')
    expect(content).toContain('table:name="Budget"')
    for (const text of ['Item', 'Cost', 'Tent', 'Total']) expect(content).toContain(`>${text}<`)
    expect(content).toMatch(/office:value-type="float"[^>]*office:value="120"/)
    expect(content).toContain('table:formula="of:=SUM([.B2:.B2])"')
    // the header cells share a bold cell style
    const headerStyle = content.match(/table:style-name="([^"]+)"[^>]*>\s*<text:p>Item</)?.[1]
    expect(headerStyle).toBeTruthy()
    const styleBlock = content.match(
      new RegExp(`<style:style style:name="${headerStyle}"[\\s\\S]*?</style:style>`),
    )?.[0]
    expect(styleBlock).toContain('fo:font-weight="bold"')
  })
})
