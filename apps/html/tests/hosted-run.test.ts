// The shell chat's ask_document_ai reaches a web page through its (hidden) AI
// panel: the panel takes the queued instruction, runs it through its own loop
// and reports how that run ended. Nobody sits at the hidden panel, so a
// questionnaire card the model asks for is skipped instead of waiting.
import { act, createElement, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { AiPanel, type HtmlAiDeps } from '../src/renderer/ai/AiPanel'
import { buildParseMap } from '../src/renderer/document/parse-map'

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
  const queue = [{ requestId: 'hr-1', instruction: 'Make a landing page for a bakery' }]
  const api = {
    getAiSettings: vi.fn(async () => ({})),
    aiGskStatus: vi.fn(async () => ({ loggedIn: false })),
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
  Object.defineProperty(window, 'htmlApi', { configurable: true, value: api })
  Object.defineProperty(window, 'projectApi', { configurable: true, value: undefined })
  return api
}

function makeDeps(): HtmlAiDeps {
  const text = '<!doctype html><html><body><h1>Hi</h1></body></html>'
  const map = buildParseMap(text, 1)
  return {
    access: {
      getText: () => text,
      getVersion: () => 1,
      getMap: () => map,
      getLastManualVersion: () => 0,
      getFilePath: () => null,
      getSelectedSid: () => null,
      applyOps: () => ({ ok: true, ranges: [] }),
      replaceAll: () => {},
    },
    getSnapshot: () => ({ text }),
    onDocChange: () => () => {},
    restoreSnapshot: () => {},
    onPrompt: () => {},
    onRunDone: () => {},
    clearHighlights: () => {},
    navigateTo: () => {},
    onBriefConfirmed: () => {},
    previewDraft: () => {},
  }
}

const panel = (props: Partial<Parameters<typeof AiPanel>[0]> = {}) =>
  createElement(AiPanel, {
    deps: makeDeps(),
    filePath: null,
    editQueue: [],
    onQueueEditInstruction: () => {},
    onQueueRemove: () => {},
    onQueueClear: () => {},
    onQueueFocus: () => {},
    onQueueConsume: () => {},
    onCollapse: () => {},
    ...props,
  })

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

describe('HTML AiPanel: hosted runs', () => {
  it('skips the questionnaire card and reports the reply', async () => {
    const api = installApi([
      (requestId, emit) => {
        emit({
          requestId,
          type: 'tool-call',
          toolCall: {
            id: 'c1',
            name: 'ask_clarification',
            input: { questions: [{ label: 'Style?', options: ['Warm', 'Bold'] }] },
          },
        })
        emit({ requestId, type: 'done' })
      },
      (requestId, emit) => {
        emit({ requestId, type: 'delta', text: 'Picked a warm style.' })
        emit({ requestId, type: 'done' })
      },
    ])
    const container = mount(panel())
    await settle()
    expect(api.aiStream).toHaveBeenCalledTimes(2)
    // the card was never shown: the run went on to the reply by itself
    expect(container.textContent).not.toContain('Style?')
    expect(api.reportHostedRun).toHaveBeenCalledWith(
      expect.objectContaining({ requestId: 'hr-1', ok: true, summary: 'Picked a warm style.' }),
    )
  })

  it('pauses autosave before a write and releases the hold for an invalid plan', async () => {
    const release = vi.fn()
    const onWriting = vi.fn(() => release)
    const write = (requestId: string, emit: (c: Chunk) => void) => {
      emit({
        requestId,
        type: 'tool-call',
        toolCall: { id: 'write', name: 'write_document', input: { plan: '' } },
      })
      emit({ requestId, type: 'done' })
    }
    const done = (requestId: string, emit: (c: Chunk) => void) => {
      emit({ requestId, type: 'delta', text: 'No changes.' })
      emit({ requestId, type: 'done' })
    }
    const onPrompt = vi.fn()
    installApi([write, done])
    mount(panel({ deps: { ...makeDeps(), onPrompt, onWriting } }))
    await settle()
    expect(onPrompt).not.toHaveBeenCalled()
    expect(onWriting).toHaveBeenCalledOnce()
    expect(release).toHaveBeenCalledOnce()
  })

  it('takes nothing before the page is loaded', async () => {
    const api = installApi([])
    mount(panel({ hostedReady: false }))
    await settle(50)
    expect(api.takeHostedRun).not.toHaveBeenCalled()
  })
})
