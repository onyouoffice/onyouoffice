/**
 * Structural checks for an ODF package, on its raw bytes. This is the guard
 * the export tests run on every file they produce (no LibreOffice is
 * available in CI to open them): the container rules a reader sniffs on, the
 * manifest's agreement with the zip, and well-formed parts whose namespace
 * prefixes are all declared.
 */

import JSZip from 'jszip'
import { XMLValidator } from 'fast-xml-parser'
import { parseOdfXml, nodeAttrs, nodeChildren, nodeName, type XNode } from '../xml'

export interface OdfValidation {
  ok: boolean
  errors: string[]
}

const LOCAL_HEADER = 0x04034b50

export async function validateOdfPackage(
  bytes: Uint8Array,
  expectedMime: string,
): Promise<OdfValidation> {
  const errors: string[] = []
  checkMimetypeEntry(bytes, expectedMime, errors)

  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(bytes)
  } catch (err) {
    errors.push(`zip unreadable: ${String(err)}`)
    return { ok: false, errors }
  }
  const entries = Object.keys(zip.files).filter((path) => !zip.files[path].dir)

  // -- manifest ---------------------------------------------------------------
  const manifestEntry = zip.file('META-INF/manifest.xml')
  if (!manifestEntry) {
    errors.push('META-INF/manifest.xml missing')
  } else {
    const manifest = await manifestEntry.async('string')
    const valid = XMLValidator.validate(manifest)
    if (valid !== true) errors.push(`manifest.xml not well-formed: ${valid.err.msg}`)
    const listed = new Map<string, string>()
    const roots = parseOdfXml(manifest) ?? []
    for (const root of roots) {
      if (nodeName(root) !== 'manifest:manifest') continue
      for (const child of nodeChildren(root)) {
        if (nodeName(child) !== 'manifest:file-entry') continue
        const a = nodeAttrs(child)
        listed.set(a['manifest:full-path'] ?? '', a['manifest:media-type'] ?? '')
      }
    }
    if (listed.get('/') !== expectedMime) {
      errors.push(`manifest root media-type is ${listed.get('/') ?? '(none)'}`)
    }
    for (const path of entries) {
      if (path === 'mimetype' || path === 'META-INF/manifest.xml') continue
      if (!listed.has(path)) errors.push(`zip entry not in manifest: ${path}`)
    }
    for (const [path, mediaType] of listed) {
      if (path === '/' || path.endsWith('/')) continue
      if (!zip.file(path)) errors.push(`manifest lists a missing part: ${path}`)
      if (!mediaType) errors.push(`manifest entry without media-type: ${path}`)
    }
  }

  // -- XML parts -------------------------------------------------------------
  for (const part of ['content.xml', 'styles.xml', 'meta.xml', 'settings.xml']) {
    const entry = zip.file(part)
    if (!entry) {
      if (part !== 'settings.xml') errors.push(`${part} missing`)
      continue
    }
    const xml = await entry.async('string')
    const valid = XMLValidator.validate(xml)
    if (valid !== true) {
      errors.push(`${part} not well-formed: ${valid.err.msg} (line ${valid.err.line})`)
      continue
    }
    checkNamespaces(part, xml, errors)
  }
  return { ok: errors.length === 0, errors }
}

/** ODF 1.3 part 2 §3.3: first entry `mimetype`, STORED, no extra field, exact content */
function checkMimetypeEntry(bytes: Uint8Array, expected: string, errors: string[]): void {
  if (bytes.length < 30) {
    errors.push('file too short for a zip local header')
    return
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (view.getUint32(0, true) !== LOCAL_HEADER) {
    errors.push('no local file header at offset 0')
    return
  }
  const flags = view.getUint16(6, true)
  const method = view.getUint16(8, true)
  const compressedSize = view.getUint32(18, true)
  const size = view.getUint32(22, true)
  const nameLength = view.getUint16(26, true)
  const extraLength = view.getUint16(28, true)
  const name = new TextDecoder().decode(bytes.subarray(30, 30 + nameLength))
  if (name !== 'mimetype') errors.push(`first entry is "${name}", not "mimetype"`)
  if (method !== 0) errors.push(`mimetype compression method is ${method}, not 0 (STORED)`)
  if (extraLength !== 0) errors.push(`mimetype has a ${extraLength}-byte extra field`)
  if (flags & 0x08) errors.push('mimetype uses a data descriptor (sizes not in the local header)')
  if (compressedSize !== size) errors.push('mimetype compressed size differs from its size')
  const start = 30 + nameLength + extraLength
  const content = new TextDecoder().decode(bytes.subarray(start, start + size))
  if (content !== expected) errors.push(`mimetype content is "${content}", expected "${expected}"`)
}

/**
 * Every element / attribute prefix used must be declared on the part root
 * (XMLValidator checks well-formedness only). The `of:` formula prefix lives
 * in attribute *values* (`table:formula="of:=…"`) and must be declared too.
 */
function checkNamespaces(part: string, xml: string, errors: string[]): void {
  const roots = parseOdfXml(xml) ?? []
  const root = roots.find((node) => {
    const name = nodeName(node)
    return name !== null && name !== '?xml'
  })
  if (!root) {
    errors.push(`${part}: no root element`)
    return
  }
  const declared = new Set<string>(['xml', 'xmlns'])
  for (const key of Object.keys(nodeAttrs(root))) {
    if (key.startsWith('xmlns:')) declared.add(key.slice(6))
  }
  const missing = new Set<string>()
  let usesOfFormula = false
  const visit = (node: XNode): void => {
    const name = nodeName(node)
    if (!name || name.startsWith('#') || name === '?xml') return
    const prefix = name.includes(':') ? name.slice(0, name.indexOf(':')) : null
    if (prefix && !declared.has(prefix)) missing.add(prefix)
    for (const [key, value] of Object.entries(nodeAttrs(node))) {
      if (key.includes(':')) {
        const attrPrefix = key.slice(0, key.indexOf(':'))
        if (!declared.has(attrPrefix)) missing.add(attrPrefix)
      }
      if (key === 'table:formula' && value.startsWith('of:')) usesOfFormula = true
    }
    for (const child of nodeChildren(node)) visit(child)
  }
  visit(root)
  if (usesOfFormula && !declared.has('of')) missing.add('of')
  for (const prefix of missing) errors.push(`${part}: namespace prefix "${prefix}" not declared`)
}
