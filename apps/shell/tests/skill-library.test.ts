import { describe, expect, it } from 'vitest'
import {
  countByCategory,
  OSS_CATALOG_PLUGIN_ID,
  slashSuggestions,
} from '@genoffice/agent-core/skills-engine'
import {
  applyLibraryState,
  BUILT_IN_PLUGIN_ID,
  CHAT_EDITOR,
  createSkillLibrary,
  draftProblem,
  personalSkillFromDraft,
  skillLibrary,
  slashSkillInvocation,
  withSlashCommand,
} from '../src/renderer/src/skills/skill-library'

const personal = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  name: `Mine ${id}`,
  description: 'My own skill.',
  scope: 'personal',
  enabled: true,
  createdAt: '2026-12-11T00:00:00.000Z',
  updatedAt: '2026-12-11T00:00:00.000Z',
  promptTemplate: 'Mine: {{input}}',
  ...extra,
})

describe('skill library', () => {
  it('builds the shared registry with the built-in pack and the open-source catalog', () => {
    const ids = skillLibrary.listPlugins().map((p) => p.id)
    expect(ids).toEqual([BUILT_IN_PLUGIN_ID, OSS_CATALOG_PLUGIN_ID])
    const cmds = skillLibrary.list().map((s) => s.slashCommand)
    expect(cmds).toEqual(expect.arrayContaining(['deck', 'pdf-edit', 'summarize']))
  })

  it('applies the disabled list and the personal skills from main', () => {
    const lib = createSkillLibrary()
    applyLibraryState(lib, {
      disabled: ['oss-pdf-editor'],
      personal: [personal('weekly', { slashCommand: 'weekly' }) as never],
    })
    expect(lib.get('oss-pdf-editor')?.enabled).toBe(false)
    expect(lib.findBySlash('pdf-edit')).toBeUndefined()
    expect(lib.findBySlash('weekly')?.scope).toBe('personal')
    // switching it back on re-registers the catalog without the flag
    applyLibraryState(lib, { disabled: [], personal: [] })
    expect(lib.findBySlash('pdf-edit')?.id).toBe('oss-pdf-editor')
  })

  it('counts tabs from the same command-only list the menu shows', () => {
    const lib = createSkillLibrary()
    applyLibraryState(lib, {
      disabled: [],
      personal: [
        personal('no-cmd') as never,
        personal('with-cmd', { slashCommand: 'mine' }) as never,
      ],
    })
    const withCmd = withSlashCommand(lib.getSnapshot())
    const menu = slashSuggestions(withCmd, '/', { editor: CHAT_EDITOR })
    const counts = countByCategory(withCmd, { query: '', editor: CHAT_EDITOR })
    expect(menu?.items).toHaveLength(counts.all)
    expect(counts.personal).toBe(1)
    expect(counts['open-source']).toBe(2)
  })

  it('turns a /command message into the skill and the request', () => {
    const lib = createSkillLibrary()
    const hit = slashSkillInvocation(lib.getSnapshot(), '/summarize the Q3 report')
    expect(hit?.request).toBe('the Q3 report')
    expect(hit?.skill.name).toBe('Summarize')
    expect(hit?.skill.body).toContain('Request: the Q3 report')
    expect(slashSkillInvocation(lib.getSnapshot(), 'no command here')).toBeNull()
    expect(slashSkillInvocation(lib.getSnapshot(), '/deck')?.request).toBe('/deck')
  })

  it('does not run a skill that is switched off', () => {
    const lib = createSkillLibrary(new Set(['summarize']))
    expect(slashSkillInvocation(lib.getSnapshot(), '/summarize x')).toBeNull()
  })

  it('makes a personal skill from the form with an id no one holds', () => {
    const taken = new Set(['weekly-report', 'weekly-report-2'])
    const s = personalSkillFromDraft(
      { name: 'Weekly report', slashCommand: '/Weekly', description: ' d ', promptTemplate: 'p' },
      taken,
    )
    expect(s).toMatchObject({
      id: 'weekly-report-3',
      scope: 'personal',
      slashCommand: 'weekly',
      description: 'd',
    })
    const edited = personalSkillFromDraft(
      { name: 'Renamed', slashCommand: '', description: 'd', promptTemplate: 'p' },
      taken,
      { ...s, tags: ['keep'] },
    )
    expect(edited.id).toBe('weekly-report-3')
    expect(edited.slashCommand).toBeUndefined()
    expect(edited.tags).toEqual(['keep'])
  })
})

describe('personal skill form checks', () => {
  const lib = createSkillLibrary()
  const draft = { name: 'N', slashCommand: '', description: 'D', promptTemplate: 'P' }

  it('needs a name, a description and instructions', () => {
    expect(draftProblem(draft, lib.getSnapshot())).toBeNull()
    expect(draftProblem({ ...draft, promptTemplate: '  ' }, lib.getSnapshot())).toEqual({
      kind: 'incomplete',
    })
  })

  it('refuses a malformed command and one another skill holds', () => {
    expect(draftProblem({ ...draft, slashCommand: 'two words' }, lib.getSnapshot())).toEqual({
      kind: 'badCommand',
    })
    expect(draftProblem({ ...draft, slashCommand: '/deck' }, lib.getSnapshot())).toEqual({
      kind: 'commandTaken',
      cmd: 'deck',
    })
    // the skill being edited keeps its own command
    expect(
      draftProblem({ ...draft, slashCommand: 'deck' }, lib.getSnapshot(), 'oss-pptx-builder'),
    ).toBeNull()
  })
})

describe('slash menu opening', () => {
  it('opens only for a leading command', async () => {
    const { isLeadingToken } = await import('../src/renderer/src/skills/SlashSkillMenu')
    const { parseSlashToken } = await import('@genoffice/agent-core/skills-engine')
    const at = (text: string) => isLeadingToken(text, parseSlashToken(text)!)
    expect(at('/de')).toBe(true)
    expect(at('  /de')).toBe(true)
    expect(at('make a /de')).toBe(false)
  })
})
