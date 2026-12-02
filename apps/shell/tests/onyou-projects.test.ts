import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ACTIVE_PROJECT_KEY,
  CONTEXT_FILES_MAX_CHARS,
  INSTRUCTIONS_MAX_CHARS,
  MEMORY_MAX_CHARS,
  PROJECTS_KEY,
  appendProjectMemory,
  buildProjectSnapshot,
  clearProjectWalkCache,
  isExcludedName,
  listProjectFiles,
  projectId,
  readActiveProjectId,
  readProjectFilePage,
  readProjectInstructions,
  readProjects,
  requireConsented,
  resolveProjectFile,
  searchProject,
  serializeProjects,
  walkProject,
  withProject,
  withoutProject,
  writeProjectInstructions,
} from '../src/main/onyou-projects'
import { readAppSettings, writeAppSettings } from '../src/main/app-settings'

let base: string
let root: string
let outside: string

const write = (rel: string, text: string, at = root) => {
  const abs = join(at, rel)
  mkdirSync(join(abs, '..'), { recursive: true })
  writeFileSync(abs, text)
  return abs
}
const writeText = async (path: string, text: string) => writeFileSync(path, text)
const noParse = async () => {
  throw new Error('not expected')
}

beforeEach(() => {
  // macOS tmpdir is behind a symlink (/var → /private/var): confinement compares realpaths
  base = realpathSync(mkdtempSync(join(tmpdir(), 'onyou-projects-')))
  root = join(base, 'proj')
  outside = join(base, 'outside')
  mkdirSync(root)
  mkdirSync(outside)
  clearProjectWalkCache()
})

afterEach(() => {
  vi.useRealTimers()
  rmSync(base, { recursive: true, force: true })
})

describe('excludes', () => {
  it('drops hidden entries, dependency folders and key-like files', () => {
    expect(isExcludedName('.env', false)).toBe(true)
    expect(isExcludedName('.git', true)).toBe(true)
    expect(isExcludedName('.onyou', true)).toBe(true)
    expect(isExcludedName('node_modules', true)).toBe(true)
    expect(isExcludedName('prod.env', false)).toBe(true)
    expect(isExcludedName('server.pem', false)).toBe(true)
    expect(isExcludedName('id_rsa', false)).toBe(true)
    expect(isExcludedName('aws-credentials.json', false)).toBe(true)
    expect(isExcludedName('client_secret.json', false)).toBe(true)
    expect(isExcludedName('plan.md', false)).toBe(false)
    expect(isExcludedName('design-tokens.css', false)).toBe(false)
    expect(isExcludedName('src', true)).toBe(false)
  })

  it('the walk skips excluded entries and symlinks', () => {
    write('AGENTS.md', 'be brief')
    write('notes/plan.md', 'plan')
    write('.env', 'SECRET=1')
    write('.git/config', 'x')
    write('node_modules/x/index.js', 'x')
    write('keys/server.key', 'x')
    write('secret.txt', 'outside secret', outside)
    symlinkSync(join(outside, 'secret.txt'), join(root, 'link.txt'))
    symlinkSync(outside, join(root, 'linked-dir'))
    const rels = walkProject(root).files.map((f) => f.rel)
    expect(rels.sort()).toEqual(['AGENTS.md', 'notes/plan.md'])
  })

  it('caps the walk', () => {
    for (let i = 0; i < 12; i++) write(`f${i}.txt`, 'x')
    const walk = walkProject(root, 5)
    expect(walk.files).toHaveLength(5)
    expect(walk.truncated).toBe(true)
  })

  it('stops after opening the directory cap, even with no files found', () => {
    for (let i = 0; i < 6; i++) mkdirSync(join(root, `empty-${i}`))
    write('z/last.txt', 'x')
    const walk = walkProject(root, 100, undefined, 4)
    expect(walk.files).toEqual([])
    expect(walk.truncated).toBe(true)
  })

  it('the context reuses a recent walk of the same folder', () => {
    vi.useFakeTimers()
    write('a.md', 'a')
    const entry = { id: projectId(root), path: root, name: 'proj', consentAt: 1 }
    expect(buildProjectSnapshot(entry, root).files).toEqual(['a.md'])
    write('b.md', 'b')
    write('AGENTS.md', 'fresh')
    const soon = buildProjectSnapshot(entry, root)
    expect(soon.files).toEqual(['a.md'])
    // instructions are still read every time
    expect(soon.instructions).toBe('fresh')
    vi.advanceTimersByTime(11_000)
    expect(buildProjectSnapshot(entry, root).files).toEqual(['AGENTS.md', 'a.md', 'b.md'])
  })
})

