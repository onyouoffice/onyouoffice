import { describe, expect, it } from 'vitest'

import { parseSkillFrontmatter } from '../../src/imported-skill'
import {
  assertSkillId,
  isPermissiveLicense,
  isValidSkillId,
  normalizeSlashCommand,
  parseSkillMd,
  renderPromptTemplate,
  serializeSkillMd,
  slugifySkillId,
  trimEndWhitespace,
  validatePlugin,
  validateSkill,
} from '../../src/skills-engine/manifest'
import type { SkillDefinition } from '../../src/skills-engine/types'

const base = (over: Partial<SkillDefinition> = {}): SkillDefinition => ({
  id: 'weekly-report',
  name: 'Weekly report',
  description: 'Summarises the week.',
  scope: 'personal',
  promptTemplate: 'Write the report.',
  ...over,
})

const ossInfo = {
  license: 'MIT',
  upstreamRepo: 'https://github.com/example/tool',
  engine: 'tool',
  upstreams: [{ name: 'Tool', repo: 'https://github.com/example/tool', license: 'MIT' }],
}

describe('skill ids', () => {
  it('accepts the allowlist and rejects everything else', () => {
    for (const ok of ['a', 'deck', 'oss-pdf-editor', 'my_skill_2', '9lives'])
      expect(isValidSkillId(ok)).toBe(true)
    for (const bad of [
      '',
      '../x',
      '..',
      'a/b',
      'a\\b',
      '/abs',
      'C:evil',
      'Upper',
      '-lead',
      '_lead',
      'a.b',
      'a b',
      'x\u0000',
      'con',
      'nul',
      'com1',
      '__proto__',
      'a'.repeat(65),
      42,
      null,
    ]) {
      expect(isValidSkillId(bad), String(bad)).toBe(false)
    }
    expect(() => assertSkillId('../etc')).toThrow(/Invalid skill id/)
  })

  it('slugifies titles, including ones with no ASCII letters', () => {
    expect(slugifySkillId('Quarterly Deck (v2)')).toBe('quarterly-deck-v2')
    expect(slugifySkillId('Café résumé')).toBe('cafe-resume')
    expect(slugifySkillId('../../etc/passwd')).toBe('etc-passwd')
    const korean = slugifySkillId('주간 보고서')
    expect(isValidSkillId(korean)).toBe(true)
    expect(korean).toBe(slugifySkillId('주간 보고서'))
    expect(korean).not.toBe(slugifySkillId('월간 보고서'))
    expect(isValidSkillId(slugifySkillId('CON'))).toBe(true)
    expect(slugifySkillId('x'.repeat(200)).length).toBeLessThanOrEqual(64)
  })

  it('normalises slash commands', () => {
    expect(normalizeSlashCommand('/Deck')).toBe('deck')
    expect(normalizeSlashCommand('pdf-edit')).toBe('pdf-edit')
    expect(normalizeSlashCommand('/two words')).toBeNull()
    expect(normalizeSlashCommand('/')).toBeNull()
  })

  it('treats only MIT and Apache-2.0 as permissive', () => {
    expect(isPermissiveLicense('MIT')).toBe(true)
    expect(isPermissiveLicense('Apache-2.0')).toBe(true)
    for (const l of [
      'AGPL-3.0-only',
      'GPL-3.0',
      'LGPL-2.1',
      'MPL-2.0',
      'mit',
      'Apache 2.0',
      'MIT OR GPL-3.0',
      '',
    ]) {
      expect(isPermissiveLicense(l), l).toBe(false)
    }
  })
})

describe('validateSkill', () => {
  it('normalises a valid skill', () => {
    const res = validateSkill({
      ...base(),
      name: '  Weekly report ',
      promptTemplate: 'Line 1\r\nLine 2\r\n\r\n',
      slashCommand: '/Weekly',
      tags: ['Report', 'report', ' Weekly '],
      targetEditors: ['docs', 'docs', 'chat'],
    })
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.value).toMatchObject({
      name: 'Weekly report',
      promptTemplate: 'Line 1\nLine 2',
      slashCommand: 'weekly',
      tags: ['report', 'weekly'],
      targetEditors: ['docs', 'chat'],
    })
  })

  it('reports each problem with a path', () => {
    const res = validateSkill({
      id: '../x',
      name: '',
      scope: 'global',
      targetEditors: ['word'],
      slashCommand: 'a b',
    })
    expect(res.ok).toBe(false)
    if (res.ok) return
    const paths = res.issues.map((i) => i.path)
    expect(paths).toEqual(
      expect.arrayContaining([
        'id',
        'name',
        'description',
        'scope',
        'promptTemplate',
        'targetEditors[0]',
        'slashCommand',
      ]),
    )
  })

  it('forces a scope when asked', () => {
    const res = validateSkill({ ...base(), scope: 'built-in' }, { forceScope: 'personal' })
    expect(res.ok && res.value.scope).toBe('personal')
  })

  it('requires permissive provenance for open-source skills', () => {
    expect(validateSkill(base({ scope: 'open-source' })).ok).toBe(false)
    expect(validateSkill({ ...base({ scope: 'open-source' }), openSource: ossInfo }).ok).toBe(true)
    const agpl = validateSkill({
      ...base({ scope: 'open-source' }),
      openSource: { ...ossInfo, license: 'AGPL-3.0-only' },
    })
    expect(agpl.ok).toBe(false)
    const badUpstream = validateSkill({
      ...base({ scope: 'open-source' }),
      openSource: {
        ...ossInfo,
        upstreams: [{ name: 'X', repo: 'https://github.com/x/x', license: 'GPL-3.0' }],
      },
    })
    expect(!badUpstream.ok && badUpstream.issues[0]?.path).toBe('openSource.upstreams[0].license')
    for (const repo of [
      'http://github.com/x',
      'javascript:alert(1)',
      'https://user:pw@github.com/x',
      'github.com/x',
    ]) {
      const r = validateSkill({
        ...base({ scope: 'open-source' }),
        openSource: { ...ossInfo, upstreamRepo: repo },
      })
      expect(r.ok, repo).toBe(false)
    }
  })

  it('drops unsafe and modelled keys from extra', () => {
    const extra = JSON.parse(
      '{"__proto__": "x", "author": "Emma Collins", "name": "shadow", "bad key": "v"}',
    )
    const res = validateSkill({ ...base(), extra })
    expect(res.ok && res.value.extra).toEqual({ author: 'Emma Collins' })
    expect(({} as Record<string, unknown>).x).toBeUndefined()
  })
})

