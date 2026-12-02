/**
 * .docx → .rtf export. The document is read through docx-engine's parseDocx,
 * whose blocks already carry the style-resolved run and paragraph properties
 * (`effective`), and written as RTF 1.9 restricted to 7-bit ASCII: every
 * character outside it is a `\uN?` escape under `\uc1`.
 *
 * Lists get a real `\listtable` plus a `{\listtext …}` group per item, the
 * fallback readers without list support show as the marker text.
 */

import {
  parseDocx,
  type Block,
  type ParaFormat,
  type Run,
  type TableModel,
} from '@genoffice/docx-engine'
import { countSideParts, Drops } from './drops'

export interface DocxToRtfResult {
  rtf: Uint8Array
  dropped: Array<{ what: string; count: number }>
}

type Effective = NonNullable<Run['effective']>
type EffectivePara = NonNullable<ParaFormat['effective']>

interface LevelInfo {
  numFmt: string
  lvlText: string
  start: number
  indentLeft: number
  hanging: number
}

interface ListInfo {
  ls: number
  listId: number
  levels: Map<number, LevelInfo>
  counters: number[]
}

const DEFAULT_FONT = 'Calibri'
/** usable width of a Letter page with 1in margins, in twips */
const DEFAULT_TABLE_WIDTH = 9360

const NFC: Record<string, number> = {
  decimal: 0,
  upperRoman: 1,
  lowerRoman: 2,
  upperLetter: 3,
  lowerLetter: 4,
  ordinal: 5,
  decimalZero: 22,
  bullet: 23,
  none: 255,
}

const HEADING_SIZES = [32, 26, 24, 22, 22, 22]

export async function convertDocxToRtf(docx: Uint8Array): Promise<DocxToRtfResult> {
  const parsed = await parseDocx(docx)
  const writer = new RtfWriter()
  for (const block of parsed.blocks) {
    if (block.hidden) continue
    writer.block(block)
  }
  countSideParts(parsed, writer.drops)
  const core = parsed.properties?.core ?? {}
  const documentXml: string =
    (parsed as { internal?: { documentXml?: string } }).internal?.documentXml ?? ''
  const rtf = writer.finish({ title: core.title, author: core.creator }, pageOf(documentXml))
  return { rtf: new TextEncoder().encode(rtf), dropped: writer.drops.list() }
}

interface PageSetup {
  width: number
  height: number
  top?: number
  right?: number
  bottom?: number
  left?: number
  landscape: boolean
}

function pageOf(documentXml: string): PageSetup | null {
  const sections = documentXml.match(/<w:sectPr[\s\S]*?<\/w:sectPr>/g)
  const last = sections?.[sections.length - 1]
  if (!last) return null
  const size = /<w:pgSz\b([^>]*)\/?>/.exec(last)?.[1] ?? ''
  const attr = (source: string, name: string): number | undefined => {
    const match = new RegExp(`w:${name}="(-?\\d+)"`).exec(source)
    return match ? Number(match[1]) : undefined
  }
  const width = attr(size, 'w')
  const height = attr(size, 'h')
  if (!width || !height) return null
  const margins = /<w:pgMar\b([^>]*)\/?>/.exec(last)?.[1] ?? ''
  return {
    width,
    height,
    top: attr(margins, 'top'),
    right: attr(margins, 'right'),
    bottom: attr(margins, 'bottom'),
    left: attr(margins, 'left'),
    landscape: /w:orient="landscape"/.test(size),
  }
}

// -- escaping -----------------------------------------------------------------

/** RTF text escape to 7-bit ASCII: `\uN?` per UTF-16 unit (negative above 32767), so astral characters become surrogate pairs */
export function escapeRtfText(text: string): string {
  let out = ''
  for (let index = 0; index < text.length; index++) {
    const ch = text[index]
    const code = text.charCodeAt(index)
    if (ch === '\\' || ch === '{' || ch === '}') out += `\\${ch}`
    else if (ch === '\t') out += '\\tab '
    else if (ch === '\n') out += '\\line '
    else if (ch === '\f') out += '\\page '
    else if (ch === '\v') out += '\\column '
    else if (code === 0xa0) out += '\\~'
    else if (code === 0xad) out += '\\-'
    else if (code === 0x2011) out += '\\_'
    else if (code < 0x20) continue
    else if (code < 0x7f) out += ch
    else out += `\\u${code > 32767 ? code - 65536 : code}?`
  }
  return out
}

