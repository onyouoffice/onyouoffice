import { describe, expect, it } from 'vitest'
import {
  PANEL_RUN_CONTEXT,
  directRunContext,
  runContextSwitchResets,
} from '../src/renderer/ai/run-context'

describe('run context', () => {
  const a = directRunContext('kb-ask-1')
  const b = directRunContext('kb-ask-2')

  it('keeps one conversation going', () => {
    expect(runContextSwitchResets(PANEL_RUN_CONTEXT, PANEL_RUN_CONTEXT)).toBe(false)
    expect(runContextSwitchResets(a, a)).toBe(false)
  })

  it('starts fresh between two shell conversations', () => {
    expect(runContextSwitchResets(a, b)).toBe(true)
  })

  it('keeps direct turns and the panel apart, both ways', () => {
    expect(runContextSwitchResets(PANEL_RUN_CONTEXT, a)).toBe(true)
    expect(runContextSwitchResets(a, PANEL_RUN_CONTEXT)).toBe(true)
  })

  it('a direct message with no conversation id is its own context', () => {
    expect(directRunContext(undefined)).not.toBe(a)
    expect(runContextSwitchResets(directRunContext(undefined), a)).toBe(true)
  })
})
