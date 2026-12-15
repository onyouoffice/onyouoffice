import { test, expect } from '@playwright/test'
import {
  launchShell,
  closeAndSaveVideo,
  screenshotPath,
  expectOnHome,
  gotoRecent,
  sidebarPages,
} from './helpers'
import { TEMPLATES_ENABLED } from '../packages/ui/src/features'

test.describe('home screen', () => {
  test('opens on Home, with Quick start under Recent and the tab bar', async () => {
    const launched = await launchShell({ onboardingSeen: true, videoDir: 'home-basics' })
    const { page } = launched
    try {
      // Home is the launch view: greeting, the chat composer and, with the template
      // gallery on (TEMPLATES_ENABLED), Featured templates
      await expectOnHome(page)
      await expect(page.getByTestId('home-quick-create')).toBeVisible()
      await expect(page.locator('.home-chat-view .hero-title')).toBeVisible()
      await expect(page.locator('.home-chat-view .kb-ask textarea')).toBeVisible()
      const featured = page.locator('.featured-templates .template-card')
      if (TEMPLATES_ENABLED) await expect(featured.first()).toBeVisible()
      else await expect(featured).toHaveCount(0)

      await expect(page.locator('.tab-bar .tab-item.tab-home')).toBeVisible()
      await page.screenshot({ path: screenshotPath('home-overview') })

      // Recent holds Quick start: one create card per kind, Open file beside them
      await gotoRecent(page)
      const cards = page.locator('main.content .quick-card')
      await expect(cards).toHaveCount(6)
      for (const [index, sub] of ['.docx', '.xlsx', '.pptx', '.md', '.html', '.pdf'].entries()) {
        await expect(cards.nth(index).locator('.quick-sub')).toHaveText(sub)
      }
      await expect(cards.first()).toContainText('Document')
      await page.screenshot({ path: screenshotPath('home-recent-quick-start') })
    } finally {
      await closeAndSaveVideo(launched, 'home-basics')
    }
  })

  test('renders localized UI when GENOFFICE_LANG=zh-CN', async () => {
    const launched = await launchShell({
      onboardingSeen: true,
      lang: 'zh-CN',
      videoDir: 'home-zh-cn',
    })
    const { page } = launched
    try {
      // the Home item sits above Recent in the Chinese UI too
      await expect(sidebarPages(page).locator('.nav-label').first()).toHaveText('主页')
      await expect(sidebarPages(page).locator('.nav-label').nth(1)).toHaveText('最近')
      await page.screenshot({ path: screenshotPath('home-zh-cn') })
    } finally {
      await closeAndSaveVideo(launched, 'home-zh-cn')
    }
  })
})
