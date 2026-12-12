import { createHash, randomBytes } from 'node:crypto'
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import {
  basename,
  delimiter,
  dirname,
  extname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
} from 'node:path'
import { assertNotOpenInGui } from './gui'
import { assertPackageWithinLimits } from './limits'
import { CliError, EXIT, type ErrorHints } from './result'

const MISSING: ErrorHints = { reason: 'missing_argument' }

/** What path resolution needs from the command context. */
export interface PathContext {
  cwd: string
  env: NodeJS.ProcessEnv
}

/**
 * GENOFFICE_ALLOWED_ROOTS: PATH-style list of directories genoffice may read from and
 * write to. Unset means unrestricted. Roots are compared after resolving
 * symlinks so a link inside a root cannot point out of it.
 */
export function allowedRoots(env: NodeJS.ProcessEnv): string[] | null {
  const raw = env.GENOFFICE_ALLOWED_ROOTS
  if (raw === undefined || raw.trim() === '') return null
  return raw
    .split(delimiter)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => realizedPath(resolve(p)))
}

/**
 * GENOFFICE_ALLOWED_FILES: PATH-style list of single files genoffice may READ on
 * top of GENOFFICE_ALLOWED_ROOTS (a file the user handed over, without its
 * folder). Exact match after resolving symlinks: a sibling in the same folder
 * is not covered, and the list never permits a write. It only matters while
 * GENOFFICE_ALLOWED_ROOTS is set; unset roots stay unrestricted.
 */
export function allowedFiles(env: NodeJS.ProcessEnv): string[] {
  const raw = env.GENOFFICE_ALLOWED_FILES
  if (raw === undefined || raw.trim() === '') return []
  return raw
    .split(delimiter)
    .map((p) => p.trim())
    .filter((p) => p && isAbsolute(p))
    .map((p) => canonicalFile(resolve(p)))
}

/**
 * The on-disk spelling of a file for the exact-file match: the native
 * realpath when it exists, so a name in another Unicode normalization (NFC vs
 * NFD Hangul) or case on a case-insensitive volume still names the same file.
 * Falls back to realizedPath for a path that does not exist.
 */
function canonicalFile(abs: string): string {
  try {
    return realpathSync.native(abs)
  } catch {
    return realizedPath(abs)
  }
}

/** Real location of a path that may not exist yet: the nearest existing ancestor's realpath plus the rest. */
export function realizedPath(abs: string): string {
  const tail: string[] = []
  let dir = abs
  while (!existsSync(dir)) {
    tail.unshift(basename(dir))
    const parent = dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  const real = existsSync(dir) ? realpathSync(dir) : dir
  return tail.length ? join(real, ...tail) : real
}

function isInside(root: string, path: string): boolean {
  const rel = relative(root, path)
  // a name that merely starts with ".." (e.g. "..hidden") is still inside
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel))
}

export function assertAllowed(
  abs: string,
  env: NodeJS.ProcessEnv,
  purpose: 'read' | 'write',
): string {
  const roots = allowedRoots(env)
  if (!roots) return abs
  const real = realizedPath(abs)
  if (roots.some((root) => isInside(root, real))) return abs
  if (purpose === 'read' && allowedFiles(env).includes(canonicalFile(abs))) return abs
  throw new CliError(
    EXIT.file,
    `refusing to ${purpose} outside GENOFFICE_ALLOWED_ROOTS: ${abs}`,
    { allowed_roots: roots },
    {
      reason: 'outside_allowed_roots',
      suggestion: 'use a path under one of detail.allowed_roots',
    },
  )
}

export function resolveInput(path: string | undefined, ctx: PathContext): string {
  if (!path) throw new CliError(EXIT.usage, 'missing <file> argument', undefined, MISSING)
  const abs = isAbsolute(path) ? path : resolve(ctx.cwd, path)
  assertAllowed(abs, ctx.env, 'read')
  if (!existsSync(abs)) throw new CliError(EXIT.file, `file not found: ${abs}`)
  if (!statSync(abs).isFile()) throw new CliError(EXIT.file, `not a file: ${abs}`)
  assertPackageWithinLimits(abs, extension(abs))
  return abs
}

/** ext4 and APFS cap one name at 255 bytes, NTFS at 255 UTF-16 units; 255 UTF-8 bytes fits both. */
const MAX_NAME_BYTES = 255

