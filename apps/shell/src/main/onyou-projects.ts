/// Projects: folders the user added so the AI panels can work inside them.
///
/// A project is a folder plus three files the app reads by convention:
///   AGENTS.md (fallback .onyou/instructions.md) — the user's instructions,
///   .onyou/memory.md — notes the AI appends, each one approved by the user.
/// The list (path, name, consent time) lives in app-settings.json.
///
/// Everything here is the enforcement side; the agent-core project skill only
/// shapes prompts. Rules applied on every call, not just on listing:
///   - consent: a folder is usable only after the user allowed, in a dialog,
///     that its files may be read and sent to the chosen AI provider;
///   - excludes: hidden entries (dotfiles, .git, .onyou), node_modules and
///     similar dependency folders, .env and key/credential-like files;
///   - confinement: paths resolve inside the folder's realpath and must equal
///     their own realpath, so a symlink anywhere below the root is refused.
/// Not to be confused with @genoffice/project-store (per-file chat history).

import { createHash } from 'node:crypto'
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
} from 'node:fs'
import { basename, extname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import type {
  ProjectContextSnapshot,
  ProjectFileEntry,
  ProjectReadPage,
  ProjectSearchHit,
} from '@genoffice/agent-core'

/** app-settings.json key: the registered project folders */
export const PROJECTS_KEY = 'onyouProjects'
/** app-settings.json key: the project the composer chips currently point at */
export const ACTIVE_PROJECT_KEY = 'onyouActiveProject'

export const INSTRUCTIONS_MAX_CHARS = 8_000
export const MEMORY_MAX_CHARS = 4_000
export const CONTEXT_FILES_MAX_CHARS = 2_500
/** the walk stops here; a project is a working folder, not a disk */
export const WALK_MAX_FILES = 5_000
const WALK_MAX_DEPTH = 12
/** directories the walk opens at most, so a folder of empty or excluded
 * subfolders cannot keep the main process busy either */
export const WALK_MAX_DIRS = 2_000
/** how long the per-turn context reuses a walk (window focus re-asks often) */
const SNAPSHOT_WALK_TTL_MS = 10_000
/** read cap for AGENTS.md / memory.md */
const SMALL_FILE_MAX_BYTES = 256 * 1024
/** one read_project_file page (same paging as the knowledge base) */
export const PROJECT_READ_CHUNK_CHARS = 24_000
/** plain-text files bigger than this are not grepped by search */
const SEARCH_TEXT_MAX_BYTES = 1024 * 1024
const SEARCH_SCAN_MAX_FILES = 800
const SEARCH_SCAN_MAX_BYTES = 24 * 1024 * 1024
export const MEMORY_APPEND_MAX_CHARS = 2_000

export interface ProjectEntry {
  id: string
  /** absolute folder path as the user picked it */
  path: string
  name: string
  /** ms epoch of the consent; null = never allowed (unusable) */
  consentAt: number | null
}

export function projectId(path: string): string {
  return createHash('sha256').update(resolve(path)).digest('hex').slice(0, 12)
}

/** tolerant read of the settings value */
export function readProjects(settings: Record<string, unknown>): ProjectEntry[] {
  const raw = settings[PROJECTS_KEY]
  if (!Array.isArray(raw)) return []
  const out: ProjectEntry[] = []
  const seen = new Set<string>()
  for (const item of raw as unknown[]) {
    if (!item || typeof item !== 'object') continue
    const r = item as Record<string, unknown>
    if (typeof r.path !== 'string' || !isAbsolute(r.path)) continue
    const id = projectId(r.path)
    if (seen.has(id)) continue
    seen.add(id)
    const consentAt =
      typeof r.consentAt === 'number' && Number.isFinite(r.consentAt) && r.consentAt > 0
        ? r.consentAt
        : null
    const name =
      typeof r.name === 'string' && r.name.trim() ? r.name.trim() : basename(r.path) || r.path
    out.push({ id, path: r.path, name, consentAt })
  }
  return out
}

/** the settings value to store (id is derived, not persisted) */
export function serializeProjects(list: readonly ProjectEntry[]): unknown[] {
  return list.map((p) => ({ path: p.path, name: p.name, consentAt: p.consentAt }))
}

/** list with `path` added (or its consent refreshed when already there) */
export function withProject(
  list: readonly ProjectEntry[],
  path: string,
  consentAt: number,
): ProjectEntry[] {
  const id = projectId(path)
  const existing = list.find((p) => p.id === id)
  if (existing) return list.map((p) => (p.id === id ? { ...p, consentAt } : p))
  return [...list, { id, path, name: basename(path) || path, consentAt }]
}

export function withoutProject(list: readonly ProjectEntry[], id: string): ProjectEntry[] {
  return list.filter((p) => p.id !== id)
}

export function readActiveProjectId(
  settings: Record<string, unknown>,
  list: readonly ProjectEntry[],
): string | null {
  const id = settings[ACTIVE_PROJECT_KEY]
  if (typeof id !== 'string') return null
  return list.some((p) => p.id === id && p.consentAt !== null) ? id : null
}

/** the entry for `id`, or a throw when it is unknown or never consented */
export function requireConsented(list: readonly ProjectEntry[], id: unknown): ProjectEntry {
  const entry = typeof id === 'string' ? list.find((p) => p.id === id) : undefined
  if (!entry) throw new Error('unknown project')
  if (entry.consentAt === null) throw new Error('the project folder was not allowed for AI use')
  return entry
}

// ---- excludes ----

const EXCLUDED_DIRS = new Set(['node_modules', 'bower_components', '__pycache__', 'venv', 'Pods'])
const SECRET_EXTS = new Set([
  '.pem',
  '.key',
  '.p12',
  '.pfx',
  '.jks',
  '.keystore',
  '.kdbx',
  '.ppk',
  '.gpg',
  '.asc',
  '.der',
  '.crt',
  '.cer',
  '.env',
])
const SECRET_NAME =
  /^(id_(rsa|dsa|ecdsa|ed25519)(\.pub)?|known_hosts|authorized_keys)$|(^|[-_.])(secrets?|credentials?|private[-_]?key|service[-_]?account)([-_.]|$)/i

/** true when a path segment must never be listed or read */
export function isExcludedName(name: string, isDir: boolean): boolean {
  if (!name || name.startsWith('.')) return true
  if (isDir) return EXCLUDED_DIRS.has(name)
  if (SECRET_EXTS.has(extname(name).toLowerCase())) return true
  return SECRET_NAME.test(name)
}

// ---- confinement ----

/** the folder's realpath; throws when it is gone or not a folder */
export function projectRealRoot(entry: ProjectEntry): string {
  const real = realpathSync.native(entry.path)
  if (!statSync(real).isDirectory()) throw new Error('the project folder is not a folder')
  return real
}

function toRel(realRoot: string, abs: string): string {
  return relative(realRoot, abs).split(sep).join('/')
}

/**
 * A model-supplied path → the real absolute path of a readable project file.
 * Relative paths resolve against the root; absolute ones must already be
 * inside it. Every segment passes the exclude rules, and the result must be
 * its own realpath (no symlink at any level below the root).
 */
export function resolveProjectFile(realRoot: string, input: string): string {
  const raw = input.trim().replace(/\\/g, '/')
  if (!raw) throw new Error('path must not be empty')
  const abs = isAbsolute(raw) ? resolve(raw) : resolve(realRoot, raw)
  const rel = relative(realRoot, abs)
  if (!rel || rel.startsWith('..') || isAbsolute(rel))
    throw new Error('path is outside the project')
  const segments = rel.split(sep)
  segments.forEach((seg, i) => {
    if (isExcludedName(seg, i < segments.length - 1)) {
      throw new Error(`"${toRel(realRoot, abs)}" is excluded from AI access`)
    }
  })
  // refuse a symlink at any level below the root (lstat each component) …
  let cur = realRoot
  for (const seg of segments) {
    let next = join(cur, seg)
    let st: ReturnType<typeof lstatSync>
    try {
      st = lstatSync(next)
    } catch {
      // a normalization-sensitive volume (Linux, Windows) keeps names byte for
      // byte: take the stored entry whose NFC form is the one the model sent
      try {
        const want = seg.normalize('NFC')
        const stored = readdirSync(cur).find((name) => name.normalize('NFC') === want)
        if (stored === undefined) throw new Error('no match')
        next = join(cur, stored)
        st = lstatSync(next)
      } catch {
        throw new Error(`no such project file: ${toRel(realRoot, abs)}`)
      }
    }
    if (st.isSymbolicLink()) throw new Error('symlinked paths are not followed')
    cur = next
  }
  // … then take the realpath as canonical: on case-insensitive or
  // normalization-insensitive volumes (macOS, NFC vs NFD Hangul) the spelling
  // the model sent may differ from the stored name, so the confinement and
  // the excludes run again on the real segments
  const real = realpathSync.native(cur)
  const realRel = relative(realRoot, real)
  if (!realRel || realRel.startsWith('..') || isAbsolute(realRel))
    throw new Error('path is outside the project')
  const realSegments = realRel.split(sep)
  realSegments.forEach((seg, i) => {
    if (isExcludedName(seg, i < realSegments.length - 1)) {
      throw new Error(`"${toRel(realRoot, real)}" is excluded from AI access`)
    }
  })
  if (!statSync(real).isFile()) throw new Error('not a file')
  return real
}

/**
 * Write target for one of the app's own project files (AGENTS.md,
 * .onyou/instructions.md, .onyou/memory.md): every existing level must be a
 * real directory / regular file, never a symlink. Creates .onyou when asked.
 */
export function safeProjectWriteTarget(
  realRoot: string,
  parts: readonly string[],
  createDirs: boolean,
): string {
  let cur = realRoot
  for (let i = 0; i < parts.length; i++) {
    cur = join(cur, parts[i]!)
    const last = i === parts.length - 1
    let st: ReturnType<typeof lstatSync> | null
    try {
      st = lstatSync(cur)
    } catch {
      st = null
    }
    if (!st) {
      if (last) break
      if (!createDirs) throw new Error('project folder is missing')
      mkdirSync(cur)
      continue
    }
    if (st.isSymbolicLink()) throw new Error('symlinked project files are not written')
    if (last ? !st.isFile() : !st.isDirectory()) throw new Error('unexpected project file type')
  }
  return cur
}

/** read AGENTS.md-style files the same careful way (no symlinks, size-capped) */
function readSmall(realRoot: string, parts: readonly string[]): string | null {
  let cur = realRoot
  for (const part of parts) {
    cur = join(cur, part)
    try {
      if (lstatSync(cur).isSymbolicLink()) return null
    } catch {
      return null
    }
  }
  try {
    const st = statSync(cur)
    if (!st.isFile()) return null
    const buf = readFileSync(cur)
    return buf.subarray(0, SMALL_FILE_MAX_BYTES).toString('utf8')
  } catch {
    return null
  }
}

export const INSTRUCTION_SOURCES: ReadonlyArray<readonly string[]> = [
  ['AGENTS.md'],
  ['.onyou', 'instructions.md'],
]
export const MEMORY_PARTS = ['.onyou', 'memory.md'] as const

export function readProjectInstructions(realRoot: string): {
  source: string | null
  text: string
} {
  for (const parts of INSTRUCTION_SOURCES) {
    const text = readSmall(realRoot, parts)
    if (text !== null) return { source: parts.join('/'), text }
  }
  return { source: null, text: '' }
}

export function readProjectMemory(realRoot: string): string {
  return readSmall(realRoot, MEMORY_PARTS) ?? ''
}

/** where Home › Edit instructions saves: the existing source, else AGENTS.md */
export function instructionsWriteParts(realRoot: string): readonly string[] {
  for (const parts of INSTRUCTION_SOURCES) {
    if (existsSync(join(realRoot, ...parts))) return parts
  }
  return INSTRUCTION_SOURCES[0]!
}

// ---- the walk ----

export interface ProjectWalk {
  files: Array<{ rel: string; abs: string; size: number }>
  /** stopped at WALK_MAX_FILES / WALK_MAX_DIRS / depth */
  truncated: boolean
}

/** why an entry is never listed or read (Manage folders › Files shows these) */
export type ExcludedReason = 'hidden' | 'dependency' | 'secret' | 'link'

export function excludedReason(name: string, isDir: boolean): ExcludedReason | null {
  if (!isExcludedName(name, isDir)) return null
  if (!name || name.startsWith('.')) return 'hidden'
  return isDir ? 'dependency' : 'secret'
}

/** breadth-first, sorted, symlinks skipped, excludes applied */
export function walkProject(
  realRoot: string,
  maxFiles = WALK_MAX_FILES,
  onExcluded?: (rel: string, isDir: boolean, reason: ExcludedReason) => void,
  maxDirs = WALK_MAX_DIRS,
): ProjectWalk {
  const files: ProjectWalk['files'] = []
  let truncated = false
  let dirs = 0
  let level: string[] = [realRoot]
  for (let depth = 0; level.length > 0; depth++) {
    if (depth > WALK_MAX_DEPTH) {
      truncated = true
      break
    }
    const next: string[] = []
    for (const dir of level) {
      if (dirs >= maxDirs) return { files, truncated: true }
      dirs++
      let entries: import('node:fs').Dirent[]
      try {
        entries = readdirSync(dir, { withFileTypes: true })
      } catch {
        continue
      }
      entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
      for (const ent of entries) {
        const abs = join(dir, ent.name)
        if (ent.isSymbolicLink()) {
          onExcluded?.(toRel(realRoot, abs), false, 'link')
          continue
        }
        if (ent.isDirectory()) {
          const why = excludedReason(ent.name, true)
          if (why) onExcluded?.(toRel(realRoot, abs), true, why)
          else next.push(abs)
          continue
        }
        if (!ent.isFile()) continue
        const why = excludedReason(ent.name, false)
        if (why) {
          onExcluded?.(toRel(realRoot, abs), false, why)
          continue
        }
        if (files.length >= maxFiles) {
          truncated = true
          return { files, truncated }
        }
        let size: number
        try {
          size = statSync(abs).size
        } catch {
          continue
        }
        files.push({ rel: toRel(realRoot, abs), abs, size })
      }
    }
    level = next
  }
  return { files, truncated }
}

const snapshotWalks = new Map<string, { at: number; walk: ProjectWalk }>()

/** the walk for the per-turn context, reused for a few seconds per folder */
function snapshotWalk(realRoot: string, now = Date.now()): ProjectWalk {
  const hit = snapshotWalks.get(realRoot)
  if (hit && now - hit.at < SNAPSHOT_WALK_TTL_MS) return hit.walk
  const walk = walkProject(realRoot)
  for (const [root, cached] of snapshotWalks) {
    if (now - cached.at >= SNAPSHOT_WALK_TTL_MS) snapshotWalks.delete(root)
  }
  snapshotWalks.set(realRoot, { at: now, walk })
  return walk
}

/** tests: forget cached walks */
export function clearProjectWalkCache(): void {
  snapshotWalks.clear()
}

// ---- context ----

function capHead(text: string, max: number): { text: string; cut: boolean } {
  return text.length <= max ? { text, cut: false } : { text: text.slice(0, max), cut: true }
}

/** memory keeps its newest notes: cut from the front, at a line start when possible */
function capTail(text: string, max: number): { text: string; cut: boolean } {
  if (text.length <= max) return { text, cut: false }
  let tail = text.slice(text.length - max)
  const nl = tail.indexOf('\n')
  if (nl >= 0 && nl < max / 4) tail = tail.slice(nl + 1)
  return { text: tail, cut: true }
}

export function buildProjectSnapshot(
  entry: ProjectEntry,
  realRoot: string,
): ProjectContextSnapshot {
  const instr = readProjectInstructions(realRoot)
  const instructions = capHead(instr.text, INSTRUCTIONS_MAX_CHARS)
  const memory = capTail(readProjectMemory(realRoot), MEMORY_MAX_CHARS)
  const walk = snapshotWalk(realRoot)
  const names: string[] = []
  let used = 0
  for (const f of walk.files) {
    if (used + f.rel.length + 1 > CONTEXT_FILES_MAX_CHARS) break
    names.push(f.rel)
    used += f.rel.length + 1
  }
  return {
    id: entry.id,
    name: entry.name,
    root: realRoot,
    instructions: instructions.text,
    instructionsSource: instr.source,
    instructionsTruncated: instructions.cut,
    memory: memory.text,
    memoryTruncated: memory.cut,
    files: names,
    totalFiles: walk.files.length,
    filesTruncated: walk.truncated || names.length < walk.files.length,
  }
}

// ---- list / search / read ----

export function listProjectFiles(
  realRoot: string,
  query: string,
  limit: number,
): { files: ProjectFileEntry[]; truncated: boolean } {
  const q = query.trim().toLowerCase()
  const walk = walkProject(realRoot)
  const matched = q ? walk.files.filter((f) => f.rel.toLowerCase().includes(q)) : walk.files
  return {
    files: matched.slice(0, limit).map((f) => ({ path: f.rel, abs: f.abs, sizeBytes: f.size })),
    truncated: walk.truncated || matched.length > limit,
  }
}

/** extensions grepped directly as UTF-8 (everything else goes through the file index) */
const PLAIN_TEXT_EXTS = new Set(
  (
    'md markdown txt text rst adoc org tex csv tsv json jsonl yaml yml toml ini cfg conf log xml ' +
    'html htm css scss less js mjs cjs jsx ts tsx py rb go rs java kt kts swift c h cc cpp hpp cs ' +
    'php sh bash zsh ps1 sql r lua dart vue svelte gradle properties'
  )
    .split(' ')
    .map((e) => `.${e}`),
)

export function isPlainTextFile(name: string): boolean {
  return PLAIN_TEXT_EXTS.has(extname(name).toLowerCase())
}

function snippetAround(text: string, at: number, len: number): string {
  const start = Math.max(0, at - 80)
  const end = Math.min(text.length, at + len + 120)
  return (
    (start > 0 ? '…' : '') +
    text.slice(start, end).replace(/\s+/g, ' ').trim() +
    (end < text.length ? '…' : '')
  )
}

/**
 * File names + plain-text content (bounded grep) + full-text index hits that
 * fall inside the project. `indexSearch` is the shell's file index (it covers
 * office files in indexed folders); its hits pass the same confinement.
 */
export function searchProject(
  realRoot: string,
  query: string,
  limit: number,
  indexSearch?: (q: string) => ReadonlyArray<{ path: string; snippetText?: string }>,
): ProjectSearchHit[] {
  const q = query.trim().slice(0, 200)
  if (!q) return []
  const lower = q.toLowerCase()
  const terms = lower.split(/\s+/).filter(Boolean)
  const hits: ProjectSearchHit[] = []
  const seen = new Set<string>()
  const push = (abs: string, rel: string, snippet: string) => {
    if (seen.has(abs) || hits.length >= limit) return
    seen.add(abs)
    hits.push({ path: rel, abs, snippet })
  }
  const walk = walkProject(realRoot)
  // content first: a body match says more than a name match
  let scanned = 0
  let bytes = 0
  for (const f of walk.files) {
    if (hits.length >= limit) break
    if (!isPlainTextFile(f.rel) || f.size > SEARCH_TEXT_MAX_BYTES) continue
    if (scanned >= SEARCH_SCAN_MAX_FILES || bytes + f.size > SEARCH_SCAN_MAX_BYTES) break
    scanned++
    bytes += f.size
    let text: string
    try {
      text = readFileSync(f.abs, 'utf8')
    } catch {
      continue
    }
    const hay = text.toLowerCase()
    let at = hay.indexOf(lower)
    let len = lower.length
    if (at < 0 && terms.length > 1 && terms.every((t) => hay.includes(t))) {
      at = hay.indexOf(terms[0]!)
      len = terms[0]!.length
    }
    if (at >= 0) push(f.abs, f.rel, snippetAround(text, at, len))
  }
  if (indexSearch && hits.length < limit) {
    const prefix = realRoot.endsWith(sep) ? realRoot : realRoot + sep
    for (const hit of indexSearch(q)) {
      if (hits.length >= limit) break
      if (!hit.path.startsWith(prefix)) continue
      try {
        const abs = resolveProjectFile(realRoot, hit.path)
        push(abs, toRel(realRoot, abs), hit.snippetText ?? '')
      } catch {
        // excluded or symlinked: the index does not know our rules
      }
    }
  }
  for (const f of walk.files) {
    if (hits.length >= limit) break
    const rel = f.rel.toLowerCase()
    if (rel.includes(lower) || terms.every((t) => rel.includes(t))) push(f.abs, f.rel, '')
  }
  return hits
}

/**
 * One page of a project file. Plain-text files are read as UTF-8; the rest
 * goes through `parseDoc` (the knowledge-base reader: docx/pdf/xlsx/pptx…).
 */
export async function readProjectFilePage(
  realRoot: string,
  input: string,
  offset: number,
  parseDoc: (abs: string) => Promise<string>,
): Promise<ProjectReadPage> {
  const abs = resolveProjectFile(realRoot, input)
  const text = isPlainTextFile(abs)
    ? (() => {
        if (statSync(abs).size > 8 * 1024 * 1024) throw new Error('file too large to read')
        return readFileSync(abs, 'utf8')
      })()
    : await parseDoc(abs)
  const start = Number.isFinite(offset) ? Math.max(0, Math.floor(offset)) : 0
  return {
    path: toRel(realRoot, abs),
    abs,
    text: start >= text.length ? '' : text.slice(start, start + PROJECT_READ_CHUNK_CHARS),
    totalChars: text.length,
    offset: start,
  }
}

// ---- memory append ----

export interface MemoryAppendPlan {
  /** absolute target (.onyou/memory.md) */
  target: string
  current: string
  next: string
  /** the lines being added, as the approval dialog shows them */
  diff: string
}

export function normalizeMemoryNote(text: string): string {
  // a blank line separates notes in memory.md, so one note never holds one
  const note = text
    .replace(/\r\n?/g, '\n')
    .replace(/\n(?:[ \t]*\n)+/g, '\n')
    .trim()
  if (!note) throw new Error('the note is empty')
  if (note.length > MEMORY_APPEND_MAX_CHARS) throw new Error('the note is too long')
  return note
}

export function planMemoryAppend(realRoot: string, text: string): MemoryAppendPlan {
  const note = normalizeMemoryNote(text)
  const target = safeProjectWriteTarget(realRoot, MEMORY_PARTS, true)
  const current = existsSync(target) ? readFileSync(target, 'utf8') : ''
  const base = current && !current.endsWith('\n') ? `${current}\n` : current
  const next = `${base}${base ? '\n' : ''}${note}\n`
  const diff = note
    .split('\n')
    .map((line) => `+ ${line}`)
    .join('\n')
  return { target, current, next, diff }
}

/** the whole append flow; the user's approval gates the write */
export async function appendProjectMemory(
  realRoot: string,
  text: string,
  confirm: (plan: MemoryAppendPlan) => Promise<boolean>,
  write: (path: string, text: string) => Promise<void>,
): Promise<{ applied: boolean; reason?: string }> {
  const plan = planMemoryAppend(realRoot, text)
  if (!(await confirm(plan))) return { applied: false, reason: 'declined' }
  // re-check right before writing: the dialog may have been open a while
  safeProjectWriteTarget(realRoot, MEMORY_PARTS, true)
  await write(plan.target, plan.next)
  return { applied: true }
}

export const INSTRUCTIONS_MAX_WRITE_CHARS = 200_000

export async function writeProjectInstructions(
  realRoot: string,
  text: string,
  write: (path: string, text: string) => Promise<void>,
): Promise<{ source: string }> {
  if (text.length > INSTRUCTIONS_MAX_WRITE_CHARS) throw new Error('the instructions are too long')
  const parts = instructionsWriteParts(realRoot)
  const target = safeProjectWriteTarget(realRoot, parts, true)
  await write(target, text)
  return { source: parts.join('/') }
}

// ---- Manage folders: memory and files tabs ----

/** the memory file as notes: blocks separated by a blank line (how appends write it) */
export function splitMemoryNotes(text: string): string[] {
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n[ \t]*\n/)
    .map((note) => note.trim())
    .filter(Boolean)
}

