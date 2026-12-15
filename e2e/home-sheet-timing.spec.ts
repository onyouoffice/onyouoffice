import { expect, test } from '@playwright/test'
import { defaultAiSettings, resolveCustomEndpoints } from '@genoffice/ai-provider'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { type AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { closeAndSaveVideo, launchShell } from './helpers'

test('a count sheet uses one request and retains the Home clock in the document', async () => {
  const userDataDir = await mkdtemp(join(tmpdir(), 'genoffice-sheet-time-'))
  let requests = 0
  let respond!: () => void
  const ready = new Promise<void>((resolve) => {
    respond = resolve
  })
  const server = createServer(async (req, res) => {
    if (req.method !== 'POST') return res.writeHead(404).end()
    req.resume()
    requests++
    await ready
    const content = JSON.stringify({
      title: '재고',
      headers: ['품목', '수량'],
      items: [
        ['연필', 4],
        ['노트', 8],
      ],
      total: null,
    })
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(
      JSON.stringify({
        choices: [{ message: { role: 'assistant', content }, finish_reason: 'stop' }],
      }),
    )
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const settings = defaultAiSettings()
  settings.provider = 'custom'
  settings.providers.custom = {
    apiKey: 'stub',
    model: 'stub-model',
    baseUrl: 'http://127.0.0.1:' + (server.address() as AddressInfo).port + '/v1',
  }
  await writeFile(
    join(userDataDir, 'ai-settings.json'),
    JSON.stringify(resolveCustomEndpoints(settings)),
  )
  const run = await launchShell({
    userDataDir,
    onboardingSeen: true,
    lang: 'ko',
    settings: { theme: 'dark', analyticsEnabled: false },
    videoDir: 'home-sheet-timing',
  })
  try {
    await run.page.clock.install()
    const panel = run.page.locator('.kb-ask')
    const box = panel.locator('textarea')
    await box.fill('연필 4개, 노트 8개를 품목과 수량 두 열로 정리한 새 스프레드시트를 만들어 줘.')
    await box.press('Enter')
    const timer = panel.locator('.kb-ask-elapsed')
    await expect(timer).toHaveText(/^[1-9]\d*초$/)
    const before = parseInt(await timer.innerText(), 10)
    respond()
    await expect(panel.locator('.kb-ask-assistant')).toContainText('재고.xlsx · A1:B3', {
      timeout: 20000,
    })
    await expect(panel.locator('.kb-ask-steps-line.running')).toHaveCount(0)
    await expect(timer).toHaveCount(1)
    const final = await timer.innerText()
    expect(parseInt(final, 10)).toBeGreaterThanOrEqual(before)
    const review = run.page.locator('.kb-review')
    await expect(review.locator('summary')).toHaveText('변경 전후 비교')
    await expect(review.locator('.kb-review-discard')).toHaveText('수정 취소')
    await review.screenshot({ path: test.info().outputPath('sheet-review.png') })
    await run.page.locator('.tab-bar').screenshot({ path: test.info().outputPath('tabs.png') })
    const home = await run.page.locator('.tab-home').boundingBox()
    const sheet = await run.page.locator('.tab-item.active:not(.tab-home)').boundingBox()
    expect(sheet!.x - (home!.x + home!.width)).toBeCloseTo(5, 0)
    await run.page.clock.runFor(2100)
    expect(await timer.innerText()).toBe(final)
    const draft = '수량을 다시 확인해 줘'
    await box.fill(draft)
    const column = run.page.locator('.chat-column')
    const plus = column.getByRole('button', { name: '새 대화', exact: true })
    const conversations = column.getByRole('tab')
    await plus.click()
    await expect(box).toHaveValue('')
    await expect(conversations).toHaveCount(2)
    await expect(conversations.first()).toContainText('연필')
    // Visiting the previous chat before typing does not lose the blank tab.
    await plus.click()
    await conversations.first().click()
    await expect(box).toHaveValue(draft)
    await expect(conversations.last()).toHaveText('새 대화')
    await conversations.last().click()
    await box.fill('다음 달 재고')
    await plus.click()
    await expect(box).toHaveValue('')
    await expect(conversations).toHaveCount(2)
    const list = column.getByRole('button', { name: '대화 목록' })
    await list.click()
    const items = column.getByRole('menuitemradio')
    await expect(items).toHaveCount(3)
    await run.page.keyboard.press('Escape')
    await expect(list).toBeFocused()
    await list.press('ArrowDown')
    await expect(items).toHaveCount(3)
    await run.page.keyboard.press('Shift+Tab')
    await expect(items).toHaveCount(0)
    await expect(conversations.last()).toBeFocused()
    await list.click()
    await items.filter({ hasText: '연필' }).click()
    await expect(box).toHaveValue(draft)
    await expect(column.locator('.kb-review')).toBeVisible()
    await expect(timer).toHaveText(final)
    await list.click()
    await items.filter({ hasText: '다음 달 재고' }).click()
    await expect(box).toHaveValue('다음 달 재고')
    await conversations.filter({ hasText: '연필' }).click()
    await expect(box).toHaveValue(draft)
    const expand = column.getByRole('button', { name: '채팅만 보기' })
    await expect(expand.locator('span')).toBeVisible()
    await expand.click()
    await expect(run.page.locator('.home-chat-view .kb-ask-assistant')).toContainText(
      '재고.xlsx · A1:B3',
    )
    await expect(run.page.locator('.home-chat-view textarea')).toHaveValue(draft)
    await run.page.locator('.tab-item:not(.tab-home)').first().click()
    await expect(run.page.locator('.chat-column .kb-review')).toBeVisible()
    await expect(run.page.locator('.chat-column textarea')).toHaveValue(draft)
    await expect(conversations).toHaveCount(2)
    await expect(timer).toHaveText(final)
    expect(requests).toBe(1)
  } finally {
    respond()
    server.close()
    await closeAndSaveVideo(run, 'home-sheet-timing')
  }
})
