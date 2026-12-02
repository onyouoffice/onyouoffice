/**
 * .pptx → .odp export filter. Each slide (in presentation order) becomes one
 * `draw:page` at the deck's slide size:
 *
 * - text boxes and placeholders → `draw:frame` / `draw:text-box` with
 *   paragraphs (alignment, spacing, line spacing, bullets / auto-numbering as
 *   `text:list`) and runs (bold, italic, underline, strike, size, color, font,
 *   super / subscript, caps, hyperlinks). A filled or outlined rectangle with
 *   text is a frame too, its fill and line on the frame's graphic style;
 * - pictures (`p:pic`) → `draw:frame` / `draw:image`, bytes copied into
 *   Pictures/;
 * - preset shapes rect, roundRect, ellipse, line / straight connector,
 *   triangle, right triangle and diamond → `draw:rect` / `draw:ellipse` /
 *   `draw:line` / `draw:custom-shape`, with solid fill and line color / width;
 * - group shapes, flattened through their child coordinate space;
 * - the slide background (solid fill, from the slide, its layout or master);
 * - speaker notes → `presentation:notes`.
 *
 * Placeholders inherit what the slide leaves out from the matching layout and
 * master placeholder: geometry (`a:xfrm`), body properties and the text
 * level styles (lstStyle / master txStyles), so a title keeps its 44pt.
 * Non-placeholder shapes of the layout and master (logos, bars) are drawn
 * under the slide's own shapes unless the slide hides master shapes. Colors
 * resolve through the theme and the master's color map (lumMod / lumOff /
 * tint / shade applied). Everything else (tables, charts, SmartArt, media,
 * gradient stops, rotation, effects, animations, transitions) is counted in
 * `dropped`.
 */

import { Drops } from '../text'
import { attr, nodeName, type XNode } from '../xml'
import { OdfConvertError } from '../odf'
import {
  OoxmlPackage,
  child,
  children,
  hexColor,
  intAttr,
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
} from './package'

export interface PptxToOdpResult {
  odp: Uint8Array
  slides: number
  /** constructs the filter could not represent, with how often each occurred */
  dropped: Array<{ what: string; count: number }>
}

/** 4:3 — the slide size when presentation.xml declares none */
const DEFAULT_SLIDE = { cx: 9_144_000, cy: 6_858_000 }

// -- theme colors -------------------------------------------------------------------

interface Theme {
  colors: Map<string, string>
  majorFont?: string
  minorFont?: string
}

/** the master's clrMap: logical name → theme slot (bg1 → lt1 …) */
type ColorMap = Map<string, string>

const DEFAULT_COLOR_MAP: Array<[string, string]> = [
  ['bg1', 'lt1'],
  ['tx1', 'dk1'],
  ['bg2', 'lt2'],
  ['tx2', 'dk2'],
]

const CLR_MAP_KEYS = [
  'bg1',
  'tx1',
  'bg2',
  'tx2',
  'accent1',
  'accent2',
  'accent3',
  'accent4',
  'accent5',
  'accent6',
  'hlink',
  'folHlink',
]

const PRESET_COLORS: Record<string, string> = {
  black: '#000000',
  white: '#ffffff',
  red: '#ff0000',
  green: '#008000',
  blue: '#0000ff',
  yellow: '#ffff00',
  gray: '#808080',
  orange: '#ffa500',
}

async function readTheme(pkg: OoxmlPackage, themePath: string | undefined): Promise<Theme> {
  const theme: Theme = { colors: new Map() }
  if (!themePath) return theme
  const root = await pkg.xml(themePath)
  const elements = child(root, 'a:themeElements')
  for (const slot of children(child(elements, 'a:clrScheme') ?? {})) {
    const name = nodeName(slot)?.replace(/^a:/, '')
    if (!name) continue
    const srgb = child(slot, 'a:srgbClr')
    const sys = child(slot, 'a:sysClr')
    const value = hexColor(srgb ? attr(srgb, 'val') : sys ? attr(sys, 'lastClr') : undefined)
    if (value) theme.colors.set(name, value)
  }
  const fonts = child(elements, 'a:fontScheme')
  theme.majorFont = attr(path(fonts, 'a:majorFont', 'a:latin') ?? {}, 'typeface') || undefined
  theme.minorFont = attr(path(fonts, 'a:minorFont', 'a:latin') ?? {}, 'typeface') || undefined
  return theme
}

function rgbOf(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ]
}

