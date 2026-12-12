/**
 * The in-memory registry every skill surface reads from.
 *
 * Two layers feed it:
 *
 * - **plugins** (`registerPlugin`) — built-in packs and the open-source
 *   catalog. A plugin registers whole or not at all: a skill id or slash
 *   command that another plugin already holds is an error, so two packs can
 *   never silently fight over `/deck`.
 * - **personal skills** (`setPersonalSkills`) — the user's own library,
 *   replaced wholesale whenever the personal store changes.
 *
 * A personal skill never shadows a plugin skill. If its id is taken it is
 * left out; if only its slash command is taken it stays listed without one.
 * Both cases are reported by `conflicts()` so the UI can explain why. This
 * keeps a built-in command meaning the same thing on every machine.
 *
 * The registry is pure TypeScript with no I/O. `subscribe` / `getSnapshot`
 * match React's `useSyncExternalStore` contract.
 */

import { formatIssues, isValidSkillId, validatePlugin, validateSkill } from './manifest'
import {
  SKILL_SCOPES,
  type SkillDefinition,
  type SkillEditor,
  type SkillPlugin,
  type SkillScope,
} from './types'

/** a skill as listed by the registry, with the plugin it came from */
export interface RegisteredSkill extends SkillDefinition {
  /** owning plugin id; `personal` for the user's own skills */
  pluginId: string
  pluginVersion: string
}

export const PERSONAL_PLUGIN_ID = 'personal'

export interface SkillConflict {
  skillId: string
  kind: 'id-taken' | 'slash-taken'
  /** plugin that already holds the id or command */
  heldBy: string
  slashCommand?: string
}

export interface ListSkillsFilter {
  scope?: SkillScope
  /** only skills offered in this surface (skills with no targets match every surface) */
  editor?: SkillEditor
  /** include disabled skills (default false) */
  includeDisabled?: boolean
}

export class SkillRegistryError extends Error {
  override name = 'SkillRegistryError'
}

export function isSkillEnabled(skill: Pick<SkillDefinition, 'enabled'>): boolean {
  return skill.enabled !== false
}

export function skillTargetsEditor(
  skill: Pick<SkillDefinition, 'targetEditors'>,
  editor: SkillEditor,
): boolean {
  return !skill.targetEditors?.length || skill.targetEditors.includes(editor)
}

const scopeRank = (s: SkillScope) => SKILL_SCOPES.indexOf(s)

export class SkillRegistry {
  private plugins = new Map<string, SkillPlugin>()
  private personal: SkillDefinition[] = []
  private resolved: RegisteredSkill[] = []
  private byId = new Map<string, RegisteredSkill>()
  private bySlash = new Map<string, RegisteredSkill>()
  private conflictList: SkillConflict[] = []
  private listeners = new Set<() => void>()

  constructor(plugins: Iterable<SkillPlugin | unknown> = []) {
    for (const p of plugins) this.registerPlugin(p, { silent: true })
    this.rebuild()
  }

  /** Validates and adds a plugin. Throws `SkillRegistryError` on any problem. */
  registerPlugin(
    input: SkillPlugin | unknown,
    opts: { replace?: boolean; silent?: boolean } = {},
  ): SkillPlugin {
    const res = validatePlugin(input)
    if (!res.ok) throw new SkillRegistryError(`Invalid skill plugin: ${formatIssues(res.issues)}`)
    const plugin = res.value
    if (plugin.id === PERSONAL_PLUGIN_ID) {
      throw new SkillRegistryError(
        `Plugin id "${PERSONAL_PLUGIN_ID}" is reserved for personal skills`,
      )
    }
    if (this.plugins.has(plugin.id) && !opts.replace) {
      throw new SkillRegistryError(`Plugin "${plugin.id}" is already registered`)
    }
    for (const [otherId, other] of this.plugins) {
      if (otherId === plugin.id) continue
      for (const s of plugin.skills) {
        for (const o of other.skills) {
          if (o.id === s.id)
            throw new SkillRegistryError(`Skill id "${s.id}" is already registered by "${otherId}"`)
          if (s.slashCommand && o.slashCommand === s.slashCommand) {
            throw new SkillRegistryError(
              `Slash command /${s.slashCommand} is already registered by "${otherId}"`,
            )
          }
        }
      }
    }
    this.plugins.set(plugin.id, plugin)
    if (!opts.silent) this.changed()
    return plugin
  }

