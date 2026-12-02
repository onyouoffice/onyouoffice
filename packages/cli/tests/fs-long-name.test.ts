import { readFileSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { tempPathBeside, writeOutput } from '../src/fs'
import { tempDir } from './helpers'

const dirs: string[] = []
const bytes = (text: string) => Buffer.byteLength(text, 'utf8')
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('writeOutput with a name near the length limit', () => {
  // 255 characters is the limit on APFS and NTFS; 254 bytes of Hangul is the limit on ext4
  it.each([`${'a'.repeat(250)}.docx`, `${'가'.repeat(83)}.docx`, `${'😀'.repeat(62)}.xlsx`])(
    'writes %s and leaves no temp behind',
    (name) => {
      const dir = tempDir()
      dirs.push(dir)
      const target = join(dir, name)
      writeOutput(target, 'first')
      writeOutput(target, 'second')
      expect(readFileSync(target, 'utf8')).toBe('second')
      expect(readdirSync(dir)).toEqual([name])
    },
  )

  it('cuts the temp name on a character boundary within 255 bytes', () => {
    const tmp = tempPathBeside(join('/x', `${'😀'.repeat(62)}.xlsx`), '.0123456789ab.tmp')
    const name = tmp.slice('/x/'.length)
    expect(bytes(name)).toBeLessThanOrEqual(255)
    expect(name).not.toMatch(LONE_SURROGATE)
    expect(name.endsWith('.0123456789ab.tmp')).toBe(true)
  })

  it('keeps a short name whole', () => {
    expect(tempPathBeside(join('/x', 'a.docx'), '.t.tmp')).toBe(join('/x', 'a.docx.t.tmp'))
  })
})
