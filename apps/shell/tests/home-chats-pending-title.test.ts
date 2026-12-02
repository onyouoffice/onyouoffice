import { describe, expect, it } from 'vitest'
import { takeStoredPendingTitles, withPendingTitle } from '../src/renderer/src/home-chats-store'

describe('pending conversation names', () => {
  it('holds a cleaned name for a conversation that is not stored yet', () => {
    const pending = withPendingTitle(new Map(), 'kb-ask-1', '  Trip   plan \n')
    expect(pending.get('kb-ask-1')).toBe('Trip plan')
  })

  it('a later name replaces the waiting one, and an empty name drops it', () => {
    let pending = withPendingTitle(new Map(), 'kb-ask-1', 'First')
    pending = withPendingTitle(pending, 'kb-ask-1', 'Second')
    expect(pending.get('kb-ask-1')).toBe('Second')
    pending = withPendingTitle(pending, 'kb-ask-1', '   ')
    expect(pending.has('kb-ask-1')).toBe(false)
  })

  it('does not change the map it was given', () => {
    const before = new Map([['kb-ask-1', 'Keep']])
    withPendingTitle(before, 'kb-ask-1', 'Other')
    expect(before.get('kb-ask-1')).toBe('Keep')
  })

  it('applies a waiting name once its conversation is stored and keeps the others waiting', () => {
    let pending = withPendingTitle(new Map(), 'kb-ask-1', 'Named')
    pending = withPendingTitle(pending, 'kb-ask-2', 'Still new')
    const { apply, rest } = takeStoredPendingTitles(pending, ['kb-ask-1', 'kb-ask-9'])
    expect(apply).toEqual([['kb-ask-1', 'Named']])
    expect([...rest]).toEqual([['kb-ask-2', 'Still new']])
  })

  it('applies nothing while the conversation is unstored', () => {
    const pending = withPendingTitle(new Map(), 'kb-ask-1', 'Named')
    const { apply, rest } = takeStoredPendingTitles(pending, [])
    expect(apply).toEqual([])
    expect(rest.get('kb-ask-1')).toBe('Named')
  })
})
