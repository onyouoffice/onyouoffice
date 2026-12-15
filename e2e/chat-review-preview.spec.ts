import { expect, test } from '@playwright/test'
import { Document, Packer, Paragraph } from 'docx'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { closeAndSaveVideo, launchShell, waitForPageWithUrl } from './helpers'

for (const theme of ['light', 'dark']) {
  test('compare a local chat edit before saving · ' + theme, async () => {
    const profile = test.info().outputPath('profile')
    const folder = join(profile, 'Documents')
    await mkdir(folder, { recursive: true })
    const file = join(folder, 'Report.docx')
    const original = await Packer.toBuffer(
      new Document({
        creator: 'Emma Collins',
        sections: [{ children: [new Paragraph('Report Alpha')] }],
      }),
    )
    await writeFile(file, original)
    // Exact text replacement runs locally. No remote provider is needed.
    await writeFile(
      join(profile, 'ai-settings.json'),
      JSON.stringify({
        provider: 'custom',
        providers: {
          custom: { apiKey: 'stub', model: 'Local QA', baseUrl: 'http://127.0.0.1:1/v1' },
        },
      }),
    )
    const launched = await launchShell({
      userDataDir: profile,
      onboardingSeen: true,
      lang: theme === 'dark' ? 'ko' : 'en',
      settings: { theme, defaultSaveDir: folder },
      videoDir: 'chat-review-' + theme,
    })
    const { page, app } = launched
    try {
      await expect(page.getByTestId('home-quick-create')).toBeVisible()
      await page.evaluate((path) => window.aiOffice.openPath(path), file)
      const doc = await waitForPageWithUrl(app, '://docs/')
      await expect(doc.locator('.ProseMirror').first()).toContainText('Report Alpha')
      await page.locator('.tab-chat-btn').click()
      const input = page.locator('textarea:visible').first()
      await input.fill('Replace "Alpha" with "Beta"')
      await input.press('Enter')
      const summary = page.locator('.kb-comparison summary')
      await expect(summary).toBeVisible()
      const undo = page.locator('.kb-review-discard')
      const label = theme === 'dark' ? '수정 취소' : 'Undo edits'
      await expect(summary).toHaveText(theme === 'dark' ? '변경 전후 비교' : 'Compare changes')
      await expect(undo).toHaveText(label)
      await expect(undo).toHaveAccessibleName(label + ' · Report.docx')
      await summary.focus()
      await summary.press('Enter')
      await expect(page.locator('.kb-change-old bdi')).toHaveText('Report Alpha')
      await expect(page.locator('.kb-change-new bdi')).toHaveText('Report Beta')
      expect((await readFile(file)).equals(original)).toBe(true)
      await undo.click()
      await expect(doc.locator('.ProseMirror').first()).toContainText('Report Alpha')
      await expect(summary).toHaveCount(0)
      expect((await readFile(file)).equals(original)).toBe(true)
    } finally {
      await closeAndSaveVideo(launched, 'chat-review-' + theme)
    }
  })
}
