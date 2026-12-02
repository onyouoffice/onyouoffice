/**
 * Sample data for the dev preview and tests only. Real prices, balances and
 * accounts come from the relay and the billing service through the shell.
 */
import type {
  OnyouAccountView,
  OnyouBalanceView,
  OnyouPriceListView,
  OnyouSettingsView,
  OnyouViewCurrency,
} from '../view-model'

const c = (credits: number) => Math.round(credits * 10_000)
const DAY = 86_400_000

/** fixed "now" so captures do not drift: 2026-11-28 */
export const PREVIEW_NOW = Date.UTC(2026, 10, 28, 12)

export const SAMPLE_ACCOUNT: OnyouAccountView = {
  name: 'Emma Collins',
  email: 'emma.collins@example.com',
  method: 'google',
}

export const SAMPLE_FREE_BALANCE: OnyouBalanceView = {
  balanceUnits: c(14),
  freeUnits: c(14),
  freeGrantUnits: c(20),
  freeExpiresAt: PREVIEW_NOW + 90 * DAY,
}

export const SAMPLE_BALANCE: OnyouBalanceView = {
  balanceUnits: c(698),
  freeUnits: null,
  freeGrantUnits: c(20),
  freeExpiresAt: null,
}

/** Monthly 700 credits; annual; top-ups 600 and 1,600 (approved 2026-11-28). */
const AMOUNTS: Record<
  OnyouViewCurrency,
  Record<'monthly' | 'annual' | 'topup_s' | 'topup_l', number>
> = {
  USD: { monthly: 10, annual: 108, topup_s: 10, topup_l: 25 },
  KRW: { monthly: 14_900, annual: 159_000, topup_s: 14_900, topup_l: 36_900 },
  EUR: { monthly: 9.99, annual: 107.99, topup_s: 9.99, topup_l: 24.99 },
}

export function samplePrices(currency: OnyouViewCurrency): OnyouPriceListView {
  const a = AMOUNTS[currency]
  return {
    currency,
    country: currency === 'KRW' ? 'KR' : currency === 'EUR' ? 'DE' : 'US',
    taxIncluded: currency === 'KRW',
    items: [
      { sku: 'monthly', amount: a.monthly, units: c(700) },
      { sku: 'annual', amount: a.annual, units: c(700) },
      { sku: 'topup_s', amount: a.topup_s, units: c(600) },
      { sku: 'topup_l', amount: a.topup_l, units: c(1600) },
    ],
  }
}

export const SAMPLE_SETTINGS: OnyouSettingsView = {
  account: SAMPLE_ACCOUNT,
  balance: SAMPLE_BALANCE,
  usedUnits: c(2),
  usedSince: PREVIEW_NOW,
  subscription: {
    status: 'active',
    plan: 'monthly',
    price: '$10',
    date: Date.UTC(2026, 11, 28, 12),
    units: c(700),
  },
  purchases: [{ id: 'p1', at: PREVIEW_NOW, sku: 'monthly', units: c(700), amount: '$10.00' }],
}

export const SAMPLE_COUNTRIES = [
  { code: 'US', name: 'United States' },
  { code: 'KR', name: 'South Korea' },
  { code: 'DE', name: 'Germany' },
  { code: 'JP', name: 'Japan' },
] as const

export { c as credits }
