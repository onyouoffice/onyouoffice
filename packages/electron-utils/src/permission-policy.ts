/// Web permission policy for the app's default session.
///
/// Electron grants every permission request when no handler is set. Every
/// view here is the app's own page, but sub-frames can host untrusted content
/// (the HTML editor's preview runs a document's own scripts), so requests are
/// decided by this table instead of the default grant-all:
///
/// - sub-frames: only clipboard writes and fullscreen (a document's own copy
///   button or video player), nothing that reads, records or locates;
/// - main frames: the microphone for dictation and slide narration (audio
///   only: no feature asks for a camera), clipboard read for paste, fullscreen,
///   screen capture for slide recording, and requests Electron reports as
///   `unknown` (local font access); the permissions no feature uses are refused;
/// - a main frame that is not one of the app's own pages (a print or export
///   window loading document HTML from a temp file): nothing.
import type { Session } from 'electron'

export interface PermissionQuery {
  permission: string
  isMainFrame: boolean
  /** the requesting page is one of the app's own renderer pages */
  appPage: boolean
  /** `media` requests only: what the page asked for */
  mediaTypes?: readonly string[]
}

const SUBFRAME_ALLOWED = new Set(['clipboard-sanitized-write', 'fullscreen'])

const MAIN_FRAME_ALLOWED = new Set([
  'clipboard-read',
  'clipboard-sanitized-write',
  'fullscreen',
  'display-capture',
  'unknown',
])

export function permissionAllowed(query: PermissionQuery): boolean {
  if (query.isMainFrame && !query.appPage) return false
  if (!query.isMainFrame) return SUBFRAME_ALLOWED.has(query.permission)
  if (query.permission === 'media') {
    const types = query.mediaTypes ?? []
    return types.length > 0 && types.every((type) => type === 'audio')
  }
  return MAIN_FRAME_ALLOWED.has(query.permission)
}

// Symbol.for: one install per session even with several bundled copies
const INSTALLED = Symbol.for('genoffice.permission-policy-installed')

/**
 * After app ready: decide the session's permission requests with `permissionAllowed`.
 * `isAppPage` tells the app's own renderer URLs from anything else a window loads.
 */
export function installPermissionPolicy(
  session: Session,
  isAppPage: (url: string) => boolean,
): void {
  const holder = session as unknown as Record<symbol, boolean | undefined>
  if (holder[INSTALLED]) return
  holder[INSTALLED] = true
  session.setPermissionRequestHandler((_contents, permission, callback, details) => {
    const mediaTypes = 'mediaTypes' in details ? details.mediaTypes : undefined
    callback(
      permissionAllowed({
        permission,
        isMainFrame: details.isMainFrame,
        appPage: isAppPage(details.requestingUrl),
        ...(mediaTypes ? { mediaTypes } : {}),
      }),
    )
  })
}

/**
 * The app's own pages: the renderer scheme, files under the shell's renderer
 * folder, and (unpackaged) the dev servers on loopback.
 */
export function appPageMatcher(options: {
  rendererScheme: string
  rendererDir: string
  dev: boolean
}): (url: string) => boolean {
  const dir = options.rendererDir.replace(/\\/g, '/').replace(/\/+$/, '') + '/'
  return (raw) => {
    let url: URL
    try {
      url = new URL(raw)
    } catch {
      return false
    }
    if (url.protocol === `${options.rendererScheme}:`) return true
    if (url.protocol === 'file:') {
      let path = decodeURIComponent(url.pathname)
      // file:///C:/… on Windows
      if (/^\/[A-Za-z]:\//.test(path)) path = path.slice(1)
      return !path.split('/').includes('..') && path.toLowerCase().startsWith(dir.toLowerCase())
    }
    return (
      options.dev &&
      url.protocol === 'http:' &&
      (url.hostname === 'localhost' || url.hostname === '127.0.0.1')
    )
  }
}
