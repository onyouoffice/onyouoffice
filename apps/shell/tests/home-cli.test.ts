import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
// the CLI's policy check itself (no package export for it; the app never imports it at runtime)
import { assertAllowed } from '../../../packages/cli/src/fs'
import {
  allowedFilesFor,
  allowedRootsFor,
  validateInternalDrop,
  validateSources,
  HomeCliError,
  homeCliContext,
  inPlaceTarget,
  runHomeCli,
  stagedPath,
  validateHomeCliArgs,
  validateSessionId,
  validateStagedFiles,
  type HomeCliDeps,
} from '../src/main/home-cli'
import type { CliRunOptions, CliRunOutcome } from '../src/main/mcp/cli-runner'

describe('validateHomeCliArgs', () => {
  it('accepts a document command line', () => {
    expect(
      validateHomeCliArgs(['create', '--type', 'docx', '--from', 'r.md', '--out', 'x.docx']),
    ).toHaveLength(7)
  })

  it('refuses commands that leave the document domain', () => {
    for (const cmd of ['open', 'mcp', 'skill', 'install-cli', 'selection', 'rm']) {
      expect(() => validateHomeCliArgs([cmd])).toThrow(HomeCliError)
    }
  })

  it('refuses --force, drops a stray --json and lets --help through', () => {
    expect(() => validateHomeCliArgs(['convert', 'a.docx', '--to', 'pdf', '--force'])).toThrow(
      /--force/,
    )
    expect(validateHomeCliArgs(['info', 'a.docx', '--json'])).toEqual(['info', 'a.docx'])
    expect(validateHomeCliArgs(['docs', '--help'])).toEqual(['docs', '--help'])
    expect(validateHomeCliArgs(['--help'])).toEqual(['--help'])
  })

  it('names the file an apply / replace without --out rewrites', () => {
    expect(inPlaceTarget(['docs', 'apply', 'a.docx', '--ops', 'o.json'])).toBe('a.docx')
    expect(inPlaceTarget(['slides', 'replace', 'd.pptx', '--slide', '1'])).toBe('d.pptx')
    expect(inPlaceTarget(['docs', 'apply', 'a.docx', '--ops', 'o.json', '--out', 'b.docx'])).toBe(
      null,
    )
    expect(inPlaceTarget(['docs', 'apply', '--help'])).toBe(null)
    expect(inPlaceTarget(['docs', 'read', 'a.docx'])).toBe(null)
    // the file may come after the flags; a flag's value is not the file
    expect(inPlaceTarget(['docs', 'apply', '--ops', 'o.json', 'a.docx'])).toBe('a.docx')
    expect(inPlaceTarget(['docs', 'apply', '--track', '--author', 'AI', 'a.docx'])).toBe('a.docx')
    expect(inPlaceTarget(['sheet', 'apply', '--dry-run', 'b.xlsx', '--ops', 'o'])).toBe('b.xlsx')
    expect(() => inPlaceTarget(['docs', 'apply', '--ops', 'o.json'])).toThrow(HomeCliError)
    expect(inPlaceTarget(['docs', 'apply', 'a.docx', '--ops', 'o.json', '--out=b.docx'])).toBe(null)
    expect(inPlaceTarget(['docs', 'apply', '--author', '--track', 'a.docx', '--ops', 'o'])).toBe(
      'a.docx',
    )
    expect(inPlaceTarget(['docs', 'apply', '--ops=o.json', 'a.docx'])).toBe('a.docx')
    expect(() => inPlaceTarget(['docs', 'apply', 'a.docx', '--track=yes'])).toThrow(HomeCliError)
  })

  it('bounds the argv', () => {
    expect(() => validateHomeCliArgs([])).toThrow(HomeCliError)
    expect(() => validateHomeCliArgs(['info', ''])).toThrow(HomeCliError)
    expect(() => validateHomeCliArgs(['info', 'x'.repeat(1001)])).toThrow(/stage it as a file/)
    expect(() => validateHomeCliArgs(Array.from({ length: 33 }, () => 'a'))).toThrow(/at most/)
  })
})

