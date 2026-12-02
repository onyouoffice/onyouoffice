import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { atomicWriteFile } from '../src/main/atomic-write'

const dirs: string[] = []
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('shell atomicWriteFile with a name near the length limit', () => {
  // 255 characters is the limit on APFS and NTFS; 254 bytes of Hangul is the limit on ext4
  it.each([`${'a'.repeat(250)}.pdf`, `${'가'.repeat(83)}.pdf`, `${'😀'.repeat(62)}.pdf`])(
    'exports to %s and leaves no temp behind',
    async (name) => {
      const dir = mkdtempSync(join(tmpdir(), 'shell-long-name-'))
      dirs.push(dir)
      const target = join(dir, name)
      await atomicWriteFile(target, new TextEncoder().encode('exported'))
      expect(readFileSync(target, 'utf8')).toBe('exported')
      expect(readdirSync(dir)).toEqual([name])
    },
  )
})
