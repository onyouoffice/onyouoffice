import { isAbsolute, relative } from 'node:path'

/** Longest detail text sent to a card; the rest is cut with an ellipsis. */
export const DETAIL_LIMIT = 2_000

export function clip(text: string, limit = DETAIL_LIMIT): string {
  const value = text.trim()
  return value.length > limit ? `${value.slice(0, limit)}…` : value
}

/** A path inside the session folder is shown relative to it. */
export function displayPath(cwd: string, path: unknown): string {
  if (typeof path !== 'string' || !path) return ''
  if (!isAbsolute(path)) return path
  const rel = relative(cwd, path)
  return rel && !rel.startsWith('..') && !isAbsolute(rel) ? rel : path
}
