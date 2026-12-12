// The chat column's direct route, through the real slides panel (the loop
// itself mocked): each shell conversation's direct messages run in their own
// memory, progress reaches the shell, the hand-back tool is offered only to a
// direct run, a direct turn is not stored in the deck's chat, and a stop while
// the request is still being prepared keeps it from running at all.
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { HostedRunOutcome, HostedRunProgressMessage, HostedRunRequest } from '@genoffice/ui'

type LoopEvents = {
  onText?: (text: string) => void
  onToolStart?: (call: { id: string; name: string; input: unknown }) => void
  onToolExecuted?: (event: {
    call: { id: string; name: string; input: unknown }
    execution: { summary: string; output?: string; isError?: boolean; mutated?: boolean }
  }) => void
  onDone?: (result: { text: string; cancelled: boolean; turnLimit: boolean }) => void
}

const agentHarness = vi.hoisted(() => ({
  events: null as null | LoopEvents,
  skill: null as null | import('@genoffice/agent-core').AgentSkill,
  run: vi.fn(),
  cancel: vi.fn(),
  reset: vi.fn(),
  restore: vi.fn(),
}))

vi.mock('@genoffice/agent-core', async () => {
  const actual =
    await vi.importActual<typeof import('@genoffice/agent-core')>('@genoffice/agent-core')
  return {
    ...actual,
    AgentLoop: class MockAgentLoop {
      busy = false

      constructor(options: {
        events?: LoopEvents
        skill?: import('@genoffice/agent-core').AgentSkill
      }) {
        agentHarness.events = options.events ?? null
        agentHarness.skill = options.skill ?? null
      }

      run(...args: unknown[]) {
        agentHarness.run(...args)
      }

      cancel() {
        agentHarness.cancel()
      }

      reset() {
        agentHarness.reset()
      }

      restore(...args: unknown[]) {
        agentHarness.restore(...args)
      }
    },
  }
})

// react-konva's node entry requires the native 'canvas' package; these tests do not draw.
vi.mock('react-konva', () => {
  const stub = () => null
  return {
    Stage: stub,
    Layer: stub,
    Rect: stub,
    Group: stub,
    Transformer: stub,
    Line: stub,
    Arrow: stub,
    Text: stub,
    Ellipse: stub,
    Image: stub,
    Path: stub,
    Circle: stub,
    Arc: stub,
  }
})

import { AiPanel } from '../src/renderer/ai/AiPanel'
import { AI_PROVIDERS, type AiSettings } from '../src/shared/ipc'

const settings: AiSettings = {
  provider: 'anthropic',
  providers: Object.fromEntries(
    AI_PROVIDERS.map((provider) => [provider.id, { apiKey: '', model: provider.defaultModel }]),
  ) as AiSettings['providers'],
}

const mountedRoots: Array<{ root: Root; container: HTMLElement }> = []

function mount(extra: Record<string, unknown> = {}): (next: Record<string, unknown>) => void {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const render = (props: Record<string, unknown>) =>
    root.render(
      createElement(AiPanel, {
        slides: [],
        current: 0,
        selectedIds: [],
        images: new Map<string, HTMLImageElement>(),
        applySlide: () => {},
        applyDeck: () => {},
        fitWidthPx: 960,
        settings,
        open: true,
        onExpand: () => {},
        onCollapse: () => {},
        currentFilePath: '/tmp/deck.pptx',
        ...props,
      } as Parameters<typeof AiPanel>[0]),
    )
  act(() => render(extra))
  mountedRoots.push({ root, container })
  return (next) => act(() => render(next))
}

