// The chat column's direct route, through the real panel: each shell
// conversation's direct messages run in their own memory (never another's,
// never the panel's), the answer streams to the shell, and a direct turn is
// stored by the shell's chat, not the document's.
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { Editor } from '@tiptap/core'
import type { HostedRunOutcome, HostedRunProgressMessage, HostedRunRequest } from '@genoffice/ui'
import { editorExtensions } from '../src/renderer/editor/extensions'
import { AiPanel } from '../src/renderer/ai/AiPanel'
import { AI_PROVIDERS, type AiSettings } from '../src/shared/ipc'

type Chunk = { requestId: string; type: string; text?: string }
type ChunkListener = (chunk: Chunk) => void

function settings(): AiSettings {
  return {
    provider: 'gemini',
    providers: Object.fromEntries(
      AI_PROVIDERS.map((p) => [
        p.id,
        { apiKey: p.id === 'gemini' ? 'k' : '', model: p.defaultModel },
      ]),
    ) as AiSettings['providers'],
  }
}

const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0))

beforeAll(() => {
  let store: Record<string, string> = {}
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => {
        store[k] = v
      },
      removeItem: (k: string) => {
        delete store[k]
      },
      clear: () => {
        store = {}
      },
    },
  })
  Element.prototype.scrollTo ??= () => {}
})