function hexOf(r: number, g: number, b: number): string {
  const clamp = (v: number): string =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, '0')
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`
}

/** lumMod / lumOff work on HSL lightness, as DrawingML specifies */
function applyLuminance(hex: string, mod: number, off: number): string {
  const [r, g, b] = rgbOf(hex).map((v) => v / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  let h = 0
  let s = 0
  let l = (max + min) / 2
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
    h /= 6
  }
  l = Math.max(0, Math.min(1, l * mod + off))
  if (s === 0) return hexOf(l * 255, l * 255, l * 255)
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  const hue = (t: number): number => {
    const x = t < 0 ? t + 1 : t > 1 ? t - 1 : t
    if (x < 1 / 6) return p + (q - p) * 6 * x
    if (x < 1 / 2) return q
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6
    return p
  }
  return hexOf(hue(h + 1 / 3) * 255, hue(h) * 255, hue(h - 1 / 3) * 255)
}

class Colors {
  constructor(
    private readonly theme: Theme,
    private readonly map: ColorMap,
  ) {}

  /**
   * The color a fill / line / style-reference element names (its first
   * color child). `phClr` is the color a style reference hands down.
   */
  resolve(holder: XNode | null | undefined, phClr?: string): string | null {
    if (!holder) return null
    for (const node of children(holder)) {
      const name = nodeName(node)
      let base: string | null
      if (name === 'a:srgbClr') base = hexColor(attr(node, 'val'))
      else if (name === 'a:schemeClr') {
        const value = attr(node, 'val') ?? ''
        base =
          value === 'phClr'
            ? (phClr ?? null)
            : (this.theme.colors.get(this.map.get(value) ?? value) ?? null)
      } else if (name === 'a:sysClr') base = hexColor(attr(node, 'lastClr'))
      else if (name === 'a:prstClr') base = PRESET_COLORS[attr(node, 'val') ?? ''] ?? null
      else continue
      return base ? this.modify(base, node) : null
    }
    return null
  }

  private modify(hex: string, node: XNode): string {
    let color = hex
    let lumMod = 1
    let lumOff = 0
    for (const modifier of children(node)) {
      const value = Number(attr(modifier, 'val')) / 100_000
      if (!Number.isFinite(value)) continue
      const [r, g, b] = rgbOf(color)
      switch (nodeName(modifier)) {
        case 'a:lumMod':
          lumMod = value
          break
        case 'a:lumOff':
          lumOff = value
          break
        case 'a:shade':
          color = hexOf(r * value, g * value, b * value)
          break
        case 'a:tint':
          color = hexOf(
            r + (255 - r) * (1 - value),
            g + (255 - g) * (1 - value),
            b + (255 - b) * (1 - value),
          )
          break
        default:
          // alpha and the rest have no flat-color equivalent
          break
      }
    }
    return lumMod !== 1 || lumOff !== 0 ? applyLuminance(color, lumMod, lumOff) : color
  }
}

// -- text level styles --------------------------------------------------------------

type Bullet =
  | { kind: 'none' }
  | { kind: 'char'; char: string }
  | { kind: 'auto'; scheme: string; start: number }

interface RunProps {
  bold?: boolean
  italic?: boolean
  underline?: boolean
  strike?: boolean
  sizePt?: number
  color?: string
  font?: string
  baseline?: number
  caps?: 'all' | 'small' | 'none'
}

/** what one lstStyle / txStyles level, or a paragraph's pPr, contributes */
interface LevelProps {
  align?: string
  marL?: number
  indent?: number
  spaceBeforePt?: number
  spaceAfterPt?: number
  lineSpacingPct?: number
  bullet?: Bullet
  run: RunProps
}

const ALIGN: Record<string, string> = {
  l: 'start',
  ctr: 'center',
  r: 'end',
  just: 'justify',
  dist: 'justify',
}

interface ShapeCtx {
  colors: Colors
  theme: Theme
  rels: Map<string, Relationship>
}

function readRun(rPr: XNode | null, sctx: ShapeCtx): RunProps {
  const out: RunProps = {}
  if (!rPr) return out
  const flag = (name: string): boolean | undefined => {
    const value = attr(rPr, name)
    return value === undefined ? undefined : value === '1' || value === 'true'
  }
  const b = flag('b')
  if (b !== undefined) out.bold = b
  const i = flag('i')
  if (i !== undefined) out.italic = i
  const u = attr(rPr, 'u')
  if (u !== undefined) out.underline = u !== 'none'
  const strike = attr(rPr, 'strike')
  if (strike !== undefined) out.strike = strike !== 'noStrike'
  const sz = intAttr(rPr, 'sz')
  if (sz !== null && sz > 0) out.sizePt = sz / 100
  const color = sctx.colors.resolve(child(rPr, 'a:solidFill'))
  if (color) out.color = color
  const latin = attr(child(rPr, 'a:latin') ?? {}, 'typeface')
  if (latin) {
    const font =
      latin === '+mj-lt' ? sctx.theme.majorFont : latin === '+mn-lt' ? sctx.theme.minorFont : latin
    if (font && !font.startsWith('+')) out.font = font
  }
  const baseline = intAttr(rPr, 'baseline')
  if (baseline !== null) out.baseline = baseline
  const cap = attr(rPr, 'cap')
  if (cap === 'all' || cap === 'small' || cap === 'none') out.caps = cap
  return out
}

function readLevel(pPr: XNode | null, sctx: ShapeCtx): LevelProps {
  const out: LevelProps = { run: {} }
  if (!pPr) return out
  const algn = attr(pPr, 'algn')
  if (algn && ALIGN[algn]) out.align = ALIGN[algn]
  const marL = intAttr(pPr, 'marL')
  if (marL !== null) out.marL = marL
  const indent = intAttr(pPr, 'indent')
  if (indent !== null) out.indent = indent
  const spacing = (name: string): number | undefined => {
    const pts = intAttr(path(pPr, name, 'a:spcPts'), 'val')
    return pts !== null ? pts / 100 : undefined
  }
  const before = spacing('a:spcBef')
  if (before !== undefined) out.spaceBeforePt = before
  const after = spacing('a:spcAft')
  if (after !== undefined) out.spaceAfterPt = after
  const line = intAttr(path(pPr, 'a:lnSpc', 'a:spcPct'), 'val')
  if (line !== null && line > 0) out.lineSpacingPct = line / 1000
  const buChar = child(pPr, 'a:buChar')
  const buAuto = child(pPr, 'a:buAutoNum')
  if (child(pPr, 'a:buNone')) out.bullet = { kind: 'none' }
  else if (buChar) out.bullet = { kind: 'char', char: attr(buChar, 'char') ?? '•' }
  else if (buAuto) {
    out.bullet = {
      kind: 'auto',
      scheme: attr(buAuto, 'type') ?? 'arabicPeriod',
      start: intAttr(buAuto, 'startAt') ?? 1,
    }
  }
  out.run = readRun(child(pPr, 'a:defRPr'), sctx)
  return out
}

/** `over` wins wherever it says something */
function mergeLevel(base: LevelProps, over: LevelProps): LevelProps {
  return {
    align: over.align ?? base.align,
    marL: over.marL ?? base.marL,
    indent: over.indent ?? base.indent,
    spaceBeforePt: over.spaceBeforePt ?? base.spaceBeforePt,
    spaceAfterPt: over.spaceAfterPt ?? base.spaceAfterPt,
    lineSpacingPct: over.lineSpacingPct ?? base.lineSpacingPct,
    bullet: over.bullet ?? base.bullet,
    run: { ...base.run, ...over.run },
  }
}

// -- placeholders ---------------------------------------------------------------------

interface Placeholder {
  type: string
  idx?: string
}

function placeholderOf(shape: XNode): Placeholder | null {
  const nv =
    child(shape, 'p:nvSpPr') ?? child(shape, 'p:nvPicPr') ?? child(shape, 'p:nvGraphicFramePr')
  const ph = path(nv, 'p:nvPr', 'p:ph')
  if (!ph) return null
  // ST_PlaceholderType defaults to "body"
  return { type: attr(ph, 'type') ?? 'body', idx: attr(ph, 'idx') }
}

/** the master text style a placeholder type draws from */
function styleKind(ph: Placeholder | null): 'title' | 'body' | 'other' | null {
  if (!ph) return null
  if (ph.type === 'title' || ph.type === 'ctrTitle') return 'title'
  if (ph.type === 'body' || ph.type === 'subTitle' || ph.type === 'obj') return 'body'
  return 'other'
}

/** the layout (by idx, then type) or master (by type) shape a slide placeholder inherits from */
function matchPlaceholder(tree: XNode | null, ph: Placeholder, byIdx: boolean): XNode | null {
  if (!tree) return null
  const shapes = allShapes(tree)
  if (byIdx && ph.idx !== undefined) {
    const hit = shapes.find((shape) => placeholderOf(shape)?.idx === ph.idx)
    if (hit) return hit
  }
  const family = (type: string): string =>
    type === 'ctrTitle' ? 'title' : type === 'subTitle' || type === 'obj' ? 'body' : type
  return (
    shapes.find((shape) => {
      const other = placeholderOf(shape)
      return other !== null && (other.type === ph.type || family(other.type) === family(ph.type))
    }) ?? null
  )
}

function allShapes(tree: XNode): XNode[] {
  const out: XNode[] = []
  for (const node of children(tree)) {
    const name = nodeName(node)
    if (name === 'p:sp' || name === 'p:pic') out.push(node)
    else if (name === 'p:grpSp') out.push(...allShapes(node))
  }
  return out
}

// -- geometry ---------------------------------------------------------------------------

interface Box {
  x: number
  y: number
  cx: number
  cy: number
  flipH: boolean
  flipV: boolean
  rot: number
}

type Transform = (box: Box) => Box

const IDENTITY: Transform = (box) => box

function readXfrm(xfrm: XNode | null): Box | null {
  const off = child(xfrm, 'a:off')
  const ext = child(xfrm, 'a:ext')
  if (!xfrm || !off || !ext) return null
  const x = intAttr(off, 'x')
  const y = intAttr(off, 'y')
  const cx = intAttr(ext, 'cx')
  const cy = intAttr(ext, 'cy')
  if (x === null || y === null || cx === null || cy === null) return null
  return {
    x,
    y,
    cx: Math.max(0, cx),
    cy: Math.max(0, cy),
    flipH: attr(xfrm, 'flipH') === '1',
    flipV: attr(xfrm, 'flipV') === '1',
    rot: intAttr(xfrm, 'rot') ?? 0,
  }
}

/** a group's child coordinate space → its parent's */
function groupTransform(group: XNode, outer: Transform): Transform {
  const xfrm = path(group, 'p:grpSpPr', 'a:xfrm')
  const box = readXfrm(xfrm)
  const chOff = child(xfrm, 'a:chOff')
  const chExt = child(xfrm, 'a:chExt')
  if (!box || !chOff || !chExt) return outer
  const chX = intAttr(chOff, 'x') ?? 0
  const chY = intAttr(chOff, 'y') ?? 0
  const sx = box.cx / (intAttr(chExt, 'cx') || 1)
  const sy = box.cy / (intAttr(chExt, 'cy') || 1)
  return (inner) =>
    outer({
      ...inner,
      x: Math.round(box.x + (inner.x - chX) * sx),
      y: Math.round(box.y + (inner.y - chY) * sy),
      cx: Math.round(inner.cx * sx),
      cy: Math.round(inner.cy * sy),
      rot: inner.rot + box.rot,
    })
}

/** all four of svg:x / y / width / height — readers need every one */
function boxAttrs(box: Box): string {
  return (
    ` svg:x="${emuToCm(box.x)}" svg:y="${emuToCm(box.y)}"` +
    ` svg:width="${emuToCm(Math.max(1, box.cx))}" svg:height="${emuToCm(Math.max(1, box.cy))}"`
  )
}

// -- converter ------------------------------------------------------------------------

interface Ctx {
  auto: AutoStyles
  pictures: PictureStore
  drops: Drops
  fonts: Set<string>
  /** presentation.xml's defaultTextStyle: the level styles of plain text boxes */
  defaultText: XNode | null
}

/** the inheritance sources of one slide's (or layout's / master's) shapes */
interface Sources {
  sctx: ShapeCtx
  layoutTree: XNode | null
  masterTree: XNode | null
  masterTxStyles: XNode | null
}

type PictureBytes = Map<string, { path: string; bytes: Uint8Array }>

export async function convertPptxToOdp(pptx: Uint8Array): Promise<PptxToOdpResult> {
  const pkg = await OoxmlPackage.load(pptx)
  const presRel = await pkg.relByType('', 'officeDocument')
  const presPath = presRel?.target ?? 'ppt/presentation.xml'
  const presentation = await pkg.xml(presPath)
  if (!presentation || nodeName(presentation) !== 'p:presentation')
    throw new OdfConvertError('unreadable')
  const presRels = await pkg.rels(presPath)
  const sldSz = child(presentation, 'p:sldSz')
  const slideSize = {
    cx: intAttr(sldSz, 'cx') ?? DEFAULT_SLIDE.cx,
    cy: intAttr(sldSz, 'cy') ?? DEFAULT_SLIDE.cy,
  }

  const drops = new Drops()
  const ctx: Ctx = {
    auto: new AutoStyles(),
    pictures: new PictureStore(),
    drops,
    fonts: new Set(),
    defaultText: child(presentation, 'p:defaultTextStyle'),
  }
  const themes = new Map<string, Theme>()
  const relOfType = (rels: Map<string, Relationship>, suffix: string): string | undefined =>
    [...rels.values()].find((r) => r.type.endsWith(`/${suffix}`) && !r.external)?.target

  const pages: string[] = []
  for (const sldId of children(child(presentation, 'p:sldIdLst') ?? {}, 'p:sldId')) {
    const rid = attr(sldId, 'r:id')
    const rel = rid ? presRels.get(rid) : undefined
    if (!rel) continue
    const slide = await pkg.xml(rel.target)
    if (!slide) {
      drops.add('unreadable-slides')
      continue
    }
    if (attr(slide, 'show') === '0') drops.add('hidden-slides')
    const slideRels = await pkg.rels(rel.target)
    const layoutPath = relOfType(slideRels, 'slideLayout')
    const layout = layoutPath ? await pkg.xml(layoutPath) : null
    const layoutRels = layoutPath ? await pkg.rels(layoutPath) : new Map<string, Relationship>()
    const masterPath = relOfType(layoutRels, 'slideMaster')
    const master = masterPath ? await pkg.xml(masterPath) : null
    const masterRels = masterPath ? await pkg.rels(masterPath) : new Map<string, Relationship>()
    const themePath = relOfType(masterRels, 'theme')
    let theme = themes.get(themePath ?? '')
    if (!theme) {
      theme = await readTheme(pkg, themePath)
      themes.set(themePath ?? '', theme)
    }
    const colorMap: ColorMap = new Map(DEFAULT_COLOR_MAP)
    const remap = (node: XNode | null): void => {
      for (const key of CLR_MAP_KEYS) {
        const value = node ? attr(node, key) : undefined
        if (value) colorMap.set(key, value)
      }
    }
    remap(child(master, 'p:clrMap'))
    remap(path(slide, 'p:clrMapOvr', 'a:overrideClrMapping'))
    const colors = new Colors(theme, colorMap)
    const sources = (rels: Map<string, Relationship>): Sources => ({
      sctx: { colors, theme: theme!, rels },
      layoutTree: path(layout, 'p:cSld', 'p:spTree'),
      masterTree: path(master, 'p:cSld', 'p:spTree'),
      masterTxStyles: child(master, 'p:txStyles'),
    })

    // picture bytes are read before the synchronous shape walk
    const pictureBytes: PictureBytes = new Map()
    for (const rels of [slideRels, layoutRels, masterRels]) {
      for (const r of rels.values()) {
        if (!r.type.endsWith('/image') || r.external || pictureBytes.has(r.target)) continue
        const bytes = await pkg.bytes(r.target)
        if (bytes && bytes.length > 0) pictureBytes.set(r.target, { path: r.target, bytes })
      }
    }

    // layout / master decoration (non-placeholder shapes) under the slide's own
    let shapes = ''
    const showsMaster = (node: XNode | null): boolean => attr(node ?? {}, 'showMasterSp') !== '0'
    if (showsMaster(slide)) {
      if (showsMaster(layout)) {
        shapes += treeXml(
          path(master, 'p:cSld', 'p:spTree'),
          sources(masterRels),
          ctx,
          pictureBytes,
          IDENTITY,
          true,
        )
      }
      shapes += treeXml(
        path(layout, 'p:cSld', 'p:spTree'),
        sources(layoutRels),
        ctx,
        pictureBytes,
        IDENTITY,
        true,
      )
    }
    const slideSources = sources(slideRels)
    shapes += treeXml(
      path(slide, 'p:cSld', 'p:spTree'),
      slideSources,
      ctx,
      pictureBytes,
      IDENTITY,
      false,
    )

    const pageStyle = backgroundStyle([slide, layout, master], colors, ctx)
    const notes = await notesXml(pkg, slideRels, slideSources, ctx, slideSize)
    if (child(slide, 'p:timing')) drops.add('animations')
    if (child(slide, 'p:transition')) drops.add('transitions')
    pages.push(
      `<draw:page${attrsXml({
        'draw:name': attr(path(slide, 'p:cSld') ?? {}, 'name') || `Slide${pages.length + 1}`,
        'draw:style-name': pageStyle,
        'draw:master-page-name': 'Default',
      })}>${shapes}${notes}</draw:page>`,
    )
  }
  if (pages.length === 0) {
    // an empty deck is still a deck: one blank page keeps the file valid
    pages.push('<draw:page draw:name="Slide1" draw:master-page-name="Default"/>')
  }

  const fontDecls =
    '<office:font-face-decls>' +
    [...ctx.fonts]
      .map(
        (font) =>
          `<style:font-face style:name="${escAttr(font)}" svg:font-family="${escAttr(/\s/.test(font) ? `'${font.replace(/'/g, '')}'` : font)}"/>`,
      )
      .join('') +
    '</office:font-face-decls>'
  const content = documentRoot(
    'document-content',
    fontDecls +
      `<office:automatic-styles>${ctx.auto.xml()}</office:automatic-styles>` +
      `<office:body><office:presentation>${pages.join('')}</office:presentation></office:body>`,
  )
  const odp = await buildOdfPackage({
    mime: ODF_MIME.presentation,
    contentXml: content,
    stylesXml: documentRoot('document-styles', fontDecls + stylesXml(slideSize)),
    meta: await pkg.coreMeta(),
    media: ctx.pictures.media,
  })
  return { odp, slides: pages.length, dropped: drops.list() }
}

function stylesXml(size: { cx: number; cy: number }): string {
  // the master page comes first in master-styles: readers size the deck from it
  return (
    '<office:styles>' +
    '<style:default-style style:family="graphic"><style:graphic-properties draw:stroke="none" draw:fill="none"/>' +
    '<style:text-properties fo:font-size="18pt"/></style:default-style>' +
    '<style:style style:name="standard" style:family="graphic"><style:graphic-properties draw:stroke="none" draw:fill="none"/></style:style>' +
    '</office:styles>' +
    '<office:automatic-styles>' +
    '<style:page-layout style:name="PM1"><style:page-layout-properties fo:margin-top="0cm" fo:margin-bottom="0cm" fo:margin-left="0cm" fo:margin-right="0cm"' +
    ` fo:page-width="${emuToCm(size.cx)}" fo:page-height="${emuToCm(size.cy)}" style:print-orientation="${size.cx >= size.cy ? 'landscape' : 'portrait'}"/></style:page-layout>` +
    '<style:style style:name="Mdp1" style:family="drawing-page"><style:drawing-page-properties draw:background-size="full" draw:fill="none"/></style:style>' +
    '</office:automatic-styles>' +
    '<office:master-styles><style:master-page style:name="Default" style:page-layout-name="PM1" draw:style-name="Mdp1"/></office:master-styles>'
  )
}

// -- background ---------------------------------------------------------------------------

/** the first background along slide → layout → master, as a drawing-page style */
function backgroundStyle(parts: Array<XNode | null>, colors: Colors, ctx: Ctx): string | undefined {
  for (const part of parts) {
    const bg = path(part, 'p:cSld', 'p:bg')
    if (!bg) continue
    const bgPr = child(bg, 'p:bgPr')
    const ref = child(bg, 'p:bgRef')
    let color: string | null
    if (bgPr && child(bgPr, 'a:solidFill')) color = colors.resolve(child(bgPr, 'a:solidFill'))
    else if (bgPr && child(bgPr, 'a:noFill')) return undefined
    else if (!bgPr && ref && attr(ref, 'idx') === '1001') {
      // 1001 is the theme's first background fill: a solid in the ref's color
      color = colors.resolve(ref)
    } else {
      ctx.drops.add('background-fills')
      return undefined
    }
    if (!color) return undefined
    return ctx.auto.get(
      'drawing-page',
      'dp',
      `<style:drawing-page-properties draw:background-size="full" draw:fill="solid" draw:fill-color="${color}" presentation:background-visible="true" presentation:background-objects-visible="true"/>`,
    )
  }
  return undefined
}

// -- shapes ------------------------------------------------------------------------------

/**
 * Every shape of a tree. `decorationOnly` (layout / master trees) skips
 * placeholders, which only matter through the slide's own ones.
 */
function treeXml(
  tree: XNode | null,
  src: Sources,
  ctx: Ctx,
  pictures: PictureBytes,
  transform: Transform,
  decorationOnly: boolean,
): string {
  if (!tree) return ''
  let out = ''
  for (const node of children(tree)) {
    const name = nodeName(node)
    if (decorationOnly && (name === 'p:sp' || name === 'p:pic') && placeholderOf(node)) continue
    switch (name) {
      case 'p:sp':
        out += shapeXml(node, src, ctx, transform)
        break
      case 'p:pic':
        out += pictureXml(node, src, ctx, pictures, transform)
        break
      case 'p:cxnSp':
        out += connectorXml(node, src, ctx, transform)
        break
      case 'p:grpSp':
        ctx.drops.add('groups-flattened')
        out += treeXml(node, src, ctx, pictures, groupTransform(node, transform), decorationOnly)
        break
      case 'p:graphicFrame': {
        const uri = attr(path(node, 'a:graphic', 'a:graphicData') ?? {}, 'uri') ?? ''
        ctx.drops.add(
          /table/.test(uri)
            ? 'tables'
            : /chart/.test(uri)
              ? 'charts'
              : /diagram/.test(uri)
                ? 'smartart'
                : 'objects',
        )
        break
      }
      case 'mc:AlternateContent':
        ctx.drops.add('objects')
        break
      case 'p:contentPart':
        ctx.drops.add('ink')
        break
      default:
        // nvGrpSpPr, grpSpPr, extLst
        break
    }
  }
  return out
}

/** the geometry of a shape, inherited along its placeholder chain when absent */
function shapeBox(shape: XNode, src: Sources, transform: Transform): Box | null {
  let box = readXfrm(path(shape, 'p:spPr', 'a:xfrm'))
  const ph = placeholderOf(shape)
  if (!box && ph) {
    box =
      readXfrm(path(matchPlaceholder(src.layoutTree, ph, true), 'p:spPr', 'a:xfrm')) ??
      readXfrm(path(matchPlaceholder(src.masterTree, ph, false), 'p:spPr', 'a:xfrm'))
  }
  return box ? transform(box) : null
}

interface FillLine {
  fill: string | null
  stroke: { color: string; widthEmu: number } | null
}

function fillAndLine(shape: XNode, src: Sources, ctx: Ctx): FillLine {
  const spPr = child(shape, 'p:spPr')
  const style = child(shape, 'p:style')
  const { colors } = src.sctx
  let fill: string | null = null
  if (child(spPr, 'a:noFill')) fill = null
  else if (child(spPr, 'a:solidFill')) fill = colors.resolve(child(spPr, 'a:solidFill'))
  else if (child(spPr, 'a:gradFill')) {
    // a gradient has no flat equivalent: keep its first stop, count the loss
    ctx.drops.add('gradient-fills')
    fill = colors.resolve(path(spPr, 'a:gradFill', 'a:gsLst', 'a:gs'))
  } else if (child(spPr, 'a:blipFill') || child(spPr, 'a:pattFill'))
    ctx.drops.add('picture-pattern-fills')
  else if (child(spPr, 'a:grpFill')) ctx.drops.add('group-fills')
  else {
    const ref = child(style, 'a:fillRef')
    if (ref && (intAttr(ref, 'idx') ?? 0) > 0) fill = colors.resolve(ref)
  }

  let stroke: FillLine['stroke'] = null
  const ln = child(spPr, 'a:ln')
  const lnRef = child(style, 'a:lnRef')
  if (ln && child(ln, 'a:noFill')) stroke = null
  else if (ln && child(ln, 'a:solidFill')) {
    const color = colors.resolve(child(ln, 'a:solidFill'))
    if (color) stroke = { color, widthEmu: intAttr(ln, 'w') ?? 12_700 }
  } else if (lnRef && (intAttr(lnRef, 'idx') ?? 0) > 0) {
    const color = colors.resolve(lnRef)
    if (color) stroke = { color, widthEmu: intAttr(ln, 'w') ?? 9_525 }
  }
  if (ln) {
    const dash = attr(child(ln, 'a:prstDash') ?? {}, 'val')
    if (dash && dash !== 'solid') ctx.drops.add('line-dashes')
    const ends = [child(ln, 'a:headEnd'), child(ln, 'a:tailEnd')]
    if (ends.some((end) => end && (attr(end, 'type') ?? 'none') !== 'none'))
      ctx.drops.add('line-arrows')
  }
  return { fill, stroke }
}

function graphicProps(fl: FillLine, extra: Record<string, string | undefined> = {}): string {
  return propsElement('style:graphic-properties', {
    'draw:fill': fl.fill ? 'solid' : 'none',
    'draw:fill-color': fl.fill ?? undefined,
    'draw:stroke': fl.stroke ? 'solid' : 'none',
    'svg:stroke-color': fl.stroke?.color,
    'svg:stroke-width': fl.stroke ? emuToCm(fl.stroke.widthEmu) : undefined,
    ...extra,
  })
}

/** body properties (insets, anchor, wrap), falling back along the placeholder chain */
function bodyProps(shape: XNode, src: Sources): Record<string, string | undefined> {
  const ph = placeholderOf(shape)
  const chain = [path(shape, 'p:txBody', 'a:bodyPr')]
  if (ph) {
    chain.push(path(matchPlaceholder(src.layoutTree, ph, true), 'p:txBody', 'a:bodyPr'))
    chain.push(path(matchPlaceholder(src.masterTree, ph, false), 'p:txBody', 'a:bodyPr'))
  }
  const pick = (name: string): string | undefined => {
    for (const bodyPr of chain) {
      const value = bodyPr ? attr(bodyPr, name) : undefined
      if (value !== undefined) return value
    }
    return undefined
  }
  const inset = (name: string, fallback: number): string =>
    emuToCm(Number(pick(name) ?? fallback) || 0)
  const anchor = pick('anchor')
  return {
    'draw:textarea-vertical-align': anchor === 'ctr' ? 'middle' : anchor === 'b' ? 'bottom' : 'top',
    'fo:padding-left': inset('lIns', 91_440),
    'fo:padding-right': inset('rIns', 91_440),
    'fo:padding-top': inset('tIns', 45_720),
    'fo:padding-bottom': inset('bIns', 45_720),
    'fo:wrap-option': pick('wrap') === 'none' ? 'no-wrap' : 'wrap',
    'draw:auto-grow-height': 'false',
  }
}

/** presets drawn as ODF custom shapes (21600-unit enhanced geometry, as LibreOffice writes them) */
const SHAPE_GEOMETRY: Record<string, { type: string; path: string }> = {
  triangle: { type: 'isosceles-triangle', path: 'M 10800 0 L 21600 21600 0 21600 Z N' },
  rtTriangle: { type: 'right-triangle', path: 'M 0 0 L 21600 21600 0 21600 Z N' },
  diamond: { type: 'diamond', path: 'M 10800 0 L 21600 10800 10800 21600 0 10800 Z N' },
}

function shapeXml(shape: XNode, src: Sources, ctx: Ctx, transform: Transform): string {
  const ph = placeholderOf(shape)
  const txBody = child(shape, 'p:txBody')
  const hasText = txBody ? children(txBody, 'a:p').some(paragraphHasText) : false
  // an empty placeholder is a prompt ("Click to add title"), not content
  if (ph && !hasText) return ''
  const box = shapeBox(shape, src, transform)
  if (!box) {
    ctx.drops.add('shapes-without-geometry')
    return ''
  }
  if (box.rot !== 0) ctx.drops.add('rotation')
  const spPr = child(shape, 'p:spPr')
  const prstGeom = child(spPr, 'a:prstGeom')
  const geometry = prstGeom
    ? (attr(prstGeom, 'prst') ?? 'rect')
    : child(spPr, 'a:custGeom')
      ? 'custom'
      : 'rect'
  const fl = fillAndLine(shape, src, ctx)
  const text = hasText ? textXml(shape, src, ctx) : ''

  if (geometry === 'rect' && hasText) {
    // a text box, filled / outlined or not: a frame keeps both the text and the box
    const style = ctx.auto.get(
      'graphic',
      'gr',
      graphicProps(fl, bodyProps(shape, src)),
      ' style:parent-style-name="standard"',
    )
    return `<draw:frame draw:style-name="${style}" draw:layer="layout"${boxAttrs(box)}><draw:text-box>${text}</draw:text-box></draw:frame>`
  }
  const style = ctx.auto.get(
    'graphic',
    'gr',
    graphicProps(fl, hasText ? bodyProps(shape, src) : {}),
    ' style:parent-style-name="standard"',
  )
  const common = `draw:style-name="${style}" draw:layer="layout"`
  switch (geometry) {
    case 'rect':
      return `<draw:rect ${common}${boxAttrs(box)}>${text}</draw:rect>`
    case 'roundRect': {
      // the adjust value is the corner radius as a fraction of the short side
      const adj = /val\s+(\d+)/.exec(attr(path(prstGeom, 'a:avLst', 'a:gd') ?? {}, 'fmla') ?? '')
      const ratio = adj ? Number(adj[1]) / 100_000 : 0.16667
      const radius = Math.round(Math.min(box.cx, box.cy) * Math.min(0.5, ratio))
      return `<draw:rect ${common}${boxAttrs(box)} draw:corner-radius="${emuToCm(radius)}">${text}</draw:rect>`
    }
    case 'ellipse':
      return `<draw:ellipse ${common}${boxAttrs(box)}>${text}</draw:ellipse>`
    case 'line':
    case 'straightConnector1':
      return lineXml(box, common, text)
    default: {
      const preset = SHAPE_GEOMETRY[geometry]
      if (!preset) {
        ctx.drops.add(geometry === 'custom' ? 'custom-shapes' : `shape:${geometry}`)
        return ''
      }
      return (
        `<draw:custom-shape ${common}${boxAttrs(box)}>${text}` +
        `<draw:enhanced-geometry svg:viewBox="0 0 21600 21600" draw:type="${preset.type}" draw:enhanced-path="${preset.path}"` +
        `${box.flipH ? ' draw:mirror-horizontal="true"' : ''}${box.flipV ? ' draw:mirror-vertical="true"' : ''}/>` +
        '</draw:custom-shape>'
      )
    }
  }
}

/** a line runs corner to corner of its box; the flips pick which corners */
function lineXml(box: Box, common: string, text: string): string {
  const x1 = box.flipH ? box.x + box.cx : box.x
  const x2 = box.flipH ? box.x : box.x + box.cx
  const y1 = box.flipV ? box.y + box.cy : box.y
  const y2 = box.flipV ? box.y : box.y + box.cy
  return (
    `<draw:line ${common} svg:x1="${emuToCm(x1)}" svg:y1="${emuToCm(y1)}" svg:x2="${emuToCm(x2)}" svg:y2="${emuToCm(y2)}">` +
    `${text}</draw:line>`
  )
}

function connectorXml(shape: XNode, src: Sources, ctx: Ctx, transform: Transform): string {
  const xfrm = readXfrm(path(shape, 'p:spPr', 'a:xfrm'))
  const prst = attr(path(shape, 'p:spPr', 'a:prstGeom') ?? {}, 'prst') ?? 'line'
  if (!xfrm || (prst !== 'line' && prst !== 'straightConnector1')) {
    // elbow / curved connectors route around shapes; a straight line would lie
    ctx.drops.add('connectors')
    return ''
  }
  const fl = fillAndLine(shape, src, ctx)
  const style = ctx.auto.get(
    'graphic',
    'gr',
    graphicProps({ fill: null, stroke: fl.stroke }),
    ' style:parent-style-name="standard"',
  )
  return lineXml(transform(xfrm), `draw:style-name="${style}" draw:layer="layout"`, '')
}

function pictureXml(
  pic: XNode,
  src: Sources,
  ctx: Ctx,
  pictures: PictureBytes,
  transform: Transform,
): string {
  const nvPr = path(pic, 'p:nvPicPr', 'p:nvPr')
  if (child(nvPr, 'a:videoFile') || child(nvPr, 'a:audioFile')) ctx.drops.add('media')
  const box = shapeBox(pic, src, transform)
  const blip = path(pic, 'p:blipFill', 'a:blip')
  const rid = blip ? attr(blip, 'r:embed') : undefined
  const rel = rid ? src.sctx.rels.get(rid) : undefined
  const source = rel ? pictures.get(rel.target) : undefined
  const media = source ? ctx.pictures.add(source.path, source.bytes) : null
  if (!box || !media) {
    ctx.drops.add('images')
    return ''
  }
  if (box.rot !== 0) ctx.drops.add('rotation')
  if (path(pic, 'p:blipFill', 'a:srcRect')) ctx.drops.add('image-crops')
  const style = ctx.auto.get(
    'graphic',
    'gr',
    graphicProps(fillAndLine(pic, src, ctx)),
    ' style:parent-style-name="standard"',
  )
  const descr = attr(path(pic, 'p:nvPicPr', 'p:cNvPr') ?? {}, 'descr')
  return (
    `<draw:frame draw:style-name="${style}" draw:layer="layout"${boxAttrs(box)}>${drawImageXml(media)}` +
    (descr ? `<svg:desc>${escText(descr)}</svg:desc>` : '') +
    '</draw:frame>'
  )
}

// -- text ------------------------------------------------------------------------------------

function paragraphHasText(p: XNode): boolean {
  return children(p).some((node) => {
    const name = nodeName(node)
    return (name === 'a:r' || name === 'a:fld') && textContent(child(node, 'a:t') ?? {}).length > 0
  })
}

/** level props of a shape's text: master txStyles → master ph → layout ph → the shape's lstStyle */
function levelChain(shape: XNode, src: Sources, ctx: Ctx): (level: number) => LevelProps {
  const ph = placeholderOf(shape)
  const kind = styleKind(ph)
  const lists: Array<XNode | null> = [
    kind === 'title'
      ? child(src.masterTxStyles, 'p:titleStyle')
      : kind === 'body'
        ? child(src.masterTxStyles, 'p:bodyStyle')
        : kind === 'other'
          ? child(src.masterTxStyles, 'p:otherStyle')
          : ctx.defaultText,
  ]
  if (ph) {
    lists.push(path(matchPlaceholder(src.masterTree, ph, false), 'p:txBody', 'a:lstStyle'))
    lists.push(path(matchPlaceholder(src.layoutTree, ph, true), 'p:txBody', 'a:lstStyle'))
  }
  lists.push(path(shape, 'p:txBody', 'a:lstStyle'))
  const cache = new Map<number, LevelProps>()
  return (level) => {
    const known = cache.get(level)
    if (known) return known
    let props: LevelProps = { run: {} }
    for (const list of lists) {
      if (list) props = mergeLevel(props, readLevel(child(list, `a:lvl${level}pPr`), src.sctx))
    }
    cache.set(level, props)
    return props
  }
}

interface ListItem {
  paras: string[]
  sub: ListItem[] | null
}

function textXml(shape: XNode, src: Sources, ctx: Ctx): string {
  const txBody = child(shape, 'p:txBody')
  if (!txBody) return ''
  if (child(child(txBody, 'a:bodyPr'), 'a:normAutofit')) ctx.drops.add('text-autofit')
  const levels = levelChain(shape, src, ctx)
  // a shape style's font reference colors its text (white on an accent fill)
  // above the list styles, below anything the runs say
  const styleColor = src.sctx.colors.resolve(path(shape, 'p:style', 'a:fontRef'))
  const styled: LevelProps = { run: styleColor ? { color: styleColor } : {} }
  const blocks: Array<{ xml: string; listLevel: number | null }> = []
  const used = new Map<number, Bullet>()
  for (const p of children(txBody, 'a:p')) {
    const pPr = child(p, 'a:pPr')
    const level = Math.min(9, Math.max(1, (intAttr(pPr, 'lvl') ?? 0) + 1))
    const props = mergeLevel(mergeLevel(levels(level), styled), readLevel(pPr, src.sctx))
    const bullet =
      paragraphHasText(p) && props.bullet && props.bullet.kind !== 'none' ? props.bullet : null
    if (bullet && !used.has(level)) used.set(level, bullet)
    blocks.push({
      xml: paragraphXml(p, props, bullet !== null, src, ctx),
      listLevel: bullet ? level : null,
    })
  }
  // bulleted paragraphs → one list tree per consecutive run
  const listStyle = used.size > 0 ? listStyleName(used, levels, ctx) : undefined
  let out = ''
  let i = 0
  while (i < blocks.length) {
    if (blocks[i].listLevel === null) {
      out += blocks[i].xml
      i++
      continue
    }
    const root: ListItem[] = []
    while (i < blocks.length && blocks[i].listLevel !== null) {
      placeItem(root, blocks[i].listLevel! - 1, blocks[i].xml)
      i++
    }
    out += `<text:list text:style-name="${listStyle}">${listItemsXml(root)}</text:list>`
  }
  return out
}

/** append at `depth`, creating empty parent items when a level is skipped */
function placeItem(items: ListItem[], depth: number, xml: string): void {
  let level = items
  for (let d = 0; d < depth; d++) {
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

const AUTO_NUM: Record<string, { format: string; suffix: string; prefix?: string }> = {
  arabicPeriod: { format: '1', suffix: '.' },
  arabicParenR: { format: '1', suffix: ')' },
  arabicParenBoth: { format: '1', suffix: ')', prefix: '(' },
  arabicPlain: { format: '1', suffix: '' },
  alphaLcPeriod: { format: 'a', suffix: '.' },
  alphaUcPeriod: { format: 'A', suffix: '.' },
  alphaLcParenR: { format: 'a', suffix: ')' },
  alphaUcParenR: { format: 'A', suffix: ')' },
  romanLcPeriod: { format: 'i', suffix: '.' },
  romanUcPeriod: { format: 'I', suffix: '.' },
}

function listStyleName(
  used: Map<number, Bullet>,
  levels: (level: number) => LevelProps,
  ctx: Ctx,
): string {
  let inner = ''
  for (let level = 1; level <= 9; level++) {
    const props = levels(level)
    const inherited = props.bullet && props.bullet.kind !== 'none' ? props.bullet : undefined
    const bullet: Bullet = used.get(level) ?? inherited ?? { kind: 'char', char: '•' }
    const properties =
      '<style:list-level-properties text:list-level-position-and-space-mode="label-alignment">' +
      `<style:list-level-label-alignment text:label-followed-by="listtab" fo:text-indent="${emuToCm(props.indent ?? -342_900)}" fo:margin-left="${emuToCm(props.marL ?? 342_900 * level)}"/>` +
      '</style:list-level-properties>'
    if (bullet.kind === 'auto') {
      let scheme = AUTO_NUM[bullet.scheme]
      if (!scheme) {
        ctx.drops.add('list-number-formats')
        scheme = AUTO_NUM.arabicPeriod
      }
      inner += `<text:list-level-style-number text:level="${level}"${attrsXml({
        'style:num-prefix': scheme.prefix,
        'style:num-suffix': scheme.suffix || undefined,
        'style:num-format': scheme.format,
        'text:start-value': bullet.start !== 1 ? String(bullet.start) : undefined,
      })}>${properties}</text:list-level-style-number>`
    } else {
      const char = bullet.kind === 'char' ? ([...bullet.char][0] ?? '•') : '•'
      inner += `<text:list-level-style-bullet text:level="${level}" text:bullet-char="${escAttr(char)}">${properties}</text:list-level-style-bullet>`
    }
  }
  return ctx.auto.raw(
    'L',
    (name) => `<text:list-style style:name="${name}">${inner}</text:list-style>`,
    inner,
  )
}

function paragraphXml(
  p: XNode,
  props: LevelProps,
  inList: boolean,
  src: Sources,
  ctx: Ctx,
): string {
  const paraProps = propsElement('style:paragraph-properties', {
    'fo:text-align': props.align,
    'fo:margin-top': props.spaceBeforePt !== undefined ? pt(props.spaceBeforePt) : undefined,
    'fo:margin-bottom': props.spaceAfterPt !== undefined ? pt(props.spaceAfterPt) : undefined,
    // inside a list the level style owns the indents
    'fo:margin-left': !inList && props.marL ? emuToCm(props.marL) : undefined,
    'fo:text-indent': !inList && props.indent ? emuToCm(props.indent) : undefined,
    'fo:line-height':
      props.lineSpacingPct !== undefined ? `${Math.round(props.lineSpacingPct)}%` : undefined,
  })
  // the end-of-paragraph run sizes an empty paragraph
  const endRun = { ...props.run, ...readRun(child(p, 'a:endParaRPr'), src.sctx) }
  const style = ctx.auto.get('paragraph', 'P', paraProps + textProps(endRun, ctx))
  const flow = new TextFlow()
  let inner = ''
  for (const node of children(p)) {
    const name = nodeName(node)
    if (name === 'a:r' || name === 'a:fld') {
      const rPr = child(node, 'a:rPr')
      const text = textContent(child(node, 'a:t') ?? {})
      if (!text) continue
      const spanProps = textProps({ ...props.run, ...readRun(rPr, src.sctx) }, ctx)
      let span = flow.text(text)
      if (spanProps)
        span = `<text:span text:style-name="${ctx.auto.get('text', 'T', spanProps)}">${span}</text:span>`
      const link = child(rPr, 'a:hlinkClick')
      const rid = link ? attr(link, 'r:id') : undefined
      const rel = rid ? src.sctx.rels.get(rid) : undefined
      if (rel?.external)
        span = `<text:a xlink:type="simple" xlink:href="${escAttr(rel.target)}">${span}</text:a>`
      else if (link) ctx.drops.add('slide-links')
      inner += span
    } else if (name === 'a:br') {
      inner += flow.element('<text:line-break/>', true)
    } else if (name === 'mc:AlternateContent' || name === 'a14:m') {
      ctx.drops.add('equations')
    }
  }
  return inner
    ? `<text:p text:style-name="${style}">${inner}</text:p>`
    : `<text:p text:style-name="${style}"/>`
}

function textProps(run: RunProps, ctx: Ctx): string {
  if (run.font) ctx.fonts.add(run.font)
  return propsElement('style:text-properties', {
    'style:font-name': run.font,
    'fo:font-size': run.sizePt !== undefined ? pt(run.sizePt) : undefined,
    'fo:font-weight': run.bold === undefined ? undefined : run.bold ? 'bold' : 'normal',
    'fo:font-style': run.italic === undefined ? undefined : run.italic ? 'italic' : 'normal',
    'style:text-underline-style':
      run.underline === undefined ? undefined : run.underline ? 'solid' : 'none',
    'style:text-underline-width': run.underline ? 'auto' : undefined,
    'style:text-underline-color': run.underline ? 'font-color' : undefined,
    'style:text-line-through-style':
      run.strike === undefined ? undefined : run.strike ? 'solid' : 'none',
    'fo:color': run.color,
    'style:text-position': run.baseline ? `${run.baseline > 0 ? 'super' : 'sub'} 58%` : undefined,
    'fo:text-transform': run.caps === 'all' ? 'uppercase' : undefined,
    'fo:font-variant': run.caps === 'small' ? 'small-caps' : undefined,
  })
}

// -- notes ------------------------------------------------------------------------------------

async function notesXml(
  pkg: OoxmlPackage,
  slideRels: Map<string, Relationship>,
  src: Sources,
  ctx: Ctx,
  size: { cx: number; cy: number },
): Promise<string> {
  const rel = [...slideRels.values()].find((r) => r.type.endsWith('/notesSlide'))
  if (!rel) return ''
  const notes = await pkg.xml(rel.target)
  const tree = path(notes, 'p:cSld', 'p:spTree')
  const body = tree
    ? allShapes(tree).find((shape) => placeholderOf(shape)?.type === 'body')
    : undefined
  if (!body || !children(child(body, 'p:txBody') ?? {}, 'a:p').some(paragraphHasText)) return ''
  const notesSources: Sources = { ...src, layoutTree: null, masterTree: null, masterTxStyles: null }
  const text = textXml(body, notesSources, ctx)
  // an A4 portrait notes page: the slide thumbnail on top, the notes below
  const pageWidth = 7_560_000
  const thumbWidth = Math.round(pageWidth * 0.7)
  const thumbHeight = Math.round((thumbWidth * size.cy) / size.cx)
  return (
    '<presentation:notes>' +
    `<draw:page-thumbnail draw:layer="layout" svg:x="${emuToCm(Math.round(pageWidth * 0.15))}" svg:y="1.5cm" svg:width="${emuToCm(thumbWidth)}" svg:height="${emuToCm(thumbHeight)}" presentation:class="page"/>` +
    `<draw:frame presentation:class="notes" presentation:placeholder="false" draw:layer="layout" svg:x="2cm" svg:y="${emuToCm(540_000 + thumbHeight + 360_000)}" svg:width="17cm" svg:height="12cm">` +
    `<draw:text-box>${text}</draw:text-box></draw:frame>` +
    '</presentation:notes>'
  )
}