async function flush(times = 10): Promise<void> {
  await act(async () => {
    for (let i = 0; i < times; i++) await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

/** the shell's side of the hosted-run bridge */
function installShell(
  beginHistoryBatch: () => Promise<boolean> = async () => false,
  endHistoryBatch: () => Promise<number | null> = async () => null,
) {
  const queue: HostedRunRequest[] = []
  const hooks: { available?: () => void; cancel?: (id: string) => void } = {}
  const reports: HostedRunOutcome[] = []
  const progress: HostedRunProgressMessage[] = []
  Object.defineProperty(window, 'slidesApi', {
    configurable: true,
    value: {
      aiGskStatus: vi.fn(async () => ({ loggedIn: true })),
      beginHistoryBatch: vi.fn(beginHistoryBatch),
      endHistoryBatch: vi.fn(endHistoryBatch),
      aiLogRunFailure: vi.fn(async () => undefined),
      takeHostedRun: vi.fn(async () => queue.shift() ?? null),
      onHostedRunAvailable: (handler: () => void) => {
        hooks.available = handler
        return () => delete hooks.available
      },
      onHostedRunCancel: (handler: (id: string) => void) => {
        hooks.cancel = handler
        return () => delete hooks.cancel
      },
      reportHostedRun: (outcome: HostedRunOutcome) => reports.push(outcome),
      reportHostedRunProgress: (message: HostedRunProgressMessage) => progress.push(message),
    },
  })
  return {
    reports,
    progress,
    async offer(request: HostedRunRequest) {
      queue.push(request)
      hooks.available?.()
      await flush()
    },
    cancel(id: string) {
      hooks.cancel?.(id)
    },
  }
}

/** one model turn of the mocked loop: text, one tool call, then the end */
async function answer(text: string, tool = 'read_slide') {
  act(() => {
    agentHarness.events!.onText?.(text)
    agentHarness.events!.onToolStart?.({ id: 't', name: tool, input: {} })
    agentHarness.events!.onToolExecuted?.({
      call: { id: 't', name: tool, input: {} },
      execution: { summary: tool, output: 'ok' },
    })
    agentHarness.events!.onDone?.({ text, cancelled: false, turnLimit: false })
  })
  await flush()
}

const appendChat = vi.fn(async () => undefined)

beforeAll(() => {
  Element.prototype.scrollTo ??= () => {}
})

beforeEach(() => {
  agentHarness.events = null
  agentHarness.skill = null
  agentHarness.run.mockReset()
  agentHarness.cancel.mockReset()
  agentHarness.reset.mockReset()
  agentHarness.restore.mockReset()
  appendChat.mockClear()
  Object.defineProperty(window, 'projectApi', {
    configurable: true,
    value: {
      resolveChat: vi.fn(async () => ({ projectId: 'default', chatId: 'deck-chat' })),
      loadChat: vi.fn(async () => []),
      appendChat,
      rebindChat: vi.fn(async () => ({ projectId: 'default', chatId: 'deck-chat' })),
    },
  })
  Object.defineProperty(window, 'desktop', {
    configurable: true,
    value: { readAttachmentImage: vi.fn(async () => ({ ok: false })) },
  })
})

afterEach(() => {
  for (const { root, container } of mountedRoots.splice(0)) {
    act(() => root.unmount())
    container.remove()
  }
  vi.restoreAllMocks()
})

describe('slides AI panel: direct runs', () => {
  it('runs each conversation in its own memory and streams progress to the shell', async () => {
    const shell = installShell()
    mount()
    await flush()
    const handBackOffered = () =>
      agentHarness.skill!.tools.some((tool) => tool.name === 'hand_back_to_chat')
    expect(handBackOffered()).toBe(false)

    await shell.offer({ requestId: 'r1', instruction: 'ALPHA', direct: true, thread: 'kb-A' })
    expect(agentHarness.run).toHaveBeenLastCalledWith('ALPHA', [])
    // the panel's memory is not the conversation's: cleared before the first direct turn
    expect(agentHarness.reset).toHaveBeenCalledTimes(1)
    expect(handBackOffered()).toBe(true)
    await answer('Answer A.')
    expect(shell.reports.map((r) => [r.requestId, r.ok])).toEqual([['r1', true]])
    expect(shell.progress.filter((p) => p.requestId === 'r1').map((p) => p.kind)).toEqual(
      expect.arrayContaining(['delta', 'toolStart', 'toolEnd']),
    )
    expect(shell.progress.some((p) => p.kind === 'delta' && p.text === 'Answer A.')).toBe(true)

    // another conversation starts fresh; its next message continues it
    await shell.offer({ requestId: 'r2', instruction: 'BETA', direct: true, thread: 'kb-B' })
    expect(agentHarness.reset).toHaveBeenCalledTimes(2)
    await answer('Answer B.')
    await shell.offer({ requestId: 'r3', instruction: 'GAMMA', direct: true, thread: 'kb-B' })
    expect(agentHarness.reset).toHaveBeenCalledTimes(2)
    await answer('Answer B2.')
    expect(shell.reports.map((r) => r.requestId)).toEqual(['r1', 'r2', 'r3'])

    // a request the chat's model wrote runs in the panel's memory again
    await shell.offer({ requestId: 'r4', instruction: 'MODEL-WRITTEN' })
    // a request that is not direct waits out the gate's boot settle window
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 700))
    })
    expect(agentHarness.run).toHaveBeenLastCalledWith('MODEL-WRITTEN', [])
    expect(agentHarness.reset).toHaveBeenCalledTimes(3)
    expect(handBackOffered()).toBe(false)
    await answer('Done.')

    // only the panel-memory turn is stored in the deck's chat
    const stored = (
      appendChat.mock.calls as unknown as Array<[{ role: string; text: string }]>
    ).map(([entry]) => entry.text)
    expect(stored).toEqual(['MODEL-WRITTEN', 'Done.'])
  })

  it('a stop while the request is being prepared keeps it from running', async () => {
    let releaseBatch: (ok: boolean) => void = () => {}
    const shell = installShell(
      () =>
        new Promise<boolean>((resolve) => {
          releaseBatch = resolve
        }),
    )
    mount()
    await flush()
    await shell.offer({ requestId: 'r1', instruction: 'ALPHA', direct: true, thread: 'kb-A' })
    expect(agentHarness.run).not.toHaveBeenCalled()
    shell.cancel('r1')
    releaseBatch(false)
    await flush()
    expect(agentHarness.run).not.toHaveBeenCalled()
    // the gate is free again: the next request runs
    await shell.offer({ requestId: 'r2', instruction: 'BETA', direct: true, thread: 'kb-A' })
    releaseBatch(false)
    await flush()
    expect(agentHarness.run).toHaveBeenCalledTimes(1)
    expect(agentHarness.run).toHaveBeenLastCalledWith('BETA', [])
  })

  it("a direct turn sees none of the panel conversation's files", async () => {
    const shell = installShell()
    const notes = {
      path: '/tmp/SECRET-NOTES.md',
      name: 'SECRET-NOTES.md',
      ext: 'md',
      sizeBytes: 64,
    }
    mount({ preset: { text: 'Use my notes', nonce: 7, autoRun: true, attachments: [notes] } })
    await flush()
    expect(agentHarness.run).toHaveBeenLastCalledWith('Use my notes', [])
    expect(agentHarness.skill!.buildContext?.()).toContain('SECRET-NOTES.md')
    await answer('Read them.')

    await shell.offer({ requestId: 'r1', instruction: 'ALPHA', direct: true, thread: 'kb-A' })
    expect(agentHarness.skill!.buildContext?.()).not.toContain('SECRET-NOTES.md')
    await answer('Done A.')

    // the panel's own conversation still has them
    await shell.offer({ requestId: 'r2', instruction: 'MODEL-WRITTEN' })
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 700))
    })
    expect(agentHarness.run).toHaveBeenLastCalledWith('MODEL-WRITTEN', [])
    expect(agentHarness.skill!.buildContext?.()).toContain('SECRET-NOTES.md')
  })

  it('a preset arriving while a direct run is prepared cannot take the run over', async () => {
    let releaseBatch: (ok: boolean) => void = () => {}
    const shell = installShell(
      () =>
        new Promise<boolean>((resolve) => {
          releaseBatch = resolve
        }),
    )
    const rerender = mount()
    await flush()
    await shell.offer({ requestId: 'r1', instruction: 'ALPHA', direct: true, thread: 'kb-A' })
    rerender({ preset: { text: 'PRESET', nonce: 9, autoRun: true } })
    // the preset gets every chance to reach its own preparation before the batch opens
    await flush()
    releaseBatch(false)
    await flush()
    expect(agentHarness.run).toHaveBeenCalledTimes(1)
    expect(agentHarness.run).toHaveBeenLastCalledWith('ALPHA', [])
    await answer('Answer A.')
    expect(shell.reports.map((r) => [r.requestId, r.ok])).toEqual([['r1', true]])
  })

  it('a failing undo-batch close still settles the hosted request, without an unhandled rejection', async () => {
    const shell = installShell(
      async () => true,
      async () => {
        throw new Error('main process gone')
      },
    )
    mount()
    await flush()
    await shell.offer({ requestId: 'r1', instruction: 'ALPHA', direct: true, thread: 'kb-A' })
    act(() => agentHarness.events!.onDone?.({ text: '', cancelled: true, turnLimit: false }))
    await flush()
    expect(shell.reports.map((r) => [r.requestId, r.cancelled])).toEqual([['r1', true]])
  })

  it('a stopped run stays reserved until the commit it sent has landed', async () => {
    const shell = installShell()
    let commit: (value: unknown) => void = () => {}
    ;(window as any).slidesApi.applyTxn = vi.fn(() => new Promise((resolve) => (commit = resolve)))
    mount()
    await flush()
    await shell.offer({ requestId: 'r1', instruction: 'ALPHA', direct: true, thread: 'kb-A' })
    // the loop's tool call sends a commit, then the run is stopped before it answers
    const pending = agentHarness.skill!.executeTool(
      {
        id: 'a',
        name: 'apply_ops',
        input: { ops: [{ op: 'setHidden', target: { slide: 0 }, hidden: true }] },
      } as never,
      undefined,
    )
    act(() => agentHarness.events!.onDone?.({ text: '', cancelled: true, turnLimit: false }))
    await flush()
    expect(shell.reports).toEqual([])
    await shell.offer({ requestId: 'r2', instruction: 'BETA', direct: true, thread: 'kb-A' })
    expect(agentHarness.run).toHaveBeenCalledTimes(1)

    commit({ applied: true, records: [], slides: [] })
    await pending
    await flush(20)
    // the stopped run ends only now, and the waiting request starts on one of the gate's polls
    expect(shell.reports.map((r) => r.requestId)).toEqual(['r1'])
    for (let waited = 0; agentHarness.run.mock.calls.length < 2 && waited < 3000; waited += 100) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 100))
      })
    }
    expect(agentHarness.run).toHaveBeenLastCalledWith('BETA', [])
  })
})
