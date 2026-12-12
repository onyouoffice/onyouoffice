import { existsSync, realpathSync, statSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import {
  basename,
  delimiter,
  dirname,
  isAbsolute,
  join,
  normalize,
  relative,
  resolve,
  sep,
} from 'node:path'
import { parseArgs, type ParsedArgs } from '@genoffice/cli/args'
import type { CliRunRequest, CliRunResult, CliStagedFile } from '@genoffice/agent-core'
import type { CliRunner } from './mcp/cli-runner'
import { isExcludedName } from './onyou-projects'

/**
 * The home screen's Ask AI running the bundled `genoffice` CLI. The renderer
 * sends a command line and the files it wants staged; this module decides what
 * may run and where it may touch the disk:
 *
 * - only document commands — no `open`, `mcp`, `skill`, `install-cli`;
 * - no `--force`; edits require a new output even inside the save folder.
 * - reads and writes confined by GENOFFICE_ALLOWED_ROOTS to the conversation's
 *   work directory and the save folder; the starred files and the files
 *   attached to the conversation are readable one by one through
 *   GENOFFICE_ALLOWED_FILES — never their folders, so a sibling file the user
 *   did not hand over stays out of reach, and never for writing;
 * - staged files land inside the work directory only (relative, no `..`).
 */

export const HOME_CLI_COMMANDS: readonly string[] = [
  'info',
  'convert',
  'create',
  'slides',
  'sheet',
  'docs',
  'merge',
  'pdf',
  'render',
  'guide',
  'search',
  'image',
  'media',
  'capabilities',
]

const MAX_ARGS = 32
const MAX_ARG_CHARS = 1000
const MAX_FILES = 64
const MAX_FILE_CHARS = 4_000_000
const MAX_STD_CHARS = 64_000
const SESSION_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/

export class HomeCliError extends Error {}

export function validateHomeCliArgs(raw: unknown, longArgHint = 'stage it as a file'): string[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new HomeCliError('args must be a non-empty array of strings')
  }
  if (raw.length > MAX_ARGS) throw new HomeCliError(`at most ${MAX_ARGS} arguments`)
  const args: string[] = []
  for (const item of raw) {
    if (typeof item !== 'string' || item.trim() === '') {
      throw new HomeCliError('every argument must be a non-empty string')
    }
    if (item.length > MAX_ARG_CHARS) {
      throw new HomeCliError(
        `an argument is longer than ${MAX_ARG_CHARS} characters; ${longArgHint}`,
      )
    }
    // the runner appends --json itself; a model that adds one is not wrong, just redundant
    if (item === '--json') continue
    args.push(item)
  }
  const command = args[0]
  if (command === undefined) throw new HomeCliError('args must name a command')
  if (command !== '--help' && !HOME_CLI_COMMANDS.includes(command)) {
    throw new HomeCliError(
      `"${command}" is not available here; commands: ${HOME_CLI_COMMANDS.join(', ')}`,
    )
  }
  if (args.includes('--force')) {
    throw new HomeCliError('--force is not allowed: choose a file name that does not exist yet')
  }
  return args
}

/** apply / replace flags that take no value (the CLI list is registry-wide; these are the ones a model sends here) */
const BOOLEAN_FLAGS = new Set([
  'dry-run',
  'track',
  'best-effort',
  'stop-on-error',
  'help',
  'force',
  'json',
])

/**
 * The file an `apply` / `replace` rewrites when no --out is given, or null.
 * Parsed with the CLI's own parseArgs so `--out=dest`, `--ops o.json a.docx`
 * and a flag followed by another flag all read the way the CLI will read them.
 * An apply with no positional at all is refused rather than guessed.
 */
export function inPlaceTarget(args: readonly string[], cwd = process.cwd()): string | null {
  const sub = args[1]
  if (sub !== 'apply' && sub !== 'replace') return null
  let parsed: ParsedArgs
  try {
    parsed = parseArgs(args.slice(2), BOOLEAN_FLAGS)
  } catch (err) {
    throw new HomeCliError(err instanceof Error ? err.message : String(err))
  }
  if (parsed.flags.help !== undefined) return null
  const target = parsed.positionals[0]
  if (target === undefined) {
    throw new HomeCliError(`${args[0]} ${sub} needs the file to edit as an argument`)
  }
  const out = parsed.flags.out
  if (typeof out === 'string' && out.trim() && resolve(cwd, out) !== resolve(cwd, target))
    return null
  return target
}

