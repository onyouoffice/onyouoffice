import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import { registerOnyouBilling, trustedBillingUrl } from '../src/main/onyou-billing'

const desktop = vi.hoisted(() => ({
  handlers: new Map<string, (...args: unknown[]) => unknown>(),
  focus: undefined as (() => void) | undefined,
  path: '',
  external: vi.fn(async () => {}),
}))
vi.mock('electron', () => ({
  app: {
    isPackaged: false,
    getPath: () => desktop.path,
    on: (_: string, callback: () => void) => {
      desktop.focus = callback
    },
  },
  ipcMain: {
    handle: (channel: string, handler: (...args: unknown[]) => unknown) =>
      desktop.handlers.set(channel, handler),
  },
  shell: { openExternal: desktop.external },
}))

afterEach(() => {
  vi.useRealTimers()
  if (desktop.path) rmSync(desktop.path, { recursive: true, force: true })
  desktop.path = ''
  desktop.handlers.clear()
  desktop.external.mockClear()
})

it('resumes one pending order on relaunch and reports a delayed credit after focus', async () => {
  vi.useFakeTimers()
  desktop.path = mkdtempSync(join(tmpdir(), 'onyou-billing-test-'))
  const ref = 'a'.repeat(64)
  let credited = false
  const request = vi.fn(async (path: string) => {
    if (path === '/billing/intents')
      return Response.json({
        checkout_ref: ref,
        checkout_url: 'https://onyouoffice.com/sandbox',
      })
    return Response.json(
      credited ? { status: 'credited', credited_units: 6_000_000 } : { status: 'pending' },
    )
  })
  const deps = {
    request,
    session: () => ({ accountId: 'reader', accessToken: 'fixture' }),
    announce: vi.fn(),
  }
  const invoke = (name: string, ...args: unknown[]) =>
    desktop.handlers.get('onyou:billing-' + name)!(null, ...args)
  registerOnyouBilling(deps)
  await invoke('start', 'topup_s')
  expect(desktop.external).toHaveBeenCalledTimes(1)
  expect(readFileSync(join(desktop.path, 'onyou-ai-orders.json'), 'utf-8')).toContain(ref)
  registerOnyouBilling(deps)
  await invoke('start', 'topup_s')
  expect(await invoke('state')).toEqual({ phase: 'pending', canReopen: true })
  expect(await invoke('reopen')).toBe(true)
  expect(desktop.external).toHaveBeenCalledTimes(2)
  expect(request.mock.calls.filter(([path]) => path === '/billing/intents')).toHaveLength(1)
  credited = true
  desktop.focus?.()
  await vi.advanceTimersByTimeAsync(1000)
  expect(await invoke('state')).toMatchObject({
    phase: 'credited',
    sku: 'topup_s',
    creditedUnits: 6_000_000,
  })
})

it('opens the demo relay checkout on its loopback origin and reports the credit', async () => {
  vi.useFakeTimers()
  desktop.path = mkdtempSync(join(tmpdir(), 'onyou-billing-test-'))
  const ref = 'b'.repeat(64)
  const local = 'http://127.0.0.1:8790'
  let credited = false
  const request = vi.fn(async (path: string) =>
    path === '/billing/intents'
      ? Response.json({ checkout_ref: ref, checkout_url: local + '/fake/checkout/' + ref })
      : Response.json(
          credited ? { status: 'credited', credited_units: 6_000_000 } : { status: 'pending' },
        ),
  )
  const deps = {
    request,
    session: () => ({ accountId: 'reader', accessToken: 'fixture' }),
    announce: vi.fn(),
  }
  const invoke = (name: string, ...args: unknown[]) =>
    desktop.handlers.get('onyou:billing-' + name)!(null, ...args)
  registerOnyouBilling(deps, undefined, [local])
  expect(await invoke('start', 'topup_s')).toBe('ok')
  expect(desktop.external).toHaveBeenCalledWith(local + '/fake/checkout/' + ref)
  credited = true
  desktop.focus?.()
  await vi.advanceTimersByTimeAsync(1000)
  expect(await invoke('state')).toMatchObject({ phase: 'credited', creditedUnits: 6_000_000 })
})

