/**
 * Which documents belong to a Home chat conversation, and what clicking that
 * conversation again reopens. A conversation remembers every file it created,
 * edited or read through its tools (newest last, as the project store keeps
 * them); reopening shows at most two of them and lists the rest.
 */

/** documents a past conversation opens by itself; the rest are listed */
export const REOPEN_CHAT_DOCUMENTS_MAX = 2

/** the record after the conversation used `path` again: once each, newest last */
export function touchChatDocument(documents: readonly string[], path: string): string[] {
  return [...documents.filter((p) => p !== path), path]
}

/** the record with `path` added when it is not there yet (its place is kept otherwise) */
export function addChatDocument(documents: readonly string[], path: string): string[] {
  return documents.includes(path) ? [...documents] : [...documents, path]
}

/**
 * The record after the conversation renamed `from` to `to`: the old path is
 * gone and the new one is the newest (a rename is a use). A record that never
 * had the old path still gains the new one.
 */
export function renameChatDocument(
  documents: readonly string[],
  from: string,
  to: string,
): string[] {
  return touchChatDocument(
    documents.filter((p) => p !== from),
    to,
  )
}

export interface ReopenTarget {
  path: string
  /** the tab already showing this file: it is activated, not opened again */
  tabId?: string
}

export interface ChatReopenPlan {
  /** shown by the click, most recently used first */
  targets: ReopenTarget[]
  /** the conversation's other existing documents, most recently used first */
  others: string[]
  /** remembered files that no longer exist (kept in the record) */
  missing: string[]
}

/**
 * What clicking a past conversation shows: its most recently used existing
 * documents up to `max` (an open one is reused), the others to list, and the
 * missing ones to name. With nothing remembered yet, the open tab the chat
 * made is shown.
 */
export function planChatReopen(
  tabs: readonly { id: string; chat?: string; filePath?: string }[],
  chatId: string,
  documents: readonly string[],
  missing: ReadonlySet<string>,
  max = REOPEN_CHAT_DOCUMENTS_MAX,
): ChatReopenPlan {
  const newestFirst = [...documents].reverse()
  const gone = newestFirst.filter((path) => missing.has(path))
  const present = newestFirst.filter((path) => !missing.has(path))
  const tabFor = (path: string) => tabs.find((tab) => tab.filePath === path)
  const targets: ReopenTarget[] = present.slice(0, max).map((path) => {
    const tab = tabFor(path)
    return tab ? { path, tabId: tab.id } : { path }
  })
  if (documents.length === 0) {
    const made = [...tabs].reverse().find((tab) => tab.chat === chatId)
    if (made?.filePath) targets.push({ path: made.filePath, tabId: made.id })
    else if (made) targets.push({ path: '', tabId: made.id })
  }
  return { targets, others: present.slice(max), missing: gone }
}

/**
 * The tabs a previous conversation opened by itself that switching to another
 * one closes: still open, without unsaved changes, and not about to be shown
 * by the conversation the user switched to. A tab the user opened is never in
 * `autoOpened`, so it is never closed here.
 */
export function autoOpenedTabsToClose(
  autoOpened: ReadonlySet<string>,
  tabs: readonly { id: string; filePath?: string }[],
  dirtyIds: ReadonlySet<string>,
  keepPaths: ReadonlySet<string>,
): string[] {
  return tabs
    .filter(
      (tab) =>
        autoOpened.has(tab.id) &&
        !dirtyIds.has(tab.id) &&
        !(tab.filePath !== undefined && keepPaths.has(tab.filePath)),
    )
    .map((tab) => tab.id)
}

/** a path's file name, for the chat's lines about its documents */
export function documentName(path: string): string {
  return path.split(/[\\/]/).pop() || path
}
