/**
 * .rtf → .docx: the parsed RTF model is rebuilt as docx-engine SaveBlocks
 * through the same buildBlankDocx → parseDocx → saveDocx assembly the ODF and
 * PDF importers use, so the output is an ordinary editable Word file.
 */

import {
  buildBlankDocx,
  generateParagraphXml,
  parseDocx,
  saveDocx,
  type CustomNumberingLevel,
  type GeneratedBlock,
  type ParaFormat,
  type Run,
  type SaveBlock,
  type SectionSettings,
} from '@genoffice/docx-engine'
import type { Drops } from './drops'
import { RtfConvertError } from './errors'
import {
  parseRtf,
  type RtfCell,
  type RtfDocument,
  type RtfImage,
  type RtfParagraph,
  type RtfRun,
  type RtfTable,
} from './parse'

export interface RtfToDocxResult {
  docx: Uint8Array
  /** constructs the filter could not represent, with how often each occurred */
  dropped: Array<{ what: string; count: number }>
}

export { RtfConvertError, type RtfConvertErrorReason } from './errors'

const HEADING_MAX = 6

const CELL_GEN_CTX = {
  headingStyleIds: new Map(
    Array.from({ length: HEADING_MAX }, (_, index) => [index + 1, `Heading${index + 1}`] as const),
  ),
  allocateHyperlinkRel: (href: string): string => {
    throw new Error(`hyperlink reached table cell XML: ${href}`)
  },
}

export async function convertRtfToDocx(rtf: Uint8Array): Promise<RtfToDocxResult> {
  if (!looksLikeRtf(rtf)) throw new RtfConvertError('not-rtf')
  const doc = parseRtf(rtf)
  const drops = doc.drops
  const numIds = new Map<string, string>()
  let numCounter = 0
  const numIdOf = (key: string): string => {
    let id = numIds.get(key)
    if (!id) {
      id = String(5000 + ++numCounter)
      numIds.set(key, id)
    }
    return id
  }

  const blocks: SaveBlock[] = []
  for (const block of doc.blocks) {
    if (block.kind === 'table') {
      blocks.push({ kind: 'xml', xml: tableXml(block, drops) })
      continue
    }
    for (const piece of paragraphPieces(block)) {
      if (piece.kind === 'image') {
        blocks.push({
          kind: 'image',
          image: {
            base64: Buffer.from(piece.image.bytes).toString('base64'),
            mime: piece.image.mime,
            widthPx: piece.image.widthPx,
            heightPx: piece.image.heightPx,
            ...(alignOfImage(block) ? { align: alignOfImage(block) } : {}),
          },
        })
        continue
      }
      blocks.push({
        kind: 'generated',
        block: generatedBlock(piece.paragraph, piece.runs, doc, numIdOf),
      })
    }
  }
  // a document that ends on a table needs a paragraph after it
  if (blocks.length === 0 || blocks[blocks.length - 1].kind === 'xml') {
    blocks.push({ kind: 'generated', block: { type: 'paragraph', runs: [] } })
  }

  const numbering = numberingDefs(doc, numIds)
  const section = sectionOf(doc)
  const parsed = await parseDocx(await buildBlankDocx())
  const core: Record<string, string> = {}
  if (doc.title) core.title = doc.title
  if (doc.author) core.creator = doc.author
  const docx = await saveDocx(parsed, blocks, {
    ...(section ? { section } : {}),
    ...(numbering.length > 0 ? { numbering: { newDefs: numbering } } : {}),
    ...(Object.keys(core).length > 0 ? { properties: { core } } : {}),
  })
  return { docx, dropped: drops.list() }
}

function looksLikeRtf(bytes: Uint8Array): boolean {
  // `{\rtf` after optional whitespace / a UTF-8 BOM
  let index = 0
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) index = 3
  while (
    index < bytes.length &&
    (bytes[index] === 0x20 ||
      bytes[index] === 0x0d ||
      bytes[index] === 0x0a ||
      bytes[index] === 0x09)
  )
    index++
  const head = String.fromCharCode(...bytes.subarray(index, index + 5))
  return head === '{\\rtf'
}

type Piece =
  { kind: 'text'; paragraph: RtfParagraph; runs: RtfRun[] } | { kind: 'image'; image: RtfImage }

