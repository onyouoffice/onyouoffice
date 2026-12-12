import { randomUUID } from 'node:crypto'
import { renameSync, unlinkSync } from 'node:fs'
import { lstat, mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const validId = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/

/** Untitled files have no path to authorize. Keep one private slot per Docs
 * renderer. Only the main process generates, enumerates and adopts slot IDs. */
export class UntitledRecovery {
  private slots = new Map<number, string>()
  private writing = new Set<string>()

  constructor(private readonly directory: () => string) {}

  private path(id: string): string {
    if (!validId.test(id)) throw new Error('Invalid recovery ID')
    return join(this.directory(), id + '.docx')
  }

  adopt(owner: number, id: string): void {
    if (!validId.test(id)) throw new Error('Invalid recovery ID')
    this.slots.set(owner, id)
  }

  clear(owner: number): void {
    const id = this.slots.get(owner)
    this.slots.delete(owner)
    if (id) this.discard(id)
  }

  discard(id: string): void {
    const path = this.path(id)
    try {
      unlinkSync(path)
    } catch {
      // The slot may not yet have finished its first write.
    }
  }

  async write(owner: number, snapshot: () => Promise<Buffer | null>): Promise<boolean> {
    const id = this.slots.get(owner) ?? randomUUID()
    if (this.writing.has(id)) return false
    this.slots.set(owner, id)
    this.writing.add(id)
    const path = this.path(id)
    const temp = path + '.' + randomUUID() + '.tmp'
    try {
      const bytes = await snapshot()
      if (!bytes || this.slots.get(owner) !== id) return false
      await mkdir(this.directory(), { recursive: true, mode: 0o700 })
      await writeFile(temp, bytes, { flag: 'wx', mode: 0o600 })
      // A save, password change or explicit discard invalidates even a write
      // already on its way to disk. Publish atomically after the final check.
      if (this.slots.get(owner) !== id) return false
      renameSync(temp, path)
      return true
    } finally {
      this.writing.delete(id)
      await unlink(temp).catch(() => {})
    }
  }

  async available(maxBytes: number): Promise<{ id: string; modified: Date }[]> {
    const files = await readdir(this.directory(), { withFileTypes: true }).catch(() => [])
    const active = new Set(this.slots.values())
    const result: { id: string; modified: Date }[] = []
    for (const file of files) {
      if (!file.isFile() || !file.name.endsWith('.docx')) continue
      const id = file.name.slice(0, -5)
      if (!validId.test(id) || active.has(id)) continue
      const info = await lstat(this.path(id)).catch(() => null)
      if (info?.isFile() && info.size > 0 && info.size <= maxBytes) {
        result.push({ id, modified: info.mtime })
      }
    }
    return result.sort((a, b) => b.modified.getTime() - a.modified.getTime())
  }

  async read(id: string, maxBytes: number): Promise<Buffer | null> {
    const path = this.path(id)
    const info = await lstat(path)
    if (!info.isFile() || info.size > maxBytes) return null
    return readFile(path)
  }
}
