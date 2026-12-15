import { parseExactTextEdit } from '@genoffice/agent-core'
import { Editor } from '@tiptap/core'
import { afterEach, describe, expect, it } from 'vitest'
import { applyExactReplace, parseExactReplace } from '../src/renderer/ai/exact-replace'
import { previewAiBody, resetAiEdits } from '../src/renderer/ai/save-guard'
import { editorExtensions } from '../src/renderer/editor/extensions'

const editors: Editor[] = []
afterEach(() => {
  resetAiEdits()
  for (const editor of editors.splice(0)) editor.destroy()
})

function documentWith(...paragraphs: string[]) {
  const editor = new Editor({
    element: document.createElement('div'),
    extensions: editorExtensions,
    content: {
      type: 'doc',
      content: paragraphs.map((text) => ({
        type: 'docParagraph',
        content: [{ type: 'text', text }],
      })),
    },
  })
  editors.push(editor)
  return editor
}

describe('exact replacements in the Docs chat', () => {
  const request = { find: 'Alpha', replace: 'Beta' }
  it.each([
    'Replace "Alpha" with "Beta"',
    "Please change 'Alpha' to 'Beta'.",
    '“Alpha”를 “Beta”로 바꿔줘',
    '‘Alpha’을 ‘Beta’로 변경해 주세요.',
  ])('accepts only the literal arguments in %s', (instruction) => {
    expect(parseExactReplace(instruction)).toEqual(request)
  })

  it.each([
    'Do not replace "Alpha" with "Beta"',
    'Replace "Alpha" with "Beta" and save',
    'Replace "Alpha" with "Beta"?',
    'Replace "Alpha" with ""',
    'Replace “Alpha" with “Beta”',
    'Replace "Alpha" with "Alpha"',
    '“Alpha”를 “Beta”로 바꾸지 마',
    '‘Alpha’를 ‘Beta’로 바꿔줘. 그리고 저장해줘',
  ])('leaves %s out of the local path', (instruction) => {
    expect(parseExactReplace(instruction)).toBeNull()
  })

  it.each([['Alpha Alpha'], ['Alpha', 'Alpha'], ['alpha'], ['Al', 'pha']])(
    'does not guess with missing or repeated text in %s',
    (...paragraphs) => {
      const editor = documentWith(...paragraphs)
      const before = editor.state.doc
      expect(applyExactReplace(editor, request, before, false, false).changed).toBe(false)
      expect(editor.state.doc).toBe(before)
    },
  )

  it('refuses overlapping occurrences', () => {
    const editor = documentWith('aaa')
    const edit = { find: 'aa', replace: 'b' }
    expect(applyExactReplace(editor, edit, editor.state.doc, false, false).changed).toBe(false)
    expect(editor.state.doc.textContent).toBe('aaa')
  })

  it('does not retarget after a selection, a lock, or another edit', () => {
    const editor = documentWith('Alpha')
    const before = editor.state.doc
    expect(applyExactReplace(editor, request, before, true, false).changed).toBe(false)
    editor.commands.setTextSelection({ from: 1, to: 3 })
    expect(applyExactReplace(editor, request, before, false, false).changed).toBe(false)
    editor.commands.setTextSelection(6)
    editor.commands.insertContent('!')
    expect(applyExactReplace(editor, request, before, false, false).changed).toBe(false)
    expect(editor.state.doc.textContent).toBe('Alpha!')
  })

  it('leaves private text untouched', () => {
    const editor = documentWith('Alpha')
    editor.commands.setTextSelection({ from: 1, to: 6 })
    editor.commands.setRedaction('sample')
    editor.commands.setTextSelection(6)
    const before = editor.state.doc
    expect(applyExactReplace(editor, request, before, false, false).changed).toBe(false)
    expect(editor.state.doc).toBe(before)
  })

  it.each([false, true])(
    'compares the live text and stops after manual typing (track %s)',
    (track) => {
      const editor = documentWith('Report Alpha')
      expect(applyExactReplace(editor, request, editor.state.doc, false, track).changed).toBe(true)
      expect(previewAiBody(editor.state.doc)?.changes).toEqual([
        { location: '', before: 'Report Alpha', after: 'Report Beta' },
      ])
      editor.commands.insertContent('!')
      expect(previewAiBody(editor.state.doc)).toBeNull()
    },
  )

  it.each([false, true])(
    'keeps adjacent paragraphs out of a one-line comparison (track %s)',
    (track) => {
      const editor = documentWith('Team notes', 'Room Alpha', 'Monday 10:00 – 10:30')
      expect(applyExactReplace(editor, request, editor.state.doc, false, track).changed).toBe(true)
      expect(previewAiBody(editor.state.doc)?.changes).toEqual([
        { location: '', before: 'Room Alpha', after: 'Room Beta' },
      ])
    },
  )

  it('does not expose a withheld span adjacent to the change', () => {
    const editor = documentWith('SECRET Alpha')
    editor.commands.setTextSelection({ from: 1, to: 7 })
    editor.commands.setRedaction('private')
    editor.commands.setTextSelection(13)
    expect(applyExactReplace(editor, request, editor.state.doc, false, false).changed).toBe(true)
    const preview = previewAiBody(editor.state.doc)
    expect(preview?.changes[0]?.after).toContain('Beta')
    expect(JSON.stringify(preview)).not.toContain('SECRET')
  })

  it('keeps the replacement reviewable with Track Changes on', () => {
    const editor = documentWith('Alpha')
    expect(applyExactReplace(editor, request, editor.state.doc, false, true).changed).toBe(true)
    const marks = new Set<string>()
    editor.state.doc.descendants((node) => {
      for (const mark of node.marks) marks.add(mark.type.name)
    })
    expect(marks.has('ins')).toBe(true)
    expect(marks.has('del')).toBe(true)
  })

  it('preserves formatting and keeps typing separate from the undo step', () => {
    const editor = documentWith('Alpha')
    editor.commands.selectAll()
    editor.commands.setMark('bold')
    editor.commands.setTextSelection(6)
    editor.commands.insertContent('!')
    const before = editor.state.doc
    expect(applyExactReplace(editor, request, before, false, false).changed).toBe(true)
    expect(editor.state.doc.textContent).toBe('Beta!')
    expect(
      editor.state.doc
        .child(0)
        .child(0)
        .marks.some((m) => m.type.name === 'bold'),
    ).toBe(true)
    editor.commands.undo()
    expect(editor.state.doc.eq(before)).toBe(true)
  })
})

