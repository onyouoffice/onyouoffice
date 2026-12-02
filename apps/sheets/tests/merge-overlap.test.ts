import { describe, expect, it } from 'vitest'

import { overlappingMerges, sameRange } from '../src/renderer/ribbon-actions'

const box = (row: number, column: number, height: number, width: number) => ({
  getRow: () => row,
  getColumn: () => column,
  getHeight: () => height,
  getWidth: () => width,
})

describe('merge overlap rules', () => {
  const b2d4 = box(1, 1, 3, 3)
  const f1g1 = box(0, 5, 1, 2)

  it('finds the merge a selection touches and ignores the rest', () => {
    expect(overlappingMerges([b2d4, f1g1], box(3, 3, 2, 2))).toEqual([b2d4])
    expect(overlappingMerges([b2d4, f1g1], box(10, 0, 1, 1))).toEqual([])
  })

  it('recognises a selection that is exactly one merge', () => {
    const [only] = overlappingMerges([b2d4, f1g1], box(1, 1, 3, 3))
    expect(only && sameRange(only, box(1, 1, 3, 3))).toBe(true)
    expect(sameRange(b2d4, box(1, 1, 3, 2))).toBe(false)
  })
})
