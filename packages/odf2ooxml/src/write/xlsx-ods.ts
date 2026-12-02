/**
 * .xlsx → .ods export filter. The workbook's sheets become `table:table`s in
 * order, with their values typed the way ODF wants them (the value lives in
 * `office:value` / `office:date-value` / `office:boolean-value`, the display
 * text in `text:p`), formulas translated to OpenFormula, number formats as
 * data styles, merges as spans plus covered cells, column widths, row
 * heights, and basic cell styling (bold / italic / underline / font / size /
 * color / fill / horizontal alignment / wrap).
 *
 * The output is shaped for the app's own re-import path (calamine, then
 * apps/sheets/native/xlsx-engine/src/odf.rs): content.xml carries no
 * whitespace between elements (calamine reads it as cell text), and every
 * formula uses the reference syntax odf.rs translates back. A formula that
 * cannot be proven correct keeps only its cached value and is counted in
 * `dropped`; so is everything else the filter leaves out (charts, comments,
 * conditional formats, validation, defined names …).
 */

import { Drops } from '../text'
import { attr, nodeName, type XNode } from '../xml'
import { OdfConvertError } from '../odf'
import { parseCellRef, toOpenFormula } from './formula'
import {
  BUILTIN_FORMATS,
  classifyFormat,
  displayText,
  isoDateValue,
  serialToDate,
  type NumberFormat,
} from './numfmt'
import { OoxmlPackage, child, children, hexColor, intAttr, onOff, path, textContent } from './ooxml'
import {
  AutoStyles,
  ODF_MIME,
  attrsXml,
  buildOdfPackage,
  documentRoot,
  emuToCm,
  escAttr,
  odfTextContent,
  propsElement,
  pt,
} from './package'

export interface XlsxToOdsResult {
  ods: Uint8Array
  sheets: number
  /** constructs the filter could not represent, with how often each occurred */
  dropped: Array<{ what: string; count: number }>
}

interface CellXf {
  numFmtId: number
  fontId: number
  fillId: number
  horizontal?: string
  vertical?: string
  wrap?: boolean
}

interface FontSpec {
  bold?: boolean
  italic?: boolean
  underline?: boolean
  strike?: boolean
  sizePt?: number
  color?: string
  name?: string
}

interface StyleBook {
  numFmts: Map<number, string>
  xfs: CellXf[]
  fonts: FontSpec[]
  fills: Array<string | null>
}

interface SharedFormula {
  row: number
  col: number
  text: string
}

/**
 * Excel's default column width in the units `<col width>` is stored in
 * (character widths *including* the 5px cell padding): 8.43 visible
 * characters of Calibri 11 = 64px.
 */
const DEFAULT_COL_CHARS = 9.140625
/** grid bounds the writer will expand repeated cells to (ODF readers cap here too) */
const MAX_COLS = 16_384
const MAX_ROWS = 1_048_576
/** the largest merge whose covered cells are written out */
const MAX_MERGE_CELLS = 1_000_000
/** covered cells all merges of one sheet may materialize together */
const MAX_SHEET_MERGE_CELLS = 2_000_000

