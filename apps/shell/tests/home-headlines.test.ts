import { expect, it } from 'vitest'
import { HOME_HEADLINES, nextHeadline } from '../src/shared/home-headlines'

it('starts with the same idea in English and Korean, including after invalid settings', () => {
  for (const value of [undefined, null, [], [4], [0, 0], ['1']]) {
    expect(nextHeadline(value)).toEqual([0])
  }
  expect(HOME_HEADLINES[0]).toMatchObject({
    en: 'Start with an idea.',
    ko: '아이디어 하나로 시작해 보세요.',
  })
})

it('uses all four lines per shuffle without repeating across launches', () => {
  let order = nextHeadline(undefined)
  for (const random of [0, 0.45, 0.999]) {
    const seen = new Set<number>()
    for (let i = 0; i < HOME_HEADLINES.length; i++) {
      const last = order[0]
      order = nextHeadline(order, () => random)
      expect(order[0]).not.toBe(last)
      seen.add(order[0]!)
    }
    expect(seen.size).toBe(HOME_HEADLINES.length)
  }
})
