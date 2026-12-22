/**
 * Onyou AI, renderer side: the types and the `window.onyouAi` bridge the
 * preloads expose (only while ONYOU_AI_ENABLED is on), plus pure helpers.
 * No UI lives here; the shell main process owns the session, the relay calls
 * and the per-turn credit totals (apps/shell/src/main/onyou-*.ts).
 *
 * Units: the relay counts integer wallet units, 10,000 units = 1 credit.
 */

// the one value import: preloads load this module, so it stays this light
import { ONYOU_AI_ENABLED } from '@genoffice/i18n/onyou-ai'

export { ONYOU_AI_ENABLED }

export type OnyouSignIn = { method: 'google' | 'apple' } | { method: 'email'; email: string }

export type OnyouDeviceState =
  | { status: 'idle' | 'starting' | 'approved' | 'expired' | 'restricted' | 'error' }
  | { status: 'waiting'; method: OnyouSignIn['method']; code: string; expiresAt: number }

export interface OnyouBalance {
  units: number
  /** the first-sign-in grant still left, when the account has one */
  freeUnits: number | null
  freeExpiresAt: number | null
}

/** Who is signed in, as far as this computer knows (the relay returns no name). */
export interface OnyouAccountInfo {
  method: OnyouSignIn['method'] | null
  /** the address typed for an email sign-in, or the one the relay named; '' when unknown */
  email: string
}

export interface OnyouAccountState {
  /** a relay address is configured; false = the feature is unavailable in this build */
  available: boolean
  signedIn: boolean
  /** null while signed out */
  account: OnyouAccountInfo | null
  balance: OnyouBalance | null
  device: OnyouDeviceState
}

export const ONYOU_TIERS = ['auto', 'fast', 'balanced', 'best'] as const
export type OnyouTierId = (typeof ONYOU_TIERS)[number]
export interface OnyouTier {
  id: OnyouTierId
  models: string[]
  typicalEditCredits: number
}

/** where a request goes; sending stays blocked until the user approved this revision */
export interface OnyouDisclosure {
  approved: boolean
  revision: string
  processors: { name: string; region: string }[]
}

/**
 * What one user turn cost: the Home chat's own model requests plus every
 * editor run it handed work to (ask_document_ai), summed in main.
 * Show it once the turn ends (`active` 0), e.g. "1.2 credits · 698 left".
 */
export interface OnyouTurnUsage {
  turnId: string
  /** wallet units charged so far across the turn's requests */
  chargedUnits: number
  /** relay requests the turn made */
  requests: number
  /** requests still streaming; the total is final at 0 */
  active: number
  /** requests that ended without a charge report (stopped, cut off); the total may be low */
  unconfirmed: number
  /** the wallet after the turn's latest request; null until read */
  balanceUnits: number | null
  /** what each document's editor charged for this turn, in first-request order */
  documents: OnyouTurnDocument[]
  /** documents whose editor run the relay refused for credits; nothing was charged for them */
  stopped: OnyouStoppedDocument[]
}

export type OnyouDocumentKind = 'document' | 'sheet' | 'slides' | 'file'

export interface OnyouTurnDocument {
  name: string
  kind: OnyouDocumentKind
  units: number
}

export interface OnyouStoppedDocument {
  name: string
  kind: OnyouDocumentKind
  /** about what the skipped work needs: the tier's typical edit, in wallet units */
  neededUnits: number
}

export type OnyouDeleteResult = 'ok' | 'unavailable' | 'error'

export const ONYOU_PRODUCTS = ['topup_s', 'topup_l', 'monthly', 'annual'] as const
export type OnyouSku = (typeof ONYOU_PRODUCTS)[number]

export const ONYOU_CURRENCIES = ['KRW', 'EUR', 'USD'] as const
export type OnyouCurrency = (typeof ONYOU_CURRENCIES)[number]
export type OnyouSubscriptionPlan = Extract<OnyouSku, 'monthly' | 'annual'>

