/**
 * Onyou AI view model: the data the Onyou AI components render, plus the pure
 * rules they share (when the estimate card shows, the low-balance state, price
 * and credit formatting). Components take this data and callbacks as props and
 * never call IPC; the shell adapts `window.onyouAi` (feature/onyou-ai-client)
 * into these shapes.
 *
 * Ids and units mirror the client plumbing (packages/ui/src/onyou-ai.ts there):
 * integer wallet units, 10,000 units = 1 credit; tiers auto/fast/balanced/best;
 * SKUs topup_s/topup_l/monthly/annual; currencies KRW/EUR/USD. The names here
 * stay distinct so both files can live side by side.
 */

/** wallet units per credit (the relay's integer unit) */
export const UNITS_PER_CREDIT = 10_000

export type OnyouViewTier = 'auto' | 'fast' | 'balanced' | 'best'
/**
 * The tiers the picker lists, shown as Standard (`fast`, the default), Advanced
 * (`balanced`) and Best; a saved `auto` runs as Standard.
 */
export const PICKER_TIERS = ['fast', 'balanced', 'best'] as const satisfies readonly OnyouViewTier[]
export type OnyouPickerTier = (typeof PICKER_TIERS)[number]

/**
 * Approximate credits per document task for each listed tier, shown until the
 * relay's catalog reports its own typical figures.
 */
export const TIER_CREDITS_HINT: Readonly<Record<OnyouPickerTier, number>> = {
  fast: 1.5,
  balanced: 28,
  best: 118,
}

/** The per-task cost hint for `tier`: the relay's figure when it reported one, else the static hint. */
export function tierCreditsHint(
  tier: OnyouPickerTier,
  relay?: Partial<Record<OnyouViewTier, number>> | null,
): number {
  const value = relay?.[tier]
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : TIER_CREDITS_HINT[tier]
}

export type OnyouViewSku = 'topup_s' | 'topup_l' | 'monthly' | 'annual'
export type OnyouViewCurrency = 'KRW' | 'EUR' | 'USD'
export type OnyouViewSignInMethod = 'google' | 'apple' | 'email'

/** Who is signed in. */
export interface OnyouAccountView {
  name: string
  email: string
  method: OnyouViewSignInMethod
}

/** The wallet as the account screens show it. */
export interface OnyouBalanceView {
  balanceUnits: number
  /** the one-time sign-up grant still left, when the account has one */
  freeUnits: number | null
  /** the size of that grant (20 credits) */
  freeGrantUnits: number
  /** when the grant expires (90 days after sign-up), epoch ms */
  freeExpiresAt: number | null
}

/** One line of a turn's receipt breakdown. */
export type OnyouReceiptRow =
  | { kind: 'document'; name: string; units: number }
  | { kind: 'voice'; seconds: number; units: number }
  /** the chat's own requests (planning, reading) when documents are listed too */
  | { kind: 'chat'; units: number }

/** What one finished turn cost (the plumbing's OnyouTurnUsage, resolved for display). */
export interface OnyouReceiptView {
  chargedUnits: number
  /** wallet after the turn; null until read */
  balanceUnits: number | null
  /** per-document and dictation rows; the line opens only with two or more */
  rows: readonly OnyouReceiptRow[]
  /** some requests ended without a charge report: the total may be low */
  unconfirmed?: boolean
}

export type OnyouDocKind = 'document' | 'sheet' | 'slides' | 'file'

/** A document a multi-document turn did not start (not enough credits). */
export interface OnyouStoppedDocView {
  name: string
  kind: OnyouDocKind
  /** what the skipped work should cost, wallet units */
  neededUnits: number
  /** `notStarted` before a top-up; `ready` once the balance covers it */
  state: 'notStarted' | 'ready'
}

/** The estimate the relay gives before a run. */
export interface OnyouEstimateView {
  tier: OnyouViewTier
  lowUnits: number
  highUnits: number
  balanceUnits: number
  /** pages in the target document, when known */
  pages?: number
  /** the cheaper tier to offer and what it would use */
  alternative?: { tier: OnyouViewTier; units: number }
}

/** One price as the billing service reports it (amount in major units: 10, 14900, 9.99). */
export interface OnyouPriceItem {
  sku: OnyouViewSku
  amount: number
  units: number
}

/**
 * The price list for the billing country. Currency comes from here, never
 * from the UI language.
 */
export interface OnyouPriceListView {
  currency: OnyouViewCurrency
  /** ISO 3166 alpha-2 billing country the service resolved (KR, DE, US…) */
  country: string
  /** prices already include tax (the relay sells tax-inclusive only); false: tax is added at checkout */
  taxIncluded: boolean
  items: readonly OnyouPriceItem[]
}

export type OnyouSubscriptionView =
  /** `planUnits`: what the monthly plan adds, for the "get N credits every month" hint */
  | { status: 'none'; planUnits: number }
  | {
      status: 'active' | 'canceled'
      plan: 'monthly' | 'annual'
      /** the plan's price, already formatted ("$10") */
      price: string
      /** next renewal (active) or the end of the paid period (canceled), epoch ms */
      date: number | null
      /** credits each renewal adds */
      units: number
    }

export interface OnyouPurchaseView {
  id: string
  at: number
  sku: OnyouViewSku
  units: number
  /** already formatted in the purchase currency */
  amount: string
}

/** The Settings › Onyou AI section. */
export interface OnyouSettingsView {
  /** null until the account details are known; the section still offers sign out */
  account: OnyouAccountView | null
  balance: OnyouBalanceView
  /** credits used since `usedSince` */
  usedUnits: number
  usedSince: number | null
  subscription: OnyouSubscriptionView
  purchases: readonly OnyouPurchaseView[]
}

