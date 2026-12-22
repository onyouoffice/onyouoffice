import { mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const handlers = vi.hoisted(
  () => new Map<string, (event: unknown, ...args: unknown[]) => unknown>(),
)
vi.mock('electron', () => ({
  ipcMain: {
    handle: (channel: string, fn: (event: unknown, ...args: unknown[]) => unknown) =>
      void handlers.set(channel, fn),
  },
}))

import { headerValueFor, registerConnectionsIpc } from '../../src/main/connections/ipc'
import {
  CONNECTIONS_CHANNELS as CH,
  type ConnectionChatTool,
  type ConnectionResult,
  type ConnectionView,
} from '../../src/shared/connections-api'
import { startFakeMcpServer, type FakeMcpServer } from './fake-mcp-server'

const frame = {}
const home = {
  mainFrame: frame,
  isDestroyed: () => false,
  once: vi.fn(),
  removeListener: vi.fn(),
}
let dir = ''
let fake: FakeMcpServer
let quit: () => void = () => {}
const from = (sender: unknown, senderFrame: unknown = frame) => ({ sender, senderFrame })
const invoke = async <T>(channel: string, ...args: unknown[]) =>
  (await handlers.get(channel)!(from(home), ...args)) as T
const onDisk = () =>
  readdirSync(dir)
    .map((name) => readFileSync(join(dir, name), 'latin1'))
    .join('\n')
const saved = async (input: Record<string, unknown>): Promise<ConnectionView> => {
  const result = await invoke<ConnectionResult>(CH.save, input)
  if (!result.ok) throw new Error(result.error)
  return result.view
}

beforeEach(async () => {
  fake = await startFakeMcpServer()
  vi.stubGlobal('__ONYOU_MCP_TEST_ORIGIN__', fake.origin)
  dir = mkdtempSync(join(tmpdir(), 'onyou-connections-ipc-'))
  handlers.clear()
  registerConnectionsIpc({
    userDataDir: () => dir,
    safeStorage: {
      isEncryptionAvailable: () => true,
      getSelectedStorageBackend: () => 'gnome_libsecret',
      encryptString: (text) => Buffer.from(Buffer.from(text).map((b) => b ^ 9)),
      decryptString: (bytes) => Buffer.from(bytes.map((b) => b ^ 9)).toString(),
    },
    openExternal: async () => undefined,
    canManage: (sender) => (sender as unknown) === home,
    onQuit: (close) => void (quit = close),
    version: '0',
    packaged: false,
  })
})
afterEach(async () => {
  quit()
  await fake.close()
  vi.unstubAllGlobals()
})

describe('who may use connections', () => {
  it('answers only the top frame of Home, on every channel', async () => {
    expect([...handlers.keys()].sort()).toEqual(Object.values(CH).sort())
    const other = { ...home }
    for (const [channel, handler] of handlers) {
      expect(() => handler(from(other)), channel).toThrow('only available to Home')
      expect(() => handler(from(home, {})), channel).toThrow('only available to Home')
    }
  })
})

describe('saving a server', () => {
  it('takes https addresses only', async () => {
    for (const url of [
      'http://a.example/mcp',
      'http://127.0.0.1:1/mcp',
      'file:///etc/passwd',
      'https://user:pw@a.example/',
      'nonsense',
      '',
    ])
      expect(await invoke(CH.save, { name: 'x', url, token: '' }), url).toEqual({
        ok: false,
        error: 'url',
      })
    for (const url of ['https://192.168.0.1/mcp', 'https://localhost/mcp', 'https://nas.local/'])
      expect(await invoke(CH.save, { name: 'x', url, token: '' }), url).toEqual({
        ok: false,
        error: 'private',
      })
    expect((await saved({ name: '', url: 'https://a.example/mcp', token: '' })).name).toBe(
      'a.example',
    )
  })

  it('seals the token and the query, and never sends them back', async () => {
    const view = await saved({
      name: 'A',
      url: 'https://a.example/mcp?key=query-secret',
      token: 'token-secret',
    })
    expect(view).toMatchObject({
      url: 'https://a.example/mcp',
      hasToken: true,
      headerName: 'Authorization',
    })
    expect(JSON.stringify([view, await invoke(CH.list)])).not.toMatch(/secret/)
    expect(onDisk()).not.toMatch(/secret/)
  })

  it('keeps a token on an edit, but never carries it to another origin', async () => {
    const { id } = await saved({ name: 'A', url: 'https://a.example/mcp', token: 't' })
    expect((await saved({ id, name: 'B', url: 'https://a.example/mcp' })).hasToken).toBe(true)
    expect((await saved({ id, name: 'B', url: 'https://b.example/mcp' })).hasToken).toBe(false)
    expect((await invoke<ConnectionView[]>(CH.list)).length).toBe(1)
  })

  it('refuses headers the transport owns and values with line breaks', async () => {
    const url = 'https://a.example/mcp'
    for (const headerName of ['Host', 'Cookie', 'Mcp-Session-Id', 'Content-Length', 'a b'])
      expect(await invoke(CH.save, { url, headerName, token: 't' })).toMatchObject({
        error: 'header',
      })
    expect(await invoke(CH.save, { url, token: 'a\r\nX: y' })).toMatchObject({ error: 'header' })
    expect(headerValueFor('Authorization', 'abc')).toBe('Bearer abc')
    expect(headerValueFor('Authorization', 'Basic abc')).toBe('Basic abc')
    expect(headerValueFor('X-API-Key', 'abc')).toBe('abc')
  })
})

describe('from adding a server to a call', () => {
  it('tests it, runs an approved call, and refuses one without approval', async () => {
    const { id } = await saved({ name: 'Notes', url: `${fake.origin}/mcp`, token: 'token-secret' })
    expect(await invoke(CH.test, id, false)).toMatchObject({
      ok: true,
      view: { status: 'connected' },
    })
    expect(fake.headers.at(-1)!.authorization).toBe('Bearer token-secret')
    const tools = await invoke<ConnectionChatTool[]>(CH.chatTools)
    const search = tools.find((t) => t.toolName === 'search_notes')!
    const call = { callId: 'c1', name: search.name, input: { query: 'q' } }
    expect(await invoke(CH.call, { ...call, approved: 'no' })).toMatchObject({ isError: true })
    expect(await invoke(CH.call, call)).toMatchObject({ isError: true })
    expect(fake.calls).toEqual([])
    expect(await invoke(CH.call, { ...call, approved: search.fingerprint })).toMatchObject({
      isError: false,
    })
    expect(fake.calls).toHaveLength(1)
    await invoke(CH.remove, id)
    expect(await invoke(CH.list)).toEqual([])
    expect(await invoke(CH.chatTools)).toEqual([])
  })

  it('stops a running call', async () => {
    const { id } = await saved({ name: 'Notes', url: `${fake.origin}/mcp`, token: '' })
    await invoke(CH.test, id, false)
    const slow = (await invoke<ConnectionChatTool[]>(CH.chatTools)).find(
      (t) => t.toolName === 'slow',
    )!
    const waiting = invoke(CH.call, {
      callId: 'c2',
      name: slow.name,
      input: {},
      approved: slow.fingerprint,
    })
    await invoke(CH.cancelCall, 'c2')
    expect(await waiting).toEqual({ output: 'Cancelled.', isError: true })
  })
})