describe('validatePlugin', () => {
  it('applies plugin defaults to skills', () => {
    const res = validatePlugin({
      id: 'pack',
      version: '1.0.0',
      scope: 'built-in',
      targetEditors: ['docs'],
      skills: [{ id: 'a', name: 'A', description: 'd', promptTemplate: 'p' }],
    })
    expect(res.ok && res.value.skills[0]).toMatchObject({
      scope: 'built-in',
      targetEditors: ['docs'],
    })
  })

  it('rejects duplicate ids and slash commands inside a plugin', () => {
    const s = { name: 'A', description: 'd', promptTemplate: 'p', slashCommand: 'go' }
    const res = validatePlugin({
      id: 'pack',
      version: '1',
      scope: 'built-in',
      skills: [
        { ...s, id: 'a' },
        { ...s, id: 'a', slashCommand: 'other' },
        { ...s, id: 'b' },
      ],
    })
    expect(res.ok).toBe(false)
    if (res.ok) return
    expect(res.issues.map((i) => i.message)).toEqual([
      'duplicate id a',
      'duplicate slash command /go',
    ])
  })
})

describe('SKILL.md', () => {
  const nasty: SkillDefinition = {
    id: 'nasty-one',
    name: 'Report: "Q3" # final',
    description: "It's got: colons, #hashes, 'quotes', \"doubles\", back\\slash\nand a newline",
    scope: 'open-source',
    version: '2.0',
    slashCommand: 'nasty',
    targetEditors: ['docs', 'pdf'],
    toolHints: ['read_pages', 'tool, with comma'],
    tags: ['true', '42', 'résumé', '보고서'],
    enabled: false,
    promptTemplate:
      '# Heading\n\n---\n\nA rule above is body, not a fence.\n\n- item: value # not a comment\n\n한국어 본문',
    openSource: {
      license: 'Apache-2.0',
      upstreamRepo: 'https://github.com/example/tool',
      engine: 'tool',
      upstreams: [
        {
          name: 'Tool',
          repo: 'https://github.com/example/tool',
          license: 'Apache-2.0',
          role: 'a: b',
        },
      ],
    },
    extra: { author: 'Emma Collins', homepage: 'https://example.com/a#b' },
  }

  it('round-trips awkward values exactly', () => {
    const md = serializeSkillMd(nasty)
    const res = parseSkillMd(md)
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.value).toEqual(nasty)
    expect(serializeSkillMd(res.value)).toBe(md)
  })

  it('writes keys in a fixed order', () => {
    const md = serializeSkillMd(nasty)
    const keys = md
      .split('\n')
      .slice(1, md.split('\n').indexOf('---', 1))
      .map((l) => l.split(':')[0])
    expect(keys).toEqual([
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
      'author',
      'homepage',
    ])
  })

  it('stays readable by the flat SKILL.md reader', () => {
    const plain = serializeSkillMd(
      base({ name: 'Weekly report', description: 'Summarises the week' }),
    )
    expect(parseSkillFrontmatter(plain)).toMatchObject({
      name: 'Weekly report',
      description: 'Summarises the week',
    })
    expect(parseSkillFrontmatter(serializeSkillMd(nasty))?.name).toBe('Report: \\"Q3\\" # final')
  })

  it('reads CRLF, BOM, aliases, block lists and block scalars', () => {
    const src =
      '﻿---\r\n' +
      'name: Contract review\r\n' +
      'description: >\r\n' +
      '  Reads a contract\r\n' +
      '  and flags risks.\r\n' +
      'slash: Review\r\n' +
      'editors:\r\n' +
      '  - docs\r\n' +
      '  - pdf\r\n' +
      'tools: read_pages, search_text\r\n' +
      'tags: [legal, "risk"]\r\n' +
      'metadata:\r\n' +
      '  version: 1\r\n' +
      '---\r\n' +
      '\r\n' +
      'Body line\r\n'
    const res = parseSkillMd(src)
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.value).toEqual({
      id: 'contract-review',
      name: 'Contract review',
      description: 'Reads a contract and flags risks.',
      scope: 'personal',
      slashCommand: 'review',
      targetEditors: ['docs', 'pdf'],
      toolHints: ['read_pages', 'search_text'],
      tags: ['legal', 'risk'],
      promptTemplate: 'Body line',
      extra: { metadata: 'version: 1' },
    })
  })

  it('rejects files without closed frontmatter or required fields', () => {
    expect(parseSkillMd('name: x\n').ok).toBe(false)
    expect(parseSkillMd('---\nname: x\ndescription: y\n').ok).toBe(false)
    expect(parseSkillMd('---\nname: x\n---\nbody').ok).toBe(false)
  })

  it('never lets a file pick an unsafe id or escape a forced scope', () => {
    const evil = parseSkillMd(
      '---\nid: ../../outside\nname: x\ndescription: y\nscope: built-in\n---\n',
    )
    expect(evil.ok).toBe(false)
    const forced = parseSkillMd('---\nname: x\ndescription: y\nscope: built-in\n---\n', {
      forceScope: 'personal',
    })
    expect(forced.ok && forced.value.scope).toBe('personal')
    const proto = parseSkillMd('---\nname: x\ndescription: y\n__proto__: polluted\n---\n')
    expect(proto.ok && proto.value.extra).toBeUndefined()
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })

  it('keeps provenance keys as extra outside the open-source scope', () => {
    const src = '---\nname: x\ndescription: y\nlicense: MIT\nengine: z\n---\n'
    const res = parseSkillMd(src)
    expect(res.ok && res.value).toMatchObject({
      scope: 'personal',
      extra: { license: 'MIT', engine: 'z' },
    })
    expect(res.ok && res.value.openSource).toBeUndefined()
    expect(res.ok && serializeSkillMd(res.value)).toContain('\nengine: z\nlicense: MIT\n')
    // in the open-source scope the same keys are provenance, and must be complete
    expect(parseSkillMd(src, { forceScope: 'open-source' }).ok).toBe(false)
  })

  it('escapes line separators so a value stays on one line', () => {
    const odd = base({ name: 'a\u2028b', description: 'c\u2029d', tags: ['e\u2028f'] })
    const md = serializeSkillMd(odd)
    expect(md).not.toMatch(/[\u2028\u2029]/)
    const res = parseSkillMd(md)
    expect(res.ok && res.value).toEqual(odd)
  })

  it('lets the caller pin the id whatever the file says', () => {
    const res = parseSkillMd('---\nid: ../bad\nname: x\ndescription: y\n---\n', { id: 'pinned' })
    expect(res.ok && res.value.id).toBe('pinned')
  })

  it('keeps an empty body empty', () => {
    const md = serializeSkillMd(base({ promptTemplate: '' }))
    expect(md.endsWith('---\n')).toBe(true)
    const res = parseSkillMd(md)
    expect(res.ok && res.value.promptTemplate).toBe('')
  })
})

