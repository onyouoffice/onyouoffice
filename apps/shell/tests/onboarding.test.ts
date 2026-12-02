/**
 * @vitest-environment jsdom
 */
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { COMPANION_ENABLED } from '@genoffice/ui/features'
import { defaultAiSettings } from '@genoffice/ai-provider'
import { Onboarding } from '../src/renderer/src/Onboarding'
import { applyFirstRunChoice } from '../src/renderer/src/first-run-ai'
import { LocaleProvider } from '../src/renderer/src/locale'

const actEnvironment = globalThis as typeof globalThis & {
  IS_REACT_ACT_ENVIRONMENT?: boolean
}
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

function renderOnboarding(onDone: () => Promise<boolean>): void {
  act(() => {
    root.render(
      createElement(LocaleProvider, { initial: 'en' }, createElement(Onboarding, { onDone })),
    )
  })
}

async function click(selector: string): Promise<void> {
  const button = host.querySelector<HTMLButtonElement>(selector)
  expect(button).not.toBeNull()
  await act(async () => {
    button!.click()
    await Promise.resolve()
  })
}

describe('analytics consent in onboarding', () => {
  it('omits upstream analytics, credits and account promotions', () => {
    renderOnboarding(vi.fn(async () => true))
    expect(host.querySelector('[role="switch"]')).toBeNull()
    expect(host.textContent).not.toMatch(/Genspark|GenTeam|usage statistics/i)
  })

  it('lets Skip and Escape finish without changing analytics', async () => {
    const onDone = vi.fn(async () => true)
    renderOnboarding(onDone)

    await click('.onb-skip')
    expect(onDone).toHaveBeenLastCalledWith()

    onDone.mockClear()
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      await Promise.resolve()
    })
    expect(onDone).toHaveBeenLastCalledWith()
  })

  it('finishes the final slide without an analytics choice', async () => {
    const onDone = vi.fn(async () => true)
    renderOnboarding(onDone)

    // the companion step sits between the first and the last slide when companions are on
    const steps = COMPANION_ENABLED ? 3 : 2
    for (let i = 1; i < steps; i++) await click('.onb-next')
    expect(onDone).not.toHaveBeenCalled()
    await click('.onb-next')
    expect(onDone).toHaveBeenCalledWith()
  })
})

describe.skipIf(COMPANION_ENABLED)('onboarding without companions', () => {
  it('has no companion step and goes from the first slide to the last', async () => {
    renderOnboarding(vi.fn(async () => true))
    expect(host.querySelector('.onb-slide-companion')).toBeNull()
    expect(host.querySelectorAll('.onb-slide')).toHaveLength(2)
    await click('.onb-next')
    expect(host.querySelector('.onb-slide.active')?.textContent).not.toContain(
      'Pick your companion',
    )
  })
})

describe.skipIf(!COMPANION_ENABLED)('companion step in onboarding', () => {
  afterEach(() => {
    delete (window as { aiOffice?: unknown }).aiOffice
  })

  it('is the second slide, defaults to Paige and saves a pick', async () => {
    const setAiPanelPrefs = vi.fn(async (patch: { companion?: unknown }) => ({
      companion: patch.companion,
    }))
    ;(window as { aiOffice?: unknown }).aiOffice = {
      getAiPanelPrefs: vi.fn(async () => ({})),
      setAiPanelPrefs,
    }
    renderOnboarding(vi.fn(async () => true))
    await act(async () => {
      await Promise.resolve()
    })
    await click('.onb-next')
    const active = host.querySelector('.onb-slide.active')
    expect(active?.classList.contains('onb-slide-companion')).toBe(true)
    expect(active?.textContent).toContain('Pick your companion')
    const pressed = active?.querySelector('.companion-choice[aria-pressed="true"]')
    expect(pressed?.textContent).toContain('Paige')

    const choices = active?.querySelectorAll<HTMLButtonElement>('.companion-choice')
    await act(async () => {
      choices![1].click()
      await Promise.resolve()
    })
    expect(setAiPanelPrefs).toHaveBeenLastCalledWith({
      companion: { id: 'blink', name: '', motion: 'animated' },
    })
  })

  it('arrow keys in the name field do not change slides', async () => {
    renderOnboarding(vi.fn(async () => true))
    await click('.onb-next')
    const input = host.querySelector<HTMLInputElement>('.onb-slide.active input')
    expect(input).not.toBeNull()
    await act(async () => {
      input!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
      await Promise.resolve()
    })
    expect(host.querySelector('.onb-slide.active')?.classList.contains('onb-slide-companion')).toBe(
      true,
    )
  })
})

