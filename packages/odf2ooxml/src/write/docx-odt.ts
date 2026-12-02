/**
 * .docx → .odt export filter. WordprocessingML is read straight from the
 * package (the docx-engine model is built for editing, not for a lossless
 * walk) and written as an ODF text document:
 *
 * - paragraphs and headings (Heading1-6 style chain or `w:outlineLvl` →
 *   `text:h text:outline-level`), with alignment, spacing, line height,
 *   indents, shading, keep-with-next / keep-together and page breaks;
 * - runs: bold, italic, underline, strike, font, size, color, highlight /
 *   shading, super- / subscript, caps / small caps, tabs and line breaks;
 * - hyperlinks (external and bookmark anchors) and bookmarks;
 * - bulleted and numbered lists from numbering.xml, nested by `w:ilvl`, with
 *   one `text:list-style` per numbering instance;
 * - tables with column widths, `gridSpan` / `vMerge` spans (as spans plus
 *   covered cells), cell fills, vertical alignment and a uniform border;
 * - inline pictures copied into Pictures/ and sized from `wp:extent`;
 * - the page size and margins of the final section.
 *
 * Style inheritance (docDefaults → basedOn chain → character style → direct
 * formatting) is resolved here and flattened into automatic styles, so the
 * output does not depend on Word's style sheet. Anything without a faithful
 * ODF spelling (footnotes, comments, headers / footers, shapes, charts,
 * equations, tracked deletions …) is counted in `dropped`, never guessed.
 */

import { Drops } from '../text'
import { attr, nodeName, type XNode } from '../xml'
import { OdfConvertError } from '../odf'
import {
  OoxmlPackage,
  child,
  children,
  firstDeep,
  hexColor,
  intAttr,
  onOff,
  path,
  textContent,
  type Relationship,
} from './ooxml'
import {
  AutoStyles,
  ODF_MIME,
  PictureStore,
  TextFlow,
  attrsXml,
  buildOdfPackage,
  documentRoot,
  drawImageXml,
  emuToCm,
  escAttr,
  escText,
  propsElement,
  pt,
  twipsToCm,
} from './package'

export interface DocxToOdtResult {
  odt: Uint8Array
  /** constructs the filter could not represent, with how often each occurred */
  dropped: Array<{ what: string; count: number }>
}

// -- property model ---------------------------------------------------------------

interface RunProps {
  bold?: boolean
  italic?: boolean
  underline?: boolean
  strike?: boolean
  font?: string
  sizePt?: number
  color?: string
  /** highlight or run shading, `#rrggbb` */
  background?: string
  vertAlign?: 'super' | 'sub' | 'baseline'
  caps?: boolean
  smallCaps?: boolean
  hidden?: boolean
}

interface ParaProps {
  align?: string
  spaceBeforeTw?: number
  spaceAfterTw?: number
  line?: { rule: 'auto' | 'exact' | 'atLeast'; value: number }
  indLeftTw?: number
  indRightTw?: number
  /** first-line indent; negative for a hanging indent */
  firstLineTw?: number
  background?: string
  keepNext?: boolean
  keepLines?: boolean
  pageBreakBefore?: boolean
  outlineLvl?: number
  numPr?: { numId: string; ilvl: number }
}

interface StyleDef {
  type: string
  name?: string
  basedOn?: string
  pPr: XNode | null
  rPr: XNode | null
  tblPr: XNode | null
}

const HIGHLIGHT: Record<string, string> = {
  yellow: '#ffff00',
  green: '#00ff00',
  cyan: '#00ffff',
  magenta: '#ff00ff',
  blue: '#0000ff',
  red: '#ff0000',
  darkBlue: '#000080',
  darkCyan: '#008080',
  darkGreen: '#008000',
  darkMagenta: '#800080',
  darkRed: '#800000',
  darkYellow: '#808000',
  darkGray: '#808080',
  lightGray: '#c0c0c0',
  black: '#000000',
  white: '#ffffff',
}

const ALIGN: Record<string, string> = {
  left: 'start',
  start: 'start',
  center: 'center',
  right: 'end',
  end: 'end',
  both: 'justify',
  distribute: 'justify',
  thaiDistribute: 'justify',
}

/** Word's 1–9 heading styles (id `Heading1` or name `heading 1`) */
const HEADING_ID = /^heading\s?([1-9])$/i

// -- styles.xml -------------------------------------------------------------------

class DocxStyles {
  private defs = new Map<string, StyleDef>()
  private defaultRun: RunProps = {}
  private defaultPara: ParaProps = {}
  defaultParagraphStyle: string | undefined

  constructor(
    root: XNode | null,
    private readonly themeFonts: { major?: string; minor?: string },
  ) {
    if (!root) return
    const defaults = child(root, 'w:docDefaults')
    this.defaultRun = this.readRun(path(defaults, 'w:rPrDefault', 'w:rPr'))
    this.defaultPara = readPara(path(defaults, 'w:pPrDefault', 'w:pPr'))
    for (const style of children(root, 'w:style')) {
      const id = attr(style, 'w:styleId')
      if (!id) continue
      const type = attr(style, 'w:type') ?? 'paragraph'
      this.defs.set(id, {
        type,
        name: attr(child(style, 'w:name') ?? {}, 'w:val'),
        basedOn: attr(child(style, 'w:basedOn') ?? {}, 'w:val'),
        pPr: child(style, 'w:pPr'),
        rPr: child(style, 'w:rPr'),
        tblPr: child(style, 'w:tblPr'),
      })
      if (type === 'paragraph' && attr(style, 'w:default') === '1') this.defaultParagraphStyle = id
    }
  }

  /** the style and its ancestors, nearest first (cycle-safe) */
  chain(id: string | undefined): StyleDef[] {
    const out: StyleDef[] = []
    const seen = new Set<string>()
    let current = id
    while (current && !seen.has(current)) {
      seen.add(current)
      const def = this.defs.get(current)
      if (!def) break
      out.push(def)
      current = def.basedOn
    }
    return out
  }

  /** heading level from the style chain's ids / names, or null */
  headingLevel(id: string | undefined): number | null {
    let current = id
    const seen = new Set<string>()
    while (current && !seen.has(current)) {
      seen.add(current)
      const def = this.defs.get(current)
      const match = HEADING_ID.exec(current) ?? (def?.name ? HEADING_ID.exec(def.name) : null)
      if (match) return Number(match[1])
      if (!def) break
      current = def.basedOn
    }
    return null
  }

  paragraph(id: string | undefined): { para: ParaProps; run: RunProps } {
    const chain = this.chain(id ?? this.defaultParagraphStyle)
    let para: ParaProps = { ...this.defaultPara }
    let run: RunProps = { ...this.defaultRun }
    for (let i = chain.length - 1; i >= 0; i--) {
      para = { ...para, ...readPara(chain[i].pPr) }
      run = { ...run, ...this.readRun(chain[i].rPr) }
    }
    return { para, run }
  }

