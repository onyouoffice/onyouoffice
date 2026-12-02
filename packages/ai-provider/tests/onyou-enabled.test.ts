import { expect, it, vi } from 'vitest'

// the switch on, as a launch build sets it
vi.mock('../../i18n/src/onyou-ai', () => ({ ONYOU_AI_ENABLED: true, ONYOU_AI_RELAY_URL: '' }))

const { onyouTierFor, setOnyouRelayStream } = await import('../src/onyou')
const { streamForProvider } = await import('../src/stream')
const { chatForProvider } = await import('../src/chat')
const { AI_PROVIDERS, providerNeedsApiKey } = await import('../src/providers')
const { sanitizeAiSettings } = await import('../src/ai-settings-guard')

it('lists Onyou with Fast as the default model, the three tiers and no key', () => {
  const meta = AI_PROVIDERS.find((p) => p.id === 'onyou')
  expect(meta).toMatchObject({ label: 'Onyou', defaultModel: 'fast' })
  expect(meta?.models).toEqual(['fast', 'balanced', 'best'])
  expect(providerNeedsApiKey('onyou')).toBe(false)
})

it('runs on Fast unless Balanced or Best was picked', () => {
  expect(onyouTierFor(undefined)).toBe('fast')
  expect(onyouTierFor('')).toBe('fast')
  expect(onyouTierFor('auto')).toBe('fast')
  expect(onyouTierFor('nope')).toBe('fast')
  expect(onyouTierFor('balanced')).toBe('balanced')
  expect(onyouTierFor('best')).toBe('best')
})

it('never lets settings carry a key or an endpoint for the relay', () => {
  const settings = sanitizeAiSettings({
    provider: 'onyou',
    providers: {
      onyou: { apiKey: 'planted', baseUrl: 'https://elsewhere.example.test', model: 'nope' },
    },
  })
  expect(settings?.provider).toBe('onyou')
  expect(settings?.providers.onyou).toEqual({ apiKey: '', model: 'fast' })
  const saved = (model: string) =>
    sanitizeAiSettings({ provider: 'onyou', providers: { onyou: { apiKey: '', model } } })
  expect(saved('auto')?.providers.onyou?.model).toBe('fast')
  expect(saved('balanced')?.providers.onyou?.model).toBe('balanced')
})

it('hands streamed and one-shot requests to the installed streamer', async () => {
  const relay = vi.fn(async (_config, _system, _messages, _tools, _max, cb) => {
    cb.onDelta('Hello')
  })
  setOnyouRelayStream(relay)
  const cb = {
    signal: new AbortController().signal,
    onDelta: vi.fn(),
    onToolCall: vi.fn(),
    turnId: 'turn-1',
    senderId: 7,
  }
  await streamForProvider('onyou', { apiKey: '', model: 'auto' }, 'S', [], [], 9000, cb)
  expect(relay).toHaveBeenCalledWith(
    { apiKey: '', model: 'auto' },
    'S',
    [],
    [],
    9000,
    expect.objectContaining({ turnId: 'turn-1', senderId: 7 }),
  )
  expect(cb.onDelta).toHaveBeenCalledWith('Hello')
  await expect(
    chatForProvider('onyou', { apiKey: '', model: 'auto' }, 'S', 'Name this'),
  ).resolves.toEqual({ ok: true, content: 'Hello' })
  setOnyouRelayStream(null)
})
