import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { atomicCopyFile, atomicWriteFile, atomicWriteVia } from '../src/atomic-write'
import { MAX_FILE_NAME_BYTES, siblingTempName } from '../src/temp-name'

const bytes = (text: string) => Buffer.byteLength(text, 'utf8')
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/
// APFS and NTFS count UTF-16 units, ext4 counts bytes: a 255-character ASCII
// name is at the limit everywhere, the Korean and emoji names on ext4
const longAscii = `${'a'.repeat(250)}.docx`
// 83 Hangul syllables (3 bytes each) + ".docx" = 254 bytes: a valid name with no room for a suffix
const longKorean = `${'가'.repeat(83)}.docx`
// emoji are 4 bytes each: 62 of them + ".xlsx" = 253 bytes
const longEmoji = `${'😀'.repeat(62)}.xlsx`

const dirs: string[] = []
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})
const scratch = () => {
  const dir = mkdtempSync(join(tmpdir(), 'temp-name-'))
  dirs.push(dir)
  return dir
}

describe('siblingTempName', () => {
  it('keeps a short name whole', () => {
    expect(siblingTempName('report.docx', '.abc.tmp')).toBe('report.docx.abc.tmp')
  })

  it('cuts a long Korean name to 255 bytes on a character boundary', () => {
    expect(bytes(longKorean)).toBe(254)
    const name = siblingTempName(longKorean, '.0123456789ab.tmp')
    expect(bytes(name)).toBeLessThanOrEqual(MAX_FILE_NAME_BYTES)
    expect(name.endsWith('.0123456789ab.tmp')).toBe(true)
    expect(name).not.toContain('�')
    expect(name.startsWith('가'.repeat(70))).toBe(true)
  })

  it('never splits an emoji into a lone surrogate', () => {
    const name = siblingTempName(longEmoji, '.unsaved.tmp')
    expect(bytes(name)).toBeLessThanOrEqual(MAX_FILE_NAME_BYTES)
    expect(name).not.toMatch(LONE_SURROGATE)
    expect(Buffer.from(name, 'utf8').toString('utf8')).toBe(name)
  })

  it('gives two long names with the same beginning different stable names', () => {
    const a = `${'가'.repeat(83)}.docx`
    const b = `${'가'.repeat(83)}.xlsx`
    expect(siblingTempName(a, '.unsaved.tmp')).not.toBe(siblingTempName(b, '.unsaved.tmp'))
    expect(siblingTempName(a, '.unsaved.tmp')).toBe(siblingTempName(a, '.unsaved.tmp'))
  })
})

describe('atomic writes of a name near the length limit', () => {
  it.each([longAscii, longKorean, longEmoji])(
    'atomicWriteFile saves %s and leaves no temp',
    async (name) => {
      const dir = scratch()
      const target = join(dir, name)
      await atomicWriteFile(target, Buffer.from('first'))
      await atomicWriteFile(target, Buffer.from('second'))
      expect(readFileSync(target, 'utf8')).toBe('second')
      expect(readdirSync(dir)).toEqual([name])
    },
  )

  it('atomicCopyFile and atomicWriteVia save a long Korean name', async () => {
    const dir = scratch()
    const source = join(dir, 'source.bin')
    await atomicWriteFile(source, Buffer.from('copied'))
    const target = join(dir, longKorean)
    await atomicCopyFile(source, target)
    expect(readFileSync(target, 'utf8')).toBe('copied')
    await atomicWriteVia(target, async (tmp) => {
      expect(bytes(tmp.slice(dir.length + 1))).toBeLessThanOrEqual(MAX_FILE_NAME_BYTES)
      await import('node:fs/promises').then((fs) => fs.writeFile(tmp, 'streamed'))
    })
    expect(readFileSync(target, 'utf8')).toBe('streamed')
    expect(readdirSync(dir).sort()).toEqual([longKorean, 'source.bin'].sort())
  })
})