  character(id: string | undefined): RunProps {
    let run: RunProps = {}
    const chain = this.chain(id)
    for (let i = chain.length - 1; i >= 0; i--) run = { ...run, ...this.readRun(chain[i].rPr) }
    return run
  }

  /** the table style chain's `w:tblBorders` (nearest first) */
  tableBorders(id: string | undefined): XNode | null {
    for (const def of this.chain(id)) {
      const borders = child(def.tblPr, 'w:tblBorders')
      if (borders) return borders
    }
    return null
  }

  /** the properties an `rPr` sets explicitly (unset ones stay absent, so spreads inherit) */
  readRun(rPr: XNode | null): RunProps {
    const out: RunProps = {}
    if (!rPr) return out
    const flag = (name: string): boolean | undefined => onOff(child(rPr, name))
    const set = <K extends keyof RunProps>(key: K, value: RunProps[K] | undefined): void => {
      if (value !== undefined) out[key] = value
    }
    set('bold', flag('w:b'))
    set('italic', flag('w:i'))
    set('caps', flag('w:caps'))
    set('smallCaps', flag('w:smallCaps'))
    set('hidden', flag('w:vanish'))
    set('strike', flag('w:strike') ?? flag('w:dstrike'))
    const u = child(rPr, 'w:u')
    if (u) set('underline', (attr(u, 'w:val') ?? 'single') !== 'none')
    const fonts = child(rPr, 'w:rFonts')
    if (fonts) {
      const explicit = attr(fonts, 'w:ascii') ?? attr(fonts, 'w:hAnsi')
      const theme = attr(fonts, 'w:asciiTheme') ?? attr(fonts, 'w:hAnsiTheme')
      const themed = theme
        ? /^major/.test(theme)
          ? this.themeFonts.major
          : this.themeFonts.minor
        : undefined
      set('font', themed ?? explicit)
    }
    const sz = intAttr(child(rPr, 'w:sz'), 'w:val')
    if (sz !== null && sz > 0) out.sizePt = sz / 2
    const color = child(rPr, 'w:color')
    if (color) {
      const value = attr(color, 'w:val')
      // `auto` resets an inherited color to the automatic one
      if (value === 'auto') out.color = undefined
      else set('color', hexColor(value) ?? undefined)
    }
    const shd = child(rPr, 'w:shd')
    const shdFill = shd ? hexColor(attr(shd, 'w:fill')) : null
    if (shdFill) out.background = shdFill
    const highlight = attr(child(rPr, 'w:highlight') ?? {}, 'w:val')
    if (highlight && HIGHLIGHT[highlight]) out.background = HIGHLIGHT[highlight]
    const vert = attr(child(rPr, 'w:vertAlign') ?? {}, 'w:val')
    if (vert === 'superscript') out.vertAlign = 'super'
    else if (vert === 'subscript') out.vertAlign = 'sub'
    else if (vert === 'baseline') out.vertAlign = 'baseline'
    return out
  }
}

function readPara(pPr: XNode | null): ParaProps {
  const out: ParaProps = {}
  if (!pPr) return out
  const jc = attr(child(pPr, 'w:jc') ?? {}, 'w:val')
  if (jc && ALIGN[jc]) out.align = ALIGN[jc]
  const spacing = child(pPr, 'w:spacing')
  if (spacing) {
    const before = intAttr(spacing, 'w:before')
    const after = intAttr(spacing, 'w:after')
    if (before !== null && attr(spacing, 'w:beforeAutospacing') !== '1')
      out.spaceBeforeTw = Math.max(0, before)
    if (after !== null && attr(spacing, 'w:afterAutospacing') !== '1')
      out.spaceAfterTw = Math.max(0, after)
    const line = intAttr(spacing, 'w:line')
    if (line !== null && line > 0) {
      const rule = attr(spacing, 'w:lineRule') ?? 'auto'
      out.line = {
        rule: rule === 'exact' ? 'exact' : rule === 'atLeast' ? 'atLeast' : 'auto',
        value: line,
      }
    }
  }
  const ind = child(pPr, 'w:ind')
  if (ind) {
    const left = intAttr(ind, 'w:left') ?? intAttr(ind, 'w:start')
    const right = intAttr(ind, 'w:right') ?? intAttr(ind, 'w:end')
    const first = intAttr(ind, 'w:firstLine')
    const hanging = intAttr(ind, 'w:hanging')
    if (left !== null) out.indLeftTw = left
    if (right !== null) out.indRightTw = right
    if (hanging !== null) out.firstLineTw = -hanging
    else if (first !== null) out.firstLineTw = first
  }
  const shd = child(pPr, 'w:shd')
  const fill = shd ? hexColor(attr(shd, 'w:fill')) : null
  if (fill) out.background = fill
  const keepNext = onOff(child(pPr, 'w:keepNext'))
  if (keepNext !== undefined) out.keepNext = keepNext
  const keepLines = onOff(child(pPr, 'w:keepLines'))
  if (keepLines !== undefined) out.keepLines = keepLines
  const pageBreak = onOff(child(pPr, 'w:pageBreakBefore'))
  if (pageBreak !== undefined) out.pageBreakBefore = pageBreak
  const outline = intAttr(child(pPr, 'w:outlineLvl'), 'w:val')
  if (outline !== null) out.outlineLvl = outline
  const numPr = child(pPr, 'w:numPr')
  if (numPr) {
    const numId = attr(child(numPr, 'w:numId') ?? {}, 'w:val')
    const ilvl = intAttr(child(numPr, 'w:ilvl'), 'w:val') ?? 0
    if (numId !== undefined) out.numPr = { numId, ilvl: Math.min(Math.max(ilvl, 0), 8) }
  }
  return out
}

// -- numbering.xml ----------------------------------------------------------------

interface LevelDef {
  numFmt: string
  lvlText: string
  start: number
  indLeftTw?: number
  hangingTw?: number
}

const NUM_FORMAT: Record<string, string> = {
  decimal: '1',
  lowerLetter: 'a',
  upperLetter: 'A',
  lowerRoman: 'i',
  upperRoman: 'I',
}

/** Symbol / Wingdings private-use bullets → their Unicode look-alikes */
const PUA_BULLETS: Record<string, string> = {
  '\uF0B7': '•',
  '\uF0A7': '▪',
  '\uF0D8': '➢',
  '\uF0FC': '✓',
  '\uF076': '❖',
  '\uF06F': '○',
  '\uF0A8': '◆',
  '§': '▪',
}