describe('large SKILL.md input', () => {
  it('parses huge bodies and block scalars in linear time without overflowing the stack', () => {
    const lines = 300_000
    const block = Array.from({ length: lines }, (_, i) => `  line ${i}`).join('\n')
    const body = `${' \t'.repeat(24_000)}x${'\n '.repeat(24_000)}`
    const src = `---\nname: Big\ndescription: big\nnotes: |\n${block}\n---\n${body}`
    const started = Date.now()
    const res = parseSkillMd(src)
    expect(Date.now() - started).toBeLessThan(2000)
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.value.extra?.notes?.split('\n')).toHaveLength(lines)
    expect(res.value.promptTemplate.endsWith('x')).toBe(true)
  })

  it('trims long whitespace runs quickly', () => {
    const nasty = `a${' \t'.repeat(100_000)}b${' '.repeat(100_000)}`
    const started = Date.now()
    expect(trimEndWhitespace(nasty)).toBe(nasty.slice(0, nasty.length - 100_000))
    expect(Date.now() - started).toBeLessThan(500)
  })
})

describe('provenance on non-open-source skills', () => {
  it('round-trips a personal copy of an open-source skill', () => {
    const copy = { ...base(), openSource: ossInfo } as SkillDefinition
    const res = validateSkill(copy)
    expect(res.ok && res.value.openSource).toEqual(ossInfo)
    if (!res.ok) return
    const back = parseSkillMd(serializeSkillMd(res.value), { forceScope: 'personal' })
    expect(back.ok && back.value).toEqual(res.value)
  })
})

describe('renderPromptTemplate', () => {
  it('fills known placeholders and leaves others', () => {
    const out = renderPromptTemplate(
      { promptTemplate: 'Do {{ input }} in {{editor}} on {{selection}}; keep {{other}}' },
      { input: 'X', editor: 'slides' },
    )
    expect(out).toBe('Do X in slides on ; keep {{other}}')
  })
})
