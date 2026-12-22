import { expect, test, type Page } from '@playwright/test'
import { defaultAiSettings, resolveCustomEndpoints } from '@genoffice/ai-provider'
import { execFileSync } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import { type AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { closeAndSaveVideo, launchShell, waitForPageWithUrl } from './helpers'

const FIXTURE = resolve(__dirname, '../apps/sheets/fixtures/generated/compatibility-basic.xlsx')

/** An OpenAI-compatible model that proposes one scripted batch per prompt. */
function startModel(batches: object[][]): Promise<Server> {
  let turn = 0
  const server = createServer(async (req, res) => {
    if (req.method !== 'POST') return res.writeHead(404).end()
    const chunks: Buffer[] = []
    for await (const chunk of req) chunks.push(chunk as Buffer)
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
      messages: { role: string }[]
    }
    const operations = body.messages.at(-1)?.role === 'tool' ? undefined : batches[turn++]
    const message = operations
      ? {
          role: 'assistant',
          content: null,
          tool_calls: [
            {
              id: 'call_' + turn,
              type: 'function',
              function: {
                name: 'propose_operations',
                arguments: JSON.stringify({ operations, summary: 'Fill a range' }),
              },
            },
          ],
        }
      : { role: 'assistant', content: 'Done.' }
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(
      JSON.stringify({
        choices: [{ message, finish_reason: operations ? 'tool_calls' : 'stop' }],
      }),
    )
  })
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)))
}

function savedValue(path: string, address: string): string | undefined {
  const xml = execFileSync('unzip', ['-p', path, 'xl/worksheets/sheet1.xml']).toString()
  const cell = new RegExp(`<c r="${address}"[^>]*?(?:/>|>(.*?)</c>)`, 's').exec(xml)?.[1]
  return cell === undefined ? undefined : /<v>(.*?)<\/v>/.exec(cell)?.[1]
}

/** Runs the scripted chat batches on a copy of the fixture, then the steps. */
async function afterChat(
  name: string,
  batches: object[][],
  steps: (sheets: Page, workbook: string) => Promise<void>,
): Promise<void> {
  const scratch = await mkdtemp(join(tmpdir(), 'genoffice-sheets-undo-fill-'))
  const workbook = join(scratch, 'Fill.xlsx')
  await copyFile(FIXTURE, workbook)
  const server = await startModel(batches)
  const settings = defaultAiSettings()
  settings.provider = 'custom'
  settings.providers.custom = {
    apiKey: 'stub',
    model: 'stub-model',
    baseUrl: 'http://127.0.0.1:' + (server.address() as AddressInfo).port + '/v1',
  }
  const profile = join(scratch, 'profile')
  await mkdir(profile, { recursive: true })
  await writeFile(
    join(profile, 'ai-settings.json'),
    JSON.stringify(resolveCustomEndpoints(settings)),
  )
  const run = await launchShell({
    userDataDir: profile,
    onboardingSeen: true,
    videoDir: name,
    env: { GENOFFICE_NO_FOCUS: '1' },
    settings: { autoSaveDefault: true, autoSaveDefaultUpdatedAt: Date.now() },
  })
  try {
    await expect(run.page.getByTestId('home-quick-create')).toBeVisible()
    await run.page.evaluate((path) => window.aiOffice.openPath(path), workbook)
    const sheets = await waitForPageWithUrl(run.app, '://sheets/')
    await sheets.waitForFunction(() => document.body.textContent?.includes('Sheet1'))
    await sheets.waitForTimeout(1500)
    const input = run.page.locator('textarea:visible').first()
    await run.page.locator('.tab-chat-btn').click()
    await expect(input).toBeVisible()
    const answers = run.page.getByText('Done.', { exact: true })
    for (let i = 0; i < batches.length; i++) {
      await input.fill('Step ' + (i + 1))
      await input.press('Enter')
      await expect(answers).toHaveCount(i + 1, { timeout: 30_000 })
      await sheets.waitForTimeout(1000)
    }
    await steps(sheets, workbook)
  } finally {
    await closeAndSaveVideo(run, name)
    server.close()
  }
}

