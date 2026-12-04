import { tmpdir } from 'node:os'

import { describe, expect, it, vi } from 'vitest'

// the OS cannot name a home folder either
vi.mock('node:os', async (importOriginal) => {
  const os = await importOriginal<typeof import('node:os')>()
  return {
    ...os,
    homedir: () => {
      throw new Error('no home')
    },
  }
})

const { resolveDefaultSaveDir } = await import('../src/default-save-dir')

describe('resolveDefaultSaveDir without any folder the OS can name', () => {
  it('returns the temp folder instead of throwing', () => {
    const refuse = (): string => {
      throw new Error('getPath refused')
    }
    expect(resolveDefaultSaveDir(null, refuse)).toBe(tmpdir())
  })
})