// ---------- rules ----------

/** Under 10 credits the receipt and the composer turn amber. */
export const LOW_BALANCE_UNITS = 10 * UNITS_PER_CREDIT
/** An estimate of 10 credits or more always shows the card. */
export const LARGE_ESTIMATE_UNITS = 10 * UNITS_PER_CREDIT
/** An estimate above this share of the balance shows the card. */
export const LARGE_ESTIMATE_SHARE = 0.25
/** Onyou AI dictation price per minute of audio. */
export const VOICE_CREDITS_PER_MINUTE = 0.9

export function isLowBalance(balanceUnits: number | null | undefined): boolean {
  return typeof balanceUnits === 'number' && balanceUnits < LOW_BALANCE_UNITS
}

export type OnyouEstimateKind = 'none' | 'large' | 'mayNotFit'

/**
 * Whether to show the estimate card before a run: when the run may not fit
 * the balance (always), or the estimate reaches 10 credits, or it exceeds a
 * quarter of the balance. Decided on the estimate, never the model name.
 */
export function onyouEstimateKind(
  estimate: Pick<OnyouEstimateView, 'highUnits' | 'balanceUnits'>,
): OnyouEstimateKind {
  const { highUnits, balanceUnits } = estimate
  if (highUnits > balanceUnits) return 'mayNotFit'
  if (highUnits >= LARGE_ESTIMATE_UNITS) return 'large'
  if (highUnits > balanceUnits * LARGE_ESTIMATE_SHARE) return 'large'
  return 'none'
}

/** Wallet units one dictation of `seconds` costs, rounded to 0.1 credit. */
export function voiceUnits(seconds: number): number {
  const credits = (Math.max(0, seconds) / 60) * VOICE_CREDITS_PER_MINUTE
  return Math.round(credits * 10) * (UNITS_PER_CREDIT / 10)
}

/** Wallet units as credits: one decimal, "<0.1" for a nonzero sliver. */
export function formatCredits(units: number, lang: string): string {
  const credits = units / UNITS_PER_CREDIT
  const format = new Intl.NumberFormat(lang, { maximumFractionDigits: 1 })
  return credits > 0 && credits < 0.1 ? '<' + format.format(0.1) : format.format(credits)
}

/** Whole credits for estimates and plan sizes ("12", "1,600"). */
export function formatWholeCredits(units: number, lang: string): string {
  return new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(
    Math.round(units / UNITS_PER_CREDIT),
  )
}

/**
 * Price formatting is fixed per currency, not per UI language, so a Korean
 * UI billed in dollars still reads "$10" and never "US$10".
 */
const CURRENCY_LOCALE: Record<OnyouViewCurrency, string> = {
  USD: 'en-US',
  EUR: 'en-IE',
  KRW: 'ko-KR',
}

export function formatPrice(amount: number, currency: OnyouViewCurrency): string {
  const whole = Number.isInteger(amount)
  return new Intl.NumberFormat(CURRENCY_LOCALE[currency], {
    style: 'currency',
    currency,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: currency === 'KRW' ? 0 : 2,
  }).format(amount)
}

/** Receipts and invoices always show the minor unit where the currency has one ("$10.00"). */
export function formatExactPrice(amount: number, currency: OnyouViewCurrency): string {
  const digits = currency === 'KRW' ? 0 : 2
  return new Intl.NumberFormat(CURRENCY_LOCALE[currency], {
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount)
}

export function priceOf(list: OnyouPriceListView, sku: OnyouViewSku): OnyouPriceItem | undefined {
  return list.items.find((item) => item.sku === sku)
}

/**
 * How the yearly plan reads next to the monthly one: KRW states the per-month
 * equivalent ("₩13,250 per month"), the others the saving ("10% off").
 */
export function yearlyOffer(
  list: OnyouPriceListView,
):
  | { kind: 'perMonth'; price: string; perMonth: string }
  | { kind: 'off'; price: string; percent: number }
  | null {
  const monthly = priceOf(list, 'monthly')
  const annual = priceOf(list, 'annual')
  if (!monthly || !annual) return null
  const price = formatPrice(annual.amount, list.currency)
  if (list.currency === 'KRW') {
    return { kind: 'perMonth', price, perMonth: formatPrice(Math.round(annual.amount / 12), 'KRW') }
  }
  const percent = Math.round((1 - annual.amount / (monthly.amount * 12)) * 100)
  return { kind: 'off', price, percent }
}

/** About how many edits a pack covers, to the nearest ten. */
export function editsFor(units: number, creditsPerEdit: number): number {
  if (creditsPerEdit <= 0) return 0
  return Math.round(units / UNITS_PER_CREDIT / creditsPerEdit / 10) * 10
}

/** "Emma Collins" → "EC"; falls back to the email's first letter. */
export function initialsOf(name: string, email = ''): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length >= 2) return (words[0]![0]! + words[words.length - 1]![0]!).toUpperCase()
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase()
  return (email.trim()[0] ?? '?').toUpperCase()
}

/** Short date in the UI language ("Nov 28, 2026"). */
export function formatDate(at: number, lang: string): string {
  return new Intl.DateTimeFormat(lang, { year: 'numeric', month: 'short', day: 'numeric' }).format(
    new Date(at),
  )
}

/** Month and day only ("Dec 28"). */
export function formatShortDate(at: number, lang: string): string {
  return new Intl.DateTimeFormat(lang, { month: 'short', day: 'numeric' }).format(new Date(at))
}
