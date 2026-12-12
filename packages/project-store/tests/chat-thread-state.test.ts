import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { MAX_CHAT_TITLE_CHARS, ProjectStore } from '../src/store'

describe('branching messages and thread state', () => {
  let tmpDir: string
  let store: ProjectStore

  beforeEach(() => {
    tmpDir = mkdtempSync(join(tmpdir(), 'project-store-thread-state-'))
    store = new ProjectStore(tmpDir)
    store.ensureDefaultProject()
  })

  afterEach(() => {
    rmSync(tmpDir, { recursive: true, force: true })
  })

  it('keeps message ids and parents, and drops unsafe ones', () => {
    store.appendChatMessage('default', 'c', { role: 'user', text: 'q', id: 'u1', parentId: null })
    store.appendChatMessage('default', 'c', {
      role: 'assistant',
      text: 'a',
      id: 'a1',
      parentId: 'u1',
    })
    store.appendChatMessage('default', 'c', {
      role: 'user',
      text: 'bad',
      id: '../x',
      parentId: 'has space',
    })
    const [q, a, bad] = store.loadChat('default', 'c')
    expect(q).toMatchObject({ id: 'u1', parentId: null })
    expect(a).toMatchObject({ id: 'a1', parentId: 'u1' })
    expect(bad).not.toHaveProperty('id')
    expect(bad).not.toHaveProperty('parentId')
  })

  it('replaces a greeting with the first task without overwriting a manual name', () => {
    store.appendChatMessage('default', 'c', { role: 'user', text: '안녕' })
    store.appendChatMessage('default', 'c', { role: 'assistant', text: 'Hello' })
    expect(store.listChats('default')[0]?.firstQuestion).toBe('안녕')
    store.appendChatMessage('default', 'c', { role: 'user', text: 'Hello there!' })
    store.appendChatMessage('default', 'c', { role: 'user', text: 'Create a monthly budget' })
    store.setChatState('default', 'c', { title: 'Personal' })
    store.appendChatMessage('default', 'c', { role: 'user', text: 'Now add a chart' })
    expect(store.listChats('default')[0]).toMatchObject({
      firstQuestion: 'Create a monthly budget',
      title: 'Personal',
    })
  })

  it('stores a title and a leaf, lists the title, and clears them with null', () => {
    store.appendChatMessage('default', 'c', { role: 'user', text: 'first question' })
    store.appendChatMessage('default', 'c', { role: 'assistant', text: 'answer' })
    expect(store.getChatState('default', 'c')).toEqual({})
    store.setChatState('default', 'c', { title: '  Trip\nplan  ', leafId: 'a1' })
    expect(store.getChatState('default', 'c')).toEqual({ title: 'Trip plan', leafId: 'a1' })
    expect(store.listChats('default')[0]).toMatchObject({
      chatId: 'c',
      title: 'Trip plan',
      firstQuestion: 'first question',
    })
    store.setChatState('default', 'c', { title: 'x'.repeat(500) })
    expect(store.getChatState('default', 'c').title).toHaveLength(MAX_CHAT_TITLE_CHARS)
    store.setChatState('default', 'c', { title: null, leafId: null })
    expect(store.getChatState('default', 'c')).toEqual({})
    expect(existsSync(join(tmpDir, 'default', 'chats', 'c.state.json'))).toBe(false)
  })

  it('remembers the documents a conversation opened, absolute and once each', () => {
    store.appendChatMessage('default', 'c', { role: 'user', text: 'q' })
    store.setChatState('default', 'c', {
      documents: ['/docs/a.docx', 'relative.xlsx', '/docs/a.docx', '/docs/b.xlsx'],
    })
    expect(store.getChatState('default', 'c')).toEqual({
      documents: ['/docs/a.docx', '/docs/b.xlsx'],
    })
    store.setChatState('default', 'c', { title: 'Named' })
    expect(store.getChatState('default', 'c').documents).toEqual(['/docs/a.docx', '/docs/b.xlsx'])
    store.setChatState('default', 'c', { documents: null, title: null })
    expect(store.getChatState('default', 'c')).toEqual({})
  })

  it('does not list the state file as a conversation', () => {
    store.appendChatMessage('default', 'c', { role: 'user', text: 'q' })
    store.appendChatMessage('default', 'c', { role: 'assistant', text: 'a' })
    store.setChatState('default', 'c', { title: 'Named' })
    expect(store.listChats('default').map((chat) => chat.chatId)).toEqual(['c'])
  })

  it('deletes the state with the conversation', () => {
    store.appendChatMessage('default', 'c', { role: 'user', text: 'q' })
    store.appendChatMessage('default', 'c', { role: 'assistant', text: 'a' })
    store.setChatState('default', 'c', { title: 'Named' })
    store.deleteChat('default', 'c')
    expect(store.getChatState('default', 'c')).toEqual({})
  })

  it('moves the state when a conversation is rebound to a new id', () => {
    store.appendChatMessage('default', 'tmp', { role: 'user', text: 'q' })
    store.appendChatMessage('default', 'tmp', { role: 'assistant', text: 'a' })
    store.setChatState('default', 'tmp', { title: 'Named' })
    store.rebindChat('default', 'tmp', 'final')
    expect(store.getChatState('default', 'final')).toEqual({ title: 'Named' })
    expect(store.getChatState('default', 'tmp')).toEqual({})
  })

  it('rejects a traversal chat id', () => {
    expect(() => store.setChatState('default', '../x', { title: 't' })).toThrow()
  })
})
