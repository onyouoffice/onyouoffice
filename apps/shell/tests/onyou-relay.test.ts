import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AgentMessage } from '@genoffice/agent-core'
import { setUiLang } from '@genoffice/i18n'
import { streamOpenAiCompatible } from '@genoffice/ai-provider'

vi.mock('electron', () => ({ app: { getPath: () => tmpdir() }, ipcMain: { handle: vi.fn() } }))

const { createOnyouRelayClient, onyouClientHeaders, onyouInstallId, onyouRelayBaseUrl } =
  await import('../src/main/onyou-relay')
const { createOnyouRelayStream, ONYOU_SHORT_OF_CREDITS } = await import('../src/main/onyou-chat')
const { OnyouTurnLedger } = await import('../src/main/onyou-turns')
const { transcribeWithOnyou } = await import('../src/main/voice/onyou-transcription')

const BASE = 'https://relay.example.test'
const INSTALL = 'Abcdefghijklmnopqrstuvwx_-12'
const clientHeaders = onyouClientHeaders('1.2.0', INSTALL)
const session = { accountId: 'reader', accessToken: 'session-fixture' }

let dirs: string[] = []
afterEach(() => {
  vi.unstubAllGlobals()
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true })
  dirs = []
})

/** every captured request names the app and this install */
function expectClientHeaders(init: RequestInit | undefined) {
  const headers = new Headers(init?.headers)
  expect(headers.get('x-onyou-client')).toBe('onyou-office/1.2.0')
  expect(headers.get('x-onyou-install')).toBe(INSTALL)
}

const sse = (...events: string[]) =>
  new Response(events.map((e) => 'data: ' + e + '\n\n').join(''), {
    headers: { 'content-type': 'text/event-stream' },
  })

const answer = (charged: number) =>
  sse(
    '{"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}',
    `{"choices":[],"usage":{"charged_units":${charged}}}`,
    '[DONE]',
  )

function relayStream(
  ledger: InstanceType<typeof OnyouTurnLedger>,
  balance = 6_980_000,
  billing = false,
) {
  return createOnyouRelayStream({
    account: {
      base: BASE,
      session: () => session,
      refreshBalance: async () => ({ units: balance, freeUnits: null, freeExpiresAt: null }),
      announce: vi.fn(),
    },
    headers: () => clientHeaders,
    ledger,
    catalog: async () => [
      { id: 'auto', models: ['relay/auto'], typicalEditCredits: 1 },
      { id: 'fast', models: ['relay/fast'], typicalEditCredits: 1 },
      { id: 'balanced', models: ['relay/balanced'], typicalEditCredits: 1 },
      { id: 'best', models: ['relay/best'], typicalEditCredits: 4 },
    ],
    disclosureApproved: async () => true,
    billingOpen: async () => billing,
    stream: streamOpenAiCompatible,
    sleep: async () => {},
  })
}

const callbacks = (extra: { turnId?: string; senderId?: number } = {}) => ({
  signal: new AbortController().signal,
  onDelta: vi.fn(),
  onToolCall: vi.fn(),
  onUsage: vi.fn(),
  ...extra,
})

