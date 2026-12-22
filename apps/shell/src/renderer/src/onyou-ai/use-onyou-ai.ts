/**
 * Shell adapter for Onyou AI: reads the preload bridge (`window.onyouAi`,
 * exposed only while the switch is on) and the AI settings, and turns them
 * into the view model the @genoffice/ui/onyou-ai-ui components take. With
 * ONYOU_AI_ENABLED off, or without the bridge, it returns null and touches
 * nothing, so the panel renders exactly as before.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { ONYOU_AI_ENABLED } from '@genoffice/ui/features'
import { withAiModelSelection } from '@genoffice/ui'
import type {
  OnyouAccountState,
  OnyouAiBridge,
  OnyouBillingPolicy,
  OnyouDeleteResult,
  OnyouDisclosure,
  OnyouStoppedDocument,
  OnyouTier,
  OnyouTurnUsage,
} from '@genoffice/ui/onyou-ai'
import {
  UNITS_PER_CREDIT,
  type OnyouAccountView,
  type OnyouEstimateView,
  type OnyouPriceListView,
  type OnyouReceiptRow,
  type OnyouReceiptView,
  type OnyouSettingsView,
  type OnyouStoppedDocView,
  type OnyouViewSignInMethod,
  type OnyouViewSku,
  type OnyouViewTier,
} from '@genoffice/ui/onyou-ai-ui'
import { ONYOU_DEFAULT_MODEL, onyouTierFor, type AiSettings } from '@genoffice/ai-provider/browser'

function bridge(): OnyouAiBridge | null {
  if (!ONYOU_AI_ENABLED) return null
  return window.onyouAi ?? null
}

/** the sign-up grant: 20 credits, expiring 90 days after sign-up */
export const ONYOU_FREE_GRANT_UNITS = 20 * 10_000

/**
 * The Onyou tier the AI settings select, or null while another AI is selected.
 * Fast unless Balanced or Best was picked: no saved tier, or a saved Auto, is Fast.
 */
export function onyouTierOf(settings: AiSettings | null): OnyouViewTier | null {
  if (settings?.provider !== 'onyou') return null
  return onyouTierFor(settings.providers?.onyou?.model)
}

/**
 * The composer's credits meter (Home and the chat column share one composer):
 * shown only while Onyou answers, signed in, with a known balance.
 */
export function onyouMeterVisible(
  onyou: Pick<OnyouAiController, 'signedIn' | 'selectedTier' | 'balanceUnits'> | null,
): boolean {
  return !!onyou?.signedIn && onyou.selectedTier !== null && onyou.balanceUnits !== null
}

/** One finished turn's receipt: the documents' rows, plus the chat's own share when both ran. */
export function onyouReceiptOf(usage: OnyouTurnUsage): OnyouReceiptView {
  const documents: OnyouReceiptRow[] = (usage.documents ?? [])
    .filter((doc) => doc.units > 0)
    .map((doc) => ({ kind: 'document', name: doc.name, units: doc.units }))
  const own = usage.chargedUnits - documents.reduce((sum, row) => sum + row.units, 0)
  const rows: OnyouReceiptRow[] =
    documents.length > 0 && own > 0 ? [{ kind: 'chat', units: own }, ...documents] : documents
  return {
    chargedUnits: usage.chargedUnits,
    balanceUnits: usage.balanceUnits,
    rows,
    unconfirmed: usage.unconfirmed > 0,
  }
}

/** A typical edit per document on `tier`, ranging 0.7×–1.5×; Best offers the default (Fast) instead. */
export function onyouEstimate(
  tiers: readonly Pick<OnyouTier, 'id' | 'typicalEditCredits'>[],
  tier: OnyouViewTier,
  documents: number,
  balanceUnits: number,
): OnyouEstimateView | null {
  const typical = (id: OnyouViewTier) =>
    (tiers.find((entry) => entry.id === id)?.typicalEditCredits ?? 0) * UNITS_PER_CREDIT
  const per = typical(tier)
  if (per <= 0) return null
  const n = Math.max(1, documents)
  const fallback = typical(ONYOU_DEFAULT_MODEL)
  return {
    tier,
    lowUnits: Math.round(per * n * 0.7),
    highUnits: Math.round(per * n * 1.5),
    balanceUnits,
    ...(tier === 'best' &&
      fallback > 0 && {
        alternative: { tier: ONYOU_DEFAULT_MODEL, units: Math.round(fallback * n) },
      }),
  }
}

