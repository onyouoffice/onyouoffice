/**
 * ODF package assembly shared by the three export filters (.docx → .odt,
 * .xlsx → .ods, .pptx → .odp).
 *
 * ODF 1.3 part 2 §3.3 pins the container layout readers sniff on: the
 * `mimetype` entry comes first, is STORED (compression method 0), carries no
 * extra field and holds exactly the media type with no trailing newline.
 * LibreOffice and most validators reject or "repair" a package that breaks
 * any of those, so the bytes are built here once and checked by
 * `validateOdfPackage` in the tests.
 *
 * The other parts: `META-INF/manifest.xml` (every part with its media type),
 * `meta.xml`, `styles.xml`, `content.xml`, and any media copied into
 * `Pictures/`.
 */

import JSZip from 'jszip'

export const ODF_MIME = {
  text: 'application/vnd.oasis.opendocument.text',
  spreadsheet: 'application/vnd.oasis.opendocument.spreadsheet',
  presentation: 'application/vnd.oasis.opendocument.presentation',
} as const

export const ODF_VERSION = '1.3'

/** the namespace set every part declares on its root (unused ones are harmless) */
export const ODF_NAMESPACES: Record<string, string> = {
  office: 'urn:oasis:names:tc:opendocument:xmlns:office:1.0',
  style: 'urn:oasis:names:tc:opendocument:xmlns:style:1.0',
  text: 'urn:oasis:names:tc:opendocument:xmlns:text:1.0',
  table: 'urn:oasis:names:tc:opendocument:xmlns:table:1.0',
  draw: 'urn:oasis:names:tc:opendocument:xmlns:drawing:1.0',
  fo: 'urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0',
  xlink: 'http://www.w3.org/1999/xlink',
  dc: 'http://purl.org/dc/elements/1.1/',
  meta: 'urn:oasis:names:tc:opendocument:xmlns:meta:1.0',
  number: 'urn:oasis:names:tc:opendocument:xmlns:datastyle:1.0',
  presentation: 'urn:oasis:names:tc:opendocument:xmlns:presentation:1.0',
  svg: 'urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0',
  of: 'urn:oasis:names:tc:opendocument:xmlns:of:1.2',
  smil: 'urn:oasis:names:tc:opendocument:xmlns:smil-compatible:1.0',
  anim: 'urn:oasis:names:tc:opendocument:xmlns:animation:1.0',
}

/** ` xmlns:office="…" …` for a part root */
export function namespaceAttrs(): string {
  return Object.entries(ODF_NAMESPACES)
    .map(([prefix, uri]) => ` xmlns:${prefix}="${uri}"`)
    .join('')
}

export interface OdfMedia {
  /** path inside the package, e.g. `Pictures/image1.png` */
  path: string
  bytes: Uint8Array
  mediaType: string
}

export interface OdfDocumentMeta {
  title?: string
  creator?: string
  /** ISO 8601 date-times; default to "now" */
  created?: string
  modified?: string
}

export interface OdfPackageParts {
  mime: string
  /** the office:automatic-styles + office:body payload is the caller's; this is the full part */
  contentXml: string
  stylesXml: string
  settingsXml?: string
  meta?: OdfDocumentMeta
  media?: OdfMedia[]
}

export const GENERATOR = 'Onyou Office'

const XML_DECL = '<?xml version="1.0" encoding="UTF-8"?>'

/** Assemble the package. The zip entry order is mimetype, manifest, then the parts. */
export async function buildOdfPackage(parts: OdfPackageParts): Promise<Uint8Array> {
  // createFolders: false — JSZip otherwise adds `META-INF/` and `Pictures/`
  // directory entries, which the manifest does not (and need not) list
  const zip = new JSZip()
  const entries: Array<{ path: string; mediaType: string }> = [
    { path: 'content.xml', mediaType: 'text/xml' },
    { path: 'styles.xml', mediaType: 'text/xml' },
    { path: 'meta.xml', mediaType: 'text/xml' },
  ]
  if (parts.settingsXml) entries.push({ path: 'settings.xml', mediaType: 'text/xml' })
  for (const media of parts.media ?? []) {
    entries.push({ path: media.path, mediaType: media.mediaType })
  }

  // first, STORED, exactly the media type
  zip.file('mimetype', parts.mime, { compression: 'STORE', createFolders: false })
  zip.file('META-INF/manifest.xml', manifestXml(parts.mime, entries), { createFolders: false })
  zip.file('content.xml', parts.contentXml, { createFolders: false })
  zip.file('styles.xml', parts.stylesXml, { createFolders: false })
  zip.file('meta.xml', metaXml(parts.meta ?? {}), { createFolders: false })
  if (parts.settingsXml) zip.file('settings.xml', parts.settingsXml, { createFolders: false })
  for (const media of parts.media ?? []) {
    // pictures are already compressed; STORE keeps the save cheap
    zip.file(media.path, media.bytes, { compression: 'STORE', createFolders: false })
  }
  return zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
    // no data descriptors: `mimetype` must carry its sizes in the local header
    streamFiles: false,
  })
}