  unregisterPlugin(id: string): boolean {
    const removed = this.plugins.delete(id)
    if (removed) this.changed()
    return removed
  }

  hasPlugin(id: string): boolean {
    return this.plugins.has(id)
  }

  listPlugins(): SkillPlugin[] {
    return [...this.plugins.values()]
  }

  /**
   * Replaces the personal layer. Entries that fail validation are skipped and
   * returned, so one bad file cannot hide the rest of the library.
   */
  setPersonalSkills(skills: readonly unknown[]): { rejected: { index: number; reason: string }[] } {
    const accepted: SkillDefinition[] = []
    const rejected: { index: number; reason: string }[] = []
    const seen = new Set<string>()
    skills.forEach((raw, index) => {
      const res = validateSkill(raw, { forceScope: 'personal' })
      if (!res.ok) rejected.push({ index, reason: formatIssues(res.issues) })
      else if (seen.has(res.value.id))
        rejected.push({ index, reason: `duplicate id ${res.value.id}` })
      else {
        seen.add(res.value.id)
        accepted.push(res.value)
      }
    })
    this.personal = accepted
    this.changed()
    return { rejected }
  }

  /** skills sorted by scope (built-in, open-source, personal), then registration order */
  list(filter: ListSkillsFilter = {}): RegisteredSkill[] {
    return this.resolved.filter(
      (s) =>
        (filter.includeDisabled || isSkillEnabled(s)) &&
        (!filter.scope || s.scope === filter.scope) &&
        (!filter.editor || skillTargetsEditor(s, filter.editor)),
    )
  }

  get(id: string): RegisteredSkill | undefined {
    return isValidSkillId(id) ? this.byId.get(id) : undefined
  }

  /** the enabled skill bound to `/command` (with or without the slash) */
  findBySlash(command: string): RegisteredSkill | undefined {
    const s = this.bySlash.get(command.trim().replace(/^\/+/, '').toLowerCase())
    return s && isSkillEnabled(s) ? s : undefined
  }

  conflicts(): SkillConflict[] {
    return [...this.conflictList]
  }

  /** every resolved skill, enabled or not; the same array until something changes */
  getSnapshot = (): readonly RegisteredSkill[] => this.resolved

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private changed() {
    this.rebuild()
    for (const l of [...this.listeners]) l()
  }

  private rebuild() {
    const out: RegisteredSkill[] = []
    const byId = new Map<string, RegisteredSkill>()
    const bySlash = new Map<string, RegisteredSkill>()
    const conflicts: SkillConflict[] = []

    for (const plugin of this.plugins.values()) {
      for (const s of plugin.skills) {
        const entry: RegisteredSkill = { ...s, pluginId: plugin.id, pluginVersion: plugin.version }
        out.push(entry)
        byId.set(entry.id, entry)
        if (entry.slashCommand) bySlash.set(entry.slashCommand, entry)
      }
    }
    for (const s of this.personal) {
      const holder = byId.get(s.id)
      if (holder) {
        conflicts.push({ skillId: s.id, kind: 'id-taken', heldBy: holder.pluginId })
        continue
      }
      const entry: RegisteredSkill = {
        ...s,
        pluginId: PERSONAL_PLUGIN_ID,
        pluginVersion: s.version ?? '0',
      }
      if (entry.slashCommand) {
        const slashHolder = bySlash.get(entry.slashCommand)
        if (slashHolder) {
          conflicts.push({
            skillId: s.id,
            kind: 'slash-taken',
            heldBy: slashHolder.pluginId,
            slashCommand: entry.slashCommand,
          })
          delete entry.slashCommand
        } else {
          bySlash.set(entry.slashCommand, entry)
        }
      }
      out.push(entry)
      byId.set(entry.id, entry)
    }
    // stable: Array.prototype.sort keeps insertion order for equal ranks
    out.sort((a, b) => scopeRank(a.scope) - scopeRank(b.scope))
    this.resolved = out
    this.byId = byId
    this.bySlash = bySlash
    this.conflictList = conflicts
  }
}
