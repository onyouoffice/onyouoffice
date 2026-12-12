import { describe, expect, it } from 'vitest'

import type { WorkDocument } from '@genoffice/agent-core'

import {
  DIRECT_ROUTE_KINDS,
  DIRECT_ROUTE_MAX_CHARS,
  directRouteTarget,
  flattenEditorLinks,
  type DirectRouteInput,
} from '../src/renderer/src/direct-route'

const doc = (over: Partial<WorkDocument> = {}): WorkDocument => ({
  id: 't1',
  kind: 'sheets',
  title: 'sales.csv',
  position: 'front',
  worker: true,
  ...over,
})

const input = (over: Partial<DirectRouteInput> = {}): DirectRouteInput => ({
  enabled: true,
  column: true,
  provider: 'anthropic',
  text: 'clean up the date formats',
  skills: 0,
  files: 0,
  docs: [doc()],
  sentTo: 't1',
  ...over,
})

describe('directRouteTarget', () => {
  it('sends only to the tab that was in front when Send was pressed', () => {
    // the reader switched workbooks while the documents were being listed
    const switched = [doc({ id: 't2', title: 'budget.xlsx' }), doc({ position: 'background' })]
    expect(directRouteTarget(input({ docs: switched, sentTo: 't1' }))).toBeNull()
    // the front tab unknown at Send: the chat's model decides
    expect(directRouteTarget(input({ sentTo: undefined }))).toBeNull()
    expect(directRouteTarget(input())?.id).toBe('t1')
  })

  it('sends a typed message to the one sheet in front', () => {
    expect(directRouteTarget(input())?.id).toBe('t1')
  })

  it.each([
    'Create a new document from these totals',
    'Make a quarterly report and a presentation',
    'Compare both files',
    'Summarize this in a separate workbook',
    'Prepare a PPTX',
    'Export a PDF',
    '새 문서를 열어줘',
    '새 워드 파일 만들어 줘',
    '보고서와 발표자료를 새로 만들어 줘',
    '이 데이터로 발표 자료 만들어줘',
    '문서 두 개를 비교해 줘',
    '두 파일의 합계를 맞춰 줘',
    '매출 내역을 XLSX로 저장해 줘',
  ])('keeps document work in the chat with only one visible tab: %s', (text) => {
    expect(directRouteTarget(input({ text }))).toBeNull()
  })

  it.each([
    'Create a chart in this workbook',
    'Add a new worksheet',
    '이 통합 문서에 새 시트를 만들어줘',
    '키워드를 생성해 줘',
    '표 두 개를 비교해 줘',
  ])('keeps work inside the current workbook on the direct route: %s', (text) => {
    expect(directRouteTarget(input({ text }))?.id).toBe('t1')
  })

  it('ignores tabs behind the one in front', () => {
    const docs = [
      doc(),
      doc({ id: 't2', title: 'notes.docx', kind: 'docs', position: 'background' }),
    ]
    expect(directRouteTarget(input({ docs }))?.id).toBe('t1')
  })

  it('keeps the chat model when the switch is off or the chat is on Home', () => {
    expect(directRouteTarget(input({ enabled: false }))).toBeNull()
    expect(directRouteTarget(input({ column: false }))).toBeNull()
  })

  it('keeps the chat model for a split: which document is meant is its call', () => {
    const docs = [doc({ position: 'left' }), doc({ id: 't2', position: 'right' })]
    expect(directRouteTarget(input({ docs }))).toBeNull()
  })

  it('keeps the chat model when nothing is open, or only in the background', () => {
    expect(directRouteTarget(input({ docs: [] }))).toBeNull()
    expect(directRouteTarget(input({ docs: [doc({ position: 'background' })] }))).toBeNull()
  })

  it('keeps the chat model for a document whose AI is not on the direct route', () => {
    expect(directRouteTarget(input({ docs: [doc({ kind: 'pdf', title: 'scan.pdf' })] }))).toBeNull()
    expect(directRouteTarget(input({ docs: [doc({ kind: 'markdown' })] }))).toBeNull()
    expect(directRouteTarget(input({ docs: [doc({ worker: false })] }))).toBeNull()
  })

  it('keeps the chat model for attached skills or files', () => {
    expect(directRouteTarget(input({ skills: 1 }))).toBeNull()
    expect(directRouteTarget(input({ files: 1 }))).toBeNull()
  })

  it('keeps the chat model for Onyou AI and when no provider is set', () => {
    expect(directRouteTarget(input({ provider: 'onyou' }))).toBeNull()
    expect(directRouteTarget(input({ provider: undefined }))).toBeNull()
  })

  it('keeps the chat model when the message names another open document', () => {
    const notes = doc({ id: 't2', title: 'Q4-notes.md', kind: 'markdown', position: 'background' })
    const docs = [doc(), notes]
    expect(
      directRouteTarget(input({ docs, text: 'compare with the target in q4-notes.md' })),
    ).toBeNull()
    expect(
      directRouteTarget(input({ docs, text: 'use the figure from the q4-notes tab' })),
    ).toBeNull()
    // a word that only contains the name is not a mention
    expect(directRouteTarget(input({ docs, text: 'add a column named q4-notesheet' }))?.id).toBe(
      't1',
    )
    expect(directRouteTarget(input({ docs, text: 'summarize revenue by region' }))?.id).toBe('t1')
  })

  it('does not take a shared name for a mention of the other document', () => {
    const docs = [doc(), doc({ id: 't2', title: 'sales.xlsx', position: 'background' })]
    expect(directRouteTarget(input({ docs, text: 'total the sales column' }))?.id).toBe('t1')
    expect(directRouteTarget(input({ docs, text: 'copy this into sales.xlsx' }))).toBeNull()
    const twins = [doc(), doc({ id: 't2', position: 'background' })]
    expect(directRouteTarget(input({ docs: twins, text: 'fix sales.csv dates' }))?.id).toBe('t1')
  })

  it('keeps the chat model for an empty message or one main would cut', () => {
    expect(directRouteTarget(input({ text: '   ' }))).toBeNull()
    expect(directRouteTarget(input({ text: 'x'.repeat(DIRECT_ROUTE_MAX_CHARS) }))?.id).toBe('t1')
    expect(directRouteTarget(input({ text: 'x'.repeat(DIRECT_ROUTE_MAX_CHARS + 1) }))).toBeNull()
  })
})