function isInside(root: string, path: string): boolean {
  const rel = relative(resolve(root), resolve(path))
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))
}

export function validateSessionId(raw: unknown): string {
  if (typeof raw !== 'string' || !SESSION_ID.test(raw)) throw new HomeCliError('bad session id')
  return raw
}

/** a staged name stays inside the work directory: relative, normalized, no `..` segment */
export function stagedPath(workDir: string, name: string): string {
  if (isAbsolute(name) || /^[A-Za-z]:/.test(name)) {
    throw new HomeCliError(`staged file names are relative to the work directory: ${name}`)
  }
  const rel = normalize(name.replace(/\\/g, '/'))
  if (rel === '.' || rel.split(sep).includes('..')) {
    throw new HomeCliError(`staged file name escapes the work directory: ${name}`)
  }
  return join(workDir, rel)
}

export function validateStagedFiles(raw: unknown): CliStagedFile[] {
  if (raw === undefined || raw === null) return []
  if (!Array.isArray(raw)) throw new HomeCliError('files must be an array')
  if (raw.length > MAX_FILES) throw new HomeCliError(`at most ${MAX_FILES} files per call`)
  const out: CliStagedFile[] = []
  for (const item of raw) {
    const { name, content } = (item && typeof item === 'object' ? item : {}) as Record<
      string,
      unknown
    >
    if (typeof name !== 'string' || !name.trim() || typeof content !== 'string') {
      throw new HomeCliError('every file needs a string name and string content')
    }
    if (content.length > MAX_FILE_CHARS) throw new HomeCliError(`${name} is too large to stage`)
    out.push({ name, content })
  }
  return out
}

export interface HomeCliDeps {
  runner: () => CliRunner
  /** scratch root for all conversations (under userData, never a document folder) */
  workRoot: () => string
  /** finished documents go here */
  outDir: () => string
  /** the starred files: each one (not its folder) becomes readable */
  sourcePaths: () => readonly string[]
  recordRecent: (path: string) => void
}

export interface HomeCliRunRequest extends CliRunRequest {
  /** files the user attached to the conversation; each one (not its folder) becomes readable */
  sources?: string[]
}

/** absolute paths of existing regular files; anything else is dropped silently */
export function validateSources(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const out: string[] = []
  for (const item of raw) {
    if (typeof item !== 'string' || !isAbsolute(item)) continue
    try {
      if (statSync(item).isFile()) out.push(item)
    } catch {
      // vanished since it was attached: no root for it
    }
  }
  return out
}

export interface HomeCliContext {
  workDir: string
  outDir: string
}

export function homeCliContext(deps: HomeCliDeps, sessionId: string): HomeCliContext {
  return { workDir: join(deps.workRoot(), validateSessionId(sessionId)), outDir: deps.outDir() }
}

/** PATH-style GENOFFICE_ALLOWED_ROOTS for one run: the work directory and the save folder only */
export function allowedRootsFor(ctx: HomeCliContext): string {
  return [...new Set<string>([resolve(ctx.workDir), resolve(ctx.outDir)])].join(delimiter)
}

/** on-disk spelling of an existing path (the CLI's exact-file rule); the resolved spelling when it cannot be read */
function realOrResolved(path: string): string {
  try {
    return realpathSync.native(resolve(path))
  } catch {
    return resolve(path)
  }
}

/**
 * PATH-style GENOFFICE_ALLOWED_FILES for one run: the exact files (realpaths,
 * de-duplicated) the CLI may read on top of the roots. A file's folder is
 * never granted, so its siblings stay unreadable.
 */
export function allowedFilesFor(sourcePaths: readonly string[]): string {
  const files = new Set<string>()
  for (const path of sourcePaths) {
    if (!isAbsolute(path) || path.includes(delimiter)) continue
    files.add(realOrResolved(path))
  }
  return [...files].join(delimiter)
}

