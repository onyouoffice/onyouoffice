import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { app, ipcMain, shell } from 'electron'
import {
  onyouBillingPolicyUrl,
  ONYOU_CURRENCIES,
  ONYOU_PRODUCTS,
  type OnyouBillingProducts,
  type OnyouCheckoutResult,
  type OnyouOrderState,
  type OnyouPortalResult,
  type OnyouSku,
  type OnyouSubscription,
} from '@genoffice/ui/onyou-ai'
import type { registerOnyouAiIpc } from './onyou-ai-ipc'

interface PendingOrder {
  ref: string
  startedAt: number
  expiresAt?: number
  sku?: OnyouSku
  url?: string
}

const pollLimit = 10 * 60_000
const checkoutWindow = 7 * 86400_000
const reference = /^[a-f0-9]{64}$/
const checkoutOrigins = ['https://onyouoffice.com', 'https://www.onyouoffice.com']
const portalOrigins = [
  'https://sandbox-customer-portal.paddle.com',
  'https://customer-portal.paddle.com',
]

/**
 * A checkout or portal page the app may open: https on a listed origin, or
 * one of `local` (the development demo's loopback relay, http allowed).
 */
export function trustedBillingUrl(
  raw: unknown,
  origins: readonly string[],
  local: readonly string[] = [],
): string | null {
  if (typeof raw !== 'string') return null
  try {
    const url = new URL(raw)
    return ((url.protocol === 'https:' && origins.includes(url.origin)) ||
      local.includes(url.origin)) &&
      !url.username &&
      !url.password
      ? url.href
      : null
  } catch {
    return null
  }
}

function orderDeadline(order: PendingOrder) {
  return Math.min(
    order.startedAt + pollLimit,
    typeof order.expiresAt === 'number' && Number.isSafeInteger(order.expiresAt)
      ? order.expiresAt
      : order.startedAt + checkoutWindow,
  )
}