export async function convertXlsxToOds(xlsx: Uint8Array): Promise<XlsxToOdsResult> {
  const pkg = await OoxmlPackage.load(xlsx)
  const drops = new Drops()
  const workbookRel = await pkg.relByType('', 'officeDocument')
  const workbookPath = workbookRel?.target ?? 'xl/workbook.xml'
  const workbook = await pkg.xml(workbookPath)
  if (!workbook || nodeName(workbook) !== 'workbook') throw new OdfConvertError('unreadable')
  const workbookPr = child(workbook, 'workbookPr')
  const date1904Attr = workbookPr ? attr(workbookPr, 'date1904') : undefined
  const date1904 = date1904Attr === '1' || date1904Attr === 'true'
  const workbookRels = await pkg.rels(workbookPath)

  const sharedStrings = await readSharedStrings(pkg, workbookPath, drops)
  const styleBook = await readStyles(pkg, workbookPath)
  if (child(workbook, 'definedNames')) {
    drops.add('defined-names', children(child(workbook, 'definedNames')!, 'definedName').length)
  }

  const auto = new AutoStyles()
  const dataStyles = new DataStyles()
  const cellStyleNames = new Map<number, string>()
  const formatCache = new Map<number, NumberFormat>()
  const formatOf = (xfIndex: number): NumberFormat => {
    const cached = formatCache.get(xfIndex)
    if (cached) return cached
    const xf = styleBook.xfs[xfIndex]
    const id = xf?.numFmtId ?? 0
    const code = styleBook.numFmts.get(id) ?? BUILTIN_FORMATS[id]
    // locale-dependent built-ins (5-8 currency, 23-36 / 50-81 East Asian
    // dates, 41-44 accounting) have no fixed code to map
    if (code === undefined && id !== 0) drops.add('number-formats')
    const format = classifyFormat(code ?? 'General')
    if (format.lossy) drops.add('number-format-details')
    formatCache.set(xfIndex, format)
    return format
  }
  const cellStyle = (xfIndex: number): string | undefined => {
    if (xfIndex <= 0 || !styleBook.xfs[xfIndex]) return undefined
    const known = cellStyleNames.get(xfIndex)
    if (known !== undefined) return known || undefined
    const name = cellStyleXml(xfIndex, styleBook, formatOf(xfIndex), auto, dataStyles)
    cellStyleNames.set(xfIndex, name ?? '')
    return name
  }

  const pages = new PageLayouts()
  const tables: string[] = []
  const sheetNodes = children(child(workbook, 'sheets') ?? {}, 'sheet')
  for (const sheetNode of sheetNodes) {
    const name = attr(sheetNode, 'name') ?? `Sheet${tables.length + 1}`
    const rid = attr(sheetNode, 'r:id')
    const rel = rid ? workbookRels.get(rid) : undefined
    if (!rel || !rel.type.endsWith('/worksheet')) {
      // chart sheets / dialog sheets have no table representation
      drops.add('non-worksheet-sheets')
      continue
    }
    const sheet = await pkg.xml(rel.target)
    if (!sheet) {
      drops.add('unreadable-sheets')
      continue
    }
    const state = attr(sheetNode, 'state')
    tables.push(
      sheetXml(name, state === 'hidden' || state === 'veryHidden', sheet, {
        pkg,
        drops,
        sharedStrings,
        styleBook,
        auto,
        formatOf,
        cellStyle,
        date1904,
        pages,
      }),
    )
  }
  if (tables.length === 0) throw new OdfConvertError('unreadable')

  const content = documentRoot(
    'document-content',
    `<office:automatic-styles>${dataStyles.xml()}${auto.xml()}</office:automatic-styles>` +
      `<office:body><office:spreadsheet>${tables.join('')}</office:spreadsheet></office:body>`,
  )
  const ods = await buildOdfPackage({
    mime: ODF_MIME.spreadsheet,
    contentXml: content,
    stylesXml: stylesXml(styleBook, pages),
    meta: await pkg.coreMeta(),
  })
  return { ods, sheets: tables.length, dropped: drops.list() }
}

// -- workbook parts -----------------------------------------------------------

async function readSharedStrings(
  pkg: OoxmlPackage,
  workbookPath: string,
  drops: Drops,
): Promise<string[]> {
  const rel = await pkg.relByType(workbookPath, 'sharedStrings')
  const root = await pkg.xml(rel?.target ?? 'xl/sharedStrings.xml')
  if (!root) return []
  const out: string[] = []
  for (const si of children(root, 'si')) {
    const runs = children(si, 'r')
    if (runs.some((run) => child(run, 'rPr'))) drops.add('rich-text-formatting')
    out.push(stringItemText(si))
  }
  return out
}

/** the text of an `si` / `is` item: its `t`, or its runs' `t`s (phonetic runs excluded) */
function stringItemText(item: XNode): string {
  let out = ''
  for (const c of children(item)) {
    const name = nodeName(c)
    if (name === 't') out += decodeEscapes(textContent(c))
    else if (name === 'r') {
      const t = child(c, 't')
      if (t) out += decodeEscapes(textContent(t))
    }
  }
  return out
}

/** SpreadsheetML escapes characters XML cannot carry as `_xHHHH_` */
function decodeEscapes(text: string): string {
  return text.replace(/_x([0-9A-Fa-f]{4})_/g, (_, hex: string) =>
    String.fromCharCode(parseInt(hex, 16)),
  )
}

