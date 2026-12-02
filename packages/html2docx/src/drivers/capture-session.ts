/**
 * The session a hidden capture window runs in. The HTML it renders is
 * untrusted (an altChunk inside a received .docx, AI-generated markup), and
 * the converter needs scripts on, so the page itself is contained instead:
 *
 * - an in-memory partition reserved for the caller (nothing persists to disk,
 *   and no cookie, cache or storage of the app's own session is visible);
 * - no network: only local schemes load, so a document cannot reach a server
 *   (tracking pixels, fonts or scripts from the web, WebSocket beacons);
 * - every permission request and check is refused, and downloads are cancelled.
 */
import type { Session } from 'electron'

/** Schemes a capture page may load: the document file itself, inline data and
 *  object URLs the page builds, and the blank page the driver starts on. */
export const CAPTURE_LOCAL_SCHEMES: readonly string[] = ['file:', 'data:', 'blob:', 'about:']

/** Default partition when the caller does not reserve its own. */
export const DEFAULT_CAPTURE_PARTITION = 'html2docx-capture'

export type CaptureProtocolHandler = (request: Request) => Response | Promise<Response>

export interface CaptureSessionOptions {
  /** In-memory partition name. Must not start with `persist:`. */
  partition?: string
  /** Custom schemes (without the colon) the caller's pages need, served in this
   *  session by the given handler, e.g. `html-asset` for an HTML document's
   *  relative images. Only the first registration for a partition applies. */
  protocols?: Readonly<Record<string, CaptureProtocolHandler>>
}

/** True when a capture page may load `url`: a local scheme or one of `extraSchemes`. */
export function isAllowedCaptureUrl(url: string, extraSchemes: readonly string[] = []): boolean {
  let protocol: string
  try {
    protocol = new URL(url).protocol
  } catch {
    return false
  }
  if (CAPTURE_LOCAL_SCHEMES.includes(protocol)) return true
  return extraSchemes.some((scheme) => `${scheme.toLowerCase()}:` === protocol)
}

/** The subset of Electron's Session the hardening uses (structural, for tests). */
export type CaptureSession = Pick<
  Session,
  | 'webRequest'
  | 'setPermissionRequestHandler'
  | 'setPermissionCheckHandler'
  | 'setDevicePermissionHandler'
  | 'on'
  | 'protocol'
>

export function assertInMemoryPartition(partition: string): void {
  if (!partition || partition.startsWith('persist:')) {
    throw new Error(`capture partition must be in-memory: ${JSON.stringify(partition)}`)
  }
}

/**
 * Install the capture policy on `ses`. Run once per session: Electron keeps a
 * session for the whole process, and listeners would otherwise stack.
 */
export function hardenCaptureSession(
  ses: CaptureSession,
  protocols: Readonly<Record<string, CaptureProtocolHandler>> = {},
): void {
  const extraSchemes = Object.keys(protocols)
  for (const [scheme, handler] of Object.entries(protocols)) {
    ses.protocol.handle(scheme, handler)
  }
  ses.webRequest.onBeforeRequest((details, callback) => {
    callback({ cancel: !isAllowedCaptureUrl(details.url, extraSchemes) })
  })
  ses.setPermissionRequestHandler((_wc, _permission, callback) => callback(false))
  ses.setPermissionCheckHandler(() => false)
  ses.setDevicePermissionHandler(() => false)
  ses.on('will-download', (event) => event.preventDefault())
}
