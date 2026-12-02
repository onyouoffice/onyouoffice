/**
 * "Open to the side": what the shell renderer may ask the main process to put
 * on the right half of a split. Used by the tab strip's split button picker
 * (the empty right pane) and by Home's "Open to the side" / "Open side by
 * side". Pure and Electron-free so the main-side validation is unit-tested.
 */

/** the blank documents the picker can create on the empty side */
export type SideNewKind = 'docx' | 'xlsx' | 'pptx' | 'md' | 'html' | 'pdf'

export const SIDE_NEW_KINDS: readonly SideNewKind[] = ['docx', 'xlsx', 'pptx', 'md', 'html', 'pdf']

export type SideOpenRequest =
  /** an open tab moves to the right half */
  | { type: 'tab'; id: string }
  /** a new blank document opens on the right half */
  | { type: 'new'; kind: SideNewKind }
  /** a file (recent row, Home row) opens on the right half */
  | { type: 'path'; path: string }
  /** the Open dialog, one file, which opens on the right half */
  | { type: 'dialog' }
  /** two files opened together, the first on the left (Home multi-select) */
  | { type: 'pair'; paths: [string, string] }

/** the same bound the home open-path channel uses */
const MAX_PATH_CHARS = 4096
const MAX_TAB_ID_CHARS = 64

function cleanPath(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const path = raw.trim()
  return path && path.length <= MAX_PATH_CHARS ? path : null
}

/** Validate a renderer payload; null for anything malformed. */
export function parseSideOpenRequest(raw: unknown): SideOpenRequest | null {
  if (!raw || typeof raw !== 'object') return null
  const req = raw as Record<string, unknown>
  switch (req.type) {
    case 'tab':
      return typeof req.id === 'string' && req.id && req.id.length <= MAX_TAB_ID_CHARS
        ? { type: 'tab', id: req.id }
        : null
    case 'new':
      return (SIDE_NEW_KINDS as readonly unknown[]).includes(req.kind)
        ? { type: 'new', kind: req.kind as SideNewKind }
        : null
    case 'path': {
      const path = cleanPath(req.path)
      return path ? { type: 'path', path } : null
    }
    case 'dialog':
      return { type: 'dialog' }
    case 'pair': {
      if (!Array.isArray(req.paths) || req.paths.length !== 2) return null
      const first = cleanPath(req.paths[0])
      const second = cleanPath(req.paths[1])
      if (!first || !second || first === second) return null
      return { type: 'pair', paths: [first, second] }
    }
    default:
      return null
  }
}
