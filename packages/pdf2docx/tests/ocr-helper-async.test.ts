/** The non-blocking OCR helper runner, driven by a fake helper (a Node script
    run through process.execPath) so no platform OCR is needed. */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { runOcrHelper } from '../src/ocr-vision'

let dir: string
let helper: string

const OK_OUTPUT = JSON.stringify({
  lines: [
    { t: 'Hello', c: 0.9, b: [0.1, 0.2, 0.5, 0.3], chars: [{ t: 'H', b: [0.1, 0.2, 0.15, 0.3] }] },
  ],
  paper: 0.8,
})

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'ocr-helper-test-'))
  helper = join(dir, 'fake-helper.cjs')
  // mode comes from argv[2]; stdin is read fully like the real helpers do
  writeFileSync(
    helper,
    `
const mode = process.argv[2]
const chunks = []
process.stdin.on('data', (c) => chunks.push(c))
process.stdin.on('end', () => {
  const size = Buffer.concat(chunks).length
  if (mode === 'ok') process.stdout.write('\\uFEFF' + ${JSON.stringify(OK_OUTPUT)})
  else if (mode === 'echo-size') process.stdout.write(JSON.stringify({ lines: [{ t: String(size), c: 1, b: [0, 0, 1, 1] }] }))
  else if (mode === 'fail') process.exit(3)
  else if (mode === 'garbage') process.stdout.write('not json')
  else if (mode === 'flood') { const big = Buffer.alloc(1024 * 1024, 120); for (let i = 0; i < 8; i++) process.stdout.write(big) }
  else if (mode === 'hang') setInterval(() => {}, 1000)
})
if (mode === 'no-read') process.exit(0)
`,
  )
})

afterAll(() => rmSync(dir, { recursive: true, force: true }))

const png = new Uint8Array(4096).fill(7)
const run = (mode: string, opts: Parameters<typeof runOcrHelper>[3] = {}) =>
  runOcrHelper(process.execPath, [helper, mode], png, opts)

describe('runOcrHelper', () => {
  it('parses the helper protocol (BOM tolerated) into a recognition', async () => {
    const res = await run('ok')
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.recognition.paperShare).toBe(0.8)
    expect(res.recognition.lines).toEqual([
      {
        text: 'Hello',
        confidence: 0.9,
        box: { x0: 0.1, y0: 0.2, x1: 0.5, y1: 0.3 },
        chars: [{ text: 'H', box: { x0: 0.1, y0: 0.2, x1: 0.15, y1: 0.3 } }],
      },
    ])
  })

  it('hands the whole image to the helper on stdin', async () => {
    const res = await run('echo-size')
    expect(res.ok && res.recognition.lines[0]!.text).toBe(String(png.length))
  })

  it('reports a non-zero exit and unparsable output as failures', async () => {
    expect(await run('fail')).toEqual({ ok: false, reason: 'exit' })
    expect(await run('garbage')).toEqual({ ok: false, reason: 'parse' })
  })

  it('survives a helper that exits without reading its input', async () => {
    const res = await runOcrHelper(process.execPath, [helper, 'no-read'], new Uint8Array(4 << 20))
    expect(res.ok).toBe(false)
  })

  it('kills a helper that runs past the timeout', async () => {
    const started = Date.now()
    expect(await run('hang', { timeoutMs: 300 })).toEqual({ ok: false, reason: 'timeout' })
    expect(Date.now() - started).toBeLessThan(5000)
  })

  it('kills the helper on abort, and never starts one for an aborted signal', async () => {
    const controller = new AbortController()
    const pending = run('hang', { signal: controller.signal })
    setTimeout(() => controller.abort(), 150)
    expect(await pending).toEqual({ ok: false, reason: 'aborted' })
    expect(await run('ok', { signal: AbortSignal.abort() })).toEqual({
      ok: false,
      reason: 'aborted',
    })
  })

  it('kills a helper whose output passes the cap', async () => {
    expect(await run('flood', { maxBuffer: 1024 * 1024 })).toEqual({
      ok: false,
      reason: 'overflow',
    })
  })

  it('reports a missing binary as a spawn failure', async () => {
    expect(await runOcrHelper(join(dir, 'missing-helper'), [], png)).toEqual({
      ok: false,
      reason: 'spawn',
    })
  })

  it('does not block the event loop while the helper runs', async () => {
    let ticks = 0
    const timer = setInterval(() => (ticks += 1), 20)
    await run('hang', { timeoutMs: 400 })
    clearInterval(timer)
    expect(ticks).toBeGreaterThan(5)
  })
})