class Numbering {
  private abstract = new Map<string, Map<number, LevelDef>>()
  private nums = new Map<string, { abstractId: string; starts: Map<number, number> }>()
  private styleNames = new Map<string, string>()

  constructor(root: XNode | null) {
    if (!root) return
    for (const abs of children(root, 'w:abstractNum')) {
      const id = attr(abs, 'w:abstractNumId')
      if (id === undefined) continue
      const levels = new Map<number, LevelDef>()
      for (const lvl of children(abs, 'w:lvl')) {
        const ilvl = intAttr(lvl, 'w:ilvl')
        if (ilvl === null || ilvl < 0 || ilvl > 8) continue
        const ind = path(lvl, 'w:pPr', 'w:ind')
        levels.set(ilvl, {
          numFmt: attr(child(lvl, 'w:numFmt') ?? {}, 'w:val') ?? 'decimal',
          lvlText: attr(child(lvl, 'w:lvlText') ?? {}, 'w:val') ?? '',
          start: intAttr(child(lvl, 'w:start'), 'w:val') ?? 1,
          indLeftTw: intAttr(ind, 'w:left') ?? intAttr(ind, 'w:start') ?? undefined,
          hangingTw: intAttr(ind, 'w:hanging') ?? undefined,
        })
      }
      this.abstract.set(id, levels)
    }
    for (const num of children(root, 'w:num')) {
      const numId = attr(num, 'w:numId')
      const abstractId = attr(child(num, 'w:abstractNumId') ?? {}, 'w:val')
      if (numId === undefined || abstractId === undefined) continue
      const starts = new Map<number, number>()
      for (const override of children(num, 'w:lvlOverride')) {
        const ilvl = intAttr(override, 'w:ilvl')
        const start = intAttr(child(override, 'w:startOverride'), 'w:val')
        if (ilvl !== null && start !== null) starts.set(ilvl, start)
      }
      this.nums.set(numId, { abstractId, starts })
    }
  }

  /** whether numId names a real list (numId 0 means "no numbering") */
  has(numId: string): boolean {
    return numId !== '0' && this.nums.has(numId)
  }

  /** the `text:list-style` for a numbering instance, registered once */
  styleName(numId: string, auto: AutoStyles, drops: Drops): string {
    const known = this.styleNames.get(numId)
    if (known) return known
    const num = this.nums.get(numId)
    const levels = num ? this.abstract.get(num.abstractId) : undefined
    let inner = ''
    for (let ilvl = 0; ilvl < 9; ilvl++) {
      const level = levels?.get(ilvl)
      const start = num?.starts.get(ilvl) ?? level?.start ?? 1
      inner += listLevelXml(ilvl + 1, level, start, drops)
    }
    const name = auto.raw(
      'L',
      (n) => `<text:list-style style:name="${n}">${inner}</text:list-style>`,
      numId,
    )
    this.styleNames.set(numId, name)
    return name
  }
}

function listLevelXml(
  level: number,
  def: LevelDef | undefined,
  start: number,
  drops: Drops,
): string {
  const left = def?.indLeftTw ?? 720 * level
  const hanging = def?.hangingTw ?? 360
  const properties =
    '<style:list-level-properties text:list-level-position-and-space-mode="label-alignment">' +
    `<style:list-level-label-alignment text:label-followed-by="listtab" text:list-tab-stop-position="${twipsToCm(left)}" fo:text-indent="${twipsToCm(-hanging)}" fo:margin-left="${twipsToCm(left)}"/>` +
    '</style:list-level-properties>'
  const bullet = (raw: string): string => {
    const char =
      PUA_BULLETS[raw] ??
      (raw.charCodeAt(0) >= 0xe000 && raw.charCodeAt(0) <= 0xf8ff ? '•' : ([...raw][0] ?? '•'))
    return `<text:list-level-style-bullet text:level="${level}" text:bullet-char="${escAttr(char)}">${properties}</text:list-level-style-bullet>`
  }
  if (!def || def.numFmt === 'bullet') return bullet(def?.lvlText || '•')
  const refs = [...def.lvlText.matchAll(/%([1-9])/g)]
  if (refs.length === 0) {
    // a fixed label ("—", or numFmt none): ODF's nearest is a bullet character
    if (def.lvlText) return bullet(def.lvlText)
    return `<text:list-level-style-number text:level="${level}" style:num-format="">${properties}</text:list-level-style-number>`
  }
  let format = NUM_FORMAT[def.numFmt]
  if (format === undefined) {
    drops.add('list-number-formats')
    format = '1'
  }
  // "%1.%2." → prefix "", display-levels 2, suffix "."
  const prefix = def.lvlText.slice(0, refs[0].index)
  const last = refs[refs.length - 1]
  const suffix = def.lvlText.slice((last.index ?? 0) + last[0].length)
  const separators = refs
    .slice(1)
    .map((ref, i) => def.lvlText.slice((refs[i].index ?? 0) + 2, ref.index))
  if (Number(last[1]) !== level || separators.some((sep) => sep !== '.')) {
    drops.add('list-label-details')
  }
  return `<text:list-level-style-number text:level="${level}"${attrsXml({
    'style:num-prefix': prefix || undefined,
    'style:num-suffix': suffix || undefined,
    'style:num-format': format,
    'text:start-value': start !== 1 ? String(start) : undefined,
    'text:display-levels': refs.length > 1 ? String(refs.length) : undefined,
  })}>${properties}</text:list-level-style-number>`
}

// -- the converter ----------------------------------------------------------------

/** an inline piece of a paragraph */
type Piece =
  | { kind: 'text'; text: string; props: RunProps; href?: string }
  | { kind: 'xml'; xml: string; props: RunProps; href?: string }
  | { kind: 'page-break' }

type Block =
  | { kind: 'para'; xml: string; list?: { numId: string; ilvl: number } }
  | { kind: 'other'; xml: string }

type Pictures = Map<string, { path: string; bytes: Uint8Array }>

interface Ctx {
  rels: Map<string, Relationship>
  pictureBytes: Pictures
  styles: DocxStyles
  numbering: Numbering
  auto: AutoStyles
  pictures: PictureStore
  drops: Drops
  fonts: Set<string>
  /** list ids already written once (a later run continues their numbering) */
  seenLists: Set<string>
  tableCount: number
  frameCount: number
  /** a page break owed to the next paragraph (a trailing break or a section break) */
  pendingBreak: boolean
}

