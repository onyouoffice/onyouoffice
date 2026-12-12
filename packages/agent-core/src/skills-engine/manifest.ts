/**
 * Validation, ids, and the portable `SKILL.md` format for Onyou Office skills.
 *
 * ## SKILL.md
 *
 * A skill file is YAML-style frontmatter between two `---` lines, then the
 * markdown instructions. The engine reads a deliberate subset of YAML — flat
 * keys whose values are plain, single- or double-quoted scalars, `|` / `>`
 * blocks, `[a, b]` flow lists, `- item` block lists, or JSON values — and
 * writes only forms that subset reads back. `name` and `description` stay
 * top-level scalars, so the older flat reader (`parseSkillFrontmatter`) and
 * other agent tools still recognise the file.
 *
 * Keys the engine does not model are kept in `extra` and written back, so a
 * file passing through the app loses nothing.
 *
 * ## Ids
 *
 * An id becomes a directory name in the personal store, so it is held to an
 * allowlist: lowercase ASCII letters, digits, `-` and `_`, starting with a
 * letter or digit, at most 64 characters, never a reserved device name.
 * `slugifySkillId` derives an id from a title; every other entry point
 * validates and rejects. Quietly rewriting `../x` into `x` would act on a
 * different skill than the one asked for.
 */

import {
  PERMISSIVE_LICENSES,
  SKILL_EDITORS,
  SKILL_SCOPES,
  type OpenSourceInfo,
  type PermissiveLicense,
  type SkillDefinition,
  type SkillEditor,
  type SkillPlugin,
  type SkillScope,
  type SkillUpstream,
  type ValidationIssue,
  type ValidationResult,
} from './types'

// ---------------------------------------------------------------------------
// ids, slash commands, licenses
// ---------------------------------------------------------------------------

export const SKILL_ID_MAX_LENGTH = 64
export const SKILL_ID_PATTERN = /^[a-z0-9][a-z0-9_-]{0,63}$/
export const SLASH_COMMAND_PATTERN = /^[a-z0-9][a-z0-9-]{0,31}$/

/** names Windows refuses as a file or directory, whatever the extension */
const RESERVED_NAMES = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/

/** keys that must never be written onto a plain object from untrusted input */
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

export function isSafeObjectKey(key: string): boolean {
  return !UNSAFE_KEYS.has(key)
}

export function isValidSkillId(id: unknown): id is string {
  return typeof id === 'string' && SKILL_ID_PATTERN.test(id) && !RESERVED_NAMES.test(id)
}

/** throws unless `id` is a valid skill id; returns it unchanged */
export function assertSkillId(id: unknown): string {
  if (!isValidSkillId(id)) {
    throw new Error(`Invalid skill id: ${JSON.stringify(String(id)).slice(0, 80)}`)
  }
  return id
}

/**
 * Derives an id from a title: "Quarterly Deck (v2)" -> "quarterly-deck-v2".
 * A title with no ASCII letters or digits (e.g. Korean or Japanese) gets a
 * stable hashed id instead of an empty one.
 */
export function slugifySkillId(title: string): string {
  const slug = title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SKILL_ID_MAX_LENGTH)
    .replace(/-+$/, '')
  if (slug && !RESERVED_NAMES.test(slug)) return slug
  return `skill-${fnv1a(title.trim() || 'skill')}`
}

function fnv1a(text: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36)
}

/** "/Deck" -> "deck"; returns null when the result is not a valid command */
export function normalizeSlashCommand(input: string): string | null {
  const cmd = input.trim().replace(/^\/+/, '').toLowerCase()
  return SLASH_COMMAND_PATTERN.test(cmd) ? cmd : null
}

export function isPermissiveLicense(license: unknown): license is PermissiveLicense {
  return typeof license === 'string' && (PERMISSIVE_LICENSES as readonly string[]).includes(license)
}