function manifestXml(mime: string, entries: Array<{ path: string; mediaType: string }>): string {
  let out =
    XML_DECL +
    '<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.3">' +
    `<manifest:file-entry manifest:full-path="/" manifest:version="1.3" manifest:media-type="${escAttr(mime)}"/>`
  for (const entry of entries) {
    out += `<manifest:file-entry manifest:full-path="${escAttr(entry.path)}" manifest:media-type="${escAttr(entry.mediaType)}"/>`
  }
  return out + '</manifest:manifest>'
}

function metaXml(meta: OdfDocumentMeta): string {
  const now = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
  const created = isoDateTime(meta.created) ?? now
  const modified = isoDateTime(meta.modified) ?? created
  return (
    XML_DECL +
    `<office:document-meta${namespaceAttrs()} office:version="${ODF_VERSION}"><office:meta>` +
    `<meta:generator>${escText(GENERATOR)}</meta:generator>` +
    (meta.title ? `<dc:title>${escText(meta.title)}</dc:title>` : '') +
    (meta.creator ? `<meta:initial-creator>${escText(meta.creator)}</meta:initial-creator>` : '') +
    `<meta:creation-date>${created}</meta:creation-date>` +
    `<dc:date>${modified}</dc:date>` +
    '</office:meta></office:document-meta>'
  )
}

/** an xsd:dateTime the meta schema accepts, or null */
function isoDateTime(text: string | undefined): string | null {
  if (!text) return null
  const trimmed = text.trim()
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?$/.test(trimmed)
    ? trimmed
    : null
}

/** the root of content.xml / styles.xml with every namespace declared */
export function documentRoot(kind: 'document-content' | 'document-styles', inner: string): string {
  return (
    XML_DECL +
    `<office:${kind}${namespaceAttrs()} office:version="${ODF_VERSION}">${inner}</office:${kind}>`
  )
}

// -- XML text helpers ---------------------------------------------------------

/**
 * Characters XML 1.0 forbids outright (C0 controls other than tab/LF/CR,
 * lone surrogates, U+FFFE/U+FFFF). OOXML smuggles them in as `_x0001_` or
 * raw bytes; writing one makes the whole part unreadable.
 */
const ILLEGAL_XML =
  // eslint-disable-next-line no-control-regex
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g

export function stripIllegalXml(text: string): string {
  return text.replace(ILLEGAL_XML, '')
}

