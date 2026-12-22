import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import { Editor } from '@tiptap/core'
import { closeHistory } from '@tiptap/pm/history'
import { parseDocx, readSections, type NoteInfo } from '@genoffice/docx-engine'
import { buildDocx } from '../../../packages/docx-engine/tests/helpers/build-docx'
import { editorExtensions } from '../src/renderer/editor/extensions'
import { blocksToPmDoc, pmDocOptions } from '../src/renderer/editor/convert'
import { attachNoteUndoSync, rememberNotes } from '../src/renderer/editor/note-undo-sync'
import { noteDocumentSwapped, save, type FileActionContext } from '../src/renderer/file-actions'
import { EMPTY_HF_VARIANTS } from '../src/renderer/doc-state'
import { deleteNote, submitNote, type ReviewContext } from '../src/renderer/review-actions'

;(globalThis as { CSS?: unknown }).CSS ??= { escape: (s: string) => s }

const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
type Kind = 'footnote' | 'endnote'

const cleanups: Array<() => unknown> = []
afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) await cleanup()
})

const text = (value: string) => `<w:r><w:t xml:space="preserve">${value}</w:t></w:r>`
/** the content a note must come back with: formatting, and a link of the notes part */
const LINKED =
  `${text(' Deleted ')}<w:hyperlink r:id="rId1"><w:r><w:rPr><w:b/></w:rPr><w:t>linked</w:t></w:r>` +
  '</w:hyperlink>'

async function open(kind: Kind) {
  const mark = (id: number) => `<w:r><w:${kind}Reference w:id="${id}"/></w:r>`
  const note = (id: number, body: string) =>
    `<w:${kind} w:id="${id}"><w:p><w:r><w:${kind}Ref/></w:r>${body}</w:p></w:${kind}>`
  const type = `application/vnd.openxmlformats-officedocument.wordprocessingml.${kind}s+xml`
  const bytes = await buildDocx({
    bodyXml: `<w:p>${text('alpha')}${mark(1)}</w:p><w:p>${text('beta')}${mark(2)}</w:p>`,
    extraRels: `<Relationship Id="rId60" Type="${REL}/${kind}s" Target="${kind}s.xml"/>`,
    extraParts: [
      {
        path: `word/${kind}s.xml`,
        contentType: type,
        xml:
          `<w:${kind}s xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="${REL}">` +
          `${note(1, text(' Kept'))}${note(2, LINKED)}</w:${kind}s>`,
      },
      {
        path: `word/_rels/${kind}s.xml.rels`,
        contentType: '',
        xml:
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          `<Relationship Id="rId1" Type="${REL}/hyperlink" Target="https://example.com/n" TargetMode="External"/></Relationships>`,
      },
    ],
  })
  noteDocumentSwapped()
  const parsed = await parseDocx(bytes)
  const dir = await mkdtemp(join(tmpdir(), 'genoffice-note-undo-'))
  const path = join(dir, 'fixture.docx')
  await writeFile(path, bytes)
  const editor = new Editor({
    element: document.createElement('div'),
    extensions: editorExtensions,
    editorProps: { handleScrollToSelection: () => true },
    content: blocksToPmDoc(parsed.blocks, readSections(parsed), pmDocOptions(parsed)),
  })
  cleanups.push(
    () => editor.destroy(),
    () => rm(dir, { recursive: true, force: true }),
  )
  const state = {
    editor,
    doc: { parsed, filePath: path, fileName: 'fixture.docx', hash: 'fixture' },
    dirtyRef: { current: false },
    saveInFlightRef: { current: false },
    saveIncompleteRef: { current: false },
    inkAnnotations: [],
    sections: readSections(parsed),
    sectionsDirty: [],
    pgNumDirtySections: [],
    hfVariants: EMPTY_HF_VARIANTS,
    hfVariantsDirty: [],
    sectionHfEdits: {},
    hfLinks: {},
    styleUpserts: {},
    pendingNumbering: { newDefs: [], restartNums: [] },
    notesDirty: false,
    footnotes: parsed.footnotes,
    endnotes: parsed.endnotes,
    notePrompt: { kind } as unknown,
  }
  const remember = () => rememberNotes({ footnote: state.footnotes, endnote: state.endnotes })
  const setList =
    (name: 'footnotes' | 'endnotes') =>
    (value: NoteInfo[] | ((list: NoteInfo[]) => NoteInfo[])) => {
      state[name] = typeof value === 'function' ? value(state[name]) : value
      remember()
    }
  const setters: Record<string, unknown> = {
    setDoc: (updater: (prev: typeof state.doc) => typeof state.doc) => {
      state.doc = updater(state.doc)
    },
    setFootnotes: setList('footnotes'),
    setEndnotes: setList('endnotes'),
    setNotesDirty: (dirty: boolean) => {
      state.notesDirty = dirty
    },
  }
  const ctx = new Proxy(state, {
    get(target, prop) {
      if (prop in target) return Reflect.get(target, prop)
      if (typeof prop !== 'string') return undefined
      if (prop in setters) return setters[prop]
      return /^(?:(?:set|on)[A-Z]|endManual)/.test(prop) ? () => {} : undefined
    },
  }) as unknown as FileActionContext & ReviewContext
  window.desktop = {
    saveDocx: async (target: string, data: ArrayBuffer) => {
      await writeFile(target, new Uint8Array(data))
      return { ok: true }
    },
  } as unknown as typeof window.desktop
  remember()
  cleanups.push(
    attachNoteUndoSync(
      editor,
      () => ({ footnote: state.footnotes, endnote: state.endnotes }),
      (which, change) => {
        setList(which === 'footnote' ? 'footnotes' : 'endnotes')(change)
        state.notesDirty = true
      },
    ),
  )

  const step = (change: () => void) => {
    editor.view.dispatch(closeHistory(editor.state.tr))
    change()
  }
  return {
    editor,
    step,
    remove: (id: string) => step(() => deleteNote(ctx, kind, id)),
    add: (value: string) =>
      step(() => {
        editor.commands.setTextSelection(1)
        submitNote(ctx, value)
      }),
    markAt: (id: string) => {
      let at = -1
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === 'docNoteRef' && String(node.attrs.id) === id) at = pos
      })
      return at
    },
    /** the ids the saved body refers to, in order, and the saved notes by id */
    save: async () => {
      editor.view.dispatch(editor.state.tr.setMeta('addToHistory', false))
      expect(await save(ctx, false, false)).toBe(true)
      const zip = await JSZip.loadAsync(await readFile(path))
      const body = await zip.file('word/document.xml')!.async('string')
      const notes = await zip.file(`word/${kind}s.xml`)!.async('string')
      return {
        marks: [...body.matchAll(new RegExp(`<w:${kind}Reference [^>]*w:id="(\\d+)"`, 'g'))].map(
          (match) => match[1],
        ),
        notes: Object.fromEntries(
          [...notes.matchAll(new RegExp(`<w:${kind} w:id="(\\d+)">(.*?)</w:${kind}>`, 'g'))].map(
            (match) => [match[1], match[2]],
          ),
        ),
      }
    },
  }
}

