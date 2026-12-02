/**
 * RTF reader: the token list from tokenize.ts is interpreted into a small
 * neutral document model (paragraphs, tables, inline pictures, list
 * definitions, metadata). Group state (character and paragraph properties,
 * `\uc`) is pushed on `{` and popped on `}`; destinations the model carries
 * (font/color/style/list tables, `\info`, `\pict`, field instructions, old
 * `\pn` numbering) are consumed by dedicated sub-parsers, and every other
 * `\*` destination is skipped as the spec asks.
 */

import { charsetCodepage, decodeBytes } from './codepage'
import { Drops } from './drops'
import { RtfConvertError } from './errors'
import { intrinsicImageSize } from './image-size'
import { tokenize, type Token } from './tokenize'

export type ParaAlign = 'left' | 'center' | 'right' | 'justify' | 'distribute'

export interface RtfRun {
  text: string
  bold?: boolean
  italic?: boolean
  underline?: boolean
  strike?: boolean
  font?: string
  sizeHalfPoints?: number
  /** hex without '#' */
  color?: string
  /** OOXML named highlight colour */
  highlight?: string
  /** character shading, hex without '#' */
  shading?: string
  vertAlign?: 'superscript' | 'subscript'
  caps?: 'all' | 'small'
  href?: string
}

export interface RtfImage {
  bytes: Uint8Array
  mime: 'image/png' | 'image/jpeg'
  widthPx: number
  heightPx: number
}

export type RtfInline = { kind: 'run'; run: RtfRun } | { kind: 'image'; image: RtfImage }

export interface RtfParaFormat {
  align?: ParaAlign
  indentLeft?: number
  indentRight?: number
  indentFirstLine?: number
  spaceBefore?: number
  spaceAfter?: number
  /** multiple of single spacing (\slmult1) */
  lineSpacing?: number
  lineRule?: 'atLeast' | 'exact'
  lineTwips?: number
  keepNext?: boolean
  keepLines?: boolean
  pageBreakBefore?: boolean
}

export interface RtfParagraph {
  kind: 'paragraph'
  inlines: RtfInline[]
  format: RtfParaFormat
  headingLevel?: number
  list?: { key: string; ilvl: number }
}

export interface RtfCell {
  paragraphs: RtfParagraph[]
  /** right boundary in twips, relative to the page margin */
  right: number
  vmerge?: 'restart' | 'continue'
  /** hex without '#' */
  fill?: string
}

export interface RtfRow {
  left: number
  cells: RtfCell[]
}

export interface RtfTable {
  kind: 'table'
  rows: RtfRow[]
}

export interface RtfListLevel {
  kind: 'bullet' | 'ordered'
  /** OOXML w:numFmt */
  numFmt: string
  /** OOXML w:lvlText (`%1.` or the bullet character) */
  lvlText: string
  start: number
  indentLeft?: number
  hanging?: number
}

export interface RtfDocument {
  blocks: Array<RtfParagraph | RtfTable>
  /** list key → level index → level definition */
  lists: Map<string, Map<number, RtfListLevel>>
  title?: string
  author?: string
  page?: {
    width?: number
    height?: number
    marginLeft?: number
    marginRight?: number
    marginTop?: number
    marginBottom?: number
    landscape?: boolean
  }
  drops: Drops
}

interface CharProps {
  bold: boolean
  italic: boolean
  underline: boolean
  strike: boolean
  font: number | null
  fs: number
  cf: number
  highlight: number
  bg: number
  vert: 'superscript' | 'subscript' | null
  caps: 'all' | 'small' | null
  hidden: boolean
}

interface PnInfo {
  kind: 'bullet' | 'ordered'
  numFmt: string
  before: string
  after: string
  start: number
  ilvl: number
}

interface ParaProps {
  align: ParaAlign | null
  li: number
  ri: number
  fi: number
  sb: number
  sa: number
  sl: number
  slmult: boolean
  keepn: boolean
  keep: boolean
  pagebb: boolean
  outline: number | null
  style: number | null
  intbl: boolean
  itap: number
  ls: number | null
  ilvl: number
  pn: PnInfo | null
}

interface FieldContext {
  inst: string
}

interface GroupState {
  char: CharProps
  para: ParaProps
  uc: number
  href: string | null
  field: FieldContext | null
}

interface FontEntry {
  name: string
  codepage: number | undefined
}

interface CellDef {
  right: number
  vmerge?: 'restart' | 'continue'
  hmerge?: 'first' | 'merged'
  fill?: number
}

const DEFAULT_FONT_SIZE = 24

function defaultChar(font: number | null): CharProps {
  return {
    bold: false,
    italic: false,
    underline: false,
    strike: false,
    font,
    fs: DEFAULT_FONT_SIZE,
    cf: 0,
    highlight: 0,
    bg: 0,
    vert: null,
    caps: null,
    hidden: false,
  }
}

function defaultPara(): ParaProps {
  return {
    align: null,
    li: 0,
    ri: 0,
    fi: 0,
    sb: 0,
    sa: 0,
    sl: 0,
    slmult: false,
    keepn: false,
    keep: false,
    pagebb: false,
    outline: null,
    style: null,
    intbl: false,
    itap: 0,
    ls: null,
    ilvl: 0,
    pn: null,
  }
}

function cloneState(state: GroupState): GroupState {
  return { ...state, char: { ...state.char }, para: { ...state.para } }
}

const UNDERLINE_WORDS = new Set([
  'ul',
  'uld',
  'uldash',
  'uldashd',
  'uldashdd',
  'uldb',
  'ulhwave',
  'ulldash',
  'ulth',
  'ulthd',
  'ulthdash',
  'ulthdashd',
  'ulthdashdd',
  'ulthldash',
  'ululdbwave',
  'ulw',
  'ulwave',
])