describe('confinement', () => {
  it('resolves relative and absolute paths inside the root', () => {
    const abs = write('notes/plan.md', 'plan')
    expect(resolveProjectFile(root, 'notes/plan.md')).toBe(abs)
    expect(resolveProjectFile(root, abs)).toBe(abs)
    expect(resolveProjectFile(root, 'notes\\plan.md')).toBe(abs)
  })

  it('refuses escapes, excluded files and symlinks', () => {
    write('secret.txt', 'x', outside)
    write('.env', 'SECRET=1')
    write('node_modules/a.js', 'x')
    write('nested/.hidden/a.md', 'x')
    symlinkSync(join(outside, 'secret.txt'), join(root, 'link.txt'))
    write('data.txt', 'x', outside)
    mkdirSync(join(root, 'real'))
    symlinkSync(outside, join(root, 'real', 'out'))
    expect(() => resolveProjectFile(root, '../outside/secret.txt')).toThrow(/outside/)
    expect(() => resolveProjectFile(root, join(outside, 'secret.txt'))).toThrow(/outside/)
    expect(() => resolveProjectFile(root, '.env')).toThrow(/excluded/)
    expect(() => resolveProjectFile(root, 'node_modules/a.js')).toThrow(/excluded/)
    expect(() => resolveProjectFile(root, 'nested/.hidden/a.md')).toThrow(/excluded/)
    expect(() => resolveProjectFile(root, 'link.txt')).toThrow(/symlink/)
    expect(() => resolveProjectFile(root, 'real/out/data.txt')).toThrow(/symlink/)
    expect(() => resolveProjectFile(root, '')).toThrow()
    expect(() => resolveProjectFile(root, '.')).toThrow(/outside/)
  })

  it('accepts another Unicode normalization of a stored name, still applying excludes', () => {
    const nfd = '회의록'.normalize('NFD')
    const abs = write(`${nfd}.md`, 'x')
    const resolved = resolveProjectFile(root, `${'회의록'.normalize('NFC')}.md`)
    expect(resolved.normalize('NFC')).toBe(abs.normalize('NFC'))
    write('node_modules/pkg/a.js', 'x')
    if (process.platform === 'darwin') {
      // case-insensitive volume: the real segment is still node_modules
      expect(() => resolveProjectFile(root, 'NODE_MODULES/pkg/a.js')).toThrow(/excluded/)
    }
  })

  it('reads pages only through the confinement', async () => {
    write('a.md', 'hello world')
    const page = await readProjectFilePage(root, 'a.md', 6, noParse)
    expect(page).toMatchObject({ path: 'a.md', text: 'world', totalChars: 11, offset: 6 })
    await expect(readProjectFilePage(root, '.env', 0, noParse)).rejects.toThrow()
    const parse = vi.fn(async () => 'parsed docx')
    write('report.docx', 'binary')
    expect((await readProjectFilePage(root, 'report.docx', 0, parse)).text).toBe('parsed docx')
  })

  it('does not read AGENTS.md or memory through a symlink', () => {
    write('AGENTS.md', 'outside instructions', outside)
    symlinkSync(join(outside, 'AGENTS.md'), join(root, 'AGENTS.md'))
    expect(readProjectInstructions(root)).toEqual({ source: null, text: '' })
  })

  it('refuses to write memory through a symlinked .onyou', async () => {
    symlinkSync(outside, join(root, '.onyou'))
    await expect(appendProjectMemory(root, 'note', async () => true, writeText)).rejects.toThrow(
      /symlink/,
    )
  })
})

