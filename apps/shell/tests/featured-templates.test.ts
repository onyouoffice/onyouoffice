import { describe, expect, it } from 'vitest'
import {
  FEATURED_MAX,
  FEATURED_TEMPLATE_IDS,
  featuredTemplates,
} from '../src/renderer/src/TemplatesGallery'
import type { TemplateEntry } from '../src/shared/template'

const entry = (id: string, kind: TemplateEntry['kind'] = 'docx'): TemplateEntry => ({
  id,
  title: id,
  description: '',
  kind,
  lang: 'en',
  category: 'general',
})

describe('featuredTemplates', () => {
  it('shows the picks in pick order, whatever order the gallery lists them in', () => {
    const all = [...FEATURED_TEMPLATE_IDS].reverse().map((id) => entry(id))
    const ids = featuredTemplates([entry('template-other'), ...all]).map((t) => t.id)
    expect(ids).toEqual([...FEATURED_TEMPLATE_IDS, 'template-other'].slice(0, FEATURED_MAX))
  })

  it('tops up from the rest of the gallery when picks are missing', () => {
    const ids = featuredTemplates([
      entry('template-a'),
      entry('template-monthly-budget', 'xlsx'),
      entry('template-b'),
    ]).map((t) => t.id)
    expect(ids).toEqual(['template-monthly-budget', 'template-a', 'template-b'])
  })

  it('narrows to one kind for a category tab, picks first', () => {
    const all = [
      entry('template-a', 'xlsx'),
      entry('template-resume'),
      entry('template-weekly-plan', 'xlsx'),
      entry('template-monthly-budget', 'xlsx'),
      entry('template-pitch-deck', 'pptx'),
    ]
    expect(featuredTemplates(all, 'xlsx').map((t) => t.id)).toEqual([
      'template-monthly-budget',
      'template-weekly-plan',
      'template-a',
    ])
    expect(featuredTemplates(all, 'pptx').map((t) => t.id)).toEqual(['template-pitch-deck'])
  })

  it('is empty for an empty gallery', () => {
    expect(featuredTemplates([])).toEqual([])
  })
})
