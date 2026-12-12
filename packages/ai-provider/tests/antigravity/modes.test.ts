import { describe, expect, it } from 'vitest'
import { isAutoApproveMode, planModeLock } from '../../src/antigravity/modes'

describe('execution-mode lock', () => {
  it('recognises auto-approving modes', () => {
    for (const mode of [
      'auto',
      'Auto mode',
      'yolo',
      'turbo',
      'bypassPermissions',
      'always-proceed',
      'accept_all',
    ]) {
      expect(isAutoApproveMode(mode)).toBe(true)
    }
    for (const mode of ['review', 'request-review', 'ask', 'default', undefined]) {
      expect(isAutoApproveMode(mode)).toBe(false)
    }
  })

  it('keeps a review mode or no modes at all', () => {
    expect(planModeLock({})).toEqual({ action: 'keep' })
    expect(
      planModeLock({
        modes: { currentModeId: 'review', availableModes: [{ id: 'review' }, { id: 'auto' }] },
      }),
    ).toEqual({
      action: 'keep',
    })
  })

  it('switches away from an auto mode, also when only its name says auto', () => {
    expect(
      planModeLock({
        modes: {
          currentModeId: 'm1',
          availableModes: [
            { id: 'm1', name: 'Auto' },
            { id: 'm2', name: 'Ask' },
          ],
        },
      }),
    ).toEqual({ action: 'switch', via: 'set_mode', modeId: 'm2' })
    expect(
      planModeLock({
        configOptions: [
          { id: 'mode', currentValue: 'auto', options: [{ value: 'auto' }, { value: 'review' }] },
        ],
      }),
    ).toEqual({ action: 'switch', via: 'config', modeId: 'review', configId: 'mode' })
  })

  it('refuses when no review mode exists', () => {
    expect(
      planModeLock({ modes: { currentModeId: 'yolo', availableModes: [{ id: 'yolo' }] } }),
    ).toEqual({
      action: 'refuse',
      current: 'yolo',
    })
  })
})
