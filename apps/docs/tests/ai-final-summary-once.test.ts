// A run whose tool turn already carried the summary, then repeated it in the
// final turn (the one-shot plan providers answer {text, toolCalls} together,
// so the model writes the summary next to the edit and again after it), must
// show that summary once: below the "Worked" row, on the final reply.
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { Editor } from '@tiptap/core'
import { editorExtensions } from '../src/renderer/editor/extensions'
import { AiPanel } from '../src/renderer/ai/AiPanel'
import { clearEchoedSummary } from '../src/renderer/ai/echoed-summary'
import { AI_PROVIDERS, type AiSettings } from '../src/shared/ipc'

type Chunk = {
  requestId: string
  type: string
  text?: string
  toolCall?: { id: string; name: string; input: Record<string, unknown> }
  usage?: { inputTokens: number; outputTokens: number }
}
type ChunkListener = (chunk: Chunk) => void

const SUMMARY = 'I rewrote the opening paragraph so it reads more clearly.'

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

function createEditor(): Editor {
  return new Editor({
    element: document.createElement('div'),
    extensions: editorExtensions,
    content: {
      type: 'doc',
      content: [
        {
          type: 'docParagraph',
          attrs: { docxIndex: 0 },
          content: [{ type: 'text', text: 'EVs market research' }],
        },
      ],
    },
  })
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

describe('AI panel final summary', () => {
  it('shows a summary repeated across the tool turn and the final turn once', async () => {
    const editor = createEditor()
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    try {
      let listener: ChunkListener | null = null
      let turn = 0
      ;(window as unknown as Record<string, unknown>).desktop = {
        aiGskStatus: vi.fn(async () => ({ loggedIn: true })),
        onAiStream: (l: ChunkListener) => {
          listener = l
          return () => {
            listener = null
          }
        },
        aiStream: vi.fn(async ({ requestId }: { requestId: string }) => {
          const send = (chunk: Omit<Chunk, 'requestId'>) => listener?.({ requestId, ...chunk })
          turn++
          // both turns answer with the same prose; only the first asks for an edit
          send({ type: 'delta', text: SUMMARY })
          send({ type: 'usage', usage: { inputTokens: 1200, outputTokens: 80 } })
          if (turn === 1) {
            send({
              type: 'tool-call',
              toolCall: {
                id: 't1',
                name: 'replace_blocks',
                input: {
                  startBlockIndex: 0,
                  endBlockIndex: 0,
                  html: '<p>Electric vehicle market research.</p>',
                },
              },
            })
          }
          send({ type: 'done' })
        }),
        aiStreamCancel: vi.fn(async () => {}),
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
      const textarea = container.querySelector<HTMLTextAreaElement>('.ai-input-box textarea')!
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
      act(() => {
        setter.call(textarea, 'tidy the opening')
        textarea.dispatchEvent(new Event('input', { bubbles: true }))
      })
      await act(async () => {
        container.querySelector<HTMLButtonElement>('.ai-send-btn')!.click()
        for (let i = 0; i < 12; i++) await flush()
      })

      expect(turn).toBe(2)
      expect(editor.state.doc.child(0).textContent).toBe('Electric vehicle market research.')
      const replies = Array.from(container.querySelectorAll('.ai-msg-assistant'))
      const withSummary = replies.filter((r) => r.textContent?.includes(SUMMARY))
      expect(withSummary).toHaveLength(1)
      // the run total sits on the final reply only, not alone above the work row
      expect(container.querySelectorAll('.ai-msg-assistant .ai-message-usage')).toHaveLength(1)
      expect(withSummary[0]!.querySelector('.ai-message-usage')).not.toBeNull()
      // the tool row stays, and the summary sits after it on the final reply
      const work = container.querySelector('.ai-work-group')
      expect(work).not.toBeNull()
      expect(
        work!.compareDocumentPosition(withSummary[0]!) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
      act(() => root.unmount())
    } finally {
      container.remove()
      editor.destroy()
      delete (window as unknown as Record<string, unknown>).desktop
    }
  })
})

describe('clearEchoedSummary', () => {
  type E = { role: 'user' | 'assistant'; text: string; tools?: string[] }
  it('blanks only the current run segments that repeat the final text', () => {
    const entries: E[] = [
      { role: 'user', text: 'first' },
      { role: 'assistant', text: 'Done.' },
      { role: 'user', text: 'second' },
      { role: 'assistant', text: 'Done.\n', tools: ['replace_blocks'] },
      { role: 'assistant', text: 'Reading first.', tools: ['read_blocks'] },
      { role: 'assistant', text: 'Done.' },
    ]
    const next = clearEchoedSummary(entries, ' Done. ')
    expect(next.map((e) => e.text)).toEqual([
      'first',
      'Done.',
      'second',
      '',
      'Reading first.',
      'Done.',
    ])
    expect(next[3]!.tools).toEqual(['replace_blocks'])
    expect(entries[3]!.text).toBe('Done.\n')
  })

  it('leaves the chat alone for an empty final text', () => {
    const entries: E[] = [
      { role: 'user', text: 'go' },
      { role: 'assistant', text: '', tools: ['replace_blocks'] },
      { role: 'assistant', text: '' },
    ]
    expect(clearEchoedSummary(entries, '')).toEqual(entries)
  })
})
