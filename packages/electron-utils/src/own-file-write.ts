/**
 * Tells the rest of the main process that the app itself is about to replace a
 * file by renaming a finished temp over it.
 *
 * A rename gives the target a new inode and creation time, the same thing that
 * happens when the file is deleted outside the app and a different one is
 * created at its path. Whatever remembers a file by its identity (the AI chat
 * bound to a document, see project-store) listens here so the app's own saves
 * do not look like a replacement.
 *
 * The channel lives on globalThis under a registered symbol, so a writer in a
 * package that does not depend on this one (xlsx-gateway) can reach it with one
 * line, and two bundled copies of this module still share one set of listeners.
 * Outside the app (the CLI, tests) nobody listens and a notice is a no-op.
 */

/** `target` is about to be replaced by `staged`, a finished temp in the same directory. */
export type OwnFileWriteListener = (target: string, staged: string) => void

interface OwnFileWriteChannel {
  listeners: Set<OwnFileWriteListener>
  notify(target: string, staged: string): void
}

export const OWN_FILE_WRITE_CHANNEL = Symbol.for('onyouoffice.own-file-write')

function channel(): OwnFileWriteChannel {
  const scope = globalThis as { [OWN_FILE_WRITE_CHANNEL]?: OwnFileWriteChannel }
  let existing = scope[OWN_FILE_WRITE_CHANNEL]
  if (!existing) {
    const listeners = new Set<OwnFileWriteListener>()
    existing = {
      listeners,
      notify(target, staged) {
        for (const listener of listeners) {
          try {
            listener(target, staged)
          } catch (error) {
            // a listener must never fail the save it is told about
            console.warn('[own-file-write] listener failed:', error)
          }
        }
      },
    }
    scope[OWN_FILE_WRITE_CHANNEL] = existing
  }
  return existing
}

/**
 * Call right before `rename(staged, target)`, while both files still exist.
 * Synchronous and never throws.
 */
export function noteOwnFileWrite(target: string, staged: string): void {
  channel().notify(target, staged)
}

/** Returns the unsubscribe function. */
export function onOwnFileWrite(listener: OwnFileWriteListener): () => void {
  const { listeners } = channel()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
