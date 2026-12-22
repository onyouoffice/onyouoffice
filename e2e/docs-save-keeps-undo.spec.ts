import { expect, test } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { copyFile, mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { closeAndSaveVideo, launchShell, waitForPageWithUrl } from './helpers'

const FIXTURE = resolve(
  __dirname,
  '../apps/docs/tests/pagination-corpus/docx/01-simple-english.docx',
)
const documentXml = (path: string) =>
  execFileSync('unzip', ['-p', path, 'word/document.xml']).toString()

/**
 * Pasted text has no font of its own and reads back from the saved file with its
 * style's marks. That difference alone used to empty the undo history on save.
 */
test('docs: a paste can still be undone after saving, and the file follows', async () => {
  test.setTimeout(120_000)
  const scratch = await mkdtemp(join(tmpdir(), 'genoffice-docs-save-undo-'))
  const file = join(scratch, 'Paste.docx')
  await copyFile(FIXTURE, file)
  const run = await launchShell({
    onboardingSeen: true,
    videoDir: 'docs-save-keeps-undo',
    openFile: file,
    env: { GENOFFICE_NO_FOCUS: '1' },
  })
  try {
    const page = await waitForPageWithUrl(run.app, '://docs/')
    const body = page.locator('.ProseMirror').first()
    await body.locator('p').first().click()
    await page.keyboard.press('End')
    // page gaps move with the layout: compare the paragraphs, not the rendered blank lines
    const words = async () => (await body.innerText()).split(/\s+/).filter(Boolean)
    const before = await words()
    await body.evaluate((element) => {
      const data = new DataTransfer()
      data.setData('text/html', '<p>Zebra <b>crossing</b></p><p>Second line</p>')
      data.setData('text/plain', 'Zebra crossing\nSecond line')
      element.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
      )
    })
    await expect(body).toContainText('crossing')
    await page.keyboard.press('ControlOrMeta+s')
    await expect.poll(() => documentXml(file)).toContain('crossing')
    const undo = page.getByRole('button', { name: /^Undo/ }).first()
    await expect(undo).toBeEnabled()
    // the save has been read back once the document no longer counts as edited
    await page.waitForTimeout(1500)
    await expect(undo).toBeEnabled()

    await page.keyboard.press('ControlOrMeta+z')
    await expect(body).not.toContainText('crossing')
    expect(await words()).toEqual(before)
    await page.keyboard.press('ControlOrMeta+s')
    await expect.poll(() => documentXml(file)).not.toContain('crossing')
  } finally {
    await closeAndSaveVideo(run, 'docs-save-keeps-undo')
  }
})
