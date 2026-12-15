import { test, expect } from '@playwright/test'
import { mkdir, readFile, utimes, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { launchShell, closeAndSaveVideo, gotoRecent } from './helpers'

test('Home removes recent entries without deleting the documents', async () => {
  const userDataDir = test.info().outputPath('profile')
  await mkdir(userDataDir, { recursive: true })
  const files = ['Notes.md', 'Agenda.md'].map((name) => join(userDataDir, name))
  for (const file of files) await writeFile(file, 'Keep this document')
  const recent = join(userDataDir, 'recent.json')
  await writeFile(recent, JSON.stringify(files))
  const launched = await launchShell({
    userDataDir,
    onboardingSeen: true,
    lang: 'ko',
    videoDir: 'home-recent-remove',
  })
  try {
    const { page } = launched
    const rows = page.getByTestId('home-recent-row')
    await expect(rows).toHaveCount(2)
    await page.locator('.home-recent-remove').first().click()
    await expect(rows).toHaveCount(1)
    await expect(rows).toContainText('Agenda.md')
    await rows.press('Backspace')
    await expect(page.getByTestId('home-recent-strip')).toHaveCount(0)
    expect(JSON.parse(await readFile(recent, 'utf8'))).toEqual([])
    for (const file of files) expect(await readFile(file, 'utf8')).toBe('Keep this document')
  } finally {
    await closeAndSaveVideo(launched, 'home-recent-remove')
  }
})

test('Recent remembers open order and can sort across pages by actual modification time', async () => {
  const userDataDir = test.info().outputPath('profile')
  await mkdir(userDataDir, { recursive: true })
  const paths = Array.from({ length: 53 }, (_, i) => join(userDataDir, `Note-${i}.md`))
  for (const [i, file] of paths.entries()) {
    await writeFile(file, 'A note')
    // Both ends of the date sort are outside the first page.
    const day = new Date(2025, 0, i === 51 ? 1 : i + 2)
    await utimes(file, day, day)
  }
  await writeFile(join(userDataDir, 'recent.json'), JSON.stringify(paths))
  const run = await launchShell({
    userDataDir,
    onboardingSeen: true,
    lang: 'ko',
    videoDir: 'recent-order',
  })
  try {
    const { page } = run
    await expect(page.getByTestId('home-recent-row').first()).toContainText('Note-0.md')
    await gotoRecent(page)
    const names = page.locator('.recent-list .recent-name')
    await expect(names.first()).toHaveText('Note-0.md')
    const sort = async (name: string) => {
      await page.getByRole('button', { name: '수정한 날짜', exact: true }).click()
      await page.getByRole('menuitemradio', { name, exact: true }).click()
    }
    await sort('최신순')
    await expect(names.first()).toHaveText('Note-52.md', { timeout: 4000 })
    await expect(names.last()).toHaveText('Note-51.md')
    await sort('오래된순')
    await expect(names.first()).toHaveText('Note-51.md')
    await expect(names.last()).toHaveText('Note-52.md')
    await sort('최근에 연 순서')
    await expect(names.first()).toHaveText('Note-0.md')
    await expect(names.last()).toHaveText('Note-52.md')
    expect(JSON.parse(await readFile(join(userDataDir, 'recent.json'), 'utf8'))).toEqual(paths)
  } finally {
    await closeAndSaveVideo(run, 'recent-order')
  }
})
