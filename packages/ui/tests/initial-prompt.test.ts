import { describe, expect, it } from 'vitest'
import { createInitialPromptGate, type InitialPromptSource } from '../src/initial-prompt'

/** a shell-side store stand-in: take-once, plus a manual "available" signal */
function fakeSource(initial: string | null = null) {
  let queued = initial
  let listener: (() => void) | null = null
  let takes = 0
  const source: InitialPromptSource = {
    takeInitialPrompt: async () => {
      takes++
      const text = queued
      queued = null
      return text
    },
    onInitialPromptAvailable: (handler) => {
      listener = handler
      return () => {
        listener = null
      }
    },
  }
  return {
    source,
    queue(text: string) {
      queued = text
      listener?.()
    },
    get takes() {
      return takes
    },
    get subscribed() {
      return listener !== null
    },
  }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('initial prompt gate', () => {
  it('holds a queued request until the editor is ready, then delivers it once', async () => {
    const shell = fakeSource('Draft a launch plan')
    const delivered: string[] = []
    const gate = createInitialPromptGate(shell.source, (t) => delivered.push(t))
    await settle()
    // not ready: nothing is taken, so a reload in between keeps it in the shell
    expect(shell.takes).toBe(0)
    expect(delivered).toEqual([])
    gate.setReady(true)
    await settle()
    expect(delivered).toEqual(['Draft a launch plan'])
    gate.setReady(false)
    gate.setReady(true)
    await settle()
    expect(delivered).toEqual(['Draft a launch plan'])
  })

  it('takes a request signalled after the editor became ready (pre-booted view)', async () => {
    const shell = fakeSource()
    const delivered: string[] = []
    const gate = createInitialPromptGate(shell.source, (t) => delivered.push(t))
    gate.setReady(true)
    await settle()
    expect(delivered).toEqual([])
    shell.queue('Budget for Q1')
    await settle()
    expect(delivered).toEqual(['Budget for Q1'])
    gate.dispose()
  })

  it('a signal before ready is answered by the take that ready performs', async () => {
    const shell = fakeSource()
    const delivered: string[] = []
    const gate = createInitialPromptGate(shell.source, (t) => delivered.push(t))
    shell.queue('Ten slides on our roadmap')
    await settle()
    expect(delivered).toEqual([])
    gate.setReady(true)
    await settle()
    expect(delivered).toEqual(['Ten slides on our roadmap'])
  })

  it('holds a take that lands after the editor went un-ready', async () => {
    let resolveTake: (text: string | null) => void = () => {}
    const source: InitialPromptSource = {
      takeInitialPrompt: () => new Promise((resolve) => (resolveTake = resolve)),
    }
    const delivered: string[] = []
    const gate = createInitialPromptGate(source, (t) => delivered.push(t))
    gate.setReady(true)
    gate.setReady(false)
    resolveTake('Notes from the meeting')
    await settle()
    expect(delivered).toEqual([])
    gate.setReady(true)
    await settle()
    expect(delivered).toEqual(['Notes from the meeting'])
  })

  it('ignores blank requests, failed takes and a missing preload', async () => {
    const delivered: string[] = []
    const blank = createInitialPromptGate({ takeInitialPrompt: async () => '   ' }, (t) =>
      delivered.push(t),
    )
    blank.setReady(true)
    const failing = createInitialPromptGate(
      { takeInitialPrompt: () => Promise.reject(new Error('gone')) },
      (t) => delivered.push(t),
    )
    failing.setReady(true)
    const none = createInitialPromptGate(undefined, (t) => delivered.push(t))
    none.setReady(true)
    await settle()
    expect(delivered).toEqual([])
  })

  it('delivers nothing after dispose and unsubscribes', async () => {
    const shell = fakeSource('Late request')
    const delivered: string[] = []
    const gate = createInitialPromptGate(shell.source, (t) => delivered.push(t))
    gate.setReady(true)
    gate.dispose()
    await settle()
    expect(delivered).toEqual([])
    expect(shell.subscribed).toBe(false)
  })
})
