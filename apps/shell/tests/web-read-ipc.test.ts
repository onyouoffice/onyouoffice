import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ ipcMain: { handle: vi.fn() } }))

import { ReadUrlError } from '@genoffice/agent-core/web-read/node'
import { fromMainFrame, handleWebRead } from '../src/main/web-read-ipc'

function fakeEvent(opts: { subframe?: boolean; destroyed?: boolean } = {}) {
  const sender = Object.assign(new EventEmitter(), {
    mainFrame: { id: 'main' },
    isDestroyed: () => !!opts.destroyed,
  })
  return {
    sender,
    senderFrame: opts.subframe ? { id: 'child' } : sender.mainFrame,
  } as unknown as Parameters<typeof handleWebRead>[0] & { sender: typeof sender }
}

const page = {
  url: 'https://example.com/',
  finalUrl: 'https://example.com/',
  status: 200,
  contentType: 'text/html',
  kind: 'html' as const,
  title: 'Example',
  text: 'Hello',
  totalChars: 5,
  truncated: false,
  bytesTruncated: false,
  redirects: [],
}

describe('web-read IPC', () => {
  it('accepts only the main frame of a live sender', () => {
    expect(fromMainFrame(fakeEvent())).toBe(true)
    expect(fromMainFrame(fakeEvent({ subframe: true }))).toBe(false)
    expect(fromMainFrame(fakeEvent({ destroyed: true }))).toBe(false)
  })

  it('rejects a subframe before any read', async () => {
    const read = vi.fn()
    await expect(
      handleWebRead(fakeEvent({ subframe: true }), { url: 'https://example.com' }, { read }),
    ).rejects.toThrow(/main frame/)
    expect(read).not.toHaveBeenCalled()
  })

  it('validates the input shape', async () => {
    const read = vi.fn()
    for (const input of [null, {}, { url: 42 }, { url: '   ' }, { url: 'x'.repeat(5000) }]) {
      const res = await handleWebRead(fakeEvent(), input, { read })
      expect(res).toMatchObject({ ok: false, code: 'invalid_url' })
    }
    expect(read).not.toHaveBeenCalled()
  })

  it('reads through the guarded reader with an abort signal and returns the page', async () => {
    const read = vi.fn(async () => page)
    const res = await handleWebRead(fakeEvent(), { url: ' https://example.com/ ' }, { read })
    expect(read).toHaveBeenCalledWith('https://example.com/', { signal: expect.any(AbortSignal) })
    expect(res).toMatchObject({ ok: true, page: { title: 'Example', text: 'Hello' } })
  })

  it('aborts the read when the sender is destroyed and removes its listener', async () => {
    const event = fakeEvent()
    let seen: AbortSignal | undefined
    const read = vi.fn(
      (_url: string, opts: { signal?: AbortSignal }) =>
        new Promise<typeof page>((_resolve, reject) => {
          seen = opts.signal
          opts.signal!.addEventListener('abort', () =>
            reject(new ReadUrlError('aborted', 'The request was cancelled.')),
          )
        }),
    )
    const pending = handleWebRead(event, { url: 'https://example.com/' }, { read })
    expect(event.sender.listenerCount('destroyed')).toBe(1)
    event.sender.emit('destroyed')
    const res = await pending
    expect(seen?.aborted).toBe(true)
    expect(res).toMatchObject({ ok: false, code: 'aborted' })
    expect(event.sender.listenerCount('destroyed')).toBe(0)
  })

  it('passes an SSRF refusal back as a plain message', async () => {
    const read = vi.fn(async () => {
      throw new ReadUrlError('blocked', 'This address is not public.')
    })
    const res = await handleWebRead(fakeEvent(), { url: 'http://127.0.0.1/' }, { read })
    expect(res).toEqual({ ok: false, code: 'blocked', message: 'This address is not public.' })
  })

  it('refuses a loopback URL with the real reader', async () => {
    const res = await handleWebRead(fakeEvent(), { url: 'http://127.0.0.1/admin' })
    expect(res).toMatchObject({ ok: false, code: 'blocked' })
  })
})
