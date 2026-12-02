import { beforeEach, describe, expect, it, vi } from 'vitest'

/** A stand-in for Electron's Session that records what the driver installs. */
function fakeSession() {
  const handlers: {
    beforeRequest?: (details: { url: string }, cb: (r: { cancel: boolean }) => void) => void
    permissionRequest?: (wc: unknown, permission: string, cb: (granted: boolean) => void) => void
    permissionCheck?: () => boolean
    devicePermission?: () => boolean
    events: Record<string, ((...args: any[]) => void)[]>
    protocols: Record<string, unknown>
  } = { events: {}, protocols: {} }
  const ses = {
    handlers,
    webRequest: {
      onBeforeRequest: vi.fn((fn) => {
        handlers.beforeRequest = fn
      }),
    },
    setPermissionRequestHandler: vi.fn((fn) => {
      handlers.permissionRequest = fn
    }),
    setPermissionCheckHandler: vi.fn((fn) => {
      handlers.permissionCheck = fn
    }),
    setDevicePermissionHandler: vi.fn((fn) => {
      handlers.devicePermission = fn
    }),
    on: vi.fn((name: string, fn: (...args: any[]) => void) => {
      ;(handlers.events[name] ??= []).push(fn)
    }),
    protocol: {
      handle: vi.fn((scheme: string, fn: unknown) => {
        handlers.protocols[scheme] = fn
      }),
    },
    setProxy: vi.fn(async () => {}),
    clearStorageData: vi.fn(async () => {}),
    clearCache: vi.fn(async () => {}),
  }
  return ses
}

const electron = vi.hoisted(() => ({
  sessions: new Map<string, any>(),
  windows: [] as any[],
}))