/** whole-file edits from Manage folders › Memory */
export const MEMORY_EDIT_MAX_CHARS = 20_000

export async function writeProjectMemory(
  realRoot: string,
  text: string,
  write: (path: string, text: string) => Promise<void>,
  /** the file as the editor saw it: an approved note added meanwhile refuses the write */
  expected?: string,
): Promise<void> {
  if (expected !== undefined && readProjectMemory(realRoot) !== expected)
    throw new Error('the memory changed meanwhile; open it again')
  const clean = text.replace(/\r\n?/g, '\n').trim()
  if (clean.length > MEMORY_EDIT_MAX_CHARS) throw new Error('the memory is too long')
  const target = safeProjectWriteTarget(realRoot, MEMORY_PARTS, true)
  await write(target, clean ? `${clean}\n` : '')
}

export type FileKind = 'documents' | 'spreadsheets' | 'presentations' | 'pdf' | 'other'

const KIND_BY_EXT: Record<string, FileKind> = {
  '.docx': 'documents',
  '.doc': 'documents',
  '.odt': 'documents',
  '.rtf': 'documents',
  '.hwp': 'documents',
  '.hwpx': 'documents',
  '.md': 'documents',
  '.txt': 'documents',
  '.html': 'documents',
  '.htm': 'documents',
  '.pages': 'documents',
  '.xlsx': 'spreadsheets',
  '.xls': 'spreadsheets',
  '.xlsm': 'spreadsheets',
  '.csv': 'spreadsheets',
  '.tsv': 'spreadsheets',
  '.ods': 'spreadsheets',
  '.numbers': 'spreadsheets',
  '.pptx': 'presentations',
  '.ppt': 'presentations',
  '.odp': 'presentations',
  '.pdf': 'pdf',
}

