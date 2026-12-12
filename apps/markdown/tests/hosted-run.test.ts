// The shell chat's ask_document_ai reaches a Markdown note through its (hidden)
// AI panel: the panel takes the queued instruction, runs it through its own
// loop and reports how that run ended, by request id.
import { act, createElement, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('@tiptap/react', async () => {
  const react = await import('react')
  return {
    NodeViewWrapper: ({
      children,
      className,
    }: {
      children: import('react').ReactNode
      className?: string
    }) => react.createElement('div', { className }, children),
    NodeViewContent: () => react.createElement('code'),
  }
})

import { AiPanel, type MarkdownAiDeps } from '../src/renderer/ai/AiPanel'

type Chunk = {
  toolCall?: { id: string; name: string; input: Record<string, unknown> }
  requestId: string
  type: string
  text?: string
  error?: string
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
const settle = (ms = 800): Promise<void> =>
  act(async () => {
    await new Promise((r) => setTimeout(r, ms))
  })

function installApi(reply: (requestId: string, emit: (c: Chunk) => void) => void) {
  let listener: ((c: Chunk) => void) | null = null
  const queue = [{ requestId: 'hr-1', instruction: 'Add a packing list' }]
  const available = new Set<() => void>()
  const api = {
    getAiSettings: vi.fn(async () => ({})),
    onAiStream: (l: (c: Chunk) => void) => {
      listener = l
      return () => {
        listener = null
      }
    },
    aiStream: vi.fn(async (request: { requestId: string }) => {
      reply(request.requestId, (c) => listener?.(c))
    }),
    aiStreamCancel: vi.fn(async () => {}),
    takeHostedRun: vi.fn(async () => queue.shift() ?? null),
    onHostedRunAvailable: (handler: () => void) => {
      available.add(handler)
      return () => available.delete(handler)
    },
    onHostedRunCancel: () => () => {},
    reportHostedRun: vi.fn(),
  }
  Object.defineProperty(window, 'markdownApi', { configurable: true, value: api })
  Object.defineProperty(window, 'projectApi', { configurable: true, value: undefined })
  return api
}

const deps: MarkdownAiDeps = {
  getEditor: () => null,
  getSnapshot: () => '',
  restoreSnapshot: () => {},
  onRunDone: () => {},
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

describe('Markdown AiPanel: hosted runs', () => {
  it('runs the chat instruction through its own loop and reports the reply', async () => {
    const api = installApi((requestId, emit) => {
      emit({ requestId, type: 'delta', text: 'Added the list.' })
      emit({ requestId, type: 'done' })
    })
    mount(createElement(AiPanel, { deps, filePath: null, onCollapse: () => {} }))
    await settle()
    expect(api.takeHostedRun).toHaveBeenCalled()
    expect(api.aiStream).toHaveBeenCalledTimes(1)
    expect(api.reportHostedRun).toHaveBeenCalledWith(
      expect.objectContaining({ requestId: 'hr-1', ok: true, summary: 'Added the list.' }),
    )
  })

  it('reports a failed run as failed', async () => {
    const api = installApi((requestId, emit) => {
      emit({ requestId, type: 'error', error: 'HTTP 500' })
    })
    mount(createElement(AiPanel, { deps, filePath: null, onCollapse: () => {} }))
    await settle()
    expect(api.reportHostedRun).toHaveBeenCalledWith(
      expect.objectContaining({ requestId: 'hr-1', ok: false }),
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
    let first = true
    installApi((id, emit) => {
      const fn = first ? write : done
      first = false
      fn(id, emit)
    })
    mount(
      createElement(AiPanel, {
        deps: { ...deps, onWriting },
        filePath: null,
        onCollapse: () => {},
      }),
    )
    await settle()
    expect(onWriting).toHaveBeenCalledOnce()
    expect(release).toHaveBeenCalledOnce()
  })

  it('takes nothing before the note is loaded', async () => {
    const api = installApi(() => {})
    mount(
      createElement(AiPanel, { deps, filePath: null, hostedReady: false, onCollapse: () => {} }),
    )
    await settle(50)
    expect(api.takeHostedRun).not.toHaveBeenCalled()
  })
})
