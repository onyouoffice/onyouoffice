import { expect, test } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { PDFDocument } from 'pdf-lib'
import { closeAndSaveVideo, launchShell, waitForPageWithUrl } from './helpers'

test('PDF text insertion keeps keyboard focus, supports Korean composition and cancels safely', async () => {
  const file = test.info().outputPath('notes.pdf')
  const doc = await PDFDocument.create()
  doc.addPage([612, 792])
  await writeFile(file, await doc.save())
  const run = await launchShell({
    onboardingSeen: true,
    lang: 'ko',
    openFile: file,
    videoDir: 'pdf-insert-dialog',
  })
  try {
    const page = await waitForPageWithUrl(run.app, '://pdf/')
    const insert = page.getByRole('button', { name: '텍스트 삽입', exact: true }).first()
    await insert.click()
    const field = page.locator('.pdf-modal-textarea')
    await expect(field).toBeFocused()
    await field.press('Shift+Tab')
    const modal = page.locator('.pdf-modal')
    await expect(modal.locator('.pdf-modal-btn:not(.primary)')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(field).toBeFocused()
    await expect(page.getByRole('dialog', { name: '텍스트 삽입' })).toBeVisible()
    await field.fill('회의 안내')
    await field.dispatchEvent('keydown', { key: 'Escape', isComposing: true })
    await expect(field).toHaveValue('회의 안내')
    const color = modal.locator('.pdf-color-trigger')
    await color.click()
    await expect(color).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Escape')
    await expect(color).toHaveAttribute('aria-expanded', 'false')
    await expect(field).toHaveValue('회의 안내')
    await page.keyboard.press('Escape')
    await expect(modal).toHaveCount(0)
    await expect(insert).toBeFocused()
    await insert.press('Enter')
    await expect(field).toHaveValue('')
    await page.keyboard.press('Escape')
  } finally {
    await closeAndSaveVideo(run, 'pdf-insert-dialog')
  }
})

test('Escape closes PDF ribbon and context menus without leaving the active drawing tool', async () => {
  const file = test.info().outputPath('tools.pdf')
  const doc = await PDFDocument.create()
  doc.addPage([612, 792])
  await writeFile(file, await doc.save())
  const run = await launchShell({
    onboardingSeen: true,
    openFile: file,
    videoDir: 'pdf-dismiss-tools',
  })
  try {
    const page = await waitForPageWithUrl(run.app, '://pdf/')
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    const palette = page.locator('.pdf-color-popover')
    const highlight = page.locator('.rb-highlight-caret')
    await highlight.click()
    await expect(palette).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(palette).toHaveCount(0, { timeout: 3000 })
    await expect(highlight).toHaveAttribute('aria-expanded', 'false')
    await expect(highlight).toBeFocused()
    const convert = button('PDF Converter')
    await convert.click()
    await expect(convert).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Escape')
    await expect(convert).toHaveAttribute('aria-expanded', 'false')
    await expect(convert).toBeFocused()
    const thumb = page.locator('.pdf-thumb-box').first()
    await thumb.click({ button: 'right' })
    await expect(page.locator('.thumb-menu')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('.thumb-menu')).toHaveCount(0)
    await button('Annotate').click()
    const draw = button('Draw')
    await draw.click()
    await expect(draw).toHaveClass(/active/)
    for (const name of ['Thickness', 'Color']) {
      const trigger = page
        .locator('.rb-drop-wrap > .rb-big')
        .filter({ hasText: new RegExp('^' + name + '$') })
      await trigger.click()
      await expect(trigger).toHaveAttribute('aria-expanded', 'true')
      await page.keyboard.press('Escape')
      await expect(trigger).toHaveAttribute('aria-expanded', 'false')
      await expect(trigger).toBeFocused()
      await expect(draw).toHaveClass(/active/)
    }
    await page.keyboard.press('Escape')
    await expect(draw).not.toHaveClass(/active/)
  } finally {
    await closeAndSaveVideo(run, 'pdf-dismiss-tools')
  }
})
