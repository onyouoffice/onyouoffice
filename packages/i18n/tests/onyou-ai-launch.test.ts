import { expect, it } from 'vitest'
import { ONYOU_AI_ENABLED, ONYOU_AI_RELAY_URL } from '../src/onyou-ai'

// Paid checkout stays closed until the 1.0 launch: the release switch is off and a
// packaged build has no relay address. Flip both deliberately, together, at launch.
it('keeps Onyou credits and checkout off before the paid launch', () => {
  expect(ONYOU_AI_ENABLED).toBe(false)
  expect(ONYOU_AI_RELAY_URL).toBe('')
})
