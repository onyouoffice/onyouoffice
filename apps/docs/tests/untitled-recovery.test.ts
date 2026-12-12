// @vitest-environment node
import { randomUUID } from 'node:crypto'
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { UntitledRecovery } from '../src/main/untitled-recovery'

describe('untitled Docs crash recovery', () => {
  let directory: string
  const restart = () => new UntitledRecovery(() => directory)

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'docs-recovery-'))
  })
  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it('keeps one private copy per tab and reuses a restored slot until saved', async () => {
    const active = restart()
    await active.write(1, async () => Buffer.from('old'))
    await active.write(1, async () => Buffer.from('draft'))
    await active.write(2, async () => Buffer.from('second'))
    expect(await active.available(100)).toEqual([])
    active.clear(2)
    const next = restart()
    const files = await next.available(100)
    expect(files).toHaveLength(1)
    const id = files[0]!.id
    expect(await next.read(id, 100)).toEqual(Buffer.from('draft'))
    next.adopt(3, id)
    expect(await next.available(100)).toEqual([])
    await next.write(3, async () => Buffer.from('edited'))
    expect(await next.read(id, 100)).toEqual(Buffer.from('edited'))
    next.clear(3)
    expect(await readdir(directory)).toEqual([])
  })

  it('prevents stale writes after discard even when the renderer has another draft', async () => {
    const store = restart()
    const pending = store.write(5, async () => Buffer.from('discarded'))
    store.clear(5)
    await store.write(5, async () => Buffer.from('current'))
    expect(await pending).toBe(false)
    const next = restart()
    const files = await next.available(100)
    expect(files).toHaveLength(1)
    expect(await next.read(files[0]!.id, 100)).toEqual(Buffer.from('current'))
  })

  it('ignores unrelated, temporary and oversized files and rejects non-slot paths', async () => {
    await writeFile(join(directory, 'other.docx'), 'data')
    await writeFile(join(directory, randomUUID() + '.docx.tmp'), 'data')
    await writeFile(join(directory, randomUUID() + '.docx'), 'oversized')
    const next = restart()
    expect(await next.available(5)).toEqual([])
    await expect(next.read('../other', 100)).rejects.toThrow()
    expect(() => next.discard('../other')).toThrow()
  })
})