export async function convertDocxToOdt(docx: Uint8Array): Promise<DocxToOdtResult> {
  const pkg = await OoxmlPackage.load(docx)
  const docRel = await pkg.relByType('', 'officeDocument')
  const docPath = docRel?.target ?? 'word/document.xml'
  const document = await pkg.xml(docPath)
  const body = child(document, 'w:body')
  if (!document || nodeName(document) !== 'w:document' || !body) {
    throw new OdfConvertError('unreadable')
  }
  const rels = await pkg.rels(docPath)
  const relTarget = (suffix: string, fallback: string): string => {
    for (const rel of rels.values())
      if (rel.type.endsWith(`/${suffix}`) && !rel.external) return rel.target
    return fallback
  }
  const themeFonts = await readThemeFonts(pkg, relTarget('theme', 'word/theme/theme1.xml'))
  const drops = new Drops()
  const ctx: Ctx = {
    rels,
    // pictures are read up front so the block walk stays synchronous
    pictureBytes: await loadPictures(pkg, rels),
    styles: new DocxStyles(await pkg.xml(relTarget('styles', 'word/styles.xml')), themeFonts),
    numbering: new Numbering(await pkg.xml(relTarget('numbering', 'word/numbering.xml'))),
    auto: new AutoStyles(),
    pictures: new PictureStore(),
    drops,
    fonts: new Set(),
    seenLists: new Set(),
    tableCount: 0,
    frameCount: 0,
    pendingBreak: false,
  }

  const bodyXml = serializeBlocks(walkBlocks(children(body), ctx), ctx)
  const pageLayout = pageLayoutXml(child(body, 'w:sectPr'), drops)

  const fontDecls =
    '<office:font-face-decls>' +
    [...ctx.fonts]
      .map(
        (font) =>
          `<style:font-face style:name="${escAttr(font)}" svg:font-family="${escAttr(quoteFamily(font))}"/>`,
      )
      .join('') +
    '</office:font-face-decls>'
  const content = documentRoot(
    'document-content',
    fontDecls +
      `<office:automatic-styles>${ctx.auto.xml()}</office:automatic-styles>` +
      `<office:body><office:text>${bodyXml || '<text:p/>'}</office:text></office:body>`,
  )
  const stylesPart = documentRoot('document-styles', fontDecls + namedStylesXml(pageLayout))
  const odt = await buildOdfPackage({
    mime: ODF_MIME.text,
    contentXml: content,
    stylesXml: stylesPart,
    meta: await pkg.coreMeta(),
    media: ctx.pictures.media,
  })
  return { odt, dropped: drops.list() }
}

/** `'Times New Roman'` — svg:font-family quotes names with spaces */
function quoteFamily(font: string): string {
  return /\s/.test(font) ? `'${font.replace(/'/g, '')}'` : font
}

async function readThemeFonts(
  pkg: OoxmlPackage,
  themePath: string,
): Promise<{ major?: string; minor?: string }> {
  const theme = await pkg.xml(themePath)
  const scheme = theme ? firstDeep(theme, 'a:fontScheme') : null
  return {
    major: attr(path(scheme, 'a:majorFont', 'a:latin') ?? {}, 'typeface') || undefined,
    minor: attr(path(scheme, 'a:minorFont', 'a:latin') ?? {}, 'typeface') || undefined,
  }
}

/** every image relationship's bytes, keyed by relationship id */
async function loadPictures(pkg: OoxmlPackage, rels: Map<string, Relationship>): Promise<Pictures> {
  const out: Pictures = new Map()
  for (const rel of rels.values()) {
    if (!rel.type.endsWith('/image') || rel.external) continue
    const bytes = await pkg.bytes(rel.target)
    if (bytes && bytes.length > 0) out.set(rel.id, { path: rel.target, bytes })
  }
  return out
}

// -- blocks -------------------------------------------------------------------------

function walkBlocks(nodes: XNode[], ctx: Ctx): Block[] {
  const out: Block[] = []
  for (const node of nodes) {
    switch (nodeName(node)) {
      case 'w:p':
        out.push(...paragraphBlocks(node, ctx))
        break
      case 'w:tbl':
        out.push({ kind: 'other', xml: tableXml(node, ctx) })
        break
      case 'w:sdt':
        out.push(...walkBlocks(children(child(node, 'w:sdtContent') ?? {}), ctx))
        break
      case 'w:customXml':
      case 'w:ins':
        out.push(...walkBlocks(children(node), ctx))
        break
      case 'w:del':
      case 'w:moveFrom':
        ctx.drops.add('tracked-deletions')
        break
      case 'w:altChunk':
        ctx.drops.add('embedded-documents')
        break
      case 'm:oMathPara':
        ctx.drops.add('equations')
        break
      case 'w:sectPr':
      case 'w:tcPr':
      case 'w:bookmarkStart':
      case 'w:bookmarkEnd':
      case 'w:proofErr':
      case 'w:permStart':
      case 'w:permEnd':
        break
      default:
        ctx.drops.add('unhandled-blocks')
    }
  }
  return out
}

/** one w:p → one ODF paragraph per page-break-separated segment */
function paragraphBlocks(p: XNode, ctx: Ctx): Block[] {
  const pPr = child(p, 'w:pPr')
  const styleId = attr(child(pPr, 'w:pStyle') ?? {}, 'w:val')
  const style = ctx.styles.paragraph(styleId)
  const direct = readPara(pPr)
  const para: ParaProps = { ...style.para, ...direct }
  // the paragraph mark's run properties shape an empty paragraph
  const markRun = { ...style.run, ...ctx.styles.readRun(child(pPr, 'w:rPr')) }

  // a section break in this paragraph: the next section starts a new page
  const sectPr = child(pPr, 'w:sectPr')
  const breakAfter = sectPr ? sectionBreaksPage(sectPr, ctx.drops) : false

  // lists: numbering's indents win over the paragraph style's, as in Word
  let list: { numId: string; ilvl: number } | undefined
  if (para.numPr && ctx.numbering.has(para.numPr.numId)) {
    list = para.numPr
    if (direct.indLeftTw === undefined) delete para.indLeftTw
    if (direct.firstLineTw === undefined) delete para.firstLineTw
  }

  let level = ctx.styles.headingLevel(styleId ?? ctx.styles.defaultParagraphStyle)
  if (
    level === null &&
    para.outlineLvl !== undefined &&
    para.outlineLvl >= 0 &&
    para.outlineLvl < 9
  ) {
    level = para.outlineLvl + 1
  }
  if (level !== null && list) {
    // heading numbering (Word's outline lists) has no place on a text:h here
    ctx.drops.add('heading-numbering')
    list = undefined
  }

  const pieces: Piece[] = []
  walkInline(children(p), style.run, undefined, ctx, pieces, { field: [] })

  // split at page breaks
  const segments: Piece[][] = [[]]
  for (const piece of pieces) {
    if (piece.kind === 'page-break') segments.push([])
    else segments[segments.length - 1].push(piece)
  }
  // a break that ends the paragraph moves onto the next one instead of
  // leaving an empty paragraph behind
  let trailingBreak = false
  if (segments.length > 1 && segments[segments.length - 1].length === 0) {
    segments.pop()
    trailingBreak = true
  }

  const out: Block[] = []
  segments.forEach((segment, index) => {
    const breakBefore =
      index > 0 || (index === 0 && ctx.pendingBreak) || para.pageBreakBefore === true
    const styleName = paragraphStyle(para, markRun, level, breakBefore, ctx)
    const inner = inlineXml(segment, ctx)
    const element = level !== null ? 'text:h' : 'text:p'
    const attrs = attrsXml({
      'text:style-name': styleName,
      'text:outline-level': level !== null ? String(level) : undefined,
    })
    out.push({
      kind: 'para',
      xml: inner ? `<${element}${attrs}>${inner}</${element}>` : `<${element}${attrs}/>`,
      ...(list ? { list } : {}),
    })
  })
  ctx.pendingBreak = trailingBreak || breakAfter
  return out
}