async function readStyles(pkg: OoxmlPackage, workbookPath: string): Promise<StyleBook> {
  const book: StyleBook = { numFmts: new Map(), xfs: [], fonts: [], fills: [] }
  const rel = await pkg.relByType(workbookPath, 'styles')
  const root = await pkg.xml(rel?.target ?? 'xl/styles.xml')
  if (!root) return book
  for (const numFmt of children(child(root, 'numFmts') ?? {}, 'numFmt')) {
    const id = intAttr(numFmt, 'numFmtId')
    const code = attr(numFmt, 'formatCode')
    if (id !== null && code !== undefined) book.numFmts.set(id, code)
  }
  for (const font of children(child(root, 'fonts') ?? {}, 'font')) {
    const spec: FontSpec = {}
    if (onOff(child(font, 'b'))) spec.bold = true
    if (onOff(child(font, 'i'))) spec.italic = true
    if (onOff(child(font, 'strike'))) spec.strike = true
    const u = child(font, 'u')
    if (u && attr(u, 'val') !== 'none') spec.underline = true
    const sz = Number(attr(child(font, 'sz') ?? {}, 'val'))
    if (Number.isFinite(sz) && sz > 0) spec.sizePt = sz
    const color = hexColor(attr(child(font, 'color') ?? {}, 'rgb'))
    if (color) spec.color = color
    const name = attr(child(font, 'name') ?? {}, 'val')
    if (name) spec.name = name
    book.fonts.push(spec)
  }
  for (const fill of children(child(root, 'fills') ?? {}, 'fill')) {
    const pattern = child(fill, 'patternFill')
    const color =
      pattern && attr(pattern, 'patternType') === 'solid'
        ? hexColor(attr(child(pattern, 'fgColor') ?? {}, 'rgb'))
        : null
    book.fills.push(color)
  }
  for (const xf of children(child(root, 'cellXfs') ?? {}, 'xf')) {
    const alignment = child(xf, 'alignment')
    book.xfs.push({
      numFmtId: intAttr(xf, 'numFmtId') ?? 0,
      fontId: intAttr(xf, 'fontId') ?? 0,
      fillId: intAttr(xf, 'fillId') ?? 0,
      horizontal: alignment ? attr(alignment, 'horizontal') : undefined,
      vertical: alignment ? attr(alignment, 'vertical') : undefined,
      wrap: alignment ? ['1', 'true'].includes(attr(alignment, 'wrapText') ?? '') : undefined,
    })
  }
  return book
}

// -- styles -----------------------------------------------------------------------

/** data styles, deduplicated by their rendered XML */
class DataStyles {
  private byXml = new Map<string, string>()
  private out: string[] = []

  name(styleXml: string): string {
    const known = this.byXml.get(styleXml)
    if (known) return known
    const name = `N${this.out.length + 1}`
    this.byXml.set(styleXml, name)
    this.out.push(styleXml.replace('{{name}}', name))
    return name
  }

  xml(): string {
    return this.out.join('')
  }
}

const H_ALIGN: Record<string, string> = {
  left: 'start',
  center: 'center',
  centerContinuous: 'center',
  right: 'end',
  justify: 'justify',
  distributed: 'justify',
}
const V_ALIGN: Record<string, string> = { top: 'top', center: 'middle', bottom: 'bottom' }

/** the `table-cell` automatic style for a cellXfs entry; undefined when it equals the default */
function cellStyleXml(
  xfIndex: number,
  book: StyleBook,
  format: NumberFormat,
  auto: AutoStyles,
  dataStyles: DataStyles,
): string | undefined {
  const xf = book.xfs[xfIndex]
  const base = book.fonts[0] ?? {}
  const font = book.fonts[xf.fontId] ?? {}
  const fill = book.fills[xf.fillId] ?? null
  const cellProps = propsElement('style:table-cell-properties', {
    'fo:background-color': fill ?? undefined,
    'fo:wrap-option': xf.wrap ? 'wrap' : undefined,
    'style:vertical-align': xf.vertical ? V_ALIGN[xf.vertical] : undefined,
  })
  const align = xf.horizontal ? H_ALIGN[xf.horizontal] : undefined
  const paraProps = propsElement('style:paragraph-properties', {
    'fo:text-align': align,
  })
  const textProps = propsElement('style:text-properties', {
    'fo:font-weight': font.bold ? 'bold' : undefined,
    'fo:font-style': font.italic ? 'italic' : undefined,
    'style:text-underline-style': font.underline ? 'solid' : undefined,
    'style:text-underline-width': font.underline ? 'auto' : undefined,
    'style:text-underline-color': font.underline ? 'font-color' : undefined,
    'style:text-line-through-style': font.strike ? 'solid' : undefined,
    'fo:font-size':
      font.sizePt !== undefined && font.sizePt !== base.sizePt ? pt(font.sizePt) : undefined,
    'fo:color': font.color && font.color !== base.color ? font.color : undefined,
    'fo:font-family': font.name && font.name !== base.name ? font.name : undefined,
  })
  const dataStyle = format.styleXml ? dataStyles.name(format.styleXml) : undefined
  if (!cellProps && !paraProps && !textProps && !dataStyle) return undefined
  return auto.get(
    'table-cell',
    'ce',
    cellProps + paraProps + textProps,
    attrsXml({ 'style:parent-style-name': 'Default', 'style:data-style-name': dataStyle }),
  )
}

// -- page setup -------------------------------------------------------------------

