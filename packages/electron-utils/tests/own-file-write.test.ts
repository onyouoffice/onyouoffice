import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { promoteFileAtomically } from '../../xlsx-gateway/src/gateway/xlsx-package-io'
import { atomicCopyFile, atomicWriteFile, atomicWriteVia } from '../src/atomic-write'
import { OWN_FILE_WRITE_CHANNEL, onOwnFileWrite } from '../src/own-file-write'

const dirs: string[] = []
const unsubscribes: (() => void)[] = []
afterEach(() => {
  for (const off of unsubscribes.splice(0)) off()
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})
const scratch = () => {
  const dir = mkdtempSync(join(tmpdir(), 'own-write-'))
  dirs.push(dir)
  return dir
}

/** Records each notice with what was on disk at that moment. */
const record = () => {
  const seen: { target: string; staged: string; stagedThere: boolean; targetText: string }[] = []
  unsubscribes.push(
    onOwnFileWrite((target, staged) => {
      seen.push({
        target,
        staged,
        stagedThere: existsSync(staged),
        targetText: existsSync(target) ? readFileSync(target, 'utf8') : '',
      })
    }),
  )
  return seen
}

describe('own-write notices', () => {
  it.each([
    ['atomicWriteFile', (target: string) => atomicWriteFile(target, Buffer.from('new'))],
    [
      'atomicCopyFile',
      async (target: string) => {
        const source = `${target}.source`
        writeFileSync(source, 'new')
        await atomicCopyFile(source, target)
      },
    ],
    ['atomicWriteVia', (target: string) => atomicWriteVia(target, (tmp) => writeFile(tmp, 'new'))],
    [
      'promoteFileAtomically (sheets)',
      async (target: string) => {
        const staged = `${target}.staged`
        writeFileSync(staged, 'new')
        await promoteFileAtomically(staged, target)
      },
    ],
  ])(
    '%s announces the rename while the old file and the staged one both exist',
    async (_, save) => {
      const dir = scratch()
      const target = join(dir, 'doc.docx')
      writeFileSync(target, 'old')
      const seen = record()
      await save(target)
      expect(readFileSync(target, 'utf8')).toBe('new')
      expect(seen).toHaveLength(1)
      expect(seen[0]).toMatchObject({ target, stagedThere: true, targetText: 'old' })
      expect(seen[0]!.staged).not.toBe(target)
    },
  )

  it('a failing listener does not fail the save', async () => {
    const dir = scratch()
    const target = join(dir, 'doc.docx')
    unsubscribes.push(
      onOwnFileWrite(() => {
        throw new Error('listener bug')
      }),
    )
    await atomicWriteFile(target, Buffer.from('saved'))
    expect(readFileSync(target, 'utf8')).toBe('saved')
  })

  it('lives on globalThis, so a second bundled copy reaches the same listeners', () => {
    const seen = record()
    const channel = (globalThis as Record<symbol, { notify(t: string, s: string): void }>)[
      OWN_FILE_WRITE_CHANNEL
    ]
    channel!.notify('/a', '/a.tmp')
    expect(seen.map((s) => [s.target, s.staged])).toEqual([['/a', '/a.tmp']])
  })

  it('stops after unsubscribing', async () => {
    const dir = scratch()
    const seen = record()
    unsubscribes.pop()!()
    await atomicWriteFile(join(dir, 'doc.docx'), Buffer.from('x'))
    expect(seen).toEqual([])
  })
})
