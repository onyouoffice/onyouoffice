import { randomUUID } from 'node:crypto'
import { open, rename, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { noteOwnFileWrite } from '@genoffice/electron-utils/own-file-write'

/** CSV originals and the last good recovery copy must never be truncated
 * in place, even when a filesystem refuses rename-over-existing. */
export async function replaceByRename(
  path: string,
  write: (staged: string) => Promise<void>,
  check?: () => Promise<void>,
): Promise<void> {
  // A leading dot can make the final document hidden on macOS SMB shares.
  const staged = join(dirname(path), `save-${randomUUID()}.tmp`)
  try {
    await write(staged)
    const file = await open(staged, 'r+')
    try {
      await file.sync()
    } finally {
      await file.close()
    }
    await check?.()
    noteOwnFileWrite(path, staged)
    await rename(staged, path)
  } finally {
    await rm(staged, { force: true }).catch(() => {})
  }
}

/** Keep existing access bits when a CSV is replaced. */
export async function writeCsvSafely(
  path: string,
  bytes: Buffer,
  check?: () => Promise<void>,
): Promise<void> {
  const mode = await stat(path).then(
    (info) => info.mode & 0o777,
    (error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return 0o600
      throw error
    },
  )
  await replaceByRename(path, (staged) => writeFile(staged, bytes, { flag: 'wx', mode }), check)
}
