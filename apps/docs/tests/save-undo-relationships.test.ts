import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import JSZip from 'jszip'
import { Editor } from '@tiptap/core'
import { closeHistory } from '@tiptap/pm/history'
import { parseDocx, readSections } from '@genoffice/docx-engine'
import { lazyMediaPlaceholder } from '@genoffice/docx-engine/lazy-media'
import {
  buildDocx,
  CHART_PART_XML,
  type BuildDocxOptions,
} from '../../../packages/docx-engine/tests/helpers/build-docx'
import { editorExtensions } from '../src/renderer/editor/extensions'
import { blocksToPmDoc, pmDocOptions } from '../src/renderer/editor/convert'
import { noteDocumentSwapped, save, type FileActionContext } from '../src/renderer/file-actions'
import { EMPTY_HF_VARIANTS } from '../src/renderer/doc-state'

// A save prunes the relationships and parts the body no longer uses, while the
// undo history can still bring their content back. These tests read the file.

;(globalThis as { CSS?: unknown }).CSS ??= { escape: (s: string) => s }

const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const PRUNED_KINDS = /\/(?:hyperlink|image|chart|oleObject|diagram\w+)$/

const cleanups: Array<() => unknown> = []
afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) await cleanup()
})

async function open(source: BuildDocxOptions | Uint8Array) {
  noteDocumentSwapped()
  const bytes = source instanceof Uint8Array ? source : await buildDocx(source)
  const parsed = await parseDocx(bytes)
  const dir = await mkdtemp(join(tmpdir(), 'genoffice-save-rels-'))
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
  }
  const noop = () => {}
  const ctx = new Proxy(state, {
    get(target, prop) {
      if (prop === 'setDoc')
        return (updater: (prev: typeof state.doc) => typeof state.doc) => {
          target.doc = updater(target.doc)
        }
      if (prop in target) return Reflect.get(target, prop)
      if (prop === 'endManualHyphenation') return noop
      if (typeof prop === 'string' && /^(?:set|on)[A-Z]/.test(prop)) return noop
      return undefined
    },
  }) as unknown as FileActionContext
  window.desktop = {
    saveDocx: async (target: string, data: ArrayBuffer) => {
      await writeFile(target, new Uint8Array(data))
      return { ok: true }
    },
  } as unknown as typeof window.desktop

  return {
    editor,
    /** saves, then checks the file on disk against the editor */
    save: async ({ compare = true } = {}) => {
      expect(await save(ctx, false, false)).toBe(true)
      const file = await readPackage(path)
      expect(file.problems).toEqual([])
      if (compare) expect(contentOf(await reopened(path))).toEqual(contentOf(editor.getJSON()))
      return file
    },
    step: (change: () => void) => {
      editor.view.dispatch(closeHistory(editor.state.tr))
      change()
    },
  }
}

async function reopened(path: string): Promise<unknown> {
  const parsed = await parseDocx(new Uint8Array(await readFile(path)))
  return blocksToPmDoc(parsed.blocks, readSections(parsed), pmDocOptions(parsed))
}

interface JsonNode {
  type?: string
  text?: string
  attrs?: Record<string, unknown>
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>
  content?: JsonNode[]
}

/** texts with their link targets and pictures with their bytes, in document order */
function contentOf(doc: unknown): string[] {
  const out: string[] = []
  const walk = (node: JsonNode): void => {
    if (node.text) {
      const link = node.marks?.find((mark) => mark.type === 'link')?.attrs?.href
      const last = out.length - 1
      const tail = link ? ` -> ${String(link)}` : ''
      if (!link && last >= 0 && out[last]!.startsWith('text ')) out[last] += node.text
      else out.push(`${link ? 'link' : 'text'} ${node.text}${tail}`)
    }
    const picture = node.attrs?.dataUrl ?? node.attrs?.imageDataUrl
    if (picture) out.push(`picture ${String(picture)}`)
    if (node.type === 'paragraph') out.push('|')
    node.content?.forEach(walk)
  }
  walk(doc as JsonNode)
  return out
}

