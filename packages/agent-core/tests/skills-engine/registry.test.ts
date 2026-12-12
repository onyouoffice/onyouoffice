import { describe, expect, it, vi } from 'vitest'

import { createOssCatalogPlugin } from '../../src/skills-engine/oss-catalog'
import {
  PERSONAL_PLUGIN_ID,
  SkillRegistry,
  SkillRegistryError,
} from '../../src/skills-engine/registry'
import type { SkillDefinition, SkillPlugin } from '../../src/skills-engine/types'

const skill = (id: string, over: Partial<SkillDefinition> = {}): SkillDefinition => ({
  id,
  name: id,
  description: `${id} skill`,
  scope: 'built-in',
  promptTemplate: 'p',
  ...over,
})

const builtIns = (): SkillPlugin => ({
  id: 'onyou-built-in',
  version: '1.0.0',
  scope: 'built-in',
  skills: [
    skill('summarize', { slashCommand: 'summary', targetEditors: ['docs', 'chat'] }),
    skill('translate', { slashCommand: 'translate' }),
  ],
})

describe('SkillRegistry', () => {
  it('lists plugin and personal skills in scope order', () => {
    const reg = new SkillRegistry()
    reg.setPersonalSkills([skill('my-notes', { scope: 'personal' })])
    reg.registerPlugin(createOssCatalogPlugin())
    reg.registerPlugin(builtIns())
    expect(reg.list().map((s) => [s.scope, s.id])).toEqual([
      ['built-in', 'summarize'],
      ['built-in', 'translate'],
      ['open-source', 'oss-pptx-builder'],
      ['open-source', 'oss-pdf-editor'],
      ['personal', 'my-notes'],
    ])
    expect(reg.get('my-notes')?.pluginId).toBe(PERSONAL_PLUGIN_ID)
    expect(reg.get('oss-pdf-editor')?.pluginVersion).toBe('1.0.0')
  })

  it('filters by scope, editor and enabled state', () => {
    const reg = new SkillRegistry([builtIns(), createOssCatalogPlugin()])
    reg.setPersonalSkills([skill('off', { scope: 'personal', enabled: false })])
    expect(reg.list({ editor: 'slides' }).map((s) => s.id)).toEqual([
      'translate',
      'oss-pptx-builder',
    ])
    expect(reg.list({ scope: 'open-source', editor: 'pdf' }).map((s) => s.id)).toEqual([
      'oss-pdf-editor',
    ])
    expect(reg.list({ scope: 'personal' })).toEqual([])
    expect(reg.list({ scope: 'personal', includeDisabled: true }).map((s) => s.id)).toEqual(['off'])
  })

  it('rejects invalid plugins and collisions between plugins', () => {
    const reg = new SkillRegistry([builtIns()])
    expect(() =>
      reg.registerPlugin({ id: 'Bad Id', version: '1', scope: 'built-in', skills: [] }),
    ).toThrow(SkillRegistryError)
    expect(() => reg.registerPlugin(builtIns())).toThrow(/already registered/)
    expect(() =>
      reg.registerPlugin({
        id: 'other',
        version: '1',
        scope: 'built-in',
        skills: [skill('summarize')],
      }),
    ).toThrow(/Skill id "summarize"/)
    expect(() =>
      reg.registerPlugin({
        id: 'other',
        version: '1',
        scope: 'built-in',
        skills: [skill('other-summary', { slashCommand: 'summary' })],
      }),
    ).toThrow(/\/summary/)
    expect(() =>
      reg.registerPlugin({ id: 'personal', version: '1', scope: 'personal', skills: [] }),
    ).toThrow(/reserved/)
    expect(reg.listPlugins().map((p) => p.id)).toEqual(['onyou-built-in'])
  })

  it('never lets a personal skill shadow a plugin skill', () => {
    const reg = new SkillRegistry([builtIns()])
    reg.setPersonalSkills([
      skill('summarize', { scope: 'personal', name: 'Mine' }),
      skill('my-summary', { scope: 'personal', slashCommand: 'summary' }),
      skill('mine-free', { scope: 'personal', slashCommand: 'mine' }),
    ])
    expect(reg.get('summarize')?.pluginId).toBe('onyou-built-in')
    expect(reg.findBySlash('/summary')?.id).toBe('summarize')
    expect(reg.get('my-summary')?.slashCommand).toBeUndefined()
    expect(reg.findBySlash('mine')?.id).toBe('mine-free')
    expect(reg.conflicts()).toEqual([
      { skillId: 'summarize', kind: 'id-taken', heldBy: 'onyou-built-in' },
      {
        skillId: 'my-summary',
        kind: 'slash-taken',
        heldBy: 'onyou-built-in',
        slashCommand: 'summary',
      },
    ])
  })

  it('a plugin registered later takes the id back from a personal skill', () => {
    const reg = new SkillRegistry()
    reg.setPersonalSkills([skill('summarize', { scope: 'personal' })])
    expect(reg.get('summarize')?.scope).toBe('personal')
    reg.registerPlugin(builtIns())
    expect(reg.get('summarize')?.scope).toBe('built-in')
    reg.unregisterPlugin('onyou-built-in')
    expect(reg.get('summarize')?.scope).toBe('personal')
  })

  it('forces personal scope, skips invalid entries and reports them', () => {
    const reg = new SkillRegistry()
    const { rejected } = reg.setPersonalSkills([
      skill('claims-built-in', { scope: 'built-in' }),
      { id: '../evil', name: 'x', description: 'y', promptTemplate: '' },
      skill('claims-built-in'),
    ])
    expect(reg.list().map((s) => [s.id, s.scope])).toEqual([['claims-built-in', 'personal']])
    expect(rejected.map((r) => r.index)).toEqual([1, 2])
  })

  it('does not resolve disabled skills by slash command', () => {
    const reg = new SkillRegistry()
    reg.setPersonalSkills([
      skill('quiet', { scope: 'personal', slashCommand: 'quiet', enabled: false }),
    ])
    expect(reg.findBySlash('quiet')).toBeUndefined()
    expect(reg.get('quiet')).toBeDefined()
  })

  it('notifies subscribers and keeps the snapshot stable between changes', () => {
    const reg = new SkillRegistry()
    const listener = vi.fn()
    const off = reg.subscribe(listener)
    const first = reg.getSnapshot()
    expect(reg.getSnapshot()).toBe(first)
    reg.registerPlugin(builtIns())
    expect(listener).toHaveBeenCalledTimes(1)
    expect(reg.getSnapshot()).not.toBe(first)
    off()
    reg.unregisterPlugin('onyou-built-in')
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('returns copies, so callers cannot mutate a registered plugin', () => {
    const plugin = builtIns()
    const reg = new SkillRegistry([plugin])
    plugin.skills[0]!.name = 'changed'
    expect(reg.get('summarize')?.name).toBe('summarize')
  })
})