describe('context', () => {
  it('prefers AGENTS.md, falls back to .onyou/instructions.md', () => {
    write('.onyou/instructions.md', 'fallback')
    expect(readProjectInstructions(root)).toEqual({
      source: '.onyou/instructions.md',
      text: 'fallback',
    })
    write('AGENTS.md', 'primary')
    expect(readProjectInstructions(root)).toEqual({ source: 'AGENTS.md', text: 'primary' })
  })

  it('caps instructions (head), memory (tail) and the file list', () => {
    write('AGENTS.md', 'I'.repeat(INSTRUCTIONS_MAX_CHARS + 500))
    const memory = Array.from({ length: 800 }, (_, i) => `note ${i}`).join('\n')
    write('.onyou/memory.md', memory)
    for (let i = 0; i < 400; i++) write(`docs/file-with-a-long-name-${i}.md`, 'x')
    const entry = { id: projectId(root), path: root, name: 'proj', consentAt: 1 }
    const snap = buildProjectSnapshot(entry, root)
    expect(snap.instructions).toHaveLength(INSTRUCTIONS_MAX_CHARS)
    expect(snap.instructionsTruncated).toBe(true)
    expect(snap.memory.length).toBeLessThanOrEqual(MEMORY_MAX_CHARS)
    expect(snap.memory.endsWith('note 799')).toBe(true)
    expect(snap.memoryTruncated).toBe(true)
    expect(snap.files.join('\n').length).toBeLessThanOrEqual(CONTEXT_FILES_MAX_CHARS)
    expect(snap.totalFiles).toBe(401)
    expect(snap.filesTruncated).toBe(true)
    // memory and the instructions file itself are not offered as project files
    expect(snap.files).not.toContain('.onyou/memory.md')
  })
})

describe('list and search', () => {
  it('filters the listing by path substring', () => {
    write('notes/plan.md', 'x')
    write('notes/budget.xlsx', 'x')
    write('readme.md', 'x')
    const out = listProjectFiles(root, 'NOTES', 10)
    expect(out.files.map((f) => f.path)).toEqual(['notes/budget.xlsx', 'notes/plan.md'])
  })

  it('matches content, names and in-root index hits; never excluded ones', () => {
    write('notes/plan.md', 'The launch date is March 3.')
    write('launch-checklist.txt', 'nothing here')
    write('.env', 'launch=secret')
    const docx = write('brief.docx', 'binary')
    const outsideDoc = write('other.docx', 'binary', outside)
    const index = () => [
      { path: docx, snippetText: 'launch brief' },
      { path: outsideDoc, snippetText: 'launch elsewhere' },
      { path: join(root, '.env'), snippetText: 'launch' },
    ]
    const hits = searchProject(root, 'launch', 10, index)
    expect(hits.map((h) => h.path)).toEqual(['notes/plan.md', 'brief.docx', 'launch-checklist.txt'])
    expect(hits[0]!.snippet).toContain('launch date')
  })
})

describe('settings and consent', () => {
  it('persists consent per folder and refuses folders without it', () => {
    const settingsPath = join(base, 'app-settings.json')
    let list = withProject([], root, 1234)
    list = [...list, { id: projectId(outside), path: outside, name: 'outside', consentAt: null }]
    writeAppSettings(settingsPath, {
      [PROJECTS_KEY]: serializeProjects(list),
      [ACTIVE_PROJECT_KEY]: projectId(outside),
    })
    const settings = readAppSettings(settingsPath)
    const back = readProjects(settings)
    expect(back.map((p) => [p.path, p.consentAt])).toEqual([
      [root, 1234],
      [outside, null],
    ])
    expect(requireConsented(back, projectId(root)).path).toBe(root)
    expect(() => requireConsented(back, projectId(outside))).toThrow(/not allowed/)
    expect(() => requireConsented(back, 'nope')).toThrow(/unknown/)
    // an active id pointing at an unconsented project does not count
    expect(readActiveProjectId(settings, back)).toBeNull()
    expect(withoutProject(back, projectId(root)).map((p) => p.path)).toEqual([outside])
  })

  it('drops malformed and duplicate entries', () => {
    const list = readProjects({
      [PROJECTS_KEY]: [{ path: 'relative' }, null, { path: root, consentAt: 5 }, { path: root }],
    })
    expect(list).toHaveLength(1)
    expect(list[0]!.consentAt).toBe(5)
  })
})

