import { UPDATE_CHANNELS } from '../apps/shell/src/shared/update-api'
import { expect, test } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  closeAndSaveVideo,
  gotoRecent,
  launchShell,
  screenshotPath,
  sidebarPages,
  waitForPageWithUrl,
} from './helpers'

test('Home links to the repository without resolving the star invitation', async () => {
  const run = await launchShell({
    onboardingSeen: true,
    videoDir: 'home-github',
    settings: { analyticsEnabled: false, theme: 'dark', silentInstallUpdate: false },
    env: { GENOFFICE_FORCE_STAR_PROMPT: '1' },
  })
  const { app, page, userDataDir } = run
  try {
    await app.evaluate(({ shell }) => {
      shell.openExternal = async (url) => {
        Object.assign(globalThis, { openedRepository: url })
      }
    })
    const github = page.getByRole('button', { name: 'View on GitHub' })
    await expect(github).toBeVisible()
    await expect(page.locator('.tab-feedback-btn + .tab-github-btn')).toBeVisible()
    await expect(page.locator('.star-prompt')).toBeVisible()
    await github.click()
    await expect
      .poll(() => app.evaluate(() => Reflect.get(globalThis, 'openedRepository')))
      .toBe('https://github.com/onyouoffice/onyouoffice')
    await expect(page.locator('.star-prompt')).toBeVisible()
    expect(await page.evaluate(() => window.aiOffice.getSilentInstallUpdate())).toBe(false)
    await page.screenshot({ path: screenshotPath('home-github') })
    await gotoRecent(page)
    await expect(github).toBeHidden()
    await expect(page.locator('.star-prompt')).toBeHidden()
    await page.locator('.nav-item').filter({ hasText: 'Plugins' }).click()
    await expect(github).toBeHidden()
    await sidebarPages(page).first().click()
    await expect(github).toBeVisible()
    const file = join(userDataDir, 'sample.md')
    await writeFile(file, '# Sample')
    await page.evaluate((path) => window.aiOffice.openPath(path), file)
    await waitForPageWithUrl(app, '://markdown/')
    await expect(github).toHaveCount(0)
    await expect(page.locator('.tab-feedback-btn')).toBeVisible()
    await page.locator('.tab-home').click()
    await expect(github).toBeVisible()
  } finally {
    await closeAndSaveVideo(run, 'home-github')
  }
})

test('the ready indicator opens an install confirmation without restarting', async () => {
  const run = await launchShell({
    onboardingSeen: true,
    videoDir: 'update-ready',
    lang: 'ko',
    settings: { analyticsEnabled: false, theme: 'light' },
    env: { GENOFFICE_FAKE_UPDATE: '9.9.9' },
  })
  const { app, page } = run
  try {
    expect(await page.evaluate(() => window.aiOffice.getSilentInstallUpdate())).toBe(true)
    const ready = page.locator('.tab-update-ready')
    const dialog = await waitForPageWithUrl(app, 'update.html')
    await expect(ready).toHaveCount(0)
    await dialog.locator('#action').click()
    await expect(ready).toHaveAccessibleName('업데이트 준비 완료')
    await expect(ready).toHaveAttribute('title', /9\.9\.9/)
    await dialog.locator('#later').click()
    await expect.poll(() => dialog.isClosed()).toBe(true)
    await page.screenshot({ path: screenshotPath('home-update-ready') })
    await ready.click()
    const confirm = await waitForPageWithUrl(app, 'update.html')
    await expect(confirm.locator('#ver-new')).toHaveText('v9.9.9')
    await expect(confirm.locator('#action')).toBeVisible()
    await confirm.locator('#later').click()
    await expect(ready).toBeVisible()
  } finally {
    await closeAndSaveVideo(run, 'update-ready')
  }
})

test('a compact window keeps the star invitation clear of file and setup actions', async () => {
  const run = await launchShell({
    onboardingSeen: true,
    videoDir: 'home-compact-star',
    settings: {
      analyticsEnabled: false,
      windowBounds: { x: 30, y: 40, width: 720, height: 550, maximized: false },
    },
    env: { GENOFFICE_FORCE_STAR_PROMPT: '1' },
  })
  const { page, app } = run
  try {
    await expect(page.locator('.home-quick-tile')).toHaveCount(6)
    await expect.poll(() => page.evaluate(() => innerWidth)).toBe(720)
    await expect(page.locator('.star-prompt')).toBeHidden()
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(1280, 800))
    await expect(page.locator('.star-prompt')).toBeVisible()
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(720, 550))
    await expect(page.locator('.star-prompt')).toBeHidden()
    await page.locator('.ai-setup-primary').click({ timeout: 3500 })
    await expect(page.locator('.star-prompt')).toBeHidden()
    await expect(page.locator('.ai-setup-actions')).toBeVisible()
    await expect(page.locator('.ai-setup-actions')).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.tab-github-btn')).toBeVisible()
    await page.locator('.ai-setup-secondary').nth(-2).click()
    await expect(page.locator('.set-dialog')).toBeVisible()
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(1024, 720))
    await expect(page.locator('.star-prompt')).toBeHidden()
  } finally {
    await closeAndSaveVideo(run, 'home-compact-star')
  }
})

test('a manual update stays on Home and never claims the package is ready', async () => {
  const run = await launchShell({ onboardingSeen: true, videoDir: 'update-manual', lang: 'ko' })
  const { app, page, userDataDir } = run
  try {
    const main = await app.browserWindow(page)
    const offer = page.locator('.tab-update-available')
    await expect(page.locator('.home-quick-tile')).toHaveCount(6)
    await main.evaluate((win, channel) => {
      win.webContents.send(channel, { phase: 'manual', version: '9.9.9', installOnQuit: false })
    }, UPDATE_CHANNELS.stateChanged)
    await expect(offer).toHaveAccessibleName('업데이트 가능')
    await expect(offer).toHaveAttribute('title', /9\.9\.9/)
    await expect(page.locator('.tab-update-ready')).toHaveCount(0)
    await page.screenshot({ path: screenshotPath('home-update-manual') })
    await gotoRecent(page)
    await expect(offer).toBeHidden()
    await sidebarPages(page).first().click()
    await expect(offer).toBeVisible()
    const file = join(userDataDir, 'sample.md')
    await writeFile(file, '# Sample')
    await page.evaluate((path) => window.aiOffice.openPath(path), file)
    await waitForPageWithUrl(app, '://markdown/')
    await expect(offer).toHaveCount(0)
    await page.locator('.tab-home').click()
    await expect(offer).toBeVisible()
    expect(app.windows().some((win) => win.url().endsWith('update.html'))).toBe(false)
  } finally {
    await closeAndSaveVideo(run, 'update-manual')
  }
})
