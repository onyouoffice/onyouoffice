import { expect, test } from '@playwright/test'
import JSZip from 'jszip'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { closeAndSaveVideo, launchShell, waitForPageWithUrl } from './helpers'

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml'
const XML = '<?xml version="1.0" encoding="UTF-8"?>'
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006'
const run = (text: string) => `<w:r><w:t xml:space="preserve">${text}</w:t></w:r>`
type Kind = 'footnote' | 'endnote'

/** two notes of the kind; the first holds a formatted link */
async function fixture(kind: Kind): Promise<Buffer> {
  const zip = new JSZip()
  const note = (id: number, body: string) =>
    `<w:${kind} w:id="${id}"><w:p><w:r><w:${kind}Ref/></w:r>${body}</w:p></w:${kind}>`
  const mark = (id: number) => `<w:r><w:${kind}Reference w:id="${id}"/></w:r>`
  zip.file(
    '[Content_Types].xml',
    `${XML}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${TYPE}.document.main+xml"/><Override PartName="/word/${kind}s.xml" ContentType="${TYPE}.${kind}s+xml"/></Types>`,
  )
  const rels = (path: string, inner: string) =>
    zip.file(path, `${XML}<Relationships xmlns="${PACKAGE}/relationships">${inner}</Relationships>`)
  rels(
    '_rels/.rels',
    `<Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/>`,
  )
  rels(
    'word/_rels/document.xml.rels',
    `<Relationship Id="rId1" Type="${REL}/${kind}s" Target="${kind}s.xml"/>`,
  )
  rels(
    `word/_rels/${kind}s.xml.rels`,
    `<Relationship Id="rId1" Type="${REL}/hyperlink" Target="https://example.com/note" TargetMode="External"/>`,
  )
  zip.file(
    `word/${kind}s.xml`,
    `${XML}<w:${kind}s ${W} xmlns:r="${REL}">` +
      note(
        1,
        `${run(' Deleted ')}<w:hyperlink r:id="rId1"><w:r><w:rPr><w:b/></w:rPr><w:t>linked note</w:t></w:r></w:hyperlink>`,
      ) +
      note(2, run(' Kept note')) +
      `</w:${kind}s>`,
  )
  zip.file(
    'word/document.xml',
    `${XML}<w:document ${W}><w:body><w:p>${run('Alpha')}${mark(1)}</w:p><w:p>${run('Beta')}${mark(2)}</w:p></w:body></w:document>`,
  )
  return zip.generateAsync({ type: 'nodebuffer' })
}

for (const kind of ['footnote', 'endnote'] as const) {
  test(`docs: undoing a deleted ${kind} brings its content back into the file`, async () => {
    test.setTimeout(90_000)
    const file = join(await mkdtemp(join(tmpdir(), 'genoffice-docs-note-undo-')), 'Notes.docx')
    await writeFile(file, await fixture(kind))
    /** the note ids the body refers to, and the notes of the file with their link kept or not */
    const saved = async () => {
      const zip = await JSZip.loadAsync(await readFile(file))
      const body = await zip.file('word/document.xml')!.async('string')
      const notes = await zip.file(`word/${kind}s.xml`)!.async('string')
      const ids = (xml: string, tag: string) =>
        [...xml.matchAll(new RegExp(`<w:${tag} [^>]*w:id="([1-9]\\d*)"`, 'g'))]
          .map((m) => m[1])
          .sort()
      return {
        marks: ids(body, `${kind}Reference`),
        notes: ids(notes, kind),
        link: /<w:hyperlink r:id="rId1"><w:r><w:rPr><w:b\/><\/w:rPr><w:t>linked note</.test(notes),
      }
    }
    const both = { marks: ['1', '2'], notes: ['1', '2'], link: true }
    const second = { marks: ['2'], notes: ['2'], link: false }
    const name = `docs-note-undo-${kind}`
    const app = await launchShell({
      onboardingSeen: true,
      videoDir: name,
      openFile: file,
      env: { GENOFFICE_NO_FOCUS: '1' },
    })
    try {
      const page = await waitForPageWithUrl(app.app, '://docs/')
      const marks = page.locator('.ProseMirror .doc-note-ref')
      const row = page.locator(`[data-note-row="${kind}"][data-note-id="1"]`).first()
      const undo = page.getByRole('button', { name: /^Undo/ }).first()
      const redo = page.getByRole('button', { name: /^Redo/ }).first()
      const saveAs = async (expected: object) => {
        await page.keyboard.press('ControlOrMeta+s')
        await expect.poll(() => saved().catch(() => null)).toEqual(expected)
        await page.waitForTimeout(1000)
      }
      await expect(row).toContainText('linked note')
      await page.locator('.ProseMirror p').first().click()
      const remove = async () => {
        await row.hover()
        await row.locator('button').last().click()
        await expect(marks).toHaveCount(1)
      }
      await remove()
      await undo.click()
      await expect(marks).toHaveCount(2)
      await expect(row).toContainText('linked note')
      await page.keyboard.type('x')
      await saveAs(both)
      await undo.click()

      // a save between the steps
      await remove()
      await saveAs(second)
      await undo.click()
      await expect(row).toContainText('linked note')
      await saveAs(both)
      await redo.click()
      await expect(row).toHaveCount(0)
      await saveAs(second)
      await undo.click()
      await saveAs(both)

      // cutting the mark and pasting it elsewhere moves the reference
      await page.evaluate(() => {
        const { editor } = (window as unknown as { __aidocs: { editor: any } }).__aidocs
        let at = -1
        editor.state.doc.descendants((node: any, pos: number) => {
          if (node.type.name === 'docNoteRef' && String(node.attrs.id) === '1') at = pos
        })
        editor.commands.setTextSelection({ from: at, to: at + 1 })
        const data = new DataTransfer()
        const send = (type: string) =>
          editor.view.dom.dispatchEvent(
            new ClipboardEvent(type, { clipboardData: data, bubbles: true, cancelable: true }),
          )
        send('cut')
        editor.commands.setTextSelection(1)
        send('paste')
      })
      await expect(marks).toHaveCount(2)
      await expect(page.locator('.ProseMirror p').first()).toHaveText(/^\S{1,2}Alpha$/)
      await saveAs(both)
    } finally {
      await closeAndSaveVideo(app, name)
    }
  })
}
