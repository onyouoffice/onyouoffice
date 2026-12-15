import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  canRetry,
  failedAnswer,
  formatWorkDuration,
  joinFollowUp,
  livePhase,
  nextPinned,
  PIN_THRESHOLD_PX,
  stopsOnEscape,
  workStepCount,
  workStepsOpen,
} from '../src/renderer/src/ask-chat/chat-view'

describe('work-steps line', () => {
  it('shows whole seconds and rolls minutes and hours over in the UI language', () => {
    expect(formatWorkDuration(-10, 'ko-KR')).toBe('0초')
    expect(formatWorkDuration(59999, 'ko-KR')).toBe('59초')
    expect(formatWorkDuration(60000, 'ko-KR')).toBe('1분 0초')
    expect(formatWorkDuration(72700, 'en-US')).toBe('1m 12s')
    expect(formatWorkDuration(3601000, 'ko-KR')).toBe('1시간 0분 1초')
  })

  it('names the phase from the model stream and from a direct turn alike', () => {
    expect(livePhase('requesting')).toBe('thinking')
    expect(livePhase('thinking')).toBe('thinking')
    expect(livePhase('tool-input')).toBe('tool')
    expect(livePhase('tool-running')).toBe('tool')
    expect(livePhase('tool')).toBe('tool')
    expect(livePhase('responding')).toBe('responding')
    expect(livePhase(undefined)).toBe('thinking')
  })

  it('counts folded repeats as steps', () => {
    expect(workStepCount([])).toBe(0)
    expect(workStepCount([{ count: 1 }, { count: 3 }])).toBe(4)
  })

  it('is open while running and after a failure, folded when done, the reader toggle wins', () => {
    expect(workStepsOpen({ running: true, failed: false, userOpen: null })).toBe(true)
    expect(workStepsOpen({ running: false, failed: false, userOpen: null })).toBe(false)
    expect(workStepsOpen({ running: false, failed: true, userOpen: null })).toBe(true)
    expect(workStepsOpen({ running: false, failed: false, userOpen: true })).toBe(true)
    expect(workStepsOpen({ running: true, failed: false, userOpen: false })).toBe(false)
  })
})

describe('sticky scroll', () => {
  const view = (scrollTop: number, lastTop: number) => ({
    scrollTop,
    lastTop,
    scrollHeight: 2000,
    clientHeight: 500,
  })

  it('lets go only when the reader scrolls up', () => {
    expect(nextPinned(true, view(1000, 1500))).toBe(false)
    // content grew under a pinned thread: scrollTop did not drop, still pinned
    expect(nextPinned(true, view(1000, 1000))).toBe(true)
  })

  it('pins again near the bottom', () => {
    expect(nextPinned(false, view(1500 - PIN_THRESHOLD_PX, 900))).toBe(true)
    expect(nextPinned(false, view(1200, 1100))).toBe(false)
  })
})

describe('follow-up queue', () => {
  it('joins a second follow-up to the first instead of dropping either', () => {
    expect(joinFollowUp(undefined, '  next  ')).toBe('next')
    expect(joinFollowUp('first', 'second')).toBe('first\n\nsecond')
    expect(joinFollowUp('first', '   ')).toBe('first')
  })
})

describe('Escape stops the answer', () => {
  const key = (over: Partial<Parameters<typeof stopsOnEscape>[0]> = {}) =>
    stopsOnEscape({ key: 'Escape', defaultPrevented: false, running: true, ...over })

  it('only while running, and never over a key something inside already took', () => {
    expect(key()).toBe(true)
    expect(key({ running: false })).toBe(false)
    expect(key({ defaultPrevented: true })).toBe(false)
    expect(key({ isComposing: true })).toBe(false)
    expect(key({ key: 'Enter' })).toBe(false)
  })
})

describe('Step 2 review fixes', () => {
  it('Escape closes an open modal instead of stopping the answer', () => {
    expect(
      stopsOnEscape({ key: 'Escape', defaultPrevented: false, running: true, modalOpen: true }),
    ).toBe(false)
  })

  it('Retry waits for a send being prepared and for a queued follow-up', () => {
    expect(canRetry({ busy: false, preparing: false, queued: false })).toBe(true)
    expect(canRetry({ busy: true, preparing: false, queued: false })).toBe(false)
    expect(canRetry({ busy: false, preparing: true, queued: false })).toBe(false)
    expect(canRetry({ busy: false, preparing: false, queued: true })).toBe(false)
  })

  it('a run failing after partial text keeps the text and is still a failure', () => {
    expect(failedAnswer('Half an ans', 'Network error')).toEqual({
      text: 'Half an ans',
      streaming: false,
      isError: true,
      unstored: true,
      failure: 'Network error',
    })
    expect(failedAnswer('', 'Network error')).toEqual({
      text: 'Network error',
      streaming: false,
      isError: true,
      unstored: true,
    })
  })

  it('leaving a thread always frees the composer, not only after a direct turn', () => {
    const src = readFileSync(resolve(__dirname, '../src/renderer/src/KbAskPanel.tsx'), 'utf8')
    const body =
      /const leaveThread = \([^)]*\): void => \{([\s\S]*?)\n {2}\}\n/.exec(src)?.[1] ?? ''
    const direct = body.indexOf('if (directAbortRef.current || directLookupRef.current) {')
    const directEnd = body.indexOf('}', direct)
    const free = body.indexOf('setBusy(false)')
    expect(direct).toBeGreaterThanOrEqual(0)
    // outside the direct-only branch
    expect(free).toBeGreaterThan(directEnd)
    expect(body.slice(directEnd, free)).toContain('askSeqRef.current++')
  })
})