describe('Onyou AI relay client', () => {
  it('accepts only https relays, and loopback http in development', () => {
    expect(onyouRelayBaseUrl('https://relay.example.test/base/')).toBe(
      'https://relay.example.test/base',
    )
    expect(onyouRelayBaseUrl('http://relay.example.test')).toBeUndefined()
    expect(onyouRelayBaseUrl('http://127.0.0.1:8787')).toBeUndefined()
    expect(onyouRelayBaseUrl('http://127.0.0.1:8787', true)).toBe('http://127.0.0.1:8787')
    expect(onyouRelayBaseUrl('')).toBeUndefined()
  })

  it('makes one random install id and keeps it', () => {
    const dir = mkdtempSync(join(tmpdir(), 'onyou-install-'))
    dirs.push(dir)
    const first = onyouInstallId(dir)
    expect(first).toMatch(/^[A-Za-z0-9_-]{22,128}$/)
    expect(onyouInstallId(dir)).toBe(first)
    expect(readFileSync(join(dir, 'onyou-install-id'), 'utf8')).toBe(first)
    const other = mkdtempSync(join(tmpdir(), 'onyou-install-'))
    dirs.push(other)
    expect(onyouInstallId(other)).not.toBe(first)
  })

  it('names the app and install on account, chat and voice requests', async () => {
    const seen: Array<[string, RequestInit | undefined]> = []
    const fake = vi.fn(async (url: string, init?: RequestInit) => {
      seen.push([url, init])
      if (url.endsWith('/v1/chat/completions')) return answer(10)
      if (url.endsWith('/v1/audio/transcriptions'))
        return Response.json({
          text: 'hello',
          model: 'onyou-transcribe-1',
          usage: { charged_units: 3465 },
        })
      return Response.json({ balance_units: 1 })
    })
    vi.stubGlobal('fetch', fake)
    // account, billing and catalog requests all go through the client
    const client = createOnyouRelayClient({
      base: BASE,
      appVersion: '1.2.0',
      installId: () => INSTALL,
      fetch: fake,
    })
    await client.request('/auth/device', { method: 'POST', body: '{"method":"email"}' })
    await client.request('/v1/balance', {}, session.accessToken)
    // chat: the relay streamer over the real OpenAI-compatible client
    await relayStream(new OnyouTurnLedger())(
      { apiKey: '', model: 'auto' },
      'S',
      [{ role: 'user', text: 'hi' }],
      [],
      9000,
      callbacks(),
    )
    // voice: one short recording
    await transcribeWithOnyou({
      base: BASE,
      accessToken: session.accessToken,
      headers: clientHeaders,
      wav: new Uint8Array(44 + 32_000),
      language: 'ko',
      fetch: fake,
    })
    expect(seen.map(([url]) => url)).toEqual([
      BASE + '/auth/device',
      BASE + '/v1/balance',
      BASE + '/v1/chat/completions',
      BASE + '/v1/audio/transcriptions',
    ])
    for (const [, init] of seen) expectClientHeaders(init)
    expect(new Headers(seen[1]![1]?.headers).get('authorization')).toBe('Bearer session-fixture')
    expect(seen[0]![1]?.redirect).toBe('error')
  })
})