/** Excel paper size codes the filter maps, as [width, height] in millimetres. */
const PAPER_MM: Record<string, [number, number]> = {
  '1': [215.9, 279.4], // Letter
  '5': [215.9, 355.6], // Legal
  '8': [297, 420], // A3
  '9': [210, 297], // A4
  '11': [148, 210], // A5
  '13': [182, 257], // B5 (JIS)
}

/**
 * One page layout + master page per distinct sheet page setup. Sheets with no
 * setup share "Default", which keeps the application's own page defaults.
 */
class PageLayouts {
  private readonly layouts = new Map<string, string>()

  /** The master page name for a sheet's page setup. */
  masterFor(props: string | undefined): string {
    if (!props) return 'Default'
    let name = this.layouts.get(props)
    if (!name) {
      name = `Page${this.layouts.size + 1}`
      this.layouts.set(props, name)
    }
    return name
  }

  xml(): { automatic: string; masters: string } {
    let automatic = ''
    let masters = ''
    for (const [props, name] of this.layouts) {
      automatic += `<style:page-layout style:name="pm-${name}">${props}</style:page-layout>`
      masters += `<style:master-page style:name="${name}" style:page-layout-name="pm-${name}"/>`
    }
    return { automatic, masters }
  }
}

const inchAttr = (value: string | undefined): string | undefined => {
  const n = value === undefined ? NaN : Number(value)
  return Number.isFinite(n) && n >= 0 && n < 100 ? `${+n.toFixed(4)}in` : undefined
}

/** A sheet's paper, orientation, margins and scaling as page-layout properties. */
export function pageLayoutProps(sheet: XNode): string | undefined {
  const setup = child(sheet, 'pageSetup')
  const margins = child(sheet, 'pageMargins')
  const fitToPage = path(sheet, 'sheetPr', 'pageSetUpPr')
  const fit = fitToPage ? ['1', 'true'].includes(attr(fitToPage, 'fitToPage') ?? '') : false
  if (!setup && !margins && !fit) return undefined
  const landscape = setup ? attr(setup, 'orientation') === 'landscape' : false
  const paper = PAPER_MM[(setup && attr(setup, 'paperSize')) ?? '1'] ?? PAPER_MM['1']!
  const [w, h] = landscape ? [paper[1], paper[0]] : paper
  const count = (value: string | undefined): number => {
    const n = value === undefined ? 1 : Number(value)
    return Number.isInteger(n) && n >= 0 && n <= 32767 ? n : 1
  }
  const scale = setup ? Number(attr(setup, 'scale')) : NaN
  return propsElement('style:page-layout-properties', {
    'fo:page-width': `${w}mm`,
    'fo:page-height': `${h}mm`,
    'style:print-orientation': landscape ? 'landscape' : 'portrait',
    'fo:margin-top': margins ? inchAttr(attr(margins, 'top')) : undefined,
    'fo:margin-bottom': margins ? inchAttr(attr(margins, 'bottom')) : undefined,
    'fo:margin-left': margins ? inchAttr(attr(margins, 'left')) : undefined,
    'fo:margin-right': margins ? inchAttr(attr(margins, 'right')) : undefined,
    'style:writing-mode': 'lr-tb',
    ...(fit
      ? {
          'style:scale-to-X': String(count(setup ? attr(setup, 'fitToWidth') : undefined)),
          'style:scale-to-Y': String(count(setup ? attr(setup, 'fitToHeight') : undefined)),
        }
      : Number.isInteger(scale) && scale >= 10 && scale <= 400 && scale !== 100
        ? { 'style:scale-to': `${scale}%` }
        : {}),
  })
}

function stylesXml(book: StyleBook, pages: PageLayouts): string {
  const layouts = pages.xml()
  const base = book.fonts[0] ?? {}
  const text = propsElement('style:text-properties', {
    'fo:font-family': base.name,
    'fo:font-size': base.sizePt !== undefined ? pt(base.sizePt) : undefined,
    'fo:color': base.color,
  })
  return documentRoot(
    'document-styles',
    '<office:styles>' +
      `<style:default-style style:family="table-cell">${text}</style:default-style>` +
      `<style:style style:name="Default" style:family="table-cell">${text}</style:style>` +
      '</office:styles>' +
      '<office:automatic-styles><style:page-layout style:name="pm1"><style:page-layout-properties style:writing-mode="lr-tb"/></style:page-layout>' +
      `${layouts.automatic}</office:automatic-styles>` +
      '<office:master-styles><style:master-page style:name="Default" style:page-layout-name="pm1"/>' +
      `${layouts.masters}</office:master-styles>`,
  )
}

// -- sheets -----------------------------------------------------------------------

