import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createNodePersonalSkillStore } from '@genoffice/agent-core/skills-engine/node'
import { PERSONAL_IMPORT_MAX_BYTES } from '@genoffice/agent-core/skills-engine'
import {
  createSkillsService,
  disabledIds,
  PERSONAL_SKILL_MAX_BYTES,
  readFileCapped,
  type SkillsService,
} from '../src/main/skills-service'

const skill = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  name: `Skill ${id}`,
  description: 'Does one thing.',
  scope: 'built-in',
  promptTemplate: 'Do it: {{input}}',
  ...extra,
})

describe('skills service', () => {
  let dir: string
  let disabled: unknown
  let service: SkillsService

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'onyou-skills-'))
    disabled = undefined
    const store = createNodePersonalSkillStore(join(dir, 'personal-skills'))
    service = createSkillsService({
      store: () => store,
      readDisabled: () => disabled,
      writeDisabled: (ids) => {
        disabled = ids
      },
    })
  })
  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  it('lists an empty library before anything is saved', async () => {
    expect(await service.list()).toEqual({ personal: [], disabled: [] })
  })

  it('saves upserts as personal skills, whatever scope they claim', async () => {
    const saved = await service.upsert(skill('weekly-report', { slashCommand: '/Weekly' }))
    expect(saved.scope).toBe('personal')
    expect(saved.slashCommand).toBe('weekly')
    const { personal } = await service.list()
    expect(personal.map((s) => s.id)).toEqual(['weekly-report'])
  })

  it('toggles personal skills in the store and bundled ones in the disabled list', async () => {
    await service.upsert(skill('mine'))
    await service.setEnabled({ id: 'mine', scope: 'personal', enabled: false })
    await service.setEnabled({ id: 'oss-pptx-builder', scope: 'open-source', enabled: false })
    let state = await service.list()
    expect(state.personal[0]?.enabled).toBe(false)
    expect(state.disabled).toEqual(['oss-pptx-builder'])
    await service.setEnabled({ id: 'oss-pptx-builder', scope: 'open-source', enabled: true })
    state = await service.list()
    expect(state.disabled).toEqual([])
  })

  it('refuses bad ids, scopes and flags', async () => {
    await expect(service.remove('../etc')).rejects.toThrow(/invalid skill id/)
    await expect(service.setEnabled({ id: 'x', scope: 'cloud', enabled: true })).rejects.toThrow(
      /scope/,
    )
    await expect(service.setEnabled({ id: 'x', scope: 'built-in', enabled: 'no' })).rejects.toThrow(
      /boolean/,
    )
    await expect(service.exportText('../x')).rejects.toThrow(/invalid skill id/)
  })

  it('removes a personal skill', async () => {
    await service.upsert(skill('gone'))
    expect(await service.remove('gone')).toBe(true)
    expect((await service.list()).personal).toEqual([])
  })

  it('round-trips the library through export and import', async () => {
    await service.upsert(skill('alpha'))
    const json = await service.exportText()
    expect(json.fileName).toBe('onyou-skills.json')
    const md = await service.exportText('alpha')
    expect(md.fileName).toBe('alpha.SKILL.md')
    // importing over an existing id keeps both
    const r = await service.importFile('lib.json', async () => json.text)
    expect(r.imported).toHaveLength(1)
    expect(r.imported[0]).not.toBe('alpha')
    const r2 = await service.importFile('alpha.SKILL.md', async () => md.text)
    expect(r2.imported).toHaveLength(1)
    expect((await service.list()).personal).toHaveLength(3)
  })

  it('refuses unknown file types before reading them', async () => {
    let read = false
    const reader = async () => {
      read = true
      return ''
    }
    await expect(service.importFile('a.txt', reader)).rejects.toThrow(/SKILL\.md/)
    expect(read).toBe(false)
  })

  it('reads an import with a byte cap, not after a stat', async () => {
    const path = join(dir, 'big.json')
    writeFileSync(path, 'x'.repeat(2048))
    await expect(readFileCapped(path, 1024)).rejects.toThrow(/large/)
    expect(await readFileCapped(path, 2048)).toHaveLength(2048)
    let cap = 0
    await service.importFile('a.json', async (max) => {
      cap = max
      return '[]'
    })
    expect(cap).toBe(PERSONAL_IMPORT_MAX_BYTES)
  })

  it('caps the whole serialized skill on upsert, metadata included', async () => {
    const huge = { big: 'x'.repeat(PERSONAL_SKILL_MAX_BYTES) }
    await expect(service.upsert(skill('heavy', { extra: huge }))).rejects.toThrow(/too large/)
    await expect(
      service.upsert(skill('tagged', { tags: Array(40_000).fill('tag-tag-tag-tag') })),
    ).rejects.toThrow(/too large/)
  })

  it('never lets a personal skill take a bundled id', async () => {
    await expect(service.upsert(skill('oss-pptx-builder'))).rejects.toThrow(/bundled/)
    const json = JSON.stringify([skill('summarize'), skill('oss-pdf-editor'), skill('own')])
    const r = await service.importFile('lib.json', async () => json)
    expect(r.imported).toHaveLength(3)
    expect(r.imported).not.toContain('summarize')
    expect(r.imported).not.toContain('oss-pdf-editor')
    expect(r.imported).toContain('own')
    const md = await service.exportText('own')
    const asBundled = md.text.replace(/^id: own$/m, 'id: summarize')
    expect(asBundled).toContain('id: summarize')
    const r2 = await service.importFile('s.SKILL.md', async () => asBundled)
    expect(r2.imported).toHaveLength(1)
    expect(r2.imported[0]).toMatch(/^summarize-\d+$/)
  })

  it('cleans the stored disabled list', () => {
    expect(disabledIds(['a', 'a', '../x', 3, 'b'])).toEqual(['a', 'b'])
    expect(disabledIds('nope')).toEqual([])
  })
})