const SPECIAL_CHARS: Record<string, string> = {
  emdash: '\u2014',
  endash: '\u2013',
  bullet: '\u2022',
  lquote: '\u2018',
  rquote: '\u2019',
  ldblquote: '\u201c',
  rdblquote: '\u201d',
  emspace: '\u2003',
  enspace: '\u2002',
  qmspace: '\u2005',
  zwj: '\u200d',
  zwnj: '\u200c',
  zwbo: '\u200b',
  zwnbo: '\ufeff',
  ltrmark: '\u200e',
  rtlmark: '\u200f',
  tab: '\t',
  line: '\n',
  lbr: '\n',
  page: '\f',
  column: '\v',
}

/** destinations that hold no body text; the value names what is lost, '' = nothing visible */
const SKIPPED_DESTINATIONS: Record<string, string> = {
  header: 'headers-footers',
  headerl: 'headers-footers',
  headerr: 'headers-footers',
  headerf: 'headers-footers',
  footer: 'headers-footers',
  footerl: 'headers-footers',
  footerr: 'headers-footers',
  footerf: 'headers-footers',
  footnote: 'footnotes',
  annotation: 'comments',
  atnid: '',
  atnauthor: '',
  atndate: '',
  atnref: '',
  shp: 'shapes',
  shpgrp: 'shapes',
  do: 'shapes',
  nonshppict: '',
  pntext: '',
  listtext: '',
  pntxta: '',
  pntxtb: '',
  xe: '',
  tc: '',
  txe: '',
  rxe: '',
  template: '',
  private: '',
  revtbl: '',
  rsidtbl: '',
  generator: '',
  xmlnstbl: '',
  filetbl: '',
  pgdsctbl: '',
  objdata: '',
  objclass: '',
  objname: '',
  ftnsep: '',
  ftnsepc: '',
  ftncn: '',
  aftnsep: '',
  aftnsepc: '',
  aftncn: '',
  bkmkstart: '',
  bkmkend: '',
  fldtype: '',
  datafield: '',
  formfield: '',
  themedata: '',
  colorschememapping: '',
  latentstyles: '',
  datastore: '',
  userprops: '',
  docvar: '',
  mmathPr: '',
  wgrffmtfilter: '',
  listpicture: '',
  nonesttables: '',
}

/** `\levelnfc` → w:numFmt (23 is the bullet, 255 no marker at all) */
const LEVEL_NFC: Record<number, string> = {
  0: 'decimal',
  1: 'upperRoman',
  2: 'lowerRoman',
  3: 'upperLetter',
  4: 'lowerLetter',
  5: 'ordinal',
  22: 'decimalZero',
  23: 'bullet',
  255: 'none',
}

const HIGHLIGHT_COLORS: Array<[string, number, number, number]> = [
  ['yellow', 255, 255, 0],
  ['green', 0, 255, 0],
  ['cyan', 0, 255, 255],
  ['magenta', 255, 0, 255],
  ['blue', 0, 0, 255],
  ['red', 255, 0, 0],
  ['darkBlue', 0, 0, 128],
  ['darkCyan', 0, 128, 128],
  ['darkGreen', 0, 128, 0],
  ['darkMagenta', 128, 0, 128],
  ['darkRed', 128, 0, 0],
  ['darkYellow', 128, 128, 0],
  ['darkGray', 128, 128, 128],
  ['lightGray', 192, 192, 192],
  ['black', 0, 0, 0],
  ['white', 255, 255, 255],
]

function nearestHighlight(hex: string): string {
  const r = parseInt(hex.slice(0, 2), 16)
  const g = parseInt(hex.slice(2, 4), 16)
  const b = parseInt(hex.slice(4, 6), 16)
  let best = 'yellow'
  let bestDistance = Infinity
  for (const [name, cr, cg, cb] of HIGHLIGHT_COLORS) {
    const distance = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2
    if (distance < bestDistance) {
      bestDistance = distance
      best = name
    }
  }
  return best
}

/** Symbol-font private-use bullets (U+F0xx) shown as the Unicode character they draw */
function mapSymbolBullet(text: string): string {
  const code = text.codePointAt(0) ?? 0
  if (code >= 0xf000 && code <= 0xf0ff) {
    const low = code - 0xf000
    if (low === 0xb7) return '\u2022'
    if (low === 0xa7) return '\u25aa'
    if (low === 0xd8) return '\u27a2'
    if (low === 0xfc) return '\u2713'
    if (low === 0x6f) return 'o'
    return '\u2022'
  }
  if (text === '\u00b7') return '\u2022'
  return text
}

/** Collects text inside a sub-parsed destination: raw bytes decoded per code page, `\uN` with `\uc` skipping. */
class TextCollector {
  private parts: string[] = []
  private bytes: number[] = []
  private skip = 0
  uc = 1

  constructor(private codepage: number) {}

  setCodepage(codepage: number): void {
    this.flush()
    this.codepage = codepage
  }

  /** decode the bytes not yet flushed with this code page instead */
  retarget(codepage: number): void {
    this.codepage = codepage
  }

  /** returns true when the token was consumed as text (or as a skipped fallback unit) */
  feed(tok: Token): boolean {
    if (tok.t === 'bytes') {
      let bytes = tok.bytes
      if (this.skip > 0) {
        if (tok.hex) {
          this.skip--
          return true
        }
        const n = Math.min(this.skip, bytes.length)
        this.skip -= n
        bytes = bytes.subarray(n)
      }
      for (const byte of bytes) this.bytes.push(byte)
      return true
    }
    if (tok.t === 'word') {
      if (this.skip > 0) {
        this.skip--
        return true
      }
      if (tok.name === 'u' && tok.param !== null) {
        this.flush()
        this.parts.push(String.fromCharCode(tok.param < 0 ? tok.param + 65536 : tok.param))
        this.skip = this.uc
        return true
      }
      if (tok.name === 'uc' && tok.param !== null) {
        this.uc = Math.max(0, tok.param)
        return true
      }
      if (tok.name === 'tab') {
        this.flush()
        this.parts.push('\t')
        return true
      }
      return false
    }
    if (tok.t === 'symbol' && this.skip > 0) {
      this.skip--
      return true
    }
    return false
  }

  resetSkip(): void {
    this.skip = 0
  }