/**
 * Sibling temp path for `abs`: `<name><suffix>`, with the name cut on a code
 * point boundary and tagged with a hash of the full name when the result would
 * be longer than a file system allows. Same rule as the app's atomic-write
 * (electron-utils temp-name), which this package does not depend on.
 */
export function tempPathBeside(abs: string, suffix: string): string {
  const name = basename(abs)
  const bytes = (text: string) => Buffer.byteLength(text, 'utf8')
  if (bytes(name) + bytes(suffix) <= MAX_NAME_BYTES) return join(dirname(abs), name + suffix)
  const tag = `~${createHash('sha256').update(name).digest('hex').slice(0, 8)}`
  const budget = MAX_NAME_BYTES - bytes(tag) - bytes(suffix)
  let kept = ''
  let used = 0
  for (const char of name) {
    if (used + bytes(char) > budget) break
    kept += char
    used += bytes(char)
  }
  return join(dirname(abs), kept + tag + suffix)
}

/** Windows: antivirus or the indexer briefly locks the rename target. */
const RETRYABLE_RENAME = new Set(['EPERM', 'EACCES', 'EBUSY'])
const RENAME_RETRIES = 4

/**
 * Same-directory temp file + rename: an interrupted `apply` leaves the old
 * file or the new one, never a truncated one. Mirrors the app's atomic-write:
 * the target's mode is kept, a locked target is retried with backoff and,
 * failing that, overwritten in place so a finished edit is never dropped.
 */
export function writeOutput(abs: string, bytes: Uint8Array | string): void {
  const tmp = tempPathBeside(abs, `.${randomBytes(6).toString('hex')}.tmp`)
  const mode = existsSync(abs) ? statSync(abs).mode & 0o7777 : undefined
  try {
    writeFileSync(tmp, bytes, mode === undefined ? {} : { mode })
    if (mode !== undefined) {
      try {
        chmodSync(tmp, mode)
      } catch {
        // a mount without permissions (gvfs) refuses chmod; the temp was created with this mode, less the umask
      }
    }
    for (let attempt = 0; ; attempt++) {
      try {
        renameSync(tmp, abs)
        return
      } catch (err) {
        const code = (err as NodeJS.ErrnoException).code ?? ''
        if (!RETRYABLE_RENAME.has(code)) throw err
        if (attempt >= RENAME_RETRIES) {
          writeFileSync(abs, bytes)
          rmSync(tmp, { force: true })
          return
        }
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50 * 2 ** attempt)
      }
    }
  } catch (err) {
    rmSync(tmp, { force: true })
    throw err
  }
}

export interface OutputOptions {
  /** used when `spec` is absent (edit in place, derived name) */
  fallback?: string
  /** the user passed --force: overwrite an existing output, write a GUI-open file */
  force?: boolean
  /** refuse an existing output (create/convert) unless forced */
  fresh?: boolean
}

/**
 * The single place an output path is resolved, policy-checked and its
 * directory created. A file the running GenOffice shell has open is refused
 * without --force, so a CLI edit cannot race the editor's own save.
 */
export function resolveOutput(
  spec: string | undefined,
  ctx: PathContext,
  opts: OutputOptions = {},
): string {
  // `--out=` parses to an empty string, not to undefined: falling through to
  // the fallback would redirect the write onto the input file, so refuse the
  // empty value the way the fallback's absence is refused
  if (spec === '') throw new CliError(EXIT.usage, 'missing --out <path>', undefined, MISSING)
  const abs = spec ? (isAbsolute(spec) ? spec : resolve(ctx.cwd, spec)) : opts.fallback
  if (!abs) throw new CliError(EXIT.usage, 'missing --out <path>', undefined, MISSING)
  assertAllowed(abs, ctx.env, 'write')
  if (opts.fresh && !opts.force && existsSync(abs)) {
    throw new CliError(EXIT.file, `output exists: ${abs} (use --force to overwrite)`, undefined, {
      reason: 'output_exists',
      suggestion: 'pass --force to overwrite, or choose another --out',
    })
  }
  if (!opts.force) assertNotOpenInGui(abs, ctx.env)
  mkdirSync(dirname(abs), { recursive: true })
  return abs
}

export function readInput(abs: string): Uint8Array {
  const buf = readFileSync(abs)
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
}

export function extension(path: string): string {
  return extname(path).slice(1).toLowerCase()
}