describe('staging', () => {
  it('keeps staged names inside the work directory', () => {
    expect(stagedPath('/w', 'deck/pages/01.json')).toBe(join('/w', 'deck', 'pages', '01.json'))
    expect(stagedPath('/w', './ops.json')).toBe(join('/w', 'ops.json'))
    expect(() => stagedPath('/w', '../ops.json')).toThrow(HomeCliError)
    expect(() => stagedPath('/w', 'a/../../ops.json')).toThrow(HomeCliError)
    expect(() => stagedPath('/w', '/etc/ops.json')).toThrow(HomeCliError)
    expect(() => stagedPath('/w', 'C:\\x.json')).toThrow(HomeCliError)
  })

  it('validates the staged file list', () => {
    expect(validateStagedFiles(undefined)).toEqual([])
    expect(validateStagedFiles([{ name: 'a.md', content: '#' }])).toEqual([
      { name: 'a.md', content: '#' },
    ])
    expect(() => validateStagedFiles([{ name: 'a.md' }])).toThrow(HomeCliError)
    expect(() => validateStagedFiles('x')).toThrow(HomeCliError)
  })

  it('accepts thread ids and rejects path-like ones', () => {
    expect(validateSessionId('kb-ask')).toBe('kb-ask')
    expect(validateSessionId('kb-ask-1760000000000')).toBeTruthy()
    expect(() => validateSessionId('../x')).toThrow(HomeCliError)
    expect(() => validateSessionId('')).toThrow(HomeCliError)
    expect(() => validateSessionId(42)).toThrow(HomeCliError)
  })
})

