import { describe, expect, it } from 'vitest'
import {
  BETA_UPDATES_OFFERED,
  isUpdateChannel,
  usableUpdateChannel,
} from '../src/shared/update-api'

/** Update-channel value guard: settings files and IPC payloads are untrusted. */
describe('isUpdateChannel', () => {
  it('accepts the two known channels', () => {
    expect(isUpdateChannel('stable')).toBe(true)
    expect(isUpdateChannel('beta')).toBe(true)
  })

  it('rejects anything else', () => {
    for (const bad of ['latest', 'BETA', '', 42, null, undefined, {}, []]) {
      expect(isUpdateChannel(bad)).toBe(false)
    }
  })
})

describe('usableUpdateChannel', () => {
  it('reads a saved beta as stable while no beta feed is published', () => {
    expect(BETA_UPDATES_OFFERED).toBe(false)
    expect(usableUpdateChannel('beta')).toBe('stable')
    expect(usableUpdateChannel('stable')).toBe('stable')
  })

  it('falls back to stable for anything unknown', () => {
    for (const bad of ['latest', '', 42, null, undefined, {}]) {
      expect(usableUpdateChannel(bad)).toBe('stable')
    }
  })
})
