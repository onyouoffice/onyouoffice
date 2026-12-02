/**
 * Where an AI "replace the whole deck" run saves its result.
 *
 * Upstream writes a replaced deck to a new draft file so the file the reader
 * opened survives. One case is not a reader's file: an untitled deck that was
 * just given its first name from outside the editor (the chat's rename saves a
 * never-saved deck under the asked-for name). If the AI then replaces that
 * still-unedited deck, writing a second draft leaves the named file behind and
 * the tab moves to a file under the deck's title. Only that case reuses the
 * named path; every other deck keeps the upstream behaviour.
 */
export interface FirstNamed {
  /** the path the untitled deck was first saved to */
  path: string
  /** undo depth at that save; any later edit moves it */
  undoDepth: number
}

export function replaceDraftPath(
  old: { path: string; undoStack: readonly unknown[]; firstNamed?: FirstNamed } | undefined,
  dirty: boolean,
): string | undefined {
  const named = old?.firstNamed
  if (!old || !named || dirty) return undefined
  if (named.path !== old.path || named.undoDepth !== old.undoStack.length) return undefined
  return named.path
}
