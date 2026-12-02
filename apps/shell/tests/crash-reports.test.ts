import { describe, expect, it, vi } from 'vitest'
import {
  CRASH_REPORTS_ENABLED_KEY,
  buildCrashEvent,
  crashReportsEnabledFrom,
  createCrashReporter,
  encodeEnvelope,
  envelopeUrl,
  parseSentryDsn,
  parseStack,
  scrubMessage,
  scrubText,
  type CrashContext,
} from '../src/main/crash-reports'

const DSN = 'https://abc123@o42.ingest.sentry.io/4507'
const ctx: CrashContext = {
  appVersion: '1.0.0',
  osName: 'darwin',
  osVersion: '15.1',
  electronVersion: '43.8.8',
  homeDir: '/Users/emmac',
  userName: 'emmac',
}

const okFetch = () => vi.fn(async () => new Response(null, { status: 200 }))

describe('crash report consent', () => {
  it('is off by default and on only for an explicit true', () => {
    expect(crashReportsEnabledFrom({})).toBe(false)
    expect(crashReportsEnabledFrom({ [CRASH_REPORTS_ENABLED_KEY]: 'true' })).toBe(false)
    expect(crashReportsEnabledFrom({ [CRASH_REPORTS_ENABLED_KEY]: 1 })).toBe(false)
    expect(crashReportsEnabledFrom({ [CRASH_REPORTS_ENABLED_KEY]: false })).toBe(false)
    expect(crashReportsEnabledFrom({ [CRASH_REPORTS_ENABLED_KEY]: true })).toBe(true)
  })

  it('sends nothing without consent', async () => {
    const fetch = okFetch()
    const reporter = createCrashReporter({
      dsn: DSN,
      isEnabled: () => crashReportsEnabledFrom({}),
      context: () => ctx,
      fetch,
    })
    expect(reporter.active).toBe(true)
    await expect(reporter.capture(new Error('boom'), 'main')).resolves.toBe(false)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('is fully disabled with an empty or invalid DSN, even with consent', async () => {
    for (const dsn of ['', '   ', undefined, 'http://k@host/1', 'https://host/1', 'nope']) {
      const fetch = okFetch()
      const reporter = createCrashReporter({
        dsn,
        isEnabled: () => true,
        context: () => ctx,
        fetch,
      })
      expect(reporter.active).toBe(false)
      await expect(reporter.capture(new Error('boom'), 'main')).resolves.toBe(false)
      expect(fetch).not.toHaveBeenCalled()
    }
  })

  it('follows the toggle at send time', async () => {
    const fetch = okFetch()
    let on = true
    const reporter = createCrashReporter({
      dsn: DSN,
      isEnabled: () => on,
      context: () => ctx,
      fetch,
    })
    await expect(reporter.capture(new Error('first'), 'main')).resolves.toBe(true)
    expect(fetch).toHaveBeenCalledTimes(1)
    on = false
    await expect(reporter.capture(new Error('second'), 'main')).resolves.toBe(false)
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('posts an envelope to the project endpoint with the public key only', async () => {
    const fetch = okFetch()
    const reporter = createCrashReporter({
      dsn: DSN,
      isEnabled: () => true,
      context: () => ctx,
      fetch,
    })
    await reporter.capture(new TypeError('x is undefined'), 'renderer')
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://o42.ingest.sentry.io/api/4507/envelope/')
    expect((init.headers as Record<string, string>)['X-Sentry-Auth']).toContain('sentry_key=abc123')
    const lines = String(init.body).trim().split('\n')
    expect(lines).toHaveLength(3)
    const event = JSON.parse(lines[2]!)
    expect(event.tags).toEqual({ process: 'renderer' })
    expect(event.exception.values[0].type).toBe('TypeError')
    // allow-list: nothing identifying beyond these top-level keys
    expect(Object.keys(event).sort()).toEqual(
      [
        'contexts',
        'environment',
        'event_id',
        'exception',
        'level',
        'platform',
        'release',
        'tags',
        'timestamp',
      ].sort(),
    )
  })

  it('caps, de-duplicates and stops after a rate limit', async () => {
    const fetch = okFetch()
    const reporter = createCrashReporter({
      dsn: DSN,
      isEnabled: () => true,
      context: () => ctx,
      fetch,
      maxPerSession: 2,
    })
    const same = new Error('same')
    await reporter.capture(same, 'main')
    await reporter.capture(same, 'main')
    expect(fetch).toHaveBeenCalledTimes(1)
    await reporter.capture(new Error('two'), 'main')
    await reporter.capture(new Error('three'), 'main')
    expect(fetch).toHaveBeenCalledTimes(2)

    const limited = vi.fn(async () => new Response(null, { status: 429 }))
    const r2 = createCrashReporter({
      dsn: DSN,
      isEnabled: () => true,
      context: () => ctx,
      fetch: limited,
    })
    await r2.capture(new Error('a'), 'main')
    await r2.capture(new Error('b'), 'main')
    expect(limited).toHaveBeenCalledTimes(1)
  })

  it('never throws when the network fails', async () => {
    const fetch = vi.fn(async () => {
      throw new Error('offline')
    })
    const reporter = createCrashReporter({
      dsn: DSN,
      isEnabled: () => true,
      context: () => ctx,
      fetch,
    })
    await expect(reporter.capture(new Error('x'), 'main')).resolves.toBe(false)
  })
})

describe('crash report scrubbing', () => {
  it('removes home paths, user names and emails', () => {
    const out = scrubText(
      'open /Users/emmac/Documents/plan.docx and C:\\Users\\Emma\\a.txt /home/bob/x mail emma@example.com emmac',
      ctx,
    )
    expect(out).not.toMatch(/emmac|Emma\b|bob|example\.com/)
    expect(out).toContain('~/Documents')
    expect(out).toContain('<email>')
  })

  it('keeps only the shape of the message', () => {
    const msg = scrubMessage(
      `Unexpected token in JSON: "Quarterly revenue is secret" at /Users/emmac/Work/report.docx`,
      ctx,
    )
    expect(msg).not.toContain('Quarterly')
    expect(msg).not.toContain('report.docx')
    expect(msg).toContain('Unexpected token in JSON')
    expect(scrubMessage('x'.repeat(1000)).length).toBeLessThanOrEqual(121)
  })

  it('drops file names in any path form', () => {
    for (const text of [
      'Cannot open /Users/emmac/secret.docx',
      'Cannot open C:\\secret.docx',
      'Cannot open /Users/emmac/My Documents/Secret Plan.docx',
      'Cannot open ~/Library/Application Support/x/secret name.json',
      'Cannot open file:///Volumes/Disk/secret.pdf now',
      'Cannot open \\\\server\\share\\secret.xlsx',
      'Cannot open ./secret.md',
    ]) {
      const out = scrubMessage(text, ctx)
      expect(out, text).toBe('Cannot open <path>')
    }
    expect(scrubMessage('a / b failed')).toBe('a / b failed')
  })

  it('reduces stack frames to locations inside the app', () => {
    const frames = parseStack(
      [
        'Error: boom',
        '    at render (/Applications/Onyou Office.app/Contents/Resources/app.asar/out/main/index.js:10:5)',
        '    at file:///Users/emmac/dev/onyou/out/renderer/assets/index-abc.js:3:9',
        '    at node:internal/process/task_queues:95:5',
      ].join('\n'),
    )
    expect(frames).toHaveLength(3)
    // oldest call first
    expect(frames[0]!.filename).toBe('node:internal/process/task_queues')
    expect(frames[2]).toMatchObject({
      filename: 'app:///app.asar/out/main/index.js',
      function: 'render',
      lineno: 10,
      colno: 5,
      in_app: true,
    })
    expect(JSON.stringify(frames)).not.toContain('emmac')
  })

  it('builds the event from an allow-list', () => {
    const err = Object.assign(new Error('failed for emma@example.com'), {
      prompt: 'write my secret letter',
      document: 'secret body',
    })
    const event = buildCrashEvent(err, 'main', ctx, 'a'.repeat(32), 1_000)
    const json = JSON.stringify(event)
    expect(json).not.toContain('secret')
    expect(json).not.toContain('example.com')
    expect(event.contexts).toEqual({
      os: { name: 'darwin', version: '15.1' },
      app: { app_version: '1.0.0' },
      runtime: { name: 'electron', version: '43.8.8' },
    })
    expect(encodeEnvelope(event, new Date(0)).split('\n')[0]).toBe(
      JSON.stringify({ event_id: 'a'.repeat(32), sent_at: new Date(0).toISOString() }),
    )
  })

  it('parses DSNs with a path prefix', () => {
    const dsn = parseSentryDsn('https://k@sentry.example.org/prefix/12')
    expect(dsn).toEqual({
      publicKey: 'k',
      origin: 'https://sentry.example.org/prefix',
      projectId: '12',
    })
    expect(envelopeUrl(dsn!)).toBe('https://sentry.example.org/prefix/api/12/envelope/')
  })
})