export interface ProjectFileSummary {
  total: number
  byKind: Record<FileKind, number>
  /** stopped at WALK_MAX_FILES or the depth limit */
  truncated: boolean
  /** never listed or read, nearest first; at most EXCLUDED_LIST_MAX entries.
   *  Hidden files (.DS_Store and the like) are only counted, in hiddenFiles. */
  excluded: Array<{ rel: string; isDir: boolean; reason: ExcludedReason }>
  excludedMore: number
  hiddenFiles: number
}

export const EXCLUDED_LIST_MAX = 50

export function summarizeProjectFiles(realRoot: string): ProjectFileSummary {
  const excluded: ProjectFileSummary['excluded'] = []
  let excludedMore = 0
  let hiddenFiles = 0
  const walk = walkProject(realRoot, WALK_MAX_FILES, (rel, isDir, reason) => {
    // the app's own folder is not news to the user
    if (rel === '.onyou') return
    // one per Finder-visited folder: a count, not a row each
    if (reason === 'hidden' && !isDir) {
      hiddenFiles++
      return
    }
    if (excluded.length < EXCLUDED_LIST_MAX) excluded.push({ rel, isDir, reason })
    else excludedMore++
  })
  const byKind: Record<FileKind, number> = {
    documents: 0,
    spreadsheets: 0,
    presentations: 0,
    pdf: 0,
    other: 0,
  }
  for (const f of walk.files) byKind[KIND_BY_EXT[extname(f.rel).toLowerCase()] ?? 'other']++
  return {
    total: walk.files.length,
    byKind,
    truncated: walk.truncated,
    excluded,
    excludedMore,
    hiddenFiles,
  }
}
