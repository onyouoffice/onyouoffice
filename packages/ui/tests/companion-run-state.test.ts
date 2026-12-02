/**
 * @vitest-environment jsdom
 */
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  COMPANION_DONE_MS,
  useCompanionRunState,
  type CompanionRunInput,
  type CompanionState,
} from '../src/companion-state'

const actEnvironment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
actEnvironment.IS_REACT_ACT_ENVIRONMENT = true

let host: HTMLDivElement
let root: Root
let seen: CompanionState[] = []
let stop: () => void = () => {}

function Probe(run: CompanionRunInput) {
  const { state, noteStop } = useCompanionRunState(run)
  stop = noteStop
  seen.push(state)
  return null
}

function show(run: CompanionRunInput): CompanionState {
  act(() => root.render(createElement(Probe, run)))
  return seen.at(-1)!
}

beforeEach(() => {
  vi.useFakeTimers()
  host = document.createElement('div')
  root = createRoot(host)
  seen = []
})

afterEach(() => {
  act(() => root.unmount())
  vi.useRealTimers()
})

const idle = { busy: false, hasOutput: false, failed: false }

describe('useCompanionRunState', () => {
  it('never plays done on mount', () => {
    expect(show({ ...idle, hasOutput: true })).toBe('idle')
  })

  it('stays working across an empty segment after a tool round, then plays done once', () => {
    show(idle)
    expect(show({ ...idle, busy: true })).toBe('thinking')
    expect(show({ ...idle, busy: true, hasOutput: true })).toBe('working')
    // the panel opens a fresh empty assistant segment for the next turn
    expect(show({ ...idle, busy: true, hasOutput: false })).toBe('working')
    expect(show({ ...idle, hasOutput: true })).toBe('done')
    act(() => {
      vi.advanceTimersByTime(COMPANION_DONE_MS + 10)
    })
    expect(seen.at(-1)).toBe('idle')
    // the next run starts from thinking again
    expect(show({ ...idle, busy: true })).toBe('thinking')
  })

  it('a failed or stopped run never plays done', () => {
    show(idle)
    show({ ...idle, busy: true, hasOutput: true })
    expect(show({ ...idle, hasOutput: true, failed: true })).toBe('error')
    show({ ...idle, busy: true, hasOutput: true })
    stop()
    expect(show({ ...idle, hasOutput: true })).toBe('idle')
  })

  it('a run that ends without any output does not celebrate', () => {
    show(idle)
    show({ ...idle, busy: true })
    expect(show(idle)).toBe('idle')
  })
})
