import { describe, expect, it } from 'vitest'

import {
  AUTO_TITLE_MAX,
  autoThreadTitle,
  cleanThreadTitle,
  threadLabel,
} from '../src/renderer/src/ask-thread-title'

describe('automatic conversation names', () => {
  it('keeps a short question as it is, on one line', () => {
    expect(autoThreadTitle('What  is\nthe budget?')).toBe('What is the budget?')
  })

  it('takes the first sentence of a long request', () => {
    expect(
      autoThreadTitle(
        'Plan a three-day trip to Busan. We are four people and want to see the coast and markets.',
      ),
    ).toBe('Plan a three-day trip to Busan')
  })

  it('does not end a sentence at an abbreviation', () => {
    const title = autoThreadTitle(
      'Compare U.S. and EU rules on data retention for cloud backups please',
    )
    expect(title.startsWith('Compare U.S. and EU rules')).toBe(true)
    expect(autoThreadTitle('Use e.g. the Busan plan. Then add hotels.')).toBe(
      'Use e.g. the Busan plan',
    )
    expect(
      autoThreadTitle('东京三日游怎么安排？我们四个人，想看海和市场，还要吃好吃的东西。'),
    ).toBe('东京三日游怎么安排？')
  })

  it('cuts a long sentence at a word boundary', () => {
    const title = autoThreadTitle(
      'please write a detailed comparison of the quarterly results across every regional office',
    )
    expect(title.length).toBeLessThanOrEqual(AUTO_TITLE_MAX)
    expect(title.endsWith('…')).toBe(true)
    expect(title).not.toMatch(/\s…$/)
  })

  it('cuts text without spaces at the limit', () => {
    expect(autoThreadTitle('预'.repeat(200))).toHaveLength(AUTO_TITLE_MAX)
  })

  it('drops markdown marks and is empty for nothing', () => {
    expect(autoThreadTitle('**Summarize** `report.docx`')).toBe('Summarize report.docx')
    expect(autoThreadTitle('   ')).toBe('')
    expect(autoThreadTitle(undefined)).toBe('')
  })
})

describe('the label a chip shows', () => {
  it('prefers the typed name', () => {
    expect(threadLabel(' Trip ', 'where should we go')).toBe('Trip')
    expect(threadLabel(undefined, 'where should we go')).toBe('where should we go')
  })

  it('cleans what a rename commits', () => {
    expect(cleanThreadTitle('  a\n b ')).toBe('a b')
    expect(cleanThreadTitle('x'.repeat(300))).toHaveLength(120)
  })
})

it('shortens a Korean resume request and respects manual labels', () => {
  const request = '삼성에 지원할 이력서 만들고 싶은데'
  expect(threadLabel(undefined, request)).toBe('삼성 지원용 이력서')
  expect(threadLabel('My label', request)).toBe('My label')
})
