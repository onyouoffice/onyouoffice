import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  createNodePersonalSkillStore,
  createNodeSkillStoreFs,
} from '../../src/skills-engine/node-fs'
import {
  PersonalSkillStore,
  PersonalSkillStoreError,
  type SkillStoreFs,
} from '../../src/skills-engine/personal-store'
import { serializeSkillMd } from '../../src/skills-engine/manifest'
import { createOssCatalogPlugin } from '../../src/skills-engine/oss-catalog'
import type { SkillDefinition } from '../../src/skills-engine/types'

/** an in-memory fs that records every call and can fail on demand */
class MemoryFs implements SkillStoreFs {
  files = new Map<string, string>()
  calls: string[] = []
  failOn: ((op: string, path: string) => boolean) | null = null

  private check(op: string, path: string) {
    this.calls.push(`${op} ${path}`)
    if (this.failOn?.(op, path))
      throw Object.assign(new Error(`injected ${op} failure`), { code: 'EIO' })
  }
  async readFile(path: string) {
    this.check('read', path)
    const v = this.files.get(path)
    if (v === undefined) throw Object.assign(new Error('missing'), { code: 'ENOENT' })
    return v
  }
  async writeFile(path: string, data: string, opts?: { exclusive?: boolean }) {
    this.check('write', path)
    if (opts?.exclusive && this.files.has(path)) {
      throw Object.assign(new Error('exists'), { code: 'EEXIST' })
    }
    this.files.set(path, data)
  }
  async rename(from: string, to: string) {
    this.check('rename', `${from} -> ${to}`)
    const v = this.files.get(from)
    if (v === undefined) throw Object.assign(new Error('missing'), { code: 'ENOENT' })
    this.files.delete(from)
    this.files.set(to, v)
  }
  async mkdir(path: string) {
    this.check('mkdir', path)
  }
  async rm(path: string) {
    this.check('rm', path)
    for (const k of [...this.files.keys()])
      if (k === path || k.startsWith(`${path}/`)) this.files.delete(k)
  }
}

const skill = (id: string, over: Partial<SkillDefinition> = {}): SkillDefinition => ({
  id,
  name: `Skill ${id}`,
  description: `Does ${id}`,
  scope: 'personal',
  promptTemplate: `Instructions for ${id}`,
  ...over,
})

let tick = 0
const clock = () => new Date(Date.UTC(2026, 11, 11, 0, 0, tick++))

function memoryStore() {
  const fs = new MemoryFs()
  return { fs, store: new PersonalSkillStore({ root: '/lib/', fs, now: clock }) }
}

