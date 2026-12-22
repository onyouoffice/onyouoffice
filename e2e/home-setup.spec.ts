import { expect, test } from '@playwright/test'
import { closeAndSaveVideo, launchShell } from './helpers'

test('sending without a model shows one setup offer and keeps the draft', async () => {
  const run = await launchShell({
    onboardingSeen: true,
    lang: 'ko',
    settings: { analyticsEnabled: false, theme: 'dark' },
    videoDir: 'home-connect',
  })
  const { page } = run
  try {
    const home = page.locator('.kb-ask-home')
    const draft = home.locator('textarea')
    const setup = home.locator('.oy-choose')
    const text = '회의 메모를 세 줄로 요약해 줘.'
    await expect(setup).toHaveCount(0)
    await draft.fill(text)
    await draft.press('Enter')
    await expect(setup).toHaveCount(1)
    await expect(draft).toHaveValue(text)
    await draft.press('Enter')
    await expect(setup).toHaveCount(1)
    // the card keeps its distance from the quick-create cards above it
    const gap = await setup.evaluate((card) => {
      const above = [...document.querySelectorAll('.kb-ask-home button')]
        .filter((b) => b.textContent?.trim() === 'HTML')
        .map((b) => b.getBoundingClientRect().bottom)
      return card.getBoundingClientRect().top - Math.max(...above)
    })
    expect(gap).toBeGreaterThanOrEqual(12)
    expect(gap).toBeLessThan(60)
    await setup.getByRole('button', { name: '로그인', exact: true }).click()
    await expect(page.locator('[role=dialog]')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('[role=dialog]')).toHaveCount(0)
    await setup.getByRole('button', { name: '연결', exact: true }).click()
    await expect(page.locator('.set-dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(draft).toHaveValue(text)
  } finally {
    await closeAndSaveVideo(run, 'home-connect')
  }
})

test('Escape closes each composer menu without changing the message', async () => {
  const run = await launchShell({
    onboardingSeen: true,
    settings: { analyticsEnabled: false },
    videoDir: 'home-escape',
  })
  const { page } = run
  try {
    const home = page.locator('.kb-ask-home')
    const draft = home.locator('textarea')
    const win = await run.app.browserWindow(page)
    await win.evaluate((window) => window.setContentSize(720, 550))
    await draft.fill('Notes')
    const menu = home.locator('.ai-plus-pop, .ai-model-pop, .ai-voice-pop')
    for (const name of [
      'chat-perm-chip',
      'ai-project-chip',
      'ai-plus-btn',
      'ai-model-chip',
      'ai-voice-caret',
    ]) {
      const trigger = home.locator('.' + name)
      await trigger.click()
      await expect(trigger).toHaveAttribute('aria-expanded', 'true')
      await expect(menu).toBeInViewport({ ratio: 1 })
      await page.keyboard.press('Escape')
      await expect(trigger).toHaveAttribute('aria-expanded', 'false')
      await expect(trigger).toBeFocused()
      await expect(draft).toHaveValue('Notes')
    }
  } finally {
    await closeAndSaveVideo(run, 'home-escape')
  }
})
