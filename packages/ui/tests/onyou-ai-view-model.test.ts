import { describe, expect, it } from 'vitest'
import {
  editsFor,
  formatCredits,
  formatExactPrice,
  formatPrice,
  initialsOf,
  isLowBalance,
  onyouEstimateKind,
  voiceUnits,
  yearlyOffer,
  type OnyouPriceListView,
} from '../src/onyou-ai/view-model'
import { ONYOU_AI_STRINGS } from '../src/onyou-ai/strings-onyou-ai'

const credits = (n: number) => Math.round(n * 10_000)

const list = (
  currency: OnyouPriceListView['currency'],
  monthly: number,
  annual: number,
): OnyouPriceListView => ({
  currency,
  country: currency === 'KRW' ? 'KR' : currency === 'EUR' ? 'DE' : 'US',
  taxIncluded: currency === 'KRW',
  items: [
    { sku: 'monthly', amount: monthly, units: credits(700) },
    { sku: 'annual', amount: annual, units: credits(700) },
  ],
})

describe('onyouEstimateKind', () => {
  it('shows the card at 10 credits or more', () => {
    expect(onyouEstimateKind({ highUnits: credits(10), balanceUnits: credits(698) })).toBe('large')
    expect(onyouEstimateKind({ highUnits: credits(9.9), balanceUnits: credits(698) })).toBe('none')
  })

  it('shows the card above a quarter of the balance', () => {
    expect(onyouEstimateKind({ highUnits: credits(5.1), balanceUnits: credits(20) })).toBe('large')
    expect(onyouEstimateKind({ highUnits: credits(5), balanceUnits: credits(20) })).toBe('none')
  })

  it('always shows when the run may not fit', () => {
    expect(onyouEstimateKind({ highUnits: credits(6), balanceUnits: credits(3.1) })).toBe(
      'mayNotFit',
    )
  })
})

describe('isLowBalance', () => {
  it('is amber under 10 credits', () => {
    expect(isLowBalance(credits(9.9))).toBe(true)
    expect(isLowBalance(credits(10))).toBe(false)
    expect(isLowBalance(null)).toBe(false)
  })
})

describe('credits', () => {
  it('formats one decimal and a sliver', () => {
    expect(formatCredits(credits(1.2), 'en')).toBe('1.2')
    expect(formatCredits(credits(698), 'en')).toBe('698')
    expect(formatCredits(50, 'en')).toBe('<0.1')
  })

  it('prices dictation at 0.9 credits a minute', () => {
    expect(voiceUnits(20)).toBe(credits(0.3))
    expect(voiceUnits(60)).toBe(credits(0.9))
  })

  it('counts edits to the nearest ten', () => {
    expect(editsFor(credits(700), 1.4)).toBe(500)
    expect(editsFor(credits(600), 1.4)).toBe(430)
    expect(editsFor(credits(1600), 1.4)).toBe(1140)
  })
})

describe('prices', () => {
  it('formats per currency, never per UI language', () => {
    expect(formatPrice(10, 'USD')).toBe('$10')
    expect(formatPrice(14900, 'KRW')).toBe('₩14,900')
    expect(formatPrice(9.99, 'EUR')).toBe('€9.99')
    expect(formatExactPrice(10, 'USD')).toBe('$10.00')
  })

  it('states the KRW yearly plan per month', () => {
    const offer = yearlyOffer(list('KRW', 14900, 159000))
    expect(offer).toEqual({ kind: 'perMonth', price: '₩159,000', perMonth: '₩13,250' })
    const text = ONYOU_AI_STRINGS.en.payYearlyPerMonth
      .replace('{price}', offer!.price)
      .replace('{perMonth}', offer!.kind === 'perMonth' ? offer!.perMonth : '')
    expect(text).toBe('Pay yearly: ₩159,000 (₩13,250 per month)')
  })

  it('states the USD and EUR yearly plan as a saving', () => {
    expect(yearlyOffer(list('USD', 10, 108))).toEqual({ kind: 'off', price: '$108', percent: 10 })
    expect(yearlyOffer(list('EUR', 9.99, 107.99))).toEqual({
      kind: 'off',
      price: '€107.99',
      percent: 10,
    })
  })
})

describe('initialsOf', () => {
  it('takes first and last initials', () => {
    expect(initialsOf('Emma Collins')).toBe('EC')
    expect(initialsOf('', 'emma@example.com')).toBe('E')
  })
})

describe('strings', () => {
  it('keeps every locale on the zh key set', () => {
    const keys = Object.keys(ONYOU_AI_STRINGS.zh).sort()
    for (const [lang, dict] of Object.entries(ONYOU_AI_STRINGS)) {
      expect(Object.keys(dict).sort(), lang).toEqual(keys)
    }
  })
})
