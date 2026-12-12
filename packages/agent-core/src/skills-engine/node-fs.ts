/**
 * Node implementation of `SkillStoreFs`, for the main process.
 *
 * Kept apart from `personal-store.ts` so the pure modules of the skills
 * engine never pull `node:` imports into a renderer bundle.
 *
 * With a root, every path is checked twice before it is touched:
 *
 * 1. lexically: the resolved path must stay inside the root;
 * 2. on disk: no existing component between the root and the target may be a
 *    symbolic link, so a link planted inside the library (a skill directory
 *    pointing at `~/.ssh`, say) is refused for read, write, rename and
 *    recursive delete alike. The real path of what exists must also stay
 *    inside the real root.
 *
 * The root itself may sit behind a link (macOS `/var` -> `/private/var`); it
 * is resolved once with `realpath`.
 */

import { realpathSync } from 'node:fs'
import { lstat, mkdir, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, relative, resolve, sep } from 'node:path'

import { PersonalSkillStore, PersonalSkillStoreError, type SkillStoreFs } from './personal-store'

const code = (e: unknown) => (e as { code?: unknown } | null)?.code

/** realpath of the deepest existing ancestor, with the missing tail appended */
async function realpathAllowMissing(path: string): Promise<string> {
  try {
    return await realpath(path)
  } catch (e) {
    if (code(e) !== 'ENOENT') throw e
    const parent = dirname(path)
    if (parent === path) return path
    return resolve(await realpathAllowMissing(parent), relative(parent, path))
  }
}

function canonicalSync(path: string): string {
  const abs = resolve(path)
  try {
    return realpathSync.native(abs)
  } catch {
    const parent = dirname(abs)
    return parent === abs ? abs : resolve(canonicalSync(parent), relative(parent, abs))
  }
}

const inside = (base: string, abs: string) => abs === base || abs.startsWith(base + sep)

/**
 * @param root when given, every path must stay inside this directory without
 *   passing through a symbolic link — a second guard behind the id allowlist.
 */
export function createNodeSkillStoreFs(root?: string): SkillStoreFs {
  const base = root ? resolve(root) : null
  let realBase: Promise<string> | null = null

  const escape = (path: string) =>
    new PersonalSkillStoreError(`Path escapes the personal skills directory: ${path}`)

  const guard = async (path: string): Promise<string> => {
    const abs = resolve(path)
    if (!base) return abs
    if (!inside(base, abs)) throw escape(path)
    realBase ??= realpathAllowMissing(base)
    const rb = await realBase
    const target = resolve(rb, relative(base, abs))
    // walk from the root down; stop at the first component that does not exist yet
    let current = rb
    for (const part of relative(rb, target).split(sep).filter(Boolean)) {
      current = resolve(current, part)
      try {
        if ((await lstat(current)).isSymbolicLink()) throw escape(path)
      } catch (e) {
        if (code(e) === 'ENOENT') break
        throw e
      }
    }
    if (!inside(rb, await realpathAllowMissing(target))) throw escape(path)
    return target
  }

  return {
    readFile: async (p) => readFile(await guard(p), 'utf8'),
    writeFile: async (p, data, opts) =>
      writeFile(await guard(p), data, {
        encoding: 'utf8',
        mode: 0o600,
        flag: opts?.exclusive ? 'wx' : 'w',
      }),
    rename: async (from, to) => rename(await guard(from), await guard(to)),
    mkdir: async (p) => {
      await mkdir(await guard(p), { recursive: true })
    },
    // rm does not follow links inside the tree; the guard keeps the target itself off them
    rm: async (p) => rm(await guard(p), { recursive: true, force: true }),
    canonicalRoot: (r) => canonicalSync(r),
  }
}

/** a personal store on disk under `root` */
export function createNodePersonalSkillStore(root: string, now?: () => Date): PersonalSkillStore {
  return new PersonalSkillStore({ root, fs: createNodeSkillStoreFs(root), now })
}
