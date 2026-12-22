import { afterEach, expect, it, vi } from 'vitest'
import { OnyouRelayRejectedError, setOnyouRelayStream, streamOpenAiCompatible } from '../src'
import { AI_PROVIDERS } from '../src/providers'
import { sanitizeAiSettings } from '../src/ai-settings-guard'
import { streamForProvider } from '../src/stream'

// the switch off; onyou-enabled.test.ts covers the shipped state
vi.mock('../../i18n/src/onyou-ai', () => ({ ONYOU_AI_ENABLED: false, ONYOU_AI_RELAY_URL: '' }))

afterEach(() => {
  vi.unstubAllGlobals()
  setOnyouRelayStream(null)
})

const sse = (...events: string[]) =>
  new Response(events.map((e) => 'data: ' + e + '\n\n').join(''), {
    headers: { 'content-type': 'text/event-stream' },
  })

it('sends the caller headers, refuses redirects and reads relay credit units', async () => {
  const request = vi.fn(async (_url: string, _init: RequestInit) =>
    sse(
      '{"choices":[{"delta":{"content":"Done"},"finish_reason":"stop"}]}',
      '{"choices":[],"usage":{"charged_units":1234,"prompt_tokens":12,"completion_tokens":3}}',
      '[DONE]',
    ),
  )
  vi.stubGlobal('fetch', request)
  const usage = vi.fn()
  await streamOpenAiCompatible(
    'https://relay.example.test/v1',
    { apiKey: 'fixture', model: 'auto' },
    'System',
    [],
    [],
    300,
    { signal: new AbortController().signal, onUsage: usage, onDelta: vi.fn(), onToolCall: vi.fn() },
    {
      omitTemperature: true,
      relayBilling: true,
      headers: { 'Idempotency-Key': 'fixed-request', 'X-Onyou-Install': 'install-fixture' },
    },
  )
  const [url, init] = request.mock.calls[0]!
  expect(url).toBe('https://relay.example.test/v1/chat/completions')
  expect(init.redirect).toBe('error')
  expect(init.headers).toMatchObject({
    'Idempotency-Key': 'fixed-request',
    'X-Onyou-Install': 'install-fixture',
  })
  const body = JSON.parse(String(init.body))
  expect(body).not.toHaveProperty('temperature')
  expect(body.stream_options).toEqual({ include_usage: true })
  expect(usage).toHaveBeenCalledWith(
    expect.objectContaining({ chargedUnits: 1234, inputTokens: 12 }),
  )
})

it('reports relay 402 and 429 as refusals, without retrying', async () => {
  for (const status of [402, 429]) {
    const request = vi.fn(
      async () => new Response(null, { status, headers: { 'Retry-After': '2' } }),
    )
    vi.stubGlobal('fetch', request)
    const failure = streamOpenAiCompatible(
      'https://relay.example.test/v1',
      { apiKey: 'fixture', model: 'auto' },
      'System',
      [],
      [],
      300,
      { signal: new AbortController().signal, onDelta: vi.fn(), onToolCall: vi.fn() },
      { relayBilling: true },
    )
    await expect(failure).rejects.toBeInstanceOf(OnyouRelayRejectedError)
    await expect(failure).rejects.toMatchObject({
      reason: status === 402 ? 'credits' : 'busy',
      retryAfterMs: 2000,
    })
    expect(request).toHaveBeenCalledTimes(1)
  }
})

it('routes the onyou provider to the installed relay streamer only', async () => {
  const cb = { signal: new AbortController().signal, onDelta: vi.fn(), onToolCall: vi.fn() }
  const run = () => streamForProvider('onyou', { apiKey: '', model: 'auto' }, 'S', [], [], 9000, cb)
  // switch off: unavailable, no network, nothing listed
  vi.stubGlobal('fetch', vi.fn())
  await expect(run()).rejects.toThrow(/not available/)
  setOnyouRelayStream(vi.fn(async () => {}))
  await expect(run()).rejects.toThrow(/not available/)
  expect(fetch).not.toHaveBeenCalled()
  expect(AI_PROVIDERS.some((p) => p.id === 'onyou')).toBe(false)
})

it('treats onyou as an unknown provider while the switch is off', () => {
  expect(
    sanitizeAiSettings({ provider: 'onyou', providers: { onyou: { apiKey: 'x', model: 'auto' } } }),
  ).toBeNull()
  const settings = sanitizeAiSettings({
    provider: 'openai',
    providers: { openai: { apiKey: 'k', model: 'm' }, onyou: { apiKey: 'x', model: 'auto' } },
  })
  expect(settings?.providers).not.toHaveProperty('onyou')
})
