// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { defaultAiSettings } from '@genoffice/ai-provider'
import { KbAskPanel } from '../src/renderer/src/KbAskPanel'
import { LocaleProvider } from '../src/renderer/src/locale'

/** An edited question that meets Onyou's consent card, and the user cancels it */

let root: Root
let container: HTMLDivElement
const appended = vi.fn(async () => undefined)

/** a bridge that answers what is given and does nothing for the rest */
const bridge = (known: Record<string, unknown>) =>
  new Proxy(known, {
    get: (target, key: string) =>
      key in target ? target[key] : key.startsWith('on') ? () => () => {} : async () => undefined,
  })

beforeEach(async () => {
  HTMLElement.prototype.scrollTo = vi.fn()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  appended.mockClear()
  const settings = { ...defaultAiSettings(), provider: 'onyou' }
  const turn = (id: string, parentId: string | null, role: string, text: string, seq: number) => ({
    projectId: 'default',
    chatId: 'kb-ask',
    id,
    parentId,
    role,
    text,
    seq,
    ts: '2026-12-01T09:00:00.000Z',
  })
  Object.assign(window, {
    aiOffice: bridge({
      kbList: async () => [],
      skillsList: async () => [],
      statPaths: async () => [],
      aiGetSettings: async () => settings,
    }),
    aiOfficeTabs: bridge({ list: async () => [] }),
    projectApi: bridge({
      resolveChat: async () => ({ projectId: 'default', chatId: 'kb-ask' }),
      listChats: async () => [],
      getChatState: async () => ({}),
      loadChat: async () => [
        turn('q1', null, 'user', 'first question', 0),
        turn('a1', 'q1', 'assistant', 'first answer', 1),
        turn('q2', 'a1', 'user', 'second question', 2),
        turn('a2', 'q2', 'assistant', 'second answer', 3),
      ],
      appendChat: appended,
    }),
    onyouAi: bridge({
      state: async () => ({
        available: true,
        signedIn: true,
        account: { email: 'a@example.com', method: 'email' },
        balance: null,
        device: { phase: 'idle' },
      }),
      billingState: async () => ({ phase: 'idle' }),
      billingProducts: async () => ({ available: false }),
      catalog: async () => [],
      disclosure: async () => ({
        approved: false,
        revision: 'r1',
        processors: [{ name: 'Example Cloud', region: 'US' }],
      }),
    }),
  })
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => {
    root.render(
      createElement(LocaleProvider, {
        initial: 'en',
        children: createElement(KbAskPanel, {
          onOpenPath: () => {},
          onGoToRecents: () => {},
          onOpenModelSettings: () => {},
        }),
      }),
    )
  })
  await settle()
})
afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.unstubAllGlobals()
  for (const key of ['aiOffice', 'aiOfficeTabs', 'projectApi', 'onyouAi'])
    delete (window as unknown as Record<string, unknown>)[key]
})

const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 20))))
const box = () => container.querySelector<HTMLTextAreaElement>('.kb-ask-edit-input')
const composer = () =>
  [...container.querySelectorAll('textarea')].find((el) => !el.matches('.kb-ask-edit-input'))!
const card = () => container.querySelector('.oy-choose')
async function click(el: Element | null | undefined) {
  expect(el).toBeTruthy()
  await act(async () => (el as HTMLElement).click())
  await settle()
}
async function type(el: HTMLTextAreaElement, text: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(el, text)
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
const editButtons = () => [...container.querySelectorAll('.kb-ask-edit-btn')]
const cancel = () =>
  click([...card()!.querySelectorAll('button')].find((b) => b.textContent === 'Cancel'))
/** edit the second question and send it, which brings up the card */
async function sendEdit() {
  await click(editButtons().at(-1))
  await type(box()!, 'second question, reworded')
  await click(container.querySelector('.kb-ask-edit-send'))
  expect(card()).not.toBeNull()
  expect(box()).toBeNull()
}

describe('cancelling the consent card of an edited question', () => {
  it('opens the edit again with the text, the draft and the thread as they were', async () => {
    await type(composer(), 'a draft of mine')
    await sendEdit()
    await cancel()
    expect(card()).toBeNull()
    expect(box()?.value).toBe('second question, reworded')
    expect(composer().value).toBe('a draft of mine')
    expect(container.textContent).toContain('second answer')
    expect(appended).not.toHaveBeenCalled()
  })

  it('puts the text ahead of the draft when another edit is open by then', async () => {
    await type(composer(), 'a draft of mine')
    await sendEdit()
    await click(editButtons()[0])
    await type(box()!, 'first question, reworded')
    await cancel()
    expect(box()?.value).toBe('first question, reworded')
    expect(composer().value).toMatch(/^second question, reworded\s+a draft of mine$/)
    expect(appended).not.toHaveBeenCalled()
  })
})