describe('PersonalSkillStore (memory)', () => {
  beforeEach(() => {
    tick = 0
  })

  it('does full CRUD and keeps library order', async () => {
    const { store } = memoryStore()
    expect(await store.list()).toEqual([])
    await store.upsert(skill('beta'))
    await store.upsert(skill('alpha', { slashCommand: 'alpha', tags: ['x'] }))
    expect((await store.list()).map((s) => s.id)).toEqual(['beta', 'alpha'])

    const alpha = await store.get('alpha')
    expect(alpha).toMatchObject({
      scope: 'personal',
      enabled: true,
      slashCommand: 'alpha',
      tags: ['x'],
    })
    expect(alpha?.createdAt).toBe('2026-12-11T00:00:01.000Z')

    const updated = await store.upsert(skill('alpha', { name: 'Renamed' }))
    expect(updated.name).toBe('Renamed')
    expect(updated.createdAt).toBe(alpha?.createdAt)
    expect(updated.updatedAt).not.toBe(alpha?.updatedAt)
    expect((await store.list()).map((s) => s.id)).toEqual(['beta', 'alpha'])

    expect(await store.remove('beta')).toBe(true)
    expect(await store.remove('beta')).toBe(false)
    expect(await store.get('beta')).toBeNull()
    expect((await store.list()).map((s) => s.id)).toEqual(['alpha'])
  })

  it('toggles enabled state without touching the skill file', async () => {
    const { fs, store } = memoryStore()
    await store.upsert(skill('a'))
    const before = fs.files.get('/lib/skills/a/SKILL.md')
    expect((await store.setEnabled('a', false)).enabled).toBe(false)
    expect((await store.get('a'))?.enabled).toBe(false)
    expect(fs.files.get('/lib/skills/a/SKILL.md')).toBe(before)
    await expect(store.setEnabled('missing', true)).rejects.toThrow(PersonalSkillStoreError)
  })

  it('forces personal scope on upsert', async () => {
    const { store } = memoryStore()
    const saved = await store.upsert(skill('a', { scope: 'built-in' }))
    expect(saved.scope).toBe('personal')
  })

  it('rejects path traversal and invalid ids on every entry point', async () => {
    const { fs, store } = memoryStore()
    const evil = [
      '../escape',
      '..',
      'a/b',
      'a\\b',
      '/etc/passwd',
      'C:\\x',
      'Upper',
      '',
      '__proto__',
      'nul',
    ]
    for (const id of evil) {
      await expect(store.get(id), id).rejects.toThrow(/Invalid skill id/)
      await expect(store.remove(id), id).rejects.toThrow(/Invalid skill id/)
      await expect(store.setEnabled(id, false), id).rejects.toThrow(/Invalid skill id/)
      await expect(store.upsert(skill(id)), id).rejects.toThrow(/Invalid skill/)
    }
    const r = await store.importSkillMd(serializeSkillMd(skill('ok')), { id: '../x' })
    expect(r).toEqual({ imported: [], skipped: [{ id: '../x', reason: 'invalid id' }] })
    expect([...fs.files.keys()].every((k) => k.startsWith('/lib/'))).toBe(true)
    expect(fs.calls.filter((c) => c.includes('..'))).toEqual([])
  })

  it('ignores untrusted ids found in index.json', async () => {
    const { fs, store } = memoryStore()
    fs.files.set(
      '/lib/index.json',
      JSON.stringify({
        format: 'onyou-personal-skills',
        version: 1,
        skills: [
          { id: '../../outside' },
          { id: '__proto__' },
          { id: 'good' },
          { id: 'good' },
          null,
          7,
        ],
      }),
    )
    fs.files.set('/lib/skills/good/SKILL.md', serializeSkillMd(skill('good')))
    expect((await store.list()).map((s) => s.id)).toEqual(['good'])
    expect(fs.calls.some((c) => c.includes('outside'))).toBe(false)
  })

  it('writes atomically: temp file, then rename', async () => {
    const { fs, store } = memoryStore()
    await store.upsert(skill('a'))
    const writes = fs.calls.filter((c) => c.startsWith('write') || c.startsWith('rename'))
    expect(writes).toHaveLength(4)
    expect(writes[0]).toMatch(/^write \/lib\/skills\/a\/SKILL\.md\.tmp-/)
    expect(writes[1]).toMatch(
      /^rename \/lib\/skills\/a\/SKILL\.md\.tmp-\S+ -> \/lib\/skills\/a\/SKILL\.md$/,
    )
    expect(writes[2]).toMatch(/^write \/lib\/index\.json\.tmp-/)
    expect(writes[3]).toMatch(/-> \/lib\/index\.json$/)
    expect([...fs.files.keys()].some((k) => k.includes('.tmp-'))).toBe(false)
  })

  it('a failed index write leaves the old library intact', async () => {
    const { fs, store } = memoryStore()
    await store.upsert(skill('a'))
    const index = fs.files.get('/lib/index.json')
    fs.failOn = (op, path) => op === 'rename' && path.endsWith('index.json')
    await expect(store.upsert(skill('b'))).rejects.toThrow(/injected/)
    fs.failOn = null
    expect(fs.files.get('/lib/index.json')).toBe(index)
    expect((await store.list()).map((s) => s.id)).toEqual(['a'])
    expect([...fs.files.keys()].some((k) => k.includes('.tmp-'))).toBe(false)
  })

  it('updates the index before deleting files on remove', async () => {
    const { fs, store } = memoryStore()
    await store.upsert(skill('a'))
    fs.calls = []
    fs.failOn = (op) => op === 'rm'
    await expect(store.remove('a')).rejects.toThrow(/injected/)
    fs.failOn = null
    // the index no longer lists it, so the orphaned file is ignored
    expect(await store.list()).toEqual([])
    expect(fs.files.has('/lib/skills/a/SKILL.md')).toBe(true)
  })

  it('survives values that would break a line-based reader', async () => {
    const { store } = memoryStore()
    const name = 'Line\u2028separator\u2029and\u0001control'
    await store.upsert(
      skill('odd', { name, description: 'tab\there', extra: { zeta: '1', alpha: '2' } }),
    )
    expect(await store.get('odd')).toMatchObject({
      name,
      description: 'tab\there',
      extra: { zeta: '1', alpha: '2' },
    })
  })

  it('the directory name wins over a hand-edited id', async () => {
    const { fs, store } = memoryStore()
    await store.upsert(skill('mine'))
    const file = '/lib/skills/mine/SKILL.md'
    fs.files.set(file, fs.files.get(file)!.replace('id: mine', 'id: ../Not Valid'))
    expect((await store.list()).map((s) => s.id)).toEqual(['mine'])
  })

  it('skips missing or broken skill files instead of failing the list', async () => {
    const { fs, store } = memoryStore()
    await store.upsert(skill('a'))
    await store.upsert(skill('b'))
    await store.upsert(skill('c'))
    fs.files.delete('/lib/skills/a/SKILL.md')
    fs.files.set('/lib/skills/b/SKILL.md', 'not a skill file')
    expect((await store.list()).map((s) => s.id)).toEqual(['c'])
  })

  it('refuses to overwrite a corrupt index', async () => {
    const { fs, store } = memoryStore()
    fs.files.set('/lib/index.json', '{ broken')
    await expect(store.list()).rejects.toThrow(/unreadable/)
    await expect(store.upsert(skill('a'))).rejects.toThrow(/unreadable/)
    expect(fs.files.get('/lib/index.json')).toBe('{ broken')
    fs.files.set('/lib/index.json', JSON.stringify({ format: 'something-else', skills: [] }))
    await expect(store.list()).rejects.toThrow(/unknown format/)
  })

  it('serialises concurrent operations', async () => {
    const { store } = memoryStore()
    await Promise.all(['a', 'b', 'c', 'd', 'e'].map((id) => store.upsert(skill(id))))
    expect((await store.list()).map((s) => s.id)).toEqual(['a', 'b', 'c', 'd', 'e'])
    const failed = store.get('../x')
    const after = store.upsert(skill('f'))
    await expect(failed).rejects.toThrow()
    await expect(after).resolves.toMatchObject({ id: 'f' })
  })

  describe('import and export', () => {
    it('round-trips the whole library through JSON', async () => {
      const { store } = memoryStore()
      await store.upsert(skill('a', { tags: ['t'], targetEditors: ['docs'] }))
      await store.upsert(skill('b'))
      await store.setEnabled('b', false)
      const json = await store.exportJson()
      const parsed = JSON.parse(json)
      expect(parsed).toMatchObject({ format: 'onyou-skills-export', version: 1 })
      expect(parsed.skills[0]).not.toHaveProperty('createdAt')

      const other = memoryStore().store
      expect(await other.importJson(json)).toEqual({ imported: ['a', 'b'], skipped: [] })
      const a = await other.get('a')
      expect(a).toMatchObject({ tags: ['t'], targetEditors: ['docs'], enabled: true })
      expect((await other.get('b'))?.enabled).toBe(false)
    })

    it('accepts a bare array or a single object, and reports bad entries', async () => {
      const { store } = memoryStore()
      const r = await store.importJson(
        JSON.stringify([
          skill('ok'),
          { ...skill('x'), id: '../../x' },
          { id: 'no-name' },
          skill('alsook', { scope: 'built-in' }),
        ]),
      )
      expect(r.imported).toEqual(['ok', 'alsook'])
      expect(r.skipped.map((s) => [s.index, s.id])).toEqual([
        [1, '../../x'],
        [2, 'no-name'],
      ])
      expect((await store.get('alsook'))?.scope).toBe('personal')
      expect((await store.importJson(JSON.stringify(skill('single')))).imported).toEqual(['single'])
      expect((await store.importJson('{ nope')).skipped[0]?.reason).toBe('not valid JSON')
    })

    it('honours the conflict policy', async () => {
      const { store } = memoryStore()
      await store.upsert(skill('a', { name: 'Original' }))
      const incoming = JSON.stringify([skill('a', { name: 'Incoming' })])
      expect(await store.importJson(incoming)).toEqual({
        imported: [],
        skipped: [{ id: 'a', reason: 'a skill with this id already exists' }],
      })
      expect((await store.importJson(incoming, { onConflict: 'rename' })).imported).toEqual(['a-2'])
      expect((await store.importJson(incoming, { onConflict: 'rename' })).imported).toEqual(['a-3'])
      expect((await store.get('a'))?.name).toBe('Original')
      await store.importJson(incoming, { onConflict: 'overwrite' })
      expect((await store.get('a'))?.name).toBe('Incoming')
    })

    it('imports and exports SKILL.md', async () => {
      const { store } = memoryStore()
      const md =
        '---\nname: Meeting notes\ndescription: Turns a transcript into notes\nscope: open-source\n---\n\nBe brief.\n'
      expect(await store.importSkillMd(md)).toEqual({ imported: ['meeting-notes'], skipped: [] })
      const saved = await store.get('meeting-notes')
      expect(saved).toMatchObject({ scope: 'personal', promptTemplate: 'Be brief.' })
      const out = await store.exportSkillMd('meeting-notes')
      expect(out).toContain('name: Meeting notes')
      expect(out).toContain('scope: personal')
      expect((await store.importSkillMd(md, { id: 'notes-copy' })).imported).toEqual(['notes-copy'])
      expect((await store.importSkillMd('garbage')).skipped[0]?.reason).toMatch(/frontmatter/)
    })

    it('imports common public SKILL.md files that carry a license key', async () => {
      const { store } = memoryStore()
      for (const license of ['Apache-2.0', 'Proprietary']) {
        const md = `---\nname: Tool ${license}\ndescription: d\nlicense: ${license}\nrepository: https://example.com/r\n---\nbody\n`
        const r = await store.importSkillMd(md)
        expect(r.skipped).toEqual([])
        const id = r.imported[0]!
        const saved = await store.get(id)
        expect(saved?.openSource).toBeUndefined()
        expect(saved?.extra).toEqual({ license, repository: 'https://example.com/r' })
        expect(await store.exportSkillMd(id)).toContain(`license: ${license}`)
      }
    })

    it('rejects oversized imports', async () => {
      const { store } = memoryStore()
      const huge = 'x'.repeat(5 * 1024 * 1024 + 1)
      expect((await store.importJson(huge)).skipped[0]?.reason).toBe('file is too large')
      expect((await store.importSkillMd(huge)).skipped[0]?.reason).toBe('file is too large')
    })
  })
})

