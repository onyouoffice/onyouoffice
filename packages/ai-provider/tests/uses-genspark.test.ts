import { describe, expect, it } from 'vitest'
import { defaultAiSettings, resolveAiSettings, usesGenspark } from '../src/providers'

// This distribution ships without the upstream cloud: an error that arrives
// before the settings load must never offer the upstream sign-in.
describe('usesGenspark', () => {
  it('treats settings that are not loaded yet as the default provider', () => {
    expect(usesGenspark(null)).toBe(false)
    expect(usesGenspark(undefined)).toBe(false)
  })

  it('follows the loaded provider', () => {
    const settings = defaultAiSettings()
    expect(usesGenspark(settings)).toBe(false)
    expect(usesGenspark(resolveAiSettings({ provider: 'genspark', providers: {} }, settings))).toBe(
      false,
    )
    expect(usesGenspark({ provider: 'genspark' })).toBe(true)
  })
})