/** a paragraph with pictures splits around them: docx-engine places new pictures as their own blocks */
function paragraphPieces(paragraph: RtfParagraph): Piece[] {
  const out: Piece[] = []
  let runs: RtfRun[] = []
  let sawImage = false
  for (const inline of paragraph.inlines) {
    if (inline.kind === 'run') runs.push(inline.run)
    else {
      if (runs.some((run) => run.text.trim())) out.push({ kind: 'text', paragraph, runs })
      runs = []
      sawImage = true
      out.push({ kind: 'image', image: inline.image })
    }
  }
  if (!sawImage || runs.some((run) => run.text.trim())) out.push({ kind: 'text', paragraph, runs })
  return out
}

function alignOfImage(paragraph: RtfParagraph): 'left' | 'center' | 'right' | undefined {
  const align = paragraph.format.align
  return align === 'center' || align === 'right' ? align : undefined
}

function toRun(run: RtfRun, allowLinks: boolean): Run {
  const out: Run = { text: run.text }
  if (run.bold) out.bold = true
  if (run.italic) out.italic = true
  if (run.underline) out.underline = true
  if (run.strike) out.strike = true
  if (run.sizeHalfPoints !== undefined) out.sizeHalfPoints = run.sizeHalfPoints
  if (run.color) out.color = run.color
  if (run.font) {
    out.font = run.font
    out.fontAscii = run.font
  }
  if (run.highlight) out.highlight = run.highlight
  if (run.shading) out.shading = run.shading
  if (run.vertAlign) out.vertAlign = run.vertAlign
  if (run.caps) out.caps = run.caps
  if (run.href && allowLinks) out.link = { href: run.href }
  return out
}

function paraFormat(paragraph: RtfParagraph): ParaFormat | undefined {
  const source = paragraph.format
  const out: ParaFormat = {}
  if (source.align) out.align = source.align
  if (source.indentLeft !== undefined) out.indentLeft = source.indentLeft
  if (source.indentRight !== undefined) out.indentRight = source.indentRight
  if (source.indentFirstLine !== undefined) out.indentFirstLine = source.indentFirstLine
  if (source.spaceBefore !== undefined) out.spaceBefore = source.spaceBefore
  if (source.spaceAfter !== undefined) out.spaceAfter = source.spaceAfter
  if (source.lineSpacing !== undefined) out.lineSpacing = source.lineSpacing
  if (source.lineRule && source.lineTwips !== undefined) {
    out.lineRule = source.lineRule
    out.lineRawTwips = source.lineTwips
  }
  if (source.keepNext) out.keepNext = true
  if (source.keepLines) out.keepLines = true
  if (source.pageBreakBefore) out.pageBreakBefore = true
  return Object.keys(out).length > 0 ? out : undefined
}

function generatedBlock(
  paragraph: RtfParagraph,
  runs: RtfRun[],
  doc: RtfDocument,
  numIdOf: (key: string) => string,
): GeneratedBlock {
  const block: GeneratedBlock = { type: 'paragraph', runs: runs.map((run) => toRun(run, true)) }
  const format = paraFormat(paragraph)
  if (format) block.format = format
  if (paragraph.headingLevel !== undefined) {
    block.type = 'heading'
    block.level = paragraph.headingLevel
  }
  if (paragraph.list) {
    const level = doc.lists.get(paragraph.list.key)?.get(paragraph.list.ilvl)
    if (block.type !== 'heading') block.type = 'listItem'
    block.list = {
      kind: level?.kind ?? 'bullet',
      numId: numIdOf(paragraph.list.key),
      ilvl: paragraph.list.ilvl,
    }
  }
  return block
}

function numberingDefs(
  doc: RtfDocument,
  numIds: Map<string, string>,
): Array<{ numId: string; kind: 'bullet' | 'ordered'; levels?: CustomNumberingLevel[] }> {
  const out: Array<{ numId: string; kind: 'bullet' | 'ordered'; levels?: CustomNumberingLevel[] }> =
    []
  for (const [key, numId] of numIds) {
    const levels = doc.lists.get(key)
    if (!levels) continue
    const maxLevel = Math.max(...levels.keys())
    const defs: CustomNumberingLevel[] = []
    for (let ilvl = 0; ilvl <= maxLevel; ilvl++) {
      const level = levels.get(ilvl)
      const indentLeft = level?.indentLeft ?? 720 * (ilvl + 1)
      const hanging = level?.hanging ?? 360
      if (!level || level.kind === 'bullet') {
        defs.push({ numFmt: 'bullet', lvlText: level?.lvlText || '\u2022', indentLeft, hanging })
      } else {
        defs.push({
          numFmt: level.numFmt,
          lvlText: level.lvlText,
          start: level.start,
          indentLeft,
          hanging,
        })
      }
    }
    const first = levels.get(0) ?? levels.get(Math.min(...levels.keys()))
    out.push({ numId, kind: first?.kind ?? 'bullet', levels: defs })
  }
  return out
}

