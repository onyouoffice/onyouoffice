/**
 * Home file-list selection helpers: Shift-click ranges and the two-file
 * "Open side by side" action. Pure, for tests.
 */

/**
 * Shift-click: select every row from `anchor` to `target` in display order,
 * added to what is already selected. Without a usable anchor only `target`
 * is added.
 */
export function rangeSelection(
  order: readonly string[],
  anchor: string | null,
  target: string,
  current: ReadonlySet<string>,
): Set<string> {
  const next = new Set(current)
  const to = order.indexOf(target)
  const from = anchor === null ? -1 : order.indexOf(anchor)
  if (to < 0) return next
  if (from < 0) {
    next.add(target)
    return next
  }
  const [lo, hi] = from <= to ? [from, to] : [to, from]
  for (let i = lo; i <= hi; i++) next.add(order[i]!)
  return next
}

export type SideBySideState =
  /** fewer than two files selected, or one of two is missing on disk: not offered */
  | { kind: 'hidden' }
  /** exactly two openable files: these, in display order */
  | { kind: 'ready'; paths: [string, string] }
  /** three or more selected: offered disabled, with the two-file hint */
  | { kind: 'tooMany' }

/** whether the selection can open as a side-by-side pair */
export function sideBySideState(
  selected: readonly string[],
  entries: readonly { path: string; missing?: boolean }[],
): SideBySideState {
  if (selected.length < 2) return { kind: 'hidden' }
  if (selected.length > 2) return { kind: 'tooMany' }
  const [first, second] = selected as [string, string]
  const missing = (path: string) => entries.find((e) => e.path === path)?.missing === true
  if (missing(first) || missing(second)) return { kind: 'hidden' }
  return { kind: 'ready', paths: [first, second] }
}