export interface OnyouAiController {
  available: boolean
  signedIn: boolean
  /** null until signed in; the relay returns no name, so the email or the method shows */
  account: OnyouAccountView | null
  balanceUnits: number | null
  freeUnits: number | null
  freeExpiresAt: number | null
  device: OnyouAccountState['device']
  /** finished turns' receipts, keyed by the assistant message id (the turn id) */
  receipts: Readonly<Record<string, OnyouReceiptView>>
  /** documents a turn did not start for lack of credits, keyed like receipts */
  stopped: Readonly<Record<string, readonly OnyouStoppedDocView[]>>
  /** the Onyou AI tier the AI settings select; null while another AI is selected */
  selectedTier: OnyouViewTier | null
  /** the relay sells credits now; false until it says so, and every purchase entry stays hidden */
  billingOpen: boolean
  /** a top-up that just landed, until dismissed */
  creditsAdded: { addedUnits: number; noticeId: string } | null
  dismissCreditsAdded(): void
  signIn(method: OnyouViewSignInMethod, email?: string): void
  cancelSignIn(): void
  signOut(): void
  /** selects Onyou AI with `tier` in the AI settings (every panel follows) */
  pickTier(tier: OnyouViewTier): Promise<void>
  /**
   * Records the user's agreement to where requests go. Called when the user
   * signs in from the sheet, whose fine print and the relay's confirmation
   * page ask for that agreement.
   */
  approveDisclosure(): Promise<boolean>
  /** the current list of services, when the user has yet to agree to it; null when agreed or unreadable */
  pendingDisclosure(): Promise<OnyouDisclosure | null>
  /** records the agreement to the list shown; false when it was not recorded (or the list changed) */
  agreeDisclosure(revision: string): Promise<boolean>
  deleteAccount(): Promise<OnyouDeleteResult>
  /** the estimate for a run over `documents` open documents on the selected tier */
  estimate(documents: number): Promise<OnyouEstimateView | null>
  loadPrices(): Promise<OnyouPriceListView | null>
  checkout(sku: OnyouViewSku): Promise<boolean>
  openPortal(): void
  openPolicy(policy: OnyouBillingPolicy, lang: string): void
  /** the relay's typical credits per task by tier (the picker's cost hints); empty until it answers */
  loadTierCredits(): Promise<Partial<Record<OnyouViewTier, number>>>
  /** typical credits per edit (Auto tier) for the plan lines; 1.4 until the catalog answers */
  /** typical credits per edit from the catalog; null until it answers or when it fails */
  loadCreditsPerEdit(): Promise<number | null>
  /** the Settings view: account, balance and subscription (purchases are on the billing page) */
  loadSettings(): Promise<OnyouSettingsView | null>
}

/**
 * The billing service's display price ("$10", "₩14,900", "9,99 €") as a
 * number: a final comma or dot followed by one or two digits is the decimal
 * mark, every other separator groups thousands.
 */
export function amountOf(price: string): number {
  const digits = price.replace(/[^\d.,]/g, '')
  const decimal = /[.,](\d{1,2})$/.exec(digits)
  const whole = (decimal ? digits.slice(0, decimal.index) : digits).replace(/[.,]/g, '')
  const n = Number(whole + (decimal ? '.' + decimal[1] : ''))
  return Number.isFinite(n) ? n : 0
}

function stoppedView(
  docs: readonly OnyouStoppedDocument[],
  balanceUnits: number | null,
): OnyouStoppedDocView[] {
  return docs.map((doc) => ({
    name: doc.name,
    kind: doc.kind,
    neededUnits: doc.neededUnits,
    state: balanceUnits !== null && balanceUnits >= doc.neededUnits ? 'ready' : 'notStarted',
  }))
}

