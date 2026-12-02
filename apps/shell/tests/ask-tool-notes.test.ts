import { describe, expect, it } from 'vitest'

import type { AgentToolCall } from '@genoffice/agent-core'

import {
  appendToolNote,
  openDocumentTitle,
  toolNoteDetail,
  toolNoteKind,
  type ToolNote,
} from '../src/renderer/src/ask-tool-notes'

function call(name: string, input: Record<string, unknown>): AgentToolCall {
  return { id: `c-${name}`, name, input }
}

const note = (over: Partial<ToolNote> = {}): ToolNote => ({
  label: 'Building a file',
  kind: 'cli',
  count: 1,
  ...over,
})

describe('toolNoteDetail', () => {
  it('names the CLI command and its --out file', () => {
    const detail = toolNoteDetail(
      call('run_genoffice', {
        args: ['slides', 'create', 'spec.json', '--out', '/out/brief.pptx'],
      }),
    )
    expect(detail).toBe('slides create · brief.pptx')
  })

  it('falls back to the file argument of an in-place edit', () => {
    const detail = toolNoteDetail(
      call('run_genoffice', { args: ['docs', 'apply', '/out/report.docx', 'ops.json'] }),
    )
    expect(detail).toBe('docs apply · report.docx')
  })

  it('marks a --help probe and a guide load', () => {
    expect(toolNoteDetail(call('run_genoffice', { args: ['sheet', 'read', '--help'] }))).toBe(
      'sheet read · --help',
    )
    expect(toolNoteDetail(call('load_guide', { domain: 'slides' }))).toBe('guide slides')
  })

  it('resolves a knowledge-base read to the file name', () => {
    const files = ['/kb/a/lease.docx', '/kb/b/notes.md']
    expect(toolNoteDetail(call('read_knowledge_file', { index: 1 }), (i) => files[i])).toBe(
      'notes.md',
    )
    expect(toolNoteDetail(call('read_knowledge_file', { index: '0' }), (i) => files[i])).toBe(
      'lease.docx',
    )
    expect(
      toolNoteDetail(call('read_knowledge_file', { index: 7 }), (i) => files[i]),
    ).toBeUndefined()
  })

  it('lists the documents an open_documents call opens', () => {
    const open = call('open_documents', {
      documents: [
        { kind: 'docx', title: 'Trip plan', brief: 'a plan' },
        { kind: 'xlsx', title: 'Trip budget', brief: 'a budget' },
      ],
      split: true,
    })
    expect(toolNoteKind(open)).toBe('open')
    expect(toolNoteDetail(open)).toBe('Trip plan.docx · Trip budget.xlsx')
    expect(toolNoteDetail(call('open_documents', { documents: [] }))).toBeUndefined()
  })

  it('leaves a search without detail', () => {
    expect(toolNoteDetail(call('search_knowledge_base', { query: 'rent' }))).toBeUndefined()
  })
})

describe('the open-documents work tools', () => {
  it('labels ask_document_ai as work, by the positions it targets', () => {
    const ask = call('ask_document_ai', {
      tasks: [
        { document: 'left', instruction: 'a' },
        { document: 'right', instruction: 'b' },
      ],
    })
    expect(toolNoteKind(ask)).toBe('work')
    expect(toolNoteDetail(ask)).toBe('left · right')
    expect(toolNoteDetail(call('ask_document_ai', {}))).toBeUndefined()
  })

  it('reads and lists are reads; a read names its target', () => {
    expect(toolNoteKind(call('read_open_document', { document: 'right' }))).toBe('read')
    expect(toolNoteDetail(call('read_open_document', { document: 'right' }))).toBe('right')
    expect(toolNoteKind(call('list_open_documents', {}))).toBe('read')
  })
  it('a project search is a search; a project read names its file', () => {
    expect(toolNoteKind(call('search_project', { query: 'rent' }))).toBe('search')
    expect(toolNoteDetail(call('search_project', { query: 'rent' }))).toBeUndefined()
    const read = call('read_project_file', { path: 'notes/brief.md', offset: 0 })
    expect(toolNoteKind(read)).toBe('read')
    expect(toolNoteDetail(read)).toBe('brief.md')
    expect(toolNoteKind(call('list_project_files', { query: '' }))).toBe('read')
  })

  it('a rename is its own chip, naming the target and the new name', () => {
    const rename = call('rename_open_document', { document: 'left', name: 'Q3 report' })
    expect(toolNoteKind(rename)).toBe('rename')
    expect(toolNoteDetail(rename)).toBe('left → Q3 report')
    expect(toolNoteDetail(call('rename_open_document', {}))).toBeUndefined()
  })
})

describe('appendToolNote', () => {
  it('folds consecutive calls on the same target into a count', () => {
    let notes: ToolNote[] = []
    notes = appendToolNote(notes, note({ detail: 'slides apply · deck.pptx' }))
    notes = appendToolNote(notes, note({ detail: 'slides apply · deck.pptx' }))
    notes = appendToolNote(notes, note({ detail: 'slides apply · deck.pptx' }))
    expect(notes).toHaveLength(1)
    expect(notes[0]!.count).toBe(3)
  })

  it('keeps a different target or kind as its own chip', () => {
    let notes: ToolNote[] = []
    notes = appendToolNote(notes, note({ detail: 'slides create · deck.pptx' }))
    notes = appendToolNote(notes, note({ detail: 'slides apply · deck.pptx' }))
    notes = appendToolNote(
      notes,
      note({ kind: 'read', label: 'Reading a file', detail: 'deck.pptx' }),
    )
    notes = appendToolNote(notes, note({ detail: 'slides apply · deck.pptx' }))
    expect(notes.map((n) => [n.detail, n.count])).toEqual([
      ['slides create · deck.pptx', 1],
      ['slides apply · deck.pptx', 1],
      ['deck.pptx', 1],
      ['slides apply · deck.pptx', 1],
    ])
  })
})

describe('open documents in the chips', () => {
  const docs = [
    { id: 't1', title: '팀 주간 회의 안건.xlsx', position: 'left' },
    { id: 't2', title: 'Notes.docx', position: 'background' },
    { id: 't3', title: 'Plan.docx', position: 'background' },
  ]
  const title = (ref: string) => openDocumentTitle(docs, ref)

  it('names a document by its title, never by its tab id', () => {
    expect(
      toolNoteDetail(call('read_open_document', { document: 't1' }), undefined, undefined, title),
    ).toBe('팀 주간 회의 안건.xlsx')
    expect(
      toolNoteDetail(
        call('ask_document_ai', { tasks: [{ document: 't1', instruction: 'fill it in' }] }),
        undefined,
        undefined,
        title,
      ),
    ).toBe('팀 주간 회의 안건.xlsx')
    expect(
      toolNoteDetail(call('read_open_document', { document: 't9' }), undefined, undefined, title),
    ).toBeUndefined()
    expect(toolNoteDetail(call('read_open_document', { document: 't4' }))).toBeUndefined()
  })

  it('resolves a position only one document holds', () => {
    expect(title('left')).toBe('팀 주간 회의 안건.xlsx')
    expect(title('background')).toBeUndefined()
    expect(
      toolNoteDetail(
        call('read_open_document', { document: 'background' }),
        undefined,
        undefined,
        title,
      ),
    ).toBe('background')
  })
})
