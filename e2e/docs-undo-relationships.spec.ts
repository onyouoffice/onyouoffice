import { expect, test } from '@playwright/test'
import JSZip from 'jszip'
import { randomBytes } from 'node:crypto'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { closeAndSaveVideo, launchShell, waitForPageWithUrl } from './helpers'

const FIXTURE = resolve(
  __dirname,
  '../apps/docs/tests/pagination-corpus/docx/01-simple-english.docx',
)
const PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

/** what the picture and link ids of the saved body lead to; an id that leads nowhere says so */
async function bodyTargets(path: string): Promise<string[]> {
  const zip = await JSZip.loadAsync(await readFile(path))
  const xml = await zip.file('word/document.xml')!.async('string')
  const rels = (await zip.file('word/_rels/document.xml.rels')?.async('string')) ?? ''
  const ids = xml.matchAll(/<(?:a:blip|w:hyperlink)\s[^>]*r:(?:embed|id)="([^"]+)"/g)
  return [...ids]
    .map(([, id]) => {
      const rel = new RegExp(`<Relationship\\s[^>]*\\bId="${id}"[^>]*>`).exec(rels)?.[0]
      const target = /\bTarget="([^"]+)"/.exec(rel ?? '')?.[1]
      if (!target) return `${id} has no relationship`
      if (target.startsWith('http')) return target
      return zip.file(`word/${target}`) ? 'picture' : `${target} is missing`
    })
    .sort()
}

/** the fixture with a paragraph that ends in the picture put first */
async function photoDocument(photo: Buffer): Promise<string> {
  const scratch = await mkdtemp(join(tmpdir(), 'genoffice-docs-undo-photo-'))
  const file = join(scratch, 'Photos.docx')
  const zip = await JSZip.loadAsync(await readFile(FIXTURE))
  zip.file('word/media/photo.png', photo)
  const edit = async (path: string, change: (xml: string) => string) =>
    zip.file(path, change(await zip.file(path)!.async('string')))
  await edit('[Content_Types].xml', (xml) =>
    /Extension="png"/.test(xml)
      ? xml
      : xml.replace(/(<Types[^>]*>)/, '$1<Default Extension="png" ContentType="image/png"/>'),
  )
  await edit('word/_rels/document.xml.rels', (xml) =>
    xml.replace(
      '</Relationships>',
      '<Relationship Id="rId900" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/photo.png"/></Relationships>',
    ),
  )
  const drawing =
    '<w:p><w:r><w:t>Photo here</w:t></w:r><w:r><w:drawing>' +
    '<wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="952500" cy="952500"/><wp:docPr id="900" name="photo"/>' +
    '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
    '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="0" name="photo"/><pic:cNvPicPr/></pic:nvPicPr>' +
    '<pic:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="rId900"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
    '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="952500" cy="952500"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>' +
    '</a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>'
  await edit('word/document.xml', (xml) => xml.replace(/<w:body>/, `<w:body>${drawing}`))
  await writeFile(file, await zip.generateAsync({ type: 'nodebuffer' }))
  return file
}

test('docs: a link redone and a picture undone after a save are in the saved file', async () => {
  test.setTimeout(120_000)
  const photo = Buffer.from(PNG, 'base64')
  const file = await photoDocument(photo)
  const before = await bodyTargets(file)
  expect(before).toEqual(['picture'])
  const run = await launchShell({
    onboardingSeen: true,
    videoDir: 'docs-undo-relationships',
    openFile: file,
    env: { GENOFFICE_NO_FOCUS: '1' },
  })
  try {
    const page = await waitForPageWithUrl(run.app, '://docs/')
    const body = page.locator('.ProseMirror').first()
    const picture = body.locator('img[src^="data:image/png"]')
    const undo = page.getByRole('button', { name: /^Undo/ }).first()
    const redo = page.getByRole('button', { name: /^Redo/ }).first()
    const saveAs = async (targets: string[]) => {
      await page.keyboard.press('ControlOrMeta+s')
      await expect.poll(() => bodyTargets(file).catch(() => null)).toEqual(targets)
      // the save has been read back once the document no longer counts as edited
      await page.waitForTimeout(1500)
    }
    await expect(picture).toBeVisible()
    await body.locator('p').nth(1).click()
    await page.keyboard.press('End')
    await body.evaluate((element) => {
      const data = new DataTransfer()
      data.setData('text/html', '<a href="https://example.com/zebra">crossing</a>')
      element.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
      )
    })
    await expect(body).toContainText('crossing')
    await saveAs(['https://example.com/zebra', 'picture'])
    await undo.click()
    await expect(body).not.toContainText('crossing')
    await saveAs(['picture'])
    await redo.click()
    await expect(body).toContainText('crossing')
    await saveAs(['https://example.com/zebra', 'picture'])

    await picture.click()
    await page.keyboard.press('Backspace')
    await expect(picture).toHaveCount(0)
    await saveAs(['https://example.com/zebra'])
    await undo.click()
    await expect(picture).toBeVisible()
    await saveAs(['https://example.com/zebra', 'picture'])
  } finally {
    await closeAndSaveVideo(run, 'docs-undo-relationships')
  }
})

test('docs: deleting a picture of a photo-heavy document saves and clears the history', async () => {
  test.setTimeout(120_000)
  const photo = Buffer.concat([Buffer.from(PNG, 'base64'), randomBytes(1_500_000)])
  const file = await photoDocument(photo)
  const before = await bodyTargets(file)
  const run = await launchShell({
    onboardingSeen: true,
    videoDir: 'docs-undo-photo',
    openFile: file,
    env: { GENOFFICE_NO_FOCUS: '1' },
  })
  try {
    const page = await waitForPageWithUrl(run.app, '://docs/')
    const picture = page.locator('.ProseMirror img[src^="genoffice-docx-media:"]').first()
    await expect(picture).toBeVisible()
    // the save reads a dropped picture this way before it replaces the file
    const size = await picture.evaluate(
      async (img) => (await (await fetch((img as HTMLImageElement).src)).arrayBuffer()).byteLength,
    )
    expect(size).toBe(photo.length)
    await picture.click()
    await page.keyboard.press('Backspace')
    await expect(picture).toHaveCount(0)
    await page.keyboard.press('ControlOrMeta+s')
    await expect.poll(() => bodyTargets(file).catch(() => null)).toHaveLength(before.length - 1)
    await expect(page.getByRole('button', { name: /^Undo/ }).first()).toBeDisabled()
    // and the document goes on saving
    await page.locator('.ProseMirror p').first().click()
    await page.keyboard.type('Later ')
    await page.keyboard.press('ControlOrMeta+s')
    await expect
      .poll(async () =>
        (await JSZip.loadAsync(await readFile(file))).file('word/document.xml')!.async('string'),
      )
      .toContain('Later')
    expect(await bodyTargets(file)).toHaveLength(before.length - 1)
  } finally {
    await closeAndSaveVideo(run, 'docs-undo-photo')
  }
})
