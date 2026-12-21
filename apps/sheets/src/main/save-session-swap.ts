/**
 * The save → reopen sequence of a workbook save, electron-free so its failure
 * paths can be tested with doubles.
 *
 * After a save the sidecar session still streams the pre-save bytes, so the
 * tab moves to a fresh session over the saved file. The saved bytes are
 * written to a staging file beside the target and opened by the engine
 * first; only a result that opens replaces the original, and the session the
 * save started from is retired last. Every failure before that point leaves
 * the original file as it was and the tab on a live session, so the next Save
 * can still run.
 */
import { randomBytes } from 'node:crypto'
import { dirname, extname, join } from 'node:path'

export interface SaveSessionSwapDeps<Opened, Mutation> {
  /** writes the saved workbook to `path` (patched snapshot, atomically) */
  write(path: string): Promise<Mutation>
  /**
   * opens a sidecar session over the bytes at `path` (the staging file), on
   * behalf of the target: the session and its file describe the target path
   */
  open(path: string): Promise<Opened>
  /** moves the staged file over the target (atomic rename) */
  promote(stagedPath: string, targetPath: string): Promise<void>
  /**
   * work that must succeed before the old session goes, run after the promote
   * (the CSV write-back of a CSV session); it may update the new session
   */
  afterPromote?(opened: Opened): Promise<void>
  /** closes a session `open` created that the tab will not move to */
  discardNew(opened: Opened): Promise<void>
  /**
   * the target now holds this save's bytes but the tab stays on its old
   * session: point that session's external-change guard at the new bytes,
   * or its next Save is refused as an outside edit of its own write
   */
  refreshOldDigest(): Promise<void>
  /** A quiet cell-only save can retain the original snapshot and journal.
   * Update its guard from the validated result before releasing that result. */
  keepOld?(opened: Opened): boolean
  /** drops the session this save started from: map entry, sidecar, temp files */
  retireOld(): Promise<void>
  /** best-effort removal of a leftover staging file */
  remove(path: string): Promise<void>
}

/// A short sibling name: the gateway's own temporary file is named after the
/// staging file, so a name derived from the target would grow a long one past
/// the file-system limit.
export function stagingPathFor(targetPath: string): string {
  return join(dirname(targetPath), `.~${randomBytes(6).toString('hex')}${extname(targetPath)}`)
}

export async function saveAndSwapSession<Opened, Mutation>(
  targetPath: string,
  deps: SaveSessionSwapDeps<Opened, Mutation>,
): Promise<{ opened: Opened; mutation: Mutation; kept?: true }> {
  const stagedPath = stagingPathFor(targetPath)
  let mutation: Mutation
  let opened: Opened
  try {
    mutation = await deps.write(stagedPath)
    opened = await deps.open(stagedPath)
  } catch (error) {
    await deps.remove(stagedPath).catch(() => undefined)
    throw error
  }
  try {
    await deps.promote(stagedPath, targetPath)
  } catch (error) {
    await deps.discardNew(opened).catch(() => undefined)
    await deps.remove(stagedPath).catch(() => undefined)
    throw error
  }
  if (deps.afterPromote) {
    try {
      await deps.afterPromote(opened)
    } catch (error) {
      await deps.discardNew(opened).catch(() => undefined)
      await deps.refreshOldDigest().catch(() => undefined)
      throw error
    }
  }
  if (deps.keepOld?.(opened)) {
    await deps.discardNew(opened).catch(() => undefined)
    return { opened, mutation, kept: true }
  }
  await deps.retireOld()
  return { opened, mutation }
}