/** `w:sectPr` inside a paragraph: count it, say whether the next section starts a page */
function sectionBreaksPage(sectPr: XNode, drops: Drops): boolean {
  drops.add('section-breaks')
  const type = attr(child(sectPr, 'w:type') ?? {}, 'w:val') ?? 'nextPage'
  return type !== 'continuous' && type !== 'nextColumn'
}

function paragraphStyle(
  para: ParaProps,
  run: RunProps,
  level: number | null,
  breakBefore: boolean,
  ctx: Ctx,
): string {
  const lineHeight = (): Record<string, string | undefined> => {
    if (!para.line) return {}
    if (para.line.rule === 'auto')
      return { 'fo:line-height': `${Math.round((para.line.value / 240) * 100)}%` }
    if (para.line.rule === 'exact') return { 'fo:line-height': twipsToCm(para.line.value) }
    return { 'style:line-height-at-least': twipsToCm(para.line.value) }
  }
  const paraProps = propsElement('style:paragraph-properties', {
    'fo:text-align': para.align,
    'fo:margin-top': para.spaceBeforeTw !== undefined ? twipsToCm(para.spaceBeforeTw) : undefined,
    'fo:margin-bottom': para.spaceAfterTw !== undefined ? twipsToCm(para.spaceAfterTw) : undefined,
    'fo:margin-left': para.indLeftTw !== undefined ? twipsToCm(para.indLeftTw) : undefined,
    'fo:margin-right': para.indRightTw !== undefined ? twipsToCm(para.indRightTw) : undefined,
    'fo:text-indent': para.firstLineTw !== undefined ? twipsToCm(para.firstLineTw) : undefined,
    ...lineHeight(),
    'fo:background-color': para.background,
    'fo:keep-with-next': para.keepNext ? 'always' : undefined,
    'fo:keep-together': para.keepLines ? 'always' : undefined,
    'fo:break-before': breakBefore ? 'page' : undefined,
  })
  const textProps = textPropsXml(run, ctx)
  const parent = level !== null ? `Heading_20_${Math.min(level, 10)}` : 'Standard'
  return ctx.auto.get(
    'paragraph',
    'P',
    paraProps + textProps,
    ` style:parent-style-name="${parent}"`,
  )
}

function textPropsXml(run: RunProps, ctx: Ctx): string {
  if (run.font) ctx.fonts.add(run.font)
  const weight = run.bold === undefined ? undefined : run.bold ? 'bold' : 'normal'
  const posture = run.italic === undefined ? undefined : run.italic ? 'italic' : 'normal'
  return propsElement('style:text-properties', {
    'style:font-name': run.font,
    'fo:font-size': run.sizePt !== undefined ? pt(run.sizePt) : undefined,
    'fo:font-weight': weight,
    'style:font-weight-asian': weight,
    'style:font-weight-complex': weight,
    'fo:font-style': posture,
    'style:font-style-asian': posture,
    'style:font-style-complex': posture,
    'style:text-underline-style':
      run.underline === undefined ? undefined : run.underline ? 'solid' : 'none',
    'style:text-underline-width': run.underline ? 'auto' : undefined,
    'style:text-underline-color': run.underline ? 'font-color' : undefined,
    'style:text-line-through-style':
      run.strike === undefined ? undefined : run.strike ? 'solid' : 'none',
    'fo:color': run.color,
    'fo:background-color': run.background,
    'style:text-position':
      run.vertAlign === 'super' ? 'super 58%' : run.vertAlign === 'sub' ? 'sub 58%' : undefined,
    'fo:text-transform': run.caps ? 'uppercase' : undefined,
    'fo:font-variant': run.smallCaps ? 'small-caps' : undefined,
  })
}

// -- inline content -----------------------------------------------------------------

interface InlineState {
  /** complex-field stack: true while inside a field's instruction part */
  field: boolean[]
}

function walkInline(
  nodes: XNode[],
  paraRun: RunProps,
  href: string | undefined,
  ctx: Ctx,
  out: Piece[],
  state: InlineState,
): void {
  for (const node of nodes) {
    switch (nodeName(node)) {
      case 'w:r':
        runPieces(node, paraRun, href, ctx, out, state)
        break
      case 'w:hyperlink': {
        const rid = attr(node, 'r:id')
        const anchor = attr(node, 'w:anchor')
        const rel = rid ? ctx.rels.get(rid) : undefined
        const target = rel?.external ? rel.target : anchor ? `#${anchor}` : undefined
        walkInline(children(node), paraRun, target ?? href, ctx, out, state)
        break
      }
      case 'w:ins':
      case 'w:smartTag':
      case 'w:customXml':
      case 'w:fldSimple':
      case 'w:dir':
      case 'w:bdo':
      case 'w:moveTo':
        walkInline(children(node), paraRun, href, ctx, out, state)
        break
      case 'w:sdt':
        walkInline(children(child(node, 'w:sdtContent') ?? {}), paraRun, href, ctx, out, state)
        break
      case 'w:del':
      case 'w:moveFrom':
        ctx.drops.add('tracked-deletions')
        break
      case 'w:bookmarkStart': {
        const bookmark = attr(node, 'w:name')
        if (bookmark && bookmark !== '_GoBack') {
          out.push({
            kind: 'xml',
            xml: `<text:bookmark text:name="${escAttr(bookmark)}"/>`,
            props: {},
          })
        }
        break
      }
      case 'w:commentRangeStart':
        ctx.drops.add('comments')
        break
      case 'm:oMath':
      case 'm:oMathPara':
        ctx.drops.add('equations')
        break
      default:
        // pPr, bookmarkEnd, proofErr, commentRangeEnd, permStart … carry no content
        break
    }
  }
}