  flush(): void {
    if (this.bytes.length > 0) {
      this.parts.push(decodeBytes(Uint8Array.from(this.bytes), this.codepage))
      this.bytes = []
    }
  }

  take(): string {
    this.flush()
    const text = this.parts.join('')
    this.parts = []
    return text
  }
}

/** groups nested deeper than this are skipped whole (each level clones the group state) */
const MAX_GROUP_DEPTH = 1000
/** paragraphs one document may produce before the import is refused as too large */
const MAX_PARAGRAPHS = 2_000_000

export interface RtfParseLimits {
  maxTokens?: number
  maxParagraphs?: number
}

export function parseRtf(input: Uint8Array, limits: RtfParseLimits = {}): RtfDocument {
  return new RtfParser(tokenize(input, limits.maxTokens), limits.maxParagraphs).parse()
}

class RtfParser {
  private readonly drops = new Drops()
  private docCodepage = 1252
  private deff: number | null = null
  private readonly fonts = new Map<number, FontEntry>()
  private colors: Array<string | null> = []
  private readonly styleHeadings = new Map<number, number>()
  /** \listid → levels */
  private readonly listTable = new Map<number, RtfListLevel[]>()
  /** \ls → \listid */
  private readonly overrides = new Map<number, number>()
  private readonly lists = new Map<string, Map<number, RtfListLevel>>()
  private title?: string
  private author?: string
  private page: NonNullable<RtfDocument['page']> = {}

  private state: GroupState = {
    char: defaultChar(null),
    para: defaultPara(),
    uc: 1,
    href: null,
    field: null,
  }
  private readonly stack: GroupState[] = []
  private pending: number[] = []
  private skipUnits = 0
  private hiddenRun = false

  private inlines: RtfInline[] = []
  private readonly blocks: Array<RtfParagraph | RtfTable> = []

  // tables
  private rowDef: { left: number; cells: CellDef[] } = { left: 0, cells: [] }
  private pendingCell: Omit<CellDef, 'right'> = {}
  private cellParagraphs: RtfParagraph[] = []
  private rowCells: RtfParagraph[][] = []
  private tableRows: RtfRow[] = []

  // old-style \pn numbering
  private pnCounter = 0
  private lastPn: { key: string; signature: string } | null = null

  private paragraphCount = 0

  constructor(
    private readonly toks: Token[],
    private readonly maxParagraphs = MAX_PARAGRAPHS,
  ) {}

  parse(): RtfDocument {
    const toks = this.toks
    let index = 0
    // the outer {\rtf1 group is ordinary group state
    while (index < toks.length) {
      const tok = toks[index]
      switch (tok.t) {
        case 'open': {
          this.flush()
          this.skipUnits = 0
          if (this.stack.length >= MAX_GROUP_DEPTH) {
            // pathological nesting: the whole deeper group is dropped, not descended into
            this.drops.add('deep-groups')
            index = this.groupEnd(index)
            continue
          }
          const next = this.destination(index)
          if (next >= 0) {
            index = next
            continue
          }
          this.stack.push(cloneState(this.state))
          index++
          break
        }
        case 'close':
          this.flush()
          this.skipUnits = 0
          // the document group closing: its last paragraph (no \par) keeps the properties in force
          if (this.stack.length === 1 && this.inlines.length > 0) this.endParagraph()
          this.state = this.stack.pop() ?? this.state
          index++
          break
        case 'bytes': {
          let bytes = tok.bytes
          if (this.skipUnits > 0) {
            if (tok.hex) {
              this.skipUnits--
              bytes = bytes.subarray(1)
            } else {
              const n = Math.min(this.skipUnits, bytes.length)
              this.skipUnits -= n
              bytes = bytes.subarray(n)
            }
          }
          for (const byte of bytes) this.pending.push(byte)
          index++
          break
        }
        case 'bin':
          // binary data outside a picture carries nothing the model holds
          index++
          break
        case 'symbol':
          if (this.skipUnits > 0) {
            this.skipUnits--
            index++
            break
          }
          this.flush()
          this.symbol(tok.ch)
          index++
          break
        case 'word':
          if (this.skipUnits > 0) {
            this.skipUnits--
            // \binN and its payload are one unit
            index += tok.name === 'bin' && toks[index + 1]?.t === 'bin' ? 2 : 1
            break
          }
          this.flush()
          this.word(tok.name, tok.param)
          index++
          break
      }
    }
    this.flush()
    if (this.inlines.length > 0) this.endParagraph()
    if (this.cellParagraphs.length > 0 || this.rowCells.length > 0) this.endRow()
    this.closeTable()
    return {
      blocks: this.blocks,
      lists: this.lists,
      ...(this.title ? { title: this.title } : {}),
      ...(this.author ? { author: this.author } : {}),
      ...(Object.keys(this.page).length > 0 ? { page: this.page } : {}),
      drops: this.drops,
    }
  }

  // -- groups and destinations ------------------------------------------------

  /** index of the token after the group that opens at `open` */
  private groupEnd(open: number): number {
    let depth = 0
    for (let index = open; index < this.toks.length; index++) {
      const tok = this.toks[index]
      if (tok.t === 'open') depth++
      else if (tok.t === 'close') {
        depth--
        if (depth === 0) return index + 1
      }
    }
    return this.toks.length
  }

