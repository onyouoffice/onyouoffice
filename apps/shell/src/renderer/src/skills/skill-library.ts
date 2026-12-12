/**
 * The renderer's one skill registry: the built-in pack, the open-source
 * catalog and the user's personal skills (over `window.onyouSkills`).
 *
 * The chat composer's `/` menu and Settings › Skills read the same instance,
 * so a skill created or switched off in Settings shows in the menu at once.
 */

import { useSyncExternalStore } from 'react'
import {
  createOssCatalogPlugin,
  renderPromptTemplate,
  resolveSlashInvocation,
  normalizeSlashCommand,
  SkillRegistry,
  slugifySkillId,
  type RegisteredSkill,
  type SkillDefinition,
  type SkillEditor,
  type SkillPlugin,
} from '@genoffice/agent-core/skills-engine'
import type { SkillsApi, SkillsListResult } from '../../../shared/skills-api'
import { BUILT_IN_PLUGIN_ID, createBuiltInPlugin } from '../../../shared/built-in-skills'

declare global {
  interface Window {
    /** absent in a build from before the skills library */
    onyouSkills?: SkillsApi
  }
}

export { BUILT_IN_PLUGIN_ID, createBuiltInPlugin }

/** the surface the chat panel offers skills for */
export const CHAT_EDITOR: SkillEditor = 'chat'

/** a plugin with the given skill ids switched off */
export function withDisabled(plugin: SkillPlugin, disabled: ReadonlySet<string>): SkillPlugin {
  return {
    ...plugin,
    skills: plugin.skills.map((s) => (disabled.has(s.id) ? { ...s, enabled: false } : s)),
  }
}

/**
 * A registry with the bundled plugins. A plugin that fails to register is
 * left out rather than thrown: one bad pack must not blank the panel.
 */
export function createSkillLibrary(disabled: ReadonlySet<string> = new Set()): SkillRegistry {
  const registry = new SkillRegistry()
  applyDisabled(registry, disabled)
  return registry
}

const BUNDLED: readonly (() => SkillPlugin)[] = [createBuiltInPlugin, createOssCatalogPlugin]

function applyDisabled(registry: SkillRegistry, disabled: ReadonlySet<string>): void {
  for (const make of BUNDLED) {
    try {
      registry.registerPlugin(withDisabled(make(), disabled), { replace: true })
    } catch (e) {
      console.warn('[skills] bundled plugin not registered:', e)
    }
  }
}

/** the main process's answer applied to a registry */
export function applyLibraryState(registry: SkillRegistry, state: SkillsListResult): void {
  applyDisabled(registry, new Set(state.disabled))
  registry.setPersonalSkills(state.personal)
}

export const skillLibrary = createSkillLibrary()

let loading: Promise<void> | null = null

/** re-reads the personal library and the on/off list; quiet when the bridge is absent */
export function refreshSkillLibrary(): Promise<void> {
  const api = window.onyouSkills
  if (!api?.list) return Promise.resolve()
  loading ??= api
    .list()
    .then((state) => applyLibraryState(skillLibrary, state))
    .catch((e: unknown) => console.warn('[skills] library not loaded:', e))
    .finally(() => {
      loading = null
    })
  return loading
}

let loadedOnce = false

/** every skill, enabled or not; loads the personal library on first use */
export function useSkillLibrary(): readonly RegisteredSkill[] {
  if (!loadedOnce && typeof window !== 'undefined') {
    loadedOnce = true
    void refreshSkillLibrary()
  }
  return useSyncExternalStore(skillLibrary.subscribe, skillLibrary.getSnapshot)
}

/** skills that can be typed as `/command` */
export function withSlashCommand<T extends { slashCommand?: string }>(skills: readonly T[]): T[] {
  return skills.filter((s) => !!s.slashCommand)
}

/**
 * A message that starts with a known `/command`, split into the skill's
 * instructions and the user's own request. Null when it names no enabled
 * skill, so the message goes out unchanged.
 */
export function slashSkillInvocation(
  skills: readonly RegisteredSkill[],
  message: string,
  editor: SkillEditor = CHAT_EDITOR,
): { request: string; skill: { name: string; body: string } } | null {
  const hit = resolveSlashInvocation(skills, message, { editor })
  if (!hit) return null
  const body = renderPromptTemplate(hit.skill, { input: hit.input, editor })
  return {
    // a bare `/deck` still carries the command itself as the request
    request: hit.input || message.trim(),
    skill: { name: hit.skill.name, body },
  }
}

/** what the Settings form edits for a personal skill */
export interface PersonalSkillDraft {
  name: string
  /** with or without the slash; empty for none */
  slashCommand: string
  description: string
  promptTemplate: string
}

/**
 * The skill to save from the form. A new skill gets an id from its name that
 * no listed skill holds; an edited one keeps its id and the fields the form
 * does not show (tags, tool hints, enabled state).
 */
export function personalSkillFromDraft(
  draft: PersonalSkillDraft,
  takenIds: ReadonlySet<string>,
  existing?: SkillDefinition,
): SkillDefinition {
  let id = existing?.id
  if (!id) {
    const base = slugifySkillId(draft.name).slice(0, 60).replace(/-+$/, '') || 'skill'
    id = base
    for (let n = 2; takenIds.has(id); n++) id = `${base}-${n}`
  }
  const cmd = normalizeSlashCommand(draft.slashCommand)
  const skill: SkillDefinition = {
    ...(existing ? stripRegistryFields(existing) : {}),
    id,
    scope: 'personal',
    name: draft.name.trim(),
    description: draft.description.trim(),
    promptTemplate: draft.promptTemplate,
  }
  if (cmd) skill.slashCommand = cmd
  else delete skill.slashCommand
  return skill
}

function stripRegistryFields(skill: SkillDefinition): SkillDefinition {
  const { pluginId: _p, pluginVersion: _v, ...rest } = skill as RegisteredSkill
  return rest
}

/**
 * Why the form cannot save yet, or null. A command must be valid and free:
 * the registry would otherwise drop it without a word (a personal skill never
 * takes a command another skill holds).
 */
export function draftProblem(
  draft: PersonalSkillDraft,
  skills: readonly RegisteredSkill[],
  editingId?: string,
): { kind: 'incomplete' } | { kind: 'badCommand' } | { kind: 'commandTaken'; cmd: string } | null {
  if (!draft.name.trim() || !draft.description.trim() || !draft.promptTemplate.trim()) {
    return { kind: 'incomplete' }
  }
  if (!draft.slashCommand.trim()) return null
  const cmd = normalizeSlashCommand(draft.slashCommand)
  if (!cmd) return { kind: 'badCommand' }
  const holder = skills.find((s) => s.slashCommand === cmd && s.id !== editingId)
  return holder ? { kind: 'commandTaken', cmd } : null
}