function sectionOf(doc: RtfDocument): SectionSettings | undefined {
  const page = doc.page
  if (!page || !page.width || !page.height) return undefined
  return {
    pageWidth: page.width,
    pageHeight: page.height,
    orientation: page.landscape || page.width > page.height ? 'landscape' : 'portrait',
    marginTop: page.marginTop ?? 1440,
    marginRight: page.marginRight ?? 1800,
    marginBottom: page.marginBottom ?? 1440,
    marginLeft: page.marginLeft ?? 1800,
    pageBorder: false,
    columns: 1,
  }
}

// -- tables -----------------------------------------------------------------

const BORDERS =
  '<w:top w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:left w:val="single" w:sz="4" w:space="0" w:color="auto"/>' +
  '<w:bottom w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:right w:val="single" w:sz="4" w:space="0" w:color="auto"/>' +
  '<w:insideH w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="auto"/>'

/**
 * RTF rows define their cells by right boundaries, and rows of one table may
 * disagree. The grid is the union of every boundary; a cell spans the grid
 * columns between its left and right edge.
 */
function tableXml(table: RtfTable, drops: Drops): string {
  const edges = new Set<number>()
  for (const row of table.rows) {
    let left = row.left
    edges.add(left)
    for (const cell of row.cells) {
      const right = Math.max(cell.right, left + 1)
      edges.add(right)
      left = right
    }
  }
  const sorted = [...edges].sort((a, b) => a - b)
  const colTw = sorted.slice(1).map((edge, index) => Math.max(1, edge - sorted[index]))
  const parts: string[] = []
  parts.push(
    `<w:tbl><w:tblPr><w:tblW w:w="${colTw.reduce((a, b) => a + b, 0)}" w:type="dxa"/>` +
      `<w:tblBorders>${BORDERS}</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr>`,
  )
  parts.push(
    `<w:tblGrid>${colTw.map((width) => `<w:gridCol w:w="${width}"/>`).join('')}</w:tblGrid>`,
  )
  for (const row of table.rows) {
    parts.push('<w:tr>')
    let left = row.left
    const leading = sorted.indexOf(left)
    if (leading > 0) parts.push(`<w:trPr><w:gridBefore w:val="${leading}"/></w:trPr>`)
    for (const cell of row.cells) {
      const right = Math.max(cell.right, left + 1)
      const span = Math.max(1, sorted.indexOf(right) - sorted.indexOf(left))
      const tcPr: string[] = [`<w:tcW w:w="${right - left}" w:type="dxa"/>`]
      if (span > 1) tcPr.push(`<w:gridSpan w:val="${span}"/>`)
      if (cell.vmerge === 'restart') tcPr.push('<w:vMerge w:val="restart"/>')
      else if (cell.vmerge === 'continue') tcPr.push('<w:vMerge/>')
      if (cell.fill) tcPr.push(`<w:shd w:val="clear" w:color="auto" w:fill="${cell.fill}"/>`)
      parts.push(`<w:tc><w:tcPr>${tcPr.join('')}</w:tcPr>${cellContent(cell, drops)}</w:tc>`)
      left = right
    }
    parts.push('</w:tr>')
  }
  parts.push('</w:tbl>')
  return parts.join('')
}

function cellContent(cell: RtfCell, drops: Drops): string {
  const xml: string[] = []
  for (const paragraph of cell.paragraphs) {
    const runs: RtfRun[] = []
    for (const inline of paragraph.inlines) {
      if (inline.kind === 'run') {
        if (inline.run.href) drops.add('cell-hyperlinks')
        runs.push(inline.run)
      } else drops.add('cell-images')
    }
    if (paragraph.list) drops.add('cell-list-numbering')
    const block: GeneratedBlock = { type: 'paragraph', runs: runs.map((run) => toRun(run, false)) }
    const format = paraFormat(paragraph)
    if (format) block.format = format
    if (paragraph.headingLevel !== undefined) {
      block.type = 'heading'
      block.level = paragraph.headingLevel
    }
    xml.push(generateParagraphXml(block, CELL_GEN_CTX))
  }
  return xml.join('') || '<w:p/>'
}