describe('runHomeCli', () => {
  let root: string
  const runs: Array<{ args: string[]; options?: CliRunOptions }> = []
  let outcome: CliRunOutcome
  const recent: string[] = []
  let deps: HomeCliDeps

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'home-cli-'))
    runs.length = 0
    recent.length = 0
    outcome = { ok: true, code: 0, stdout: '{"status":"ok"}', stderr: '' }
    deps = {
      runner: () => ({
        run: async (args, options) => {
          runs.push({ args, options })
          return outcome
        },
      }),
      workRoot: () => join(root, 'work'),
      outDir: () => join(root, 'Documents'),
      sourcePaths: () => [join(root, 'src', 'a.xlsx'), join(root, 'src', 'b.xlsx')],
      recordRecent: (path) => void recent.push(path),
    }
  })
  afterEach(() => rm(root, { recursive: true, force: true }))

  it('stages files into the thread work directory and confines the CLI to the roots', async () => {
    const out = join(root, 'Documents', 'report.docx')
    outcome.json = { status: 'ok', command: 'create', summary: 'ok', output_path: out }
    const res = await runHomeCli(deps, 'kb-ask', {
      args: ['create', '--type', 'docx', '--from', 'report.md', '--out', out],
      files: [{ name: 'report.md', content: '# Hi' }],
    })
    const workDir = join(root, 'work', 'kb-ask')
    expect(await readFile(join(workDir, 'report.md'), 'utf8')).toBe('# Hi')
    expect(runs[0]!.options?.cwd).toBe(workDir)
    const roots = runs[0]!.options?.env?.GENOFFICE_ALLOWED_ROOTS?.split(delimiter) ?? []
    expect(roots).toEqual([resolve(workDir), resolve(join(root, 'Documents'))])
    // the starred files are granted one by one, never their folder
    const files = runs[0]!.options?.env?.GENOFFICE_ALLOWED_FILES?.split(delimiter) ?? []
    expect(files).toEqual([
      resolve(join(root, 'src', 'a.xlsx')),
      resolve(join(root, 'src', 'b.xlsx')),
    ])
    expect(runs[0]!.args.at(-1)).toBe(out)
    expect(res.ok).toBe(true)
    expect(recent).toEqual([out])
  })

  it('does not record files written outside the output directory as recent', async () => {
    outcome.json = {
      status: 'ok',
      command: 'render',
      summary: 'ok',
      output_path: join(root, 'work', 'kb-ask', 'shots'),
    }
    await runHomeCli(deps, 'kb-ask', { args: ['render', 'x.docx', '--out', 'shots'] })
    expect(recent).toEqual([])
  })

  it('requires a new output even inside the save folder', async () => {
    await mkdir(join(root, 'Documents'), { recursive: true })
    const target = join(root, 'Documents', 'book.xlsx')
    await writeFile(target, 'original')
    for (const flags of [[], ['--out', target], ['--out='], ['--out', './book.xlsx']]) {
      await expect(
        runHomeCli(deps, 'kb-ask', {
          args: [
            'sheet',
            'apply',
            flags.includes('./book.xlsx') ? 'book.xlsx' : target,
            '--ops',
            'ops.json',
            ...flags,
          ],
          files: [{ name: 'ops.json', content: '[]' }],
        }),
      ).rejects.toThrow(/--out/)
    }
    expect(runs).toHaveLength(0)
    expect(await readFile(target, 'utf8')).toBe('original')
  })

  it('refuses an in-place edit of a source outside the output directory', async () => {
    await expect(
      runHomeCli(deps, 'kb-ask', {
        args: ['docs', 'apply', join(root, 'src', 'a.docx'), '--ops', 'ops.json'],
        files: [{ name: 'ops.json', content: '[]' }],
      }),
    ).rejects.toThrow(/--out/)
    await expect(
      runHomeCli(deps, 'kb-ask', {
        args: ['docs', 'apply', '--ops', 'ops.json', join(root, 'src', 'a.docx')],
        files: [{ name: 'ops.json', content: '[]' }],
      }),
    ).rejects.toThrow(/--out/)
    await expect(
      runHomeCli(deps, 'kb-ask', {
        args: ['docs', 'apply', join(root, 'Documents', 'missing.docx'), '--ops', 'o'],
      }),
    ).rejects.toThrow(/--out/)
    expect(runs).toEqual([])
  })

  it('rejects before spawning when the argv or a staged name is bad', async () => {
    await expect(runHomeCli(deps, 'kb-ask', { args: ['open', 'x.docx'] })).rejects.toThrow(
      HomeCliError,
    )
    await expect(
      runHomeCli(deps, 'kb-ask', { args: ['info', 'x'], files: [{ name: '../x', content: '' }] }),
    ).rejects.toThrow(HomeCliError)
    expect(runs).toEqual([])
  })

  it('names the per-thread directories', () => {
    expect(homeCliContext(deps, 'kb-ask-7')).toEqual({
      workDir: join(root, 'work', 'kb-ask-7'),
      outDir: join(root, 'Documents'),
    })
    expect(() => homeCliContext(deps, '')).toThrow(HomeCliError)
  })

  it('attached files are readable one by one; their folder and siblings are not', async () => {
    const att = join(root, 'Downloads', 'brief.pdf')
    const sibling = join(root, 'Downloads', 'salary.xlsx')
    await mkdir(dirname(att), { recursive: true })
    await writeFile(att, 'pdf')
    await writeFile(sibling, 'confidential')
    await runHomeCli(deps, 'kb-ask', {
      args: ['convert', att, '--out', join(root, 'Documents', 'brief.docx')],
      sources: [att, join(root, 'gone', 'x.docx'), 'relative.docx', 42 as unknown as string],
    })
    const env = runs[0]!.options?.env ?? {}
    const roots = env.GENOFFICE_ALLOWED_ROOTS?.split(delimiter) ?? []
    expect(roots).not.toContain(resolve(join(root, 'Downloads')))
    expect(roots).not.toContain(resolve(join(root, 'src')))
    const files = env.GENOFFICE_ALLOWED_FILES?.split(delimiter) ?? []
    expect(files).toContain(await realpath(att))
    expect(files).not.toContain(resolve(join(root, 'gone', 'x.docx')))
    expect(validateSources([att, join(root, 'Downloads')])).toEqual([att])

    // the CLI's own policy check, with the env the run got
    expect(assertAllowed(att, env, 'read')).toBe(att)
    expect(() => assertAllowed(sibling, env, 'read')).toThrow(/outside GENOFFICE_ALLOWED_ROOTS/)
    expect(() => assertAllowed(join(root, 'Downloads', 'new.docx'), env, 'read')).toThrow()
    // a granted file is never writable
    expect(() => assertAllowed(att, env, 'write')).toThrow(/refusing to write/)
    // the work directory and the save folder stay read-write
    expect(() => assertAllowed(join(root, 'Documents', 'x.docx'), env, 'write')).not.toThrow()
  })

  it('allowedRootsFor holds the work and save folders only', () => {
    expect(allowedRootsFor({ workDir: '/w', outDir: '/o' }).split(delimiter)).toEqual([
      resolve('/w'),
      resolve('/o'),
    ])
    expect(allowedRootsFor({ workDir: '/o', outDir: '/o' })).toBe(resolve('/o'))
  })

  it('allowedFilesFor lists exact files, de-duplicated, never folders', () => {
    expect(
      allowedFilesFor(['/s/a.pdf', '/s/a.pdf', '/t/b.docx', 'rel.docx']).split(delimiter),
    ).toEqual([resolve('/s/a.pdf'), resolve('/t/b.docx')])
    expect(allowedFilesFor([])).toBe('')
  })
})