describe('docs AI panel: direct runs', () => {
  it('keeps each conversation apart, streams the answer and leaves the document chat alone', async () => {
    const editor = new Editor({
      element: document.createElement('div'),
      extensions: editorExtensions,
      content: {
        type: 'doc',
        content: [
          {
            type: 'docParagraph',
            attrs: { docxIndex: 0 },
            content: [{ type: 'text', text: 'Body paragraph.' }],
          },
        ],
      },
    })
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    const win = window as unknown as Record<string, unknown>
    try {
      let listener: ChunkListener | null = null
      const asked: string[] = []
      const queue: HostedRunRequest[] = []
      const hooks: { available?: () => void } = {}
      const reports: HostedRunOutcome[] = []
      const progress: HostedRunProgressMessage[] = []
      const appended: Array<{ role: string; text: string }> = []
      win.projectApi = {
        resolveChat: vi.fn(async () => ({ projectId: 'p', chatId: 'c' })),
        loadChat: vi.fn(async () => []),
        appendChat: vi.fn(async (entry: { role: string; text: string }) => {
          appended.push({ role: entry.role, text: entry.text })
        }),
      }
      win.desktop = {
        aiGskStatus: vi.fn(async () => ({ loggedIn: true })),
        onAiStream: (l: ChunkListener) => {
          listener = l
          return () => {
            listener = null
          }
        },
        aiStream: vi.fn(async (request: { requestId: string }) => {
          asked.push(JSON.stringify(request))
          const send = (chunk: Omit<Chunk, 'requestId'>) =>
            listener?.({ requestId: request.requestId, ...chunk })
          send({ type: 'delta', text: `Answer ${asked.length}.` })
          send({ type: 'done' })
        }),
        aiStreamCancel: vi.fn(async () => {}),
        takeHostedRun: vi.fn(async () => queue.shift() ?? null),
        onHostedRunAvailable: (handler: () => void) => {
          hooks.available = handler
          return () => delete hooks.available
        },
        reportHostedRun: (outcome: HostedRunOutcome) => reports.push(outcome),
        reportHostedRunProgress: (message: HostedRunProgressMessage) => progress.push(message),
      }
      act(() =>
        root.render(
          createElement(AiPanel, {
            editor,
            blocks: [],
            settings: settings(),
            open: true,
            onExpand: () => {},
            onCollapse: () => {},
          }),
        ),
      )
      await act(async () => {
        for (let i = 0; i < 6; i++) await flush()
      })

      const direct = async (requestId: string, thread: string, instruction: string) => {
        queue.push({ requestId, instruction, direct: true, thread })
        await act(async () => {
          hooks.available?.()
          for (let i = 0; i < 20; i++) await flush()
        })
        expect(reports.at(-1)?.requestId).toBe(requestId)
      }

      await direct('r1', 'kb-ask-A', 'ALPHA-REQUEST')
      await direct('r2', 'kb-ask-B', 'BETA-REQUEST')
      await direct('r3', 'kb-ask-B', 'GAMMA-REQUEST')

      expect(reports.map((r) => [r.requestId, r.ok])).toEqual([
        ['r1', true],
        ['r2', true],
        ['r3', true],
      ])
      // conversation B never sees A's message; B's second turn continues B
      expect(asked[1]).toContain('BETA-REQUEST')
      expect(asked[1]).not.toContain('ALPHA-REQUEST')
      expect(asked[2]).toContain('BETA-REQUEST')
      expect(asked[2]).not.toContain('ALPHA-REQUEST')

      // the answer streamed to the shell while it was written
      expect(
        progress.some((p) => p.requestId === 'r1' && p.kind === 'delta' && p.text === 'Answer 1.'),
      ).toBe(true)

      // a message typed in the panel starts the panel's own memory again
      const textarea = container.querySelector<HTMLTextAreaElement>('.ai-input-box textarea')!
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
      act(() => {
        setter.call(textarea, 'PANEL-REQUEST')
        textarea.dispatchEvent(new Event('input', { bubbles: true }))
      })
      await act(async () => {
        container.querySelector<HTMLButtonElement>('.ai-send-btn')!.click()
        for (let i = 0; i < 20; i++) await flush()
      })
      expect(asked).toHaveLength(4)
      expect(asked[3]).toContain('PANEL-REQUEST')
      expect(asked[3]).not.toContain('BETA-REQUEST')
      expect(asked[3]).not.toContain('GAMMA-REQUEST')

      // only the panel's own turn is stored in the document's chat
      expect(appended.map((a) => a.role)).toEqual(['user', 'assistant'])
      expect(appended[0]!.text).toBe('PANEL-REQUEST')

      // These literal edits use the same two conversations without a model
      // request or the generation-complete event that triggers a first save.
      const done = vi.fn()
      window.addEventListener('ai-docs-run-done', done)
      try {
        act(() => {
          setter.call(textarea, 'Replace "Body" with "First"')
          textarea.dispatchEvent(new Event('input', { bubbles: true }))
        })
        await act(async () => {
          container.querySelector<HTMLButtonElement>('.ai-send-btn')!.click()
          await flush()
        })
        expect(editor.state.doc.textContent).toBe('First paragraph.')
        expect(container.querySelector('.ai-rollback-btn')).not.toBeNull()
        expect(appended.map((a) => a.role)).toEqual(['user', 'assistant', 'user', 'assistant'])
        await direct('r4', 'kb-ask-B', '“First”를 “두 번째”로 바꿔줘')
        expect(editor.state.doc.textContent).toBe('두 번째 paragraph.')
        expect(reports.at(-1)).toMatchObject({ ok: true, changes: 1 })
        expect(appended).toHaveLength(4)
        expect(asked).toHaveLength(4)
        expect(done).not.toHaveBeenCalled()
        act(() => {
          editor.commands.undo()
        })
        expect(editor.state.doc.textContent).toBe('First paragraph.')
      } finally {
        window.removeEventListener('ai-docs-run-done', done)
      }

      act(() => root.unmount())
    } finally {
      container.remove()
      editor.destroy()
      delete win.desktop
      delete win.projectApi
    }
  })

  it('a direct turn sees none of the files staged in the panel', async () => {
    const editor = new Editor({
      element: document.createElement('div'),
      extensions: editorExtensions,
      content: {
        type: 'doc',
        content: [
          {
            type: 'docParagraph',
            attrs: { docxIndex: 0 },
            content: [{ type: 'text', text: 'Body paragraph.' }],
          },
        ],
      },
    })
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    const win = window as unknown as Record<string, unknown>
    try {
      let listener: ChunkListener | null = null
      const asked: string[] = []
      const queue: HostedRunRequest[] = []
      const hooks: { available?: () => void } = {}
      const reports: HostedRunOutcome[] = []
      win.desktop = {
        aiGskStatus: vi.fn(async () => ({ loggedIn: true })),
        pickAttachments: vi.fn(async () => ({
          accepted: [
            { path: '/tmp/SECRET-NOTES.md', name: 'SECRET-NOTES.md', ext: 'md', sizeBytes: 64 },
          ],
          rejected: [],
        })),
        readAttachmentImage: vi.fn(async () => ({ ok: false })),
        onAiStream: (l: ChunkListener) => {
          listener = l
          return () => {
            listener = null
          }
        },
        aiStream: vi.fn(async (request: { requestId: string }) => {
          asked.push(JSON.stringify(request))
          listener?.({ requestId: request.requestId, type: 'delta', text: 'ok' })
          listener?.({ requestId: request.requestId, type: 'done' })
        }),
        aiStreamCancel: vi.fn(async () => {}),
        takeHostedRun: vi.fn(async () => queue.shift() ?? null),
        onHostedRunAvailable: (handler: () => void) => {
          hooks.available = handler
          return () => delete hooks.available
        },
        reportHostedRun: (outcome: HostedRunOutcome) => reports.push(outcome),
        reportHostedRunProgress: () => {},
      }
      act(() =>
        root.render(
          createElement(AiPanel, {
            editor,
            blocks: [],
            settings: settings(),
            open: true,
            onExpand: () => {},
            onCollapse: () => {},
          }),
        ),
      )
      await act(async () => {
        for (let i = 0; i < 6; i++) await flush()
      })
      // stage a file in the composer, through the "+" menu
      act(() => container.querySelector<HTMLButtonElement>('.ai-plus-btn')!.click())
      await act(async () => {
        container.querySelector<HTMLButtonElement>('.ai-plus-pop .ai-plus-item')!.click()
        for (let i = 0; i < 4; i++) await flush()
      })
      expect(container.querySelector('.ai-attachments')).not.toBeNull()

      queue.push({ requestId: 'r1', instruction: 'DIRECT-ASK', direct: true, thread: 'kb-A' })
      await act(async () => {
        hooks.available?.()
        for (let i = 0; i < 20; i++) await flush()
      })
      expect(reports.map((r) => r.requestId)).toEqual(['r1'])
      expect(asked[0]).toContain('DIRECT-ASK')
      expect(asked[0]).not.toContain('SECRET-NOTES')

      // the panel's own send takes the staged file along
      const textarea = container.querySelector<HTMLTextAreaElement>('.ai-input-box textarea')!
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
      act(() => {
        setter.call(textarea, 'PANEL-ASK')
        textarea.dispatchEvent(new Event('input', { bubbles: true }))
      })
      await act(async () => {
        container.querySelector<HTMLButtonElement>('.ai-send-btn')!.click()
        for (let i = 0; i < 20; i++) await flush()
      })
      expect(asked.at(-1)).toContain('PANEL-ASK')
      expect(asked.at(-1)).toContain('SECRET-NOTES')

      // and the next direct turn still sees nothing of it
      queue.push({ requestId: 'r2', instruction: 'DIRECT-AGAIN', direct: true, thread: 'kb-A' })
      await act(async () => {
        hooks.available?.()
        for (let i = 0; i < 20; i++) await flush()
      })
      expect(reports.map((r) => r.requestId)).toEqual(['r1', 'r2'])
      expect(asked.at(-1)).toContain('DIRECT-AGAIN')
      expect(asked.at(-1)).not.toContain('SECRET-NOTES')

      act(() => root.unmount())
    } finally {
      container.remove()
      editor.destroy()
      delete win.desktop
    }
  })
})