function runPieces(
  r: XNode,
  paraRun: RunProps,
  href: string | undefined,
  ctx: Ctx,
  out: Piece[],
  state: InlineState,
): void {
  const rPr = child(r, 'w:rPr')
  const charStyle = attr(child(rPr, 'w:rStyle') ?? {}, 'w:val')
  const props: RunProps = {
    ...paraRun,
    ...ctx.styles.character(charStyle),
    ...ctx.styles.readRun(rPr),
  }
  const inInstruction = (): boolean => state.field.length > 0 && state.field[state.field.length - 1]
  const text = (value: string): void => {
    if (inInstruction() || !value) return
    if (props.hidden) {
      ctx.drops.add('hidden-text')
      return
    }
    out.push({ kind: 'text', text: value, props, ...(href ? { href } : {}) })
  }
  const xml = (value: string): void => {
    if (inInstruction() || props.hidden) return
    out.push({ kind: 'xml', xml: value, props, ...(href ? { href } : {}) })
  }
  for (const node of children(r)) {
    switch (nodeName(node)) {
      case 'w:t':
        text(textContent(node))
        break
      case 'w:tab':
      case 'w:ptab':
        xml('<text:tab/>')
        break
      case 'w:br': {
        const type = attr(node, 'w:type')
        if (type === 'page') {
          if (!inInstruction()) out.push({ kind: 'page-break' })
        } else if (type === 'column') ctx.drops.add('column-breaks')
        else xml('<text:line-break/>')
        break
      }
      case 'w:cr':
        xml('<text:line-break/>')
        break
      case 'w:noBreakHyphen':
        text('\u2011')
        break
      case 'w:softHyphen':
        text('\u00AD')
        break
      case 'w:sym': {
        const code = parseInt(attr(node, 'w:char') ?? '', 16)
        // symbol-font code points (F0xx) only mean something in that font
        if (Number.isFinite(code) && code > 0 && code < 0xe000) text(String.fromCodePoint(code))
        else ctx.drops.add('symbols')
        break
      }
      case 'w:fldChar': {
        // a complex field: skip its instruction, keep its cached result
        const type = attr(node, 'w:fldCharType')
        if (type === 'begin') state.field.push(true)
        else if (type === 'separate' && state.field.length > 0)
          state.field[state.field.length - 1] = false
        else if (type === 'end') state.field.pop()
        break
      }
      case 'w:drawing':
        if (!inInstruction()) {
          const frame = drawingXml(node, ctx)
          if (frame) xml(frame)
        }
        break
      case 'mc:AlternateContent': {
        // the Fallback is the classic rendering of a newer feature
        const drawing = path(node, 'mc:Fallback', 'w:drawing')
        const frame = drawing ? drawingXml(drawing, ctx) : null
        if (frame) xml(frame)
        else if (!drawing) ctx.drops.add('shapes')
        break
      }
      case 'w:pict':
      case 'w:object':
        ctx.drops.add('legacy-objects')
        break
      case 'w:footnoteReference':
      case 'w:endnoteReference':
        ctx.drops.add('footnotes')
        break
      case 'w:commentReference':
      case 'w:delText':
      case 'w:instrText':
      case 'w:rPr':
      case 'w:lastRenderedPageBreak':
        // comments are counted at their range start; the rest carry no content
        break
      default:
        ctx.drops.add('unhandled-inline')
    }
  }
}

/** `w:drawing` → an as-char `draw:frame` holding the picture; null (counted) otherwise */
function drawingXml(drawing: XNode, ctx: Ctx): string | null {
  const holder = child(drawing, 'wp:inline') ?? child(drawing, 'wp:anchor')
  if (!holder) return null
  const graphicData = path(holder, 'a:graphic', 'a:graphicData')
  const pic = graphicData ? child(graphicData, 'pic:pic') : null
  if (!pic) {
    const uri = graphicData ? (attr(graphicData, 'uri') ?? '') : ''
    ctx.drops.add(/chart/.test(uri) ? 'charts' : /diagram/.test(uri) ? 'smartart' : 'shapes')
    return null
  }
  const blip = firstDeep(pic, 'a:blip')
  const rid = blip ? attr(blip, 'r:embed') : undefined
  const source = rid ? ctx.pictureBytes.get(rid) : undefined
  if (!source) {
    ctx.drops.add(blip && attr(blip, 'r:link') ? 'linked-images' : 'images')
    return null
  }
  const media = ctx.pictures.add(source.path, source.bytes)
  if (!media) {
    ctx.drops.add('images')
    return null
  }
  if (nodeName(holder) === 'wp:anchor') ctx.drops.add('floating-images-inlined')
  if (path(pic, 'pic:blipFill', 'a:srcRect')) ctx.drops.add('image-crops')
  const extent = child(holder, 'wp:extent')
  const cx = intAttr(extent, 'cx') ?? 914_400
  const cy = intAttr(extent, 'cy') ?? 914_400
  const description = attr(child(holder, 'wp:docPr') ?? {}, 'descr')
  const frameStyle = ctx.auto.get(
    'graphic',
    'fr',
    '<style:graphic-properties style:vertical-pos="top" style:vertical-rel="baseline" fo:border="none" fo:padding="0cm" draw:fill="none"/>',
  )
  ctx.frameCount++
  return (
    `<draw:frame draw:style-name="${frameStyle}" draw:name="Image${ctx.frameCount}" text:anchor-type="as-char"` +
    ` svg:width="${emuToCm(Math.max(1, cx))}" svg:height="${emuToCm(Math.max(1, cy))}" draw:z-index="0">` +
    drawImageXml(media) +
    (description ? `<svg:desc>${escText(description)}</svg:desc>` : '') +
    '</draw:frame>'
  )
}

/** pieces → spans / links, merging neighbours that share a style and target */
function inlineXml(pieces: Piece[], ctx: Ctx): string {
  type Content = Exclude<Piece, { kind: 'page-break' }>
  const content = pieces.filter((piece): piece is Content => piece.kind !== 'page-break')
  const flow = new TextFlow()
  let out = ''
  let i = 0
  while (i < content.length) {
    const href = content[i].href
    let linkInner = ''
    // one link, or one stretch without a link
    while (i < content.length && content[i].href === href) {
      const styleName = spanStyle(content[i].props, ctx)
      let spanInner = ''
      while (
        i < content.length &&
        content[i].href === href &&
        spanStyle(content[i].props, ctx) === styleName
      ) {
        const piece = content[i]
        spanInner +=
          piece.kind === 'text'
            ? flow.text(piece.text)
            : flow.element(piece.xml, piece.xml === '<text:line-break/>')
        i++
      }
      linkInner += styleName
        ? `<text:span text:style-name="${styleName}">${spanInner}</text:span>`
        : spanInner
    }
    out += href
      ? `<text:a xlink:type="simple" xlink:href="${escAttr(href)}">${linkInner}</text:a>`
      : linkInner
  }
  return out
}