interface SheetContext {
  pkg: OoxmlPackage
  drops: Drops
  sharedStrings: string[]
  styleBook: StyleBook
  auto: AutoStyles
  formatOf: (xf: number) => NumberFormat
  cellStyle: (xf: number) => string | undefined
  date1904: boolean
  pages: PageLayouts
}

interface CellOut {
  col: number
  xml: string
}

function sheetXml(name: string, hidden: boolean, sheet: XNode, ctx: SheetContext): string {
  const { drops, auto } = ctx
  // things on the sheet the filter does not carry
  const unsupported: Array<[string, string]> = [
    ['conditionalFormatting', 'conditional-formats'],
    ['dataValidations', 'data-validation'],
    ['hyperlinks', 'hyperlinks'],
    ['autoFilter', 'autofilter'],
    ['drawing', 'drawings'],
    ['legacyDrawing', 'comments'],
    ['tableParts', 'tables'],
    ['sheetProtection', 'protection'],
  ]
  for (const [element, what] of unsupported) if (child(sheet, element)) drops.add(what)
  const pane = path(sheet, 'sheetViews', 'sheetView', 'pane')
  if (pane) drops.add('freeze-panes')

  // merges: top-left → span, every other cell → covered
  const spans = new Map<string, { cols: number; rows: number }>()
  const covered = new Set<string>()
  /** row → its rightmost merged column; past it a row holds no merge parts */
  const coveredRows = new Map<number, number>()
  let maxCol = 0
  let maxRow = 0
  let mergeBudget = MAX_SHEET_MERGE_CELLS
  for (const mergeCell of children(child(sheet, 'mergeCells') ?? {}, 'mergeCell')) {
    const [a, b] = (attr(mergeCell, 'ref') ?? '').split(':')
    const start = parseCellRef(a ?? '')
    const end = parseCellRef(b ?? a ?? '')
    if (!start || !end || end.col < start.col || end.row < start.row) continue
    // every covered position is materialized; a sheet-sized merge would not fit
    const area = (end.col - start.col + 1) * (end.row - start.row + 1)
    if (area > MAX_MERGE_CELLS || area > mergeBudget) {
      drops.add('oversized-merges')
      continue
    }
    mergeBudget -= area
    spans.set(`${start.row}:${start.col}`, {
      cols: end.col - start.col + 1,
      rows: end.row - start.row + 1,
    })
    for (let r = start.row; r <= end.row; r++) {
      for (let c = start.col; c <= end.col; c++) {
        if (r !== start.row || c !== start.col) covered.add(`${r}:${c}`)
      }
      // rows holding any part of a merge are written cell by cell up to its right edge
      coveredRows.set(r, Math.max(coveredRows.get(r) ?? 0, end.col))
    }
    maxCol = Math.max(maxCol, end.col)
    maxRow = Math.max(maxRow, end.row)
  }

  // columns
  const format = child(sheet, 'sheetFormatPr')
  const defaultChars = Number(attr(format ?? {}, 'defaultColWidth')) || DEFAULT_COL_CHARS
  const colSpecs: Array<{
    min: number
    max: number
    widthChars: number | null
    hidden: boolean
    style?: string
  }> = []
  for (const col of children(child(sheet, 'cols') ?? {}, 'col')) {
    const min = intAttr(col, 'min')
    const max = intAttr(col, 'max')
    if (min === null || max === null || min < 1 || max < min) continue
    const width = Number(attr(col, 'width'))
    colSpecs.push({
      min,
      max: Math.min(max, MAX_COLS),
      widthChars: Number.isFinite(width) && width > 0 ? width : null,
      hidden: onOff(col, 'hidden') === true && attr(col, 'hidden') !== undefined,
      style: ctx.cellStyle(intAttr(col, 'style') ?? 0),
    })
  }

  // rows and cells
  const shared = new Map<string, SharedFormula>()
  const rows: Array<{ row: number; cells: CellOut[]; style?: string; hidden: boolean }> = []
  let nextRow = 1
  for (const rowNode of children(child(sheet, 'sheetData') ?? {}, 'row')) {
    const rowIndex = intAttr(rowNode, 'r') ?? nextRow
    nextRow = rowIndex + 1
    if (rowIndex < 1 || rowIndex > MAX_ROWS) continue
    const cells: CellOut[] = []
    let nextCol = 1
    for (const cell of children(rowNode, 'c')) {
      const ref = attr(cell, 'r')
      const parsed = ref ? parseCellRef(ref) : { col: nextCol, row: rowIndex }
      if (!parsed) continue
      nextCol = parsed.col + 1
      const xml = cellXml(cell, parsed.row, parsed.col, shared, spans, ctx)
      if (xml === null) continue
      if (covered.has(`${parsed.row}:${parsed.col}`)) {
        if (/office:value-type/.test(xml)) drops.add('merged-hidden-values')
        continue
      }
      cells.push({ col: parsed.col, xml })
      maxCol = Math.max(maxCol, parsed.col)
    }
    const ht = Number(attr(rowNode, 'ht'))
    const custom = attr(rowNode, 'customHeight')
    const style =
      Number.isFinite(ht) && ht > 0 && (custom === '1' || custom === 'true')
        ? auto.get(
            'table-row',
            'ro',
            `<style:table-row-properties style:row-height="${pt(ht)}" style:use-optimal-row-height="false" fo:break-before="auto"/>`,
          )
        : undefined
    const rowHidden = attr(rowNode, 'hidden') === '1' || attr(rowNode, 'hidden') === 'true'
    if (cells.length > 0 || style || rowHidden) {
      rows.push({ row: rowIndex, cells, style, hidden: rowHidden })
      maxRow = Math.max(maxRow, rowIndex)
    }
  }
  maxCol = Math.max(1, maxCol, ...colSpecs.map((spec) => (spec.max < MAX_COLS ? spec.max : 0)))

  // -- serialize ---------------------------------------------------------------
  const tableStyle = auto.get(
    'table',
    'ta',
    `<style:table-properties table:display="${hidden ? 'false' : 'true'}" style:writing-mode="lr-tb"/>`,
    ` style:master-page-name="${ctx.pages.masterFor(pageLayoutProps(sheet))}"`,
  )
  let out = `<table:table table:name="${escAttr(name)}" table:style-name="${tableStyle}">`
  out += columnsXml(colSpecs, maxCol, defaultChars, auto)

  const rowXml = (row: {
    cells: CellOut[]
    style?: string
    hidden: boolean
    row: number
  }): string => {
    let xml = `<table:table-row${attrsXml({
      'table:style-name': row.style ?? defaultRowStyle(auto),
      'table:visibility': row.hidden ? 'collapse' : undefined,
    })}>`
    let col = 1
    const sorted = [...row.cells].sort((a, b) => a.col - b.col)
    const gap = (until: number): void => {
      xml += blankCellsXml(row.row, col, until, covered, spans, coveredRows.get(row.row) ?? 0)
      col = Math.max(col, until)
    }
    for (const cell of sorted) {
      if (cell.col < col) continue // duplicate reference
      gap(cell.col)
      xml += cell.xml
      col = cell.col + 1
    }
    gap(maxCol + 1)
    return xml + '</table:table-row>'
  }

  let expected = 1
  for (const row of rows) {
    if (row.row > expected)
      out += emptyRows(expected, row.row - 1, maxCol, covered, spans, coveredRows, auto)
    out += rowXml(row)
    expected = row.row + 1
  }
  // merges reaching past the last written row still need their covered cells
  if (maxRow >= expected)
    out += emptyRows(expected, maxRow, maxCol, covered, spans, coveredRows, auto)
  if (rows.length === 0 && maxRow === 0) {
    out += `<table:table-row table:style-name="${defaultRowStyle(auto)}"><table:table-cell/></table:table-row>`
  }
  return out + '</table:table>'
}