  /**
   * A group that is a destination the parser handles (or skips) is consumed
   * here; the return value is the index after it. -1 = an ordinary group.
   */
  private destination(open: number): number {
    const first = this.toks[open + 1]
    if (!first) return -1
    if (first.t === 'symbol' && first.ch === '*') {
      const named = this.toks[open + 2]
      const name = named?.t === 'word' ? named.name : ''
      switch (name) {
        case 'shppict':
          // the picture inside is the real one; {\nonshppict} is its fallback
          this.stack.push(cloneState(this.state))
          return open + 3
        case 'pn':
          return this.parsePn(open)
        case 'listtable':
          return this.parseListTable(open)
        case 'listoverridetable':
          return this.parseListOverrides(open)
        case 'fldinst':
          return this.parseFieldInstruction(open)
        case 'nesttableprops':
          // the nested row's definition; the nested cells are flattened
          return this.groupEnd(open)
        default:
          return this.groupEnd(open)
      }
    }
    if (first.t !== 'word') return -1
    switch (first.name) {
      case 'fonttbl':
        return this.parseFontTable(open)
      case 'colortbl':
        return this.parseColorTable(open)
      case 'stylesheet':
        return this.parseStylesheet(open)
      case 'info':
        return this.parseInfo(open)
      case 'listtable':
        return this.parseListTable(open)
      case 'listoverridetable':
        return this.parseListOverrides(open)
      case 'pict':
        return this.parsePict(open)
      case 'pn':
        return this.parsePn(open)
      case 'fldinst':
        return this.parseFieldInstruction(open)
      case 'field': {
        this.stack.push(cloneState(this.state))
        this.state.field = { inst: '' }
        return open + 2
      }
      case 'fldrslt': {
        this.stack.push(cloneState(this.state))
        const inst = this.state.field?.inst ?? ''
        const href = hyperlinkTarget(inst)
        if (href) this.state.href = href
        else if (inst.trim()) this.drops.add('fields-flattened')
        return open + 2
      }
      case 'object':
        this.drops.add('objects-flattened')
        return -1
      default: {
        const lost = SKIPPED_DESTINATIONS[first.name]
        if (lost === undefined) return -1
        if (lost) this.drops.add(lost)
        return this.groupEnd(open)
      }
    }
  }

  private codepageOf(font: number | null): number {
    const entry = font !== null ? this.fonts.get(font) : undefined
    return entry?.codepage ?? this.docCodepage
  }

  private currentCodepage(): number {
    return this.codepageOf(this.state.char.font ?? this.deff)
  }

  /** walk a sub-parsed group's tokens; `visit` sees each token with its depth (1 = the group's own level) */
  private walk(
    open: number,
    visit: (tok: Token, depth: number, index: number) => number | void,
  ): number {
    let depth = 0
    let index = open
    while (index < this.toks.length) {
      const tok = this.toks[index]
      if (tok.t === 'open') depth++
      else if (tok.t === 'close') {
        depth--
        if (depth === 0) return index + 1
      }
      const jump = visit(tok, depth, index)
      if (typeof jump === 'number') {
        // a jump consumes the group that opens here, close brace included
        if (tok.t === 'open') depth--
        index = jump
        continue
      }
      index++
    }
    return index
  }

  /** `{\*` nested inside a table destination: skip it whole */
  private isStarGroup(index: number): boolean {
    const next = this.toks[index + 1]
    return this.toks[index]?.t === 'open' && next?.t === 'symbol' && next.ch === '*'
  }

  private parseFontTable(open: number): number {
    let entry: { num: number; charset?: number; cpg?: number } | null = null
    let collector = new TextCollector(this.docCodepage)
    const finish = (): void => {
      if (!entry) return
      const codepage =
        entry.cpg ?? (entry.charset !== undefined ? charsetCodepage(entry.charset) : undefined)
      collector.retarget(codepage ?? this.docCodepage)
      const name = collector
        .take()
        .replace(/;+\s*$/, '')
        .trim()
      this.fonts.set(entry.num, { name, codepage })
      entry = null
      collector = new TextCollector(this.docCodepage)
    }
    return this.walk(open, (tok, _depth, index) => {
      if (tok.t === 'open' && this.isStarGroup(index)) return this.groupEnd(index)
      if (tok.t === 'word') {
        if (tok.name === 'f' && tok.param !== null) {
          finish()
          entry = { num: tok.param }
          return
        }
        if (tok.name === 'fcharset' && entry && tok.param !== null) entry.charset = tok.param
        else if (tok.name === 'cpg' && entry && tok.param !== null) entry.cpg = tok.param
        else collector.feed(tok)
        return
      }
      if (tok.t === 'bytes' && entry) {
        const semicolon = tok.hex ? -1 : tok.bytes.indexOf(0x3b)
        if (semicolon >= 0) {
          collector.feed({ t: 'bytes', bytes: tok.bytes.subarray(0, semicolon) })
          finish()
          return
        }
        collector.feed(tok)
        return
      }
      if (tok.t === 'close') finish()
    })
  }

  private parseColorTable(open: number): number {
    const colors: Array<string | null> = []
    let rgb: [number, number, number] | null = null
    const end = this.walk(open, (tok) => {
      if (tok.t === 'word' && tok.param !== null) {
        const channel = { red: 0, green: 1, blue: 2 }[tok.name]
        if (channel !== undefined) {
          rgb ??= [0, 0, 0]
          rgb[channel] = Math.max(0, Math.min(255, tok.param))
        }
      } else if (tok.t === 'bytes' && !tok.hex) {
        for (const byte of tok.bytes) {
          if (byte !== 0x3b) continue
          colors.push(
            rgb
              ? rgb
                  .map((value) => value.toString(16).padStart(2, '0'))
                  .join('')
                  .toUpperCase()
              : null,
          )
          rgb = null
        }
      }
    })
    this.colors = colors
    return end
  }

  private parseStylesheet(open: number): number {
    return this.walk(open, (tok, depth, index) => {
      if (tok.t !== 'open' || depth !== 2) return
      if (this.isStarGroup(index)) return this.groupEnd(index)
      let styleNum = 0
      let outline: number | null = null
      const collector = new TextCollector(this.docCodepage)
      const end = this.walk(index, (inner, innerDepth, innerIndex) => {
        if (inner.t === 'open' && innerDepth > 1) return this.groupEnd(innerIndex)
        if (inner.t === 'word') {
          if (inner.name === 's' && inner.param !== null) styleNum = inner.param
          else if (inner.name === 'outlinelevel' && inner.param !== null) outline = inner.param
          else if (inner.name === 'ds' || inner.name === 'ts' || inner.name === 'cs') styleNum = -1
          else collector.feed(inner)
        } else if (inner.t === 'bytes') collector.feed(inner)
      })
      const name = collector
        .take()
        .replace(/;+\s*$/, '')
        .trim()
      if (styleNum >= 0) {
        const fromName = /^heading\s*([1-9])$/i.exec(name)
        const level = outline !== null ? outline + 1 : fromName ? Number(fromName[1]) : null
        if (level !== null && level >= 1 && level <= 9) this.styleHeadings.set(styleNum, level)
      }
      return end
    })
  }

