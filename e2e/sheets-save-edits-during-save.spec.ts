import { test, expect } from '@playwright/test'
import { execSync } from 'node:child_process'
import { mkdtemp, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PRODUCT_COMMAND } from '../packages/i18n/src/product'
import { launchShell, closeAndSaveVideo, waitForPageWithUrl, newFromQuickStart } from './helpers'

// the preload exposes window.__genofficeDebug only under this env var
process.env.GENOFFICE_DEBUG_HOOKS = '1'

// the app follows the system language; the test host may be English or Korean
const LOSS_TEXT = ['could not be kept', '유지하지 못했습니다']
const PENDING_TEXT = ['not saved yet', '아직 저장되지 않았습니다']
const SAVE_DELAY_MS = 3_000

/**
 * A save writes the journal as it stood when it started and then reopens the
 * tab on the written file. A cell typed meanwhile is carried into the
 * reopened session; any other edit cannot be, and the save must say so
 * instead of "Saved". The save request is held back in the main process so
 * the edits land inside the save every time.
 */
test.describe('sheets: edits made while a save is running', () => {
  test('a cell is carried, a row insert and a second filter change are reported', async () => {
    test.setTimeout(300_000)
    const scratch = await mkdtemp(join(tmpdir(), 'genoffice-save-during-'))
    const saveDir = join(scratch, PRODUCT_COMMAND)
    const target = join(saveDir, 'during.xlsx')
    const launched = await launchShell({
      onboardingSeen: true,
      settings: { defaultSaveDir: saveDir },
      videoDir: 'sheets-save-during',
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

      // hold every save request back by `__saveDelayMs` before the real handler
      const wrapped = await app.evaluate(({ ipcMain }) => {
        const handlers = (
          ipcMain as unknown as { _invokeHandlers?: Map<string, (...args: unknown[]) => unknown> }
        )._invokeHandlers
        const original = handlers?.get('workbook:save')
        if (!original) return false
        ipcMain.removeHandler('workbook:save')
        ipcMain.handle('workbook:save', async (...args: unknown[]) => {
          const delay = (globalThis as unknown as { __saveDelayMs?: number }).__saveDelayMs ?? 0
          if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay))
          return original(...args)
        })
        return true
      })
      expect(wrapped).toBe(true)
      const setDelay = (ms: number): Promise<void> =>
        app.evaluate((_electron, value) => {
          ;(globalThis as unknown as { __saveDelayMs?: number }).__saveDelayMs = value
        }, ms)

      await sheets.evaluate(
        ({ loss, pending }) => {
          const seen = { lost: false, pending: false }
          ;(window as unknown as Record<string, unknown>).__saveSeen = seen
          setInterval(() => {
            const text = document.body.textContent ?? ''
            if (loss.some((part) => text.includes(part))) seen.lost = true
            if (pending.some((part) => text.includes(part))) seen.pending = true
          }, 50)
        },
        { loss: LOSS_TEXT, pending: PENDING_TEXT },
      )
      const resetSeen = (): Promise<void> =>
        sheets.evaluate(() => {
          const seen = (window as unknown as Record<string, unknown>).__saveSeen as {
            lost: boolean
            pending: boolean
          }
          seen.lost = false
          seen.pending = false
        })
      const seen = (): Promise<{ lost: boolean; pending: boolean }> =>
        sheets.evaluate(() => ({
          ...((window as unknown as Record<string, unknown>).__saveSeen as {
            lost: boolean
            pending: boolean
          }),
        }))

      type Step = 'seed' | 'cell' | 'late-cell' | 'row' | 'filter-a' | 'filter-b'
      const run = (step: Step): Promise<void> =>
        sheets.evaluate(async (which) => {
          const api = ((window as unknown as Record<string, unknown>).__genofficeDebug as any)
            .univerAPI
          const sheet = api.getActiveWorkbook().getActiveSheet()
          if (which === 'seed') {
            await sheet.getRange(0, 0, 5, 2).setValues([
              ['Name', 'Amount'],
              ['a', 1],
              ['b', 2],
              ['c', 3],
              ['d', 4],
            ])
            sheet.getRange(0, 0, 5, 2).createFilter()
          } else if (which === 'cell') {
            await sheet.getRange(8, 3, 1, 1).setValues([[`edit ${Date.now()}`]])
          } else if (which === 'late-cell') {
            await sheet.getRange(9, 3, 1, 1).setValues([['typed during the save']])
          } else if (which === 'row') {
            await sheet.insertRowsBefore(7, 1)
          } else {
            sheet.getFilter().setColumnFilterCriteria(0, {
              colId: 0,
              filters: { filters: which === 'filter-a' ? ['a', 'b'] : ['c', 'd'] },
            })
          }
        }, step)

      const save = async (during?: Step): Promise<void> => {
        const before = await stat(target).then(
          (info) => info.mtimeMs,
          () => 0,
        )
        await setDelay(during ? SAVE_DELAY_MS : 0)
        await resetSeen()
        await app.evaluate(({ webContents }) => {
          const wc = webContents.getAllWebContents().find((w) => w.getURL().includes('://sheets/'))
          wc?.send('menu:action', 'save')
        })
        if (during) {
          // well inside the held request: the journal is read, the file is not written yet
          await sheets.waitForTimeout(1_200)
          await run(during)
        }
        await expect(async () => {
          expect((await stat(target)).mtimeMs).toBeGreaterThan(before)
        }).toPass({ timeout: 30_000 })
        // the reopen and its status message follow the write
        await sheets.waitForTimeout(3_000)
      }

      await run('seed')
      await sheets.waitForTimeout(800)
      await save()
      expect(await seen()).toEqual({ lost: false, pending: false })

      // a cell typed during the save is carried and still pending afterwards
      await run('cell')
      await save('late-cell')
      expect(await seen()).toEqual({ lost: false, pending: true })
      const carried = await sheets.evaluate(() => {
        const api = ((window as unknown as Record<string, unknown>).__genofficeDebug as any)
          .univerAPI
        return api.getActiveWorkbook().getActiveSheet().getRange(9, 3, 1, 1).getValue()
      })
      // shown at once, not only after the next save writes it
      expect(carried).toBe('typed during the save')
      await save()
      expect(
        execSync(`unzip -p "${target}" 2>/dev/null || true`, {
          maxBuffer: 64 * 1024 * 1024,
        }).toString(),
      ).toContain('typed during the save')
      expect(await seen()).toEqual({ lost: false, pending: false })

      // a row inserted during the save cannot be carried: reported, not "Saved"
      await run('cell')
      await save('row')
      expect((await seen()).lost).toBe(true)

      // the filter is already flagged as changed when the save starts; a second
      // change during the save leaves the journal as it was and is reported too
      await run('filter-a')
      await sheets.waitForTimeout(500)
      await save('filter-b')
      expect((await seen()).lost).toBe(true)
    } finally {
      await closeAndSaveVideo(launched, 'sheets-save-during')
    }
  })
})
