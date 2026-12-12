import { describe, expect, it } from 'vitest'

import { createOssCatalogPlugin } from '../../src/skills-engine/oss-catalog'
import {
  PICKER_CATEGORIES,
  applySlashCompletion,
  countByCategory,
  filterSkills,
  parseSlashToken,
  resolveSlashInvocation,
  slashSuggestions,
} from '../../src/skills-engine/picker'
import { SkillRegistry } from '../../src/skills-engine/registry'
import type { SkillDefinition } from '../../src/skills-engine/types'

const skill = (id: string, over: Partial<SkillDefinition> = {}): SkillDefinition => ({
  id,
  name: id,
  description: `${id} skill`,
  scope: 'built-in',
  promptTemplate: 'p',
  ...over,
})

function fixture() {
  const reg = new SkillRegistry([
    {
      id: 'onyou-built-in',
      version: '1.0.0',
      scope: 'built-in',
      skills: [
        skill('summarize', {
          name: 'Summarize document',
          slashCommand: 'summary',
          targetEditors: ['docs', 'chat'],
        }),
        skill('translate', { name: 'Translate', slashCommand: 'translate', tags: ['language'] }),
        skill('formula-helper', {
          name: 'Formula helper',
          slashCommand: 'formula',
          description: 'Explains spreadsheet formulas',
          targetEditors: ['sheets'],
        }),
      ],
    },
    createOssCatalogPlugin(),
  ])
  reg.setPersonalSkills([
    skill('weekly-report', {
      scope: 'personal',
      name: '주간 보고서',
      slashCommand: 'weekly',
      tags: ['보고'],
    }),
    skill('hidden', {
      scope: 'personal',
      name: 'Hidden deck',
      slashCommand: 'hidden',
      enabled: false,
    }),
  ])
  return reg.getSnapshot()
}

const ids = (items: { skill: SkillDefinition }[]) => items.map((i) => i.skill.id)

describe('picker', () => {
  const all = fixture()

  it('has the four category tabs in order', () => {
    expect(PICKER_CATEGORIES.map((c) => c.id)).toEqual([
      'all',
      'open-source',
      'built-in',
      'personal',
    ])
  })

  it('returns every enabled skill, in registry order, for an empty query', () => {
    expect(ids(filterSkills(all))).toEqual([
      'summarize',
      'translate',
      'formula-helper',
      'oss-pptx-builder',
      'oss-pdf-editor',
      'weekly-report',
    ])
    expect(ids(filterSkills(all, { includeDisabled: true }))).toContain('hidden')
  })

  it('filters by category tab and editor', () => {
    expect(ids(filterSkills(all, { category: 'open-source' }))).toEqual([
      'oss-pptx-builder',
      'oss-pdf-editor',
    ])
    expect(ids(filterSkills(all, { category: 'personal' }))).toEqual(['weekly-report'])
    expect(ids(filterSkills(all, { editor: 'slides' }))).toEqual([
      'translate',
      'oss-pptx-builder',
      'weekly-report',
    ])
    expect(ids(filterSkills(all, { editor: 'pdf', category: 'open-source' }))).toEqual([
      'oss-pdf-editor',
    ])
  })

  it('ranks slash matches over name, tag and description matches', () => {
    expect(ids(filterSkills(all, { query: 'deck' }))[0]).toBe('oss-pptx-builder')
    expect(ids(filterSkills(all, { query: '/pdf' }))[0]).toBe('oss-pdf-editor')
    expect(ids(filterSkills(all, { query: 'language' }))).toEqual(['translate'])
    expect(ids(filterSkills(all, { query: 'spreadsheet' }))).toEqual(['formula-helper'])
    expect(filterSkills(all, { query: 'sum' })[0]).toMatchObject({ matched: 'slash' })
  })

  it('needs every word of a multi-word query, matches non-Latin text and fuzzy letters', () => {
    expect(ids(filterSkills(all, { query: 'pdf watermark' }))).toEqual(['oss-pdf-editor'])
    expect(ids(filterSkills(all, { query: 'pdf zzz' }))).toEqual([])
    expect(ids(filterSkills(all, { query: '보고' }))).toEqual(['weekly-report'])
    expect(ids(filterSkills(all, { query: 'TRANSLATE' }))).toEqual(['translate'])
    expect(filterSkills(all, { query: 'smrz' })[0]).toMatchObject({
      matched: 'fuzzy',
      skill: { id: 'summarize' },
    })
    expect(ids(filterSkills(all, { query: 'hidden' }))).toEqual([])
  })

  it('applies a result limit', () => {
    expect(filterSkills(all, { limit: 2 })).toHaveLength(2)
  })

  it('counts each tab for the same query and editor', () => {
    expect(countByCategory(all)).toEqual({ all: 6, 'open-source': 2, 'built-in': 3, personal: 1 })
    expect(countByCategory(all, { editor: 'pdf' })).toEqual({
      all: 3,
      'open-source': 1,
      'built-in': 1,
      personal: 1,
    })
  })

  describe('slash menu', () => {
    it('opens only on a slash at a word start, up to the caret', () => {
      expect(parseSlashToken('/de')).toEqual({ query: 'de', start: 0, end: 3 })
      expect(parseSlashToken('please /pd now', 10)).toEqual({ query: 'pd', start: 7, end: 10 })
      expect(parseSlashToken('please /pdf-edit now', 9)).toEqual({ query: 'p', start: 7, end: 16 })
      expect(parseSlashToken('/')).toEqual({ query: '', start: 0, end: 1 })
      expect(parseSlashToken('and/or')).toBeNull()
      expect(parseSlashToken('see src/app')).toBeNull()
      expect(parseSlashToken('/deck done')).toBeNull()
    })

    it('suggests only skills with a command, for the current editor', () => {
      const s = slashSuggestions(all, 'make a /d', { editor: 'slides' })
      expect(s?.token.query).toBe('d')
      expect(ids(s?.items ?? [])[0]).toBe('oss-pptx-builder')
      expect(slashSuggestions(all, 'no slash here')).toBeNull()
      expect(ids(slashSuggestions(all, '/', { category: 'open-source' })?.items ?? [])).toEqual([
        'oss-pptx-builder',
        'oss-pdf-editor',
      ])
    })

    it('completes the token and places the caret after it', () => {
      const text = 'make a /de about Q3'
      const token = parseSlashToken(text, 10)!
      expect(applySlashCompletion(text, token, { slashCommand: 'deck' })).toEqual({
        text: 'make a /deck about Q3',
        caret: 13,
      })
    })

    it('resolves a submitted /command into skill and input', () => {
      const r = resolveSlashInvocation(all, '/deck  Q3 results\nfor the board')
      expect(r?.skill.id).toBe('oss-pptx-builder')
      expect(r?.input).toBe('Q3 results\nfor the board')
      expect(resolveSlashInvocation(all, '/DECK')?.input).toBe('')
      expect(resolveSlashInvocation(all, '/deck', { editor: 'pdf' })).toBeNull()
      expect(resolveSlashInvocation(all, '/hidden go')).toBeNull()
      expect(resolveSlashInvocation(all, '/unknown x')).toBeNull()
      expect(resolveSlashInvocation(all, 'text /deck')).toBeNull()
    })
  })
})
