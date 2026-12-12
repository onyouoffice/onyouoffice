/**
 * Pure helpers behind the skill picker: the `/` slash menu, the category
 * tabs, editor filtering and keyword search.
 *
 * Nothing here touches the DOM or React; a panel feeds in the registry's
 * snapshot and the text box contents and renders what comes back.
 *
 * Ranking, best first:
 *   1. slash command equals the query
 *   2. slash command starts with the query
 *   3. name starts with the query, or a name word does
 *   4. query appears in the name, slash command or a tag
 *   5. query appears in the description
 *   6. query letters appear in order in the name or slash command (fuzzy)
 * A query of several words must match every word. Ties keep the input order,
 * which is the registry's scope order.
 */

import { isSkillEnabled, skillTargetsEditor } from './registry'
import type { SkillDefinition, SkillEditor, SkillScope } from './types'

export type PickerCategory = 'all' | SkillScope

export interface PickerCategoryTab {
  id: PickerCategory
  /** English fallback; the UI translates by `id` */
  label: string
}

export const PICKER_CATEGORIES: readonly PickerCategoryTab[] = [
  { id: 'all', label: 'All' },
  { id: 'open-source', label: 'Open-Source' },
  { id: 'built-in', label: 'Built-in' },
  { id: 'personal', label: 'Personal' },
]

export interface PickerFilter {
  query?: string
  category?: PickerCategory
  editor?: SkillEditor
  includeDisabled?: boolean
  /** cap on results (default: no cap) */
  limit?: number
}

export type PickerMatchField = 'slash' | 'name' | 'tag' | 'description' | 'fuzzy' | 'none'

export interface PickerItem<T extends SkillDefinition = SkillDefinition> {
  skill: T
  score: number
  matched: PickerMatchField
}

/** lowercase, accents folded, full-width forms narrowed */
export function foldText(text: string): string {
  return text.normalize('NFKD').replace(/[̀-ͯ]/g, '').normalize('NFC').toLowerCase()
}

function isSubsequence(needle: string, hay: string): boolean {
  let i = 0
  for (const ch of hay) {
    if (ch === needle[i]) i++
    if (i === needle.length) return true
  }
  return needle.length === 0
}

function scoreToken(
  skill: SkillDefinition,
  token: string,
): { score: number; matched: PickerMatchField } | null {
  const slash = skill.slashCommand ? foldText(skill.slashCommand) : ''
  const name = foldText(skill.name)
  const id = foldText(skill.id)
  if (slash && slash === token) return { score: 100, matched: 'slash' }
  if (slash && slash.startsWith(token)) return { score: 90, matched: 'slash' }
  if (name.startsWith(token)) return { score: 80, matched: 'name' }
  if (name.split(/[\s\-_/]+/).some((w) => w.startsWith(token)))
    return { score: 75, matched: 'name' }
  if (name.includes(token) || slash.includes(token) || id.includes(token))
    return { score: 60, matched: 'name' }
  if (skill.tags?.some((t) => foldText(t).includes(token))) return { score: 55, matched: 'tag' }
  if (foldText(skill.description).includes(token)) return { score: 40, matched: 'description' }
  if (token.length >= 2 && (isSubsequence(token, name) || (slash && isSubsequence(token, slash)))) {
    return { score: 20, matched: 'fuzzy' }
  }
  return null
}

/** null when the skill does not match; a higher score is a better match */
export function scoreSkill(
  skill: SkillDefinition,
  query: string,
): { score: number; matched: PickerMatchField } | null {
  const tokens = foldText(query).replace(/^\/+/, '').split(/\s+/).filter(Boolean)
  if (!tokens.length) return { score: 0, matched: 'none' }
  let total = 0
  let best: PickerMatchField = 'none'
  let bestScore = -1
  for (const t of tokens) {
    const s = scoreToken(skill, t)
    if (!s) return null
    total += s.score
    if (s.score > bestScore) {
      bestScore = s.score
      best = s.matched
    }
  }
  return { score: total / tokens.length, matched: best }
}

function inCategory(skill: SkillDefinition, category: PickerCategory | undefined): boolean {
  return !category || category === 'all' || skill.scope === category
}