  private parseInfo(open: number): number {
    return this.walk(open, (tok, depth, index) => {
      if (tok.t !== 'open' || depth !== 2) return
      const named = this.toks[index + 1]
      if (named?.t === 'word' && (named.name === 'title' || named.name === 'author')) {
        const text = this.groupText(index).trim()
        if (text) {
          if (named.name === 'title') this.title = text
          else this.author = text
        }
      }
      return this.groupEnd(index)
    })
  }

  /** the decoded text of a group, nested `\*` groups skipped */
  private groupText(open: number): string {
    const collector = new TextCollector(this.currentCodepage())
    collector.uc = this.state.uc
    this.walk(open, (tok, depth, index) => {
      if (tok.t === 'open') {
        if (depth > 1 && this.isStarGroup(index)) return this.groupEnd(index)
        collector.resetSkip()
        return
      }
      if (tok.t === 'close') {
        collector.resetSkip()
        return
      }
      if (tok.t === 'word' && tok.name === 'f' && tok.param !== null) {
        collector.setCodepage(this.codepageOf(tok.param))
        return
      }
      collector.feed(tok)
    })
    return collector.take()
  }

  private parseFieldInstruction(open: number): number {
    const text = this.groupText(open)
    if (this.state.field) this.state.field.inst += text
    return this.groupEnd(open)
  }

  private parseListTable(open: number): number {
    return this.walk(open, (tok, depth, index) => {
      if (tok.t !== 'open' || depth !== 2) return
      const named = this.toks[index + 1]
      if (!(named?.t === 'word' && named.name === 'list')) return this.groupEnd(index)
      const levels: RtfListLevel[] = []
      const found: { listId: number | null } = { listId: null }
      const end = this.walk(index, (inner, innerDepth, innerIndex) => {
        if (inner.t === 'open' && innerDepth === 2) {
          const levelWord = this.toks[innerIndex + 1]
          if (levelWord?.t === 'word' && levelWord.name === 'listlevel') {
            const parsed = this.parseListLevel(innerIndex, levels.length)
            levels.push(parsed.level)
            return parsed.end
          }
          return this.groupEnd(innerIndex)
        }
        if (
          inner.t === 'word' &&
          inner.name === 'listid' &&
          innerDepth === 1 &&
          inner.param !== null
        )
          found.listId = inner.param
      })
      if (found.listId !== null) this.listTable.set(found.listId, levels)
      return end
    })
  }

  private parseListLevel(open: number, ilvl: number): { level: RtfListLevel; end: number } {
    const got: { nfc: number; start: number; li?: number; fi?: number; text: string | null } = {
      nfc: 0,
      start: 1,
      text: null,
    }
    const end = this.walk(open, (tok, depth, index) => {
      if (tok.t === 'open' && depth === 2) {
        const named = this.toks[index + 1]
        if (named?.t === 'word' && named.name === 'leveltext') got.text = this.groupText(index)
        return this.groupEnd(index)
      }
      if (tok.t !== 'word' || depth !== 1 || tok.param === null) return
      if (tok.name === 'levelnfc' || tok.name === 'levelnfcn') got.nfc = tok.param
      else if (tok.name === 'levelstartat') got.start = tok.param
      else if (tok.name === 'li' || tok.name === 'lin') got.li = tok.param
      else if (tok.name === 'fi') got.fi = tok.param
    })
    const { nfc, start, li, fi } = got
    const numFmt = LEVEL_NFC[nfc] ?? 'decimal'
    let lvlText = numFmt === 'bullet' ? '\u2022' : `%${ilvl + 1}.`
    if (got.text !== null) {
      const raw = got.text.replace(/;$/, '')
      const length = raw.charCodeAt(0)
      const body = raw.slice(1, 1 + (Number.isFinite(length) ? length : raw.length - 1))
      if (numFmt === 'bullet') {
        if (body) lvlText = mapSymbolBullet(body)
      } else if (body) {
        let out = ''
        for (const ch of body) {
          const code = ch.charCodeAt(0)
          out += code < 10 ? `%${code + 1}` : ch
        }
        if (out.includes('%')) lvlText = out
      }
    }
    const level: RtfListLevel = {
      kind: numFmt === 'bullet' || numFmt === 'none' ? 'bullet' : 'ordered',
      numFmt,
      lvlText,
      start,
      ...(li !== undefined ? { indentLeft: li } : {}),
      ...(fi !== undefined && fi < 0 ? { hanging: -fi } : {}),
    }
    return { level, end }
  }

  private parseListOverrides(open: number): number {
    return this.walk(open, (tok, depth, index) => {
      if (tok.t !== 'open' || depth !== 2) return
      const found: { listId: number | null; ls: number | null } = { listId: null, ls: null }
      const end = this.walk(index, (inner, innerDepth, innerIndex) => {
        if (inner.t === 'open' && innerDepth > 1) return this.groupEnd(innerIndex)
        if (inner.t === 'word' && inner.param !== null) {
          if (inner.name === 'listid') found.listId = inner.param
          else if (inner.name === 'ls') found.ls = inner.param
        }
      })
      if (found.listId !== null && found.ls !== null) this.overrides.set(found.ls, found.listId)
      return end
    })
  }

