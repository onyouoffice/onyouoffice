import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  aiEditRevision,
  autoSavePaused,
  beginAiWrite,
  manualSaveCompleted,
  noteAiEdit,
  onSettledAiEdits,
  resetAiEdits,
} from '../src/renderer/ai/save-guard'

describe('AI draft recovery', () => {
  let off: () => void
  afterEach(() => {
    off()
    resetAiEdits()
    vi.useRealTimers()
  })
  it('coalesces writes without releasing the autosave hold', () => {
    vi.useFakeTimers()
    const copy = vi.fn()
    off = onSettledAiEdits(copy)
    noteAiEdit()
    vi.advanceTimersByTime(1000)
    const finish = beginAiWrite()
    vi.advanceTimersByTime(3000)
    expect(copy).not.toHaveBeenCalled()
    finish(true)
    vi.advanceTimersByTime(1500)
    expect(copy).toHaveBeenCalledTimes(1)
    expect(autoSavePaused()).toBe(true)
  })
  it('cancels on acceptance, discard, document swap or unmount', () => {
    vi.useFakeTimers()
    const copy = vi.fn()
    off = onSettledAiEdits(copy)
    noteAiEdit()
    manualSaveCompleted(aiEditRevision())
    vi.advanceTimersByTime(2000)
    noteAiEdit()
    resetAiEdits()
    vi.advanceTimersByTime(2000)
    noteAiEdit()
    off()
    vi.advanceTimersByTime(2000)
    expect(copy).not.toHaveBeenCalled()
  })
})