export interface OnyouBillingProducts {
  available: boolean
  currency?: OnyouCurrency
  items: { sku: OnyouSku; price: string; units: number }[]
}

export type OnyouOrderState =
  | { phase: 'idle' | 'starting' }
  | { phase: 'pending'; canReopen: boolean }
  | { phase: 'failed' | 'canceled'; noticeId: string }
  | { phase: 'credited'; sku?: OnyouSku; creditedUnits: number; noticeId: string }

export type OnyouSubscription =
  | { status: 'none' | 'unknown' }
  | { status: 'active'; plan: OnyouSubscriptionPlan; nextBillingAt: number | null }
  | { status: 'canceled'; plan: OnyouSubscriptionPlan; nextBillingAt: null }

export type OnyouBillingPolicy = 'terms' | 'privacy' | 'refunds'

export function onyouBillingPolicyUrl(policy: OnyouBillingPolicy, lang: string) {
  return 'https://onyouoffice.com/' + (lang === 'ko' ? 'ko' : 'en') + '/' + policy + '/'
}

export type OnyouCheckoutResult = 'ok' | 'unavailable' | 'pending' | 'error'
export type OnyouPortalResult = 'ok' | 'noSubscription' | 'error'

export const ONYOU_CHANNELS = {
  state: 'onyou:state',
  signIn: 'onyou:sign-in',
  cancel: 'onyou:cancel',
  signOut: 'onyou:sign-out',
  deleteAccount: 'onyou:delete-account',
  changed: 'onyou:changed',
  catalog: 'onyou:catalog',
  disclosure: 'onyou:disclosure',
  approveDisclosure: 'onyou:approve-disclosure',
  turnUsage: 'onyou:turn-usage',
  turnUsageChanged: 'onyou:turn-usage-changed',
  billingProducts: 'onyou:billing-products',
  billingState: 'onyou:billing-state',
  billingStart: 'onyou:billing-start',
  billingReopen: 'onyou:billing-reopen',
  billingCheck: 'onyou:billing-check',
  billingCancel: 'onyou:billing-cancel',
  billingSubscription: 'onyou:billing-subscription',
  billingPolicy: 'onyou:billing-policy',
  billingPortal: 'onyou:billing-portal',
} as const

export interface OnyouAiBridge {
  /** availability, sign-in, balance (read fresh from the relay) and the sign-in progress */
  state(): Promise<OnyouAccountState>
  /** starts device sign-in; progress arrives as `device` in state() after onChange */
  signIn(input: OnyouSignIn): Promise<void>
  /** stops waiting for a pending sign-in */
  cancel(): Promise<void>
  signOut(): Promise<void>
  /** deletes the relay account, then signs out; 'unavailable' when the relay has no such call */
  deleteAccount(): Promise<OnyouDeleteResult>
  catalog(): Promise<OnyouTier[]>
  disclosure(): Promise<OnyouDisclosure>
  approveDisclosure(revision: string): Promise<boolean>
  /** the running or finished total of one user turn; null for a turn main never saw */
  turnUsage(turnId: string): Promise<OnyouTurnUsage | null>
  /** every change to any turn's total (request started, charged, balance read) */
  onTurnUsage(listener: (usage: OnyouTurnUsage) => void): () => void
  billingProducts(): Promise<OnyouBillingProducts>
  billingState(): Promise<OnyouOrderState>
  billingStart(sku: OnyouSku): Promise<OnyouCheckoutResult>
  billingReopen(): Promise<boolean>
  billingCheck(): Promise<void>
  billingCancel(): Promise<boolean>
  billingSubscription(): Promise<OnyouSubscription>
  billingPolicy(policy: OnyouBillingPolicy, lang: string): Promise<boolean>
  billingPortal(): Promise<OnyouPortalResult>
  /** account state changed (sign-in progress, signed out, balance, orders) */
  onChange(listener: () => void): () => void
}

declare global {
  interface Window {
    /** present only when ONYOU_AI_ENABLED is on */
    onyouAi?: OnyouAiBridge
  }
}