const MAX_DROP_PATHS = 64
/** a dotfile / dot-folder or a name that looks like a key or a credential (the Projects exclude rules) */
const isSecretName = (name: string): boolean => isExcludedName(name, false)

export interface InternalDropScope {
  recent: readonly string[]
  starred: readonly string[]
  /** the folder tree's roots (save folder + added folders) */
  roots: readonly string[]
}

/**
 * The paths of an in-app drag (Home's file list / folder tree onto a chat or
 * an editor) that the dropping view may read: absolute paths of existing
 * regular files that are a recent or starred file, or that sit inside one of
 * the folder roots with no hidden or secret-looking segment on the way. The
 * check runs on the realpath, so a symlink cannot smuggle a file in. Returns
 * the accepted paths as given (resolved), de-duplicated.
 */
export function validateInternalDrop(raw: unknown, scope: InternalDropScope): string[] {
  if (!Array.isArray(raw)) return []
  const exact = new Set<string>()
  for (const p of [...scope.recent, ...scope.starred]) {
    if (typeof p !== 'string' || !isAbsolute(p)) continue
    exact.add(resolve(p))
    exact.add(realOrResolved(p))
  }
  const roots = scope.roots
    .filter((r) => typeof r === 'string' && isAbsolute(r))
    .map((r) => (existsSync(r) ? realOrResolved(r) : null))
    .filter((r): r is string => r !== null)
  const out = new Set<string>()
  for (const item of raw.slice(0, MAX_DROP_PATHS)) {
    if (typeof item !== 'string' || !isAbsolute(item) || item.includes('\0')) continue
    const given = resolve(item)
    let real: string
    try {
      real = realpathSync.native(given)
      if (!statSync(real).isFile()) continue
    } catch {
      continue
    }
    if (isSecretName(basename(given)) || isSecretName(basename(real))) continue
    // a recent or starred file inside a dot-folder (~/.ssh, ~/.aws) is still refused
    const hidden = (p: string) => p.split(sep).some((seg) => seg.startsWith('.'))
    if (hidden(given) || hidden(real)) continue
    const listed = exact.has(given) || exact.has(real)
    const underRoot = roots.some((root) => {
      if (!isInside(root, real)) return false
      const rel = relative(root, real)
      return rel !== '' && rel.split(sep).every((seg) => !isSecretName(seg))
    })
    if (listed || underRoot) out.add(given)
  }
  return [...out]
}

function clip(text: string): string {
  return text.length > MAX_STD_CHARS
    ? `${text.slice(0, MAX_STD_CHARS)}\n…(+${text.length - MAX_STD_CHARS} chars)`
    : text
}

export async function runHomeCli(
  deps: HomeCliDeps,
  sessionId: string,
  request: HomeCliRunRequest,
): Promise<CliRunResult> {
  const ctx = homeCliContext(deps, sessionId)
  const args = validateHomeCliArgs(request.args)
  if (inPlaceTarget(args, ctx.workDir) !== null) {
    throw new HomeCliError('Preserve the original file. Use --out with a new file name.')
  }
  const files = validateStagedFiles(request.files)
  await mkdir(ctx.workDir, { recursive: true })
  for (const file of files) {
    const path = stagedPath(ctx.workDir, file.name)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, file.content, 'utf8')
  }
  const outcome = await deps.runner().run(args, {
    cwd: ctx.workDir,
    env: {
      GENOFFICE_ALLOWED_ROOTS: allowedRootsFor(ctx),
      GENOFFICE_ALLOWED_FILES: allowedFilesFor([
        ...deps.sourcePaths(),
        ...validateSources(request.sources),
      ]),
    },
    timeoutMs: 300_000,
  })
  const out = outcome.json?.status === 'ok' ? outcome.json.output_path : undefined
  if (out && resolve(dirname(out)) === resolve(ctx.outDir)) deps.recordRecent(out)
  return {
    ok: outcome.ok,
    code: outcome.code,
    json: outcome.json,
    stdout: clip(outcome.stdout),
    stderr: clip(outcome.stderr),
  }
}
