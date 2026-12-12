/// The skills library behind the `skills:*` channels, without Electron: the
/// personal store on disk plus the list of bundled skills the user turned
/// off. `skills-ipc.ts` wires it to ipcMain and the file dialogs.

import { open } from 'node:fs/promises'
import {
  isValidSkillId,
  parseSkillMd,
  PERSONAL_IMPORT_MAX_BYTES,
  SKILL_SCOPES,
  type PersonalSkill,
  type PersonalSkillStore,
  type SkillScope,
} from '@genoffice/agent-core/skills-engine'
import type { SkillsImportResult, SkillsListResult } from '../shared/skills-api'
import { bundledSkillIds } from '../shared/built-in-skills'

/** app-settings.json key: ids of built-in and open-source skills that are off */
export const DISABLED_SKILLS_KEY = 'skills.disabled'

export interface SkillsServiceDeps {
  /** created on first use, so a launch that never opens a skill touches no disk */
  store: () => PersonalSkillStore
  readDisabled: () => unknown
  writeDisabled: (ids: string[]) => void
  /** ids a personal skill may not take; defaults to every bundled skill */
  reservedIds?: () => ReadonlySet<string>
}

/** one saved skill, serialized, all fields included */
export const PERSONAL_SKILL_MAX_BYTES = 512 * 1024

/**
 * Reads at most `maxBytes` from a file and refuses anything longer, without
 * trusting an earlier `stat`: the file may grow between the two.
 */
export async function readFileCapped(path: string, maxBytes: number): Promise<string> {
  const handle = await open(path, 'r')
  try {
    const buf = Buffer.alloc(maxBytes + 1)
    let total = 0
    while (total < buf.length) {
      const { bytesRead } = await handle.read(buf, total, buf.length - total, total)
      if (bytesRead === 0) break
      total += bytesRead
    }
    if (total > maxBytes) throw new Error('file is too large')
    return buf.subarray(0, total).toString('utf8')
  } finally {
    await handle.close()
  }
}

function uniqueId(base: string, taken: Set<string>): string {
  const stem = base.slice(0, 60).replace(/[-_]+$/, '') || 'skill'
  let id = stem
  for (let n = 2; taken.has(id); n++) id = `${stem}-${n}`
  taken.add(id)
  return id
}

export interface SkillsService {
  list(): Promise<SkillsListResult>
  upsert(skill: unknown): Promise<PersonalSkill>
  remove(id: unknown): Promise<boolean>
  setEnabled(input: unknown): Promise<void>
  /** a file's contents, routed by its extension; `read` must refuse more than `maxBytes` */
  importFile(name: string, read: (maxBytes: number) => Promise<string>): Promise<SkillsImportResult>
  /** the text to write and a suggested file name */
  exportText(id?: unknown): Promise<{ text: string; fileName: string }>
}

export function disabledIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return [...new Set(raw.filter(isValidSkillId))]
}

function requireId(id: unknown): string {
  if (!isValidSkillId(id)) throw new Error('invalid skill id')
  return id
}

export function createSkillsService(deps: SkillsServiceDeps): SkillsService {
  const reserved = deps.reservedIds ?? (() => bundledSkillIds())
  /** every id an imported skill may not take: bundled ones and the library's own */
  const takenIds = async () =>
    new Set([...reserved(), ...(await deps.store().list()).map((s) => s.id)])
  return {
    async list() {
      return { personal: await deps.store().list(), disabled: disabledIds(deps.readDisabled()) }
    },

    async upsert(skill) {
      let size: number
      try {
        size = Buffer.byteLength(JSON.stringify(skill) ?? '', 'utf8')
      } catch {
        throw new Error('invalid skill')
      }
      if (size > PERSONAL_SKILL_MAX_BYTES) throw new Error('skill is too large')
      const id = (skill as { id?: unknown } | null)?.id
      if (typeof id === 'string' && reserved().has(id)) {
        throw new Error(`"${id}" is the id of a bundled skill`)
      }
      return deps.store().upsert(skill)
    },

    async remove(id) {
      return deps.store().remove(requireId(id))
    },

    async setEnabled(input) {
      const { id, scope, enabled } = (input ?? {}) as {
        id?: unknown
        scope?: unknown
        enabled?: unknown
      }
      const skillId = requireId(id)
      if (typeof enabled !== 'boolean') throw new Error('enabled must be a boolean')
      if (!SKILL_SCOPES.includes(scope as SkillScope)) throw new Error('unknown skill scope')
      if (scope === 'personal') {
        await deps.store().setEnabled(skillId, enabled)
        return
      }
      const current = disabledIds(deps.readDisabled())
      const next = enabled
        ? current.filter((x) => x !== skillId)
        : [...new Set([...current, skillId])]
      deps.writeDisabled(next)
    },

    async importFile(name, read) {
      const lower = name.toLowerCase()
      const kind = lower.endsWith('.json') ? 'json' : lower.endsWith('.md') ? 'md' : null
      if (!kind) throw new Error('choose a SKILL.md or .json file')
      const source = await read(PERSONAL_IMPORT_MAX_BYTES)
      const store = deps.store()
      // an id held by a bundled skill or by the library is renamed up front, so
      // an imported skill is never hidden behind a bundled one
      const taken = await takenIds()
      let report
      if (kind === 'md') {
        const parsed = parseSkillMd(source, { forceScope: 'personal' })
        const id =
          parsed.ok && taken.has(parsed.value.id) ? uniqueId(parsed.value.id, taken) : undefined
        report = await store.importSkillMd(source, { onConflict: 'rename', id })
      } else {
        report = await store.importJson(renameTakenIds(source, taken), { onConflict: 'rename' })
      }
      return { imported: report.imported, skipped: report.skipped.length }
    },

    async exportText(id) {
      const store = deps.store()
      if (id === undefined || id === null) {
        return { text: await store.exportJson(), fileName: 'onyou-skills.json' }
      }
      const skillId = requireId(id)
      return { text: await store.exportSkillMd(skillId), fileName: `${skillId}.SKILL.md` }
    },
  }
}

/**
 * The JSON import with every id that is already taken replaced by a free
 * one. Text that does not parse is passed through for the store to report.
 */
function renameTakenIds(source: string, taken: Set<string>): string {
  let data: unknown
  try {
    data = JSON.parse(source)
  } catch {
    return source
  }
  const rename = (raw: unknown): unknown => {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return raw
    const id = (raw as { id?: unknown }).id
    if (typeof id !== 'string' || !isValidSkillId(id)) return raw
    return taken.has(id) ? { ...raw, id: uniqueId(id, taken) } : (taken.add(id), raw)
  }
  if (Array.isArray(data)) return JSON.stringify(data.map(rename))
  if (
    typeof data === 'object' &&
    data !== null &&
    Array.isArray((data as { skills?: unknown }).skills)
  ) {
    const doc = data as { skills: unknown[] }
    return JSON.stringify({ ...doc, skills: doc.skills.map(rename) })
  }
  return JSON.stringify(rename(data))
}
