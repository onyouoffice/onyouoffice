/**
 * The user's personal skills library, kept as plain files.
 *
 *     <root>/index.json              order, enabled flag, timestamps
 *     <root>/skills/<id>/SKILL.md    the skill itself, portable
 *
 * Each SKILL.md is a normal skill file the user can open, edit or copy to
 * another agent tool. The index holds only what does not belong in a portable
 * file (enabled state and timestamps) plus the order.
 *
 * ## Safety
 *
 * - Every id that reaches a path is checked against the id allowlist, and the
 *   path is checked to stay under the root. Ids from imported files and from
 *   `index.json` are treated as untrusted too.
 * - Every write goes to a temporary file that is then renamed over the
 *   target, so a crash leaves the old file or the new one, never half of one.
 * - Operations run one at a time through a queue.
 * - On upsert the SKILL.md is written before the index; on remove the index is
 *   updated before the file is deleted. A crash in between leaves an orphaned
 *   file, which `list` ignores, never an index entry pointing at nothing.
 * - An unreadable index is reported, never replaced with an empty one.
 *
 * Disk access goes through `SkillStoreFs`, so this module stays free of
 * `node:` imports. `createNodeSkillStoreFs` (in `./node-fs`) supplies the
 * real implementation.
 */

import {
  assertSkillId,
  formatIssues,
  isValidSkillId,
  parseSkillMd,
  serializeSkillMd,
  validateSkill,
} from './manifest'
import type { SkillDefinition } from './types'

/** the slice of a file system the store needs */
export interface SkillStoreFs {
  /** rejects with an error whose `code` is `ENOENT` when the file is missing */
  readFile(path: string): Promise<string>
  /**
   * With `exclusive`, creates the file and fails (code `EEXIST`) if it already
   * exists — `O_CREAT | O_EXCL`, the `wx` flag in Node.
   */
  writeFile(path: string, data: string, opts?: { exclusive?: boolean }): Promise<void>
  /** replaces `to` if it exists */
  rename(from: string, to: string): Promise<void>
  mkdir(path: string): Promise<void>
  /** recursive, and quiet when the path does not exist */
  rm(path: string): Promise<void>
  /**
   * The canonical form of the root (absolute, symlinks resolved), used to give
   * every store on the same directory one shared write queue. Defaults to the
   * root string with trailing separators removed.
   */
  canonicalRoot?(root: string): string
}

/**
 * One queue per library directory, shared by every store instance in this
 * process, so two instances on the same root cannot interleave their
 * read-modify-write of `index.json`.
 */
const rootQueues = new Map<string, Promise<void>>()

function enqueue<T>(key: string, task: () => Promise<T>): Promise<T> {
  const prev = rootQueues.get(key) ?? Promise.resolve()
  const next = prev.then(task, task)
  const tail = next.then(
    () => undefined,
    () => undefined,
  )
  rootQueues.set(key, tail)
  // drop the entry once idle, unless a later task has queued behind it
  void tail.then(() => {
    if (rootQueues.get(key) === tail) rootQueues.delete(key)
  })
  return next
}