describe('Onyou AI chat requests', () => {
  it('sends Fast by default, a capped output, text only and a fresh key per request', async () => {
    const fake = vi.fn(async (_url: string, _init: RequestInit) => answer(5))
    vi.stubGlobal('fetch', fake)
    const stream = relayStream(new OnyouTurnLedger())
    const messages: AgentMessage[] = [
      { role: 'user', text: 'look', images: [{ mime: 'image/png', base64: 'AAAA' }] },
    ]
    await stream({ apiKey: '', model: 'auto' }, 'S', messages, [], 32768, callbacks())
    await stream({ apiKey: '', model: 'fast' }, 'S', messages, [], 100, callbacks())
    await stream({ apiKey: '', model: '' }, 'S', messages, [], 100, callbacks())
    await stream({ apiKey: '', model: 'balanced' }, 'S', messages, [], 100, callbacks())
    await stream({ apiKey: '', model: 'best' }, 'S', messages, [], 100, callbacks())
    const bodies = fake.mock.calls.map(([, init]) => JSON.parse(String(init.body)))
    // a saved Auto and no saved tier both run on Fast, the default
    expect(bodies[0]).toMatchObject({ model: 'relay/fast', max_tokens: 4096 })
    expect(bodies[1]).toMatchObject({ model: 'relay/fast', max_tokens: 100 })
    expect(bodies[2]).toMatchObject({ model: 'relay/fast' })
    // a picked Balanced or Best runs on that tier
    expect(bodies[3]).toMatchObject({ model: 'relay/balanced' })
    expect(bodies[4]).toMatchObject({ model: 'relay/best' })
    expect(JSON.stringify(bodies[0].messages)).not.toContain('image')
    const keys = fake.mock.calls.map(([, init]) => new Headers(init.headers).get('idempotency-key'))
    expect(new Set(keys).size).toBe(5)
  })

  it('totals one user turn across the chat and the editor runs it handed work to', async () => {
    const charges = [12_000, 3_000, 7_000]
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => answer(charges.shift()!)),
    )
    // editor view 42 runs the chat's instruction from turn "answer-1"
    const hosted = new Map<number, string>([[42, 'answer-1']])
    const changes: unknown[] = []
    const ledger = new OnyouTurnLedger({
      hostedTurn: (id) => hosted.get(id),
      onChange: (usage) => changes.push(usage),
      // view 42 shows a spreadsheet tab; view 1 is the chat itself
      describeSender: (id) => (id === 42 ? { name: 'Budget.xlsx', kind: 'sheet' } : undefined),
    })
    const stream = relayStream(ledger, 6_978_000)
    const run = (cb: ReturnType<typeof callbacks>) =>
      stream({ apiKey: '', model: 'auto' }, 'S', [{ role: 'user', text: 'x' }], [], 4096, cb)
    // the chat's first request, then the editor's own turn id, then the chat's last
    await run(callbacks({ turnId: 'answer-1', senderId: 1 }))
    await run(callbacks({ turnId: 'editor-own-turn', senderId: 42 }))
    await run(callbacks({ turnId: 'answer-1', senderId: 1 }))
    expect(ledger.get('answer-1')).toEqual({
      turnId: 'answer-1',
      chargedUnits: 22_000,
      requests: 3,
      active: 0,
      unconfirmed: 0,
      balanceUnits: 6_978_000,
      // the receipt's per-document row; the chat's own 19,000 is the rest
      documents: [{ name: 'Budget.xlsx', kind: 'sheet', units: 3_000 }],
      stopped: [],
    })
    expect(ledger.get('editor-own-turn')).toBeNull()
    expect(ledger.latestTurn(1)).toBe('answer-1')
    expect(changes.length).toBe(6)
  })

  it('retries one refused request once, then reports that document as short of credits', async () => {
    const replies = [
      new Response(null, { status: 429, headers: { 'Retry-After': '1' } }),
      answer(4_000),
      new Response(null, { status: 402 }),
      new Response(null, { status: 402 }),
    ]
    const fake = vi.fn(async () => replies.shift()!)
    vi.stubGlobal('fetch', fake)
    // view 9 runs the chat's instruction from turn "t"
    const ledger = new OnyouTurnLedger({
      hostedTurn: (id) => (id === 9 ? 't' : undefined),
      describeSender: (id) => (id === 9 ? { name: 'Q3 report.docx', kind: 'document' } : undefined),
    })
    const stream = relayStream(ledger)
    const run = () =>
      stream(
        { apiKey: '', model: 'auto' },
        'S',
        [{ role: 'user', text: 'x' }],
        [],
        4096,
        callbacks({ turnId: 't', senderId: 9 }),
      )
    await run()
    expect(fake).toHaveBeenCalledTimes(2)
    await expect(run()).rejects.toMatchObject({
      name: 'OnyouNoticeError',
      code: 'credits',
      message: expect.stringContaining('Not enough Onyou credits are left for this request'),
    })
    expect(fake).toHaveBeenCalledTimes(4)
    expect(ledger.takeShortfall(9)).toBe(ONYOU_SHORT_OF_CREDITS)
    expect(ledger.takeShortfall(9)).toBeUndefined()
    // the refused request charged nothing and is not counted as unconfirmed
    expect(ledger.get('t')).toMatchObject({ chargedUnits: 4_000, requests: 2, unconfirmed: 0 })
    // the turn lists the document as stopped, needing about the tier's typical edit
    expect(ledger.get('t')?.stopped).toEqual([
      { name: 'Q3 report.docx', kind: 'document', neededUnits: 10_000 },
    ])
    // an editor's own run (no hosted instruction) leaves nothing for the conductor
    ledger.noteShortfall(5, ONYOU_SHORT_OF_CREDITS)
    expect(ledger.takeShortfall(5)).toBeUndefined()
  })

  it('asks for sign-in or the disclosure before any relay request', async () => {
    const fake = vi.fn()
    vi.stubGlobal('fetch', fake)
    const base = {
      headers: () => clientHeaders,
      ledger: new OnyouTurnLedger(),
      catalog: async () => [],
      billingOpen: async () => false,
      stream: streamOpenAiCompatible,
    }
    const signedOut = createOnyouRelayStream({
      ...base,
      account: { base: BASE, session: () => null, refreshBalance: async () => null, announce() {} },
      disclosureApproved: async () => true,
    })
    const notApproved = createOnyouRelayStream({
      ...base,
      account: {
        base: BASE,
        session: () => session,
        refreshBalance: async () => null,
        announce() {},
      },
      disclosureApproved: async () => false,
    })
    const args = [{ apiKey: '', model: 'auto' }, 'S', [], [], 10] as const
    await expect(signedOut(...args, callbacks())).rejects.toThrow(/Sign in again/)
    await expect(notApproved(...args, callbacks())).rejects.toThrow(
      /open Home, send a message there/,
    )
    expect(fake).not.toHaveBeenCalled()
  })
})

