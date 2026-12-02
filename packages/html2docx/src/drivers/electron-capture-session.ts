/**
 * The Electron side of capture-session.ts: one hardened in-memory session per
 * partition for the whole process, counted by its live windows and wiped when
 * the last one goes. Shared by the html2docx capture driver and other hidden
 * windows that render an untrusted document (the HTML app's print window).
 */
import { BrowserWindow, session } from 'electron'
import type { BrowserWindowConstructorOptions, Session, WebContents } from 'electron'
import {
  assertInMemoryPartition,
  type CaptureSessionOptions,
  DEFAULT_CAPTURE_PARTITION,
  hardenCaptureSession,
} from './capture-session'

/** Hardened sessions by partition, and how many live windows use each. */
const captureSessions = new Map<string, { ses: Session; ready: Promise<void>; users: number }>()

/** The partition's session, hardened on first use (sessions live for the whole
 *  process, so the policy is installed exactly once). Pair every call with
 *  `releaseCaptureSession`. */
export async function acquireCaptureSession(options: CaptureSessionOptions): Promise<Session> {
  const partition = options.partition ?? DEFAULT_CAPTURE_PARTITION
  assertInMemoryPartition(partition)
  let entry = captureSessions.get(partition)
  if (!entry) {
    const ses = session.fromPartition(partition, { cache: false })
    hardenCaptureSession(ses, options.protocols)
    // WebRTC and preconnects do not pass through webRequest; a proxy that
    // goes nowhere keeps them off the network too. `<-loopback>` drops
    // Chromium's implicit direct route to localhost, so local servers are
    // out of reach as well.
    const ready = ses.setProxy({
      proxyRules: 'http://127.0.0.1:9',
      proxyBypassRules: '<-loopback>',
    })
    entry = { ses, ready, users: 0 }
    captureSessions.set(partition, entry)
  }
  entry.users += 1
  try {
    await entry.ready
  } catch (err) {
    entry.users -= 1
    throw err
  }
  return entry.ses
}

/** Drop one user; the last one out wipes what the pages stored, so one
 *  document never sees another's localStorage or cache. */
export function releaseCaptureSession(ses: Session): void {
  for (const entry of captureSessions.values()) {
    if (entry.ses !== ses) continue
    entry.users = Math.max(0, entry.users - 1)
    if (entry.users === 0) {
      void ses.clearStorageData().catch(() => {})
      void ses.clearCache().catch(() => {})
    }
    return
  }
}

/** webPreferences for a hidden capture window in `ses`: sandboxed, no Node,
 *  no preload. Scripts stay on (see electron.ts). */
export function captureWebPreferences(
  ses: Session,
  extra: BrowserWindowConstructorOptions['webPreferences'] = {},
): NonNullable<BrowserWindowConstructorOptions['webPreferences']> {
  return {
    ...extra,
    session: ses,
    sandbox: true,
    contextIsolation: true,
    nodeIntegration: false,
    spellcheck: false,
  }
}

/** Per-window containment the session cannot install: no popups, WebRTC only
 *  through the dead proxy, and no beforeunload prompt nobody can answer. */
export function containCaptureWebContents(wc: WebContents): void {
  wc.setWindowOpenHandler(() => ({ action: 'deny' }))
  wc.setWebRTCIPHandlingPolicy('disable_non_proxied_udp')
  wc.on('will-prevent-unload', (event) => event.preventDefault())
}

/**
 * A hidden window in the caller's hardened capture session. The session is
 * released when the window closes (destroy() included), so the caller only
 * has to destroy the window.
 */
export async function openCaptureWindow(
  options: CaptureSessionOptions,
  windowOptions: Omit<BrowserWindowConstructorOptions, 'webPreferences'> = {},
): Promise<BrowserWindow> {
  const ses = await acquireCaptureSession(options)
  let win: BrowserWindow
  try {
    win = new BrowserWindow({
      show: false,
      ...windowOptions,
      webPreferences: captureWebPreferences(ses),
    })
  } catch (err) {
    releaseCaptureSession(ses)
    throw err
  }
  let released = false
  win.once('closed', () => {
    if (released) return
    released = true
    releaseCaptureSession(ses)
  })
  try {
    containCaptureWebContents(win.webContents)
  } catch (err) {
    if (!win.isDestroyed()) win.destroy()
    throw err
  }
  return win
}
