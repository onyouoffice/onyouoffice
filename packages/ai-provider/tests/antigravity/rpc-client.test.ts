import { describe, expect, it, vi } from 'vitest'
import { AcpRpcClient, MAX_ACP_LINE_BYTES } from '../../src/antigravity/rpc-client'
import { isAntigravityError } from '../../src/antigravity/errors'
import { FakeAgy } from './fake-agy'

describe('AcpRpcClient NDJSON framing', () => {
  it('uses a 16 MiB line limit', () => {
    expect(MAX_ACP_LINE_BYTES).toBe(16 * 1024 * 1024)
  })

  it('resolves a request whose response arrives split across chunks with a multi-byte character', async () => {
    const agy = new FakeAgy()
    const rpc = new AcpRpcClient(agy)
    const pending = rpc.request('initialize', { a: 1 })
    const line = Buffer.from(
      `${JSON.stringify({ jsonrpc: '2.0', id: 1, result: { text: 'héllo 한' } })}\n`,
    )
    const cut = line.indexOf(Buffer.from('한')) + 1 // inside the 3-byte sequence
    agy.stdout.emit('data', line.subarray(0, cut))
    agy.stdout.emit('data', line.subarray(cut))
    await expect(pending).resolves.toEqual({ text: 'héllo 한' })
    expect(agy.received[0]).toMatchObject({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { a: 1 },
    })
  })

  it('handles several frames in one chunk, CRLF endings and stray log lines', async () => {
    const agy = new FakeAgy()
    const notes: unknown[] = []
    const rpc = new AcpRpcClient(agy, { onNotification: (n) => notes.push(n) })
    const a = rpc.request('a')
    const b = rpc.request('b')
    agy.stdout.emit(
      'data',
      Buffer.from(
        'not json at all\r\n' +
          `${JSON.stringify({ jsonrpc: '2.0', method: 'session/update', params: { x: 1 } })}\r\n` +
          `${JSON.stringify({ jsonrpc: '2.0', id: 2, result: 'B' })}\n` +
          `${JSON.stringify({ jsonrpc: '2.0', id: 1, result: 'A' })}\n`,
      ),
    )
    await expect(a).resolves.toBe('A')
    await expect(b).resolves.toBe('B')
    expect(notes).toEqual([{ method: 'session/update', params: { x: 1 } }])
  })

  it('maps JSON-RPC errors with their code', async () => {
    const agy = new FakeAgy()
    const rpc = new AcpRpcClient(agy)
    const pending = rpc.request('session/new')
    agy.send({ id: 1, error: { code: -32000, message: 'auth required' } })
    await expect(pending).rejects.toMatchObject({ code: -32000, message: 'auth required' })
  })

  it('routes agent requests to onRequest and answers with respond/respondError', async () => {
    const agy = new FakeAgy()
    const rpc = new AcpRpcClient(agy, {
      onRequest: (req) => {
        if (req.method === 'ok') rpc.respond(req.id, { fine: true })
        else rpc.respondError(req.id, { code: -32601, message: 'nope' })
      },
    })
    agy.send({ id: 'r1', method: 'ok', params: {} })
    agy.send({ id: 'r2', method: 'fs/read_text_file', params: {} })
    expect(agy.received).toEqual([
      { jsonrpc: '2.0', id: 'r1', result: { fine: true } },
      { jsonrpc: '2.0', id: 'r2', error: { code: -32601, message: 'nope' } },
    ])
    rpc.notify('session/cancel', { sessionId: 's' })
    expect(agy.received[2]).toEqual({
      jsonrpc: '2.0',
      method: 'session/cancel',
      params: { sessionId: 's' },
    })
  })

  it('kills the process tree when a line exceeds the limit without a newline', async () => {
    const agy = new FakeAgy()
    const killTree = vi.fn()
    const onClose = vi.fn()
    const rpc = new AcpRpcClient(agy, { killTree, onClose })
    const pending = rpc.request('session/prompt')
    const chunk = Buffer.alloc(4 * 1024 * 1024, 0x61)
    for (let i = 0; i < 4; i++) agy.stdout.emit('data', chunk)
    expect(killTree).not.toHaveBeenCalled()
    agy.stdout.emit('data', Buffer.from('a'))
    expect(killTree).toHaveBeenCalledTimes(1)
    await expect(pending).rejects.toSatisfy((e: unknown) => isAntigravityError(e, 'protocol'))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(rpc.isClosed).toBe(true)
  })

  it('kills the tree on a complete newline-terminated frame over the limit, before parsing it', async () => {
    const agy = new FakeAgy()
    const killTree = vi.fn()
    const notes: unknown[] = []
    const rpc = new AcpRpcClient(agy, { killTree, onNotification: (n) => notes.push(n) })
    const pending = rpc.request('session/prompt')
    const head = '{"jsonrpc":"2.0","method":"session/update","params":{"pad":"'
    const tail = '"}}\n'
    const pad = 'a'.repeat(MAX_ACP_LINE_BYTES + 1 - head.length - tail.length + 1)
    const parse = vi.spyOn(JSON, 'parse')
    agy.stdout.emit('data', Buffer.from(head + pad + tail))
    expect(parse).not.toHaveBeenCalled()
    parse.mockRestore()
    expect(killTree).toHaveBeenCalledTimes(1)
    expect(notes).toEqual([])
    await expect(pending).rejects.toThrow(/frame exceeded/)
  })

  it('accepts a complete frame just under the limit', async () => {
    const agy = new FakeAgy()
    const killTree = vi.fn()
    const rpc = new AcpRpcClient(agy, { killTree })
    const pending = rpc.request('x')
    const head = '{"jsonrpc":"2.0","id":1,"result":"'
    const tail = '"}'
    const body = head + 'b'.repeat(MAX_ACP_LINE_BYTES - head.length - tail.length) + tail
    agy.stdout.emit('data', Buffer.from(`${body}\n`))
    await expect(pending).resolves.toHaveLength(MAX_ACP_LINE_BYTES - head.length - tail.length)
    expect(killTree).not.toHaveBeenCalled()
  })

  it('does not crash on stdin EPIPE and fails in-flight requests', async () => {
    const agy = new FakeAgy()
    const rpc = new AcpRpcClient(agy)
    const pending = rpc.request('initialize')
    const epipe = Object.assign(new Error('write EPIPE'), { code: 'EPIPE' })
    expect(() => agy.stdin.emit('error', epipe)).not.toThrow()
    await expect(pending).rejects.toThrow(/EPIPE/)
    await expect(rpc.request('again')).rejects.toThrow(/EPIPE/)
  })

  it('fails pending requests when the process exits', async () => {
    const agy = new FakeAgy()
    const rpc = new AcpRpcClient(agy)
    const pending = rpc.request('session/prompt')
    agy.stderr.emit('data', Buffer.from('fatal: boom'))
    agy.emit('exit', 1, null)
    agy.emit('close', 1, null)
    await expect(pending).rejects.toThrow(/code 1.*boom/)
  })

  it('keeps a final frame written just before exit (shuts down on close)', async () => {
    const agy = new FakeAgy()
    const rpc = new AcpRpcClient(agy)
    const pending = rpc.request('logout')
    agy.emit('exit', 0, null)
    agy.send({ id: 1, result: { done: true } })
    agy.emit('close', 0, null)
    await expect(pending).resolves.toEqual({ done: true })
  })

  it('times out a request', async () => {
    vi.useFakeTimers()
    try {
      const rpc = new AcpRpcClient(new FakeAgy(), { requestTimeoutMs: 50 })
      const pending = rpc.request('slow')
      const assertion = expect(pending).rejects.toThrow(/timed out/)
      await vi.advanceTimersByTimeAsync(60)
      await assertion
    } finally {
      vi.useRealTimers()
    }
  })

  it('kill() uses the tree killer and close() ends stdin', () => {
    const a = new FakeAgy()
    const killTree = vi.fn()
    new AcpRpcClient(a, { killTree }).kill()
    expect(killTree).toHaveBeenCalled()
    const b = new FakeAgy()
    new AcpRpcClient(b).close()
    expect(b.stdinEnded).toBe(true)
  })
})
