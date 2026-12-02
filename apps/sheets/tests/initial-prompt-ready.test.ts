import { describe, expect, it } from 'vitest'
import {
  guardInitialPromptSource,
  sheetsInitialPromptReady,
} from '../src/renderer/initial-prompt-ready'

const base = {
  settingsLoaded: true,
  hasWorkbook: false,
  openingWorkbook: false,
  blankSettled: false,
}

describe('sheetsInitialPromptReady', () => {
  it('is ready for a loaded workbook, and for a settled in-memory blank', () => {
    expect(sheetsInitialPromptReady({ ...base, hasWorkbook: true })).toBe(true)
    expect(sheetsInitialPromptReady({ ...base, blankSettled: true })).toBe(true)
  })

  it('waits for the settings, for an open in progress and for the grid', () => {
    expect(sheetsInitialPromptReady(base)).toBe(false)
    expect(sheetsInitialPromptReady({ ...base, hasWorkbook: true, settingsLoaded: false })).toBe(
      false,
    )
    expect(sheetsInitialPromptReady({ ...base, blankSettled: true, openingWorkbook: true })).toBe(
      false,
    )
  })
})

describe('guardInitialPromptSource', () => {
  it('declines without consuming while a workbook is incoming, then takes', async () => {
    let queued = 'Make a budget'
    let incoming = true
    const taken: string[] = []
    const source = guardInitialPromptSource(
      {
        takeInitialPrompt: async () => {
          const text = queued
          queued = ''
          if (text) taken.push(text)
          return text || null
        },
      },
      async () => incoming,
    )
    expect(await source!.takeInitialPrompt!()).toBeNull()
    expect(taken).toEqual([])
    incoming = false
    expect(await source!.takeInitialPrompt!()).toBe('Make a budget')
    expect(await source!.takeInitialPrompt!()).toBeNull()
  })

  it('passes the signal through and leaves a source without take alone', () => {
    const off = () => {}
    const guarded = guardInitialPromptSource(
      { takeInitialPrompt: async () => null, onInitialPromptAvailable: () => off },
      async () => false,
    )
    expect(guarded!.onInitialPromptAvailable!(() => {})).toBe(off)
    const plain = {}
    expect(guardInitialPromptSource(plain, async () => false)).toBe(plain)
    expect(guardInitialPromptSource(undefined, async () => false)).toBeUndefined()
  })
})
