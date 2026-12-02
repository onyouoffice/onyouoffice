import { describe, expect, it } from 'vitest'
import { convertDocxToOdt, convertXlsxToOds, ODF_MIME } from '../src/index'
import { nodeAttrs, nodeChildren, nodeName, parseOdfXml } from '../src/xml'
import {
  CONTENT_TYPES,
  ROOT_RELS,
  buildZip,
  expectValidOdf,
  findAll,
  readEntry,
  rels,
} from './write-fixtures'

const SML =
  'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'

const STYLES =
  `<?xml version="1.0" encoding="UTF-8"?><styleSheet ${SML}>` +
  '<numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd\\ hh:mm:ss"/></numFmts>' +
  '<fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts>' +
  '<fills count="1"><fill><patternFill patternType="none"/></fill></fills>' +
  '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0"/><xf numFmtId="164" fontId="0" fillId="0" applyNumberFormat="1"/></cellXfs>' +
  '</styleSheet>'

async function xlsx(sheetBody: string): Promise<Uint8Array> {
  return buildZip({
    '[Content_Types].xml': CONTENT_TYPES,
    '_rels/.rels': ROOT_RELS('xl/workbook.xml'),
    'xl/workbook.xml': `<?xml version="1.0" encoding="UTF-8"?><workbook ${SML}><sheets><sheet name="S" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': rels([
      { id: 'rId1', type: 'worksheet', target: 'worksheets/sheet1.xml' },
      { id: 'rId4', type: 'styles', target: 'styles.xml' },
    ]),
    'xl/styles.xml': STYLES,
    'xl/worksheets/sheet1.xml': `<?xml version="1.0" encoding="UTF-8"?><worksheet ${SML}>${sheetBody}</worksheet>`,
  })
}

/** the cells of the first row of the first table, repeats expanded */
function firstRowCells(content: string): Array<Record<string, string>> {
  const table = findAll(parseOdfXml(content)!, 'table:table')[0]
  const row = nodeChildren(table).find((n) => nodeName(n) === 'table:table-row')!
  const out: Array<Record<string, string>> = []
  for (const cell of nodeChildren(row)) {
    const repeat = Number(nodeAttrs(cell)['table:number-columns-repeated'] ?? '1')
    for (let i = 0; i < repeat; i++) out.push(nodeAttrs(cell))
  }
  return out
}

const dropped = (list: Array<{ what: string; count: number }>): Record<string, number> =>
  Object.fromEntries(list.map((d) => [d.what, d.count]))

describe('xlsx → ods value fidelity', () => {
  it('keeps fractional seconds in office:date-value', async () => {
    const base = (Date.UTC(2023, 2, 15, 10, 20, 30) - Date.UTC(1899, 11, 30)) / 86_400_000
    const later = base + 0.375 / 86_400
    const result = await convertXlsxToOds(
      await xlsx(
        '<sheetData><row r="1">' +
          `<c r="A1" s="1"><v>${base}</v></c><c r="B1" s="1"><v>${later}</v></c>` +
          '<c r="C1" t="d"><v>2023-03-15T10:20:30.250Z</v></c>' +
          '<c r="D1" t="d"><v>2023-03-15T10:20:30.000</v></c>' +
          '</row></sheetData>',
      ),
    )
    await expectValidOdf(result.ods, ODF_MIME.spreadsheet)
    const cells = firstRowCells(await readEntry(result.ods, 'content.xml'))
    expect(cells[0]['office:date-value']).toBe('2023-03-15T10:20:30')
    expect(cells[1]['office:date-value']).toBe('2023-03-15T10:20:30.375')
    expect(cells[2]['office:date-value']).toBe('2023-03-15T10:20:30.25')
    expect(cells[3]['office:date-value']).toBe('2023-03-15T10:20:30')
  })

  it('keeps and counts a cell whose formula cannot be translated and has no cached value', async () => {
    const result = await convertXlsxToOds(
      await xlsx(
        '<sheetData><row r="1"><c r="A1"><v>1</v></c><c r="B1"><f>{1,2}</f></c><c r="C1"><v>3</v></c></row></sheetData>',
      ),
    )
    await expectValidOdf(result.ods, ODF_MIME.spreadsheet)
    const content = await readEntry(result.ods, 'content.xml')
    const cells = firstRowCells(content)
    expect(cells[0]['office:value']).toBe('1')
    expect(cells[1]['office:value-type']).toBeUndefined()
    expect(cells[1]['table:formula']).toBeUndefined()
    expect(cells[2]['office:value']).toBe('3')
    expect(dropped(result.dropped)['untranslated-formulas']).toBe(1)
  })
})

describe('xlsx → ods untranslatable formulas', () => {
  it('keeps a trailing formula-only cell that cannot be translated', async () => {
    const result = await convertXlsxToOds(
      await xlsx(
        '<sheetData><row r="1"><c r="A1"><v>1</v></c></row><row r="3"><c r="E3"><f>{1,2}</f></c></row></sheetData>',
      ),
    )
    await expectValidOdf(result.ods, ODF_MIME.spreadsheet)
    const table = findAll(
      parseOdfXml(await readEntry(result.ods, 'content.xml'))!,
      'table:table',
    )[0]
    const rows: Array<Array<Record<string, string>>> = []
    for (const row of nodeChildren(table).filter((n) => nodeName(n) === 'table:table-row')) {
      const cells: Array<Record<string, string>> = []
      for (const cell of nodeChildren(row)) {
        const repeat = Number(nodeAttrs(cell)['table:number-columns-repeated'] ?? '1')
        for (let i = 0; i < repeat; i++) cells.push(nodeAttrs(cell))
      }
      const repeat = Number(nodeAttrs(row)['table:number-rows-repeated'] ?? '1')
      for (let i = 0; i < repeat; i++) rows.push(cells)
    }
    expect(rows).toHaveLength(3)
    expect(rows[2]).toHaveLength(5)
    expect(dropped(result.dropped)['untranslated-formulas']).toBe(1)
  })
})

describe('xlsx → ods work caps', () => {
  it('writes a tall merge on a wide sheet without probing every column of every row', async () => {
    const started = Date.now()
    const result = await convertXlsxToOds(
      await xlsx(
        '<sheetData><row r="1"><c r="XFD1"><v>1</v></c></row></sheetData>' +
          '<mergeCells count="1"><mergeCell ref="A2:A1000000"/></mergeCells>',
      ),
    )
    expect(Date.now() - started).toBeLessThan(30_000)
    const content = await readEntry(result.ods, 'content.xml')
    expect(content).toContain('table:number-rows-spanned="999999"')
  }, 120_000)

  it('drops merges past the per-sheet covered-cell budget', async () => {
    // three 100×8000 merges (800k cells each): the third exceeds the 2M budget
    const merges = ['A1:CV8000', 'CW1:GR8000', 'GS1:KN8000']
    const result = await convertXlsxToOds(
      await xlsx(
        '<sheetData><row r="1"><c r="A1"><v>1</v></c></row></sheetData>' +
          `<mergeCells count="3">${merges.map((ref) => `<mergeCell ref="${ref}"/>`).join('')}</mergeCells>`,
      ),
    )
    const content = await readEntry(result.ods, 'content.xml')
    expect(dropped(result.dropped)['oversized-merges']).toBe(1)
    expect(content.match(/table:number-columns-spanned="100"/g)).toHaveLength(2)
  }, 60_000)

  it('run-length encodes covered cells in rows without values', async () => {
    // a far-right value widens the sheet; covered rows must not be written cell by cell
    const result = await convertXlsxToOds(
      await xlsx(
        '<sheetData><row r="1"><c r="XFD1"><v>1</v></c></row></sheetData>' +
          '<mergeCells count="1"><mergeCell ref="A2:B2000"/></mergeCells>',
      ),
    )
    const content = await readEntry(result.ods, 'content.xml')
    expect(content.length).toBeLessThan(500_000)
    await expectValidOdf(result.ods, ODF_MIME.spreadsheet)
  })
})

const W =
  'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"' +
  ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'

async function docx(body: string): Promise<Uint8Array> {
  return buildZip({
    '[Content_Types].xml': CONTENT_TYPES,
    '_rels/.rels': ROOT_RELS('word/document.xml'),
    'word/document.xml': `<?xml version="1.0" encoding="UTF-8"?><w:document ${W}><w:body>${body}</w:body></w:document>`,
  })
}

describe('docx → odt table caps', () => {
  it('clamps huge gridSpan / gridBefore to the column limit and counts the excess', async () => {
    const cellXml = (text: string, tcPr = ''): string =>
      `<w:tc>${tcPr ? `<w:tcPr>${tcPr}</w:tcPr>` : ''}<w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:tc>`
    const result = await convertDocxToOdt(
      await docx(
        '<w:tbl><w:tblGrid><w:gridCol w:w="2000"/></w:tblGrid>' +
          `<w:tr>${cellXml('wide', '<w:gridSpan w:val="100000000"/>')}${cellXml('past')}</w:tr>` +
          `<w:tr><w:trPr><w:gridBefore w:val="50000000"/></w:trPr>${cellXml('late')}</w:tr>` +
          '<w:tr/>' +
          '</w:tbl><w:p/>',
      ),
    )
    await expectValidOdf(result.odt, ODF_MIME.text)
    const content = await readEntry(result.odt, 'content.xml')
    expect(content.length).toBeLessThan(200_000)
    const table = findAll(parseOdfXml(content)!, 'table:table')[0]
    const columns = findAll([table], 'table:table-column')
    expect(columns).toHaveLength(1024)
    expect(content).toContain('table:number-columns-spanned="1024"')
    expect(content).not.toContain('past')
    expect(content).not.toContain('late')
    expect(dropped(result.dropped)['table-columns-beyond-limit']).toBe(2)
  })
})
