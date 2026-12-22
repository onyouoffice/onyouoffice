import { expect, it } from 'vitest'
import { ONYOU_AI_ENABLED, ONYOU_AI_RELAY_URL } from '../src/onyou-ai'

// The switch and the address of the production relay go together. Checkout stays closed
// until the relay reports billing open; the app shows no purchase entry before that.
it('ships Onyou on, against the production relay', () => {
  expect(ONYOU_AI_ENABLED).toBe(true)
  expect(ONYOU_AI_RELAY_URL).toBe('https://relay.onyouoffice.com')
})
