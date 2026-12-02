import { describe, expect, it } from 'vitest'
import { convertXlsxToOds, ODF_MIME, toOpenFormula } from '../src/index'
import { parseOdfXml, nodeAttrs, nodeChildren, nodeName, type XNode } from '../src/xml'
import {
  CONTENT_TYPES,
  ROOT_RELS,
  buildZip,
  expectValidOdf,
  hasSoffice,
  odfText,
  readEntry,
  rels,
  sofficeToPdf,
} from './write-fixtures'

const SML =
  'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'

function workbookXml(sheets: Array<{ name: string; state?: string }>, extra = ''): string {
  return (
    `<?xml version="1.0" encoding="UTF-8"?><workbook ${SML}><sheets>` +
    sheets
      .map(
        (s, i) =>
          `<sheet name="${s.name}" sheetId="${i + 1}" r:id="rId${i + 1}"${s.state ? ` state="${s.state}"` : ''}/>`,
      )
      .join('') +
    `</sheets>${extra}</workbook>`
  )
}

const STYLES =
  `<?xml version="1.0" encoding="UTF-8"?><styleSheet ${SML}>` +
  '<numFmts count="4"><numFmt numFmtId="167" formatCode="#,##0.00\\ [$€-407]"/><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/><numFmt numFmtId="165" formatCode="&quot;$&quot;#,##0.00"/><numFmt numFmtId="166" formatCode="#,##0.000"/></numFmts>' +
  '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><i/><sz val="11"/><color rgb="FFFF0000"/><name val="Calibri"/></font></fonts>' +
  '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFFF00"/></patternFill></fill></fills>' +
  '<cellXfs count="9">' +
  '<xf numFmtId="0" fontId="0" fillId="0"/>' + // 0 default
  '<xf numFmtId="164" fontId="0" fillId="0" applyNumberFormat="1"/>' + // 1 date
  '<xf numFmtId="10" fontId="0" fillId="0" applyNumberFormat="1"/>' + // 2 0.00%
  '<xf numFmtId="165" fontId="0" fillId="0" applyNumberFormat="1"/>' + // 3 currency
  '<xf numFmtId="0" fontId="1" fillId="2" applyFont="1" applyFill="1"><alignment horizontal="center"/></xf>' + // 4 bold italic red on yellow
  '<xf numFmtId="166" fontId="0" fillId="0" applyNumberFormat="1"/>' + // 5 #,##0.000
  '<xf numFmtId="20" fontId="0" fillId="0" applyNumberFormat="1"/>' + // 6 h:mm
  '<xf numFmtId="7" fontId="0" fillId="0" applyNumberFormat="1"/>' + // 7 locale currency built-in
  '<xf numFmtId="167" fontId="0" fillId="0" applyNumberFormat="1"/>' + // 8 suffix euro
  '</cellXfs></styleSheet>'

const SHARED =
  `<?xml version="1.0" encoding="UTF-8"?><sst ${SML} count="4" uniqueCount="4">` +
  '<si><t>Name</t></si><si><t xml:space="preserve">two  spaces</t></si><si><r><rPr><b/></rPr><t>Rich</t></r><r><t> text</t></r></si><si><t>Merged</t></si></sst>'