describe('memory append and instructions edit', () => {
  it('writes only after approval and shows the added lines', async () => {
    write('.onyou/memory.md', 'old note')
    const write1 = vi.fn(writeText)
    const declined = await appendProjectMemory(root, 'new note\nsecond', async () => false, write1)
    expect(declined.applied).toBe(false)
    expect(write1).not.toHaveBeenCalled()
    let diff = ''
    const ok = await appendProjectMemory(
      root,
      'new note\nsecond',
      async (plan) => {
        diff = plan.diff
        return true
      },
      write1,
    )
    expect(ok.applied).toBe(true)
    expect(diff).toBe('+ new note\n+ second')
    expect(readFileSync(join(root, '.onyou', 'memory.md'), 'utf8')).toBe(
      'old note\n\nnew note\nsecond\n',
    )
  })

  it('creates .onyou on the first note and rejects empty or long notes', async () => {
    await appendProjectMemory(root, 'first', async () => true, writeText)
    expect(readFileSync(join(root, '.onyou', 'memory.md'), 'utf8')).toBe('first\n')
    await expect(appendProjectMemory(root, '  ', async () => true, writeText)).rejects.toThrow()
    await expect(
      appendProjectMemory(root, 'x'.repeat(5000), async () => true, writeText),
    ).rejects.toThrow(/too long/)
  })

  it('saves instructions to the existing source, else AGENTS.md', async () => {
    expect(await writeProjectInstructions(root, 'new', writeText)).toEqual({ source: 'AGENTS.md' })
    rmSync(join(root, 'AGENTS.md'))
    write('.onyou/instructions.md', 'old')
    expect(await writeProjectInstructions(root, 'edited', writeText)).toEqual({
      source: '.onyou/instructions.md',
    })
    expect(readFileSync(join(root, '.onyou', 'instructions.md'), 'utf8')).toBe('edited')
  })
})

describe('Manage folders: memory and files', async () => {
  const fs = await import('node:fs')
  const os = await import('node:os')
  const path = await import('node:path')
  const m = await import('../src/main/onyou-projects')
  let dir: string
  beforeEach(() => {
    dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'onyou-folder-')))
  })
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }))
  const write = async (p: string, t: string) => fs.writeFileSync(p, t)

  it('splits memory into notes on blank lines; a note never holds one', () => {
    expect(m.splitMemoryNotes('a\nb\n\n  \nc\r\n\r\nd\n')).toEqual(['a\nb', 'c', 'd'])
    expect(m.normalizeMemoryNote('one\n\n\ntwo')).toBe('one\ntwo')
    expect(m.normalizeMemoryNote('one\n \n \ntwo')).toBe('one\ntwo')
  })

  it('writes the whole memory, and refuses when the file changed meanwhile', async () => {
    await m.writeProjectMemory(dir, 'first\n\nsecond', write)
    const file = path.join(dir, '.onyou', 'memory.md')
    expect(fs.readFileSync(file, 'utf8')).toBe('first\n\nsecond\n')
    await expect(m.writeProjectMemory(dir, 'x', write, 'stale')).rejects.toThrow(/changed/)
    await m.writeProjectMemory(dir, '', write, 'first\n\nsecond\n')
    expect(fs.readFileSync(file, 'utf8')).toBe('')
  })

  it('summarizes readable files by kind and lists what is never read, with why', () => {
    fs.writeFileSync(path.join(dir, 'report.docx'), 'x')
    fs.writeFileSync(path.join(dir, 'sales.xlsx'), 'x')
    fs.writeFileSync(path.join(dir, 'notes.txt'), 'x')
    fs.writeFileSync(path.join(dir, '.env'), 'x')
    fs.writeFileSync(path.join(dir, 'server.pem'), 'x')
    fs.mkdirSync(path.join(dir, 'node_modules'))
    fs.mkdirSync(path.join(dir, '.onyou'))
    const s = m.summarizeProjectFiles(dir)
    expect(s.total).toBe(3)
    expect(s.byKind).toMatchObject({ documents: 2, spreadsheets: 1 })
    expect(s.excluded).toEqual(
      expect.arrayContaining([
        { rel: 'server.pem', isDir: false, reason: 'secret' },
        { rel: 'node_modules', isDir: true, reason: 'dependency' },
      ]),
    )
    expect(s.excluded.some((e) => e.rel === '.onyou' || e.rel === '.env')).toBe(false)
    expect(s.hiddenFiles).toBe(1)
  })
})