/** The slice of Electron's ipcRenderer the bridge needs. */
export interface OnyouIpc {
  invoke(channel: string, ...args: unknown[]): Promise<unknown>
  on(channel: string, listener: (event: unknown, ...args: unknown[]) => void): unknown
  removeListener(channel: string, listener: (event: unknown, ...args: unknown[]) => void): unknown
}

export function createOnyouAiBridge(ipc: OnyouIpc): OnyouAiBridge {
  const c = ONYOU_CHANNELS
  const subscribe = (channel: string, callback: (value: unknown) => void) => {
    const listener = (_event: unknown, value?: unknown) => callback(value)
    ipc.on(channel, listener)
    return () => {
      ipc.removeListener(channel, listener)
    }
  }
  return {
    state: () => ipc.invoke(c.state) as Promise<OnyouAccountState>,
    signIn: (input) => ipc.invoke(c.signIn, input) as Promise<void>,
    cancel: () => ipc.invoke(c.cancel) as Promise<void>,
    signOut: () => ipc.invoke(c.signOut) as Promise<void>,
    deleteAccount: () => ipc.invoke(c.deleteAccount) as Promise<OnyouDeleteResult>,
    catalog: () => ipc.invoke(c.catalog) as Promise<OnyouTier[]>,
    disclosure: () => ipc.invoke(c.disclosure) as Promise<OnyouDisclosure>,
    approveDisclosure: (revision) => ipc.invoke(c.approveDisclosure, revision) as Promise<boolean>,
    turnUsage: (turnId) => ipc.invoke(c.turnUsage, turnId) as Promise<OnyouTurnUsage | null>,
    onTurnUsage: (listener) =>
      subscribe(c.turnUsageChanged, (value) => {
        if (value && typeof value === 'object') listener(value as OnyouTurnUsage)
      }),
    billingProducts: () => ipc.invoke(c.billingProducts) as Promise<OnyouBillingProducts>,
    billingState: () => ipc.invoke(c.billingState) as Promise<OnyouOrderState>,
    billingStart: (sku) => ipc.invoke(c.billingStart, sku) as Promise<OnyouCheckoutResult>,
    billingReopen: () => ipc.invoke(c.billingReopen) as Promise<boolean>,
    billingCheck: () => ipc.invoke(c.billingCheck) as Promise<void>,
    billingCancel: () => ipc.invoke(c.billingCancel) as Promise<boolean>,
    billingSubscription: () => ipc.invoke(c.billingSubscription) as Promise<OnyouSubscription>,
    billingPolicy: (policy, lang) => ipc.invoke(c.billingPolicy, policy, lang) as Promise<boolean>,
    billingPortal: () => ipc.invoke(c.billingPortal) as Promise<OnyouPortalResult>,
    onChange: (listener) => subscribe(c.changed, () => listener()),
  }
}

/** The slice of Electron's contextBridge a preload hands in. */
export interface OnyouContextBridge {
  exposeInMainWorld(key: string, api: unknown): void
}

/**
 * Preloads call this: exposes `window.onyouAi` only while ONYOU_AI_ENABLED
 * is on, so with the switch off renderers see no trace of the feature.
 */
export function exposeOnyouAiBridge(bridge: OnyouContextBridge, ipc: OnyouIpc): void {
  if (ONYOU_AI_ENABLED) bridge.exposeInMainWorld('onyouAi', createOnyouAiBridge(ipc))
}

export const ONYOU_UNITS_PER_CREDIT = 10_000

/** Wallet units as credits for display: one decimal, "<0.1" for a nonzero sliver. */
export function formatOnyouCredits(units: number, lang: string): string {
  const credits = units / ONYOU_UNITS_PER_CREDIT
  const format = new Intl.NumberFormat(lang, { maximumFractionDigits: 1 })
  return credits > 0 && credits < 0.1 ? '<' + format.format(0.1) : format.format(credits)
}
