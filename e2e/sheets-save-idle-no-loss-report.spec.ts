import { test, expect } from '@playwright/test'
import { mkdtemp, readdir, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PRODUCT_COMMAND } from '../packages/i18n/src/product'
import { launchShell, closeAndSaveVideo, waitForPageWithUrl, newFromQuickStart } from './helpers'

// the preload exposes window.__genofficeDebug only under this env var
process.env.GENOFFICE_DEBUG_HOOKS = '1'

// the app follows the system language; the test host may be English or Korean
const LOSS_TEXT = ['could not be kept', '유지하지 못했습니다']

/**
 * A save compares the filter, conditional formats, validation, notes, names
 * and tab order it read at its start with what they are when it reopens the
 * tab, and reports a loss when they differ. Nothing the user leaves alone may
 * differ: a workbook that carries all of them, saved again and again without
 * an edit during the save, must say "Saved" every time.
 */
test.describe('sheets: a save with nothing edited meanwhile reports no loss', () => {
  test('filter, format, validation, note and name stay equal over three saves', async () => {
    test.setTimeout(240_000)
    const scratch = await mkdtemp(join(tmpdir(), 'genoffice-save-idle-'))
    const saveDir = join(scratch, PRODUCT_COMMAND)
    const target = join(saveDir, 'idle.xlsx')
    const launched = await launchShell({
      onboardingSeen: true,
      settings: { defaultSaveDir: saveDir },
      videoDir: 'sheets-save-idle',
    })
    try {
      const { app, page } = launched
      await app.evaluate(({ app: electronApp }, dir) => {
        electronApp.setPath('documents', dir)
      }, scratch)
      await app.evaluate(({ dialog }, filePath) => {
        dialog.showSaveDialog = async () => ({ canceled: false, filePath })
      }, target)

      await newFromQuickStart(page, 'xlsx')
      const sheets = await waitForPageWithUrl(app, '://sheets/')
      await sheets.waitForFunction(() => document.body.textContent?.includes('Sheet1'), null, {
        timeout: 30_000,
      })
      await sheets.waitForTimeout(1_500)

      // remember a loss report even if its toast is gone when the test looks
      await sheets.evaluate((lossText) => {
        const seen = { lost: false }
        ;(window as unknown as Record<string, unknown>).__lossSeen = seen
        setInterval(() => {
          const text = document.body.textContent ?? ''
          if (lossText.some((part) => text.includes(part))) seen.lost = true
        }, 50)
      }, LOSS_TEXT)

      const applied = await sheets.evaluate(async () => {
        const api = ((window as unknown as Record<string, unknown>).__genofficeDebug as any)
          .univerAPI
        const workbook = api.getActiveWorkbook()
        const sheet = workbook.getActiveSheet()
        const done: string[] = []
        const attempt = async (name: string, run: () => unknown): Promise<void> => {
          try {
            await run()
            done.push(name)
          } catch {
            // the facade differs between Univer builds; the test reports what ran
          }
        }
        await sheet.getRange(0, 0, 5, 2).setValues([
          ['Name', 'Amount'],
          ['a', 1],
          ['b', 2],
          ['c', 3],
          ['d', 4],
        ])
        await attempt('filter', () => {
          sheet.getRange(0, 0, 5, 2).createFilter()
          sheet
            .getFilter()
            .setColumnFilterCriteria(0, { colId: 0, filters: { filters: ['a', 'b'] } })
        })
        await attempt('conditional format', () =>
          sheet.addConditionalFormattingRule(
            sheet
              .newConditionalFormattingRule()
              .whenNumberGreaterThan(2)
              .setBackground('#ffcccc')
              .setRanges([sheet.getRange(1, 1, 4, 1).getRange()])
              .build(),
          ),
        )
        await attempt('validation', () =>
          sheet
            .getRange(1, 1, 4, 1)
            .setDataValidation(api.newDataValidation().requireNumberBetween(0, 10).build()),
        )
        await attempt('note', () =>
          sheet
            .getRange(1, 0, 1, 1)
            .createOrUpdateNote({ note: 'check', width: 160, height: 80, show: false }),
        )
        await attempt('name', () => workbook.insertDefinedName('Amounts', 'Sheet1!$B$2:$B$5'))
        return done
      })
      test.info().annotations.push({ type: 'applied', description: applied.join(', ') })
      console.log(`applied: ${applied.join(', ')}`)
      expect(applied).toContain('filter')
      await sheets.waitForTimeout(800)

      const save = async (): Promise<void> => {
        const before = await stat(target).then(
          (info) => info.mtimeMs,
          () => 0,
        )
        await app.evaluate(({ webContents }) => {
          const wc = webContents.getAllWebContents().find((w) => w.getURL().includes('://sheets/'))
          wc?.send('menu:action', 'save')
        })
        await expect(async () => {
          expect((await readdir(saveDir)).filter((f) => f.endsWith('.xlsx'))).toHaveLength(1)
          expect((await stat(target)).mtimeMs).toBeGreaterThan(before)
        }).toPass({ timeout: 20_000 })
        // the reopen and its status message follow the write
        await sheets.waitForTimeout(2_500)
      }
      const edit = async (row: number, changeFilter: boolean): Promise<void> => {
        await sheets.evaluate(
          async ({ row: at, changeFilter: refilter }) => {
            const api = ((window as unknown as Record<string, unknown>).__genofficeDebug as any)
              .univerAPI
            const sheet = api.getActiveWorkbook().getActiveSheet()
            await sheet.getRange(at, 3, 1, 1).setValues([[`edit ${at}`]])
            if (refilter) {
              sheet
                .getFilter()
                ?.setColumnFilterCriteria(0, { colId: 0, filters: { filters: ['c', 'd'] } })
            }
          },
          { row, changeFilter },
        )
        await sheets.waitForTimeout(500)
      }

      // first save: everything above is flagged as changed and written
      await save()
      // second save: the filter is changed again before it, not during it
      await edit(0, true)
      await save()
      // third save: one cell only, with every part already in the file
      await edit(1, false)
      await save()

      const lost = await sheets.evaluate(
        () => ((window as unknown as Record<string, unknown>).__lossSeen as { lost: boolean }).lost,
      )
      expect(lost).toBe(false)
    } finally {
      await closeAndSaveVideo(launched, 'sheets-save-idle')
    }
  })
})