  private parsePn(open: number): number {
    const info: PnInfo = {
      kind: 'ordered',
      numFmt: 'decimal',
      before: '',
      after: '',
      start: 1,
      ilvl: 0,
    }
    const flags = { none: false }
    const end = this.walk(open, (tok, depth, index) => {
      if (tok.t === 'open' && depth === 2) {
        const named = this.toks[index + 1]
        if (named?.t === 'word' && (named.name === 'pntxta' || named.name === 'pntxtb')) {
          const text = this.groupText(index)
          if (named.name === 'pntxta') info.after = text
          else info.before = text
        }
        return this.groupEnd(index)
      }
      if (tok.t !== 'word') return
      switch (tok.name) {
        case 'pnlvlblt':
          info.kind = 'bullet'
          info.numFmt = 'bullet'
          break
        case 'pnlvlbody':
          info.ilvl = 0
          break
        case 'pnlvl':
          if (tok.param !== null) info.ilvl = Math.max(0, Math.min(8, tok.param - 1))
          break
        case 'pnlvlcont':
          flags.none = true
          break
        case 'pndec':
          info.numFmt = 'decimal'
          break
        case 'pnucltr':
          info.numFmt = 'upperLetter'
          break
        case 'pnlcltr':
          info.numFmt = 'lowerLetter'
          break
        case 'pnucrm':
          info.numFmt = 'upperRoman'
          break
        case 'pnlcrm':
          info.numFmt = 'lowerRoman'
          break
        case 'pnstart':
          if (tok.param !== null) info.start = tok.param
          break
      }
    })
    if (!flags.none) this.state.para.pn = info
    return end
  }

  private parsePict(open: number): number {
    const pic: {
      mime: RtfImage['mime'] | null
      unsupported: boolean
      picw: number
      pich: number
      goalW: number
      goalH: number
      scaleX: number
      scaleY: number
      binary: Uint8Array | null
    } = {
      mime: null,
      unsupported: false,
      picw: 0,
      pich: 0,
      goalW: 0,
      goalH: 0,
      scaleX: 100,
      scaleY: 100,
      binary: null,
    }
    const hex: number[] = []
    let half = -1
    const end = this.walk(open, (tok, depth, index) => {
      if (tok.t === 'open' && depth > 1) return this.groupEnd(index)
      if (tok.t === 'word') {
        const value = tok.param ?? 0
        switch (tok.name) {
          case 'pngblip':
            pic.mime = 'image/png'
            break
          case 'jpegblip':
            pic.mime = 'image/jpeg'
            break
          case 'emfblip':
          case 'wmetafile':
          case 'macpict':
          case 'pmmetafile':
          case 'dibitmap':
          case 'wbitmap':
            pic.unsupported = true
            break
          case 'picw':
            pic.picw = value
            break
          case 'pich':
            pic.pich = value
            break
          case 'picwgoal':
            pic.goalW = value
            break
          case 'pichgoal':
            pic.goalH = value
            break
          case 'picscalex':
            pic.scaleX = value || 100
            break
          case 'picscaley':
            pic.scaleY = value || 100
            break
        }
      } else if (tok.t === 'bin') {
        pic.binary = tok.bytes
      } else if (tok.t === 'bytes' && !tok.hex) {
        for (const byte of tok.bytes) {
          const value = hexDigit(byte)
          if (value < 0) continue
          if (half < 0) half = value
          else {
            hex.push(half * 16 + value)
            half = -1
          }
        }
      }
    })
    const bytes: Uint8Array = pic.binary ?? Uint8Array.from(hex)
    const mime = pic.mime
    if (!mime || pic.unsupported || bytes.length === 0) {
      this.drops.add(pic.unsupported ? 'images-unsupported-format' : 'images')
      return end
    }
    let widthPx: number
    let heightPx: number
    if (pic.goalW > 0 && pic.goalH > 0) {
      widthPx = Math.round(((pic.goalW / 15) * pic.scaleX) / 100)
      heightPx = Math.round(((pic.goalH / 15) * pic.scaleY) / 100)
    } else {
      const intrinsic = intrinsicImageSize(bytes, mime)
      widthPx = Math.round(((intrinsic?.width ?? pic.picw) * pic.scaleX) / 100)
      heightPx = Math.round(((intrinsic?.height ?? pic.pich) * pic.scaleY) / 100)
    }
    if (widthPx <= 0 || heightPx <= 0) {
      widthPx = 400
      heightPx = 300
    }
    if (this.state.char.hidden) {
      this.drops.add('hidden-text')
      return end
    }
    this.inlines.push({ kind: 'image', image: { bytes, mime, widthPx, heightPx } })
    return end
  }

  // -- text -------------------------------------------------------------------

  private flush(): void {
    if (this.pending.length === 0) return
    const text = decodeBytes(Uint8Array.from(this.pending), this.currentCodepage())
    this.pending = []
    this.appendText(text)
  }

  private appendText(text: string): void {
    if (!text) return
    const char = this.state.char
    if (char.hidden) {
      if (!this.hiddenRun) this.drops.add('hidden-text')
      this.hiddenRun = true
      return
    }
    this.hiddenRun = false
    const run: RtfRun = { text }
    if (char.bold) run.bold = true
    if (char.italic) run.italic = true
    if (char.underline) run.underline = true
    if (char.strike) run.strike = true
    const font = this.fonts.get(char.font ?? this.deff ?? -1)
    if (font?.name) run.font = font.name
    run.sizeHalfPoints = char.fs
    const color = char.cf > 0 ? this.colors[char.cf] : null
    if (color) run.color = color
    const highlight = char.highlight > 0 ? this.colors[char.highlight] : null
    if (highlight) run.highlight = nearestHighlight(highlight)
    const shading = char.bg > 0 ? this.colors[char.bg] : null
    if (shading) run.shading = shading
    if (char.vert) run.vertAlign = char.vert
    if (char.caps) run.caps = char.caps
    if (this.state.href) run.href = this.state.href
    const last = this.inlines[this.inlines.length - 1]
    if (last?.kind === 'run' && sameFormat(last.run, run)) last.run.text += text
    else this.inlines.push({ kind: 'run', run })
  }

  private symbol(ch: string): void {
    if (ch === '~') this.appendText('\u00a0')
    else if (ch === '-') this.appendText('\u00ad')
    else if (ch === '_') this.appendText('\u2011')
  }

