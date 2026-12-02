/**
 * @vitest-environment jsdom
 */
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defaultAiSettings } from '@genoffice/ai-provider'
import { AiSetupBanner } from '../src/renderer/src/AiSetupBanner'
import { LocaleProvider } from '../src/renderer/src/locale'

const actEnvironment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
actEnvironment.IS_REACT_ACT_ENVIRONMENT = true

let host: HTMLDivElement
let root: Root
let settingsChanged: (() => void) | null = null

function mockApi() {
  const api = {
    getAiSettings: vi.fn(async () => defaultAiSettings()),
    getCodexModels: vi.fn(async () => ({ defaultModel: 'gpt-5', models: ['gpt-5'] })),
    getClaudePlanModels: vi.fn(async () => {
      throw new Error('not signed in')
    }),
    getLocalModels: vi.fn(async () => ({ servers: [] })),
    onAiSettingsChanged: vi.fn((handler: () => void) => {
      settingsChanged = handler
      return () => {
        settingsChanged = null
      }
    }),
  }
  ;(window as { aiOffice?: unknown }).aiOffice = api
  return api
}

const flush = async () => {
  for (let n = 0; n < 6; n++) {
    await act(async () => {
      await Promise.resolve()
    })
  }
}

function render(): void {
  act(() => {
    root.render(
      createElement(
        LocaleProvider,
        { initial: 'en' },
        createElement(AiSetupBanner, { onSetUp: () => {} }),
      ),
    )
  })
}

function button(label: string): HTMLButtonElement {
  const found = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.textContent === label,
  )
  expect(found, label).toBeDefined()
  return found!
}

beforeEach(() => {
  localStorage.clear()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  delete (window as { aiOffice?: unknown }).aiOffice
})

describe('Home AI setup banner', () => {
  it('runs the codex and claude programs only after the button is pressed', async () => {
    const api = mockApi()
    render()
    await flush()
    expect(api.getLocalModels).toHaveBeenCalled()
    expect(api.getCodexModels).not.toHaveBeenCalled()
    expect(api.getClaudePlanModels).not.toHaveBeenCalled()

    // first one quiet line; Connect opens the choices
    expect(host.querySelector('.ai-setup-compact')).toBeTruthy()
    await act(async () => button('Connect').click())
    await act(async () => button('Find my ChatGPT or Claude plan').click())
    await flush()
    expect(api.getCodexModels).toHaveBeenCalledTimes(1)
    expect(api.getClaudePlanModels).toHaveBeenCalledTimes(1)
    expect(button('Use my ChatGPT plan')).toBeTruthy()
  })

  it('looks for nothing once dismissed', async () => {
    const api = mockApi()
    render()
    await flush()
    await act(async () => host.querySelector<HTMLButtonElement>('.ai-setup-dismiss')!.click())
    await flush()
    api.getAiSettings.mockClear()
    api.getLocalModels.mockClear()
    expect(settingsChanged).toBeNull()
    expect(host.textContent).toBe('')

    // a later launch with the banner dismissed does not look either
    act(() => root.unmount())
    root = createRoot(host)
    render()
    await flush()
    expect(api.getAiSettings).not.toHaveBeenCalled()
    expect(api.getLocalModels).not.toHaveBeenCalled()
    expect(api.getCodexModels).not.toHaveBeenCalled()
  })
})
