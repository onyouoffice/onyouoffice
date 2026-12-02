import { describe, expect, it } from 'vitest'
import {
  clampSplitRatio,
  paneViewBounds,
  ratioForPointer,
  SPLIT_DIVIDER,
  SPLIT_MIN_PANE,
  splitFrames,
} from '../src/shared/split-geometry'

const content = { x: 0, y: 40, width: 1001, height: 500 }

describe('split view geometry', () => {
  it('cuts the content into two frames and a divider that add up to its width', () => {
    for (const ratio of [0.3, 0.5, 0.517, 0.7]) {
      const { left, divider, right } = splitFrames(content, ratio)
      expect(left.width + divider.width + right.width).toBe(content.width)
      expect(divider.x).toBe(left.x + left.width)
      expect(right.x).toBe(divider.x + SPLIT_DIVIDER)
      for (const rect of [left, divider, right]) expect(Number.isInteger(rect.width)).toBe(true)
    }
  })

  it('keeps both frames at least the minimum width', () => {
    const { left, right } = splitFrames(content, 0.01)
    expect(left.width).toBe(SPLIT_MIN_PANE)
    expect(splitFrames(content, 0.99).right.width).toBe(SPLIT_MIN_PANE)
    expect(right.width).toBe(content.width - SPLIT_DIVIDER - SPLIT_MIN_PANE)
  })

  it('splits evenly when the window is too narrow for two minimum panes', () => {
    expect(clampSplitRatio(0.9, 400)).toBe(0.5)
    expect(clampSplitRatio(Number.NaN, 2000)).toBe(0.5)
  })

  it('insets each view inside its frame', () => {
    expect(paneViewBounds({ x: 10, y: 40, width: 300, height: 200 })).toEqual({
      x: 12,
      y: 42,
      width: 296,
      height: 196,
    })
  })

  it('maps a pointer over the divider back to the ratio that put it there', () => {
    const { divider } = splitFrames(content, 0.6)
    const ratio = ratioForPointer(content, divider.x + SPLIT_DIVIDER / 2)
    expect(splitFrames(content, ratio).divider.x).toBe(divider.x)
  })
})