/** every relationship id in every part must name a relationship, and that one a part of the file */
async function readPackage(path: string) {
  const zip = await JSZip.loadAsync(await readFile(path))
  const problems: string[] = []
  const targets: string[] = []
  const types = await zip.file('[Content_Types].xml')!.async('string')
  for (const [, part] of types.matchAll(/PartName="\/([^"]+)"/g))
    if (!zip.file(part!)) problems.push(`content type for missing ${part}`)
  for (const name of Object.keys(zip.files)) {
    if (!/^word\/(?:[^/]+\/)*[^/]+\.xml$/.test(name)) continue
    const xml = await zip.file(name)!.async('string')
    const slash = name.lastIndexOf('/')
    const relsName = `${name.slice(0, slash)}/_rels/${name.slice(slash + 1)}.rels`
    const rels = (await zip.file(relsName)?.async('string')) ?? ''
    const byId = new Map<string, { type: string; target: string }>()
    for (const [tag] of rels.matchAll(/<Relationship\s[^>]*>/g)) {
      const attr = (key: string) => new RegExp(`\\s${key}="([^"]*)"`).exec(tag)?.[1] ?? ''
      const id = attr('Id')
      if (byId.has(id)) problems.push(`${name}: ${id} defined twice`)
      byId.set(id, { type: attr('Type'), target: attr('Target') })
      if (attr('TargetMode') === 'External') continue
      const target = attr('Target').startsWith('/')
        ? attr('Target').slice(1)
        : join(name.slice(0, slash), attr('Target'))
      if (!zip.file(target)) problems.push(`${name}: ${id} names missing ${target}`)
    }
    const used = new Set([...xml.matchAll(/\sr:[a-z]+="([^"]+)"/gi)].map((match) => match[1]!))
    for (const id of used) if (!byId.has(id)) problems.push(`${name}: ${id} has no relationship`)
    if (name !== 'word/document.xml') continue
    for (const [id, { type, target }] of byId) {
      if (!PRUNED_KINDS.test(type)) continue
      if (used.has(id)) targets.push(target)
      else problems.push(`${id} -> ${target} is left over`)
    }
  }
  return { problems, targets, zip }
}

/** a PNG file whose bytes differ per seed */
const png = (seed: number) => {
  const base =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
  return Buffer.concat([Buffer.from(base, 'base64'), Buffer.from([seed])]).toString('base64')
}
const insertPicture = (editor: Editor, at: number, seed: number) =>
  editor.commands.insertContentAt(at, {
    type: 'docInlineImage',
    attrs: { dataUrl: `data:image/png;base64,${png(seed)}`, widthPx: 20, heightPx: 20 },
  })
const insertLink = (editor: Editor, at: number, seed: number) =>
  editor.commands.insertContentAt(at, `<a href="https://example.com/${seed}">lnk${seed}</a>`)

const text = (value: string) => `<w:p><w:r><w:t>${value}</w:t></w:r></w:p>`
const link = (id: string, value: string) =>
  `<w:hyperlink r:id="${id}"><w:r><w:t>${value}</w:t></w:r></w:hyperlink>`
const picture = (id: string) =>
  '<w:r><w:drawing><wp:inline><wp:extent cx="190500" cy="190500"/><wp:docPr id="1" name="p"/>' +
  '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
  `<pic:pic><pic:nvPicPr><pic:cNvPr id="0" name="p"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/></pic:blipFill>` +
  '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="190500" cy="190500"/></a:xfrm></pic:spPr></pic:pic>' +
  '</a:graphicData></a:graphic></wp:inline></w:drawing></w:r>'
const graphic = (inner: string) =>
  '<w:p><w:r><w:drawing><wp:inline><wp:extent cx="5486400" cy="419100"/><a:graphic>' +
  `${inner}</a:graphic></wp:inline></w:drawing></w:r></w:p>`
const CHART = graphic(
  '<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">' +
    '<c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="rId30"/></a:graphicData>',
)
const SMART_ART = graphic(
  '<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/diagram">' +
    '<dgm:relIds xmlns:dgm="http://schemas.openxmlformats.org/drawingml/2006/diagram" r:dm="rId40"/></a:graphicData>',
)
const OLE =
  '<w:p><w:r><w:object><v:shape xmlns:v="urn:schemas-microsoft-com:vml" id="s1" style="width:32pt;height:32pt">' +
  '<v:imagedata r:id="rId51"/></v:shape><o:OLEObject xmlns:o="urn:schemas-microsoft-com:office:office" ' +
  'Type="Embed" ProgID="Package" ShapeID="s1" DrawAspect="Icon" ObjectID="_1" r:id="rId50"/></w:object></w:r></w:p>'
const TABLE =
  '<w:tbl><w:tblPr/><w:tblGrid><w:gridCol w:w="4000"/></w:tblGrid><w:tr><w:tc><w:tcPr/>' +
  `<w:p>${link('rId21', 'celllink')}${picture('rId12')}</w:p></w:tc></w:tr></w:tbl>`
const SECTION_END =
  '<w:p><w:pPr><w:sectPr><w:headerReference w:type="default" r:id="rId60"/><w:pgSz w:w="11906" w:h="16838"/>' +
  '<w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/>' +
  '</w:sectPr></w:pPr><w:r><w:t>sectionend</w:t></w:r></w:p>'
const NOTE_REF = '<w:p><w:r><w:t>noted</w:t></w:r><w:r><w:footnoteReference w:id="2"/></w:r></w:p>'

const rel = (id: string, type: string, target: string, external = false) =>
  `<Relationship Id="${id}" Type="${REL}/${type}" Target="${target}"${external ? ' TargetMode="External"' : ''}/>`
const STORY_NS =
  'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' + `xmlns:r="${REL}"`
const storyRels = (id: string, target: string) =>
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  `${rel(id, 'hyperlink', target, true)}</Relationships>`
const OFFICE = 'application/vnd.openxmlformats-officedocument'

const RICH: BuildDocxOptions = {
  bodyXml:
    text('first') +
    `<w:p><w:r><w:t>before</w:t></w:r>${link('rId20', 'oldlink')}<w:r><w:t>after</w:t></w:r></w:p>` +
    `<w:p><w:r><w:t>pic</w:t></w:r>${picture('rId11')}</w:p>` +
    CHART +
    SECTION_END +
    OLE +
    SMART_ART +
    TABLE +
    NOTE_REF +
    text('last'),
  extraRels:
    rel('rId11', 'image', 'media/a.png') +
    rel('rId12', 'image', 'media/b.png') +
    rel('rId20', 'hyperlink', 'https://example.com/old', true) +
    rel('rId21', 'hyperlink', 'https://example.com/cell', true) +
    rel('rId30', 'chart', 'charts/chart1.xml') +
    rel('rId40', 'diagramData', 'diagrams/data1.xml') +
    rel('rId50', 'oleObject', 'embeddings/ole1.bin') +
    rel('rId51', 'image', 'media/c.png') +
    rel('rId60', 'header', 'header5.xml') +
    rel('rId61', 'footnotes', 'footnotes.xml'),
  binaryParts: [
    { path: 'word/media/a.png', base64: png(201), extension: 'png', contentType: 'image/png' },
    {
      path: 'word/embeddings/ole1.bin',
      base64: 'AQIDBA==',
      extension: 'bin',
      contentType: `${OFFICE}.oleObject`,
    },
  ],
  extraParts: [
    {
      path: 'word/charts/chart1.xml',
      xml: CHART_PART_XML,
      contentType: `${OFFICE}.drawingml.chart+xml`,
    },
    {
      path: 'word/diagrams/data1.xml',
      xml:
        '<dgm:dataModel xmlns:dgm="http://schemas.openxmlformats.org/drawingml/2006/diagram" ' +
        'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><dgm:ptLst><dgm:pt modelId="{1}">' +
        '<dgm:t><a:bodyPr/><a:p><a:r><a:t>node</a:t></a:r></a:p></dgm:t></dgm:pt></dgm:ptLst></dgm:dataModel>',
      contentType: `${OFFICE}.drawingml.diagramData+xml`,
    },
    {
      path: 'word/header5.xml',
      xml: `<w:hdr ${STORY_NS}><w:p>${link('rId1', 'headlink')}</w:p></w:hdr>`,
      contentType: `${OFFICE}.wordprocessingml.header+xml`,
    },
    {
      path: 'word/_rels/header5.xml.rels',
      xml: storyRels('rId1', 'https://example.com/head'),
      contentType: '',
    },
    {
      path: 'word/footnotes.xml',
      xml:
        `<w:footnotes ${STORY_NS}><w:footnote w:id="2"><w:p>${link('rId1', 'notelink')}</w:p>` +
        '</w:footnote></w:footnotes>',
      contentType: `${OFFICE}.wordprocessingml.footnotes+xml`,
    },
    {
      path: 'word/_rels/footnotes.xml.rels',
      xml: storyRels('rId1', 'https://example.com/note'),
      contentType: '',
    },
  ],
}

async function richDocx(): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(await buildDocx(RICH))
  zip.file('word/media/b.png', png(202), { base64: true })
  zip.file('word/media/c.png', png(203), { base64: true })
  return zip.generateAsync({ type: 'uint8array' })
}