  // -- control words ------------------------------------------------------------

  private word(name: string, param: number | null): void {
    const char = this.state.char
    const para = this.state.para
    const on = param !== 0
    const value = param ?? 0
    switch (name) {
      // document
      case 'ansi':
        this.docCodepage = 1252
        return
      case 'mac':
        this.docCodepage = 10000
        return
      case 'pc':
        this.docCodepage = 437
        return
      case 'pca':
        this.docCodepage = 850
        return
      case 'ansicpg':
        if (param !== null && param > 0) this.docCodepage = param
        return
      case 'deff':
        this.deff = value
        if (char.font === null) char.font = value
        return
      case 'paperw':
        this.page.width = value
        return
      case 'paperh':
        this.page.height = value
        return
      case 'margl':
        this.page.marginLeft = value
        return
      case 'margr':
        this.page.marginRight = value
        return
      case 'margt':
        this.page.marginTop = value
        return
      case 'margb':
        this.page.marginBottom = value
        return
      case 'landscape':
        this.page.landscape = true
        return
      // character
      case 'plain':
        this.state.char = defaultChar(this.deff)
        return
      case 'b':
        char.bold = on
        return
      case 'i':
        char.italic = on
        return
      case 'strike':
      case 'striked':
        char.strike = on
        return
      case 'ulnone':
        char.underline = false
        return
      case 'f':
        char.font = value
        return
      case 'fs':
        if (value > 0) char.fs = value
        return
      case 'cf':
        char.cf = value
        return
      case 'highlight':
        char.highlight = value
        return
      case 'chcbpat':
      case 'cb':
        char.bg = value
        return
      case 'super':
        char.vert = on ? 'superscript' : null
        return
      case 'sub':
        char.vert = on ? 'subscript' : null
        return
      case 'nosupersub':
        char.vert = null
        return
      case 'caps':
        char.caps = on ? 'all' : null
        return
      case 'scaps':
        char.caps = on ? 'small' : null
        return
      case 'v':
        char.hidden = on
        return
      case 'uc':
        this.state.uc = Math.max(0, value)
        return
      case 'u':
        if (param !== null) {
          this.appendText(String.fromCharCode(param < 0 ? param + 65536 : param))
          this.skipUnits = this.state.uc
        }
        return
      // paragraph
      case 'pard':
        this.state.para = defaultPara()
        return
      case 'ql':
        para.align = 'left'
        return
      case 'qc':
        para.align = 'center'
        return
      case 'qr':
        para.align = 'right'
        return
      case 'qj':
        para.align = 'justify'
        return
      case 'qd':
        para.align = 'distribute'
        return
      case 'li':
      case 'lin':
        para.li = value
        return
      case 'ri':
      case 'rin':
        para.ri = value
        return
      case 'fi':
        para.fi = value
        return
      case 'sb':
        para.sb = value
        return
      case 'sa':
        para.sa = value
        return
      case 'sl':
        para.sl = value
        return
      case 'slmult':
        para.slmult = on
        return
      case 'keepn':
        para.keepn = on
        return
      case 'keep':
        para.keep = on
        return
      case 'pagebb':
        para.pagebb = on
        return
      case 'outlinelevel':
        para.outline = value
        return
      case 's':
        para.style = value
        return
      case 'intbl':
        para.intbl = true
        return
      case 'itap':
        para.itap = value
        if (value > 0) para.intbl = true
        return
      case 'ls':
        para.ls = value
        return
      case 'ilvl':
        para.ilvl = Math.max(0, Math.min(8, value))
        return
      // breaks
      case 'par':
        this.endParagraph()
        return
      case 'sect':
        if (this.inlines.length > 0) this.endParagraph()
        this.drops.add('section-breaks')
        return
      // tables
      case 'trowd':
        this.rowDef = { left: 0, cells: [] }
        this.pendingCell = {}
        return
      case 'trleft':
        this.rowDef.left = value
        return
      case 'cellx':
        this.rowDef.cells.push({ right: value, ...this.pendingCell })
        this.pendingCell = {}
        return
      case 'clvmgf':
        this.pendingCell.vmerge = 'restart'
        return
      case 'clvmrg':
        this.pendingCell.vmerge = 'continue'
        return
      case 'clmgf':
        this.pendingCell.hmerge = 'first'
        return
      case 'clmrg':
        this.pendingCell.hmerge = 'merged'
        return
      case 'clcbpat':
        this.pendingCell.fill = value
        return
      case 'cell':
        this.endCell()
        return
      case 'nestcell':
        // a nested table's cell: its text stays in the outer cell as a paragraph
        this.endParagraph(true)
        return
      case 'nestrow':
        this.drops.add('nested-tables')
        return
      case 'row':
        this.endRow()
        return
      default: {
        if (UNDERLINE_WORDS.has(name)) {
          char.underline = on
          return
        }
        const special = SPECIAL_CHARS[name]
        if (special !== undefined) this.appendText(special)
      }
    }
  }

  // -- block assembly -----------------------------------------------------------

  private paragraphFrom(props: ParaProps): RtfParagraph {
    const format: RtfParaFormat = {}
    if (props.align && props.align !== 'left') format.align = props.align
    if (props.li) format.indentLeft = props.li
    if (props.ri) format.indentRight = props.ri
    if (props.fi) format.indentFirstLine = props.fi
    if (props.sb) format.spaceBefore = props.sb
    if (props.sa) format.spaceAfter = props.sa
    if (props.sl !== 0) {
      if (props.slmult && props.sl > 0) format.lineSpacing = props.sl / 240
      else if (props.sl > 0) {
        format.lineRule = 'atLeast'
        format.lineTwips = props.sl
      } else {
        format.lineRule = 'exact'
        format.lineTwips = -props.sl
      }
    }
    if (props.keepn) format.keepNext = true
    if (props.keep) format.keepLines = true
    if (props.pagebb) format.pageBreakBefore = true
    for (const inline of this.inlines) {
      if (inline.kind === 'run') inline.run.text = xmlSafe(inline.run.text)
    }
    const paragraph: RtfParagraph = { kind: 'paragraph', inlines: this.inlines, format }
    this.inlines = []
    const heading =
      props.outline !== null && props.outline >= 0 && props.outline < 9
        ? props.outline + 1
        : props.style !== null
          ? this.styleHeadings.get(props.style)
          : undefined
    if (heading !== undefined) paragraph.headingLevel = Math.min(6, heading)
    const list = this.listOf(props)
    if (list) paragraph.list = list
    return paragraph
  }

