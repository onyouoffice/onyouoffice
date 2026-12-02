import { describe, expect, it } from 'vitest'
import {
  chatDeleteDecision,
  chatSwitchDecision,
  isAnswerRunning,
} from '../src/renderer/src/KbAskPanel'

describe('switching chats while an answer runs', () => {
  it('asks first when an answer is running', () => {
    expect(chatSwitchDecision('kb-ask-2', 'kb-ask-1', true)).toBe('ask')
    expect(chatSwitchDecision(null, 'kb-ask-1', true)).toBe('ask')
  })

  it('switches at once when nothing is running', () => {
    expect(chatSwitchDecision('kb-ask-2', 'kb-ask-1', false)).toBe('switch')
    expect(chatSwitchDecision(null, 'kb-ask-1', false)).toBe('switch')
  })

  it('does nothing for the chat already shown', () => {
    expect(chatSwitchDecision('kb-ask-1', 'kb-ask-1', true)).toBe('none')
    expect(chatSwitchDecision('kb-ask-1', 'kb-ask-1', false)).toBe('none')
  })

  it('counts a busy run or a streaming reply as running', () => {
    expect(isAnswerRunning(true, [])).toBe(true)
    expect(isAnswerRunning(false, [{ streaming: false }, { streaming: true }])).toBe(true)
    expect(isAnswerRunning(false, [{ streaming: false }, {}])).toBe(false)
  })

  it('asks before deleting the shown chat while its answer runs', () => {
    expect(chatDeleteDecision('kb-ask-1', 'kb-ask-1', true)).toBe('ask')
    expect(chatDeleteDecision('kb-ask-1', 'kb-ask-1', false)).toBe('leave')
    expect(chatDeleteDecision('kb-ask-2', 'kb-ask-1', true)).toBe('delete')
  })
})