vi.mock('electron', () => {
  class BrowserWindow {
    destroyed = false
    webContents = {
      setWindowOpenHandler: vi.fn(),
      setWebRTCIPHandlingPolicy: vi.fn(),
      on: vi.fn(),
      loadURL: vi.fn(async () => {}),
      isDestroyed: () => this.destroyed,
      debugger: {
        attach: vi.fn(),
        detach: vi.fn(),
        on: vi.fn(),
        sendCommand: vi.fn(async () => ({})),
      },
    }
    constructor(public options: any) {
      electron.windows.push(this)
    }
    setContentSize() {}
    isDestroyed() {
      return this.destroyed
    }
    destroy() {
      this.destroyed = true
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

import { ElectronBrowserDriver } from '../src/drivers/electron'
import { hardenCaptureSession, isAllowedCaptureUrl } from '../src/drivers/capture-session'

const VIEWPORT = { width: 800, height: 600, deviceScaleFactor: 1 }

describe('isAllowedCaptureUrl', () => {
  it('lets local schemes through', () => {
    for (const url of [
      'file:///tmp/genoffice-altchunk-1/chunk.html',
      'data:image/png;base64,AAAA',
      'blob:file:///6b1c5a4e-0000-4000-8000-000000000000',
      'about:blank',
    ]) {
      expect(isAllowedCaptureUrl(url)).toBe(true)
    }
  })

  it('refuses every network scheme and anything unparseable', () => {
    for (const url of [
      'https://tracker.example/pixel.gif',
      'http://127.0.0.1:8080/beacon',
      'ws://evil.example/socket',
      'wss://evil.example/socket',
      'ftp://files.example/x',
      'html-asset://local/Users/a/img.png',
      'not a url',
      '',
    ]) {
      expect(isAllowedCaptureUrl(url)).toBe(false)
    }
  })

  it('admits only the custom schemes the caller serves', () => {
    expect(isAllowedCaptureUrl('html-asset://local/Users/a/img.png', ['html-asset'])).toBe(true)
    expect(isAllowedCaptureUrl('docx-media://x/y.png', ['html-asset'])).toBe(false)
    expect(isAllowedCaptureUrl('https://example.com/', ['html-asset'])).toBe(false)
  })
})

describe('hardenCaptureSession', () => {
  it('blocks network requests, refuses permissions and cancels downloads', () => {
    const ses = fakeSession()
    const serve = vi.fn()
    hardenCaptureSession(ses as never, { 'html-asset': serve })

    const decide = (url: string) => {
      let cancel: boolean | undefined
      ses.handlers.beforeRequest!({ url }, (r) => (cancel = r.cancel))
      return cancel
    }
    expect(decide('https://fonts.example/font.woff2')).toBe(true)
    expect(decide('wss://evil.example/')).toBe(true)
    expect(decide('file:///tmp/x/chunk.html')).toBe(false)
    expect(decide('html-asset://local/tmp/x/a.png')).toBe(false)
    expect(ses.handlers.protocols['html-asset']).toBe(serve)

    let granted: boolean | undefined
    ses.handlers.permissionRequest!(null, 'geolocation', (g) => (granted = g))
    expect(granted).toBe(false)
    expect(ses.handlers.permissionCheck!()).toBe(false)
    expect(ses.handlers.devicePermission!()).toBe(false)

    const event = { preventDefault: vi.fn() }
    for (const fn of ses.handlers.events['will-download'] ?? []) fn(event, {}, {})
    expect(event.preventDefault).toHaveBeenCalled()
  })
})

describe('ElectronBrowserDriver.create', () => {
  beforeEach(() => {
    electron.windows.length = 0
  })

  it('runs the hidden window in the caller’s in-memory session, hardened once', async () => {
    const first = await ElectronBrowserDriver.create(VIEWPORT, { partition: 'test-capture-a' })
    const second = await ElectronBrowserDriver.create(VIEWPORT, { partition: 'test-capture-a' })
    const ses = electron.sessions.get('test-capture-a')
    expect(ses).toBeDefined()
    for (const win of electron.windows) {
      expect(win.options.webPreferences.session).toBe(ses)
      expect(win.options.webPreferences.partition).toBeUndefined()
      expect(win.options.webPreferences.sandbox).toBe(true)
      expect(win.options.webPreferences.nodeIntegration).toBe(false)
      expect(win.webContents.setWebRTCIPHandlingPolicy).toHaveBeenCalledWith(
        'disable_non_proxied_udp',
      )
    }
    // one policy per session: listeners must not stack per conversion
    expect(ses.webRequest.onBeforeRequest).toHaveBeenCalledTimes(1)
    expect(ses.on).toHaveBeenCalledTimes(1)
    await first.close()
    expect(ses.clearStorageData).not.toHaveBeenCalled()
    await second.close()
    // the last user out wipes what the pages stored
    expect(ses.clearStorageData).toHaveBeenCalledTimes(1)
  })

  it('uses a dedicated capture partition by default, never the app session', async () => {
    const driver = await ElectronBrowserDriver.create(VIEWPORT)
    const win = electron.windows.at(-1)
    const ses = electron.sessions.get('html2docx-capture')
    expect(ses).toBeDefined()
    expect(win.options.webPreferences.session).toBe(ses)
    await driver.close()
  })

  it('serves the caller’s custom schemes in that session', async () => {
    const serve = vi.fn()
    const driver = await ElectronBrowserDriver.create(VIEWPORT, {
      partition: 'test-capture-b',
      protocols: { 'html-asset': serve },
    })
    expect(electron.sessions.get('test-capture-b').handlers.protocols['html-asset']).toBe(serve)
    await driver.close()
  })

  it('refuses a persistent partition', async () => {
    await expect(
      ElectronBrowserDriver.create(VIEWPORT, { partition: 'persist:capture' }),
    ).rejects.toThrow(/in-memory/)
    expect(electron.windows).toHaveLength(0)
  })

  it('a watchdog destroy releases the session like a close', async () => {
    const driver = await ElectronBrowserDriver.create(VIEWPORT, { partition: 'test-capture-c' })
    driver.destroyNow()
    await driver.close()
    expect(electron.sessions.get('test-capture-c').clearStorageData).toHaveBeenCalledTimes(1)
  })
})