describe.each([
  { kind: 'docs' as const, title: 'report.docx' },
  { kind: 'slides' as const, title: 'pitch.pptx' },
])('directRouteTarget for $kind', ({ kind, title }) => {
  const front = (over: Partial<WorkDocument> = {}) => doc({ kind, title, ...over })

  it('is on the direct route', () => {
    expect(DIRECT_ROUTE_KINDS.has(kind)).toBe(true)
  })

  it('distinguishes a new file from new content in the current file', () => {
    const docs = [front()]
    const edit = kind === 'docs' ? '이 문서에 새 표를 만들어줘' : 'Create a new slide in this deck'
    expect(directRouteTarget(input({ docs, text: edit }))?.id).toBe('t1')
    expect(directRouteTarget(input({ docs, text: 'Create a workbook' }))).toBeNull()
    expect(directRouteTarget(input({ docs, text: '새 스프레드시트 만들어줘' }))).toBeNull()
  })

  it('sends a typed message to the one document in front', () => {
    expect(directRouteTarget(input({ docs: [front()] }))?.id).toBe('t1')
    // a tab behind it does not count
    const behind = doc({ id: 't2', title: 'other.xlsx', position: 'background' })
    expect(directRouteTarget(input({ docs: [front(), behind] }))?.id).toBe('t1')
  })

  it('needs a worker tab in front, and the one Send was pressed on', () => {
    expect(directRouteTarget(input({ docs: [front({ worker: false })] }))).toBeNull()
    expect(directRouteTarget(input({ docs: [front({ position: 'background' })] }))).toBeNull()
    expect(directRouteTarget(input({ docs: [front()], sentTo: 't9' }))).toBeNull()
  })

  it('keeps the chat model for a split or two documents beside the chat', () => {
    const split = [front({ position: 'left' }), doc({ id: 't2', position: 'right' })]
    expect(directRouteTarget(input({ docs: split }))).toBeNull()
    const twin = [front({ position: 'left' }), front({ id: 't2', position: 'right' })]
    expect(directRouteTarget(input({ docs: twin }))).toBeNull()
  })

  it('keeps the chat model for Onyou AI, attached files or attached skills', () => {
    expect(directRouteTarget(input({ docs: [front()], provider: 'onyou' }))).toBeNull()
    expect(directRouteTarget(input({ docs: [front()], files: 1 }))).toBeNull()
    expect(directRouteTarget(input({ docs: [front()], skills: 2 }))).toBeNull()
  })

  it('keeps the chat model when the message names another open document', () => {
    const other = doc({ id: 't2', title: 'budget.xlsx', position: 'background' })
    expect(
      directRouteTarget(input({ docs: [front(), other], text: 'use the totals in budget.xlsx' })),
    ).toBeNull()
  })
})

describe('flattenEditorLinks', () => {
  it('turns an editor nav link into its label', () => {
    expect(
      flattenEditorLinks('See [L1:M6](sheetnav://L1:M6) and [B2:B19](sheetnav://B2:B19).'),
    ).toBe('See L1:M6 and B2:B19.')
    expect(flattenEditorLinks('In [the intro](docnav://block/3).')).toBe('In the intro.')
  })

  it('follows one level of parentheses in the address', () => {
    expect(flattenEditorLinks('[Data (2)!B2](sheetnav://Data%20(2)!B2) is empty')).toBe(
      'Data (2)!B2 is empty',
    )
  })

  it('flattens the docs and slides nav links too', () => {
    expect(
      flattenEditorLinks('See [the intro](docnav://block/3) and [Goals](docnav://block/12).'),
    ).toBe('See the intro and Goals.')
    expect(flattenEditorLinks('On [slide 4](slidenav://slide/4), the title.')).toBe(
      'On slide 4, the title.',
    )
    const mixed =
      'Edited [the intro](docnav://block/0); saved [notes.docx](filenav:///tmp/notes.docx).'
    expect(flattenEditorLinks(mixed)).toBe(
      'Edited the intro; saved [notes.docx](filenav:///tmp/notes.docx).',
    )
  })

  it('keeps file links, which the chat can open', () => {
    const text = 'Saved as [report.xlsx](filenav:///tmp/report.xlsx).'
    expect(flattenEditorLinks(text)).toBe(text)
  })

  it('leaves other markdown alone', () => {
    const text = '**Dates:** all 18 use `yyyy-mm-dd`. [Docs](https://example.com)'
    expect(flattenEditorLinks(text)).toBe(text)
  })
})