describe('validateInternalDrop', () => {
  let root: string
  beforeEach(async () => {
    root = await realpath(await mkdtemp(join(tmpdir(), 'home-drop-')))
    await mkdir(join(root, 'Docs', 'sub'), { recursive: true })
    await mkdir(join(root, 'Docs', '.ssh'), { recursive: true })
    await mkdir(join(root, 'Elsewhere'), { recursive: true })
    await writeFile(join(root, 'Docs', 'sub', 'plan.docx'), 'x')
    await writeFile(join(root, 'Docs', '.env'), 'SECRET=1')
    await writeFile(join(root, 'Docs', '.ssh', 'notes.txt'), 'x')
    await writeFile(join(root, 'Docs', 'aws-credentials.json'), 'x')
    await writeFile(join(root, 'Elsewhere', 'starred.xlsx'), 'x')
    await writeFile(join(root, 'Elsewhere', 'sibling.xlsx'), 'x')
    await mkdir(join(root, '.aws'), { recursive: true })
    await writeFile(join(root, '.aws', 'config.json'), 'x')
  })
  afterEach(() => rm(root, { recursive: true, force: true }))

  const scope = () => ({
    // a recent file inside a dot-folder stays refused even though it is listed
    recent: [join(root, '.aws', 'config.json')],
    starred: [join(root, 'Elsewhere', 'starred.xlsx')],
    roots: [join(root, 'Docs')],
  })

  it('grants files under a folder root and exact starred / recent files', () => {
    expect(
      validateInternalDrop(
        [join(root, 'Docs', 'sub', 'plan.docx'), join(root, 'Elsewhere', 'starred.xlsx')],
        scope(),
      ),
    ).toEqual([join(root, 'Docs', 'sub', 'plan.docx'), join(root, 'Elsewhere', 'starred.xlsx')])
  })

  it('refuses siblings, folders, secrets, hidden folders, missing and bad input', () => {
    expect(
      validateInternalDrop(
        [
          join(root, 'Elsewhere', 'sibling.xlsx'),
          join(root, 'Docs', 'sub'),
          join(root, 'Docs', '.env'),
          join(root, 'Docs', '.ssh', 'notes.txt'),
          join(root, 'Docs', 'aws-credentials.json'),
          join(root, 'Docs', 'missing.docx'),
          join(root, '.aws', 'config.json'),
          'relative.docx',
          42,
        ],
        scope(),
      ),
    ).toEqual([])
    expect(validateInternalDrop('x', scope())).toEqual([])
  })

  it('checks the realpath: a link inside a root cannot reach outside it', async () => {
    const link = join(root, 'Docs', 'link.xlsx')
    await symlink(join(root, 'Elsewhere', 'sibling.xlsx'), link)
    expect(validateInternalDrop([link], scope())).toEqual([])
  })
})

describe('home-cli starred sources under an active project', () => {
  const source = readFileSync(join(__dirname, '../src/main/index.ts'), 'utf8')
  const fn = source.slice(
    source.indexOf('function homeCliStarredSources('),
    source.indexOf('\n}\n', source.indexOf('function homeCliStarredSources(')),
  )

  it('feeds the CLI the project-scoped starred list, not every starred file', () => {
    expect(source).toMatch(/sourcePaths: homeCliStarredSources,/)
    expect(source).not.toMatch(/sourcePaths: readStarredFiles/)
  })

  it('filters by realpath containment in the project realpath and fails closed', () => {
    expect(fn).toContain('activeProjectEntry()')
    expect(fn).toContain('projectRealRoot(entry)')
    expect(fn).toMatch(/isStrictlyInsideReal\(realRoot, realpathSync\.native\(path\)\)/)
    // no project selected: the starred list as before; unavailable project or settings: none
    expect(fn).toMatch(/if \(!entry\) return starred/)
    expect(fn.match(/return \[\]/g)?.length).toBeGreaterThanOrEqual(2)
  })

  it('keeps attached files working when no starred file is in scope', async () => {
    const root = await realpath(await mkdtemp(join(tmpdir(), 'home-proj-')))
    try {
      const att = join(root, 'Downloads', 'brief.pdf')
      await mkdir(dirname(att), { recursive: true })
      await writeFile(att, 'pdf')
      const runs: Array<CliRunOptions | undefined> = []
      await runHomeCli(
        {
          runner: () => ({
            run: async (_args, options) => {
              runs.push(options)
              return { ok: true, code: 0, stdout: '', stderr: '' }
            },
          }),
          workRoot: () => join(root, 'work'),
          outDir: () => join(root, 'Documents'),
          // what homeCliStarredSources gives when every starred file is outside the project
          sourcePaths: () => [],
          recordRecent: () => {},
        },
        'kb-ask',
        { args: ['info', att], sources: [att] },
      )
      expect(runs[0]?.env?.GENOFFICE_ALLOWED_FILES?.split(delimiter)).toEqual([att])
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
})
