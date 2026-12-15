import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'

const require = createRequire(import.meta.url)
const { manifest, storeVersion } = require('../../../tools/release/store.cjs')
const builder = require('../electron-builder.cjs')

describe('Microsoft Store packages', () => {
  it('reserves the revision for the Store and orders the first stable release after beta', () => {
    expect(storeVersion('0.9.5')).toBe('1.9.5.0')
    expect(storeVersion('1.0.0')).toBe('2.0.0.0')
    for (const invalid of ['1.0.1-rc', '0.65536.1', '65535.0.1', '1.2.3.4']) {
      expect(() => storeVersion(invalid)).toThrow()
    }
  })

  it('requires Partner Center values unless preview is explicit', () => {
    expect(() => manifest({}, false)).toThrow('Partner Center')
    expect(manifest({}, true)).toContain('OnyouOffice.LocalPreview')
    const xml = manifest(
      {
        STORE_IDENTITY_NAME: 'Example.Office',
        STORE_PUBLISHER: 'CN=Example',
        STORE_PUBLISHER_DISPLAY_NAME: 'A & B',
      },
      false,
    )
    expect(xml).toContain('A &amp; B')
    expect(xml).not.toContain('LocalPreview')
    expect(xml).toContain('Executable="app\\OnyouOffice.exe"')
  })

  it('retains all document associations and the independent NSIS target', () => {
    const xml = manifest({}, true)
    expect(builder.win.target[0].target).toBe('nsis')
    expect(builder.fileAssociations.length).toBeGreaterThan(0)
    for (const { ext } of builder.fileAssociations) {
      expect(xml).toContain('<uap:FileType>.' + ext + '</uap:FileType>')
    }
  })
})