function defaultRowStyle(auto: AutoStyles): string {
  return auto.get(
    'table-row',
    'ro',
    '<style:table-row-properties style:use-optimal-row-height="true" fo:break-before="auto"/>',
  )
}

/** rows `from..to` holding no values (their covered cells still have to be written) */
function emptyRows(
  from: number,
  to: number,
  maxCol: number,
  covered: Set<string>,
  spans: Map<string, { cols: number; rows: number }>,
  coveredRows: Map<number, number>,
  auto: AutoStyles,
): string {
  let out = ''
  let r = from
  const style = defaultRowStyle(auto)
  const rowHasCovered = (row: number): boolean => coveredRows.has(row)
  while (r <= to) {
    if (!rowHasCovered(r)) {
      let run = 1
      while (r + run <= to && !rowHasCovered(r + run)) run++
      out +=
        `<table:table-row table:style-name="${style}"${run > 1 ? ` table:number-rows-repeated="${run}"` : ''}>` +
        `<table:table-cell${maxCol > 1 ? ` table:number-columns-repeated="${maxCol}"` : ''}/></table:table-row>`
      r += run
      continue
    }
    out +=
      `<table:table-row table:style-name="${style}">` +
      blankCellsXml(r, 1, maxCol + 1, covered, spans, coveredRows.get(r) ?? 0) +
      '</table:table-row>'
    r++
  }
  return out
}

/**
 * Positions `from..until-1` of a row that have no `<c>` of their own: merge
 * anchors, covered cells and empty cells, runs folded into one repeated cell.
 */