describe.each(['footnote', 'endnote'] as const)('a deleted %s', (kind) => {
  it('is in the file again after undo, and out of it after redo', async () => {
    const doc = await open(kind)
    doc.remove('2')
    doc.editor.commands.undo()
    let file = await doc.save()
    expect(file.marks).toEqual(['1', '2'])
    expect(file.notes['2']).toContain(LINKED)
    doc.editor.commands.redo()
    file = await doc.save()
    expect(file.marks).toEqual(['1'])
    expect(Object.keys(file.notes)).toEqual(['1'])
  })

  it('keeps its formatting and link when a save comes between', async () => {
    const doc = await open(kind)
    doc.remove('2')
    for (let round = 0; round < 3; round++) {
      let file = await doc.save()
      expect(Object.keys(file.notes)).toEqual(['1'])
      doc.editor.commands.undo()
      file = await doc.save()
      expect(file.marks).toEqual(['1', '2'])
      expect(file.notes['2']).toContain(LINKED)
      doc.editor.commands.redo()
    }
  })

  it('does not come back with the content of a note added since', async () => {
    const doc = await open(kind)
    doc.remove('2')
    await doc.save()
    doc.add('newer')
    let file = await doc.save()
    expect(file.marks).toEqual(['3', '1'])
    expect(file.notes['3']).toContain('newer')
    doc.editor.commands.undo()
    doc.editor.commands.undo()
    file = await doc.save()
    expect(file.marks).toEqual(['1', '2'])
    expect(Object.keys(file.notes).sort()).toEqual(['1', '2'])
    expect(file.notes['2']).toContain(LINKED)
    doc.editor.commands.redo()
    doc.editor.commands.redo()
    file = await doc.save()
    expect(file.marks).toEqual(['3', '1'])
    expect(file.notes['3']).toContain('newer')
  })

  it.each([false, true])(
    'moves with its mark when it is cut (saved between: %s)',
    async (saved) => {
      const doc = await open(kind)
      const { editor } = doc
      const at = doc.markAt('2')
      const html = editor.view.serializeForClipboard(editor.state.doc.slice(at, at + 1)).dom
        .innerHTML
      const paste = () => {
        editor.commands.setTextSelection(1)
        editor.view.pasteHTML(html, new Event('paste') as never)
      }
      // the note is still referred to: a copy of its mark stays plain text
      doc.step(paste)
      expect((await doc.save()).marks).toEqual(['1', '2'])
      editor.commands.undo()

      doc.step(() => editor.view.dispatch(editor.state.tr.delete(at, at + 1)))
      if (saved) expect((await doc.save()).marks).toEqual(['1'])
      doc.step(paste)
      let file = await doc.save()
      expect(file.marks).toEqual(['2', '1'])
      expect(file.notes['2']).toContain(LINKED)
      editor.commands.undo()
      editor.commands.undo()
      file = await doc.save()
      expect(file.marks).toEqual(['1', '2'])
      expect(file.notes['2']).toContain(LINKED)
    },
  )
})

it('pastes a mark cut in another document as plain text', async () => {
  const first = await open('footnote')
  const at = first.markAt('2')
  const { dom } = first.editor.view.serializeForClipboard(first.editor.state.doc.slice(at, at + 1))
  const second = await open('footnote')
  const own = second.markAt('2')
  second.step(() => second.editor.view.dispatch(second.editor.state.tr.delete(own, own + 1)))
  second.editor.commands.setTextSelection(1)
  second.editor.view.pasteHTML(dom.innerHTML, new Event('paste') as never)
  expect((await second.save()).marks).toEqual(['1'])
})