describe('PersonalSkillStore hardening', () => {
  it('uses unguessable temp names created exclusively', async () => {
    const { fs, store } = memoryStore()
    await store.upsert(skill('a'))
    await store.upsert(skill('b'))
    const temps = fs.calls.filter((c) => c.startsWith('write')).map((c) => c.split('.tmp-')[1])
    expect(new Set(temps).size).toBe(temps.length)
    for (const t of temps) expect(t).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('does not touch a file already sitting at the temp name', async () => {
    const { fs, store } = memoryStore()
    const realWrite = fs.writeFile.bind(fs)
    fs.writeFile = async (path, data, opts) => {
      if (path.includes('.tmp-')) fs.files.set(path, 'planted')
      return realWrite(path, data, opts)
    }
    await expect(store.upsert(skill('a'))).rejects.toMatchObject({ code: 'EEXIST' })
    const planted = [...fs.files.entries()].filter(([k]) => k.includes('.tmp-'))
    expect(planted.map(([, v]) => v)).toEqual(['planted'])
    expect(fs.calls.some((c) => c.startsWith('rm'))).toBe(false)
  })

  it('serialises two store instances on the same root', async () => {
    const fs = new MemoryFs()
    const one = new PersonalSkillStore({ root: '/lib', fs, now: clock })
    const two = new PersonalSkillStore({ root: '/lib//', fs, now: clock })
    const ids = Array.from({ length: 20 }, (_, i) => `s${i}`)
    await Promise.all(ids.map((id, i) => (i % 2 ? one : two).upsert(skill(id))))
    expect((await one.list()).map((s) => s.id).sort()).toEqual([...ids].sort())
  })

  it('saves an open-source skill as a personal copy, keeping its provenance', async () => {
    const { store } = memoryStore()
    const oss = createOssCatalogPlugin().skills
    const copy = await store.upsert(oss[0])
    expect(copy).toMatchObject({
      id: 'oss-pptx-builder',
      scope: 'personal',
      openSource: oss[0]!.openSource,
    })
    const r = await store.importJson(JSON.stringify({ skills: oss }), { onConflict: 'rename' })
    expect(r).toEqual({ imported: ['oss-pptx-builder-2', 'oss-pdf-editor'], skipped: [] })
    expect((await store.get('oss-pdf-editor'))?.openSource).toEqual(oss[1]!.openSource)
    // incomplete provenance on a personal skill is dropped rather than failing the save
    const partial = await store.upsert({ ...skill('p'), openSource: { license: 'MIT' } })
    expect(partial.openSource).toBeUndefined()
    expect((await store.list()).map((s) => s.id)).toEqual([
      'oss-pptx-builder',
      'oss-pptx-builder-2',
      'oss-pdf-editor',
      'p',
    ])
  })
})

describe('PersonalSkillStore (real directory)', () => {
  let dir: string
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'onyou-skills-'))
  })
  afterEach(async () => {
    await rm(dir, { recursive: true, force: true })
  })

  it('stores portable SKILL.md files and an index on disk', async () => {
    const store = createNodePersonalSkillStore(dir)
    await store.upsert(skill('report', { name: '주간 보고서', slashCommand: 'weekly' }))
    await store.upsert(skill('notes'))
    await store.setEnabled('notes', false)

    expect((await readdir(join(dir, 'skills'))).sort()).toEqual(['notes', 'report'])
    const all = [...(await readdir(dir)), ...(await readdir(join(dir, 'skills', 'report')))]
    expect(all.some((f) => f.includes('.tmp-'))).toBe(false)
    expect(all).toContain('SKILL.md')
    const md = await readFile(join(dir, 'skills', 'report', 'SKILL.md'), 'utf8')
    expect(md).toMatch(/^---\nname: 주간 보고서\n/)
    const index = JSON.parse(await readFile(join(dir, 'index.json'), 'utf8'))
    expect(index.skills.map((e: { id: string; enabled: boolean }) => [e.id, e.enabled])).toEqual([
      ['report', true],
      ['notes', false],
    ])

    const reopened = createNodePersonalSkillStore(dir)
    expect((await reopened.list()).map((s) => [s.id, s.enabled])).toEqual([
      ['report', true],
      ['notes', false],
    ])
    expect(await reopened.remove('report')).toBe(true)
    expect(await readdir(join(dir, 'skills'))).toEqual(['notes'])
  })

  it('picks up a SKILL.md the user edited by hand', async () => {
    const store = createNodePersonalSkillStore(dir)
    await store.upsert(skill('notes'))
    const file = join(dir, 'skills', 'notes', 'SKILL.md')
    await writeFile(
      file,
      (await readFile(file, 'utf8')).replace('Instructions for notes', 'Edited by hand'),
    )
    expect((await store.get('notes'))?.promptTemplate).toBe('Edited by hand')
  })

  it('two instances on the same directory do not drop index entries', async () => {
    const a = createNodePersonalSkillStore(dir)
    const b = createNodePersonalSkillStore(join(dir, '.', 'x', '..'))
    const ids = Array.from({ length: 12 }, (_, i) => `n${i}`)
    await Promise.all(ids.map((id, i) => (i % 2 ? a : b).upsert(skill(id))))
    expect((await createNodePersonalSkillStore(dir).list()).map((s) => s.id).sort()).toEqual(
      [...ids].sort(),
    )
  })

  it('refuses symlinked skill directories and files for read, write and delete', async () => {
    const outside = join(dir, 'outside')
    const lib = join(dir, 'lib')
    await mkdir(outside)
    await writeFile(join(outside, 'secret.txt'), 'keep me')
    await writeFile(join(outside, 'SKILL.md'), serializeSkillMd(skill('linked')))
    const store = createNodePersonalSkillStore(lib)
    await store.upsert(skill('real'))
    // a skill directory that is a link to somewhere else
    await symlink(outside, join(lib, 'skills', 'linked'))
    const index = JSON.parse(await readFile(join(lib, 'index.json'), 'utf8'))
    index.skills.push({ id: 'linked', enabled: true })
    await writeFile(join(lib, 'index.json'), JSON.stringify(index))

    await expect(store.get('linked')).rejects.toThrow(/escapes/)
    await expect(store.upsert(skill('linked'))).rejects.toThrow(/escapes/)
    await expect(store.remove('linked')).rejects.toThrow(/escapes/)
    expect(await readFile(join(outside, 'secret.txt'), 'utf8')).toBe('keep me')
    expect((await readdir(outside)).sort()).toEqual(['SKILL.md', 'secret.txt'])

    // a SKILL.md that is a link to a file outside
    await rm(join(lib, 'skills', 'real', 'SKILL.md'))
    await symlink(join(outside, 'secret.txt'), join(lib, 'skills', 'real', 'SKILL.md'))
    await expect(store.get('real')).rejects.toThrow(/escapes/)
    expect(await readFile(join(outside, 'secret.txt'), 'utf8')).toBe('keep me')
  })

  it('a symlinked skills/ directory is refused too', async () => {
    const outside = join(dir, 'elsewhere')
    const lib = join(dir, 'lib2')
    await mkdir(outside)
    await mkdir(lib)
    await symlink(outside, join(lib, 'skills'))
    const store = createNodePersonalSkillStore(lib)
    await expect(store.upsert(skill('x'))).rejects.toThrow(/escapes/)
    expect(await readdir(outside)).toEqual([])
  })

  it('exclusive writes fail on an existing file', async () => {
    const fs = createNodeSkillStoreFs(dir)
    await writeFile(join(dir, 'taken'), 'old')
    await expect(
      fs.writeFile(join(dir, 'taken'), 'new', { exclusive: true }),
    ).rejects.toMatchObject({
      code: 'EEXIST',
    })
    expect(await readFile(join(dir, 'taken'), 'utf8')).toBe('old')
  })

  it('the node adapter refuses paths outside its root', async () => {
    const fs = createNodeSkillStoreFs(join(dir, 'lib'))
    await expect(fs.readFile(join(dir, 'outside.txt'))).rejects.toThrow(/escapes/)
    await expect(fs.writeFile(join(dir, 'lib', '..', 'x'), 'y')).rejects.toThrow(/escapes/)
    await expect(fs.rm(dir)).rejects.toThrow(/escapes/)
    await expect(fs.readFile(join(dir, 'lib', 'missing.json'))).rejects.toMatchObject({
      code: 'ENOENT',
    })
  })
})