function spanStyle(props: RunProps, ctx: Ctx): string | undefined {
  const inner = textPropsXml(props, ctx)
  return inner ? ctx.auto.get('text', 'T', inner) : undefined
}

// -- lists ------------------------------------------------------------------------------

interface ListItem {
  paras: string[]
  sub: ListItem[] | null
}

/** paragraphs with numbering → nested text:list trees; everything else as-is */
function serializeBlocks(blocks: Block[], ctx: Ctx): string {
  let out = ''
  let i = 0
  while (i < blocks.length) {
    const block = blocks[i]
    if (block.kind !== 'para' || !block.list) {
      out += block.xml
      i++
      continue
    }
    const numId = block.list.numId
    const root: ListItem[] = []
    while (i < blocks.length) {
      const current = blocks[i]
      if (current.kind !== 'para' || !current.list || current.list.numId !== numId) break
      placeItem(root, current.list.ilvl, current.xml)
      i++
    }
    const styleName = ctx.numbering.styleName(numId, ctx.auto, ctx.drops)
    const continues = ctx.seenLists.has(numId)
    ctx.seenLists.add(numId)
    out +=
      `<text:list text:style-name="${styleName}"${continues ? ' text:continue-numbering="true"' : ''}>` +
      listItemsXml(root) +
      '</text:list>'
  }
  return out
}

/** append a paragraph at depth `ilvl`, creating empty parent items when a level is skipped */
function placeItem(items: ListItem[], ilvl: number, xml: string): void {
  let level = items
  for (let depth = 0; depth < ilvl; depth++) {
    let parent = level[level.length - 1]
    if (!parent) {
      parent = { paras: [], sub: null }
      level.push(parent)
    }
    parent.sub ??= []
    level = parent.sub
  }
  level.push({ paras: [xml], sub: null })
}

function listItemsXml(items: ListItem[]): string {
  let out = ''
  for (const item of items) {
    out += '<text:list-item>' + item.paras.join('')
    if (item.sub) out += `<text:list>${listItemsXml(item.sub)}</text:list>`
    out += '</text:list-item>'
  }
  return out
}

// -- tables -----------------------------------------------------------------------------

/** grid columns one table may have; spans and cells past it are dropped and counted */
const MAX_TABLE_COLS = 1024

interface GridCell {
  tc: XNode
  colSpan: number
  rowSpan: number
  /** a vMerge continuation: written as a covered cell */
  continued: boolean
}

function tableXml(tbl: XNode, ctx: Ctx): string {
  ctx.tableCount++
  const tblPr = child(tbl, 'w:tblPr')
  const widths = children(child(tbl, 'w:tblGrid') ?? {}, 'w:gridCol')
    .slice(0, MAX_TABLE_COLS)
    .map((col) => Math.max(0, intAttr(col, 'w:w') ?? 0))

  // place every cell on the grid
  const rows = children(tbl, 'w:tr')
  const grid: Array<Array<GridCell | null>> = []
  let gridWidth = widths.length
  rows.forEach((tr, r) => {
    const trPr = child(tr, 'w:trPr')
    const before = intAttr(child(trPr, 'w:gridBefore'), 'w:val') ?? 0
    if (before > 0 || (intAttr(child(trPr, 'w:gridAfter'), 'w:val') ?? 0) > 0) {
      ctx.drops.add('table-row-offsets')
    }
    const row: Array<GridCell | null> = []
    // declared offsets and spans are clamped to the column limit, never expanded past it
    let clamped = before > MAX_TABLE_COLS
    for (let k = 0; k < Math.min(before, MAX_TABLE_COLS); k++) row.push(null)
    for (const tc of tableCells(tr)) {
      const room = MAX_TABLE_COLS - row.length
      if (room <= 0) {
        clamped = true
        break
      }
      const tcPr = child(tc, 'w:tcPr')
      const declared = Math.max(1, intAttr(child(tcPr, 'w:gridSpan'), 'w:val') ?? 1)
      const span = Math.min(declared, room)
      if (span < declared) clamped = true
      const vMerge = child(tcPr, 'w:vMerge')
      const continued = vMerge !== null && (attr(vMerge, 'w:val') ?? 'continue') === 'continue'
      row.push({ tc, colSpan: span, rowSpan: 1, continued })
      for (let k = 1; k < span; k++) row.push(null)
    }
    if (clamped) ctx.drops.add('table-columns-beyond-limit')
    grid[r] = row
    gridWidth = Math.max(gridWidth, row.length)
  })
  // vertical merges: a restart cell spans the continuations below it
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      const cell = grid[r][c]
      if (!cell || cell.continued) continue
      let below = r + 1
      while (below < grid.length) {
        const next = grid[below][c]
        if (!next || !next.continued || next.colSpan !== cell.colSpan) break
        below++
      }
      cell.rowSpan = below - r
    }
  }

  const totalTw = widths.reduce((sum, w) => sum + w, 0)
  const jc = attr(child(tblPr, 'w:jc') ?? {}, 'w:val')
  const tableStyle = ctx.auto.get(
    'table',
    'Table',
    propsElement('style:table-properties', {
      'style:width': totalTw > 0 ? twipsToCm(totalTw) : undefined,
      'table:align': jc === 'center' ? 'center' : jc === 'right' || jc === 'end' ? 'right' : 'left',
    }),
  )
  const border = tableBorder(
    child(tblPr, 'w:tblBorders') ??
      ctx.styles.tableBorders(attr(child(tblPr, 'w:tblStyle') ?? {}, 'w:val')),
  )

  let out = `<table:table table:name="Table${ctx.tableCount}" table:style-name="${tableStyle}">`
  for (let c = 0; c < gridWidth; c++) {
    const columnStyle = ctx.auto.get(
      'table-column',
      'TableCol',
      propsElement('style:table-column-properties', {
        'style:column-width': widths[c] ? twipsToCm(widths[c]) : undefined,
      }),
    )
    out += `<table:table-column table:style-name="${columnStyle}"/>`
  }
  rows.forEach((tr, r) => {
    const trPr = child(tr, 'w:trPr')
    const height = child(trPr, 'w:trHeight')
    const heightTw = intAttr(height, 'w:val')
    const rowStyle =
      height && heightTw !== null && heightTw > 0
        ? ctx.auto.get(
            'table-row',
            'TableRow',
            `<style:table-row-properties ${attr(height, 'w:hRule') === 'exact' ? 'style:row-height' : 'style:min-row-height'}="${twipsToCm(heightTw)}"/>`,
          )
        : undefined
    if (onOff(child(trPr, 'w:tblHeader'))) ctx.drops.add('table-header-repeat')
    out += `<table:table-row${attrsXml({ 'table:style-name': rowStyle })}>`
    const row = grid[r]
    // filler slots come in runs (short rows, gridBefore, spans): one repeated cell per run
    const repeated = (n: number): string => (n > 1 ? ` table:number-columns-repeated="${n}"` : '')
    // slot k continues a gridSpan to its left (one pass instead of a scan per slot)
    const spanned: boolean[] = []
    for (let k = 0, end = 0; k < gridWidth; k++) {
      const slot = row[k]
      if (slot) end = k + slot.colSpan
      spanned.push(!slot && k < end)
    }
    let c = 0
    while (c < gridWidth) {
      const cell = row[c]
      if (cell) {
        out += cell.continued ? '<table:covered-table-cell/>' : cellXml(cell, border, ctx)
        c++
        continue
      }
      // a short row or a gridBefore slot: an empty cell keeps the grid rectangular
      const blank = (k: number): boolean => !spanned[k]
      const isBlank = blank(c)
      let run = 1
      while (c + run < gridWidth && !row[c + run] && blank(c + run) === isBlank) run++
      out += isBlank
        ? `<table:table-cell${repeated(run)}><text:p/></table:table-cell>`
        : `<table:covered-table-cell${repeated(run)}/>`
      c += run
    }
    out += '</table:table-row>'
  })
  return out + '</table:table>'
}