/** removes the top-level blocks from..to */
function deleteBlocks(editor: Editor, from: number, to = from): void {
  let start = 0
  for (let i = 0; i < from; i++) start += editor.state.doc.child(i).nodeSize
  let end = start
  for (let i = from; i <= to; i++) end += editor.state.doc.child(i).nodeSize
  editor.view.dispatch(editor.state.tr.delete(start, end))
}

const originalTargets = [
  'charts/chart1.xml',
  'diagrams/data1.xml',
  'embeddings/ole1.bin',
  'https://example.com/cell',
  'https://example.com/old',
  'media/a.png',
  'media/b.png',
  'media/c.png',
]

describe('relationships across save, undo and redo', () => {
  it.each([
    ['picture', insertPicture],
    ['link', insertLink],
  ] as const)('writes an inserted %s again when redo brings it back', async (_, insert) => {
    const doc = await open({ bodyXml: text('Hello') + text('Two') })
    insert(doc.editor, 3, 7)
    const first = await doc.save()
    expect(first.targets).toHaveLength(1)
    doc.editor.commands.undo()
    expect((await doc.save()).targets).toEqual([])
    expect(doc.editor.can().redo()).toBe(true)
    doc.editor.commands.redo()
    expect((await doc.save()).targets).toEqual(first.targets)
  })

  it('does not give a new link the relationship of one that undo can bring back', async () => {
    const doc = await open({ bodyXml: text('Hello') + text('Two') })
    insertLink(doc.editor, 3, 1)
    await doc.save()
    doc.step(() => doc.editor.view.dispatch(doc.editor.state.tr.delete(3, 7)))
    await doc.save()
    doc.step(() => void insertLink(doc.editor, 3, 2))
    await doc.save()
    doc.editor.commands.undo()
    doc.editor.commands.undo()
    expect((await doc.save()).targets).toEqual(['https://example.com/1'])
  })

  // the protected objects (3 chart, 5 embedded object, 6 diagram) clear the history on save
  it.each([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])('follows the undo of deleted block %i', async (at) => {
    const doc = await open(await richDocx())
    const isProtected = doc.editor.state.doc.child(at).type.name === 'docProtected'
    expect(isProtected).toBe([3, 5, 6].includes(at))
    doc.step(() => deleteBlocks(doc.editor, at))
    await doc.save()
    expect(doc.editor.can().undo()).toBe(!isProtected)
    doc.editor.commands.undo()
    const file = await doc.save()
    if (isProtected) return
    expect(file.targets.sort()).toEqual(originalTargets)
    expect(await file.zip.file('word/media/a.png')!.async('base64')).toBe(png(201))
  })

  it('writes a chart, an embedded object and a diagram again when undo comes after the save', async () => {
    const doc = await open(await richDocx())
    doc.step(() => deleteBlocks(doc.editor, 3, 6))
    const removed = doc.editor.state
    doc.editor.commands.undo()
    expect((await doc.save()).targets.sort()).toEqual(originalTargets)
    doc.editor.commands.redo()
    expect(doc.editor.state.doc.childCount).toBe(removed.doc.childCount)
    expect((await doc.save()).targets).not.toContain('charts/chart1.xml')
    doc.editor.commands.undo()
    await doc.save()
  })

  it('leaves nothing of a deleted picture in the file when only a save follows', async () => {
    const doc = await open(await richDocx())
    doc.step(() => deleteBlocks(doc.editor, 2))
    for (let round = 0; round < 3; round++) {
      const file = await doc.save()
      expect(file.zip.file('word/media/a.png')).toBeNull()
    }
  })

  describe('a deleted picture that only the overwritten file held', () => {
    const openLazy = async () => {
      const zip = await JSZip.loadAsync(await richDocx())
      zip.file('word/media/a.png', Buffer.from(lazyMediaPlaceholder('a'.repeat(64))))
      const doc = await open(await zip.generateAsync({ type: 'uint8array' }))
      const removed = doc.editor.state.doc.child(2)
      doc.step(() => deleteBlocks(doc.editor, 2))
      return { doc, removed }
    }
    afterEach(() => void vi.unstubAllGlobals())

    it('clears the history, and a paste still writes the picture', async () => {
      const fetched = vi.fn(async (_url: string) => new Response(Buffer.from(png(201), 'base64')))
      vi.stubGlobal('fetch', fetched)
      const { doc, removed } = await openLazy()
      await doc.save()
      expect(fetched).toHaveBeenCalledTimes(1)
      expect(fetched.mock.calls[0]![0]).toMatch(/^genoffice-docx-media:.*media\/a\.png$/)
      expect(doc.editor.can().undo()).toBe(false)
      doc.editor.view.dispatch(doc.editor.state.tr.insert(0, removed))
      const file = await doc.save({ compare: false })
      expect(await file.zip.file('word/media/a.png')!.async('base64')).toBe(png(201))
      expect(fetched).toHaveBeenCalledTimes(1)
    })

    it('still saves and clears the history when the picture cannot be read', async () => {
      vi.stubGlobal('fetch', async () => new Response(null, { status: 404 }))
      const { doc } = await openLazy()
      await doc.save()
      expect(doc.editor.can().undo()).toBe(false)
      await doc.save()
    })
  })

  it.each(Array.from({ length: 80 }, (_, seed) => seed + 1))(
    'keeps every id resolving through random edits, seed %i',
    async (seed) => {
      let state = seed
      const random = (below: number) => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0
        return (state >>> 8) % below
      }
      const doc = await open(await richDocx())
      const { editor } = doc
      const caret = () => {
        const spots: number[] = []
        editor.state.doc.descendants((node, pos, parent) => {
          if (parent === editor.state.doc && node.type.name === 'paragraph') spots.push(pos + 1)
          return false
        })
        return spots[random(spots.length)] ?? null
      }
      for (let turn = 0; turn < 22; turn++) {
        const kind = turn % 7 === 6 ? 8 : random(9)
        const at = caret()
        if (kind === 0 && at !== null) doc.step(() => void insertPicture(editor, at, turn))
        else if (kind === 1 && at !== null) doc.step(() => void insertLink(editor, at, turn))
        else if (kind === 2 && editor.state.doc.childCount > 3)
          doc.step(() => deleteBlocks(editor, random(editor.state.doc.childCount - 1)))
        else if (kind <= 5) for (let n = random(4); n >= 0; n--) editor.commands.undo()
        else if (kind === 6) for (let n = random(4); n >= 0; n--) editor.commands.redo()
        else {
          await doc.save()
          continue
        }
      }
      await doc.save()
    },
    30_000,
  )
})