function blankCellsXml(
  row: number,
  from: number,
  until: number,
  covered: Set<string>,
  spans: Map<string, { cols: number; rows: number }>,
  /** the row's rightmost merged column: positions past it are plain empty cells */
  mergeEnd: number,
): string {
  let xml = ''
  let col = from
  const scanEnd = Math.min(until, mergeEnd + 1)
  while (col < scanEnd) {
    const anchor = spanAttrs(spans, row, col)
    if (anchor) {
      // a merge whose top-left cell has no <c> of its own
      xml += `<table:table-cell${anchor}/>`
      col++
      continue
    }
    const isCovered = covered.has(`${row}:${col}`)
    let run = 1
    while (
      col + run < scanEnd &&
      covered.has(`${row}:${col + run}`) === isCovered &&
      !spans.has(`${row}:${col + run}`)
    ) {
      run++
    }
    const element = isCovered ? 'table:covered-table-cell' : 'table:table-cell'
    xml += run > 1 ? `<${element} table:number-columns-repeated="${run}"/>` : `<${element}/>`
    col += run
  }
  if (col < until) {
    const run = until - col
    xml +=
      run > 1 ? `<table:table-cell table:number-columns-repeated="${run}"/>` : '<table:table-cell/>'
  }
  return xml
}

/** the span attributes of a merge anchored at (row, col), or '' */
function spanAttrs(
  spans: Map<string, { cols: number; rows: number }>,
  row: number,
  col: number,
): string {
  const span = spans.get(`${row}:${col}`)
  if (!span) return ''
  return attrsXml({
    'table:number-columns-spanned': span.cols > 1 ? String(span.cols) : undefined,
    'table:number-rows-spanned': span.rows > 1 ? String(span.rows) : undefined,
  })
}

/**
 * Stored column width → cm. The stored value already includes the padding,
 * so pixels are width × max-digit-width (7px for Calibri 11), at 96 dpi.
 */
function colWidthCm(chars: number): string {
  const px = Math.round(chars * 7)
  return emuToCm(Math.round((px / 96) * 914_400))
}

function columnsXml(
  specs: Array<{
    min: number
    max: number
    widthChars: number | null
    hidden: boolean
    style?: string
  }>,
  maxCol: number,
  defaultChars: number,
  auto: AutoStyles,
): string {
  // per-column attributes, then run-length encoded
  type Col = { style: string; hidden: boolean; cellStyle?: string }
  const columnStyle = (chars: number): string =>
    auto.get(
      'table-column',
      'co',
      `<style:table-column-properties fo:break-before="auto" style:column-width="${colWidthCm(chars)}"/>`,
    )
  const defaultCol: Col = { style: columnStyle(defaultChars), hidden: false }
  const cols: Col[] = []
  for (let c = 1; c <= maxCol; c++) cols.push(defaultCol)
  for (const spec of specs) {
    for (let c = spec.min; c <= Math.min(spec.max, maxCol); c++) {
      cols[c - 1] = {
        style: columnStyle(spec.widthChars ?? defaultChars),
        hidden: spec.hidden,
        cellStyle: spec.style,
      }
    }
  }
  let out = ''
  for (let i = 0; i < cols.length;) {
    let run = 1
    const col = cols[i]
    while (
      i + run < cols.length &&
      cols[i + run].style === col.style &&
      cols[i + run].hidden === col.hidden &&
      cols[i + run].cellStyle === col.cellStyle
    ) {
      run++
    }
    out += `<table:table-column${attrsXml({
      'table:style-name': col.style,
      'table:number-columns-repeated': run > 1 ? String(run) : undefined,
      'table:visibility': col.hidden ? 'collapse' : undefined,
      'table:default-cell-style-name': col.cellStyle ?? 'Default',
    })}/>`
    i += run
  }
  return out
}

/**
 * One `c` element → `table:table-cell` XML, or null for a cell with nothing
 * to write (no value, no formula, default style).
 */