/** the picker's list: filtered by category, editor and enabled state, ranked by the query */
export function filterSkills<T extends SkillDefinition>(
  skills: readonly T[],
  filter: PickerFilter = {},
): PickerItem<T>[] {
  const items: (PickerItem<T> & { order: number })[] = []
  skills.forEach((skill, order) => {
    if (!filter.includeDisabled && !isSkillEnabled(skill)) return
    if (!inCategory(skill, filter.category)) return
    if (filter.editor && !skillTargetsEditor(skill, filter.editor)) return
    const s = scoreSkill(skill, filter.query ?? '')
    if (s) items.push({ skill, ...s, order })
  })
  items.sort((a, b) => b.score - a.score || a.order - b.order)
  const out = items.map(({ order: _order, ...rest }) => rest)
  return filter.limit !== undefined ? out.slice(0, Math.max(0, filter.limit)) : out
}

/** how many skills each tab would show for the same query and editor */
export function countByCategory(
  skills: readonly SkillDefinition[],
  filter: Omit<PickerFilter, 'category' | 'limit'> = {},
): Record<PickerCategory, number> {
  const counts: Record<PickerCategory, number> = {
    all: 0,
    'open-source': 0,
    'built-in': 0,
    personal: 0,
  }
  for (const { skill } of filterSkills(skills, filter)) {
    counts.all++
    counts[skill.scope]++
  }
  return counts
}

export interface SlashToken {
  /** text after the slash, up to the caret */
  query: string
  /** index of the `/` */
  start: number
  /** index just past the token (the caret, or the end of the word) */
  end: number
}

/**
 * The slash token the caret is in, or null. A token starts with `/` at the
 * beginning of the text or after whitespace and runs to the caret without
 * whitespace, so "a/b" and paths like "src/x" never open the menu.
 */
export function parseSlashToken(text: string, caret: number = text.length): SlashToken | null {
  const pos = Math.max(0, Math.min(caret, text.length))
  const before = text.slice(0, pos)
  const m = /(^|\s)\/([^\s/]*)$/.exec(before)
  if (!m) return null
  const start = before.length - (m[2] ?? '').length - 1
  const tail = /^[^\s]*/.exec(text.slice(pos))?.[0] ?? ''
  return { query: m[2] ?? '', start, end: pos + tail.length }
}

/** suggestions for the slash menu: only skills that have a command */
export function slashSuggestions<T extends SkillDefinition>(
  skills: readonly T[],
  text: string,
  opts: Omit<PickerFilter, 'query'> & { caret?: number } = {},
): { token: SlashToken; items: PickerItem<T>[] } | null {
  const token = parseSlashToken(text, opts.caret)
  if (!token) return null
  const withCommand = skills.filter((s) => !!s.slashCommand)
  return { token, items: filterSkills(withCommand, { ...opts, query: token.query }) }
}

/** replaces the slash token with the chosen command and a trailing space */
export function applySlashCompletion(
  text: string,
  token: SlashToken,
  skill: Pick<SkillDefinition, 'slashCommand'>,
): { text: string; caret: number } {
  if (!skill.slashCommand) return { text, caret: token.end }
  const insert = `/${skill.slashCommand} `
  const rest = text.slice(token.end).replace(/^ /, '')
  return { text: text.slice(0, token.start) + insert + rest, caret: token.start + insert.length }
}

/**
 * Splits a submitted message that starts with a known `/command` into the
 * skill and the remaining text. Disabled skills and skills not offered in the
 * editor do not match.
 */
export function resolveSlashInvocation<T extends SkillDefinition>(
  skills: readonly T[],
  message: string,
  opts: { editor?: SkillEditor } = {},
): { skill: T; input: string } | null {
  const m = /^\s*\/([a-z0-9][a-z0-9-]*)(?:\s+([\s\S]*))?$/i.exec(message)
  if (!m) return null
  const cmd = (m[1] ?? '').toLowerCase()
  const skill = skills.find(
    (s) =>
      s.slashCommand === cmd &&
      isSkillEnabled(s) &&
      (!opts.editor || skillTargetsEditor(s, opts.editor)),
  )
  return skill ? { skill, input: (m[2] ?? '').trim() } : null
}
