import { describe, expect, it } from 'vitest'

import {
  defaultLeaf,
  leafForVersion,
  linkStoredTurns,
  messageVersions,
  newMessageId,
  newestLeafUnder,
  visiblePath,
  type BranchNode,
} from '../src/renderer/src/ask-branches'

const node = (id: string, parentId: string | null, role: 'user' | 'assistant'): BranchNode => ({
  id,
  parentId,
  role,
})

// q1 → a1 → q2 → a2, then q2 edited (q2b → a2b), then q1 edited (q1b → a1b)
const tree: BranchNode[] = [
  node('q1', null, 'user'),
  node('a1', 'q1', 'assistant'),
  node('q2', 'a1', 'user'),
  node('a2', 'q2', 'assistant'),
  node('q2b', 'a1', 'user'),
  node('a2b', 'q2b', 'assistant'),
  node('q1b', null, 'user'),
  node('a1b', 'q1b', 'assistant'),
]

const ids = (path: readonly BranchNode[]): string[] => path.map((n) => n.id)

describe('the conversation tree', () => {
  it('opens on the last message appended', () => {
    expect(defaultLeaf(tree)).toBe('a1b')
    expect(ids(visiblePath(tree, null))).toEqual(['q1b', 'a1b'])
  })

  it('walks a chosen leaf back to the first message', () => {
    expect(ids(visiblePath(tree, 'a2'))).toEqual(['q1', 'a1', 'q2', 'a2'])
  })

  it('falls back to the default branch for a leaf that no longer exists', () => {
    expect(ids(visiblePath(tree, 'gone'))).toEqual(['q1b', 'a1b'])
  })

  it('lists the versions of a question under the same parent', () => {
    expect(messageVersions(tree, 'q2b')).toEqual({ ids: ['q2', 'q2b'], index: 1 })
    expect(messageVersions(tree, 'q1')).toEqual({ ids: ['q1', 'q1b'], index: 0 })
    expect(messageVersions(tree, 'a1')).toEqual({ ids: ['a1'], index: 0 })
  })

  it('switching to a version shows the newest branch that follows it', () => {
    // q1's newest branch is the edited q2b, not the original q2
    expect(leafForVersion(tree, 'q1')).toBe('a2b')
    expect(ids(visiblePath(tree, leafForVersion(tree, 'q1')))).toEqual(['q1', 'a1', 'q2b', 'a2b'])
    expect(newestLeafUnder(tree, 'q2')).toBe('a2')
    // a message with nothing after it is its own leaf
    expect(newestLeafUnder(tree, 'a1b')).toBe('a1b')
  })

  it('does not loop on a cycle in a damaged file', () => {
    const cyclic = [node('x', 'y', 'user'), node('y', 'x', 'assistant')]
    expect(ids(visiblePath(cyclic, 'y'))).toEqual(['x', 'y'])
    expect(newestLeafUnder(cyclic, 'x')).toBe('y')
  })
})

describe('linking stored turns', () => {
  it('reads records without ids as one chain in seq order', () => {
    const linked = linkStoredTurns([
      { seq: 2, role: 'user', text: 'c' },
      { seq: 0, role: 'user', text: 'a' },
      { seq: 1, role: 'assistant', text: 'b' },
    ])
    expect(linked.map((r) => [r.id, r.parentId])).toEqual([
      ['s0', null],
      ['s1', 's0'],
      ['s2', 's1'],
    ])
  })

  it('makes a turn whose parent fell outside the read window a root', () => {
    const linked = linkStoredTurns([{ seq: 40, role: 'user', text: 'q', id: 'q', parentId: 'old' }])
    expect(linked[0]?.parentId).toBeNull()
  })

  it('continues a legacy chain into turns that carry ids', () => {
    const linked = linkStoredTurns([
      { seq: 0, role: 'user', text: 'old q' },
      { seq: 1, role: 'assistant', text: 'old a' },
      { seq: 2, role: 'user', text: 'new q', id: 'm1', parentId: 's1' },
    ])
    expect(linked[2]).toMatchObject({ id: 'm1', parentId: 's1' })
  })

  it('keeps two records with the same id apart', () => {
    const linked = linkStoredTurns([
      { seq: 0, role: 'user', text: 'a', id: 'dup', parentId: null },
      { seq: 1, role: 'user', text: 'b', id: 'dup', parentId: null },
    ])
    expect(new Set(linked.map((r) => r.id)).size).toBe(2)
  })
})

describe('message ids', () => {
  it('fit the store allowlist and do not repeat', () => {
    const made = new Set(Array.from({ length: 200 }, () => newMessageId(1_700_000_000_000)))
    expect(made.size).toBe(200)
    for (const id of made) expect(id).toMatch(/^[A-Za-z0-9_-]{1,64}$/)
  })
})
