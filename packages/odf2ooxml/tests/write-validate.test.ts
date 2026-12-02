import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { ODF_MIME, validateOdfPackage } from '../src/index'
import { buildOdfPackage, documentRoot } from '../src/write/package'

const CONTENT = documentRoot(
  'document-content',
  '<office:body><office:text><text:p>x</text:p></office:text></office:body>',
)
const STYLES = documentRoot('document-styles', '<office:styles/>')

describe('validateOdfPackage', () => {
  it('accepts a package built by buildOdfPackage', async () => {
    const bytes = await buildOdfPackage({
      mime: ODF_MIME.text,
      contentXml: CONTENT,
      stylesXml: STYLES,
    })
    expect(await validateOdfPackage(bytes, ODF_MIME.text)).toEqual({ ok: true, errors: [] })
    // the raw header: STORED, no extra field, the exact media type right after the name
    expect(bytes[8] | (bytes[9] << 8)).toBe(0)
    expect(bytes[28] | (bytes[29] << 8)).toBe(0)
    expect(new TextDecoder().decode(bytes.subarray(30, 38))).toBe('mimetype')
    expect(new TextDecoder().decode(bytes.subarray(38, 38 + ODF_MIME.text.length))).toBe(
      ODF_MIME.text,
    )
  })

  it('rejects a deflated mimetype and a missing manifest', async () => {
    const zip = new JSZip()
    zip.file('mimetype', ODF_MIME.text)
    zip.file('content.xml', CONTENT)
    zip.file('styles.xml', STYLES)
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    const result = await validateOdfPackage(bytes, ODF_MIME.text)
    expect(result.ok).toBe(false)
    expect(result.errors).toContain('mimetype compression method is 8, not 0 (STORED)')
    expect(result.errors).toContain('META-INF/manifest.xml missing')
    expect(result.errors).toContain('meta.xml missing')
  })

  it('rejects a wrong first entry and a wrong media type', async () => {
    const zip = new JSZip()
    zip.file('content.xml', CONTENT)
    zip.file('mimetype', ODF_MIME.text, { compression: 'STORE' })
    const bytes = await zip.generateAsync({ type: 'uint8array' })
    const result = await validateOdfPackage(bytes, ODF_MIME.spreadsheet)
    expect(result.errors).toContain('first entry is "content.xml", not "mimetype"')
  })

  it('rejects a manifest that misses a part or lists a missing one', async () => {
    const good = await buildOdfPackage({
      mime: ODF_MIME.text,
      contentXml: CONTENT,
      stylesXml: STYLES,
    })
    const zip = await JSZip.loadAsync(good)
    const manifest = (await zip.file('META-INF/manifest.xml')!.async('string'))
      .replace(/<manifest:file-entry manifest:full-path="styles.xml"[^>]*\/>/, '')
      .replace(
        '</manifest:manifest>',
        '<manifest:file-entry manifest:full-path="Pictures/gone.png" manifest:media-type="image/png"/></manifest:manifest>',
      )
    zip.file('META-INF/manifest.xml', manifest)
    const result = await validateOdfPackage(await rezip(zip), ODF_MIME.text)
    expect(result.errors).toEqual([
      'zip entry not in manifest: styles.xml',
      'manifest lists a missing part: Pictures/gone.png',
    ])
  })

  it('rejects malformed XML and undeclared namespace prefixes', async () => {
    const good = await buildOdfPackage({
      mime: ODF_MIME.text,
      contentXml: CONTENT,
      stylesXml: STYLES,
    })
    const zip = await JSZip.loadAsync(good)
    zip.file(
      'content.xml',
      '<?xml version="1.0" encoding="UTF-8"?><office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0">' +
        '<office:body><loext:thing/><table:table-cell table:formula="of:=1"/></office:body></office:document-content>',
    )
    zip.file('styles.xml', '<office:document-styles><unclosed></office:document-styles>')
    const result = await validateOdfPackage(await rezip(zip), ODF_MIME.text)
    expect(result.errors).toContain('content.xml: namespace prefix "loext" not declared')
    expect(result.errors).toContain('content.xml: namespace prefix "of" not declared')
    expect(result.errors.some((e) => e.startsWith('styles.xml not well-formed'))).toBe(true)
  })
})

/** re-zip keeping mimetype first and STORED */
async function rezip(zip: JSZip): Promise<Uint8Array> {
  const out = new JSZip()
  out.file('mimetype', await zip.file('mimetype')!.async('string'), { compression: 'STORE' })
  for (const name of Object.keys(zip.files)) {
    if (name === 'mimetype' || zip.files[name].dir) continue
    out.file(name, await zip.file(name)!.async('uint8array'), { createFolders: false })
  }
  return out.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
}
