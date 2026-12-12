import { describe, expect, it } from 'vitest'
import {
  addChatDocument,
  documentName,
  chatFileLinks,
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

describe('opening a past conversation', () => {
  it('leaves a text-only chat without links', () => {
    expect(chatFileLinks([], none)).toEqual({ others: [], missing: [] })
  })
  it('lists all files without activating or splitting tabs', () => {
    expect(chatFileLinks(['/a', '/b', '/c', '/d'], none)).toEqual({
      others: ['/d', '/c', '/b', '/a'],
      missing: [],
    })
  })
  it('separates missing files from clickable paths', () => {
    expect(chatFileLinks(['/a', '/gone', '/b'], new Set(['/gone']))).toEqual({
      others: ['/b', '/a'],
      missing: ['/gone'],
    })
  })
})