  private listOf(props: ParaProps): { key: string; ilvl: number } | undefined {
    if (props.ls !== null && props.ls > 0) {
      const listId = this.overrides.get(props.ls)
      const levels = listId !== undefined ? this.listTable.get(listId) : undefined
      const level = levels?.[props.ilvl]
      if (level?.numFmt === 'none') return undefined
      const key = `ls${props.ls}`
      let defs = this.lists.get(key)
      if (!defs) {
        defs = new Map()
        this.lists.set(key, defs)
      }
      if (!defs.has(props.ilvl)) {
        defs.set(
          props.ilvl,
          level ?? { kind: 'bullet', numFmt: 'bullet', lvlText: '\u2022', start: 1 },
        )
      }
      this.lastPn = null
      return { key, ilvl: props.ilvl }
    }
    if (props.pn) {
      const pn = props.pn
      const signature = `${pn.kind}|${pn.numFmt}|${pn.before}|${pn.after}`
      let key: string
      if (this.lastPn && this.lastPn.signature === signature) key = this.lastPn.key
      else {
        key = `pn${++this.pnCounter}`
        this.lastPn = { key, signature }
      }
      let defs = this.lists.get(key)
      if (!defs) {
        defs = new Map()
        this.lists.set(key, defs)
      }
      if (!defs.has(pn.ilvl)) {
        const bullet = mapSymbolBullet(pn.before.trim() || '\u2022')
        defs.set(pn.ilvl, {
          kind: pn.kind,
          numFmt: pn.numFmt,
          lvlText: pn.kind === 'bullet' ? bullet : `${pn.before}%${pn.ilvl + 1}${pn.after}`,
          start: pn.start,
        })
      }
      return { key, ilvl: pn.ilvl }
    }
    this.lastPn = null
    return undefined
  }

  private endParagraph(forceCell = false): void {
    if (++this.paragraphCount > this.maxParagraphs) throw new RtfConvertError('too-large')
    const props = this.state.para
    const paragraph = this.paragraphFrom(props)
    if (forceCell || props.intbl || props.itap > 0) {
      this.cellParagraphs.push(paragraph)
      return
    }
    this.closeTable()
    this.blocks.push(paragraph)
  }

  private endCell(): void {
    if (this.inlines.length > 0 || this.cellParagraphs.length === 0) this.endParagraph(true)
    this.rowCells.push(this.cellParagraphs)
    this.cellParagraphs = []
  }

  private endRow(): void {
    if (this.inlines.length > 0 || this.cellParagraphs.length > 0) this.endCell()
    if (this.rowCells.length === 0) return
    const defs = this.rowDef.cells
    const cells: RtfCell[] = []
    let lastRight = this.rowDef.left
    this.rowCells.forEach((paragraphs, index) => {
      const def = defs[index]
      const right = def?.right ?? lastRight + 1440
      lastRight = right
      if (def?.hmerge === 'merged' && cells.length > 0) {
        // a legacy horizontal merge: the first cell grows over this one
        cells[cells.length - 1].right = right
        if (paragraphs.some((p) => p.inlines.length > 0)) this.drops.add('merged-cell-content')
        return
      }
      const cell: RtfCell = { paragraphs, right }
      if (def?.vmerge) cell.vmerge = def.vmerge
      const fill = def?.fill ? this.colors[def.fill] : null
      if (fill) cell.fill = fill
      cells.push(cell)
    })
    this.tableRows.push({ left: this.rowDef.left, cells })
    this.rowCells = []
  }

  private closeTable(): void {
    if (this.rowCells.length > 0) this.endRow()
    if (this.tableRows.length === 0) return
    this.blocks.push({ kind: 'table', rows: this.tableRows })
    this.tableRows = []
  }
}

/** XML 1.0 cannot carry C0 controls (tab, LF, VT and FF stand for breaks here) or lone surrogates */
function xmlSafe(text: string): string {
  return text.replace(
    // eslint-disable-next-line no-control-regex
    /[\u0000-\u0008\u000d-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g,
    '',
  )
}

function hexDigit(byte: number): number {
  if (byte >= 0x30 && byte <= 0x39) return byte - 0x30
  if (byte >= 0x61 && byte <= 0x66) return byte - 0x57
  if (byte >= 0x41 && byte <= 0x46) return byte - 0x37
  return -1
}

function sameFormat(a: RtfRun, b: RtfRun): boolean {
  return (
    a.bold === b.bold &&
    a.italic === b.italic &&
    a.underline === b.underline &&
    a.strike === b.strike &&
    a.font === b.font &&
    a.sizeHalfPoints === b.sizeHalfPoints &&
    a.color === b.color &&
    a.highlight === b.highlight &&
    a.shading === b.shading &&
    a.vertAlign === b.vertAlign &&
    a.caps === b.caps &&
    a.href === b.href
  )
}

/** `HYPERLINK "url"` (or unquoted); a `\l` bookmark-only link has no outside target */
export function hyperlinkTarget(instruction: string): string | null {
  const match = /^\s*HYPERLINK\s+(.*)$/is.exec(instruction)
  if (!match) return null
  const rest = match[1]
  const quoted = /"([^"]*)"/.exec(rest)
  let target = quoted ? quoted[1] : (rest.trim().split(/\s+/)[0] ?? '')
  if (!quoted && target.startsWith('\\')) target = ''
  if (/^\s*\\l\b/.test(rest) && quoted && rest.indexOf('\\l') < rest.indexOf('"')) return null
  target = target.trim()
  return target ? target : null
}
