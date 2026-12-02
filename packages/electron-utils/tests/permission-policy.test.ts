import { describe, expect, it } from 'vitest'
import { appPageMatcher, permissionAllowed } from '../src/permission-policy'

const main = (permission: string, mediaTypes?: string[]) =>
  permissionAllowed({
    permission,
    isMainFrame: true,
    appPage: true,
    ...(mediaTypes ? { mediaTypes } : {}),
  })
const sub = (permission: string, mediaTypes?: string[]) =>
  permissionAllowed({
    permission,
    isMainFrame: false,
    appPage: false,
    ...(mediaTypes ? { mediaTypes } : {}),
  })

describe('permissionAllowed', () => {
  it('lets the app page record audio only', () => {
    expect(main('media', ['audio'])).toBe(true)
    expect(main('media', ['video'])).toBe(false)
    expect(main('media', ['audio', 'video'])).toBe(false)
    expect(main('media', [])).toBe(false)
    expect(main('media')).toBe(false)
  })

  it('keeps paste, fullscreen, screen recording and local fonts working on app pages', () => {
    for (const p of [
      'clipboard-read',
      'clipboard-sanitized-write',
      'fullscreen',
      'display-capture',
      'unknown',
    ]) {
      expect(main(p), p).toBe(true)
    }
  })

  it('refuses what no feature uses', () => {
    for (const p of [
      'geolocation',
      'notifications',
      'midi',
      'midiSysex',
      'pointerLock',
      'keyboardLock',
      'idle-detection',
      'openExternal',
      'mediaKeySystem',
      'speaker-selection',
      'storage-access',
      'top-level-storage-access',
      'window-management',
      'fileSystem',
    ]) {
      expect(main(p), p).toBe(false)
    }
  })

  it('gives a sub-frame (document content) only clipboard writes and fullscreen', () => {
    expect(sub('clipboard-sanitized-write')).toBe(true)
    expect(sub('fullscreen')).toBe(true)
    expect(sub('media', ['audio'])).toBe(false)
    expect(sub('clipboard-read')).toBe(false)
    expect(sub('display-capture')).toBe(false)
    expect(sub('geolocation')).toBe(false)
    expect(sub('unknown')).toBe(false)
  })

  it('gives a main frame that is not an app page nothing (print windows load document HTML)', () => {
    for (const p of ['media', 'clipboard-read', 'fullscreen', 'unknown']) {
      expect(
        permissionAllowed({
          permission: p,
          isMainFrame: true,
          appPage: false,
          mediaTypes: ['audio'],
        }),
        p,
      ).toBe(false)
    }
  })
})

describe('appPageMatcher', () => {
  const packaged = appPageMatcher({
    rendererScheme: 'genoffice-app',
    rendererDir: '/Applications/Onyou Office.app/Contents/Resources/app.asar/out/renderer',
    dev: false,
  })
  it('matches the renderer scheme and the shell renderer folder', () => {
    expect(packaged('genoffice-app://docs/index.html')).toBe(true)
    expect(
      packaged(
        'file:///Applications/Onyou%20Office.app/Contents/Resources/app.asar/out/renderer/index.html',
      ),
    ).toBe(true)
  })
  it('refuses temp files, other folders, traversal and dev servers when packaged', () => {
    expect(packaged('file:///tmp/genoffice-slides-print-x/slides.html')).toBe(false)
    expect(
      packaged(
        'file:///Applications/Onyou%20Office.app/Contents/Resources/app.asar/out/renderer-evil/x.html',
      ),
    ).toBe(false)
    expect(
      packaged(
        'file:///Applications/Onyou%20Office.app/Contents/Resources/app.asar/out/renderer/../../x.html',
      ),
    ).toBe(false)
    expect(packaged('http://localhost:5173/')).toBe(false)
    expect(packaged('html-preview://view-1/')).toBe(false)
    expect(packaged('not a url')).toBe(false)
  })
  it('accepts loopback dev servers unpackaged, and Windows drive paths', () => {
    const dev = appPageMatcher({
      rendererScheme: 'genoffice-app',
      rendererDir: 'C:\\App\\out\\renderer',
      dev: true,
    })
    expect(dev('http://localhost:5173/index.html')).toBe(true)
    expect(dev('http://127.0.0.1:5174/')).toBe(true)
    expect(dev('https://localhost/')).toBe(false)
    expect(dev('file:///C:/App/out/renderer/index.html')).toBe(true)
    expect(dev('file:///C:/Temp/print.html')).toBe(false)
  })
})
