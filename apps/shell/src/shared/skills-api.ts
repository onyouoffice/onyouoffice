import type {
  PersonalSkill,
  SkillDefinition,
  SkillScope,
} from '@genoffice/agent-core/skills-engine'

/**
 * The skills library bridge (`window.onyouSkills`): the user's personal
 * skills on disk and the on/off state of the bundled ones.
 *
 * The main process owns every file: import and export open their own file
 * dialogs there, so the renderer never names a path.
 */
export const SKILLS_CHANNELS = {
  list: 'skills:list',
  upsert: 'skills:upsert',
  remove: 'skills:remove',
  setEnabled: 'skills:set-enabled',
  import: 'skills:import',
  export: 'skills:export',
} as const

export interface SkillsListResult {
  personal: PersonalSkill[]
  /** ids of built-in and open-source skills the user turned off */
  disabled: string[]
}

export interface SkillsImportResult {
  imported: string[]
  skipped: number
}

export interface SkillsApi {
  list(): Promise<SkillsListResult>
  /** creates or replaces a personal skill; the scope is forced to `personal` */
  upsert(skill: SkillDefinition): Promise<PersonalSkill>
  remove(id: string): Promise<boolean>
  setEnabled(input: { id: string; scope: SkillScope; enabled: boolean }): Promise<void>
  /** null when the dialog was cancelled */
  import(): Promise<SkillsImportResult | null>
  /** one skill as SKILL.md, or the whole personal library as JSON; false when cancelled */
  export(id?: string): Promise<boolean>
}
