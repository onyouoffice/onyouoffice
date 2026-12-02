import { describe, expect, it } from 'vitest'
import { agentPanelInset, MIN_DOCUMENT_WIDTH } from '../src/shared/agent-panel-api'
import { AI_SET_HOSTED_CHANNEL } from '../src/shared/chat-column-api'
import {
  CHAT_COLUMN_DEFAULT_WIDTH,
  CHAT_COLUMN_MAX_WIDTH,
  CHAT_COLUMN_MIN_WIDTH,
  chatColumnInset,
  clampChatColumnWidth,
  documentArea,
  hostedChanges,
} from '../src/shared/chat-column-layout'
import { SPLIT_DIVIDER, splitFrames } from '../src/shared/split-geometry'

describe('chat column geometry', () => {
  it('shares one channel name with the editors', () => {
    expect(AI_SET_HOSTED_CHANNEL).toBe('ai:set-hosted')
  })

  it('keeps a dragged or stored width inside the limits', () => {
    expect(clampChatColumnWidth(100)).toBe(CHAT_COLUMN_MIN_WIDTH)
    expect(clampChatColumnWidth(5000)).toBe(CHAT_COLUMN_MAX_WIDTH)
    expect(clampChatColumnWidth(412.4)).toBe(412)
    expect(clampChatColumnWidth(Number.NaN)).toBe(CHAT_COLUMN_DEFAULT_WIDTH)
    expect(clampChatColumnWidth(0)).toBe(CHAT_COLUMN_DEFAULT_WIDTH)
  })

  it('takes nothing while closed and the scaled width while open', () => {
    expect(chatColumnInset(1400, 0)).toBe(0)
    expect(chatColumnInset(1400, 380)).toBe(380)
    expect(chatColumnInset(1400, 380, 0, 1.25)).toBe(475)
  })

  it('gives way beside the agent panel so the documents keep their minimum width', () => {
    const width = 1000
    const right = agentPanelInset(width) // 360
    // 1000 - 360 - 320 leaves 320 for the column, below the wanted 380
    expect(chatColumnInset(width, 380, right)).toBe(width - right - MIN_DOCUMENT_WIDTH)
    // a window with no room left for it: the column takes nothing
    expect(chatColumnInset(600, 380, agentPanelInset(600))).toBe(0)
  })

  it('places the document area between the column and the agent panel', () => {
    expect(documentArea({ width: 1400, height: 900 }, 40, 380, 360)).toEqual({
      x: 380,
      y: 40,
      width: 660,
      height: 860,
    })
    expect(documentArea({ width: 1400, height: 900 }, 40)).toEqual({
      x: 0,
      y: 40,
      width: 1400,
      height: 860,
    })
  })

  it('splits two documents inside the area the column leaves', () => {
    const area = documentArea({ width: 1400, height: 900 }, 40, 380, 360)
    const { left, divider, right } = splitFrames(area, 0.5)
    expect(left.x).toBe(380)
    expect(left.width + SPLIT_DIVIDER + right.width).toBe(area.width)
    expect(divider.x).toBe(380 + left.width)
    expect(right.x + right.width).toBe(1400 - 360)
  })

  it('tells new editors they are hosted and the ones that left that they are not', () => {
    expect(hostedChanges([], [3, 4])).toEqual({ host: [3, 4], release: [] })
    expect(hostedChanges([3, 4], [4, 7])).toEqual({ host: [7], release: [3] })
    expect(hostedChanges([3], [3])).toEqual({ host: [], release: [] })
    expect(hostedChanges([3, 4], [])).toEqual({ host: [], release: [3, 4] })
  })
})
