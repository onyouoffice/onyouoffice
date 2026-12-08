import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import { parseDocx, saveDocx } from '../src/index'
import type { RevisionInfo, Run } from '../src/types'
import { buildDocx } from './helpers/build-docx'
import { xmlProblem } from './helpers/strict-xml'

const AT = 'w:author="A" w:date="2026-01-01T00:00:00Z"'
const DEL: RevisionInfo = { author: 'A', date: '2026-01-01T00:00:00Z', id: '50' }
const MOVED: RevisionInfo = { ...DEL, move: 'move1' }

/** a complex field as Word writes it, live or deleted with track changes */
const fieldRuns = (instr: string, result: string | undefined, deleted: boolean) => {
  const instrTag = deleted ? 'w:delInstrText' : 'w:instrText'
  const textTag = deleted ? 'w:delText' : 'w:t'
  return (
    '<w:r><w:fldChar w:fldCharType="begin"/></w:r>' +
    `<w:r><${instrTag} xml:space="preserve"> ${instr} </${instrTag}></w:r>` +
    (result === undefined
      ? ''
      : '<w:r><w:fldChar w:fldCharType="separate"/></w:r>' +
        `<w:r><${textTag} xml:space="preserve">${result}</${textTag}></w:r>`) +
    '<w:r><w:fldChar w:fldCharType="end"/></w:r>'
  )
}

const BOOKMARK =
  '<w:p><w:bookmarkStart w:id="0" w:name="_Ref1"/><w:r><w:t>Figure 1</w:t></w:r>' +
  '<w:bookmarkEnd w:id="0"/></w:p>'

/** a paragraph whose cross-reference and index entry sit inside tracked deletions */
const deletedP =
  '<w:p><w:r><w:t xml:space="preserve">See </w:t></w:r>' +
  `<w:del w:id="1" ${AT}><w:r><w:delText xml:space="preserve">gone </w:delText></w:r>` +
  `${fieldRuns('REF _Ref1 \\h', 'Figure 1', true)}</w:del>` +
  '<w:r><w:t xml:space="preserve"> and apples</w:t></w:r>' +
  `<w:del w:id="2" ${AT}>${fieldRuns('XE "Apple"', undefined, true)}</w:del>` +
  '<w:r><w:t>.</w:t></w:r></w:p>'

/** the same fields live: they must keep w:instrText and w:t */
const liveP =
  '<w:p><w:r><w:t xml:space="preserve">See </w:t></w:r>' +
  fieldRuns('REF _Ref1 \\h', 'Figure 1', false) +
  '<w:r><w:t xml:space="preserve"> and apples</w:t></w:r>' +
  fieldRuns('XE "Apple"', undefined, false) +
  '<w:r><w:t>.</w:t></w:r></w:p>'

const documentXml = async (bytes: Uint8Array) =>
  (await JSZip.loadAsync(bytes)).file('word/document.xml')!.async('string')

/** open, edit the second paragraph (append text, or replace its runs), save; a
 *  protected block the editor cannot change is saved as it was read */
async function editAndSave(paragraph: string, runs?: (old: Run[]) => Run[]) {
  const doc = await parseDocx(await buildDocx({ bodyXml: BOOKMARK + paragraph }))
  const block = doc.blocks[1]
  const edited = runs ? runs(block.runs ?? []) : [...(block.runs ?? []), { text: ' Edited' }]
  const saved = await saveDocx(doc, [
    { kind: 'original', docxIndex: doc.blocks[0].docxIndex! },
    block.type === 'paragraph'
      ? { kind: 'generated', block: { type: 'paragraph', runs: edited } }
      : { kind: 'original', docxIndex: block.docxIndex! },
  ])
  return { block, saved, xml: await documentXml(saved) }
}

/** the w:del spans of a document part */
const delSpans = (xml: string) => xml.match(/<w:del\s[^>]*>[\s\S]*?<\/w:del>/g) ?? []

/** nothing live inside a tracked deletion: no w:instrText, no w:t */
function expectNothingLiveInDeletions(xml: string) {
  expect(xmlProblem(xml)).toBeNull()
  for (const del of delSpans(xml)) {
    expect(del).not.toMatch(/<w:instrText[\s>]/)
    expect(del).not.toMatch(/<w:t[\s>]/)
  }
}