describe.skipIf(COMPANION_ENABLED)('first-run setup on the last step', () => {
  const fresh = defaultAiSettings()
  const flush = async () => {
    for (let n = 0; n < 6; n++) {
      await act(async () => {
        await Promise.resolve()
      })
    }
  }

  function mockApi(over: Record<string, unknown> = {}) {
    const api = {
      getAiSettings: vi.fn(async () => fresh),
      getCodexModels: vi.fn(async () => ({ defaultModel: 'gpt-5', models: ['gpt-5'] })),
      getClaudePlanModels: vi.fn(async () => {
        throw new Error('not signed in')
      }),
      getLocalModels: vi.fn(async () => ({
        servers: [
          { kind: 'ollama', running: true, baseUrl: 'http://127.0.0.1:11434/v1', models: ['m'] },
        ],
      })),
      setAiSettings: vi.fn(async () => undefined),
      getCrashReports: vi.fn(async () => ({ available: true, enabled: false })),
      setCrashReportsEnabled: vi.fn(async () => true),
      openAiModelSettings: vi.fn(async () => undefined),
      ...over,
    }
    ;(window as { aiOffice?: unknown }).aiOffice = api
    return api
  }

  afterEach(() => {
    delete (window as { aiOffice?: unknown }).aiOffice
  })

  it('offers only what was found and finishes in one click', async () => {
    const api = mockApi()
    const onDone = vi.fn(async () => true)
    renderOnboarding(onDone)
    await flush()
    await click('.onb-next')
    const labels = () =>
      [...host.querySelectorAll('.onb-slide.active .onb-choice')].map((b) => b.textContent)
    // the local app is found on its own; the codex and claude programs wait for the button
    expect(labels()).toEqual([
      'Use Ollama on this computer',
      'Use free models (OpenRouter)',
      'Find my ChatGPT or Claude plan',
      'Set up later',
    ])
    expect(api.getCodexModels).not.toHaveBeenCalled()
    expect(api.getClaudePlanModels).not.toHaveBeenCalled()

    const find = [...host.querySelectorAll<HTMLButtonElement>('.onb-slide.active .onb-choice')][2]!
    await act(async () => find.click())
    await flush()
    expect(api.getCodexModels).toHaveBeenCalledTimes(1)
    expect(api.getClaudePlanModels).toHaveBeenCalledTimes(1)
    expect(labels()).toEqual([
      'Use ChatGPT plan',
      'Use Ollama on this computer',
      'Use free models (OpenRouter)',
      'Set up later',
    ])
    expect(host.textContent).not.toContain('Use Claude plan')

    await click('.onb-slide.active .onb-choice-primary')
    await flush()
    expect(api.setAiSettings).toHaveBeenCalledTimes(1)
    expect((api.setAiSettings.mock.calls[0] as unknown[])[0]).toMatchObject({ provider: 'codex' })
    expect(onDone).toHaveBeenCalledWith()
    // no consent given: crash reports stay off
    expect(api.setCrashReportsEnabled).not.toHaveBeenCalled()
  })

  it('signs in for the free models and finishes, or stays on a cancel', async () => {
    let settle: (result: { ok: boolean; code?: string }) => void = () => {}
    const api = mockApi({
      signInWithOpenRouter: vi.fn(
        () => new Promise<{ ok: boolean; code?: string }>((resolve) => (settle = resolve)),
      ),
      cancelOpenRouterSignIn: vi.fn(async () => undefined),
    })
    const onDone = vi.fn(async () => true)
    renderOnboarding(onDone)
    await flush()
    await click('.onb-next')
    const freeButton = () =>
      [...host.querySelectorAll<HTMLButtonElement>('.onb-slide.active .onb-choice')].find(
        (b) => b.textContent === 'Use free models (OpenRouter)',
      )
    await act(async () => freeButton()!.click())
    expect(api.signInWithOpenRouter).toHaveBeenCalledWith({ useFree: true })
    // waiting: the step offers Cancel and the footer is locked
    expect(host.textContent).toContain('Cancel')
    expect(host.querySelector<HTMLButtonElement>('.onb-next')!.disabled).toBe(true)
    await act(async () => settle({ ok: false, code: 'cancelled' }))
    await flush()
    expect(onDone).not.toHaveBeenCalled()
    expect(freeButton()).toBeTruthy()

    await act(async () => freeButton()!.click())
    await act(async () => settle({ ok: true }))
    await flush()
    // the sign-in already saved the settings; onboarding only closes
    expect(api.setAiSettings).not.toHaveBeenCalled()
    expect(onDone).toHaveBeenCalledWith()
  })

  it('opens Settings from the link after finishing', async () => {
    const api = mockApi()
    const onDone = vi.fn(async () => true)
    renderOnboarding(onDone)
    await flush()
    await click('.onb-next')
    await click('.onb-slide.active .onb-setup-link')
    await flush()
    expect(onDone).toHaveBeenCalled()
    expect(api.openAiModelSettings).toHaveBeenCalled()
    expect(api.setAiSettings).not.toHaveBeenCalled()
  })

  it('shows no setup when a model already works', async () => {
    const usable = applyFirstRunChoice(fresh, {
      kind: 'plan',
      plan: { provider: 'codex', model: 'gpt-5' },
    })
    mockApi({ getAiSettings: vi.fn(async () => usable) })
    renderOnboarding(vi.fn(async () => true))
    await flush()
    await click('.onb-next')
    expect(host.querySelector('.onb-setup')).toBeNull()
  })

  it('turns crash reports on only when the box is ticked', async () => {
    const api = mockApi()
    renderOnboarding(vi.fn(async () => true))
    await flush()
    await click('.onb-next')
    const box = host.querySelector<HTMLInputElement>('.onb-crash input[type="checkbox"]')
    expect(box).not.toBeNull()
    expect(box!.checked).toBe(false)
    await act(async () => {
      box!.click()
      await Promise.resolve()
    })
    await click('.onb-next')
    await flush()
    expect(api.setCrashReportsEnabled).toHaveBeenCalledWith(true)
  })

  it('hides the crash box in builds without reporting', async () => {
    mockApi({ getCrashReports: vi.fn(async () => ({ available: false, enabled: false })) })
    renderOnboarding(vi.fn(async () => true))
    await flush()
    expect(host.querySelector('.onb-crash')).toBeNull()
  })
})