/** the w:tc elements of a row, looking through sdt / customXml wrappers */
function tableCells(tr: XNode): XNode[] {
  const out: XNode[] = []
  for (const node of children(tr)) {
    const name = nodeName(node)
    if (name === 'w:tc') out.push(node)
    else if (name === 'w:sdt') out.push(...tableCells(child(node, 'w:sdtContent') ?? {}))
    else if (name === 'w:customXml') out.push(...tableCells(node))
  }
  return out
}

/** a uniform `fo:border` from the top border of a borders element, or undefined */
function tableBorder(borders: XNode | null): string | undefined {
  if (!borders) return undefined
  const edge = child(borders, 'w:top') ?? child(borders, 'w:insideH') ?? child(borders, 'w:left')
  if (!edge) return undefined
  const value = attr(edge, 'w:val') ?? 'none'
  if (value === 'nil' || value === 'none') return undefined
  const size = intAttr(edge, 'w:sz') ?? 4
  const color = hexColor(attr(edge, 'w:color')) ?? '#000000'
  return `${pt(Math.max(0.25, size / 8))} ${value === 'double' ? 'double' : 'solid'} ${color}`
}

function cellXml(cell: GridCell, border: string | undefined, ctx: Ctx): string {
  const tcPr = child(cell.tc, 'w:tcPr')
  const shd = child(tcPr, 'w:shd')
  const fill = shd ? hexColor(attr(shd, 'w:fill')) : null
  const vAlign = attr(child(tcPr, 'w:vAlign') ?? {}, 'w:val')
  const style = ctx.auto.get(
    'table-cell',
    'TableCell',
    propsElement('style:table-cell-properties', {
      'fo:background-color': fill ?? undefined,
      'style:vertical-align':
        vAlign === 'center'
          ? 'middle'
          : vAlign === 'bottom'
            ? 'bottom'
            : vAlign === 'top'
              ? 'top'
              : undefined,
      'fo:border': border ?? 'none',
      'fo:padding': '0.097cm',
    }),
  )
  const content = serializeBlocks(walkBlocks(children(cell.tc), ctx), ctx)
  return (
    `<table:table-cell${attrsXml({
      'table:style-name': style,
      'table:number-columns-spanned': cell.colSpan > 1 ? String(cell.colSpan) : undefined,
      'table:number-rows-spanned': cell.rowSpan > 1 ? String(cell.rowSpan) : undefined,
      'office:value-type': 'string',
    })}>` +
    (content || '<text:p/>') +
    '</table:table-cell>'
  )
}

// -- page and named styles -------------------------------------------------------------

function pageLayoutXml(sectPr: XNode | null, drops: Drops): string {
  const pgSz = child(sectPr, 'w:pgSz')
  const pgMar = child(sectPr, 'w:pgMar')
  const width = intAttr(pgSz, 'w:w') ?? 11_906 // A4
  const height = intAttr(pgSz, 'w:h') ?? 16_838
  const margin = (name: string): string => twipsToCm(Math.max(0, intAttr(pgMar, name) ?? 1440))
  if (sectPr) {
    const refs = children(sectPr).filter((n) => {
      const name = nodeName(n)
      return name === 'w:headerReference' || name === 'w:footerReference'
    })
    if (refs.length > 0) drops.add('headers-footers', refs.length)
    const cols = intAttr(child(sectPr, 'w:cols'), 'w:num')
    if (cols !== null && cols > 1) drops.add('columns')
    if (child(sectPr, 'w:pgBorders')) drops.add('page-borders')
  }
  return (
    '<style:page-layout style:name="pm1"><style:page-layout-properties' +
    attrsXml({
      'fo:page-width': twipsToCm(width),
      'fo:page-height': twipsToCm(height),
      'style:print-orientation': width > height ? 'landscape' : 'portrait',
      'fo:margin-top': margin('w:top'),
      'fo:margin-bottom': margin('w:bottom'),
      'fo:margin-left': margin('w:left'),
      'fo:margin-right': margin('w:right'),
      'style:writing-mode': 'lr-tb',
    }) +
    '/></style:page-layout>'
  )
}

function namedStylesXml(pageLayout: string): string {
  let headings = ''
  let outline = ''
  for (let level = 1; level <= 10; level++) {
    headings +=
      `<style:style style:name="Heading_20_${level}" style:display-name="Heading ${level}" style:family="paragraph"` +
      ` style:parent-style-name="Heading" style:next-style-name="Standard" style:default-outline-level="${level}" style:class="text"/>`
    outline +=
      `<text:outline-level-style text:level="${level}" style:num-format="">` +
      '<style:list-level-properties text:list-level-position-and-space-mode="label-alignment">' +
      '<style:list-level-label-alignment text:label-followed-by="listtab"/></style:list-level-properties>' +
      '</text:outline-level-style>'
  }
  // the master page comes first: readers take the first one's page layout
  return (
    '<office:styles>' +
    '<style:default-style style:family="paragraph"><style:paragraph-properties style:writing-mode="page"/></style:default-style>' +
    '<style:style style:name="Standard" style:family="paragraph" style:class="text"/>' +
    '<style:style style:name="Heading" style:family="paragraph" style:parent-style-name="Standard" style:next-style-name="Standard" style:class="text"/>' +
    headings +
    `<text:outline-style style:name="Outline">${outline}</text:outline-style>` +
    '</office:styles>' +
    `<office:automatic-styles>${pageLayout}</office:automatic-styles>` +
    '<office:master-styles><style:master-page style:name="Standard" style:page-layout-name="pm1"/></office:master-styles>'
  )
}