const SHEET1 =
  `<?xml version="1.0" encoding="UTF-8"?><worksheet ${SML}>` +
  '<cols><col min="1" max="1" width="20" customWidth="1"/><col min="3" max="4" width="12" customWidth="1"/></cols>' +
  '<sheetData>' +
  '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s" s="4"><v>1</v></c><c r="C1" t="s"><v>2</v></c></row>' +
  '<row r="2"><c r="A2"><v>10</v></c><c r="B2"><f>A2*2</f><v>20</v></c><c r="C2" s="1"><v>45306</v></c><c r="D2" s="2"><v>0.125</v></c></row>' +
  '<row r="3"><c r="A3"><v>20</v></c><c r="B3"><f t="shared" ref="B3:B4" si="0">A3+$A$2</f><v>30</v></c><c r="C3" s="3"><v>1234.5</v></c><c r="D3" t="b"><v>1</v></c></row>' +
  '<row r="4"><c r="A4"><v>30</v></c><c r="B4"><f t="shared" si="0"/><v>40</v></c><c r="C4" t="inlineStr"><is><t>inline</t></is></c><c r="D4" s="5"><v>1234567.891</v></c></row>' +
  '<row r="5"><c r="A5"><f>SUM(A2:A4)</f><v>60</v></c><c r="B5"><f>Data!B2*2</f><v>14</v></c><c r="C5"><f>\'My Sheet\'!A1+1</f><v>2</v></c><c r="D5"><f>MyName*2</f><v>8</v></c></row>' +
  '<row r="6"><c r="A6" t="str"><f>IF(A2&gt;5,"big","small")</f><v>big</v></c><c r="B6" t="str"><f>CONCATENATE(A1,"!")</f><v>Name!</v></c><c r="C6"><f>_xlfn.STDEV.S(A2:A4)</f><v>10</v></c></row>' +
  '<row r="8" ht="30" customHeight="1"><c r="A8" t="s"><v>3</v></c></row>' +
  '</sheetData>' +
  '<mergeCells count="1"><mergeCell ref="A8:C9"/></mergeCells>' +
  '<conditionalFormatting sqref="A1"><cfRule type="expression" priority="1"><formula>TRUE</formula></cfRule></conditionalFormatting>' +
  '</worksheet>'

const SHEET2 =
  `<?xml version="1.0" encoding="UTF-8"?><worksheet ${SML}><sheetData>` +
  '<row r="2"><c r="B2"><v>7</v></c></row></sheetData></worksheet>'

const SHEET3 =
  `<?xml version="1.0" encoding="UTF-8"?><worksheet ${SML}><sheetData>` +
  '<row r="1"><c r="A1"><v>1</v></c></row></sheetData></worksheet>'

async function fixture(): Promise<Uint8Array> {
  return buildZip({
    '[Content_Types].xml': CONTENT_TYPES,
    '_rels/.rels': ROOT_RELS('xl/workbook.xml'),
    'xl/workbook.xml': workbookXml(
      [{ name: 'Summary' }, { name: 'Data' }, { name: 'My Sheet', state: 'hidden' }],
      '<definedNames><definedName name="MyName">Data!$B$2</definedName></definedNames>',
    ),
    'xl/_rels/workbook.xml.rels': rels([
      { id: 'rId1', type: 'worksheet', target: 'worksheets/sheet1.xml' },
      { id: 'rId2', type: 'worksheet', target: 'worksheets/sheet2.xml' },
      { id: 'rId3', type: 'worksheet', target: 'worksheets/sheet3.xml' },
      { id: 'rId4', type: 'styles', target: 'styles.xml' },
      { id: 'rId5', type: 'sharedStrings', target: 'sharedStrings.xml' },
    ]),
    'xl/styles.xml': STYLES,
    'xl/sharedStrings.xml': SHARED,
    'xl/worksheets/sheet1.xml': SHEET1,
    'xl/worksheets/sheet2.xml': SHEET2,
    'xl/worksheets/sheet3.xml': SHEET3,
  })
}

// -- reading the produced content.xml ------------------------------------------

function find(nodes: XNode[], name: string, out: XNode[] = []): XNode[] {
  for (const node of nodes) {
    if (nodeName(node) === name) out.push(node)
    find(nodeChildren(node), name, out)
  }
  return out
}

/** expand a table into a row-major grid of cells (repeats and covered cells included) */
function grid(
  table: XNode,
): Array<Array<{ attrs: Record<string, string>; text: string; covered: boolean }>> {
  const rows: Array<Array<{ attrs: Record<string, string>; text: string; covered: boolean }>> = []
  for (const row of nodeChildren(table)) {
    if (nodeName(row) !== 'table:table-row') continue
    const cells: Array<{ attrs: Record<string, string>; text: string; covered: boolean }> = []
    for (const cell of nodeChildren(row)) {
      const name = nodeName(cell)
      if (name !== 'table:table-cell' && name !== 'table:covered-table-cell') continue
      const attrs = nodeAttrs(cell)
      const repeat = Number(attrs['table:number-columns-repeated'] ?? '1')
      const text = nodeChildren(cell)
        .filter((p) => nodeName(p) === 'text:p')
        .map((p) => odfText(p))
        .join('\n')
      for (let i = 0; i < repeat; i++)
        cells.push({ attrs, text, covered: name === 'table:covered-table-cell' })
    }
    const rowRepeat = Number(nodeAttrs(row)['table:number-rows-repeated'] ?? '1')
    for (let i = 0; i < rowRepeat; i++) rows.push(cells)
  }
  return rows
}