function cellXml(
  cell: XNode,
  row: number,
  col: number,
  shared: Map<string, SharedFormula>,
  spans: Map<string, { cols: number; rows: number }>,
  ctx: SheetContext,
): string | null {
  const { drops } = ctx
  const type = attr(cell, 't') ?? 'n'
  const xfIndex = intAttr(cell, 's') ?? 0
  const styleName = ctx.cellStyle(xfIndex)
  const format = ctx.formatOf(xfIndex)
  const vNode = child(cell, 'v')
  const raw = vNode ? textContent(vNode) : undefined

  // -- formula
  let formula: string | null = null
  const f = child(cell, 'f')
  if (f) {
    const fType = attr(f, 't') ?? 'normal'
    const text = textContent(f)
    if (fType === 'array' || fType === 'dataTable') {
      drops.add(fType === 'array' ? 'array-formulas' : 'data-table-formulas')
    } else if (fType === 'shared') {
      const si = attr(f, 'si') ?? ''
      if (text.trim()) {
        shared.set(si, { row, col, text })
        formula = toOpenFormula(text)
      } else {
        const master = shared.get(si)
        formula = master
          ? toOpenFormula(master.text, { rows: row - master.row, cols: col - master.col })
          : null
      }
      if (!formula) drops.add('untranslated-formulas')
    } else if (text.trim()) {
      formula = toOpenFormula(text)
      if (!formula) drops.add('untranslated-formulas')
    }
  }

  // -- value
  const attrs: Record<string, string | undefined> = {
    'table:style-name': styleName,
    'table:formula': formula ?? undefined,
  }
  const span = spans.get(`${row}:${col}`)
  if (span) {
    if (span.cols > 1) attrs['table:number-columns-spanned'] = String(span.cols)
    if (span.rows > 1) attrs['table:number-rows-spanned'] = String(span.rows)
  }
  let paragraphs: string[] | null = null

  if (type === 's' || type === 'inlineStr' || type === 'str') {
    let text: string | undefined
    if (type === 's') text = raw !== undefined ? ctx.sharedStrings[Number(raw)] : undefined
    else if (type === 'inlineStr')
      text = child(cell, 'is') ? stringItemText(child(cell, 'is')!) : undefined
    else text = raw !== undefined ? decodeEscapes(raw) : undefined
    if (text !== undefined) {
      attrs['office:value-type'] = 'string'
      if (formula) attrs['office:string-value'] = text
      paragraphs = text.split('\n')
    }
  } else if (type === 'b') {
    if (raw !== undefined) {
      const value = raw.trim() === '1' || raw.trim().toLowerCase() === 'true'
      attrs['office:value-type'] = 'boolean'
      attrs['office:boolean-value'] = value ? 'true' : 'false'
      paragraphs = [value ? 'TRUE' : 'FALSE']
    }
  } else if (type === 'e') {
    // an error result has no ODF value type; keep its text
    if (raw !== undefined) {
      attrs['office:value-type'] = 'string'
      attrs['office:string-value'] = raw
      paragraphs = [raw]
      if (!formula) drops.add('error-values')
    }
  } else if (type === 'd') {
    if (raw !== undefined && /^\d{4}-\d{2}-\d{2}/.test(raw)) {
      attrs['office:value-type'] = 'date'
      // xsd:dateTime keeps fractional seconds; only redundant trailing zeros go
      attrs['office:date-value'] = raw
        .trim()
        .replace(/Z$/, '')
        .replace(/(\.\d*?)0+$/, '$1')
        .replace(/\.$/, '')
      paragraphs = [raw.slice(0, 10)]
    }
  } else if (raw !== undefined && raw.trim() !== '') {
    const value = Number(raw)
    if (Number.isFinite(value)) {
      Object.assign(attrs, numericValueAttrs(value, format, ctx.date1904, drops))
      // a date that fell back to a plain number displays as one
      const shown =
        attrs['office:value-type'] === 'float' && format.kind === 'date'
          ? { ...format, kind: 'general' as const }
          : format
      paragraphs = [displayText(value, shown, ctx.date1904)]
    }
  }

  // a formula that could not be carried still leaves its (empty) cell, counted above
  if (!paragraphs && !formula && !styleName && !span && !f) return null
  const body = paragraphs
    ? paragraphs.map((p) => `<text:p>${odfTextContent(p)}</text:p>`).join('')
    : ''
  return `<table:table-cell${attrsXml(attrs)}${body ? `>${body}</table:table-cell>` : '/>'}`
}

function numericValueAttrs(
  value: number,
  format: NumberFormat,
  date1904: boolean,
  drops: Drops,
): Record<string, string> {
  const plain = { 'office:value-type': 'float', 'office:value': String(value) }
  switch (format.kind) {
    case 'percentage':
      return { 'office:value-type': 'percentage', 'office:value': String(value) }
    case 'currency':
      return {
        'office:value-type': 'currency',
        ...(format.currencyCode ? { 'office:currency': format.currencyCode } : {}),
        'office:value': String(value),
      }
    case 'date': {
      const date = serialToDate(value, date1904, true)
      if (!date) {
        drops.add('out-of-range-dates')
        return plain
      }
      return { 'office:value-type': 'date', 'office:date-value': isoDateValue(date) }
    }
    case 'time':
      // a time of day stays a float under its time-style: the re-import path
      // (calamine) reads office:time-value as text, and LibreOffice renders a
      // float through a time style the same way
      return plain
    default:
      return plain
  }
}
