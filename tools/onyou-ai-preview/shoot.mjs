// Dev-only: serves the Onyou AI preview (packages/ui/src/onyou-ai/preview)
// with Vite and captures it in light, dark and system-dark with Playwright.
//   node tools/onyou-ai-preview/shoot.mjs <outDir> [lang]
//   node tools/onyou-ai-preview/shoot.mjs --serve      (keeps the server open)
// Captures belong in an ignored folder (.local/), never in the repository.
import { mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { createServer } from 'vite'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '../../packages/ui/src/onyou-ai/preview')
const serveOnly = process.argv[2] === '--serve'

const server = await createServer({
  root,
  configFile: false,
  plugins: [react()],
  server: { port: 5287, strictPort: false, host: '127.0.0.1' },
  logLevel: 'warn',
})
await server.listen()
const base = server.resolvedUrls.local[0]
if (serveOnly) {
  console.log(`Onyou AI preview: ${base}?theme=light|dark|system&lang=en`)
} else {
  const outDir = resolve(process.argv[2] ?? join(here, 'out'))
  const lang = process.argv[3] ?? 'en'
  mkdirSync(outDir, { recursive: true })
  const { chromium } = await import('playwright')
  // PLAYWRIGHT_CHROMIUM: an already-installed Chromium when the pinned one is not downloaded
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined,
  })
  const runs = [
    { theme: 'light', colorScheme: 'light' },
    { theme: 'dark', colorScheme: 'light' },
    // no data-theme: the prefers-color-scheme fallback block
    { theme: 'system', colorScheme: 'dark' },
  ]
  for (const run of runs) {
    const page = await browser.newPage({
      viewport: { width: 1320, height: 900 },
      deviceScaleFactor: 2,
      colorScheme: run.colorScheme,
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    await page.goto(`${base}?theme=${run.theme}&lang=${lang}`)
    await page.waitForSelector('.pv-page')
    const sections = await page.$$('section.pv-section')
    for (const section of sections) {
      const n = await section.getAttribute('data-section')
      // the in-place picker: open its popover before the capture
      const chip = await section.$('.pv-picker-stage .ai-model-chip')
      if (chip) {
        await section.scrollIntoViewIfNeeded()
        await chip.click()
        await page.waitForSelector('.ai-model-pop')
      }
      const file = join(outDir, `${lang}-${run.theme}-${n}.png`)
      await section.screenshot({ path: file })
      console.log(file)
    }
    if (errors.length) console.error(`[${run.theme}] page errors:\n` + errors.join('\n'))
    await page.close()
  }
  await browser.close()
  await server.close()
}
