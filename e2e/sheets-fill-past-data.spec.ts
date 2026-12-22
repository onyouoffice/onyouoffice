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

/** Raw grid values; the sheets view exposes its Univer API for tests. */
const shown = (page: Page, addresses: string[]) =>
  page.evaluate((list) => {
    type Debug = {
      univerAPI: {
        getActiveWorkbook(): {
          getActiveSheet(): { getRange(a: string): { getValue(): unknown } }
        } | null
      }
    }
    const debug = (window as unknown as { __genofficeDebug?: Debug }).__genofficeDebug
    const sheet = debug?.univerAPI.getActiveWorkbook()?.getActiveSheet()
    return list.map((address) => sheet?.getRange(address).getValue() ?? null)
  }, addresses)

/**
 * The file's data is A1:B1. The grid streams only that area, so a chat fill
 * past it reached the saved file but was never drawn.
 */
test('sheets: a chat fill past the data of the file shows at once, and undoes', async () => {
  test.setTimeout(150_000)
  const scratch = await mkdtemp(join(tmpdir(), 'genoffice-sheets-fill-visible-'))
  const workbook = join(scratch, 'Fill.xlsx')
  await copyFile(FIXTURE, workbook)
  const server = await startModel([
    [
      { op: 'set_cell', sheetId: 'sheet-1', address: 'H1', value: 4711 },
      { op: 'set_cell', sheetId: 'sheet-1', address: 'H5', value: 'mine' },
    ],
    [{ op: 'fill_range', sheetId: 'sheet-1', source: 'H1', target: 'H1:H30' }],
    [{ op: 'fill_range', sheetId: 'sheet-1', source: 'B1', target: 'B1:C20' }],
  ])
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
    videoDir: 'sheets-fill-past-data',
    env: { GENOFFICE_NO_FOCUS: '1', GENOFFICE_DEBUG_HOOKS: '1' },
    settings: { autoSaveDefault: false, autoSaveDefaultUpdatedAt: Date.now() },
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
    for (const [i, prompt] of ['Enter the values', 'Fill it down', 'Fill the other'].entries()) {
      await input.fill(prompt)
      await input.press('Enter')
      await expect(answers).toHaveCount(i + 1, { timeout: 30_000 })
      await sheets.waitForTimeout(1000)
    }
    const cells = ['H1', 'H5', 'H30', 'B20', 'C1']
    const undo = sheets.getByRole('button', { name: 'Undo', exact: true }).first()
    const redo = sheets.getByRole('button', { name: 'Redo', exact: true }).first()
    await expect.poll(() => shown(sheets, cells)).toEqual([4711, 4711, 4711, 10, 10])
    await undo.click()
    await expect.poll(() => shown(sheets, cells)).toEqual([4711, 4711, 4711, null, null])
    await undo.click()
    await expect.poll(() => shown(sheets, cells)).toEqual([4711, 'mine', null, null, null])
    await redo.click()
    await redo.click()
    await expect.poll(() => shown(sheets, cells)).toEqual([4711, 4711, 4711, 10, 10])
    // the first quick-access button is Save
    await sheets.locator('.qa-btn').first().click()
    await expect.poll(() => savedValue(workbook, 'H30'), { timeout: 20_000 }).toBe('4711')
    for (const [address, value] of [
      ['H5', '4711'],
      ['B1', '10'],
      ['B20', '10'],
      ['C20', '10'],
    ])
      expect(savedValue(workbook, address!)).toBe(value)
    await sheets.waitForTimeout(2000)
    await expect.poll(() => shown(sheets, cells)).toEqual([4711, 4711, 4711, 10, 10])
  } finally {
    await closeAndSaveVideo(run, 'sheets-fill-past-data')
    server.close()
  }
})
