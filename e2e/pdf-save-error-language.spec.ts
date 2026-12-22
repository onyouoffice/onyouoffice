import { expect, test } from '@playwright/test'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PDFDocument } from 'pdf-lib'
import { closeAndSaveVideo, launchShell, waitForPageWithUrl } from './helpers'

async function pdf(withField: boolean): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const page = doc.addPage([612, 792])
  if (withField) {
    doc.getForm().createTextField('name').addToPage(page, { x: 72, y: 600, width: 200, height: 24 })
  }
  return doc.save({ useObjectStreams: false })
}

/** The form field a pending edit points at went away in another program. */
test('pdf: a form field that can no longer be found is reported in the UI language', async () => {
  const file = join(await mkdtemp(join(tmpdir(), 'genoffice-pdf-save-error-')), 'form.pdf')
  await writeFile(file, await pdf(true))
  const run = await launchShell({
    onboardingSeen: true,
    videoDir: 'pdf-save-error-language',
    openFile: file,
    lang: 'ko',
    env: { GENOFFICE_NO_FOCUS: '1' },
  })
  try {
    const page = await waitForPageWithUrl(run.app, '://pdf/')
    await page.getByRole('button', { name: '양식 디자인', exact: true }).click()
    const field = page.locator('.pdf-formdesign-field.is-existing')
    await field.click()
    await page.keyboard.press('Delete')
    await expect(field).toHaveCount(0)

    const changed = Buffer.from(await pdf(false))
    await writeFile(file, changed)
    await page.keyboard.press('ControlOrMeta+s')
    await expect(
      page.getByText(
        '저장 실패: PDF 양식 필드 하나를 찾을 수 없어 변경 사항을 저장하지 않았습니다.',
      ),
    ).toBeVisible()
    await expect(page.locator('body')).not.toContainText('could not be identified')
    expect((await readFile(file)).equals(changed)).toBe(true)
  } finally {
    await closeAndSaveVideo(run, 'pdf-save-error-language')
  }
})