/** https with a host and no credentials; a regex so the module needs no DOM or Node globals */
const HTTPS_URL =
  /^https:\/\/[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*(?::\d{1,5})?(?:[/?#][^\s]*)?$/

function isHttpsUrl(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 2048 && HTTPS_URL.test(value)
}

// ---------------------------------------------------------------------------
// validation
// ---------------------------------------------------------------------------

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

function stringList(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
  item: (s: string) => string | null = (s) => s.trim() || null,
): string[] | undefined {
  if (value === undefined || value === null) return undefined
  if (!Array.isArray(value)) {
    issues.push({ path, message: 'must be a list of strings' })
    return undefined
  }
  const out: string[] = []
  value.forEach((raw, i) => {
    const v = typeof raw === 'string' ? item(raw) : null
    if (v === null)
      issues.push({ path: `${path}[${i}]`, message: `invalid value ${JSON.stringify(raw)}` })
    else if (!out.includes(v)) out.push(v)
  })
  return out
}

function requiredText(
  value: unknown,
  path: string,
  max: number,
  issues: ValidationIssue[],
): string {
  if (typeof value !== 'string' || !value.trim()) {
    issues.push({ path, message: 'is required' })
    return ''
  }
  const text = value.trim()
  if (text.length > max) issues.push({ path, message: `must be at most ${max} characters` })
  return text
}

function validateUpstream(
  raw: unknown,
  path: string,
  issues: ValidationIssue[],
): SkillUpstream | null {
  if (!isRecord(raw)) {
    issues.push({ path, message: 'must be an object' })
    return null
  }
  const name = requiredText(raw.name, `${path}.name`, 80, issues)
  if (!isHttpsUrl(raw.repo)) issues.push({ path: `${path}.repo`, message: 'must be an https URL' })
  if (!isPermissiveLicense(raw.license)) {
    issues.push({
      path: `${path}.license`,
      message: `must be one of ${PERMISSIVE_LICENSES.join(', ')} (got ${JSON.stringify(raw.license)})`,
    })
  }
  const up: SkillUpstream = {
    name,
    repo: String(raw.repo),
    license: raw.license as PermissiveLicense,
  }
  if (typeof raw.role === 'string' && raw.role.trim()) up.role = raw.role.trim()
  return up
}

/**
 * The license guard: an open-source skill must name a permissive license for
 * itself and for every upstream it references, each with an https repo URL.
 */
function validateOpenSource(
  raw: unknown,
  path: string,
  issues: ValidationIssue[],
): OpenSourceInfo | undefined {
  if (!isRecord(raw)) {
    issues.push({ path, message: 'is required for open-source skills' })
    return undefined
  }
  if (!isPermissiveLicense(raw.license)) {
    issues.push({
      path: `${path}.license`,
      message: `must be one of ${PERMISSIVE_LICENSES.join(', ')} (got ${JSON.stringify(raw.license)})`,
    })
  }
  if (!isHttpsUrl(raw.upstreamRepo))
    issues.push({ path: `${path}.upstreamRepo`, message: 'must be an https URL' })
  const engine = requiredText(raw.engine, `${path}.engine`, 80, issues)
  const upstreams: SkillUpstream[] = []
  if (!Array.isArray(raw.upstreams) || raw.upstreams.length === 0) {
    issues.push({ path: `${path}.upstreams`, message: 'must list at least one upstream project' })
  } else {
    raw.upstreams.forEach((u, i) => {
      const up = validateUpstream(u, `${path}.upstreams[${i}]`, issues)
      if (up) upstreams.push(up)
    })
  }
  return {
    license: raw.license as PermissiveLicense,
    upstreamRepo: String(raw.upstreamRepo),
    engine,
    upstreams,
  }
}

function isCompleteProvenance(raw: unknown): boolean {
  const issues: ValidationIssue[] = []
  validateOpenSource(raw, 'openSource', issues)
  return issues.length === 0
}

export interface ValidateSkillOptions {
  /** prefix for issue paths, e.g. `skills[2]` */
  path?: string
  /** scope used when the input sets none */
  defaultScope?: SkillScope
  /** surfaces used when the input sets none */
  defaultEditors?: SkillEditor[]
  /** overrides whatever scope the input claims (imports are always personal) */
  forceScope?: SkillScope
}

/**
 * Checks an untrusted value and returns a normalised `SkillDefinition`:
 * trimmed text, LF line endings, de-duplicated lists, lowercase tags, slash
 * command without its `/`.
 */
export function validateSkill(
  input: unknown,
  opts: ValidateSkillOptions = {},
): ValidationResult<SkillDefinition> {
  const p = opts.path ? `${opts.path}.` : ''
  const issues: ValidationIssue[] = []
  if (!isRecord(input))
    return { ok: false, issues: [{ path: opts.path ?? '', message: 'must be an object' }] }

  if (!isValidSkillId(input.id)) {
    issues.push({ path: `${p}id`, message: `invalid id ${JSON.stringify(input.id)}` })
  }
  const name = requiredText(input.name, `${p}name`, 120, issues)
  const description = requiredText(input.description, `${p}description`, 1000, issues)

  const scope = opts.forceScope ?? (input.scope === undefined ? opts.defaultScope : input.scope)
  if (!(SKILL_SCOPES as readonly unknown[]).includes(scope)) {
    issues.push({ path: `${p}scope`, message: `must be one of ${SKILL_SCOPES.join(', ')}` })
  }

  if (typeof input.promptTemplate !== 'string') {
    issues.push({ path: `${p}promptTemplate`, message: 'must be a string' })
  }
  const promptTemplate =
    typeof input.promptTemplate === 'string' ? normalizeBody(input.promptTemplate) : ''
  if (promptTemplate.length > 100_000) {
    issues.push({ path: `${p}promptTemplate`, message: 'must be at most 100000 characters' })
  }

  const skill: SkillDefinition = {
    id: String(input.id),
    name,
    description,
    scope: scope as SkillScope,
    promptTemplate,
  }

  if (input.version !== undefined) {
    if (typeof input.version === 'string' && input.version.trim())
      skill.version = input.version.trim()
    else issues.push({ path: `${p}version`, message: 'must be a non-empty string' })
  }

  const editors =
    stringList(input.targetEditors, `${p}targetEditors`, issues, (s) =>
      (SKILL_EDITORS as readonly string[]).includes(s.trim()) ? s.trim() : null,
    ) ?? opts.defaultEditors
  if (editors && editors.length) skill.targetEditors = [...editors] as SkillEditor[]

  if (
    input.slashCommand !== undefined &&
    input.slashCommand !== null &&
    input.slashCommand !== ''
  ) {
    const cmd =
      typeof input.slashCommand === 'string' ? normalizeSlashCommand(input.slashCommand) : null
    if (cmd) skill.slashCommand = cmd
    else
      issues.push({
        path: `${p}slashCommand`,
        message: `invalid slash command ${JSON.stringify(input.slashCommand)}`,
      })
  }

  const toolHints = stringList(input.toolHints, `${p}toolHints`, issues)
  if (toolHints?.length) skill.toolHints = toolHints
  const tags = stringList(input.tags, `${p}tags`, issues, (s) => s.trim().toLowerCase() || null)
  if (tags?.length) skill.tags = tags

  if (input.enabled !== undefined) {
    if (typeof input.enabled === 'boolean') skill.enabled = input.enabled
    else issues.push({ path: `${p}enabled`, message: 'must be true or false' })
  }

  if (skill.scope === 'open-source') {
    const info = validateOpenSource(input.openSource, `${p}openSource`, issues)
    if (info) skill.openSource = info
  } else if (input.openSource !== undefined) {
    // provenance is optional outside the open-source category (e.g. a personal
    // copy of a catalog skill): kept when complete, dropped otherwise
    if (isCompleteProvenance(input.openSource)) {
      skill.openSource = validateOpenSource(input.openSource, 'openSource', [])
    }
  }

  if (input.extra !== undefined) {
    if (!isRecord(input.extra))
      issues.push({ path: `${p}extra`, message: 'must be an object of strings' })
    else {
      const extra: Record<string, string> = {}
      for (const [k, v] of Object.entries(input.extra)) {
        if (isSafeObjectKey(k) && typeof v === 'string' && isExtraKey(k, !!skill.openSource)) {
          extra[k] = v
        }
      }
      if (Object.keys(extra).length) skill.extra = extra
    }
  }

  return issues.length ? { ok: false, issues } : { ok: true, value: skill }
}

/**
 * Checks a plugin and every skill in it. Skills inherit the plugin's scope and
 * surfaces when they set none; ids and slash commands must be unique within
 * the plugin.
 */
export function validatePlugin(input: unknown): ValidationResult<SkillPlugin> {
  const issues: ValidationIssue[] = []
  if (!isRecord(input)) return { ok: false, issues: [{ path: '', message: 'must be an object' }] }
  if (!isValidSkillId(input.id))
    issues.push({ path: 'id', message: `invalid plugin id ${JSON.stringify(input.id)}` })
  const version = requiredText(input.version, 'version', 40, issues)
  if (!(SKILL_SCOPES as readonly unknown[]).includes(input.scope)) {
    issues.push({ path: 'scope', message: `must be one of ${SKILL_SCOPES.join(', ')}` })
  }
  const editors = stringList(input.targetEditors, 'targetEditors', issues, (s) =>
    (SKILL_EDITORS as readonly string[]).includes(s) ? s : null,
  ) as SkillEditor[] | undefined

  const skills: SkillDefinition[] = []
  if (!Array.isArray(input.skills)) {
    issues.push({ path: 'skills', message: 'must be a list' })
  } else {
    const ids = new Set<string>()
    const slashes = new Set<string>()
    input.skills.forEach((raw, i) => {
      const res = validateSkill(raw, {
        path: `skills[${i}]`,
        defaultScope: input.scope as SkillScope,
        defaultEditors: editors,
      })
      if (!res.ok) {
        issues.push(...res.issues)
        return
      }
      if (ids.has(res.value.id))
        issues.push({ path: `skills[${i}].id`, message: `duplicate id ${res.value.id}` })
      ids.add(res.value.id)
      if (res.value.slashCommand) {
        if (slashes.has(res.value.slashCommand)) {
          issues.push({
            path: `skills[${i}].slashCommand`,
            message: `duplicate slash command /${res.value.slashCommand}`,
          })
        }
        slashes.add(res.value.slashCommand)
      }
      skills.push(res.value)
    })
  }
  if (issues.length) return { ok: false, issues }
  const plugin: SkillPlugin = {
    id: String(input.id),
    version,
    scope: input.scope as SkillScope,
    skills,
  }
  if (typeof input.name === 'string' && input.name.trim()) plugin.name = input.name.trim()
  if (editors?.length) plugin.targetEditors = editors
  return { ok: true, value: plugin }
}

export function formatIssues(issues: ValidationIssue[]): string {
  return issues.map((i) => (i.path ? `${i.path}: ${i.message}` : i.message)).join('; ')
}

// ---------------------------------------------------------------------------
// prompt templates
// ---------------------------------------------------------------------------

export interface PromptVariables {
  input?: string
  selection?: string
  editor?: SkillEditor
}

/** fills `{{input}}`, `{{selection}}` and `{{editor}}`; unknown placeholders are left alone */
export function renderPromptTemplate(
  skill: Pick<SkillDefinition, 'promptTemplate'>,
  vars: PromptVariables,
): string {
  return skill.promptTemplate.replace(
    /\{\{\s*(input|selection|editor)\s*\}\}/g,
    (_m, key: string) => {
      const v = vars[key as keyof PromptVariables]
      return v === undefined ? '' : String(v)
    },
  )
}

// ---------------------------------------------------------------------------
// SKILL.md
// ---------------------------------------------------------------------------

const FRONTMATTER_KEY = /^[A-Za-z0-9_.-]+$/

/** frontmatter keys the engine models, in the order they are written */
const KEY_ORDER = [
  'name',
  'description',
  'id',
  'scope',
  'version',
  'slashCommand',
  'targetEditors',
  'toolHints',
  'tags',
  'enabled',
  'license',
  'upstreamRepo',
  'engine',
  'upstreams',
] as const

/** spellings other tools use for the same keys */
const KEY_ALIASES: Record<string, (typeof KEY_ORDER)[number]> = {
  slash: 'slashCommand',
  slash_command: 'slashCommand',
  'slash-command': 'slashCommand',
  editors: 'targetEditors',
  target_editors: 'targetEditors',
  'target-editors': 'targetEditors',
  tools: 'toolHints',
  tool_hints: 'toolHints',
  'tool-hints': 'toolHints',
  upstream: 'upstreamRepo',
  upstream_repo: 'upstreamRepo',
  repository: 'upstreamRepo',
}

/** provenance keys, modelled only on open-source skills; elsewhere they are ordinary extra keys */
const PROVENANCE_KEYS = new Set<string>(['license', 'upstreamRepo', 'engine', 'upstreams'])

const MODELLED_KEYS = new Set<string>([...KEY_ORDER, ...Object.keys(KEY_ALIASES)])

/** a key that may live in `extra`: well-formed, safe, and not one the skill already models */
function isExtraKey(key: string, hasProvenance: boolean): boolean {
  if (!FRONTMATTER_KEY.test(key) || !isSafeObjectKey(key)) return false
  if (!MODELLED_KEYS.has(key)) return true
  const canonical = KEY_ALIASES[key] ?? key
  return PROVENANCE_KEYS.has(canonical) && !hasProvenance
}

type FrontValue = string | string[] | unknown

/**
 * Drops trailing whitespace in one backward scan. `replace(/\s+$/, '')` is
 * quadratic on text with many whitespace runs, which a large SKILL.md can be.
 */
export function trimEndWhitespace(text: string): string {
  let end = text.length
  while (end > 0 && /\s/.test(text.charAt(end - 1))) end--
  return end === text.length ? text : text.slice(0, end)
}

function leadingWhitespace(line: string): number {
  let n = 0
  while (n < line.length && /\s/.test(line.charAt(n))) n++
  return n
}

function normalizeBody(text: string): string {
  return trimEndWhitespace(text.replace(/\r\n?/g, '\n'))
}

/** JSON double-quoted strings are valid YAML double-quoted scalars */
function scalar(value: string): string {
  const plain =
    // eslint-disable-next-line no-control-regex -- YAML control characters require escaping.
    /^[A-Za-z0-9\u00a0-\uffff][^\u0000-\u001f\u007f\u2028\u2029:#"'\\[\]{}]*$/.test(value) &&
    value === value.trim() &&
    !/^(true|false|yes|no|on|off|null|~)$/i.test(value) &&
    !/^[-+]?[0-9.]+([eE][-+]?[0-9]+)?$/.test(value)
  return plain ? value : quoted(value)
}

/** JSON on one line: the two Unicode line separators are escaped too */
function jsonLine(value: unknown): string {
  return JSON.stringify(value)
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

const quoted = (value: string): string => jsonLine(value)

/** `[a, b]` when every item is plain; otherwise a JSON array, which parses back exactly */
function flowList(values: string[]): string {
  const plain = values.every((v) => scalar(v) === v && !v.includes(','))
  return `[${values.map((v) => (plain ? v : quoted(v))).join(', ')}]`
}

/** Writes a skill as a portable SKILL.md. */
export function serializeSkillMd(skill: SkillDefinition): string {
  const out: string[] = ['---']
  out.push(`name: ${scalar(skill.name)}`)
  out.push(`description: ${scalar(skill.description)}`)
  out.push(`id: ${skill.id}`)
  out.push(`scope: ${skill.scope}`)
  if (skill.version) out.push(`version: ${scalar(skill.version)}`)
  if (skill.slashCommand) out.push(`slashCommand: ${skill.slashCommand}`)
  if (skill.targetEditors?.length) out.push(`targetEditors: ${flowList(skill.targetEditors)}`)
  if (skill.toolHints?.length) out.push(`toolHints: ${flowList(skill.toolHints)}`)
  if (skill.tags?.length) out.push(`tags: ${flowList(skill.tags)}`)
  if (skill.enabled === false) out.push('enabled: false')
  if (skill.openSource) {
    const os = skill.openSource
    out.push(`license: ${os.license}`)
    out.push(`upstreamRepo: ${quoted(os.upstreamRepo)}`)
    out.push(`engine: ${scalar(os.engine)}`)
    out.push(`upstreams: ${jsonLine(os.upstreams)}`)
  }
  for (const key of Object.keys(skill.extra ?? {}).sort()) {
    const v = skill.extra?.[key]
    if (v !== undefined && isExtraKey(key, !!skill.openSource)) out.push(`${key}: ${scalar(v)}`)
  }
  out.push('---', '')
  const body = normalizeBody(skill.promptTemplate)
  return `${out.join('\n')}${body ? `\n${body}\n` : ''}`
}

function unquoteScalar(raw: string): string {
  const v = raw.trim()
  if (v.length > 1 && v.startsWith('"') && v.endsWith('"')) {
    try {
      const parsed: unknown = JSON.parse(v)
      if (typeof parsed === 'string') return parsed
    } catch {
      // not JSON-escaped; fall through to a plain strip
    }
    return v.slice(1, -1)
  }
  if (v.length > 1 && v.startsWith("'") && v.endsWith("'"))
    return v.slice(1, -1).replace(/''/g, "'")
  return v
}

function parseInline(raw: string): FrontValue {
  const v = raw.trim()
  if (v.startsWith('[') || v.startsWith('{')) {
    try {
      return JSON.parse(v) as unknown
    } catch {
      if (v.startsWith('[') && v.endsWith(']')) {
        return v
          .slice(1, -1)
          .split(',')
          .map((s) => unquoteScalar(s))
          .filter((s) => s !== '')
      }
    }
  }
  return unquoteScalar(v)
}

/** splits off the frontmatter; null when there is none or it never closes */
function splitFrontmatter(source: string): { block: string[]; body: string } | null {
  const text = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const open = /^---[ \t]*\n/.exec(text)
  if (!open) return null
  const rest = text.slice(open[0].length)
  const close = /^---[ \t]*(\n|$)/m.exec(rest)
  if (!close) return null
  return {
    block: rest.slice(0, close.index).split('\n'),
    body: rest.slice(close.index + close[0].length),
  }
}

function parseBlock(lines: string[]): Map<string, FrontValue> {
  const map = new Map<string, FrontValue>()
  let i = 0
  while (i < lines.length) {
    const line = trimEndWhitespace(lines[i] ?? '')
    i++
    if (!line.trim() || line.trimStart().startsWith('#') || /^\s/.test(line)) continue
    const kv = /^([A-Za-z0-9_.-]+):(?:[ \t]+([\s\S]*))?$/.exec(line)
    if (!kv) continue
    const key = kv[1] ?? ''
    const rawValue = (kv[2] ?? '').trim()
    // indented lines that follow belong to this key
    const nested: string[] = []
    while (i < lines.length && (/^\s/.test(lines[i] ?? '') || !(lines[i] ?? '').trim())) {
      nested.push(lines[i] ?? '')
      i++
    }
    while (nested.length && !(nested[nested.length - 1] ?? '').trim()) nested.pop()

    let value: FrontValue
    if (/^[|>][-+]?$/.test(rawValue)) {
      // a loop, not Math.min(...lines): spreading a huge block overflows the stack
      let indent = Infinity
      for (const l of nested) if (l.trim()) indent = Math.min(indent, leadingWhitespace(l))
      const body = nested.map((l) => l.slice(Number.isFinite(indent) ? indent : 0))
      value = rawValue.startsWith('|')
        ? body.join('\n')
        : body
            .map((l) => l.trim())
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim()
    } else if (!rawValue && nested.some((l) => /^\s*-\s/.test(l) || /^\s*-$/.test(l))) {
      value = nested
        .filter((l) => l.trim())
        .map((l) => unquoteScalar(l.trim().replace(/^-\s*/, '')))
        .filter((s) => s !== '')
    } else {
      const joined = [rawValue, ...nested.map((l) => l.trim()).filter(Boolean)].join(' ').trim()
      value = parseInline(joined)
    }
    // the first spelling of a key wins; a later duplicate is ignored
    if (!map.has(key)) map.set(key, value)
  }
  return map
}

const asList = (v: FrontValue): unknown =>
  typeof v === 'string'
    ? v
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : v

export interface ParseSkillMdOptions {
  /** id to use whatever the file says (the personal store's directory name) */
  id?: string
  /** id to use when the file has none; otherwise one is derived from `name` */
  fallbackId?: string
  /** scope to use when the file has none (default `personal`) */
  defaultScope?: SkillScope
  /** overrides any scope the file claims */
  forceScope?: SkillScope
}

/**
 * Reads a SKILL.md into a validated skill. Files without an `id` get one from
 * `fallbackId` or their `name`. Malformed frontmatter is reported, not
 * half-read.
 */
export function parseSkillMd(
  source: string,
  opts: ParseSkillMdOptions = {},
): ValidationResult<SkillDefinition> {
  const split = splitFrontmatter(source)
  if (!split)
    return {
      ok: false,
      issues: [{ path: 'frontmatter', message: 'missing or unclosed --- frontmatter' }],
    }
  const fm = parseBlock(split.block)
  /** a modelled key under its own name or any alias */
  const get = (canonical: string): FrontValue | undefined => {
    if (fm.has(canonical)) return fm.get(canonical)
    for (const [alias, target] of Object.entries(KEY_ALIASES)) {
      if (target === canonical && fm.has(alias)) return fm.get(alias)
    }
    return undefined
  }

  const name = get('name')
  const rawId = get('id')
  const id =
    opts.id ??
    (typeof rawId === 'string' && rawId
      ? rawId
      : (opts.fallbackId ?? (typeof name === 'string' ? slugifySkillId(name) : '')))
  const scope = opts.forceScope ?? get('scope') ?? opts.defaultScope ?? 'personal'
  const provenance = {
    license: get('license'),
    upstreamRepo: get('upstreamRepo'),
    engine: get('engine'),
    upstreams: get('upstreams'),
  }
  // open-source skills must carry provenance; any other scope keeps it only
  // when it is complete (a personal copy of a catalog skill), and otherwise
  // keeps those keys as ordinary extra keys
  const hasProvenance =
    scope === 'open-source' ||
    (Object.values(provenance).some((v) => v !== undefined) && isCompleteProvenance(provenance))

  const candidate: Record<string, unknown> = {
    id,
    name,
    description: get('description'),
    scope,
    promptTemplate: split.body.replace(/^\n/, ''),
  }
  if (get('version') !== undefined) candidate.version = String(get('version'))
  if (get('slashCommand') !== undefined) candidate.slashCommand = get('slashCommand')
  if (get('targetEditors') !== undefined) candidate.targetEditors = asList(get('targetEditors'))
  if (get('toolHints') !== undefined) candidate.toolHints = asList(get('toolHints'))
  if (get('tags') !== undefined) candidate.tags = asList(get('tags'))
  const enabled = get('enabled')
  if (enabled !== undefined) {
    candidate.enabled =
      enabled === 'true' || enabled === true
        ? true
        : enabled === 'false' || enabled === false
          ? false
          : enabled
  }
  if (hasProvenance) candidate.openSource = provenance
  const extra: Record<string, string> = {}
  for (const [k, v] of fm) {
    if (!isExtraKey(k, hasProvenance)) continue
    extra[k] = typeof v === 'string' ? v : JSON.stringify(v)
  }
  if (Object.keys(extra).length) candidate.extra = extra

  return validateSkill(candidate)
}