describe('Onyou AI failures in the user’s language', () => {
  afterEach(() => setUiLang('en'))
  const failWith = async (
    reply: () => Response | Promise<Response>,
    billing = false,
    { balance = 0, model = 'fast' } = {},
  ) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => reply()),
    )
    const run = relayStream(new OnyouTurnLedger(), balance, billing)
    return run(
      { apiKey: '', model },
      'S',
      [{ role: 'user', text: 'x' }],
      [],
      4096,
      callbacks(),
    ).then(
      () => null,
      (error: Error & { code?: string }) => error,
    )
  }

  it('suggests adding credits only while they are on sale', async () => {
    const refused = () => new Response(null, { status: 402 })
    const closed = await failWith(refused)
    expect(closed).toMatchObject({ code: 'credits' })
    expect(closed?.message).toMatch(/used up.*connect your own model/)
    expect(closed?.message).not.toMatch(/add credits/i)
    expect((await failWith(refused, true))?.message).toMatch(/Add credits/)
    setUiLang('ko')
    expect((await failWith(refused))?.message).toContain('무료 Onyou 크레딧을 모두 썼거나')
  })

  it('says a level needs more credits than are left, and that Standard still works', async () => {
    const refused = () => new Response(null, { status: 402 })
    const left = (model: string, balance = 184_455, billing = false) =>
      failWith(refused, billing, { balance, model })
    for (const billing of [false, true]) {
      const best = await left('best', 184_455, billing)
      expect(best).toMatchObject({ code: 'credits' })
      expect(best?.message).toMatch(/^Best needs more credits than you have left\. Standard still/)
    }
    expect((await left('balanced'))?.message).toMatch(/^Advanced needs more/)
    // Standard itself, or a balance too small for Standard: only what is true of the request
    for (const error of [await left('fast'), await left('best', 5_000)]) {
      expect(error?.message).toMatch(/^Not enough Onyou credits are left for this request/)
    }
    expect((await left('best', 0))?.message).toMatch(/used up/)
    setUiLang('ko')
    expect((await left('best'))?.message).toMatch(/^최고 모드에는 .*표준 모드는 계속/)
  })

  it('reports an outage, a busy relay and an ended session, and keeps other errors', async () => {
    setUiLang('ko')
    const outage = '지금 Onyou에 연결할 수 없습니다'
    const down = await failWith(() => new Response('{}', { status: 503 }))
    expect(down).toMatchObject({ code: 'network', message: expect.stringContaining(outage) })
    const offline = await failWith(() => Promise.reject(new TypeError('fetch failed')))
    expect(offline).toMatchObject({ code: 'network', message: expect.stringContaining(outage) })
    const busy = await failWith(() => new Response(null, { status: 429 }))
    expect(busy).toMatchObject({ code: 'overloaded' })
    const ended = await failWith(() => new Response('{}', { status: 401 }))
    expect(ended?.message).toContain('로그인이 만료')
    const invalid = await failWith(() => new Response('too long', { status: 400 }))
    expect(invalid?.message).toMatch(/^HTTP 400/)
  })
})

describe('Onyou AI dictation', () => {
  const input = (fetch: (url: string, init: RequestInit) => Promise<Response>) => ({
    base: BASE,
    accessToken: session.accessToken,
    headers: clientHeaders,
    wav: new Uint8Array(44 + 32_000),
    language: 'de',
    fetch,
    recordingId: '0f8f7e2e-3c1b-4d7a-9a52-6f0f5d2b1c11',
    sleep: async () => {},
  })

  it('reads a lost answer from its receipt instead of uploading again', async () => {
    const calls: RequestInit[] = []
    const fake = vi.fn(async (_url: string, init: RequestInit) => {
      calls.push(init)
      if (calls.length === 1) throw new TypeError('network')
      return Response.json(
        {
          error: { code: 'duplicate_request', receipt: { status: 'settled', charged_units: 3465 } },
        },
        { status: 409 },
      )
    })
    const result = await transcribeWithOnyou(input(fake))
    expect(result).toEqual({ ok: false, code: 'unavailable', status: 409, chargedUnits: 3465 })
    expect(calls).toHaveLength(2)
    expect(calls[1]!.body).toBeUndefined()
    const keys = calls.map((init) => new Headers(init.headers).get('idempotency-key'))
    expect(keys).toEqual([keys[0], keys[0]])
    for (const init of calls) expectClientHeaders(init)
    // German is not a relay hint: automatic detection
    expect((calls[0]!.body as FormData).has('language')).toBe(false)
  })

  it('refuses recordings past the relay limit before uploading', async () => {
    const fake = vi.fn()
    const long = { ...input(fake), wav: new Uint8Array(44 + 121 * 32_000) }
    expect(await transcribeWithOnyou(long)).toEqual({ ok: false, code: 'too-large' })
    expect(fake).not.toHaveBeenCalled()
  })

  it('maps a credits refusal to quota', async () => {
    const fake = vi.fn(async () =>
      Response.json({ error: { code: 'insufficient_credits' } }, { status: 402 }),
    )
    expect(await transcribeWithOnyou(input(fake))).toMatchObject({ ok: false, code: 'quota' })
  })
})