/**
 * The import-side translator (apps/sheets/native/xlsx-engine/src/odf.rs),
 * ported for the main path: every emitted formula must map back to the A1
 * text the workbook started from.
 */
function rustTranslate(text: string): string | null {
  if (!text.startsWith('of:')) return null
  const body = text.slice(3).replace(/^=/, '').trim()
  let out = ''
  let depth = 0
  for (let i = 0; i < body.length;) {
    const c = body[i]
    const vendor = /^COM\.MICROSOFT\.(CONCAT|TEXTJOIN|IFS|SWITCH|MAXIFS|MINIFS)\(/i.exec(
      body.slice(i),
    )
    if (vendor && !/[\w.]/.test(body[i - 1] ?? '')) {
      out += vendor[1]!.toUpperCase()
      i += vendor[0].length - 1
      continue
    }
    if (c === '[') {
      const close = body.indexOf(']', i)
      if (close < 0) return null
      const parts = body.slice(i + 1, close).split(':')
      let sheet: string | null | undefined
      const refs: string[] = []
      for (const part of parts) {
        const dot = part.lastIndexOf('.')
        if (dot < 0) return null
        let name = part.slice(0, dot).replace(/^\$/, '')
        if (name.startsWith("'")) name = name.slice(1, -1).replace(/''/g, "'")
        const thisSheet = name === '' ? null : name
        if (sheet === undefined) sheet = thisSheet
        else if (thisSheet !== null && thisSheet !== sheet) return null
        refs.push(part.slice(dot + 1))
      }
      const quoted =
        sheet && !/^[A-Za-z_][A-Za-z0-9_]*$/.test(sheet) ? `'${sheet.replace(/'/g, "''")}'` : sheet
      out += (quoted ? `${quoted}!` : '') + refs.join(':')
      i = close + 1
      continue
    }
    if (c === '"') {
      let j = i + 1
      while (j < body.length && !(body[j] === '"' && body[j + 1] !== '"'))
        j += body[j] === '"' ? 2 : 1
      out += body.slice(i, j + 1)
      i = j + 1
      continue
    }
    if ("{}#!$'@".includes(c)) return null
    if (c === '.' && !(/\d/.test(body[i - 1] ?? '') && /\d/.test(body[i + 1] ?? ''))) return null
    if (c === '(') depth++
    if (c === ')') depth--
    out += c === ';' ? ',' : c
    i++
  }
  return depth === 0 ? out : null
}

describe('toOpenFormula', () => {
  it('translates references, ranges, sheets and separators', () => {
    expect(toOpenFormula('SUM(A1:A3)')).toBe('of:=SUM([.A1:.A3])')
    expect(toOpenFormula('=Sheet1!A1+1')).toBe('of:=[$Sheet1.A1]+1')
    expect(toOpenFormula("'My Sheet'!B2:C3")).toBe("of:=[$'My Sheet'.B2:.C3]")
    expect(toOpenFormula('IF(A1>0,"a,b",$B$2)')).toBe('of:=IF([.A1]>0;"a,b";[.$B$2])')
    expect(toOpenFormula('SUM(A:A)')).toBe('of:=SUM([.A:.A])')
    expect(toOpenFormula('SUM(1:3)')).toBe('of:=SUM([.1:.3])')
    expect(toOpenFormula('A1*.5')).toBe('of:=[.A1]*0.5')
    expect(toOpenFormula('AND(TRUE,A1)')).toBe('of:=AND(TRUE();[.A1])')
    expect(toOpenFormula('A1+B1', { rows: 2, cols: 1 })).toBe('of:=[.B3]+[.C3]')
    expect(toOpenFormula('_xlfn.IFNA(A1,0)')).toBe('of:=IFNA([.A1];0)')
  })

  it('writes Excel-only functions under the name LibreOffice reads', () => {
    expect(toOpenFormula('_xlfn.CONCAT(A1,B1)')).toBe('of:=COM.MICROSOFT.CONCAT([.A1];[.B1])')
    expect(toOpenFormula('_xlfn.TEXTJOIN(",",TRUE,A1:A3)')).toBe(
      'of:=COM.MICROSOFT.TEXTJOIN(",";TRUE();[.A1:.A3])',
    )
    expect(toOpenFormula('_xlfn.IFS(A1>0,1,TRUE,0)')).toBe(
      'of:=COM.MICROSOFT.IFS([.A1]>0;1;TRUE();0)',
    )
    expect(toOpenFormula('_xlfn.SWITCH(A1,1,"a","b")')).toBe(
      'of:=COM.MICROSOFT.SWITCH([.A1];1;"a";"b")',
    )
    expect(toOpenFormula('_xlfn.MAXIFS(A1:A3,B1:B3,">0")')).toBe(
      'of:=COM.MICROSOFT.MAXIFS([.A1:.A3];[.B1:.B3];">0")',
    )
    expect(toOpenFormula('_xlfn.MINIFS(A1:A3,B1:B3,">0")')).toBe(
      'of:=COM.MICROSOFT.MINIFS([.A1:.A3];[.B1:.B3];">0")',
    )
  })

  it('gives up on constructs it cannot prove', () => {
    for (const formula of [
      'MyName*2',
      '#N/A',
      '{1,2,3}',
      'Table1[Col]',
      '[1]Sheet1!A1',
      'Sheet1:Sheet3!A1',
      'SUM((A1,B1))',
      'A1:A3 B2:B4',
      '_xlfn.STDEV.S(A1:A3)',
      'CEILING(A1,1)',
      '@A1',
      'SUM(A1',
    ]) {
      expect(toOpenFormula(formula), formula).toBeNull()
    }
    // a shift off the grid
    expect(toOpenFormula('A1', { rows: -1, cols: 0 })).toBeNull()
  })

  it('round-trips through the importer translator', () => {
    for (const formula of [
      'SUM(A1:A3)',
      'Data!B2*2',
      "'My Sheet'!A1+1",
      'IF(A2>5,"big","small")',
      'CONCATENATE(A2,"!;")',
      'SUM(Data!$A$1:$B$2)',
      'A1*3.14',
      'IFS(A1>0,1,A2,0)',
      'TEXTJOIN(",",A1,A2:A3)',
      'CONCAT(A1,B1)',
      'SWITCH(A1,1,"a","b")',
      'MAXIFS(A1:A3,B1:B3,">0")',
      'MINIFS(A1:A3,B1:B3,">0")',
    ]) {
      const odf = toOpenFormula(formula)
      expect(odf, formula).not.toBeNull()
      expect(rustTranslate(odf!), formula).toBe(formula)
    }
  })
})

describe('convertXlsxToOds', () => {
  it('writes sheets, typed values, formulas, styles and merges', async () => {
    const result = await convertXlsxToOds(await fixture())
    await expectValidOdf(result.ods, ODF_MIME.spreadsheet)
    expect(result.sheets).toBe(3)
    const content = await readEntry(result.ods, 'content.xml')
    // calamine reads inter-element whitespace as cell text
    expect(content).not.toMatch(/>\s+</)
    const roots = parseOdfXml(content)!
    const tables = find(roots, 'table:table')
    expect(tables.map((t) => nodeAttrs(t)['table:name'])).toEqual(['Summary', 'Data', 'My Sheet'])

    const g = grid(tables[0])
    // strings, including preserved double spaces and flattened rich text
    expect(g[0][0]).toMatchObject({ text: 'Name' })
    expect(g[0][0].attrs['office:value-type']).toBe('string')
    expect(g[0][1].text).toBe('two  spaces')
    expect(g[0][2].text).toBe('Rich text')
    // numbers / formulas with cached values
    expect(g[1][0].attrs).toMatchObject({ 'office:value-type': 'float', 'office:value': '10' })
    expect(g[1][1].attrs).toMatchObject({ 'table:formula': 'of:=[.A2]*2', 'office:value': '20' })
    // date / percentage / currency / boolean
    expect(g[1][2].attrs).toMatchObject({
      'office:value-type': 'date',
      'office:date-value': '2024-01-15',
    })
    expect(g[1][2].text).toBe('2024-01-15')
    expect(g[1][3].attrs).toMatchObject({
      'office:value-type': 'percentage',
      'office:value': '0.125',
    })
    expect(g[1][3].text).toBe('12.50%')
    expect(g[2][2].attrs).toMatchObject({
      'office:value-type': 'currency',
      'office:currency': 'USD',
      'office:value': '1234.5',
    })
    expect(g[2][2].text).toBe('$1,234.50')
    expect(g[2][3].attrs).toMatchObject({
      'office:value-type': 'boolean',
      'office:boolean-value': 'true',
    })
    expect(g[3][2].text).toBe('inline')
    expect(g[3][3].text).toBe('1,234,567.891')
    // shared formula: master and the shifted follower
    expect(g[2][1].attrs['table:formula']).toBe('of:=[.A3]+[.$A$2]')
    expect(g[3][1].attrs['table:formula']).toBe('of:=[.A4]+[.$A$2]')
    // SUM / cross-sheet / quoted sheet / defined name (dropped, value kept)
    expect(g[4][0].attrs['table:formula']).toBe('of:=SUM([.A2:.A4])')
    expect(g[4][1].attrs['table:formula']).toBe('of:=[$Data.B2]*2')
    expect(g[4][2].attrs['table:formula']).toBe("of:=[$'My Sheet'.A1]+1")
    expect(g[4][3].attrs['table:formula']).toBeUndefined()
    expect(g[4][3].attrs['office:value']).toBe('8')
    // string formula results
    expect(g[5][0].attrs).toMatchObject({
      'table:formula': 'of:=IF([.A2]>5;"big";"small")',
      'office:string-value': 'big',
    })
    expect(g[5][1].attrs).toMatchObject({
      'office:value-type': 'string',
      'office:string-value': 'Name!',
    })
    expect(g[5][2].attrs['table:formula']).toBeUndefined()
    // every written formula re-imports through the Rust translator's rules
    for (const cell of find(roots, 'table:table-cell')) {
      const formula = nodeAttrs(cell)['table:formula']
      if (formula) expect(rustTranslate(formula), formula).not.toBeNull()
    }
    // merge A8:C9 → spanned top-left and covered cells in rows 8 and 9
    expect(g[7][0].attrs).toMatchObject({
      'table:number-columns-spanned': '3',
      'table:number-rows-spanned': '2',
    })
    expect(g[7][0].text).toBe('Merged')
    expect(g[7][1].covered && g[7][2].covered).toBe(true)
    expect(g[8].slice(0, 3).every((cell) => cell.covered)).toBe(true)
    // all rows have the same width
    expect(new Set(g.map((row) => row.length)).size).toBe(1)

    // data styles: date, percentage, currency, grouped number
    expect(content).toMatch(
      /<number:date-style style:name="N\d+"><number:year number:style="long"\/><number:text>-<\/number:text><number:month number:style="long"\/><number:text>-<\/number:text><number:day number:style="long"\/><\/number:date-style>/,
    )
    expect(content).toMatch(
      /<number:percentage-style style:name="N\d+"><number:number number:decimal-places="2" number:min-decimal-places="2" number:min-integer-digits="1"\/><number:text>%<\/number:text>/,
    )
    expect(content).toContain('<number:currency-symbol>$</number:currency-symbol>')
    expect(content).toMatch(/number:decimal-places="3"[^>]*number:grouping="true"/)
    // bold / italic / color / fill / alignment cell style
    expect(content).toMatch(/fo:background-color="#ffff00"/)
    expect(content).toMatch(
      /<style:text-properties fo:font-weight="bold" fo:font-style="italic"[^>]*fo:color="#ff0000"/,
    )
    expect(content).toContain('fo:text-align="center"')
    // column width (20 → 140px → 3.7042cm), the 64px default, the custom row height
    expect(content).toContain('style:column-width="3.7042cm"')
    expect(content).toContain('style:column-width="1.6933cm"')
    expect(content).toContain('style:row-height="30pt"')
    // hidden sheet
    expect(content).toContain('table:display="false"')

    // the second sheet starts with an empty row
    const data = grid(tables[1])
    expect(data[1][1].attrs['office:value']).toBe('7')
    expect(data[0][1].attrs['office:value']).toBeUndefined()

    const dropped = Object.fromEntries(result.dropped.map((d) => [d.what, d.count]))
    expect(dropped['untranslated-formulas']).toBe(2)
    expect(dropped['defined-names']).toBe(1)
    expect(dropped['conditional-formats']).toBe(1)
    expect(dropped['rich-text-formatting']).toBe(1)
  })

  it('honours the 1904 date system and the 1900 leap-year bug', async () => {
    const sheet =
      `<?xml version="1.0" encoding="UTF-8"?><worksheet ${SML}><sheetData><row r="1">` +
      '<c r="A1" s="1"><v>59</v></c><c r="B1" s="1"><v>61</v></c></row></sheetData></worksheet>'
    const build = (pr: string): Promise<Uint8Array> =>
      buildZip({
        '[Content_Types].xml': CONTENT_TYPES,
        '_rels/.rels': ROOT_RELS('xl/workbook.xml'),
        'xl/workbook.xml': workbookXml([{ name: 'S' }]).replace('<sheets>', `${pr}<sheets>`),
        'xl/_rels/workbook.xml.rels': rels([
          { id: 'rId1', type: 'worksheet', target: 'worksheets/sheet1.xml' },
          { id: 'rId4', type: 'styles', target: 'styles.xml' },
        ]),
        'xl/styles.xml': STYLES,
        'xl/worksheets/sheet1.xml': sheet,
      })
    const g1900 = grid(
      find(
        parseOdfXml(await readEntry((await convertXlsxToOds(await build(''))).ods, 'content.xml'))!,
        'table:table',
      )[0],
    )
    await expectValidOdf((await convertXlsxToOds(await build(''))).ods, ODF_MIME.spreadsheet)
    expect(g1900[0][0].attrs['office:date-value']).toBe('1900-02-28')
    expect(g1900[0][1].attrs['office:date-value']).toBe('1900-03-01')
    const out1904 = await convertXlsxToOds(await build('<workbookPr date1904="1"/>'))
    await expectValidOdf(out1904.ods, ODF_MIME.spreadsheet)
    const g1904 = grid(
      find(parseOdfXml(await readEntry(out1904.ods, 'content.xml'))!, 'table:table')[0],
    )
    expect(g1904[0][0].attrs['office:date-value']).toBe('1904-02-29')
  })

  it('writes times, suffix currencies and merges whose anchor has no cell', async () => {
    const sheet =
      `<?xml version="1.0" encoding="UTF-8"?><worksheet ${SML}><sheetData><row r="1">` +
      '<c r="A1" s="6"><v>0.5</v></c><c r="B1" s="7"><v>3</v></c><c r="C1" s="8"><v>9.5</v></c></row></sheetData>' +
      '<mergeCells count="1"><mergeCell ref="D3:E4"/></mergeCells></worksheet>'
    const xlsx = await buildZip({
      '[Content_Types].xml': CONTENT_TYPES,
      '_rels/.rels': ROOT_RELS('xl/workbook.xml'),
      'xl/workbook.xml': workbookXml([{ name: 'S' }]),
      'xl/_rels/workbook.xml.rels': rels([
        { id: 'rId1', type: 'worksheet', target: 'worksheets/sheet1.xml' },
        { id: 'rId4', type: 'styles', target: 'styles.xml' },
      ]),
      'xl/styles.xml': STYLES,
      'xl/worksheets/sheet1.xml': sheet,
    })
    const result = await convertXlsxToOds(xlsx)
    await expectValidOdf(result.ods, ODF_MIME.spreadsheet)
    const content = await readEntry(result.ods, 'content.xml')
    const g = grid(find(parseOdfXml(content)!, 'table:table')[0])
    // a time of day stays a float under a time style (calamine reads time-value as text)
    expect(g[0][0].attrs).toMatchObject({ 'office:value-type': 'float', 'office:value': '0.5' })
    expect(g[0][0].text).toBe('12:00')
    expect(content).toMatch(
      /<number:time-style style:name="N\d+"><number:hours\/><number:text>:<\/number:text><number:minutes number:style="long"\/><\/number:time-style>/,
    )
    // a locale-dependent built-in format is counted, the value kept
    expect(g[0][1].attrs).toMatchObject({ 'office:value-type': 'float', 'office:value': '3' })
    // the bracketed euro symbol stays a suffix
    expect(g[0][2].attrs).toMatchObject({
      'office:value-type': 'currency',
      'office:currency': 'EUR',
    })
    expect(content).toMatch(
      /<number:currency-style style:name="N\d+"><number:number [^>]*\/><number:text> <\/number:text><number:currency-symbol>€<\/number:currency-symbol>/,
    )
    // the merge D3:E4 with no cells: anchor spans, the rest is covered
    expect(g).toHaveLength(4)
    expect(g[2][3].attrs).toMatchObject({
      'table:number-columns-spanned': '2',
      'table:number-rows-spanned': '2',
    })
    expect(g[2][3].covered).toBe(false)
    expect([g[2][4], g[3][3], g[3][4]].every((cell) => cell.covered)).toBe(true)
    expect(Object.fromEntries(result.dropped.map((d) => [d.what, d.count]))).toEqual({
      'number-formats': 1,
    })
  })

  it("keeps each sheet's paper, orientation, margins and fit-to-page", async () => {
    const sheet = (setup: string) =>
      `<?xml version="1.0" encoding="UTF-8"?><worksheet ${SML}>${setup}</worksheet>`
    const ods = await convertXlsxToOds(
      await buildZip({
        '[Content_Types].xml': CONTENT_TYPES,
        '_rels/.rels': ROOT_RELS('xl/workbook.xml'),
        'xl/workbook.xml': workbookXml([{ name: 'Fit' }, { name: 'Wide' }, { name: 'Plain' }]),
        'xl/_rels/workbook.xml.rels': rels([
          { id: 'rId1', type: 'worksheet', target: 'worksheets/sheet1.xml' },
          { id: 'rId2', type: 'worksheet', target: 'worksheets/sheet2.xml' },
          { id: 'rId3', type: 'worksheet', target: 'worksheets/sheet3.xml' },
          { id: 'rId4', type: 'styles', target: 'styles.xml' },
        ]),
        'xl/styles.xml': STYLES,
        'xl/worksheets/sheet1.xml': sheet(
          '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetData/>' +
            '<pageMargins left="0.25" right="0.25" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>' +
            '<pageSetup paperSize="9" orientation="portrait" fitToHeight="0"/>',
        ),
        'xl/worksheets/sheet2.xml': sheet(
          '<sheetData/><pageSetup paperSize="1" orientation="landscape" scale="80"/>',
        ),
        'xl/worksheets/sheet3.xml': sheet('<sheetData/>'),
      }),
    )
    await expectValidOdf(ods.ods, ODF_MIME.spreadsheet)
    const styles = await readEntry(ods.ods, 'styles.xml')
    expect(styles).toContain(
      '<style:page-layout-properties fo:page-width="210mm" fo:page-height="297mm" style:print-orientation="portrait" fo:margin-top="0.75in" fo:margin-bottom="0.75in" fo:margin-left="0.25in" fo:margin-right="0.25in" style:writing-mode="lr-tb" style:scale-to-X="1" style:scale-to-Y="0"/>',
    )
    expect(styles).toContain(
      'fo:page-width="279.4mm" fo:page-height="215.9mm" style:print-orientation="landscape" style:writing-mode="lr-tb" style:scale-to="80%"',
    )
    const content = await readEntry(ods.ods, 'content.xml')
    const masters = [...content.matchAll(/style:master-page-name="([^"]+)"/g)].map((m) => m[1])
    expect(new Set(masters)).toEqual(new Set(['Page1', 'Page2', 'Default']))
  })

  it.skipIf(!hasSoffice())('opens in LibreOffice (headless pdf)', async () => {
    const result = await convertXlsxToOds(await fixture())
    expect(sofficeToPdf(result.ods, 'ods')).toBe(true)
  })
})