describe('cross-reference and index-entry fields deleted with track changes', () => {
  it('keep w:delInstrText and w:delText after the paragraph is edited and saved', async () => {
    const { block, saved, xml } = await editAndSave(deletedP)
    expect(block.type).toBe('paragraph')
    expect(block.runs!.some((r) => r.refField !== undefined && r.del)).toBe(true)
    expect(block.runs!.some((r) => r.xeTerm !== undefined && r.del)).toBe(true)
    expect(xml).toContain(' Edited')
    expectNothingLiveInDeletions(xml)
    const dels = delSpans(xml).join('')
    expect(dels).toContain('<w:delInstrText xml:space="preserve"> REF _Ref1 \\h </w:delInstrText>')
    expect(dels).toContain('<w:delInstrText xml:space="preserve"> XE "Apple" </w:delInstrText>')
    expect(dels).toContain('<w:delText xml:space="preserve">Figure 1</w:delText>')
    // the saved file reads back with both fields still deleted
    const again = await parseDocx(saved)
    const runs = again.blocks[1].runs!
    expect(runs.find((r) => r.refField !== undefined)?.del).toBeDefined()
    expect(runs.find((r) => r.xeTerm !== undefined)?.del).toBeDefined()
  })

  it('live fields keep w:instrText and w:t', async () => {
    const { xml } = await editAndSave(liveP)
    expect(xmlProblem(xml)).toBeNull()
    expect(xml).not.toContain('delInstrText')
    expect(xml).not.toContain('delText')
    expect(xml).toContain('<w:instrText xml:space="preserve"> REF _Ref1 \\h </w:instrText>')
    expect(xml).toContain('<w:instrText xml:space="preserve"> XE "Apple" </w:instrText>')
    expect(xml).toContain('Figure 1</w:t>')
  })

  // every other field kind, read from a deletion, edited and saved
  it.each([
    ['PAGEREF _Ref1 \\h', '3'],
    ['SEQ Figure \\* ARABIC', '1'],
    ['NOTEREF _Ref1 \\h', '1'],
    ['STYLEREF 1 \\s', '2'],
    ['DATE', '1 May'],
    ['TOC \\o "1-3"', 'Contents'],
    ['TA \\l "Case v. Case" \\s "Case" \\c 1', undefined],
    ['TC "Entry" \\l 1', undefined],
  ])('a deleted %s field stays deleted', async (instr, result) => {
    const p =
      '<w:p><w:r><w:t xml:space="preserve">A </w:t></w:r>' +
      `<w:del w:id="1" ${AT}>${fieldRuns(instr, result, true)}</w:del>` +
      '<w:r><w:t>B</w:t></w:r></w:p>'
    const { xml } = await editAndSave(p)
    expectNothingLiveInDeletions(xml)
    expect(delSpans(xml).join('')).toContain('<w:delInstrText')
  })

  // fields the app makes itself, deleted with track changes in the editor
  it.each<[string, Run, string]>([
    ['a cross-reference', { text: 'Figure 1', refField: '_Ref1' }, ' REF _Ref1 \\h '],
    ['an index entry', { text: '', xeTerm: 'Apple' }, ' XE "Apple" '],
    ['a contents entry', { text: '', xeTerm: '', tcInstr: '"Entry" \\l 1' }, ' TC "Entry" \\l 1 '],
    ['a link mark', { text: '', xeTerm: '', linkBegin: 'Book1' }, ''],
    ['an enclosed character', { text: '', eqLayout: { kind: 'enclose', a: '○', b: '1' } }, ' eq'],
  ])('%s deleted in the editor saves its instruction as w:delInstrText', async (_, run, instr) => {
    const { xml } = await editAndSave('<w:p><w:r><w:t>A</w:t></w:r></w:p>', (old) => [
      ...old,
      { ...run, del: DEL },
    ])
    expectNothingLiveInDeletions(xml)
    const dels = delSpans(xml).join('')
    expect(dels).toContain(`<w:delInstrText xml:space="preserve">${instr}`)
  })

  it('an equation number kept as read is saved deleted once deleted in the editor', async () => {
    const number = fieldRuns('SEQ MTEqn \\c \\* Arabic', '5', false)
    const { xml } = await editAndSave('<w:p><w:r><w:t>A</w:t></w:r></w:p>', (old) => [
      ...old,
      { text: '5', mathTypeFieldXml: number, del: DEL },
    ])
    expectNothingLiveInDeletions(xml)
    const dels = delSpans(xml).join('')
    expect(dels).toContain('<w:delInstrText xml:space="preserve"> SEQ MTEqn')
    expect(dels).toContain('<w:delText xml:space="preserve">5</w:delText>')
  })

  it('a deleted footnote reference with a custom mark keeps the mark as w:delText', async () => {
    const { xml } = await editAndSave('<w:p><w:r><w:t>A</w:t></w:r></w:p>', (old) => [
      ...old,
      { text: '*', noteRef: { kind: 'footnote', id: '1', customMark: '*' }, del: DEL },
    ])
    expectNothingLiveInDeletions(xml)
    expect(delSpans(xml).join('')).toContain('<w:delText xml:space="preserve">*</w:delText>')
  })

  it('a deleted custom footnote mark reads back after a save', async () => {
    const { saved } = await editAndSave('<w:p><w:r><w:t>A</w:t></w:r></w:p>', (old) => [
      ...old,
      { text: '*', noteRef: { kind: 'footnote', id: '1', customMark: '*' }, del: DEL },
    ])
    const again = await parseDocx(saved)
    const ref = again.blocks[1].runs!.find((r) => r.noteRef)
    expect(ref?.del).toBeDefined()
    expect(ref?.noteRef?.customMark).toBe('*')
  })

  it('an enlarged enclosed character deleted in the editor keeps its style when read back', async () => {
    const { saved } = await editAndSave('<w:p><w:r><w:t>A</w:t></w:r></w:p>', (old) => [
      ...old,
      { text: '1', eqLayout: { kind: 'enclose', a: '○', b: '1', style: 'enlarge' }, del: DEL },
    ])
    const again = await parseDocx(saved)
    const eq = again.blocks[1].runs!.find((r) => r.eqLayout)
    expect(eq?.del).toBeDefined()
    expect(eq?.eqLayout?.style).toBe('enlarge')
  })

  it('an enclosed character read from the file is saved deleted once deleted in the editor', async () => {
    const eq = (deleted: boolean) => fieldRuns('eq \\o\\ac(○,1)', undefined, deleted)
    // a live field, deleted in the editor
    const deleting = await editAndSave(`<w:p><w:r><w:t>A</w:t></w:r>${eq(false)}</w:p>`, (old) =>
      old.map((r) => (r.eqLayout ? { ...r, del: DEL } : r)),
    )
    expect(deleting.block.runs!.some((r) => r.eqLayout?.xml)).toBe(true)
    expectNothingLiveInDeletions(deleting.xml)
    expect(delSpans(deleting.xml).join('')).toContain('<w:delInstrText')
    // a field read as deleted saves as it was read
    const kept = await editAndSave(
      `<w:p><w:r><w:t>A</w:t></w:r><w:del w:id="1" ${AT}>${eq(true)}</w:del></w:p>`,
    )
    expect(kept.block.runs!.some((r) => r.eqLayout?.xml && r.del)).toBe(true)
    expectNothingLiveInDeletions(kept.xml)
    expect(delSpans(kept.xml).join('')).toContain('<w:delInstrText')
  })

  it('a live enclosed character keeps a deletion inside its runs when saved', async () => {
    const p =
      '<w:p><w:r><w:t>A</w:t></w:r><w:r><w:fldChar w:fldCharType="begin"/></w:r>' +
      '<w:r><w:instrText xml:space="preserve"> eq \\o\\ac(○,1) </w:instrText></w:r>' +
      '<w:r><w:fldChar w:fldCharType="separate"/></w:r>' +
      `<w:del w:id="3" ${AT}><w:r><w:delText>OLD</w:delText></w:r></w:del>` +
      '<w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>'
    const { block, xml } = await editAndSave(p)
    // a deletion inside a field result keeps the paragraph protected until it is resolved
    expect(block.type).toBe('passthrough')
    expect(xml).not.toContain('<w:t>OLD</w:t>')
    expect(xml).toContain('<w:delText>OLD</w:delText>')
  })

  it('a moved-away field keeps w:instrText and w:t, as Word writes it', async () => {
    const { xml } = await editAndSave('<w:p><w:r><w:t>A</w:t></w:r></w:p>', (old) => [
      ...old,
      { text: 'Figure 1', refField: '_Ref1', del: MOVED },
      { text: '', xeTerm: 'Apple', del: MOVED },
    ])
    expect(xmlProblem(xml)).toBeNull()
    const moved = xml.match(/<w:moveFrom\s[^>]*>[\s\S]*?<\/w:moveFrom>/)![0]
    expect(moved).toContain('<w:instrText xml:space="preserve"> REF _Ref1 \\h </w:instrText>')
    expect(moved).toContain('<w:instrText xml:space="preserve"> XE "Apple" </w:instrText>')
    expect(moved).toContain('Figure 1</w:t>')
    expect(moved).not.toContain('delInstrText')
  })

  it('a live included text beside a deleted cross-reference keeps both as read', async () => {
    const include =
      '<w:r><w:fldChar w:fldCharType="begin"/></w:r>' +
      '<w:r><w:instrText xml:space="preserve"> INCLUDETEXT "part.docx" </w:instrText></w:r>' +
      '<w:r><w:fldChar w:fldCharType="separate"/></w:r>' +
      '<w:r><w:t>Included</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>'
    const deletedRef = `<w:del w:id="1" ${AT}>${fieldRuns('REF _Ref1 \\h', 'Figure 1', true)}</w:del>`
    // the paragraph stays protected, as a Word-saved one does, so nothing in it is rewritten
    const { block, xml } = await editAndSave(
      `<w:p>${include}<w:r><w:t xml:space="preserve"> see </w:t></w:r>${deletedRef}</w:p>`,
    )
    expect(block.type).toBe('passthrough')
    expect(xml).toContain(include)
    expect(xml).toContain(deletedRef)
  })

  it('an enclosed character with its end in another deletion keeps its deleted result', async () => {
    const p =
      '<w:p><w:r><w:t>A</w:t></w:r><w:r><w:fldChar w:fldCharType="begin"/></w:r>' +
      '<w:r><w:instrText xml:space="preserve"> eq \\o\\ac(○,1) </w:instrText></w:r>' +
      '<w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r>' +
      `<w:del w:id="41" ${AT}><w:r><w:delText>OLD</w:delText></w:r></w:del>` +
      `<w:del w:id="42" w:author="B" w:date="2026-01-02T00:00:00Z"><w:r><w:fldChar w:fldCharType="end"/></w:r></w:del></w:p>`
    // the deletion of the end is rejected
    const { block, xml } = await editAndSave(p, (old) =>
      old.map((r) => (r.eqLayout ? { ...r, del: undefined } : r)),
    )
    // a deletion inside a field result keeps the paragraph protected until it is resolved
    expect(block.type).toBe('passthrough')
    expect(xml).not.toContain('<w:t>OLD</w:t>')
    expect(xml).toContain('<w:delText>OLD</w:delText>')
  })

  it('an enclosed character keeps a deletion nested in its result as read', async () => {
    const p =
      `<w:p><w:r><w:t>A</w:t></w:r><w:del w:id="7" ${AT}>` +
      '<w:r><w:fldChar w:fldCharType="begin"/></w:r>' +
      '<w:r><w:delInstrText xml:space="preserve"> eq \\o\\ac(○,1) </w:delInstrText></w:r>' +
      '<w:r><w:fldChar w:fldCharType="separate"/></w:r>' +
      '<w:r><w:ruby><w:rubyPr/><w:rt>' +
      `<w:del w:id="8" w:author="B" w:date="2026-01-02T00:00:00Z"><w:r><w:delText>OLD</w:delText></w:r></w:del>` +
      '</w:rt><w:rubyBase><w:r><w:delText>1</w:delText></w:r></w:rubyBase></w:ruby></w:r>' +
      '<w:r><w:fldChar w:fldCharType="end"/></w:r></w:del></w:p>'
    // read in a table cell, where the run reader folds it
    const doc = await parseDocx(
      await buildDocx({ bodyXml: `<w:tbl><w:tr><w:tc>${p}</w:tc></w:tr></w:tbl><w:p/>` }),
    )
    const json = JSON.stringify(doc.blocks[0])
    expect(json).toContain('eqLayout')
    expect(json).not.toContain('<w:t>OLD</w:t>')
  })

  it('an enclosed character whose deletion is rejected saves live again', async () => {
    const eq = fieldRuns('eq \\o\\ac(○,1)', '1', false)
    // deleted in the editor and saved
    const first = await editAndSave(`<w:p><w:r><w:t>A</w:t></w:r>${eq}</w:p>`, (old) =>
      old.map((r) => (r.eqLayout ? { ...r, del: DEL } : r)),
    )
    expect(delSpans(first.xml).join('')).toContain('<w:delInstrText')
    // reopened, the deletion rejected, saved again
    const doc = await parseDocx(first.saved)
    const block = doc.blocks[1]
    expect(block.runs!.some((r) => r.eqLayout?.xml && r.del)).toBe(true)
    const saved = await saveDocx(doc, [
      { kind: 'original', docxIndex: doc.blocks[0].docxIndex! },
      {
        kind: 'generated',
        block: {
          type: 'paragraph',
          runs: block.runs!.map((r) => (r.eqLayout ? { ...r, del: undefined } : r)),
        },
      },
    ])
    const xml = await documentXml(saved)
    expect(xmlProblem(xml)).toBeNull()
    expect(xml).not.toContain('<w:del ')
    expect(xml).not.toContain('delInstrText')
    expect(xml).not.toContain('delText')
    expect(xml).toContain('<w:instrText xml:space="preserve"> eq ')
  })
})
