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

/** A chat lists its files newest first. Only a file click opens a tab. */
export function chatFileLinks(documents: readonly string[], missing: ReadonlySet<string>) {
  const newest = [...documents].reverse()
  return {
    others: newest.filter((path) => !missing.has(path)),
    missing: newest.filter((path) => missing.has(path)),
  }
}

/** a path's file name, for the chat's lines about its documents */
export function documentName(path: string): string {
  return path.split(/[\\/]/).pop() || path
}