/**
 * A range fill is one journal entry with its own undo step, and that step is
 * carried over the save. Undoing it used to blank the grid only: the file kept
 * the fill and the workbook read as saved.
 */
test('sheets: undoing a saved chat fill takes it out of the file too', async () => {
  test.setTimeout(150_000)
  const batches = [
    [{ op: 'insert_cols', sheetId: 'sheet-1', column: 'E', count: 1 }],
    [{ op: 'set_cell', sheetId: 'sheet-1', address: 'E1', value: 4711 }],
    [{ op: 'fill_range', sheetId: 'sheet-1', source: 'E1', target: 'E1:E30' }],
  ]
  await afterChat('sheets-undo-saved-fill', batches, async (sheets, workbook) => {
    // the first quick-access button is Save
    await sheets.locator('.qa-btn').first().click()
    await expect.poll(() => savedValue(workbook, 'E30'), { timeout: 20_000 }).toBe('4711')
    await sheets.waitForTimeout(2000)

    await sheets.getByRole('button', { name: 'Undo', exact: true }).first().click()
    await sheets.waitForTimeout(1000)
    // The AutoSave tick runs every 30 s and when the window loses focus.
    await sheets.evaluate(() => window.dispatchEvent(new Event('blur')))
    await expect.poll(() => savedValue(workbook, 'E30'), { timeout: 15_000 }).toBeUndefined()
    // The number typed before the fill stays.
    expect(savedValue(workbook, 'E1')).toBe('4711')

    await sheets.getByRole('button', { name: 'Redo', exact: true }).first().click()
    await sheets.waitForTimeout(1000)
    await sheets.evaluate(() => window.dispatchEvent(new Event('blur')))
    await expect.poll(() => savedValue(workbook, 'E30'), { timeout: 15_000 }).toBe('4711')
    // This AutoSave kept the session, so undo has to work on what it wrote.
    await sheets.getByRole('button', { name: 'Undo', exact: true }).first().click()
    await sheets.waitForTimeout(1000)
    await sheets.evaluate(() => window.dispatchEvent(new Event('blur')))
    await expect.poll(() => savedValue(workbook, 'E30'), { timeout: 15_000 }).toBeUndefined()
    expect(savedValue(workbook, 'E1')).toBe('4711')
  })
})

/**
 * The step undone after the save only knew the single cells it had replaced:
 * an older fill under it was written out as blanks.
 */
test('sheets: undoing a saved fill brings the older fill back in the file', async () => {
  test.setTimeout(150_000)
  const batches = [
    [{ op: 'insert_cols', sheetId: 'sheet-1', column: 'E', count: 1 }],
    [
      { op: 'set_cell', sheetId: 'sheet-1', address: 'E1', value: 3 },
      { op: 'set_cell', sheetId: 'sheet-1', address: 'E40', value: 7 },
    ],
    [{ op: 'fill_range', sheetId: 'sheet-1', source: 'E1', target: 'E1:E30' }],
    [{ op: 'fill_range', sheetId: 'sheet-1', source: 'E40', target: 'E10:E20' }],
  ]
  await afterChat('sheets-undo-saved-nested-fill', batches, async (sheets, workbook) => {
    const column = () => ['E9', 'E10', 'E20', 'E21'].map((cell) => savedValue(workbook, cell))
    await sheets.locator('.qa-btn').first().click()
    await expect.poll(column, { timeout: 20_000 }).toEqual(['3', '7', '7', '3'])
    await sheets.waitForTimeout(2000)
    await sheets.getByRole('button', { name: 'Undo', exact: true }).first().click()
    await sheets.waitForTimeout(1000)
    await sheets.locator('.qa-btn').first().click()
    await expect.poll(column, { timeout: 20_000 }).toEqual(['3', '3', '3', '3'])
  })
})
