import { describe, expect, it } from 'vitest'
import { answerItems, suggestedFormat } from '../src/renderer/src/AnswerFiles'

describe('choose files from a chat answer', () => {
  it.each([
    ['예산 계획', 'xlsx'],
    ['|Team|Cost|\n|---|---|', 'xlsx'],
    ['Meeting minutes', 'docx'],
    ['발표 자료', 'pptx'],
    ['Two slides', 'pptx'],
  ])('suggests one format for %s', (text, want) => {
    expect(suggestedFormat(text)).toBe(want)
  })
  it('sends the same source only to selected editors once each', () => {
    const text = '겨울 모임\n보고서'
    const items = answerItems(text, ['pptx', 'docx', 'pptx'], 'ko')
    expect(items.map((i) => i.kind)).toEqual(['docx', 'pptx'])
    expect(items.every((i) => i.brief.endsWith(text))).toBe(true)
    expect(answerItems(text, [], 'ko')).toEqual([])
  })
  it('keeps all selectable answers under the editor task limit', () => {
    for (const lang of ['ko', 'en'] as const)
      for (const item of answerItems('a'.repeat(7800), ['docx', 'xlsx', 'pptx'], lang))
        expect(item.brief.length).toBeLessThanOrEqual(8000)
  })
})

import { answerSurface, readPicker } from '../src/renderer/src/answer-surface'
import { nextAnswerFrame } from '../src/renderer/src/ask-chat/StreamingAnswer'

describe('answer file surface', () => {
  it('accepts a local picker for this answer only', () => {
    const message = answerSurface('answer', 'md')
    expect(readPicker(message, 'answer')).toMatchObject({ suggested: 'md', limit: 3 })
    expect(readPicker(message, 'other')).toBeNull()
    message.createSurface.catalogId = 'other'
    expect(readPicker(message, 'answer')).toBeNull()
  })
  it.each([
    { component: 'Script' },
    { limit: 4 },
    { formats: ['exe'] },
    { formats: ['md', 'md'] },
    { suggested: 'exe' },
  ])('rejects invalid picker input %o', (over) => {
    const message = answerSurface('answer', 'md')
    Object.assign(message.createSurface.components[0]!, over)
    expect(readPicker(message, 'answer')).toBeNull()
  })
  it('includes web and markdown in explicit selection with the same batch cap', () => {
    expect(suggestedFormat('웹 페이지')).toBe('html')
    expect(suggestedFormat('Markdown')).toBe('md')
    expect(answerItems('source', ['md', 'html'], 'en').map((item) => item.kind)).toEqual([
      'md',
      'html',
    ])
    expect(answerItems('source', ['md', 'html', 'docx', 'xlsx'], 'en')).toEqual([])
  })
})
describe('answer display pacing', () => {
  it('shows small tokens and corrected turns immediately', () => {
    expect(nextAnswerFrame('', '제목')).toBe('제목')
    expect(nextAnswerFrame('old', 'replacement'.repeat(5))).toBe('replacement'.repeat(5))
  })
  it('paces a burst without splitting emoji and catches up within a few frames', () => {
    const target = '가'.repeat(11) + '👩‍💻' + '나'.repeat(8)
    expect(nextAnswerFrame('', target)).toBe('가'.repeat(11) + '👩‍💻')
    let shown = ''
    for (let i = 0; i < 9; i++) shown = nextAnswerFrame(shown, 'x'.repeat(2048))
    expect(shown.length).toBe(2048)
  })
})
