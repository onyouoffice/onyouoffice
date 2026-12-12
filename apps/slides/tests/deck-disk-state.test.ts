import { mkdtemp, readFile, rm, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { atomicWriteVia } from '@genoffice/electron-utils/atomic-write'
import { checkDeckTarget, deckDigest, deckFileDigest } from '../src/main/deck-disk-state'

it('preserves an external edit made during serialization and allows a separate copy', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'slide-conflict-'))
  try {
    const path = join(dir, '회의.pptx')
    const other = join(dir, 'copy.pptx')
    await writeFile(path, 'initial')
    const session = { path, diskDigest: deckDigest(await readFile(path)) }
    expect(session.diskDigest).toBe(await deckFileDigest(path))
    await checkDeckTarget(session, path)
    await expect(
      atomicWriteVia(path, async (temp) => {
        await writeFile(temp, 'mine')
        await writeFile(path, 'outside')
        await checkDeckTarget(session, path)
      }),
    ).rejects.toThrow('Save As')
    expect(await readFile(path, 'utf8')).toBe('outside')
    await checkDeckTarget(session, other)
    await unlink(path)
    await expect(checkDeckTarget(session, path)).rejects.toThrow('Save As')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
