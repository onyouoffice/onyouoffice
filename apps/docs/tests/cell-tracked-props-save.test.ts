import { describe, expect, it } from 'vitest'
import { Editor } from '@tiptap/core'
import JSZip from 'jszip'
import { parseDocx, saveDocx } from '@genoffice/docx-engine'
import { buildDocx } from '../../../packages/docx-engine/tests/helpers/build-docx'
import { blocksToPmDoc, pmDocToSavePlan, type PmNode } from '../src/renderer/editor/convert'
import { editorExtensions } from '../src/renderer/editor/extensions'

// Tracked property changes nest a copy of the same properties element
// (w:tcPrChange > w:tcPr, w:pPrChange > w:pPr, w:rPrChange > w:rPr), so a
// patched cell must find the outer element by nesting depth.
const TC_PR =
  '<w:tcPr><w:tcW w:w="4000" w:type="dxa"/><w:shd w:val="clear" w:fill="FFFF00"/>' +
  '<w:tcPrChange w:id="1" w:author="Emma Collins" w:date="2026-01-01T00:00:00Z">' +
  '<w:tcPr><w:tcW w:w="3000" w:type="dxa"/></w:tcPr></w:tcPrChange></w:tcPr>'
const P_PR =
  '<w:pPr><w:jc w:val="center"/>' +
  '<w:pPrChange w:id="2" w:author="Emma Collins" w:date="2026-01-01T00:00:00Z">' +
  '<w:pPr><w:jc w:val="left"/></w:pPr></w:pPrChange></w:pPr>'
const R_PR =
  '<w:rPr><w:b/>' +
  '<w:rPrChange w:id="3" w:author="Emma Collins" w:date="2026-01-01T00:00:00Z">' +
  '<w:rPr><w:i/></w:rPr></w:rPrChange></w:rPr>'

function tableXml(cell: { tcPr?: string; pPr?: string; rPr?: string }): string {
  return (
    '<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/></w:tblPr>' +
    '<w:tblGrid><w:gridCol w:w="4000"/><w:gridCol w:w="4000"/></w:tblGrid>' +
    '<w:tr>' +
    `<w:tc>${cell.tcPr ?? ''}<w:p>${cell.pPr ?? ''}<w:r>${cell.rPr ?? ''}<w:t>EditMe</w:t></w:r></w:p></w:tc>` +
    '<w:tc><w:p><w:r><w:t>Other</w:t></w:r></w:p></w:tc>' +
    '</w:tr></w:tbl><w:p/>'
  )
}

async function open(bodyXml: string, docRootExtraAttrs?: string) {
  const source = await buildDocx({ bodyXml, docRootExtraAttrs })
  const parsed = await parseDocx(source)
  const editor = new Editor({
    element: document.createElement('div'),
    extensions: editorExtensions,
    content: blocksToPmDoc(parsed.blocks) as never,
  })
  const originalXml = await (
    await JSZip.loadAsync(source)
  )
    .file('word/document.xml')!
    .async('string')
  return { editor, parsed, originalXml }
}

async function save(editor: Editor, parsed: Awaited<ReturnType<typeof parseDocx>>) {
  const plan = pmDocToSavePlan(editor.getJSON() as PmNode, parsed.blocks)
  const bytes = await saveDocx(parsed, plan.saveBlocks)
  const xml = await (await JSZip.loadAsync(bytes)).file('word/document.xml')!.async('string')
  return { bytes, xml }
}

/** place the caret at the end of the text "EditMe" and type */
function typeInEditCell(editor: Editor, text: string) {
  let at = -1
  editor.state.doc.descendants((node, pos) => {
    if (at >= 0) return false
    if (node.isText && node.text?.includes('EditMe')) {
      at = pos + node.text.indexOf('EditMe') + 'EditMe'.length
      return false
    }
    return true
  })
  expect(at).toBeGreaterThan(0)
  editor.chain().setTextSelection(at).insertContent(text).run()
}

function expectWellFormed(xml: string) {
  const dom = new DOMParser().parseFromString(xml, 'application/xml')
  expect(dom.getElementsByTagName('parsererror').length).toBe(0)
}

const CASES = [
  { name: 'w:tcPrChange in the cell properties', cell: { tcPr: TC_PR }, keep: TC_PR },
  { name: 'w:pPrChange in the paragraph properties', cell: { pPr: P_PR }, keep: '<w:pPrChange' },
  { name: 'w:rPrChange in the first run properties', cell: { rPr: R_PR }, keep: '<w:rPrChange' },
  {
    name: 'all three tracked property changes',
    cell: { tcPr: TC_PR, pPr: P_PR, rPr: R_PR },
    keep: TC_PR,
  },
]

describe('editing a table cell with tracked property changes', () => {
  for (const c of CASES) {
    it(`keeps document.xml well-formed with ${c.name}`, async () => {
      const { editor, parsed } = await open(tableXml(c.cell))
      typeInEditCell(editor, ' typed')
      const { bytes, xml } = await save(editor, parsed)
      editor.destroy()

      expectWellFormed(xml)
      expect(xml).toContain('typed')
      expect(xml).toContain(c.keep)

      const reparsed = await parseDocx(bytes)
      const table = reparsed.blocks.find((b) => b.table)?.table
      expect(table?.rows[0]![0]!.paras.join('')).toContain('EditMe typed')
      expect(table?.rows[0]![1]!.paras).toEqual(['Other'])
    })

    it(`saves without edits byte-identically with ${c.name}`, async () => {
      const { editor, parsed, originalXml } = await open(tableXml(c.cell))
      const { xml } = await save(editor, parsed)
      editor.destroy()
      expect(xml).toBe(originalXml)
    })
  }
})

describe('editing a table cell with unusual cell properties', () => {
  it('skips a comment holding a closing tag inside w:tcPr and w:pPr', async () => {
    const tcPr = '<w:tcPr><!-- </old> --><w:shd w:val="clear" w:fill="FFFF00"/></w:tcPr>'
    const pPr = '<w:pPr><!-- </old> --><w:jc w:val="center"/></w:pPr>'
    const { editor, parsed } = await open(tableXml({ tcPr, pPr }))
    typeInEditCell(editor, ' typed')
    const { bytes, xml } = await save(editor, parsed)
    editor.destroy()

    expectWellFormed(xml)
    expect(xml).toContain(tcPr)
    const cell = (await parseDocx(bytes)).blocks.find((b) => b.table)!.table!.rows[0]![0]!
    expect(cell.paras.join('')).toContain('EditMe typed')
    expect(cell.fill).toBe('FFFF00')
  })

  it('keeps the shading of a w:tcPr wrapped in mc:AlternateContent', async () => {
    const shd = (fill: string) =>
      `<w:tcPr><w:shd w:val="clear" w:color="auto" w:fill="${fill}"/></w:tcPr>`
    const tcPr =
      '<mc:AlternateContent><mc:Choice Requires="w14">' +
      shd('FFFF00') +
      '</mc:Choice><mc:Fallback>' +
      shd('FFFF00') +
      '</mc:Fallback></mc:AlternateContent>'
    const { editor, parsed } = await open(
      tableXml({ tcPr }),
      'xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" ' +
        'xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml"',
    )
    typeInEditCell(editor, ' typed')
    const { bytes, xml } = await save(editor, parsed)
    editor.destroy()

    expectWellFormed(xml)
    expect(xml).toContain('w:fill="FFFF00"')
    const cell = (await parseDocx(bytes)).blocks.find((b) => b.table)!.table!.rows[0]![0]!
    expect(cell.paras.join('')).toContain('EditMe typed')
    expect(cell.fill).toBe('FFFF00')
  })
})