describe('explicit inline formatting', () => {
  it.each([
    ['"Alpha"를 굵게 해 줘.', 'bold'],
    ['Make "Alpha" italic', 'italic'],
    ['Make “Alpha” underlined.', 'underline'],
  ])('styles and undoes just the quoted text in %s', (command, style) => {
    const editor = documentWith('Intro Alpha note')
    const before = editor.state.doc
    const request = parseExactTextEdit(command)!
    expect(request).toEqual({ find: 'Alpha', style })
    expect(applyExactReplace(editor, request, before, false, false).changed).toBe(true)
    const spans = editor.state.doc.child(0)
    expect(spans.childCount).toBe(3)
    expect(spans.child(1).text).toBe('Alpha')
    expect(spans.child(1).marks.map((mark) => mark.type.name)).toContain(style)
    expect(spans.firstChild?.marks).toHaveLength(0)
    expect(spans.lastChild?.marks).toHaveLength(0)
    editor.commands.undo()
    expect(editor.state.doc.eq(before)).toBe(true)
  })
  it.each([
    'Make "Alpha" bold and save',
    '"Alpha"를 굵게 하지 마',
    'Make Alpha italic',
    'Make "Alpha" bold?',
    '"Alpha"를 굵게 해제해 줘',
  ])('leaves ambiguous text to the editor in %s', (command) =>
    expect(parseExactTextEdit(command)).toBeNull(),
  )
  it('keeps repeated words unchanged', () => {
    const editor = documentWith('Alpha Alpha')
    const before = editor.state.doc
    expect(
      applyExactReplace(editor, { find: 'Alpha', style: 'bold' }, before, false, false).changed,
    ).toBe(false)
    expect(editor.state.doc).toBe(before)
  })
})
