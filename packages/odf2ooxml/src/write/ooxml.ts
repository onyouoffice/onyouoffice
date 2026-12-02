/**
 * OOXML package reading for the export filters: the zip, its XML parts in
 * the same ordered tree the import side uses (xml.ts), and relationship
 * lookup. Every part goes through the same inflate cap as the ODF loader, so
 * a crafted .docx costs no more than a crafted .odt.
 */

import JSZip from 'jszip'
import { exceedsCap, inflateCapped, OdfConvertError } from '../odf'
import { attr, nodeChildren, nodeName, parseOdfXml, type XNode } from '../xml'
import { stripIllegalXml } from './package'

export interface Relationship {
  id: string
  type: string
  /** resolved zip path for internal targets; the raw target for external ones */
  target: string
  external: boolean
}

export class OoxmlPackage {
  private relsCache = new Map<string, Map<string, Relationship>>()

  private constructor(private readonly zip: JSZip) {}

  static async load(bytes: Uint8Array): Promise<OoxmlPackage> {
    try {
      return new OoxmlPackage(await JSZip.loadAsync(bytes))
    } catch {
      throw new OdfConvertError('unreadable')
    }
  }

  has(path: string): boolean {
    return this.zip.file(path) !== null
  }

  async bytes(path: string): Promise<Uint8Array | null> {
    const entry = this.zip.file(path)
    if (!entry) return null
    if (exceedsCap(entry)) throw new OdfConvertError('unreadable')
    try {
      return await inflateCapped(entry)
    } catch (err) {
      if (err instanceof OdfConvertError) throw err
      return null
    }
  }

  /** the root element of an XML part; null when missing or malformed */
  async xml(path: string): Promise<XNode | null> {
    const raw = await this.bytes(path)
    if (!raw) return null
    const nodes = parseOdfXml(decodeCharRefs(new TextDecoder().decode(raw)))
    if (!nodes) return null
    return (
      nodes.find((node) => {
        const name = nodeName(node)
        return name !== null && name !== '?xml' && !name.startsWith('#')
      }) ?? null
    )
  }

  /** relationships of a part (`word/document.xml` → `word/_rels/document.xml.rels`) */
  async rels(partPath: string): Promise<Map<string, Relationship>> {
    const cached = this.relsCache.get(partPath)
    if (cached) return cached
    const slash = partPath.lastIndexOf('/')
    const dir = slash >= 0 ? partPath.slice(0, slash) : ''
    const file = partPath.slice(slash + 1)
    const relsPath = `${dir ? dir + '/' : ''}_rels/${file}.rels`
    const out = new Map<string, Relationship>()
    const root = await this.xml(relsPath)
    if (root) {
      for (const rel of nodeChildren(root)) {
        if (nodeName(rel) !== 'Relationship') continue
        const id = attr(rel, 'Id')
        const target = attr(rel, 'Target')
        if (!id || target === undefined) continue
        const external = attr(rel, 'TargetMode') === 'External'
        out.set(id, {
          id,
          type: attr(rel, 'Type') ?? '',
          target: external ? target : resolvePath(dir, target),
          external,
        })
      }
    }
    this.relsCache.set(partPath, out)
    return out
  }

  /** the first relationship of a part whose type ends in `/<suffix>` */
  async relByType(partPath: string, suffix: string): Promise<Relationship | null> {
    for (const rel of (await this.rels(partPath)).values()) {
      if (rel.type.endsWith(`/${suffix}`)) return rel
    }
    return null
  }

  /** docProps/core.xml → the meta fields ODF keeps */
  async coreMeta(): Promise<{
    title?: string
    creator?: string
    created?: string
    modified?: string
  }> {
    const root = await this.xml('docProps/core.xml')
    if (!root) return {}
    const out: { title?: string; creator?: string; created?: string; modified?: string } = {}
    for (const child of nodeChildren(root)) {
      const name = nodeName(child)
      const text = textContent(child).trim()
      if (!text) continue
      if (name === 'dc:title') out.title = text
      else if (name === 'dc:creator') out.creator = text
      else if (name === 'dcterms:created') out.created = text
      else if (name === 'dcterms:modified') out.modified = text
    }
    return out
  }
}

