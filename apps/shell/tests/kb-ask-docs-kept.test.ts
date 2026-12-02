import { describe, expect, it } from 'vitest'
import { branchEditedDocuments } from '../src/renderer/src/KbAskPanel'

const q = (id: string, parentId: string | null) => ({
  id,
  parentId,
  role: 'user' as const,
  toolNotes: [],
})
const a = (id: string, parentId: string, touchedDocuments = false) => ({
  id,
  parentId,
  role: 'assistant' as const,
  toolNotes: [],
  touchedDocuments,
})

describe('document changes left by an edit or a version switch', () => {
  const path = [q('q1', null), a('a1', 'q1'), q('q2', 'a1'), a('a2', 'q2', true)]

  it('notes the edits of answers on the branch being left', () => {
    expect(branchEditedDocuments(path, 'a1')).toBe(true)
    expect(branchEditedDocuments(path, null)).toBe(true)
  })

  it('stays quiet when the branch left made no document changes', () => {
    const plain = [q('q1', null), a('a1', 'q1', true), q('q2', 'a1'), a('a2', 'q2')]
    expect(branchEditedDocuments(plain, 'a1')).toBe(false)
    expect(branchEditedDocuments(plain, 'missing')).toBe(false)
  })
})