/** an unguessable suffix for temporary files */
function randomSuffix(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto
  if (c?.randomUUID) return c.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`
}

export interface PersonalSkill extends SkillDefinition {
  scope: 'personal'
  enabled: boolean
  createdAt: string
  updatedAt: string
}

export type ImportConflictPolicy = 'skip' | 'overwrite' | 'rename'

export interface ImportOptions {
  /** what to do when the id already exists (default `skip`) */
  onConflict?: ImportConflictPolicy
}

export interface ImportReport {
  imported: string[]
  skipped: { id?: string; index?: number; reason: string }[]
}

export interface PersonalSkillStoreOptions {
  /** directory that holds the library */
  root: string
  fs: SkillStoreFs
  /** clock, injectable for tests */
  now?: () => Date
}

export const PERSONAL_INDEX_FORMAT = 'onyou-personal-skills'
export const PERSONAL_EXPORT_FORMAT = 'onyou-skills-export'
export const PERSONAL_IMPORT_MAX_BYTES = 5 * 1024 * 1024
export const PERSONAL_IMPORT_MAX_SKILLS = 1000

export class PersonalSkillStoreError extends Error {
  override name = 'PersonalSkillStoreError'
}

interface IndexEntry {
  id: string
  enabled: boolean
  createdAt: string
  updatedAt: string
}

interface IndexFile {
  format: typeof PERSONAL_INDEX_FORMAT
  version: 1
  skills: IndexEntry[]
}

const isMissing = (e: unknown) =>
  typeof e === 'object' && e !== null && (e as { code?: unknown }).code === 'ENOENT'

function trimSlashes(path: string): string {
  return path.replace(/[\\/]+$/, '')
}

export class PersonalSkillStore {
  readonly root: string
  private readonly fs: SkillStoreFs
  private readonly now: () => Date
  private readonly queueKey: string

  constructor(opts: PersonalSkillStoreOptions) {
    if (!opts.root || !opts.root.trim())
      throw new PersonalSkillStoreError('A root directory is required')
    this.root = trimSlashes(opts.root)
    this.fs = opts.fs
    this.now = opts.now ?? (() => new Date())
    this.queueKey = this.fs.canonicalRoot?.(this.root) ?? this.root
  }

  // -- public API -----------------------------------------------------------

  /** every readable skill, in library order */
  list(): Promise<PersonalSkill[]> {
    return this.run(async () => {
      const index = await this.readIndex()
      const out: PersonalSkill[] = []
      for (const entry of index.skills) {
        const skill = await this.readSkill(entry)
        if (skill) out.push(skill)
      }
      return out
    })
  }

  get(id: string): Promise<PersonalSkill | null> {
    return this.run(async () => {
      assertSkillId(id)
      const entry = (await this.readIndex()).skills.find((e) => e.id === id)
      return entry ? this.readSkill(entry) : null
    })
  }

  /** creates or replaces a skill; the scope is always `personal` */
  upsert(input: SkillDefinition | unknown): Promise<PersonalSkill> {
    const res = validateSkill(input, { forceScope: 'personal' })
    if (!res.ok)
      return Promise.reject(
        new PersonalSkillStoreError(`Invalid skill: ${formatIssues(res.issues)}`),
      )
    return this.run(() => this.write(res.value, 'overwrite').then((r) => r.skill))
  }

  /** true when something was removed */
  remove(id: string): Promise<boolean> {
    return this.run(async () => {
      assertSkillId(id)
      const index = await this.readIndex()
      const next = index.skills.filter((e) => e.id !== id)
      if (next.length === index.skills.length) return false
      await this.writeIndex({ ...index, skills: next })
      await this.fs.rm(this.skillDir(id))
      return true
    })
  }

  setEnabled(id: string, enabled: boolean): Promise<PersonalSkill> {
    return this.run(async () => {
      assertSkillId(id)
      const index = await this.readIndex()
      const entry = index.skills.find((e) => e.id === id)
      if (!entry) throw new PersonalSkillStoreError(`No personal skill "${id}"`)
      entry.enabled = enabled
      entry.updatedAt = this.now().toISOString()
      await this.writeIndex(index)
      const skill = await this.readSkill(entry)
      if (!skill) throw new PersonalSkillStoreError(`Skill file for "${id}" is missing or invalid`)
      return skill
    })
  }

  /** a single skill as a portable SKILL.md */
  async exportSkillMd(id: string): Promise<string> {
    const skill = await this.get(id)
    if (!skill) throw new PersonalSkillStoreError(`No personal skill "${id}"`)
    return serializeSkillMd(toDefinition(skill))
  }

  /** the whole library as one JSON document */
  async exportJson(): Promise<string> {
    const skills = await this.list()
    return JSON.stringify(
      {
        format: PERSONAL_EXPORT_FORMAT,
        version: 1,
        exportedAt: this.now().toISOString(),
        skills: skills.map(toDefinition),
      },
      null,
      2,
    )
  }

  importSkillMd(source: string, opts: ImportOptions & { id?: string } = {}): Promise<ImportReport> {
    if (source.length > PERSONAL_IMPORT_MAX_BYTES) {
      return Promise.resolve({ imported: [], skipped: [{ reason: 'file is too large' }] })
    }
    if (opts.id !== undefined && !isValidSkillId(opts.id)) {
      return Promise.resolve({ imported: [], skipped: [{ id: opts.id, reason: 'invalid id' }] })
    }
    const res = parseSkillMd(source, { forceScope: 'personal' })
    if (!res.ok)
      return Promise.resolve({ imported: [], skipped: [{ reason: formatIssues(res.issues) }] })
    const skill = opts.id ? { ...res.value, id: opts.id } : res.value
    return this.run(() => this.importMany([skill], opts.onConflict ?? 'skip', []))
  }

  /** accepts an `exportJson` document, a bare array of skills, or a single skill object */
  importJson(source: string, opts: ImportOptions = {}): Promise<ImportReport> {
    if (source.length > PERSONAL_IMPORT_MAX_BYTES) {
      return Promise.resolve({ imported: [], skipped: [{ reason: 'file is too large' }] })
    }
    let data: unknown
    try {
      data = JSON.parse(source)
    } catch {
      return Promise.resolve({ imported: [], skipped: [{ reason: 'not valid JSON' }] })
    }
    const list: unknown[] = Array.isArray(data)
      ? data
      : typeof data === 'object' &&
          data !== null &&
          Array.isArray((data as { skills?: unknown }).skills)
        ? (data as { skills: unknown[] }).skills
        : [data]
    if (list.length > PERSONAL_IMPORT_MAX_SKILLS) {
      return Promise.resolve({
        imported: [],
        skipped: [{ reason: `more than ${PERSONAL_IMPORT_MAX_SKILLS} skills` }],
      })
    }
    const valid: SkillDefinition[] = []
    const skipped: ImportReport['skipped'] = []
    list.forEach((raw, index) => {
      const res = validateSkill(raw, { forceScope: 'personal' })
      if (res.ok) valid.push(res.value)
      else {
        const id =
          typeof (raw as { id?: unknown })?.id === 'string' ? (raw as { id: string }).id : undefined
        skipped.push({ id, index, reason: formatIssues(res.issues) })
      }
    })
    return this.run(() => this.importMany(valid, opts.onConflict ?? 'skip', skipped))
  }

  // -- internals ------------------------------------------------------------

  private run<T>(task: () => Promise<T>): Promise<T> {
    return enqueue(this.queueKey, task)
  }

  private async importMany(
    skills: SkillDefinition[],
    policy: ImportConflictPolicy,
    skipped: ImportReport['skipped'],
  ): Promise<ImportReport> {
    const imported: string[] = []
    for (const skill of skills) {
      const r = await this.write(skill, policy)
      if (r.written) imported.push(r.skill.id)
      else skipped.push({ id: skill.id, reason: 'a skill with this id already exists' })
    }
    return { imported, skipped }
  }

  /** must run inside the queue */
  private async write(
    input: SkillDefinition,
    policy: ImportConflictPolicy,
  ): Promise<{ written: boolean; skill: PersonalSkill }> {
    const index = await this.readIndex()
    let id = assertSkillId(input.id)
    let existing = index.skills.find((e) => e.id === id)
    if (existing && policy === 'skip') {
      return {
        written: false,
        skill: (await this.readSkill(existing)) ?? fallbackSkill(input, existing),
      }
    }
    if (existing && policy === 'rename') {
      id = uniqueId(id, new Set(index.skills.map((e) => e.id)))
      existing = undefined
    }
    const stamp = this.now().toISOString()
    const enabled = input.enabled ?? existing?.enabled ?? true
    const entry: IndexEntry = {
      id,
      enabled,
      createdAt: existing?.createdAt ?? stamp,
      updatedAt: stamp,
    }
    const def: SkillDefinition = { ...input, id, scope: 'personal' }
    delete def.enabled

    const md = serializeSkillMd(def)
    // never write a file that would not read back as the same skill
    const check = parseSkillMd(md, { forceScope: 'personal', id })
    if (!check.ok || serializeSkillMd(check.value) !== md) {
      throw new PersonalSkillStoreError(`Skill "${id}" does not survive SKILL.md serialization`)
    }
    await this.fs.mkdir(this.skillDir(id))
    await this.atomicWrite(this.skillFile(id), md)
    const skills = existing
      ? index.skills.map((e) => (e.id === id ? entry : e))
      : [...index.skills, entry]
    await this.writeIndex({ ...index, skills })
    return { written: true, skill: { ...def, scope: 'personal', ...entry } }
  }

  private async readSkill(entry: IndexEntry): Promise<PersonalSkill | null> {
    let text: string
    try {
      text = await this.fs.readFile(this.skillFile(entry.id))
    } catch (e) {
      if (isMissing(e)) return null
      throw e
    }
    const res = parseSkillMd(text, { forceScope: 'personal', id: entry.id })
    if (!res.ok) return null
    const { enabled: _ignored, ...rest } = res.value
    return { ...rest, scope: 'personal', ...entry }
  }

  private async readIndex(): Promise<IndexFile> {
    let text: string
    try {
      text = await this.fs.readFile(this.indexFile())
    } catch (e) {
      if (isMissing(e)) return { format: PERSONAL_INDEX_FORMAT, version: 1, skills: [] }
      throw e
    }
    let data: unknown
    try {
      data = JSON.parse(text)
    } catch {
      throw new PersonalSkillStoreError(`Personal skills index is unreadable: ${this.indexFile()}`)
    }
    const d = data as Partial<IndexFile> | null
    if (!d || d.format !== PERSONAL_INDEX_FORMAT || d.version !== 1 || !Array.isArray(d.skills)) {
      throw new PersonalSkillStoreError(
        `Personal skills index has an unknown format: ${this.indexFile()}`,
      )
    }
    const seen = new Set<string>()
    const skills: IndexEntry[] = []
    for (const raw of d.skills as unknown[]) {
      const e = raw as Partial<IndexEntry> | null
      // an id that fails the allowlist is never turned into a path
      if (!e || !isValidSkillId(e.id) || seen.has(e.id)) continue
      seen.add(e.id)
      skills.push({
        id: e.id,
        enabled: e.enabled !== false,
        createdAt: typeof e.createdAt === 'string' ? e.createdAt : '',
        updatedAt: typeof e.updatedAt === 'string' ? e.updatedAt : '',
      })
    }
    return { format: PERSONAL_INDEX_FORMAT, version: 1, skills }
  }

  private writeIndex(index: IndexFile): Promise<void> {
    return this.fs
      .mkdir(this.root)
      .then(() => this.atomicWrite(this.indexFile(), `${JSON.stringify(index, null, 2)}\n`))
  }

  private async atomicWrite(path: string, data: string): Promise<void> {
    const tmp = `${path}.tmp-${randomSuffix()}`
    // exclusive create: never write through a file or link someone planted at the name
    try {
      await this.fs.writeFile(tmp, data, { exclusive: true })
    } catch (e) {
      // a partial file of our own is removed; a file that already existed is not ours to touch
      if ((e as { code?: unknown })?.code !== 'EEXIST') await this.fs.rm(tmp).catch(() => undefined)
      throw e
    }
    try {
      await this.fs.rename(tmp, path)
    } catch (e) {
      // only the file this call created is cleaned up
      await this.fs.rm(tmp).catch(() => undefined)
      throw e
    }
  }

  private indexFile(): string {
    return `${this.root}/index.json`
  }

  /** the only place an id becomes a path */
  private skillDir(id: string): string {
    assertSkillId(id)
    const base = `${this.root}/skills/`
    const dir = `${base}${id}`
    if (
      !dir.startsWith(base) ||
      /[\\/]/.test(dir.slice(base.length)) ||
      dir.slice(base.length).includes('..')
    ) {
      throw new PersonalSkillStoreError(`Skill path escapes the library: ${id}`)
    }
    return dir
  }

  private skillFile(id: string): string {
    return `${this.skillDir(id)}/SKILL.md`
  }
}

function toDefinition(skill: PersonalSkill): SkillDefinition {
  const { createdAt: _c, updatedAt: _u, ...def } = skill
  return def
}

function fallbackSkill(input: SkillDefinition, entry: IndexEntry): PersonalSkill {
  return { ...input, scope: 'personal', ...entry }
}

function uniqueId(base: string, taken: Set<string>): string {
  for (let n = 2; ; n++) {
    const suffix = `-${n}`
    const candidate = `${base.slice(0, 64 - suffix.length)}${suffix}`
    if (!taken.has(candidate)) return candidate
  }
}