/**
 * Resolve numeric character references (`&#233;`, `&#x1F600;`) before the
 * parse: the shared parser decodes only the five named entities, and Word
 * writes numeric ones in attributes (`descr="a&#10;b"`) and text. Markup
 * characters come back as their named entity so the XML stays the same
 * document; a reference to a character XML forbids is dropped.
 */
export function decodeCharRefs(xml: string): string {
  return xml.replace(/&#(x[0-9a-fA-F]+|[0-9]+);/g, (_, ref: string) => {
    const code = ref[0] === 'x' ? parseInt(ref.slice(1), 16) : parseInt(ref, 10)
    if (!Number.isFinite(code) || code > 0x10ffff) return ''
    const char = String.fromCodePoint(code)
    switch (char) {
      case '&':
        return '&amp;'
      case '<':
        return '&lt;'
      case '>':
        return '&gt;'
      case '"':
        return '&quot;'
      case "'":
        return '&apos;'
      default:
        return stripIllegalXml(char)
    }
  })
}

/** join a relationship target onto its source directory (`../media/x.png` etc.) */
export function resolvePath(dir: string, target: string): string {
  if (target.startsWith('/')) return target.slice(1)
  const parts = dir ? dir.split('/') : []
  for (const segment of target.split('/')) {
    if (segment === '..') parts.pop()
    else if (segment !== '.' && segment !== '') parts.push(segment)
  }
  return parts.join('/')
}

// -- tree helpers (local-name tolerant, like xml.ts) ---------------------------

export function children(node: XNode, name?: string): XNode[] {
  const out: XNode[] = []
  for (const child of nodeChildren(node)) {
    const childName = nodeName(child)
    if (!childName || childName.startsWith('#')) continue
    if (name === undefined || childName === name) out.push(child)
  }
  return out
}

export function child(node: XNode | null | undefined, name: string): XNode | null {
  if (!node) return null
  for (const c of nodeChildren(node)) if (nodeName(c) === name) return c
  return null
}

/** walk a path of direct children: `path(sp, 'p:spPr', 'a:xfrm', 'a:off')` */
export function path(node: XNode | null | undefined, ...names: string[]): XNode | null {
  let current: XNode | null = node ?? null
  for (const name of names) {
    current = child(current, name)
    if (!current) return null
  }
  return current
}

export function firstDeep(node: XNode, name: string): XNode | null {
  for (const c of nodeChildren(node)) {
    if (nodeName(c) === name) return c
    const found = firstDeep(c, name)
    if (found) return found
  }
  return null
}

export function textContent(node: XNode): string {
  const text = node['#text']
  if (typeof text === 'string') return text
  let out = ''
  for (const c of nodeChildren(node)) out += textContent(c)
  return out
}

/** integer attribute or null */
export function intAttr(node: XNode | null | undefined, name: string): number | null {
  if (!node) return null
  const raw = attr(node, name)
  if (raw === undefined) return null
  const value = Number(raw)
  return Number.isFinite(value) ? Math.round(value) : null
}

/**
 * OOXML on/off value (ST_OnOff): an element present without `w:val` is on;
 * `0`, `false`, `off` are off.
 */
export function onOff(node: XNode | null | undefined, valAttr = 'w:val'): boolean | undefined {
  if (!node) return undefined
  const value = attr(node, valAttr)
  if (value === undefined) return true
  return !(value === '0' || value === 'false' || value === 'off' || value === 'none')
}

/** `RRGGBB` → `#rrggbb`, or null for `auto` / malformed */
export function hexColor(value: string | undefined): string | null {
  if (!value) return null
  const hex = value.trim()
  if (/^[0-9A-Fa-f]{6}$/.test(hex)) return `#${hex.toLowerCase()}`
  if (/^[0-9A-Fa-f]{8}$/.test(hex)) return `#${hex.slice(2).toLowerCase()}` // ARGB (sml)
  return null
}
