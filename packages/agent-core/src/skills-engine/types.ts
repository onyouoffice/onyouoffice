/**
 * Shared shapes for the Onyou Office skills engine.
 *
 * A *skill* is a reusable instruction set the assistant follows for one kind
 * of task ("build a deck from this outline", "split this PDF"). Skills reach
 * the app through *plugins*: a plugin is a versioned bundle of skills that
 * registers as a unit, so a catalog, a built-in pack and the user's own
 * personal library all go through the same door.
 *
 * Everything here is plain data. The module imports nothing, so it is safe to
 * load in a renderer as well as in the main process.
 */

/** where a skill comes from; also the category tab it is listed under */
export type SkillScope = 'built-in' | 'open-source' | 'personal'

export const SKILL_SCOPES: readonly SkillScope[] = ['built-in', 'open-source', 'personal']

/** the surfaces a skill can be offered in */
export type SkillEditor = 'docs' | 'sheets' | 'slides' | 'pdf' | 'chat'

export const SKILL_EDITORS: readonly SkillEditor[] = ['docs', 'sheets', 'slides', 'pdf', 'chat']

/** licenses an open-source skill may name, for itself and for every upstream it references */
export type PermissiveLicense = 'MIT' | 'Apache-2.0'

export const PERMISSIVE_LICENSES: readonly PermissiveLicense[] = ['MIT', 'Apache-2.0']

/** one upstream project an open-source skill draws its workflow from */
export interface SkillUpstream {
  /** display name, e.g. "PptxGenJS" */
  name: string
  /** canonical repository URL (https) */
  repo: string
  /** SPDX identifier of the upstream's license */
  license: PermissiveLicense
  /** what the skill takes from it, in one line */
  role?: string
}

/** provenance carried by every `open-source` skill */
export interface OpenSourceInfo {
  /**
   * SPDX identifier of the primary upstream (`upstreamRepo`), i.e. the license
   * of the engine the workflow is written for. It says nothing about the skill
   * text, which is part of Onyou Office and ships under the project's license.
   */
  license: PermissiveLicense
  /** primary upstream repository URL */
  upstreamRepo: string
  /** the engine or tool family the workflow is written for, e.g. "pptxgenjs" */
  engine: string
  /** every upstream the skill references; at least one */
  upstreams: SkillUpstream[]
}

/**
 * A single skill, as the registry and the picker see it.
 *
 * `promptTemplate` is the markdown body of the skill's SKILL.md. It may use
 * `{{input}}`, `{{selection}}` and `{{editor}}` placeholders, which
 * `renderPromptTemplate` fills in.
 */
export interface SkillDefinition {
  /** stable id: lowercase letters, digits, `-` and `_`, starting with a letter or digit */
  id: string
  /** human-readable title */
  name: string
  /** one or two sentences shown in the picker */
  description: string
  scope: SkillScope
  version?: string
  /** surfaces the skill is offered in; empty or absent means every surface */
  targetEditors?: SkillEditor[]
  /** the `/command` that invokes it, stored without the slash */
  slashCommand?: string
  /** markdown instructions the assistant receives when the skill runs */
  promptTemplate: string
  /** names of tools the skill expects the assistant to reach for, in order of preference */
  toolHints?: string[]
  /** free-form search keywords */
  tags?: string[]
  /** false hides the skill from the picker; absent means enabled */
  enabled?: boolean
  /** required when scope is `open-source`, ignored otherwise */
  openSource?: OpenSourceInfo
  /** frontmatter keys the engine does not model, preserved across round trips */
  extra?: Record<string, string>
}

/** a versioned bundle of skills that registers and unregisters as one unit */
export interface SkillPlugin {
  id: string
  /** semver-like version string, e.g. "1.0.0" */
  version: string
  name?: string
  /** default scope for skills in this plugin that do not set one */
  scope: SkillScope
  /** default surfaces for skills in this plugin that do not set their own */
  targetEditors?: SkillEditor[]
  skills: SkillDefinition[]
}

/** one problem found while validating a skill or plugin */
export interface ValidationIssue {
  /** dotted path to the offending field, e.g. `skills[1].openSource.license` */
  path: string
  message: string
}

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; issues: ValidationIssue[] }
