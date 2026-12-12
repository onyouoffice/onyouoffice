import { createOssCatalogPlugin, type SkillPlugin } from '@genoffice/agent-core/skills-engine'

/**
 * The built-in skill pack. Shared so the main process knows every bundled id
 * (an imported personal skill must never take one of them).
 */
export const BUILT_IN_PLUGIN_ID = 'onyou-built-in'

/** a small general-purpose pack that ships with the app */
export function createBuiltInPlugin(): SkillPlugin {
  return {
    id: BUILT_IN_PLUGIN_ID,
    version: '1.0.0',
    name: 'Built-in skills',
    scope: 'built-in',
    skills: [
      {
        id: 'summarize',
        name: 'Summarize',
        description: 'A short summary of a document or text: the key points first, then details.',
        scope: 'built-in',
        slashCommand: 'summarize',
        tags: ['summary', 'tldr', 'brief'],
        promptTemplate: [
          'Summarize the material the user points to (an open document, an attached file or the text below).',
          'Start with three to five key points, then add the details that matter. Keep names, numbers and dates exact.',
          '',
          'Request: {{input}}',
        ].join('\n'),
      },
      {
        id: 'translate',
        name: 'Translate',
        description: 'Translates text or a document while keeping its structure and formatting.',
        scope: 'built-in',
        slashCommand: 'translate',
        tags: ['language', 'translation'],
        promptTemplate: [
          'Translate the material the user points to. If no target language is given, ask for it.',
          'Keep headings, lists, tables and formatting as they are; do not translate names, code or file paths.',
          '',
          'Request: {{input}}',
        ].join('\n'),
      },
      {
        id: 'proofread',
        name: 'Proofread',
        description:
          'Fixes spelling, grammar and punctuation without changing the meaning or tone.',
        scope: 'built-in',
        slashCommand: 'proofread',
        tags: ['grammar', 'spelling', 'edit'],
        promptTemplate: [
          'Proofread the material the user points to. Fix spelling, grammar and punctuation only;',
          'keep the meaning, tone and wording otherwise. List the changes you made at the end.',
          '',
          'Request: {{input}}',
        ].join('\n'),
      },
    ],
  }
}

/** ids of every skill that ships with the app (built-in and open-source) */
export function bundledSkillIds(): Set<string> {
  return new Set(
    [createBuiltInPlugin(), createOssCatalogPlugin()].flatMap((p) => p.skills.map((s) => s.id)),
  )
}
