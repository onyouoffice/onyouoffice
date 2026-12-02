/**
 * What the empty side's picker lists (SplitSidePicker): the other open
 * documents first, then recent files not already open. Pure, for tests.
 */
import type { RecentEntry } from '../../shared/home-api'
import type { TabSummary } from '../../shared/tabs-api'

/** recent files shown in the picker */
export const PICKER_RECENT_LIMIT = 6

export interface SidePickerModel {
  /** open document tabs that can move to the right half */
  openTabs: TabSummary[]
  /** recent files, newest first, that are not open in a tab */
  recents: RecentEntry[]
}

/**
 * `leftId` is the tab on the left half; it is never offered for the right.
 * Home and the manual are not documents. Recents skip missing files and any
 * file already open in a tab (it is listed under the open tabs instead).
 */
export function sidePickerModel(
  tabs: readonly TabSummary[],
  leftId: string | undefined,
  recents: readonly RecentEntry[],
  recentLimit = PICKER_RECENT_LIMIT,
): SidePickerModel {
  const openTabs = tabs.filter((t) => t.id !== leftId && t.kind !== 'home' && t.kind !== 'help')
  const openPaths = new Set(tabs.flatMap((t) => (t.filePath ? [t.filePath] : [])))
  return {
    openTabs,
    recents: recents.filter((r) => !r.missing && !openPaths.has(r.path)).slice(0, recentLimit),
  }
}
