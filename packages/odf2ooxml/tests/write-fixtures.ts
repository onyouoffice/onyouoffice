/**
 * Shared helpers for the OOXML → ODF export tests: minimal hand-written
 * OOXML packages, entry reading, and a `soffice` probe for the optional
 * LibreOffice smoke test.
 */

import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import JSZip from 'jszip'
import { expect } from 'vitest'
import { validateOdfPackage } from '../src/index'
import { nodeAttrs, nodeChildren, nodeName, type XNode } from '../src/xml'

/** 1×1 red PNG */
export const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='

export const pngBytes = (): Uint8Array => Uint8Array.from(Buffer.from(PNG_BASE64, 'base64'))

export async function buildZip(files: Record<string, string | Uint8Array>): Promise<Uint8Array> {
  const zip = new JSZip()
  for (const [path, body] of Object.entries(files)) zip.file(path, body)
  return zip.generateAsync({ type: 'uint8array' })
}

export async function readEntry(bytes: Uint8Array, path: string): Promise<string> {
  const zip = await JSZip.loadAsync(bytes)
  const entry = zip.file(path)
  if (!entry) throw new Error(`missing ${path}`)
  return entry.async('string')
}

export async function entryNames(bytes: Uint8Array): Promise<string[]> {
  const zip = await JSZip.loadAsync(bytes)
  return Object.keys(zip.files)
}

export async function expectValidOdf(bytes: Uint8Array, mime: string): Promise<void> {
  const result = await validateOdfPackage(bytes, mime)
  expect(result.errors).toEqual([])
  expect(result.ok).toBe(true)
}

export function rels(
  entries: Array<{ id: string; type: string; target: string; external?: boolean }>,
): string {
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    entries
      .map(
        (e) =>
          `<Relationship Id="${e.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${e.type}" Target="${e.target}"${e.external ? ' TargetMode="External"' : ''}/>`,
      )
      .join('') +
    '</Relationships>'
  )
}

export const ROOT_RELS = (target: string): string =>
  rels([{ id: 'rId1', type: 'officeDocument', target }])

export const CONTENT_TYPES =
  '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
  '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
  '<Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/></Types>'

/** true when LibreOffice's CLI is on PATH */
export function hasSoffice(): boolean {
  try {
    execFileSync('soffice', ['--version'], { stdio: 'ignore', timeout: 20_000 })
    return true
  } catch {
    return false
  }
}

/** convert an ODF file to PDF headless; returns whether a PDF came out */
export function sofficeToPdf(bytes: Uint8Array, ext: string): boolean {
  const dir = mkdtempSync(join(tmpdir(), 'odf-export-'))
  const source = join(dir, `probe.${ext}`)
  writeFileSync(source, bytes)
  // a profile per call: parallel test files would otherwise fight over the
  // shared user profile and all but one conversion fail
  const profile = pathToFileURL(join(dir, 'profile')).href
  execFileSync(
    'soffice',
    [
      `-env:UserInstallation=${profile}`,
      '--headless',
      '--convert-to',
      'pdf',
      '--outdir',
      dir,
      source,
    ],
    { stdio: 'ignore', timeout: 120_000 },
  )
  return readdirSync(dir).includes('probe.pdf')
}

/** ODF paragraph text with `text:s` / `text:tab` / `text:line-break` expanded */
export function odfText(node: XNode): string {
  const text = node['#text']
  if (typeof text === 'string') return text
  const name = nodeName(node)
  if (name === 'text:s') return ' '.repeat(Number(nodeAttrs(node)['text:c'] ?? '1'))
  if (name === 'text:tab') return '\t'
  if (name === 'text:line-break') return '\n'
  return nodeChildren(node).map(odfText).join('')
}

/** every descendant element with the given name, in document order */
export function findAll(nodes: XNode[], name: string, out: XNode[] = []): XNode[] {
  for (const node of nodes) {
    if (nodeName(node) === name) out.push(node)
    findAll(nodeChildren(node), name, out)
  }
  return out
}
