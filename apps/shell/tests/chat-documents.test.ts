import { describe, expect, it } from 'vitest'
import {
  addChatDocument,
  autoOpenedTabsToClose,
  documentName,
  planChatReopen,
  renameChatDocument,
  touchChatDocument,
} from '../src/renderer/src/chat-documents'

const none = new Set<string>()

describe("a conversation's remembered documents", () => {
  it('moves a used file to the newest end, once', () => {
    expect(touchChatDocument(['/a', '/b'], '/a')).toEqual(['/b', '/a'])
    expect(touchChatDocument([], '/a')).toEqual(['/a'])
  })

  it('adds a tab the chat made once, without reshuffling', () => {
    expect(addChatDocument(['/a', '/b'], '/a')).toEqual(['/a', '/b'])
    expect(addChatDocument(['/a'], '/b')).toEqual(['/a', '/b'])
  })

  it('follows a rename: the old path is gone, the new one is the newest', () => {
    expect(
      renameChatDocument(['/d/Review test.docx', '/d/b.xlsx'], '/d/Review test.docx', '/d/x.docx'),
    ).toEqual(['/d/b.xlsx', '/d/x.docx'])
    // the new name already remembered (the tab listener saw it first)
    expect(renameChatDocument(['/old', '/new', '/b'], '/old', '/new')).toEqual(['/b', '/new'])
    // a record without the old path still gains the new one
    expect(renameChatDocument(['/b'], '/old', '/new')).toEqual(['/b', '/new'])
  })

  it('names a file by its base name', () => {
    expect(documentName('/d/출시 점검.docx')).toBe('출시 점검.docx')
    expect(documentName('C:\\d\\a.xlsx')).toBe('a.xlsx')
  })
})

describe('reopening a past conversation', () => {
  it('leaves a text-only chat on Home', () => {
    expect(planChatReopen([{ id: 'home' }], 'c1', [], none)).toEqual({
      targets: [],
      others: [],
      missing: [],
    })
  })

  it('shows at most two, most recently used first, and lists the rest', () => {
    const plan = planChatReopen([{ id: 'home' }], 'c1', ['/a', '/b', '/c', '/d'], none)
    expect(plan.targets).toEqual([{ path: '/d' }, { path: '/c' }])
    expect(plan.others).toEqual(['/b', '/a'])
  })

  it('activates a document that is already open instead of opening it again', () => {
    const tabs = [{ id: 'home' }, { id: 't2', filePath: '/b' }]
    expect(planChatReopen(tabs, 'c1', ['/a', '/b'], none).targets).toEqual([
      { path: '/b', tabId: 't2' },
      { path: '/a' },
    ])
  })

  it('names missing files and does not give them a slot', () => {
    const plan = planChatReopen([], 'c1', ['/a', '/b', '/gone'], new Set(['/gone']))
    expect(plan.targets).toEqual([{ path: '/b' }, { path: '/a' }])
    expect(plan.others).toEqual([])
    expect(plan.missing).toEqual(['/gone'])
  })

  it('falls back to the open tab the chat made when no file is remembered yet', () => {
    const tabs = [
      { id: 't1', chat: 'c1' },
      { id: 't2', chat: 'c2' },
    ]
    expect(planChatReopen(tabs, 'c1', [], none).targets).toEqual([{ path: '', tabId: 't1' }])
  })
})

describe('switching to another conversation', () => {
  const tabs = [
    { id: 'home' },
    { id: 't1', filePath: '/a' },
    { id: 't2', filePath: '/b' },
    { id: 't3', filePath: '/c' },
  ]

  it('closes only clean tabs the previous conversation opened by itself', () => {
    // t1 auto-opened and clean, t2 auto-opened with unsaved changes, t3 opened by the user
    expect(autoOpenedTabsToClose(new Set(['t1', 't2']), tabs, new Set(['t2']), none)).toEqual([
      't1',
    ])
  })

  it('keeps a tab the next conversation shows, and skips closed tabs', () => {
    expect(autoOpenedTabsToClose(new Set(['t1', 't2', 't9']), tabs, none, new Set(['/b']))).toEqual(
      ['t1'],
    )
  })
})
