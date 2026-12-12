/**
 * @vitest-environment jsdom
 */
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LANGS } from '@genoffice/i18n'
import type { HomeApi } from '../../src/shared/home-api'
import type { SubscriptionStatus } from '../../src/shared/ai-subscription-api'
import { LocaleProvider } from '../../src/renderer/src/locale'
import { SubscriptionCard } from '../../src/renderer/src/SubscriptionCard'
import { SUBSCRIPTION_STRINGS } from '../../src/renderer/src/strings-subscription'

const actEnvironment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
actEnvironment.IS_REACT_ACT_ENVIRONMENT = true

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

function fakeApi(status: SubscriptionStatus) {
  const api = {
    subscriptionStatus: vi.fn(async () => status),
    connectSubscription: vi.fn(async () => ({ ok: true as const })),
    subscriptionAction: vi.fn(async () => ({ ok: true as const })),
    testSubscription: vi.fn(async () => ({ ok: true as const })),
    openSubscriptionConnect: vi.fn(async () => undefined),
    onSubscriptionEvent: vi.fn(() => () => undefined),
  }
  window.aiOffice = api as unknown as HomeApi
  return api
}

async function render(
  provider: 'codex' | 'antigravity' = 'codex',
  onStatus?: (status: SubscriptionStatus) => void,
) {
  await act(async () => {
    root.render(
      createElement(
        LocaleProvider,
        null,
        createElement(SubscriptionCard, {
          provider,
          label: 'Plan',
          ...(onStatus ? { onStatus } : {}),
        }),
      ),
    )
    await Promise.resolve()
  })
}

const buttons = () => [...host.querySelectorAll('button')].map((b) => b.textContent)

describe('subscription card', () => {
  it('offers Install when the tool is missing', async () => {
    fakeApi({ state: 'missing' })
    await render()
    expect(buttons()).toEqual(['Install', 'Check again'])
    expect(host.textContent).toContain('Codex is not installed')
  })

  it('offers Sign in when signed out, and starts the browser sign-in', async () => {
    const api = fakeApi({ state: 'signed-out' })
    await render('codex')
    expect(host.textContent).toContain('your ChatGPT account')
    await act(async () => {
      host.querySelector('button')!.click()
      await Promise.resolve()
    })
    expect(api.connectSubscription).toHaveBeenCalledWith('codex')
  })

  it('shows the account and offers Test and Sign out when signed in', async () => {
    const api = fakeApi({
      state: 'connected',
      email: 'emma.collins@example.test',
      plan: 'ChatGPT Plus',
    })
    await render()
    expect(host.textContent).toContain('Signed in as emma.collins@example.test · ChatGPT Plus.')
    expect(buttons()).toEqual(['Test', 'Sign out'])
    await act(async () => {
      host.querySelectorAll('button')[1]!.click()
      await Promise.resolve()
    })
    expect(api.subscriptionAction).toHaveBeenCalledWith('codex', 'logout')
  })

  it('shows the running sign-in with Cancel when another card started it', async () => {
    const api = fakeApi({ state: 'signed-out' })
    api.connectSubscription.mockResolvedValueOnce({ ok: false, code: 'busy' } as never)
    await render()
    await act(async () => {
      host.querySelector('button')!.click()
      await Promise.resolve()
    })
    expect(host.textContent).toContain('Finish signing in in your browser')
    expect(buttons()).toEqual(['Cancel'])
  })

  it('speaks of Google Antigravity on the Google AI plan card', async () => {
    fakeApi({ state: 'missing' })
    await render('antigravity')
    expect(host.textContent).toContain('Google Antigravity is not installed')
    expect(buttons()).toEqual(['Install', 'Check again'])
  })

  it('reports a connected Google AI plan with its live models', async () => {
    const status: SubscriptionStatus = {
      state: 'connected',
      plan: 'g1-pro-tier',
      models: ['model-alpha', 'model-beta'],
      defaultModel: 'model-beta',
    }
    fakeApi(status)
    const onStatus = vi.fn()
    await render('antigravity', onStatus)
    await act(async () => {
      await Promise.resolve()
    })
    expect(onStatus).toHaveBeenCalledWith(status)
    expect(host.textContent).toContain('Signed in as g1-pro-tier.')
    expect(buttons()).toEqual(['Test', 'Sign out'])
  })

  it('offers no reopen-the-page button while agy runs its own Google sign-in', async () => {
    let emit: (event: { provider: 'antigravity'; stage: 'browser' }) => void = () => {}
    const api = fakeApi({ state: 'signed-out' })
    api.onSubscriptionEvent.mockImplementation(((handler: typeof emit) => {
      emit = handler
      return () => undefined
    }) as never)
    api.connectSubscription.mockImplementation(() => new Promise(() => undefined) as never)
    await render('antigravity')
    await act(async () => {
      host.querySelector('button')!.click()
      await Promise.resolve()
    })
    await act(async () => {
      emit({ provider: 'antigravity', stage: 'browser' })
      await Promise.resolve()
    })
    expect(buttons()).toEqual(['Cancel'])
  })

  it('has every string in every locale', () => {
    const keys = Object.keys(SUBSCRIPTION_STRINGS.zh).sort()
    for (const lang of LANGS) {
      expect(Object.keys(SUBSCRIPTION_STRINGS[lang]).sort(), lang).toEqual(keys)
      for (const value of Object.values(SUBSCRIPTION_STRINGS[lang])) expect(value).not.toBe('')
    }
  })
})
