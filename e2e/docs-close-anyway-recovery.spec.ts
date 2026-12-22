import { expect, test } from '@playwright/test'
import { copyFile, mkdtemp, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { closeAndSaveVideo, launchShell, waitForPageWithUrl } from './helpers'

const FIXTURE = resolve(
  __dirname,
  '../apps/docs/tests/pagination-corpus/docx/01-simple-english.docx',
)

/** Close Anyway on a hung document used to delete the periodic recovery copy. */
test('docs: Close Anyway on a hung document keeps its recovery copy for the next open', async () => {
  test.setTimeout(150_000)
  const scratch = await mkdtemp(join(tmpdir(), 'genoffice-docs-close-anyway-'))
  const file = join(scratch, 'Hung.docx')
  await copyFile(FIXTURE, file)
  const run = await launchShell({
    onboardingSeen: true,
    videoDir: 'docs-close-anyway-recovery',
    env: { GENOFFICE_NO_FOCUS: '1' },
  })
  const open = () =>
    run.page.evaluate(
      (path) =>
        (window as unknown as { aiOffice: { openPath(p: string): Promise<unknown> } }).aiOffice //
          .openPath(path),
      file,
    )
  try {
    // answer every native question by its button and keep what was asked
    await run.app.evaluate(({ dialog }) => {
      const asked: string[] = []
      ;(globalThis as { asked?: string[] }).asked = asked
      dialog.showMessageBox = (async (...args: unknown[]) => {
        const options = args.at(-1) as { message: string; buttons: string[] }
        asked.push(options.message)
        const response = options.buttons.findIndex((b) => /Close Anyway|Restore/.test(b))
        return { response: Math.max(response, 0), checkboxChecked: false }
      }) as typeof dialog.showMessageBox
    })
    const asked = () => run.app.evaluate(() => (globalThis as { asked?: string[] }).asked!)

    await run.page.getByTestId('home-quick-create').waitFor()
    await open()
    const page = await waitForPageWithUrl(run.app, '://docs/')
    await page.locator('.ProseMirror p').first().click()
    await page.keyboard.type('Rescued words ')
    const copies = () =>
      readdir(join(run.userDataDir, 'docs-autosave'))
        .then((names) => names.filter((name) => name.endsWith('.docx')))
        .catch(() => [])
    await expect.poll(copies, { timeout: 45_000 }).toHaveLength(1)

    void page
      .evaluate(() => {
        const end = Date.now() + 20_000
        while (Date.now() < end);
      })
      .catch(() => {})
    await run.page.locator('.tab-close').last().click()
    await expect.poll(asked, { timeout: 15_000 }).toHaveLength(1)
    expect((await asked())[0]).toContain('not responding')
    await expect(run.page.locator('.tab-close')).toHaveCount(0)
    expect(await copies()).toHaveLength(1)

    await open()
    await expect.poll(asked, { timeout: 15_000 }).toHaveLength(2)
    await expect
      .poll(
        async () => {
          for (const p of run.app.windows()) {
            if (p === page || !p.url().includes('://docs/')) continue
            const text = await p
              .locator('.ProseMirror')
              .first()
              .innerText()
              .catch(() => '')
            if (text.includes('Rescued words')) return true
          }
          return false
        },
        { timeout: 20_000 },
      )
      .toBe(true)
  } finally {
    await closeAndSaveVideo(run, 'docs-close-anyway-recovery')
  }
})