it('refuses the demo relay checkout without its loopback origin', async () => {
  desktop.path = mkdtempSync(join(tmpdir(), 'onyou-billing-test-'))
  const request = vi.fn(async () =>
    Response.json({
      checkout_ref: 'c'.repeat(64),
      checkout_url: 'http://127.0.0.1:8790/fake/checkout/x',
    }),
  )
  registerOnyouBilling({
    request,
    session: () => ({ accountId: 'reader', accessToken: 'fixture' }),
    announce: vi.fn(),
  })
  expect(await desktop.handlers.get('onyou:billing-start')!(null, 'topup_s')).toBe('error')
  expect(desktop.external).not.toHaveBeenCalled()
})

it('only opens payment links on the exact trusted HTTPS origin', () => {
  const allowed = ['https://onyouoffice.com']
  expect(trustedBillingUrl('https://onyouoffice.com/pay', allowed)).toBe(
    'https://onyouoffice.com/pay',
  )
  for (const link of [
    'http://onyouoffice.com/pay',
    'https://onyouoffice.com.example.test/pay',
    'https://alias@onyouoffice.com/pay',
    'file:///pay',
  ])
    expect(trustedBillingUrl(link, allowed)).toBeNull()
})

it('opens the development demo relay page only when its loopback origin is passed', () => {
  const local = ['http://127.0.0.1:8790']
  expect(trustedBillingUrl('http://127.0.0.1:8790/fake/checkout/x', [], local)).toBe(
    'http://127.0.0.1:8790/fake/checkout/x',
  )
  expect(trustedBillingUrl('http://127.0.0.1:8790/fake/checkout/x', [])).toBeNull()
  expect(trustedBillingUrl('http://127.0.0.1:9999/x', [], local)).toBeNull()
})

it('reads subscription status without creating a portal session', async () => {
  const url = 'https://customer-portal.paddle.com/view'
  const date = '2026-12-26T10:00:00Z'
  let status = 'active'
  const request = vi.fn(async (path: string) =>
    path === '/billing/subscription'
      ? Response.json({ status, plan: 'annual', next_billed_at: status === 'active' ? date : null })
      : Response.json({ portal_url: url }),
  )
  registerOnyouBilling({
    request,
    session: () => ({ accountId: 'reader', accessToken: 'fixture' }),
    announce: vi.fn(),
  })
  expect(await invoke('subscription')).toEqual({
    status: 'active',
    plan: 'annual',
    nextBillingAt: Date.parse(date),
  })
  expect(request.mock.calls.map(([path]) => path)).toEqual(['/billing/subscription'])
  expect(desktop.external).not.toHaveBeenCalled()
  expect(await invoke('portal')).toBe('ok')
  expect(request).toHaveBeenLastCalledWith('/billing/portal', {}, 'fixture')
  expect(desktop.external).toHaveBeenCalledWith(url)
  status = 'canceled'
  expect(await invoke('subscription')).toEqual({
    status: 'canceled',
    plan: 'annual',
    nextBillingAt: null,
  })
})

const invoke = (name: string, ...args: unknown[]) =>
  desktop.handlers.get('onyou:billing-' + name)!(null, ...args)

it.each([
  { action: 'check', response: 404, age: 0, phase: 'failed' },
  { action: 'cancel', response: 404, age: 0, phase: 'canceled' },
  { action: 'cancel', response: 200, age: 0, phase: 'canceled' },
  { action: 'check', response: 503, age: 10 * 60_000, phase: 'failed' },
  { action: 'cancel', response: 503, age: 7 * 86400_000, phase: 'canceled' },
])(
  'clears a stuck order on $action (HTTP $response, age $age)',
  async ({ action, response, age, phase }) => {
    vi.useFakeTimers()
    desktop.path = mkdtempSync(join(tmpdir(), 'onyou-billing-test-'))
    const file = join(desktop.path, 'onyou-ai-orders.json')
    writeFileSync(
      file,
      JSON.stringify({ reader: { ref: 'a'.repeat(64), startedAt: Date.now() - age } }),
    )
    registerOnyouBilling({
      request: async (path) =>
        path === '/billing/intents'
          ? Response.json({
              checkout_ref: 'b'.repeat(64),
              checkout_url: 'https://onyouoffice.com/pay',
            })
          : Response.json({ status: 'pending' }, { status: response }),
      session: () => ({ accountId: 'reader', accessToken: 'fixture' }),
      announce: vi.fn(),
    })
    const result = await invoke(action)
    if (action === 'cancel') expect(result).toBe(true)
    expect(await invoke('state')).toMatchObject({ phase })
    expect(JSON.parse(readFileSync(file, 'utf-8'))).toEqual({})
    expect(await invoke('start', 'topup_s')).toBe('ok')
  },
)