export function escText(text: string): string {
  return stripIllegalXml(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export function escAttr(text: string): string {
  return escText(text)
    .replace(/"/g, '&quot;')
    .replace(/\t/g, '&#9;')
    .replace(/\n/g, '&#10;')
    .replace(/\r/g, '&#13;')
}

/**
 * Plain text as ODF paragraph content. ODF collapses whitespace like HTML:
 * a run of spaces is one literal space followed by `<text:s text:c="n"/>`, a
 * space at the start of a paragraph (or after another collapsed space) needs
 * a `text:s` of its own, and tabs / newlines are elements. Collapsing runs
 * across span boundaries, so one `TextFlow` follows a whole paragraph.
 */
export class TextFlow {
  /** whether the content written so far ends where a literal space would collapse */
  private collapsing = true

  text(text: string): string {
    const out: string[] = []
    // collapsed spaces waiting to be written as one <text:s/>; counting them
    // keeps a long run of spaces linear instead of rewriting the output
    let pending = 0
    const flush = (): void => {
      if (pending === 0) return
      out.push(pending === 1 ? '<text:s/>' : `<text:s text:c="${pending}"/>`)
      pending = 0
    }
    for (const char of stripIllegalXml(text)) {
      if (char === ' ') {
        if (this.collapsing) pending++
        else {
          out.push(' ')
          this.collapsing = true
        }
        continue
      }
      if (char === '\r') continue // CR alone is not content in either format
      flush()
      if (char === '\t') {
        out.push('<text:tab/>')
        this.collapsing = false
      } else if (char === '\n') {
        out.push('<text:line-break/>')
        this.collapsing = true
      } else {
        out.push(escText(char))
        this.collapsing = false
      }
    }
    flush()
    return out.join('')
  }

  /** an element that is not text (a tab, a frame) ends the space run */
  element(xml: string, collapsingAfter = false): string {
    this.collapsing = collapsingAfter
    return xml
  }
}

/** a whole paragraph's worth of plain text */
export function odfTextContent(text: string): string {
  return new TextFlow().text(text)
}

// -- lengths ----------------------------------------------------------------------

/** EMU → `"2.54cm"` (at most 4 decimals, trailing zeros trimmed) */
export function emuToCm(emu: number): string {
  return `${trimNumber(emu / 360_000, 4)}cm`
}

/** twips (1/20 pt) → cm */
export function twipsToCm(twips: number): string {
  return emuToCm(twips * 635)
}

/** points → `"12pt"` */
export function pt(value: number): string {
  return `${trimNumber(value, 2)}pt`
}

export function trimNumber(value: number, decimals: number): string {
  const fixed = value.toFixed(decimals)
  return fixed.includes('.') ? fixed.replace(/0+$/, '').replace(/\.$/, '') : fixed
}

// -- automatic style registry --------------------------------------------------

/**
 * Deduplicating registry for automatic styles: identical property sets share
 * one `style:style`, named `<prefix><n>` in first-use order.
 */
export class AutoStyles {
  private byKey = new Map<string, string>()
  private order: string[] = []
  private counters = new Map<string, number>()

  /**
   * Register a style and return its name. `inner` is the property elements
   * (e.g. `<style:text-properties fo:font-weight="bold"/>`).
   */
  get(family: string, prefix: string, inner: string, extraAttrs = ''): string {
    const key = `${family}|${extraAttrs}|${inner}`
    const known = this.byKey.get(key)
    if (known) return known
    const n = (this.counters.get(prefix) ?? 0) + 1
    this.counters.set(prefix, n)
    const name = `${prefix}${n}`
    this.byKey.set(key, name)
    this.order.push(
      `<style:style style:name="${name}" style:family="${family}"${extraAttrs}>${inner}</style:style>`,
    )
    return name
  }

  /** a pre-rendered style element (list styles, data styles) under a fresh name */
  raw(prefix: string, render: (name: string) => string, key: string): string {
    const fullKey = `raw|${prefix}|${key}`
    const known = this.byKey.get(fullKey)
    if (known) return known
    const n = (this.counters.get(prefix) ?? 0) + 1
    this.counters.set(prefix, n)
    const name = `${prefix}${n}`
    this.byKey.set(fullKey, name)
    this.order.push(render(name))
    return name
  }

  xml(): string {
    return this.order.join('')
  }
}

/** `{'fo:font-weight': 'bold', …}` → ` fo:font-weight="bold" …` (undefined values skipped) */
export function attrsXml(attrs: Record<string, string | undefined>): string {
  let out = ''
  for (const [key, value] of Object.entries(attrs)) {
    if (value !== undefined) out += ` ${key}="${escAttr(value)}"`
  }
  return out
}

/** `<name attrs/>` or '' when there are no attributes */
export function propsElement(name: string, attrs: Record<string, string | undefined>): string {
  const rendered = attrsXml(attrs)
  return rendered ? `<${name}${rendered}/>` : ''
}

/** image media type from the first bytes, else the extension */
export function imageMediaType(bytes: Uint8Array, path: string): string | null {
  const b = bytes
  if (b.length >= 4 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47)
    return 'image/png'
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
  if (b.length >= 3 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return 'image/gif'
  if (b.length >= 2 && b[0] === 0x42 && b[1] === 0x4d) return 'image/bmp'
  const lower = path.toLowerCase()
  if (lower.endsWith('.svg')) return 'image/svg+xml'
  if (lower.endsWith('.png')) return 'image/png'
  if (/\.jpe?g$/.test(lower)) return 'image/jpeg'
  if (lower.endsWith('.gif')) return 'image/gif'
  if (lower.endsWith('.bmp')) return 'image/bmp'
  if (/\.tiff?$/.test(lower)) return 'image/tiff'
  return null
}

const EXT_BY_MEDIA: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
  'image/svg+xml': 'svg',
  'image/tiff': 'tif',
}

/**
 * Copies OOXML media into `Pictures/`, once per source part, with names
 * derived from a counter (source names may collide across folders).
 */
export class PictureStore {
  private bySource = new Map<string, OdfMedia>()
  readonly media: OdfMedia[] = []

  add(sourcePath: string, bytes: Uint8Array): OdfMedia | null {
    const known = this.bySource.get(sourcePath)
    if (known) return known
    const mediaType = imageMediaType(bytes, sourcePath)
    if (!mediaType) return null
    const entry: OdfMedia = {
      path: `Pictures/image${this.media.length + 1}.${EXT_BY_MEDIA[mediaType]}`,
      bytes,
      mediaType,
    }
    this.bySource.set(sourcePath, entry)
    this.media.push(entry)
    return entry
  }
}

/** `<draw:image>` for a stored picture (embedded, loaded with the document) */
export function drawImageXml(media: OdfMedia, inner = ''): string {
  return `<draw:image xlink:href="${escAttr(media.path)}" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad" draw:mime-type="${media.mediaType}">${inner}</draw:image>`
}
