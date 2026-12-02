import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import { writeXlsxAtomically } from '../src/gateway/xlsx-gateway'
import { boundedSiblingName, MAX_FILE_NAME_BYTES, siblingTempPath } from '../src/gateway/temp-name'

const bytes = (text: string) => Buffer.byteLength(text, 'utf8')
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/
// 81 Hangul syllables (3 bytes each) + "ab" + ".xlsx" = 250 bytes: a valid
// workbook name with no room left for the staging suffix
const longKorean = `${'가'.repeat(81)}ab.xlsx`
// 80 kana (3 bytes each) + "abcde" + ".xlsx" = 250 bytes
const longJapanese = `${'あ'.repeat(80)}abcde.xlsx`
// 61 emoji (4 bytes each) + "a" + ".xlsx" = 250 bytes
const longEmoji = `${'😀'.repeat(61)}a.xlsx`
// APFS and NTFS count UTF-16 units, so the multibyte names above overflow on
// ext4 only; 245 ASCII letters + ".xlsx" is at the limit everywhere
const longAscii = `${'a'.repeat(245)}.xlsx`
const UUID_SUFFIX = '.0b6f3c1e-8d2a-4c7b-9e15-3f4a6d7c8b90.tmp'

const dirs: string[] = []
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})
const scratch = () => {
  const dir = mkdtempSync(join(tmpdir(), 'xlsx-temp-name-'))
  dirs.push(dir)
  return dir
}

describe('save staging names', () => {
  it('the test names are 250 bytes', () => {
    for (const name of [longKorean, longJapanese, longEmoji, longAscii])
      expect(bytes(name)).toBe(250)
  })

  it('keeps a short name whole', () => {
    expect(boundedSiblingName('Budget.xlsx', UUID_SUFFIX)).toBe(`Budget.xlsx${UUID_SUFFIX}`)
  })

  it.each([longKorean, longJapanese, longEmoji])(
    'bounds the staging name of %s to 255 bytes on a character boundary',
    (name) => {
      const staged = boundedSiblingName(name, UUID_SUFFIX)
      expect(bytes(staged)).toBeLessThanOrEqual(MAX_FILE_NAME_BYTES)
      expect(staged.endsWith(UUID_SUFFIX)).toBe(true)
      expect(staged).not.toMatch(LONE_SURROGATE)
      expect(staged).not.toContain('�')
      expect(Buffer.from(staged, 'utf8').toString('utf8')).toBe(staged)
    },
  )

  it('stays in the target directory so the rename does not cross file systems', () => {
    const target = join('/Volumes/Data/Reports', longKorean)
    const staged = siblingTempPath(target, UUID_SUFFIX)
    expect(dirname(staged)).toBe(dirname(target))
    expect(bytes(basename(staged))).toBeLessThanOrEqual(MAX_FILE_NAME_BYTES)
  })

  it('gives two long names with the same beginning different staging names', () => {
    const a = `${'가'.repeat(81)}ab.xlsx`
    const b = `${'가'.repeat(81)}ab.xlsm`
    expect(boundedSiblingName(a, UUID_SUFFIX)).not.toBe(boundedSiblingName(b, UUID_SUFFIX))
  })

  it('a recovered copy keeps its extension within the limit', () => {
    const stem = longKorean.slice(0, -'.xlsx'.length)
    const recovered = boundedSiblingName(stem, '.recovered-1764316800000.xlsx')
    expect(bytes(recovered)).toBeLessThanOrEqual(MAX_FILE_NAME_BYTES)
    expect(recovered.endsWith('.recovered-1764316800000.xlsx')).toBe(true)
  })

  it.each([longKorean, longJapanese, longEmoji, longAscii])(
    'writeXlsxAtomically saves %s and leaves no staging file',
    async (name) => {
      const dir = scratch()
      const target = join(dir, name)
      await writeXlsxAtomically(target, Buffer.from('first'))
      await writeXlsxAtomically(target, Buffer.from('second'))
      expect(readFileSync(target, 'utf8')).toBe('second')
      expect(readdirSync(dir)).toEqual([name])
    },
  )
})
