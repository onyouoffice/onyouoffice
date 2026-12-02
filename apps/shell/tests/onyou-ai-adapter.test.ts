import { describe, expect, it } from 'vitest'
import {
  amountOf,
  onyouEstimate,
  onyouMeterVisible,
  onyouReceiptOf,
  onyouTierOf,
} from '../src/renderer/src/onyou-ai/use-onyou-ai'

describe('Onyou AI display prices', () => {
  it('reads the billing service display price in each currency format', () => {
    expect(amountOf('$10')).toBe(10)
    expect(amountOf('$108.00')).toBe(108)
    expect(amountOf('₩14,900')).toBe(14_900)
    expect(amountOf('₩159,000')).toBe(159_000)
    expect(amountOf('€9.99')).toBe(9.99)
    expect(amountOf('9,99 €')).toBe(9.99)
    expect(amountOf('1.234,50 €')).toBe(1234.5)
  })
})

describe('Onyou AI turn receipts', () => {
  const usage = {
    turnId: 't',
    chargedUnits: 30_000,
    requests: 4,
    active: 0,
    unconfirmed: 0,
    balanceUnits: 3_000,
    documents: [
      { name: 'Q3 report.docx', kind: 'document' as const, units: 14_000 },
      { name: 'Empty.xlsx', kind: 'sheet' as const, units: 0 },
    ],
    stopped: [],
  }

  it('lists the chat share and each charged document', () => {
    expect(onyouReceiptOf(usage).rows).toEqual([
      { kind: 'chat', units: 16_000 },
      { kind: 'document', name: 'Q3 report.docx', units: 14_000 },
    ])
  })

  it('has no rows for a chat-only turn', () => {
    expect(onyouReceiptOf({ ...usage, documents: [] }).rows).toEqual([])
  })
})

describe('Onyou AI tier and estimate', () => {
  it('reads the tier from the AI settings', () => {
    const settings = (provider: string, model: string) =>
      ({ provider, providers: { onyou: { apiKey: '', model } } }) as never
    expect(onyouTierOf(settings('onyou', 'best'))).toBe('best')
    expect(onyouTierOf(settings('onyou', 'balanced'))).toBe('balanced')
    // Fast is the default: no saved tier, a saved Auto or an unknown value
    expect(onyouTierOf(settings('onyou', ''))).toBe('fast')
    expect(onyouTierOf(settings('onyou', 'auto'))).toBe('fast')
    expect(onyouTierOf(settings('onyou', 'nope'))).toBe('fast')
    expect(onyouTierOf({ provider: 'onyou', providers: {} } as never)).toBe('fast')
    expect(onyouTierOf(settings('openrouter', 'best'))).toBeNull()
  })

  it('estimates a typical edit per document and offers Fast instead of Best', () => {
    const tiers = [
      { id: 'fast' as const, typicalEditCredits: 1.4 },
      { id: 'best' as const, typicalEditCredits: 4 },
    ]
    expect(onyouEstimate(tiers, 'best', 2, 31_000)).toEqual({
      tier: 'best',
      lowUnits: 56_000,
      highUnits: 120_000,
      balanceUnits: 31_000,
      alternative: { tier: 'fast', units: 28_000 },
    })
    expect(onyouEstimate(tiers, 'balanced', 1, 31_000)).toBeNull()
  })
})

describe('Onyou credits meter', () => {
  const on = { signedIn: true, selectedTier: 'fast' as const, balanceUnits: 120_000 }

  it('shows while Onyou answers, signed in, with a known balance', () => {
    expect(onyouMeterVisible(on)).toBe(true)
  })

  it('hides with the service off, signed out, another AI selected or no balance yet', () => {
    expect(onyouMeterVisible(null)).toBe(false)
    expect(onyouMeterVisible({ ...on, signedIn: false })).toBe(false)
    expect(onyouMeterVisible({ ...on, selectedTier: null })).toBe(false)
    expect(onyouMeterVisible({ ...on, balanceUnits: null })).toBe(false)
  })
})