export function registerOnyouBilling(
  account: Pick<ReturnType<typeof registerOnyouAiIpc>, 'request' | 'session' | 'announce'>,
  options?: {
    openExternal: (url: string) => Promise<void>
    initialOrder?: PendingOrder
    initialOutcome?: OnyouOrderState
  },
  /** unpackaged demo only: the loopback relay's own origin, which serves its fake checkout */
  localOrigins: readonly string[] = [],
) {
  const origins = [...checkoutOrigins]
  // development only, like ONYOU_AI_RELAY_URL: a packaged app opens the listed origins alone
  const operatorOrigin = app.isPackaged ? undefined : process.env.ONYOU_PADDLE_CHECKOUT_ORIGIN
  if (operatorOrigin) origins.push(operatorOrigin)
  if (!app.isPackaged) origins.push('https://checkout.example.test')
  const openExternal = options?.openExternal ?? ((url: string) => shell.openExternal(url))
  let fixtureOrder = options?.initialOrder
  const last = new Map<string, OnyouOrderState>()
  const initialAccount = options?.initialOutcome && account.session()
  if (initialAccount && options.initialOutcome)
    last.set(initialAccount.accountId, options.initialOutcome)
  const file = () => join(app.getPath('userData'), 'onyou-ai-orders.json')
  let creating: string | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let recheck: Promise<boolean> | undefined
  let backoff = 1000

  function readOrders(): Record<string, PendingOrder> {
    try {
      const data: unknown = JSON.parse(readFileSync(file(), 'utf-8'))
      if (!data || typeof data !== 'object' || Array.isArray(data)) return {}
      return Object.fromEntries(
        Object.entries(data).filter(
          ([, entry]) =>
            entry &&
            typeof entry.ref === 'string' &&
            reference.test(entry.ref) &&
            Number.isSafeInteger(entry.startedAt) &&
            entry.startedAt > 0,
        ),
      )
    } catch {
      return {}
    }
  }

  function saveOrder(accountId: string, order?: PendingOrder) {
    if (options) {
      fixtureOrder = order
      return
    }
    const orders = readOrders()
    if (order)
      Object.defineProperty(orders, accountId, {
        value: order,
        enumerable: true,
        configurable: true,
      })
    else delete orders[accountId]
    const name = file()
    const temp = name + '.' + randomUUID()
    try {
      writeFileSync(temp, JSON.stringify(orders), { flag: 'wx', mode: 0o600 })
      renameSync(temp, name)
    } finally {
      rmSync(temp, { force: true })
    }
  }

  function pendingOrder(id: string): PendingOrder | undefined {
    if (options) return fixtureOrder
    const orders = readOrders()
    return Object.hasOwn(orders, id) ? orders[id] : undefined
  }

  function schedule(immediate = false) {
    clearTimeout(timer)
    timer = undefined
    const session = account.session()
    const pending = session && pendingOrder(session.accountId)
    if (!pending) return
    const remaining = Math.max(0, orderDeadline(pending) - Date.now())
    timer = setTimeout(
      () => {
        timer = undefined
        void check().finally(() => {
          backoff = Math.min(backoff * 2, 30_000)
          schedule()
        })
      },
      immediate ? 0 : remaining === 0 ? backoff : Math.min(backoff, remaining),
    )
    timer.unref()
  }

  async function resolve(cancel = false): Promise<boolean> {
    const session = account.session()
    const pending = session && pendingOrder(session.accountId)
    if (!pending || !session) return false
    let creditedUnits: number | undefined
    let closed = false
    try {
      const path = '/billing/orders/' + pending.ref
      const response = await account.request(
        path + (cancel ? '/cancel' : ''),
        cancel ? { method: 'POST', body: '{}' } : {},
        session.accessToken,
      )
      if (response.status === 404) closed = true
      if (response.ok) {
        const data = await response.json()
        if (
          data.status === 'credited' &&
          Number.isSafeInteger(data.credited_units) &&
          data.credited_units > 0
        ) {
          creditedUnits = data.credited_units
        }
        closed = data.status === 'failed' || (cancel && data.status === 'pending')
      }
    } catch {
      // A transient failure can be retried until the local checkout deadline.
    }
    if (!creditedUnits && !closed && Date.now() < orderDeadline(pending)) return false
    const current = pendingOrder(session.accountId)
    if (current?.ref !== pending.ref || current.startedAt !== pending.startedAt) return !current
    try {
      saveOrder(session.accountId)
    } catch {
      return false
    }
    const noticeId = randomUUID()
    const sku = ONYOU_PRODUCTS.find((sku) => sku === pending.sku)
    last.set(
      session.accountId,
      creditedUnits
        ? { phase: 'credited', ...(sku && { sku }), creditedUnits, noticeId }
        : { phase: cancel ? 'canceled' : 'failed', noticeId },
    )
    account.announce()
    return true
  }

  function check() {
    recheck ??= resolve().finally(() => {
      recheck = undefined
    })
    return recheck
  }

  app.on('browser-window-focus', () => {
    backoff = 1000
    schedule(true)
  })
  schedule(true)
  ipcMain.handle('onyou:billing-state', (): OnyouOrderState => {
    const session = account.session()
    if (!session) return { phase: 'idle' }
    if (creating === session.accountId) return { phase: 'starting' }
    const pending = pendingOrder(session.accountId)
    if (pending) {
      if (!timer && !recheck) schedule(true)
      return {
        phase: 'pending',
        canReopen: !!trustedBillingUrl(pending.url, origins, localOrigins),
      }
    }
    return last.get(session.accountId) ?? { phase: 'idle' }
  })
  ipcMain.handle('onyou:billing-products', async (): Promise<OnyouBillingProducts> => {
    const session = account.session()
    if (!session) return { available: false, items: [] }
    const response = await account.request('/billing/products', {}, session.accessToken)
    if (!response.ok) throw new Error('Top-up prices are unavailable.')
    const data = await response.json()
    if (account.session()?.accessToken !== session.accessToken)
      return { available: false, items: [] }
    const currency = ONYOU_CURRENCIES.find((currency) => currency === data.currency)
    if (data.available !== true || !Array.isArray(data.items))
      return { available: false, currency, items: [] }
    const items = ONYOU_PRODUCTS.flatMap((sku) => {
      const row = data.items.find((item: { sku?: unknown } | null) => item?.sku === sku)
      return row &&
        typeof row.display_price === 'string' &&
        Number.isSafeInteger(row.credit_units) &&
        row.credit_units > 0
        ? [{ sku, price: row.display_price, units: row.credit_units }]
        : []
    })
    return { available: !!currency && items.length === ONYOU_PRODUCTS.length, currency, items }
  })
  ipcMain.handle(
    'onyou:billing-start',
    async (_event, value: unknown): Promise<OnyouCheckoutResult> => {
      const session = account.session()
      const sku = ONYOU_PRODUCTS.find((sku) => sku === value)
      if (!session || !sku) return 'unavailable'
      if (creating || pendingOrder(session.accountId)) return 'pending'
      creating = session.accountId
      last.delete(session.accountId)
      account.announce()
      try {
        const response = await account.request(
          '/billing/intents',
          { method: 'POST', body: JSON.stringify({ sku }) },
          session.accessToken,
        )
        if (response.status === 403) return 'unavailable'
        if (!response.ok) return 'error'
        const data = await response.json()
        if (typeof data.checkout_ref !== 'string' || !reference.test(data.checkout_ref))
          return 'error'
        const url = trustedBillingUrl(data.checkout_url, origins, localOrigins)
        if (!url) return 'error'
        const expiresAt =
          typeof data.expires_at === 'number' && Number.isSafeInteger(data.expires_at * 1000)
            ? data.expires_at * 1000
            : undefined
        saveOrder(session.accountId, {
          ref: data.checkout_ref,
          startedAt: Date.now(),
          expiresAt,
          sku,
          url,
        })
        if (session.accessToken !== account.session()?.accessToken) return 'error'
        backoff = 1000
        schedule()
        return (await openExternal(url).then(
          () => true,
          () => false,
        ))
          ? 'ok'
          : 'pending'
      } catch {
        return 'error'
      } finally {
        creating = null
        account.announce()
      }
    },
  )
  ipcMain.handle('onyou:billing-reopen', async () => {
    const session = account.session()
    if (!session) return false
    const url = trustedBillingUrl(pendingOrder(session.accountId)?.url, origins, localOrigins)
    if (!url) return false
    try {
      await openExternal(url)
      return true
    } catch {
      return false
    }
  })
  ipcMain.handle('onyou:billing-check', async () => {
    await check()
  })
  ipcMain.handle('onyou:billing-cancel', () => resolve(true))
  ipcMain.handle('onyou:billing-subscription', async (): Promise<OnyouSubscription> => {
    const session = account.session()
    if (!session) return { status: 'unknown' }
    try {
      const response = await account.request('/billing/subscription', {}, session.accessToken)
      if (!response.ok) return { status: 'unknown' }
      const data = await response.json()
      if (account.session()?.accessToken !== session.accessToken) return { status: 'unknown' }
      if (data.status === 'none') return { status: 'none' }
      const plan = data.plan
      if (plan !== 'monthly' && plan !== 'annual') return { status: 'unknown' }
      if (data.status === 'canceled') return { status: 'canceled', plan, nextBillingAt: null }
      if (data.status !== 'active') return { status: 'unknown' }
      const nextBillingAt =
        typeof data.next_billed_at === 'string' ? Date.parse(data.next_billed_at) : NaN
      return {
        status: 'active',
        plan,
        nextBillingAt: Number.isFinite(nextBillingAt) ? nextBillingAt : null,
      }
    } catch {
      return { status: 'unknown' }
    }
  })
  ipcMain.handle('onyou:billing-portal', async (): Promise<OnyouPortalResult> => {
    const session = account.session()
    if (!session) return 'error'
    try {
      const response = await account.request('/billing/portal', {}, session.accessToken)
      const data = await response.json()
      if (account.session()?.accessToken !== session.accessToken) return 'error'
      if (response.status === 404 && data?.error?.code === 'no_subscription')
        return 'noSubscription'
      const url = response.ok && trustedBillingUrl(data?.portal_url, portalOrigins, localOrigins)
      if (!url) return 'error'
      await openExternal(url)
      return 'ok'
    } catch {
      return 'error'
    }
  })
  ipcMain.handle('onyou:billing-policy', async (_event, policy: unknown, lang: unknown) => {
    if (policy !== 'terms' && policy !== 'privacy' && policy !== 'refunds') return false
    try {
      await openExternal(onyouBillingPolicyUrl(policy, lang === 'ko' ? 'ko' : 'en'))
      return true
    } catch {
      return false
    }
  })
}
