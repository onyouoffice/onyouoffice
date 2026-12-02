import { useLayoutEffect, useState, type RefObject } from 'react'

/**
 * Word-style ribbon tab overflow: tabs never shrink or ellipsize. As many
 * whole tabs as fit stay in the row in their normal order; the rest move into
 * a "More tabs" menu placed right after the last visible tab. The active tab
 * always stays visible, taking the place of the last non-active visible tab.
 */

export interface TabFitInput {
  /** Natural width of each tab, in row order. */
  widths: readonly number[]
  /** Width the tabs and the More button may use. */
  available: number
  /** Index of the active tab, or -1 when none of these tabs is active. */
  active: number
  /** Width of the More button, needed only when something overflows. */
  moreWidth: number
  /** Flex gap between neighbouring items. */
  gap?: number
}

export interface TabFit {
  visible: number[]
  hidden: number[]
}

function rowWidth(widths: readonly number[], indices: readonly number[], gap: number): number {
  if (indices.length === 0) return 0
  return indices.reduce((sum, i) => sum + widths[i], 0) + gap * (indices.length - 1)
}

export function fitTabs({ widths, available, active, moreWidth, gap = 0 }: TabFitInput): TabFit {
  const all = widths.map((_, i) => i)
  if (rowWidth(widths, all, gap) <= available) return { visible: all, hidden: [] }

  // something overflows, so the More button and its gap take room first
  const budget = available - moreWidth - gap
  const visible: number[] = []
  for (const i of all) {
    if (rowWidth(widths, [...visible, i], gap) > budget) break
    visible.push(i)
  }

  if (active >= 0 && active < widths.length && !visible.includes(active)) {
    // drop tabs from the end until the active one fits; it stays even if alone
    while (visible.length > 0 && rowWidth(widths, [...visible, active], gap) > budget) {
      visible.pop()
    }
    visible.push(active)
    visible.sort((a, b) => a - b)
  }

  return { visible, hidden: all.filter((i) => !visible.includes(i)) }
}

/**
 * Watches the tab list and returns the ids that do not fit. Every tab button
 * stays in the DOM (overflowed ones out of flow and invisible) so its natural
 * width can always be read; a ResizeObserver on the list and on each tab
 * re-runs the fit when the row resizes or a label, language or font changes.
 */
export function useTabOverflow(
  listRef: RefObject<HTMLElement | null>,
  ids: readonly string[],
  activeId: string,
): string[] {
  const [hidden, setHidden] = useState<string[]>([])
  const idsKey = ids.join('|')

  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const measure = () => {
      const byId = new Map<string, HTMLElement>()
      for (const el of list.querySelectorAll<HTMLElement>('[data-tab-slot]')) {
        byId.set(el.dataset.tabSlot ?? '', el)
      }
      const more = list.querySelector<HTMLElement>('[data-tab-slot-more]')
      const gap = parseFloat(getComputedStyle(list).columnGap) || 0
      const fit = fitTabs({
        widths: ids.map((id) => byId.get(id)?.offsetWidth ?? 0),
        available: list.clientWidth,
        active: ids.indexOf(activeId),
        moreWidth: more?.offsetWidth ?? 0,
        gap,
      })
      const next = fit.hidden.map((i) => ids[i])
      setHidden((prev) =>
        prev.length === next.length && prev.every((id, i) => id === next[i]) ? prev : next,
      )
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(list)
    for (const el of list.querySelectorAll('[data-tab-slot], [data-tab-slot-more]')) ro.observe(el)
    return () => ro.disconnect()
    // ids is captured through idsKey; the effect re-runs when the tab set or active tab changes
  }, [listRef, idsKey, activeId])

  return hidden
}