/** a field instruction URL: quotes and non-ASCII percent-encoded, backslashes doubled */
function escapeUrl(url: string): string {
  let out = ''
  for (const ch of url) {
    const code = ch.codePointAt(0) ?? 0
    if (ch === '"') out += '%22'
    else if (ch === '\\') out += '\\\\'
    else if (ch === '{' || ch === '}') out += encodeURIComponent(ch)
    else if (code < 0x20 || code > 0x7e) out += encodeURIComponent(ch)
    else out += ch
  }
  return out
}

function hex2(value: number): string {
  return value.toString(16).padStart(2, '0')
}

function romanOf(value: number): string {
  if (value <= 0 || value >= 4000) return String(value)
  const table: Array<[number, string]> = [
    [1000, 'm'],
    [900, 'cm'],
    [500, 'd'],
    [400, 'cd'],
    [100, 'c'],
    [90, 'xc'],
    [50, 'l'],
    [40, 'xl'],
    [10, 'x'],
    [9, 'ix'],
    [5, 'v'],
    [4, 'iv'],
    [1, 'i'],
  ]
  let rest = value
  let out = ''
  for (const [amount, glyph] of table) {
    while (rest >= amount) {
      out += glyph
      rest -= amount
    }
  }
  return out
}

function letterOf(value: number): string {
  if (value <= 0) return String(value)
  const letter = String.fromCharCode(0x61 + ((value - 1) % 26))
  return letter.repeat(Math.floor((value - 1) / 26) + 1)
}

function formatCounter(value: number, numFmt: string): string {
  switch (numFmt) {
    case 'upperRoman':
      return romanOf(value).toUpperCase()
    case 'lowerRoman':
      return romanOf(value)
    case 'upperLetter':
      return letterOf(value).toUpperCase()
    case 'lowerLetter':
      return letterOf(value)
    case 'decimalZero':
      return String(value).padStart(2, '0')
    default:
      return String(value)
  }
}

/** Symbol/Wingdings private-use bullets shown as the Unicode character they draw */
function bulletChar(text: string): string {
  const code = text.codePointAt(0) ?? 0
  if (!text) return '\u2022'
  if (code >= 0xf000 && code <= 0xf0ff) {
    const low = code - 0xf000
    if (low === 0xa7) return '\u25aa'
    if (low === 0x6f) return 'o'
    return '\u2022'
  }
  return text
}

