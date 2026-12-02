import { beforeEach, describe, expect, it, vi } from 'vitest'

/** A stand-in for Electron's Session that records what the print path installs. */
function fakeSession() {
  const handlers: {
    beforeRequest?: (details: { url: string }, cb: (r: { cancel: boolean }) => void) => void
    permissionRequest?: (wc: unknown, permission: string, cb: (granted: boolean) => void) => void
    protocols: Record<string, unknown>
  } = { protocols: {} }
  return {
    handlers,
    webRequest: {
      onBeforeRequest: vi.fn((fn) => {
        handlers.beforeRequest = fn
      }),
    },
    setPermissionRequestHandler: vi.fn((fn) => {
      handlers.permissionRequest = fn
    }),
    setPermissionCheckHandler: vi.fn(),
    setDevicePermissionHandler: vi.fn(),
    on: vi.fn(),
    protocol: {
      handle: vi.fn((scheme: string, fn: unknown) => {
        handlers.protocols[scheme] = fn
      }),
    },
    setProxy: vi.fn(async () => {}),
    clearStorageData: vi.fn(async () => {}),
    clearCache: vi.fn(async () => {}),
  }
}

const electron = vi.hoisted(() => ({
  sessions: new Map<string, any>(),
  windows: [] as any[],
  printResult: { success: true, failureReason: '' },
}))

vi.mock('electron', () => {
  class BrowserWindow {
    destroyed = false
    closed: (() => void)[] = []
    loadedFile: string | null = null
    webContents = {
      setWindowOpenHandler: vi.fn(),
      setWebRTCIPHandlingPolicy: vi.fn(),
      on: vi.fn(),
      executeJavaScript: vi.fn(async () => undefined),
      print: vi.fn((_options: unknown, cb: (success: boolean, reason: string) => void) =>
        cb(electron.printResult.success, electron.printResult.failureReason),
      ),
    }
    constructor(public options: any) {
      electron.windows.push(this)
    }
    once(event: string, fn: () => void) {
      if (event === 'closed') this.closed.push(fn)
    }
    async loadFile(path: string) {
      this.loadedFile = path
    }
    show() {}
    focus() {}
    isDestroyed() {
      return this.destroyed
    }
    destroy() {
      if (this.destroyed) return
      this.destroyed = true
      for (const fn of this.closed.splice(0)) fn()
    }
  }
  return {
    BrowserWindow,
    session: {
      fromPartition: vi.fn((partition: string) => {
        let ses = electron.sessions.get(partition)
        if (!ses) {
          ses = fakeSession()
          electron.sessions.set(partition, ses)
        }
        return ses
      }),
    },
  }
})

import { HTML_PRINT_PARTITION, printHtmlIsolated } from '../src/main/html-print'

const serveAsset = vi.fn(async () => new Response(null, { status: 404 }))
const PROTOCOLS = { 'html-asset': serveAsset }
const DOC = '<!doctype html><base href="html-asset://local/Users/a/"><p>Hello</p>'

describe('HTML print window', () => {
  beforeEach(() => {
    electron.windows.length = 0
    electron.printResult = { success: true, failureReason: '' }
  })

  it('prints in its own in-memory session, never the app session', async () => {
    expect(HTML_PRINT_PARTITION).toBe('onyou-html-print')
    expect(await printHtmlIsolated(DOC, PROTOCOLS)).toEqual({ ok: true })
    const ses = electron.sessions.get(HTML_PRINT_PARTITION)
    expect(ses).toBeDefined()
    const [win] = electron.windows
    expect(win.options.show).toBe(false)
    expect(win.options.webPreferences.session).toBe(ses)
    expect(win.options.webPreferences.partition).toBeUndefined()
    expect(win.options.webPreferences.sandbox).toBe(true)
    expect(win.options.webPreferences.nodeIntegration).toBe(false)
    expect(win.options.webPreferences.contextIsolation).toBe(true)
    // scripts stay on: the readiness probe runs through executeJavaScript
    expect(win.options.webPreferences.javascript).toBeUndefined()
    expect(win.webContents.executeJavaScript).toHaveBeenCalled()
    expect(win.webContents.setWindowOpenHandler).toHaveBeenCalled()
    expect(win.webContents.setWebRTCIPHandlingPolicy).toHaveBeenCalledWith(
      'disable_non_proxied_udp',
    )
    expect(win.loadedFile).toMatch(/print\.html$/)
    expect(win.isDestroyed()).toBe(true)
  })

  it('blocks the network, keeps relative assets and refuses permissions', async () => {
    await printHtmlIsolated(DOC, PROTOCOLS)
    const ses = electron.sessions.get(HTML_PRINT_PARTITION)
    expect(ses.setProxy).toHaveBeenCalledWith({
      proxyRules: 'http://127.0.0.1:9',
      proxyBypassRules: '<-loopback>',
    })
    const decide = (url: string) => {
      let cancel: boolean | undefined
      ses.handlers.beforeRequest({ url }, (r: { cancel: boolean }) => (cancel = r.cancel))
      return cancel
    }
    expect(decide('https://tracker.example/pixel.gif')).toBe(true)
    expect(decide('wss://evil.example/socket')).toBe(true)
    expect(decide('http://127.0.0.1:8080/beacon')).toBe(true)
    expect(decide('file:///tmp/genoffice-html-print-1/print.html')).toBe(false)
    expect(decide('html-asset://local/Users/a/photo.png')).toBe(false)
    expect(ses.handlers.protocols['html-asset']).toBe(serveAsset)
    let granted: boolean | undefined
    ses.handlers.permissionRequest(null, 'notifications', (g: boolean) => (granted = g))
    expect(granted).toBe(false)
  })

  it('hardens the session once and wipes it after each print', async () => {
    await printHtmlIsolated(DOC, PROTOCOLS)
    await printHtmlIsolated(DOC, PROTOCOLS)
    const ses = electron.sessions.get(HTML_PRINT_PARTITION)
    expect(ses.webRequest.onBeforeRequest).toHaveBeenCalledTimes(1)
    expect(ses.protocol.handle).toHaveBeenCalledTimes(1)
    expect(ses.clearStorageData.mock.calls.length).toBeGreaterThanOrEqual(2)
    expect(ses.clearCache.mock.calls.length).toBeGreaterThanOrEqual(2)
  })

  it('releases the session when the print fails or is canceled', async () => {
    const ses = electron.sessions.get(HTML_PRINT_PARTITION)
    const before = ses.clearStorageData.mock.calls.length
    electron.printResult = { success: false, failureReason: 'Print job canceled' }
    expect(await printHtmlIsolated(DOC, PROTOCOLS)).toEqual({ ok: true, canceled: true })
    electron.printResult = { success: false, failureReason: 'printer offline' }
    expect(await printHtmlIsolated(DOC, PROTOCOLS)).toEqual({ ok: false, error: 'printer offline' })
    expect(ses.clearStorageData.mock.calls.length).toBe(before + 2)
    for (const win of electron.windows) expect(win.isDestroyed()).toBe(true)
  })
})
