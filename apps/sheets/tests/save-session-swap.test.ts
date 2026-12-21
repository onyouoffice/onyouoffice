import { existsSync } from 'node:fs'
import { mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { replaceByRename, writeCsvSafely } from '../src/main/staged-write'
import { saveAndSwapSession } from '../src/main/save-session-swap'

/// The save handler's session bookkeeping, reduced to what the swap touches:
/// which sessions the main process still serves, and the bytes on disk.
let dir: string
let target: string
let sessions: Set<string>

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'sheets-save-swap-'))
  target = join(dir, 'Budget.xlsx')
  await writeFile(target, 'original bytes')
  sessions = new Set(['old'])
})

afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

const deps = (overrides: {
  openFails?: boolean
  promoteFails?: boolean
  commitFails?: boolean
}) => {
  const opened: string[] = []
  const calls = {
    discarded: [] as string[],
    refreshed: 0,
  }
  return {
    calls,
    opened,
    swap: {
      write: async (path: string) => {
        await writeFile(path, 'saved bytes')
        return { touchedEntries: ['xl/worksheets/sheet1.xml'] }
      },
      open: async (path: string) => {
        // the sidecar refuses the saved archive (corrupt result, engine crash)
        if (overrides.openFails) throw new Error('sidecar could not open the saved workbook')
        expect(await readFile(path, 'utf8')).toBe('saved bytes')
        sessions.add('new')
        opened.push(path)
        return { sessionId: 'new' }
      },
      promote: async (from: string, to: string) => {
        if (overrides.promoteFails) throw new Error('target locked')
        await rename(from, to)
      },
      afterPromote: async () => {
        if (overrides.commitFails) throw new Error('csv write-back failed')
      },
      discardNew: async (file: { sessionId: string }) => {
        sessions.delete(file.sessionId)
        calls.discarded.push(file.sessionId)
      },
      refreshOldDigest: async () => {
        calls.refreshed += 1
      },
      retireOld: async () => {
        sessions.delete('old')
      },
      remove: (path: string) => rm(path, { force: true }),
    },
  }
}

const strays = async (): Promise<string[]> =>
  (await readdir(dir)).filter((name) => name !== 'Budget.xlsx')

describe('saving a workbook swaps its session only once the result opens', () => {
  it('replaces the file and the session on success', async () => {
    const { swap, opened } = deps({})
    const result = await saveAndSwapSession(target, swap)
    expect(result.opened).toEqual({ sessionId: 'new' })
    expect(result.mutation.touchedEntries).toEqual(['xl/worksheets/sheet1.xml'])
    expect(await readFile(target, 'utf8')).toBe('saved bytes')
    expect([...sessions]).toEqual(['new'])
    // the engine validated the saved bytes before they replaced the original
    expect(opened).toHaveLength(1)
    expect(await strays()).toEqual([])
  })

  it('leaves the original and the tab session alone when the result does not open', async () => {
    const { swap } = deps({ openFails: true })
    await expect(saveAndSwapSession(target, swap)).rejects.toThrow(/could not open/)
    expect(await readFile(target, 'utf8')).toBe('original bytes')
    // the tab keeps a live session, so the next Save can run
    expect([...sessions]).toEqual(['old'])
    expect(await strays()).toEqual([])
  })

  it('closes the validated session when the original cannot be replaced', async () => {
    const { swap, calls } = deps({ promoteFails: true })
    await expect(saveAndSwapSession(target, swap)).rejects.toThrow(/locked/)
    expect(await readFile(target, 'utf8')).toBe('original bytes')
    expect([...sessions]).toEqual(['old'])
    expect(calls.discarded).toEqual(['new'])
    expect(await strays()).toEqual([])
  })

  it('keeps the old session saveable when a step after the replace fails', async () => {
    const { swap, calls } = deps({ commitFails: true })
    await expect(saveAndSwapSession(target, swap)).rejects.toThrow(/write-back/)
    expect([...sessions]).toEqual(['old'])
    expect(calls.discarded).toEqual(['new'])
    // its guard digest now describes the bytes this save wrote, so the next
    // Save is not refused as an outside change
    expect(calls.refreshed).toBe(1)
  })

  it('stages next to the target under a short name', async () => {
    const { swap, opened } = deps({})
    const longTarget = join(dir, `${'가'.repeat(60)}.xlsx`)
    await writeFile(longTarget, 'original bytes')
    await saveAndSwapSession(longTarget, swap)
    const staged = opened[0] ?? ''
    expect(staged.startsWith(dir)).toBe(true)
    // the staged name does not grow with the original's, so it cannot push a
    // long name past the file-system limit
    expect(staged.slice(dir.length + 1).length).toBeLessThan(30)
    expect(existsSync(staged)).toBe(false)
  })
})

describe('CSV and recovery replacement', () => {
  it('retains the last complete copy when the writer fails midway', async () => {
    await expect(
      replaceByRename(target, async (file) => {
        await writeFile(file, 'partial')
        throw new Error('disk full')
      }),
    ).rejects.toThrow('disk full')
    expect(await readFile(target, 'utf8')).toBe('original bytes')
    expect(await readdir(dir)).toEqual(['Budget.xlsx'])
  })

  it('leaves an external change intact if the final digest check fails', async () => {
    await expect(
      writeCsvSafely(target, Buffer.from('new'), async () => {
        await writeFile(target, 'external')
        throw new Error('disk changed')
      }),
    ).rejects.toThrow('disk changed')
    expect(await readFile(target, 'utf8')).toBe('external')
    expect(await readdir(dir)).toEqual(['Budget.xlsx'])
  })

  it('promotes the completed UTF-8 file and removes its staging path', async () => {
    const csv = join(dir, 'Budget.csv')
    const bytes = Buffer.from('\uFEFFitem,amount\ncoffee,42')
    await writeCsvSafely(csv, bytes)
    expect(await readFile(csv)).toEqual(bytes)
    expect((await readdir(dir)).sort()).toEqual(['Budget.csv', 'Budget.xlsx'])
  })
})

it('validates a background save before keeping the old journal session', async () => {
  const { calls, swap } = deps({})
  const result = await saveAndSwapSession(target, {
    ...swap,
    keepOld: (file) => file.sessionId === 'new',
  })
  expect(result.kept).toBe(true)
  expect(await readFile(target, 'utf8')).toBe('saved bytes')
  expect(sessions).toEqual(new Set(['old']))
  expect(calls.discarded).toEqual(['new'])
})

it('does not keep or promote a failed background save', async () => {
  const { swap } = deps({ openFails: true })
  await expect(saveAndSwapSession(target, { ...swap, keepOld: () => true })).rejects.toThrow(
    'could not open',
  )
  expect(await readFile(target, 'utf8')).toBe('original bytes')
  expect(sessions).toEqual(new Set(['old']))
})