it('ends automatic polling after ten minutes even when the relay still reports pending', async () => {
  vi.useFakeTimers()
  desktop.path = mkdtempSync(join(tmpdir(), 'onyou-billing-test-'))
  registerOnyouBilling({
    request: async (path) =>
      path === '/billing/intents'
        ? Response.json({
            checkout_ref: 'a'.repeat(64),
            checkout_url: 'https://onyouoffice.com/pay',
          })
        : Response.json({ status: 'pending' }),
    session: () => ({ accountId: 'reader', accessToken: 'fixture' }),
    announce: vi.fn(),
  })
  await invoke('start', 'monthly')
  await vi.advanceTimersByTimeAsync(10 * 60_000)
  expect(await invoke('state')).toMatchObject({ phase: 'failed' })
})

it('resumes a persisted order discovered after sign-in without a window focus event', async () => {
  vi.useFakeTimers()
  desktop.path = mkdtempSync(join(tmpdir(), 'onyou-billing-test-'))
  writeFileSync(
    join(desktop.path, 'onyou-ai-orders.json'),
    JSON.stringify({ reader: { ref: 'a'.repeat(64), startedAt: Date.now() - 11 * 60_000 } }),
  )
  let signedIn = false
  registerOnyouBilling({
    request: async () => Response.json({}, { status: 503 }),
    session: () => (signedIn ? { accountId: 'reader', accessToken: 'fixture' } : null),
    announce: vi.fn(),
  })
  expect(await invoke('state')).toEqual({ phase: 'idle' })
  signedIn = true
  expect(await invoke('state')).toMatchObject({ phase: 'pending' })
  await vi.advanceTimersByTimeAsync(0)
  expect(await invoke('state')).toMatchObject({ phase: 'failed' })
})

it('retains the account currency when purchases are closed', async () => {
  registerOnyouBilling({
    request: async () => Response.json({ available: false, currency: 'EUR', items: [] }),
    session: () => ({ accountId: 'reader', accessToken: 'fixture' }),
    announce: vi.fn(),
  })
  expect(await invoke('products')).toEqual({ available: false, currency: 'EUR', items: [] })
})

it.each([
  ['terms', 'ko', 'https://onyouoffice.com/ko/terms/'],
  ['privacy', 'ko', 'https://onyouoffice.com/ko/privacy/'],
  ['refunds', 'en', 'https://onyouoffice.com/en/refunds/'],
  ['refunds', 'ja', 'https://onyouoffice.com/en/refunds/'],
])('opens the localized %s policy for %s', async (policy, lang, url) => {
  registerOnyouBilling({ request: vi.fn(), session: () => null, announce: vi.fn() })
  expect(await invoke('policy', policy, lang)).toBe(true)
  expect(desktop.external).toHaveBeenCalledWith(url)
})

it('can still verify an older pending order without reopening an unknown URL', async () => {
  desktop.path = mkdtempSync(join(tmpdir(), 'onyou-billing-test-'))
  const ref = 'b'.repeat(64)
  writeFileSync(
    join(desktop.path, 'onyou-ai-orders.json'),
    JSON.stringify({ reader: { ref, startedAt: Date.now() } }),
  )
  const request = vi.fn(async () => Response.json({ status: 'credited', credited_units: 6000000 }))
  registerOnyouBilling({
    request,
    session: () => ({ accountId: 'reader', accessToken: 'fixture' }),
    announce: vi.fn(),
  })
  const invoke = (name: string) => desktop.handlers.get('onyou:billing-' + name)!(null)
  expect(await invoke('state')).toEqual({ phase: 'pending', canReopen: false })
  expect(await invoke('reopen')).toBe(false)
  expect(desktop.external).not.toHaveBeenCalled()
  await invoke('check')
  expect(await invoke('state')).toMatchObject({ phase: 'credited', creditedUnits: 6000000 })
  expect(request).toHaveBeenCalledWith('/billing/orders/' + ref, {}, 'fixture')
})
