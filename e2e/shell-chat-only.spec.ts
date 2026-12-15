import { test, expect } from '@playwright/test'
import { EDITOR_AI_ENTRIES_ENABLED } from '../packages/ui/src/features'
import { closeAndSaveVideo, launchShell, newFromQuickStart, waitForPageWithUrl } from './helpers'

test.skip(EDITOR_AI_ENTRIES_ENABLED, 'requires the shared chat layout')

for (const [extension, editor] of [
  ['docx', 'docs'],
  ['xlsx', 'sheets'],
  ['pptx', 'slides'],
  ['pdf', 'pdf'],
  ['md', 'markdown'],
  ['html', 'html'],
] as const) {
  test(editor + ' uses a single chat and keeps the draft across hide and show', async () => {
    const videoDir = 'shared-chat-' + editor
    const run = await launchShell({
      videoDir,
      onboardingSeen: true,
      settings: { analyticsEnabled: false },
    })
    try {
      const { page } = run
      await newFromQuickStart(page, extension)
      const content = await waitForPageWithUrl(run.app, '://' + editor + '/')
      const toggle = page.locator('.tab-chat-btn')
      await expect(toggle).toBeEnabled()
      await expect(content.locator('body')).toBeVisible()
      if (editor === 'pdf') {
        await content.locator('.ribbon-tab', { hasText: /^View$/ }).click()
        await expect(content.getByRole('button', { name: 'Select region for AI' })).toHaveCount(0)
      }
      if (editor === 'docs') await expect(content.locator('.ProseMirror').first()).toBeVisible()
      const embedded = content.locator('.ai-input-box textarea:visible, .ai-scope-only-btn:visible')
      await expect(embedded).toHaveCount(0)
      if ((await toggle.getAttribute('aria-pressed')) !== 'true') await toggle.click()
      const draft = page.locator('.kb-ask textarea:visible')
      await expect(draft).toHaveCount(1)
      await draft.fill('Keep this draft')
      await toggle.click()
      await expect(draft).toHaveCount(0)
      await expect(embedded).toHaveCount(0)
      await toggle.click()
      await expect(draft).toHaveValue('Keep this draft')
    } finally {
      await closeAndSaveVideo(run, videoDir)
    }
  })
}
