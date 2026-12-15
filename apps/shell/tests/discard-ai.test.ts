import { EventEmitter } from 'node:events'
import type { WebContents } from 'electron'
import { describe, expect, it, vi } from 'vitest'
import { discardAiChanges } from '../src/main/discard-ai'

function fixture() {
  const ipc = new EventEmitter()
  const send = vi.fn()
  const editor = Object.assign(new EventEmitter(), {
    ipc,
    send,
    mainFrame: {},
    isDestroyed: () => false,
  }) as unknown as WebContents
  const respond = (id: number, sender = editor, ok: unknown = true) =>
    ipc.emit('review:discard-ai-result', { sender, senderFrame: sender.mainFrame }, id, ok)
  return { editor, ipc, send, respond }
}
describe('per-editor AI discard', () => {
  it('accepts only the requested editor and request, blocks double clicks and detaches', async () => {
    const { editor, send, respond, ipc } = fixture()
    const result = discardAiChanges(editor)
    const id = send.mock.calls[0]![1]
    expect(send).toHaveBeenCalledWith('review:discard-ai', id)
    respond(id + 1)
    respond(id, fixture().editor)
    expect(await discardAiChanges(editor)).toBe(false)
    expect(send).toHaveBeenCalledTimes(1)
    respond(id)
    expect(await result).toBe(true)
    expect(ipc.listenerCount('review:discard-ai-result')).toBe(0)
  })
  it('fails closed on destruction, invalid replies, and timeouts', async () => {
    vi.useFakeTimers()
    try {
      const { editor, send, respond, ipc } = fixture()
      const first = discardAiChanges(editor)
      respond(send.mock.calls[0]![1], editor, 'true')
      expect(await first).toBe(false)
      const second = discardAiChanges(editor)
      ipc.removeAllListeners()
      ;(editor as unknown as EventEmitter).emit('destroyed')
      expect(await second).toBe(false)
      const last = discardAiChanges(editor)
      vi.advanceTimersByTime(10001)
      expect(await last).toBe(false)
      expect(ipc.listenerCount('review:discard-ai-result')).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })
})

it('accepts a bounded preview only from the requested main frame', async () => {
  const { readReviewPreview } = await import('../src/main/review-preview')
  const { editor, send, ipc } = fixture()
  const result = readReviewPreview(editor)
  const id = send.mock.calls[0]![1]
  const data = { changes: [{ location: 'A1', before: '1', after: '2' }], limited: false }
  const reply = (frame: unknown, request: number, value: unknown) =>
    ipc.emit('review:preview-result', { sender: editor, senderFrame: frame }, request, value)
  reply({}, id, null)
  reply(editor.mainFrame, id + 1, null)
  reply(editor.mainFrame, id, data)
  expect(await result).toEqual(data)
  expect(ipc.listenerCount('review:preview-result')).toBe(0)
  const large = readReviewPreview(editor)
  reply(editor.mainFrame, send.mock.calls[1]![1], {
    ...data,
    changes: Array(21).fill(data.changes[0]),
  })
  expect(await large).toBeNull()
})
