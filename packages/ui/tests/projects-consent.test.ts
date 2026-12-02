import { describe, expect, it } from 'vitest'
import { PROJECTS_LABELS } from '../src/strings-projects'

describe('folder consent dialog', () => {
  // the folder's AGENTS.md is followed as standing instructions, so the
  // consent text has to say the folder can steer the AI
  it('names AGENTS.md and the memory file in every language', () => {
    for (const [lang, labels] of Object.entries(PROJECTS_LABELS)) {
      expect(labels.consentDetail, lang).toContain('AGENTS.md')
      expect(labels.consentDetail, lang).toContain('.onyou/memory.md')
    }
  })
})
