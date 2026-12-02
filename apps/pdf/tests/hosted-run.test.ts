// The shell chat's ask_document_ai reaches a PDF through its (hidden) AI panel:
// the panel takes the queued instruction, runs it through its own loop and
// reports how that run ended. Nobody sits at the hidden panel to confirm a
// file operation that rewrites the PDF, so such a tool is refused, not left
// waiting on a card.
import { act, createElement, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { AiPanel } from '../src/renderer/ai/AiPanel'
import type { PdfAppDeps } from '../src/renderer/ai/tools'

type Chunk = {
  requestId: string
  type: string
  text?: string
  error?: string
  toolCall?: { id: string; name: string; input: Record<string, unknown> }
}

const roots: Array<{ root: Root; container: HTMLElement }> = []

function mount(element: ReactElement): HTMLElement {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => root.render(element))
  roots.push({ root, container })
  return container
}

/** the gate waits a moment after taking a request before it starts */
const settle = (ms = 900): Promise<void> =>
  act(async () => {
    await new Promise((r) => setTimeout(r, ms))
  })

function installApi(replies: Array<(requestId: string, emit: (c: Chunk) => void) => void>) {
  let listener: ((c: Chunk) => void) | null = null
  const queue = [{ requestId: 'hr-1', instruction: 'Make every page A4' }]
  const api = {
    getAiSettings: vi.fn(async () => ({})),
    gskStatus: vi.fn(async () => ({ loggedIn: false })),
    onAiStream: (l: (c: Chunk) => void) => {
      listener = l
      return () => {
        listener = null
      }
    },
    aiStream: vi.fn(async (request: { requestId: string }) => {
      const reply = replies.shift()
      reply?.(request.requestId, (c) => listener?.(c))
    }),
    aiStreamCancel: vi.fn(async () => {}),
    takeHostedRun: vi.fn(async () => queue.shift() ?? null),
    onHostedRunAvailable: () => () => {},
    onHostedRunCancel: () => () => {},
    reportHostedRun: vi.fn(),
  }
  Object.defineProperty(window, 'pdfApi', { configurable: true, value: api })
  Object.defineProperty(window, 'projectApi', { configurable: true, value: undefined })
  return api
}

function makeDeps(overrides: Partial<PdfAppDeps>): PdfAppDeps {
  const base: Partial<PdfAppDeps> = {
    doc: () => null,
    fileName: () => 'contract.pdf',
    pageCount: () => 2,
    currentPage: () => 1,
    readOnly: () => false,
    selection: () => ({ page: 1, lastPage: 1, text: 'selected on screen' }),
    pageOrder: () => [0, 1],
    metadata: () => ({}),
    ...overrides,
  }
  // tools this test never reaches answer null
  return new Proxy(base, {
    get: (target, key: string) => target[key as keyof PdfAppDeps] ?? (() => null),
  }) as PdfAppDeps
}

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  Element.prototype.scrollTo ??= () => {}
})

afterEach(() => {
  for (const { root, container } of roots.splice(0)) {
    act(() => root.unmount())
    container.remove()
  }
  vi.restoreAllMocks()
})

describe('PDF AiPanel: hosted runs', () => {
  it('refuses a file operation that needs confirming and reports the reply', async () => {
    const setPageSize = vi.fn()
    const api = installApi([
      (requestId, emit) => {
        emit({
          requestId,
          type: 'tool-call',
          toolCall: { id: 'c1', name: 'set_page_size', input: { width: 595, height: 842 } },
        })
        emit({ requestId, type: 'done' })
      },
      (requestId, emit) => {
        emit({ requestId, type: 'delta', text: 'That needs the PDF editor.' })
        emit({ requestId, type: 'done' })
      },
    ])
    const container = mount(
      createElement(AiPanel, {
        api: makeDeps({ setPageSize }),
        onCollapse: () => {},
      }),
    )
    await settle()
    expect(api.aiStream).toHaveBeenCalledTimes(2)
    expect(setPageSize).not.toHaveBeenCalled()
    expect(container.querySelector('.ai-confirm-card')).toBeNull()
    // the model was told why, in the tool result of its second request
    expect(JSON.stringify(api.aiStream.mock.calls[1])).toContain('confirm it in the PDF editor')
    // the chat's request is about the whole PDF, not what is selected on screen
    expect(JSON.stringify(api.aiStream.mock.calls[0])).not.toContain('selected on screen')
    expect(api.reportHostedRun).toHaveBeenCalledWith(
      expect.objectContaining({
        requestId: 'hr-1',
        ok: true,
        changes: 0,
        summary: 'That needs the PDF editor.',
      }),
    )
  })

  it('takes nothing before a PDF is open', async () => {
    const api = installApi([])
    mount(createElement(AiPanel, { api: makeDeps({}), hostedReady: false, onCollapse: () => {} }))
    await settle(50)
    expect(api.takeHostedRun).not.toHaveBeenCalled()
  })
})