export function useOnyouAi(): OnyouAiController | null {
  const [state, setState] = useState<OnyouAccountState | null>(null)
  const [receipts, setReceipts] = useState<Record<string, OnyouReceiptView>>({})
  const [stoppedRaw, setStoppedRaw] = useState<Record<string, OnyouStoppedDocument[]>>({})
  const [settings, setSettings] = useState<AiSettings | null>(null)
  const [credited, setCredited] = useState<{ addedUnits: number; noticeId: string } | null>(null)
  const [billingOpen, setBillingOpen] = useState(false)
  const dismissed = useRef(new Set<string>())
  const tiersRef = useRef<{ token: string; value: Promise<OnyouTier[]> } | null>(null)

  useEffect(() => {
    const api = bridge()
    if (!api) return undefined
    let live = true
    const refresh = () => {
      void api
        .state()
        .then((s) => live && setState(s))
        .catch(() => {})
      void api
        .billingState()
        .then((order) => {
          if (!live || order.phase !== 'credited' || dismissed.current.has(order.noticeId)) return
          setCredited({ addedUnits: order.creditedUnits, noticeId: order.noticeId })
        })
        .catch(() => {})
    }
    const readSettings = () =>
      void window.aiOffice
        .aiGetSettings()
        .then((s) => live && setSettings(s))
        .catch(() => {})
    refresh()
    readSettings()
    const offChange = api.onChange(refresh)
    const offSettings = window.aiOffice.onAiSettingsChanged?.(readSettings)
    const offUsage = api.onTurnUsage((usage) => {
      // a turn's total is final once nothing is streaming
      if (usage.active > 0 || usage.requests === 0) return
      setReceipts((prev) => ({ ...prev, [usage.turnId]: onyouReceiptOf(usage) }))
      if (usage.stopped?.length) {
        setStoppedRaw((prev) => ({ ...prev, [usage.turnId]: usage.stopped }))
      }
    })
    return () => {
      live = false
      offChange()
      offSettings?.()
      offUsage()
    }
  }, [])

  const signedIn = state?.signedIn ?? false
  useEffect(() => {
    const api = signedIn ? bridge() : null
    if (!api) return undefined
    let live = true
    void api
      .billingProducts()
      .then((products) => live && setBillingOpen(products.available))
      .catch(() => {})
    return () => {
      live = false
      setBillingOpen(false)
    }
  }, [signedIn])

  const signIn = useCallback((method: OnyouViewSignInMethod, email?: string) => {
    const api = bridge()
    if (!api) return
    void api
      .signIn(method === 'email' ? { method, email: email ?? '' } : { method })
      .catch(() => {})
  }, [])

  if (!ONYOU_AI_ENABLED || !state || !state.available) return null
  const api = bridge()
  if (!api) return null

  /** the relay's tiers, read once per sign-in */
  const catalog = (): Promise<OnyouTier[]> => {
    const token = state.signedIn ? 'in' : 'out'
    if (tiersRef.current?.token !== token) {
      tiersRef.current = { token, value: api.catalog().catch(() => []) }
    }
    return tiersRef.current.value
  }
  const balanceUnits = state.balance?.units ?? null
  const account: OnyouAccountView | null =
    state.signedIn && state.account
      ? { name: '', email: state.account.email, method: state.account.method ?? 'email' }
      : null
  const selectedTier = state.signedIn ? onyouTierOf(settings) : null
  const stopped: Record<string, OnyouStoppedDocView[]> = {}
  for (const [turnId, docs] of Object.entries(stoppedRaw)) {
    stopped[turnId] = stoppedView(docs, balanceUnits)
  }

  return {
    available: state.available,
    signedIn: state.signedIn,
    account,
    balanceUnits,
    freeUnits: state.balance?.freeUnits ?? null,
    freeExpiresAt: state.balance?.freeExpiresAt ?? null,
    device: state.device,
    receipts,
    stopped,
    selectedTier,
    billingOpen,
    creditsAdded: credited,
    dismissCreditsAdded: () => {
      if (credited) dismissed.current.add(credited.noticeId)
      setCredited(null)
    },
    signIn,
    cancelSignIn: () => void api.cancel().catch(() => {}),
    signOut: () => void api.signOut().catch(() => {}),
    pickTier: async (tier) => {
      const current = await window.aiOffice.aiGetSettings()
      await window.aiOffice.setAiSettings(
        withAiModelSelection(current, { provider: 'onyou', model: tier }),
      )
      setSettings(await window.aiOffice.aiGetSettings())
    },
    approveDisclosure: async () => {
      try {
        const notice = await api.disclosure()
        return notice.approved || (await api.approveDisclosure(notice.revision))
      } catch {
        return false
      }
    },
    pendingDisclosure: async () => {
      const notice = await api.disclosure().catch(() => null)
      return notice && !notice.approved && notice.processors.length > 0 ? notice : null
    },
    agreeDisclosure: (revision) => api.approveDisclosure(revision).catch(() => false),
    deleteAccount: () => api.deleteAccount().catch(() => 'error' as const),
    estimate: async (documents) => {
      if (!state.signedIn || balanceUnits === null) return null
      return onyouEstimate(
        await catalog(),
        selectedTier ?? ONYOU_DEFAULT_MODEL,
        documents,
        balanceUnits,
      )
    },
    loadPrices: async () => {
      const products = await api.billingProducts().catch(() => null)
      if (!products?.available || !products.currency) return null
      return {
        currency: products.currency,
        // the relay reports the currency only; the country follows it
        country: products.currency === 'KRW' ? 'KR' : '',
        // every relay price is tax-inclusive (Paddle tax_mode internal), in every currency
        taxIncluded: true,
        items: products.items.map((item) => ({
          sku: item.sku,
          amount: amountOf(item.price),
          units: item.units,
        })),
      }
    },
    checkout: async (sku) => (await api.billingStart(sku).catch(() => 'error')) === 'ok',
    openPortal: () => void api.billingPortal().catch(() => {}),
    openPolicy: (policy, lang) => void api.billingPolicy(policy, lang).catch(() => {}),
    loadTierCredits: async () => {
      if (!state.signedIn) return {}
      const byTier: Partial<Record<OnyouViewTier, number>> = {}
      for (const tier of await catalog()) {
        if (tier.typicalEditCredits > 0) byTier[tier.id] = tier.typicalEditCredits
      }
      return byTier
    },
    loadCreditsPerEdit: async () => {
      const auto = (await catalog().catch(() => [])).find((tier) => tier.id === 'auto')
      return auto && auto.typicalEditCredits > 0 ? auto.typicalEditCredits : null
    },
    loadSettings: async () => {
      if (!state.signedIn || !state.balance) return null
      const [subscription, products] = await Promise.all([
        api.billingSubscription().catch(() => ({ status: 'unknown' as const })),
        api.billingProducts().catch(() => null),
      ])
      const item = (sku: OnyouViewSku) => products?.items.find((i) => i.sku === sku)
      const monthlyUnits = item('monthly')?.units ?? 700 * 10_000
      return {
        account,
        balance: {
          balanceUnits: state.balance.units,
          freeUnits: state.balance.freeUnits,
          freeGrantUnits: ONYOU_FREE_GRANT_UNITS,
          freeExpiresAt: state.balance.freeExpiresAt,
        },
        // the relay has no usage history or purchase list yet (receipts open the billing page)
        usedUnits: 0,
        usedSince: null,
        subscription:
          subscription.status === 'active' || subscription.status === 'canceled'
            ? {
                status: subscription.status,
                plan: subscription.plan,
                price: item(subscription.plan)?.price ?? '',
                date: subscription.nextBillingAt,
                units: item(subscription.plan)?.units ?? monthlyUnits,
              }
            : { status: 'none', planUnits: monthlyUnits },
        purchases: [],
      }
    },
  }
}