function hasCjk(text: string): boolean {
  return /[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/.test(text)
}

// -- writer ---------------------------------------------------------------------

class RtfWriter {
  readonly drops = new Drops()
  private readonly fonts = new Map<string, number>()
  private readonly colors = new Map<string, number>()
  private readonly lists = new Map<string, ListInfo>()
  private readonly body: string[] = []

  constructor() {
    this.fontIndex(DEFAULT_FONT)
  }

  private fontIndex(name: string): number {
    let index = this.fonts.get(name)
    if (index === undefined) {
      index = this.fonts.size
      this.fonts.set(name, index)
    }
    return index
  }

  private colorIndex(hex: string): number {
    const key = hex.toUpperCase()
    let index = this.colors.get(key)
    if (index === undefined) {
      index = this.colors.size + 1
      this.colors.set(key, index)
    }
    return index
  }

  block(block: Block): void {
    switch (block.type) {
      case 'paragraph':
      case 'heading':
      case 'listItem':
        this.body.push(this.paragraph(block, block.runs ?? [], block.format, false, true), '\n')
        return
      case 'table':
        if (block.table) this.table(block.table)
        else this.drops.add('tables')
        return
      case 'image':
        this.image(block)
        return
      default:
        // the hidden trailing sectPr holder carries no content
        if (
          block.originalXml &&
          /<w:t[\s>]|<m:oMath|<w:object|<w:txbxContent/.test(block.originalXml)
        )
          this.drops.add('unhandled-blocks')
        else if (block.originalXml && /<w:drawing|<w:pict/.test(block.originalXml))
          this.drops.add('drawings')
    }
  }

  // -- paragraphs -----------------------------------------------------------------

  private paragraphControls(
    block: Pick<Block, 'type' | 'level' | 'list'>,
    format: ParaFormat | undefined,
  ): { controls: string; listText: string } {
    const parts: string[] = []
    const effective: EffectivePara | undefined = format?.effective
    if (block.type === 'heading' && block.level) {
      const level = Math.max(1, Math.min(6, block.level))
      parts.push(`\\s${level}\\outlinelevel${level - 1}`)
    }
    const align = format?.align ?? effective?.align
    if (align === 'center') parts.push('\\qc')
    else if (align === 'right') parts.push('\\qr')
    else if (align === 'justify') parts.push('\\qj')
    else if (align === 'distribute') parts.push('\\qd')
    const left = format?.indentLeft ?? effective?.indent.left
    const right = format?.indentRight ?? effective?.indent.right
    const first = format?.indentFirstLine ?? effective?.indent.firstLine
    if (first) parts.push(`\\fi${Math.round(first)}`)
    if (left) parts.push(`\\li${Math.round(left)}`)
    if (right) parts.push(`\\ri${Math.round(right)}`)
    const before = format?.spaceBefore ?? effective?.spacing.before
    const after = format?.spaceAfter ?? effective?.spacing.after
    if (before) parts.push(`\\sb${Math.round(before)}`)
    if (after) parts.push(`\\sa${Math.round(after)}`)
    const line = effective?.spacing.line
    if (format?.lineRule === 'exact' && format.lineRawTwips)
      parts.push(`\\sl-${format.lineRawTwips}\\slmult0`)
    else if (format?.lineRule === 'atLeast' && format.lineRawTwips)
      parts.push(`\\sl${format.lineRawTwips}\\slmult0`)
    else if (format?.lineSpacing) parts.push(`\\sl${Math.round(format.lineSpacing * 240)}\\slmult1`)
    else if (line?.rule === 'exact') parts.push(`\\sl-${line.raw}\\slmult0`)
    else if (line?.rule === 'atLeast') parts.push(`\\sl${line.raw}\\slmult0`)
    else if (line?.rule === 'auto' && line.raw && line.raw !== 240)
      parts.push(`\\sl${line.raw}\\slmult1`)
    if (format?.keepNext ?? effective?.keepNext) parts.push('\\keepn')
    if (format?.keepLines ?? effective?.keepLines) parts.push('\\keep')
    if (format?.pageBreakBefore ?? effective?.pageBreakBefore) parts.push('\\pagebb')
    let listText = ''
    if (block.list) {
      const info = this.listFor(block.list, effective)
      const ilvl = Math.max(0, Math.min(8, block.list.ilvl))
      parts.push(`\\ls${info.ls}\\ilvl${ilvl}`)
      listText = `{\\listtext\\pard\\plain\\f0 ${escapeRtfText(this.marker(info, ilvl))}\\tab}`
    }
    return { controls: parts.join(''), listText }
  }

  private listFor(
    list: NonNullable<Block['list']>,
    effective: EffectivePara | undefined,
  ): ListInfo {
    let info = this.lists.get(list.numId)
    if (!info) {
      info = {
        ls: this.lists.size + 1,
        listId: 1001 + this.lists.size,
        levels: new Map(),
        counters: [],
      }
      this.lists.set(list.numId, info)
    }
    const ilvl = Math.max(0, Math.min(8, list.ilvl))
    if (!info.levels.has(ilvl)) {
      const level = effective?.list?.level
      const bullet = list.kind === 'bullet' || level?.numFmt === 'bullet'
      info.levels.set(ilvl, {
        numFmt: bullet ? 'bullet' : (level?.numFmt ?? 'decimal'),
        lvlText: bullet ? bulletChar(level?.lvlText ?? '') : (level?.lvlText ?? `%${ilvl + 1}.`),
        start: level?.start ?? 1,
        indentLeft: level?.indentLeft ?? 720 * (ilvl + 1),
        hanging: level?.hanging ?? 360,
      })
    }
    return info
  }

  /** the item's marker as Word would draw it: counters per level, deeper levels restart */
  private marker(info: ListInfo, ilvl: number): string {
    const level = info.levels.get(ilvl)!
    if (level.numFmt === 'bullet') return level.lvlText
    if (level.numFmt === 'none') return ''
    const counters = info.counters
    counters[ilvl] = counters[ilvl] === undefined ? level.start : counters[ilvl] + 1
    counters.length = ilvl + 1
    return level.lvlText.replace(/%([1-9])/g, (_, digit: string) => {
      const index = Number(digit) - 1
      const value = counters[index] ?? info.levels.get(index)?.start ?? 1
      return formatCounter(value, info.levels.get(index)?.numFmt ?? 'decimal')
    })
  }

  private paragraph(
    block: Pick<Block, 'type' | 'level' | 'list'>,
    runs: Run[],
    format: ParaFormat | undefined,
    inTable: boolean,
    terminate: boolean,
  ): string {
    const { controls, listText } = this.paragraphControls(block, format)
    const heading = block.type === 'heading' ? Math.max(1, Math.min(6, block.level ?? 1)) : 0
    let out = `\\pard\\plain${inTable ? '\\intbl' : ''}${controls} ${listText}`
    out += this.runs(runs, heading)
    if (terminate) out += '\\par'
    return out
  }

  private runs(runs: Run[], heading: number): string {
    let out = ''
    let index = 0
    while (index < runs.length) {
      const href = runs[index].link?.href
      if (href) {
        let end = index
        let inner = ''
        while (end < runs.length && runs[end].link?.href === href) {
          inner += this.run(runs[end], heading)
          end++
        }
        out += `{\\field{\\*\\fldinst{HYPERLINK "${escapeUrl(href)}"}}{\\fldrslt{${inner}}}}`
        index = end
        continue
      }
      out += this.run(runs[index], heading)
      index++
    }
    return out
  }

  private run(run: Run, heading: number): string {
    if (run.image) return this.pict(run.image.dataUrl, run.image.widthPx, run.image.heightPx) ?? ''
    if (!run.text) return ''
    if (run.vanish) {
      this.drops.add('hidden-text')
      return ''
    }
    const effective: Effective | undefined = run.effective
    const parts: string[] = []
    const cjk = hasCjk(run.text)
    const font =
      (cjk ? (run.eastAsiaFont ?? effective?.fonts.eastAsia) : undefined) ??
      run.fontAscii ??
      run.font ??
      effective?.fonts.ascii ??
      effective?.fonts.eastAsia ??
      DEFAULT_FONT
    parts.push(`\\f${this.fontIndex(font)}`)
    const size =
      run.sizeHalfPoints ?? effective?.sizeHalfPoints ?? (heading ? HEADING_SIZES[heading - 1] : 22)
    parts.push(`\\fs${Math.round(size)}`)
    if (run.bold ?? effective?.bold ?? heading > 0) parts.push('\\b')
    if (run.italic ?? effective?.italic) parts.push('\\i')
    if (run.underline ?? effective?.underline) parts.push('\\ul')
    if (run.strike ?? effective?.strike) parts.push('\\strike')
    const color = run.color ?? effective?.color
    if (color && /^[0-9a-f]{6}$/i.test(color)) parts.push(`\\cf${this.colorIndex(color)}`)
    if (run.highlight && HIGHLIGHT_RGB[run.highlight]) {
      parts.push(`\\highlight${this.colorIndex(HIGHLIGHT_RGB[run.highlight])}`)
    } else {
      const shading = run.shading ?? effective?.shading
      if (shading && /^[0-9a-f]{6}$/i.test(shading))
        parts.push(`\\chcbpat${this.colorIndex(shading)}`)
    }
    const vert = run.vertAlign ?? effective?.vertAlign
    if (vert === 'superscript') parts.push('\\super')
    else if (vert === 'subscript') parts.push('\\sub')
    const caps = run.caps ?? effective?.caps
    if (caps === 'all') parts.push('\\caps')
    else if (caps === 'small') parts.push('\\scaps')
    return `{${parts.join('')} ${escapeRtfText(run.text)}}`
  }

  // -- tables -----------------------------------------------------------------------

  private table(table: TableModel): void {
    const columns = Math.max(
      table.colWidthsTwips?.length ?? 0,
      table.colWidthsPct?.length ?? 0,
      ...table.rows.map((row) => row.reduce((sum, cell) => sum + (cell.colSpan ?? 1), 0)),
      1,
    )
    const widths: number[] = []
    for (let index = 0; index < columns; index++) {
      const twips = table.colWidthsTwips?.[index]
      const pct = table.colWidthsPct?.[index]
      widths.push(
        Math.max(
          1,
          Math.round(
            twips ??
              (pct !== undefined
                ? (pct * DEFAULT_TABLE_WIDTH) / 100
                : DEFAULT_TABLE_WIDTH / columns),
          ),
        ),
      )
    }
    const border =
      '\\clbrdrt\\brdrs\\brdrw10\\clbrdrl\\brdrs\\brdrw10\\clbrdrb\\brdrs\\brdrw10\\clbrdrr\\brdrs\\brdrw10'
    for (const row of table.rows) {
      let column = 0
      let left = 0
      const defs: string[] = []
      const contents: string[] = []
      for (const cell of row) {
        const span = Math.max(1, cell.colSpan ?? 1)
        const width = widths.slice(column, column + span).reduce((sum, value) => sum + value, 0)
        column += span
        if (cell.gridGap) {
          // a w:gridBefore/w:gridAfter placeholder: an indent, not a cell
          if (defs.length === 0) left += width
          continue
        }
        let def = border
        if (cell.vMerge === 'restart') def += '\\clvmgf'
        else if (cell.vMerge === 'continue') def += '\\clvmrg'
        if (cell.fill && /^[0-9a-f]{6}$/i.test(cell.fill))
          def += `\\clcbpat${this.colorIndex(cell.fill)}`
        defs.push(`${def}\\cellx${widths.slice(0, column).reduce((sum, value) => sum + value, 0)}`)
        if (cell.nestedTables?.length) this.drops.add('nested-tables', cell.nestedTables.length)
        const paragraphs =
          cell.richParas ?? cell.paras.map((text) => ({ runs: [{ text }] }) as { runs: Run[] })
        const cellText: string[] = []
        if (cell.vMerge === 'continue' || paragraphs.length === 0) {
          cellText.push('\\pard\\plain\\intbl ')
        } else {
          paragraphs.forEach((paragraph, index) => {
            const format = paragraph as ParaFormat
            const list =
              'list' in paragraph ? (paragraph as { list?: Block['list'] }).list : undefined
            const text = this.paragraph(
              { type: list ? 'listItem' : 'paragraph', list },
              paragraph.runs,
              format,
              true,
              index < paragraphs.length - 1,
            )
            cellText.push(text)
          })
        }
        contents.push(`${cellText.join('')}\\cell`)
      }
      const rowDef = `\\trowd\\trgaph108\\trleft${left}${defs.join('')}`
      this.body.push(`${rowDef}\n${contents.join('\n')}\n${rowDef}\\row\n`)
    }
  }

  // -- images -----------------------------------------------------------------------

  private image(block: Block): void {
    const pict = this.pict(block.imageDataUrl, block.imageWidthPx, block.imageHeightPx)
    if (!pict) return
    const align = block.format?.align
    const jc = align === 'center' ? '\\qc' : align === 'right' ? '\\qr' : ''
    this.body.push(`\\pard\\plain${jc} ${pict}\\par\n`)
  }

  /** a PNG/JPEG data URL as a hex `\\pict` group; other formats are counted */
  private pict(dataUrl: string | undefined, widthPx?: number, heightPx?: number): string | null {
    const match = /^data:(image\/(?:png|jpeg));base64,(.*)$/s.exec(dataUrl ?? '')
    if (!match) {
      this.drops.add('images')
      return null
    }
    const bytes = Buffer.from(match[2], 'base64')
    const width = Math.max(1, Math.round(widthPx ?? 100))
    const height = Math.max(1, Math.round(heightPx ?? 100))
    const blip = match[1] === 'image/png' ? '\\pngblip' : '\\jpegblip'
    const lines: string[] = []
    const perLine = 64
    for (let offset = 0; offset < bytes.length; offset += perLine) {
      let line = ''
      for (const byte of bytes.subarray(offset, offset + perLine)) line += hex2(byte)
      lines.push(line)
    }
    return `{\\pict${blip}\\picw${width}\\pich${height}\\picwgoal${width * 15}\\pichgoal${height * 15}\n${lines.join('\n')}\n}`
  }

  // -- document -----------------------------------------------------------------------

  finish(meta: { title?: string; author?: string }, page: PageSetup | null): string {
    const out: string[] = []
    out.push('{\\rtf1\\ansi\\ansicpg1252\\deff0\\uc1\n')
    const fonts = [...this.fonts].map(([name, index]) => {
      const charset = /[\uac00-\ud7af]/.test(name) ? 129 : /^[\x20-\x7e]*$/.test(name) ? 0 : 1
      return `{\\f${index}\\fnil\\fcharset${charset} ${escapeRtfText(name)};}`
    })
    out.push(`{\\fonttbl${fonts.join('')}}\n`)
    const colors = [...this.colors.keys()].map((hex) => {
      const value = parseInt(hex, 16)
      return `\\red${(value >> 16) & 255}\\green${(value >> 8) & 255}\\blue${value & 255};`
    })
    out.push(`{\\colortbl;${colors.join('')}}\n`)
    const styles = ['{\\s0\\snext0 Normal;}']
    for (let level = 1; level <= 6; level++) {
      styles.push(
        `{\\s${level}\\sbasedon0\\snext0\\outlinelevel${level - 1}\\keepn\\b\\fs${HEADING_SIZES[level - 1]} heading ${level};}`,
      )
    }
    out.push(`{\\stylesheet${styles.join('')}}\n`)
    if (this.lists.size > 0) {
      const tables: string[] = []
      const overrides: string[] = []
      for (const info of this.lists.values()) {
        const levels: string[] = []
        for (let ilvl = 0; ilvl < 9; ilvl++) {
          const level = info.levels.get(ilvl) ?? {
            numFmt: 'decimal',
            lvlText: `%${ilvl + 1}.`,
            start: 1,
            indentLeft: 720 * (ilvl + 1),
            hanging: 360,
          }
          levels.push(listLevelRtf(level))
        }
        tables.push(
          `{\\list\\listtemplateid${info.listId}${levels.join('')}{\\listname ;}\\listid${info.listId}}`,
        )
        overrides.push(`{\\listoverride\\listid${info.listId}\\listoverridecount0\\ls${info.ls}}`)
      }
      out.push(`{\\*\\listtable${tables.join('\n')}}\n`)
      out.push(`{\\*\\listoverridetable${overrides.join('')}}\n`)
    }
    const info: string[] = []
    if (meta.title) info.push(`{\\title ${escapeRtfText(meta.title)}}`)
    if (meta.author) info.push(`{\\author ${escapeRtfText(meta.author)}}`)
    if (info.length > 0) out.push(`{\\info${info.join('')}}\n`)
    out.push('{\\*\\generator Onyou Office;}\\viewkind4')
    if (page) {
      out.push(`\\paperw${page.width}\\paperh${page.height}`)
      if (page.left !== undefined) out.push(`\\margl${page.left}`)
      if (page.right !== undefined) out.push(`\\margr${page.right}`)
      if (page.top !== undefined) out.push(`\\margt${Math.abs(page.top)}`)
      if (page.bottom !== undefined) out.push(`\\margb${Math.abs(page.bottom)}`)
      if (page.landscape) out.push('\\landscape')
    }
    out.push('\n')
    out.push(...this.body)
    out.push('}\n')
    return out.join('')
  }
}

const HIGHLIGHT_RGB: Record<string, string> = {
  yellow: 'FFFF00',
  green: '00FF00',
  cyan: '00FFFF',
  magenta: 'FF00FF',
  blue: '0000FF',
  red: 'FF0000',
  darkBlue: '000080',
  darkCyan: '008080',
  darkGreen: '008000',
  darkMagenta: '800080',
  darkRed: '800000',
  darkYellow: '808000',
  darkGray: '808080',
  lightGray: 'C0C0C0',
  black: '000000',
  white: 'FFFFFF',
}

/** one `\listlevel`: `\leveltext` is a length byte plus the text with `\'0N` level placeholders */
function listLevelRtf(level: LevelInfo): string {
  const nfc = NFC[level.numFmt] ?? 0
  let text = ''
  let length = 0
  const numbers: string[] = []
  if (level.numFmt === 'bullet') {
    text = escapeRtfText(level.lvlText || '\u2022')
    length = (level.lvlText || '\u2022').length
  } else {
    const source = level.lvlText
    for (let index = 0; index < source.length; index++) {
      const ch = source[index]
      const next = source[index + 1]
      if (ch === '%' && next !== undefined && next >= '1' && next <= '9') {
        text += `\\'${hex2(Number(next) - 1)}`
        length++
        numbers.push(`\\'${hex2(length)}`)
        index++
      } else {
        text += escapeRtfText(ch)
        length++
      }
    }
  }
  return (
    `{\\listlevel\\levelnfc${nfc}\\levelnfcn${nfc}\\leveljc0\\leveljcn0\\levelfollow0` +
    `\\levelstartat${level.start}{\\leveltext\\'${hex2(length)}${text};}{\\levelnumbers${numbers.join('')};}` +
    `\\fi-${level.hanging}\\li${level.indentLeft}\\lin${level.indentLeft}}`
  )
}
