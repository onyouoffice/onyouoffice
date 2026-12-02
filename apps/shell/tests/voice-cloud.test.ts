// The bodies in "classifies real provider answers" are ported from OpenWhispr's
// test/helpers/providerHttpErrors.test.js at commit 6d4a7d3 (MIT, Copyright (c) 2024
// OpenWhispr Team, see tools/notices/openwhispr.txt); the other cases are new.
import { mkdtempSync, rmSync, statSync } from 'node:fs'
import { createServer, type IncomingMessage, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  failureForStatus,
  failureForThrown,
  redactProviderBody,
} from '../src/main/voice/cloud-errors'
import {
  CLOUD_MAX_UPLOAD_BYTES,
  VOICE_API_PROVIDERS,
  buildTranscriptionRequest,
  cloudTimeoutMs,
  getVoiceApiProvider,
  languageField,
  parseTranscript,
  sanitizeApiKey,
  sanitizeBaseUrl,
  sanitizeModelId,
  transcribeWithApi,
  transcriptionsUrl,
  type CloudFetch,
} from '../src/main/voice/cloud-transcription'
import {
  aiSettingsOpenAiKey,
  defaultVoiceSettings,
  parseVoiceSettings,
  readVoiceSettings,
  resolveApiKey,
  sanitizeShortcut,
  writeVoiceSettings,
} from '../src/main/voice/voice-settings'

const wav = new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0])
const openai = getVoiceApiProvider('openai')
const groq = getVoiceApiProvider('groq')
const custom = getVoiceApiProvider('custom')

describe('voice API provider table', () => {
  it('lists OpenAI, Groq, Deepgram, ElevenLabs, then the custom server', () => {
    expect(VOICE_API_PROVIDERS.map((p) => p.id)).toEqual([
      'openai',
      'groq',
      'deepgram',
      'elevenlabs',
      'custom',
    ])
  })

  it('gives every service a default model it also suggests, and fixed services an https base', () => {
    for (const p of VOICE_API_PROVIDERS) {
      expect(p.defaultModel, p.id).toMatch(/\S/)
      if (p.id === 'custom') {
        expect(p.baseUrl).toBe('')
        expect(p.keyOptional).toBe(true)
        continue
      }
      expect(p.suggestedModels, p.id).toContain(p.defaultModel)
      expect(p.baseUrl, p.id).toMatch(/^https:\/\//)
    }
  })

  it('defaults OpenAI to gpt-transcribe and reuses the AI settings key only for OpenAI', () => {
    expect(openai.defaultModel).toBe('gpt-transcribe')
    expect(VOICE_API_PROVIDERS.filter((p) => p.reusesAiKey).map((p) => p.id)).toEqual(['openai'])
  })
})

describe('transcription request builder', () => {
  it('builds an OpenAI multipart request with languages[] for gpt-transcribe', async () => {
    const req = buildTranscriptionRequest({
      provider: openai,
      model: '',
      apiKey: ' sk-test ',
      wav,
      language: 'ko',
    })
    expect(req.url).toBe('https://api.openai.com/v1/audio/transcriptions')
    expect(req.headers).toEqual({ Authorization: 'Bearer sk-test' })
    expect(req.model).toBe('gpt-transcribe')
    const form = req.body as FormData
    expect(form.get('model')).toBe('gpt-transcribe')
    expect(form.getAll('languages[]')).toEqual(['ko'])
    expect(form.has('language')).toBe(false)
    expect(form.has('response_format')).toBe(false)
    const file = form.get('file') as File
    expect(file.name).toBe('audio.wav')
    expect(file.type).toBe('audio/wav')
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(wav)
  })

  it('sends one language for the older OpenAI models, Groq and custom servers', () => {
    expect(languageField('openai', 'whisper-1')).toBe('language')
    expect(languageField('openai', 'gpt-4o-mini-transcribe')).toBe('language')
    expect(languageField('openai', 'gpt-transcribe-2')).toBe('languages[]')
    expect(languageField('groq', 'whisper-large-v3')).toBe('language')
    const req = buildTranscriptionRequest({
      provider: groq,
      model: 'whisper-large-v3',
      apiKey: 'gsk_x',
      wav,
      language: 'en',
    })
    expect(req.url).toBe('https://api.groq.com/openai/v1/audio/transcriptions')
    expect((req.body as FormData).get('language')).toBe('en')
    expect((req.body as FormData).get('model')).toBe('whisper-large-v3')
  })

  it('leaves the language out on auto', () => {
    const req = buildTranscriptionRequest({
      provider: openai,
      model: 'whisper-1',
      apiKey: 'k',
      wav,
      language: null,
    })
    const form = req.body as FormData
    expect(form.has('language')).toBe(false)
    expect(form.has('languages[]')).toBe(false)
  })

  it('posts to the custom server, with no auth header when no key is set', () => {
    const req = buildTranscriptionRequest({
      provider: custom,
      model: 'Systran/faster-whisper-small',
      baseUrl: 'http://localhost:8000/v1/',
      apiKey: '',
      wav,
      language: null,
    })
    expect(req.url).toBe('http://localhost:8000/v1/audio/transcriptions')
    expect(req.headers).toEqual({})
    expect(() =>
      buildTranscriptionRequest({ provider: custom, model: '', apiKey: '', wav, language: null }),
    ).toThrow()
  })

  it('builds the Deepgram raw-body request and the ElevenLabs Scribe form', () => {
    const dg = buildTranscriptionRequest({
      provider: getVoiceApiProvider('deepgram'),
      model: '',
      apiKey: 'dg',
      wav,
      language: null,
    })
    expect(dg.url).toBe(
      'https://api.deepgram.com/v1/listen?model=nova-3&smart_format=true&detect_language=true',
    )
    expect(dg.headers).toEqual({ Authorization: 'Token dg', 'Content-Type': 'audio/wav' })
    expect(dg.body).toBe(wav)
    const dgKo = buildTranscriptionRequest({
      provider: getVoiceApiProvider('deepgram'),
      model: 'nova-3',
      apiKey: 'dg',
      wav,
      language: 'ko',
    })
    expect(dgKo.url).toContain('language=ko')
    expect(dgKo.url).not.toContain('detect_language')

    const el = buildTranscriptionRequest({
      provider: getVoiceApiProvider('elevenlabs'),
      model: '',
      apiKey: 'sk_el',
      wav,
      language: 'tl',
    })
    expect(el.url).toBe('https://api.elevenlabs.io/v1/speech-to-text')
    expect(el.headers).toEqual({ 'xi-api-key': 'sk_el' })
    const form = el.body as FormData
    expect(form.get('model_id')).toBe('scribe_v3')
    expect(form.get('language_code')).toBe('fil')
    expect(form.get('tag_audio_events')).toBe('false')
  })

  it('joins base URLs and keeps a query string last', () => {
    expect(transcriptionsUrl('https://x.test/v1')).toBe('https://x.test/v1/audio/transcriptions')
    expect(transcriptionsUrl('https://x.test/v1/audio/transcriptions')).toBe(
      'https://x.test/v1/audio/transcriptions',
    )
    expect(transcriptionsUrl('https://x.test/openai?api-version=1')).toBe(
      'https://x.test/openai/audio/transcriptions?api-version=1',
    )
  })

  it('validates what the settings may store', () => {
    expect(sanitizeBaseUrl('https://stt.example.com/v1#x')).toBe('https://stt.example.com/v1')
    expect(sanitizeBaseUrl('http://127.0.0.1:9000/v1')).toBe('http://127.0.0.1:9000/v1')
    expect(sanitizeBaseUrl('http://stt.example.com/v1')).toBeNull()
    expect(sanitizeBaseUrl('https://user:pw@example.com')).toBeNull()
    expect(sanitizeBaseUrl('file:///etc/passwd')).toBeNull()
    expect(sanitizeBaseUrl('')).toBe('')
    expect(sanitizeModelId(' gpt-transcribe ')).toBe('gpt-transcribe')
    expect(sanitizeModelId('Systran/faster-whisper:small')).toBe('Systran/faster-whisper:small')
    expect(sanitizeModelId('bad model')).toBe('')
    expect(sanitizeApiKey(' sk-abc ')).toBe('sk-abc')
    expect(sanitizeApiKey('sk-a\nX-Evil: 1')).toBeNull()
    expect(sanitizeApiKey('x'.repeat(2000))).toBeNull()
  })

  it('reads each service transcript shape', () => {
    expect(parseTranscript('openai-audio', { text: 'hi', languages: [] })).toBe('hi')
    expect(
      parseTranscript('deepgram', {
        results: { channels: [{ alternatives: [{ transcript: 'hello' }] }] },
      }),
    ).toBe('hello')
    expect(parseTranscript('elevenlabs', { text: '[pause]' })).toBe('')
    expect(parseTranscript('openai-audio', { error: 'x' })).toBeNull()
  })

  it('scales the timeout with the recording and caps it', () => {
    expect(cloudTimeoutMs(44)).toBe(30_000)
    expect(cloudTimeoutMs(44 + 60 * 32000)).toBe(60_000)
    expect(cloudTimeoutMs(CLOUD_MAX_UPLOAD_BYTES)).toBe(5 * 60_000)
  })
})

describe('transcription error mapping', () => {
  it('maps statuses and bodies to voice failures', () => {
    expect(failureForStatus(401, '{"error":{"code":"invalid_api_key"}}', false)).toBe('auth')
    expect(failureForStatus(400, 'Incorrect API key provided', false)).toBe('auth')
    expect(failureForStatus(429, '{"error":{"code":"insufficient_quota"}}', false)).toBe('quota')
    expect(failureForStatus(402, '', false)).toBe('quota')
    expect(failureForStatus(429, 'Rate limit reached', false)).toBe('rate-limit')
    expect(failureForStatus(403, 'forbidden', false)).toBe('denied')
    expect(failureForStatus(404, '{"error":{"code":"model_not_found"}}', false)).toBe('model')
    expect(failureForStatus(400, 'The model `gpt-x` does not exist', false)).toBe('model')
    expect(failureForStatus(404, 'Not Found', true)).toBe('endpoint')
    expect(failureForStatus(404, 'model not found', true)).toBe('model')
    expect(failureForStatus(413, '', false)).toBe('too-large')
    expect(failureForStatus(422, '', false)).toBe('bad-request')
    expect(failureForStatus(504, '', false)).toBe('timeout')
    expect(failureForStatus(503, '', false)).toBe('unavailable')
    expect(failureForStatus(401, '{"detail":{"status":"quota_exceeded"}}', false)).toBe('quota')
    expect(failureForStatus(401, '{"detail":{"status":"missing_permissions"}}', false)).toBe(
      'denied',
    )
  })

  it('classifies real provider answers', () => {
    const body = (value: unknown) => JSON.stringify(value)
    // Gemini's refused key comes back as a 400
    expect(
      failureForStatus(
        400,
        body({ error: { status: 'INVALID_ARGUMENT', details: [{ reason: 'API_KEY_INVALID' }] } }),
        false,
      ),
    ).toBe('auth')
    expect(failureForStatus(403, 'invalid x-api-key', false)).toBe('auth')
    expect(
      failureForStatus(403, body({ error: 'model not allowed for this project' }), false),
    ).toBe('denied')
    // OpenAI's real out-of-credit 429 (the case for prepaid API credits running out)
    expect(
      failureForStatus(
        429,
        body({
          error: {
            message:
              'You exceeded your current quota, please check your plan and billing details. For more information on this error, read the docs: https://platform.openai.com/docs/guides/error-codes/api-errors.',
            type: 'insufficient_quota',
            param: null,
            code: 'insufficient_quota',
          },
        }),
        false,
      ),
    ).toBe('quota')
    // a Groq rate limit links to its billing page but is still a rate limit
    expect(
      failureForStatus(
        429,
        body({
          error: {
            message:
              'Rate limit reached for model `whisper-large-v3-turbo` in organization `org_01` service tier `on_demand` on seconds of audio per hour (ASPH): Limit 7200, Used 7190, Requested 30. Please try again in 10s. Need more tokens? Upgrade to Dev Tier today at https://console.groq.com/settings/billing',
            type: 'seconds',
            code: 'rate_limit_exceeded',
          },
        }),
        false,
      ),
    ).toBe('rate-limit')
    for (const message of [
      'net::ERR_INTERNET_DISCONNECTED',
      'net::ERR_NAME_NOT_RESOLVED',
      'net::ERR_CONNECTION_REFUSED',
    ]) {
      expect(failureForThrown(new Error(message), false), message).toBe('network')
    }
    for (const body of ['Invalid task_type', 'Unsupported locale sk_SK.UTF-8']) {
      expect(redactProviderBody(body)).toBe(body)
    }
  })

  it('maps thrown fetch errors to timeout, endpoint or network', () => {
    expect(failureForThrown(Object.assign(new Error('x'), { name: 'AbortError' }), false)).toBe(
      'timeout',
    )
    expect(failureForThrown(new Error('net::ERR_CONNECTION_TIMED_OUT'), false)).toBe('timeout')
    expect(failureForThrown(new Error('net::ERR_NAME_NOT_RESOLVED'), false)).toBe('network')
    const redirect = new TypeError('fetch failed', {
      cause: new Error('unexpected redirect'),
    })
    expect(failureForThrown(redirect, true)).toBe('endpoint')
    expect(failureForThrown(redirect, false)).toBe('network')
    expect(
      failureForThrown(new TypeError('fetch failed', { cause: { code: 'ENOTFOUND' } }), false),
    ).toBe('network')
  })

  it('redacts keys from a provider body', () => {
    const out = redactProviderBody(
      'Bearer sk-proj-abcdef123456 and gsk_ABCDEFGH and Token abcdefghijkl',
    )
    expect(out).not.toContain('abcdef123456')
    expect(out).not.toContain('gsk_ABCDEFGH')
    expect(out).not.toContain('abcdefghijkl')
    expect(redactProviderBody('<html><body>x</body></html>')).toBe('<HTML response>')
  })
})

function fakeFetch(status: number, body: string): CloudFetch & ReturnType<typeof vi.fn> {
  return vi.fn(async () => ({ ok: status >= 200 && status < 300, status, text: async () => body }))
}

describe('transcribeWithApi', () => {
  const base = { provider: openai, model: '', apiKey: 'sk-test', wav, language: null }

  it('returns the trimmed transcript and refuses redirects', async () => {
    const fetch = fakeFetch(200, '{"text":"  hello there ","languages":[{"code":"en"}]}')
    await expect(transcribeWithApi(base, fetch)).resolves.toEqual({ ok: true, text: 'hello there' })
    const init = fetch.mock.calls[0]?.[1] as { redirect: string; method: string }
    expect(init.redirect).toBe('error')
    expect(init.method).toBe('POST')
  })

  it('reports no speech, a missing key, a missing address and a too-large file', async () => {
    await expect(transcribeWithApi(base, fakeFetch(200, '{"text":"  "}'))).resolves.toEqual({
      ok: false,
      code: 'no-speech',
    })
    const never = fakeFetch(200, '')
    await expect(transcribeWithApi({ ...base, apiKey: ' ' }, never)).resolves.toMatchObject({
      code: 'no-key',
    })
    await expect(
      transcribeWithApi({ ...base, provider: custom, apiKey: '' }, never),
    ).resolves.toMatchObject({ code: 'no-url' })
    await expect(
      transcribeWithApi({ ...base, wav: new Uint8Array(CLOUD_MAX_UPLOAD_BYTES + 1) }, never),
    ).resolves.toMatchObject({ code: 'too-large' })
    expect(never).not.toHaveBeenCalled()
  })

  it('maps an HTTP failure with its status, never the body', async () => {
    const result = await transcribeWithApi(
      base,
      fakeFetch(429, '{"error":{"code":"insufficient_quota","message":"sk-secret"}}'),
    )
    expect(result).toEqual({ ok: false, code: 'quota', status: 429 })
  })

  it('times out a stuck request', async () => {
    const stuck: CloudFetch = (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal.addEventListener('abort', () =>
          reject(Object.assign(new Error('aborted'), { name: 'AbortError' })),
        )
      })
    await expect(transcribeWithApi(base, stuck, { timeoutMs: 5 })).resolves.toEqual({
      ok: false,
      code: 'timeout',
    })
  })

  it('accepts a plain-text answer from a custom server', async () => {
    await expect(
      transcribeWithApi(
        { ...base, provider: custom, baseUrl: 'http://localhost:8000/v1', apiKey: '' },
        fakeFetch(200, 'plain words'),
      ),
    ).resolves.toEqual({ ok: true, text: 'plain words' })
  })
})

describe('voice settings and keys', () => {
  const dirs: string[] = []
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
  })

  it('parses a pre-engine settings file as on-device with its model', () => {
    expect(parseVoiceSettings({ model: 'small' })).toEqual({
      ...defaultVoiceSettings(),
      model: 'small',
    })
  })

  it('drops unknown engines (including the reserved Onyou AI slot) and invalid fields', () => {
    const s = parseVoiceSettings({
      engine: 'onyou',
      apiProvider: 'nope',
      apiModels: { openai: 'bad model', groq: 'whisper-large-v3', other: 'x' },
      customBaseUrl: 'http://remote.example.com',
      apiKeys: { groq: 'gsk_1', openai: 'line\nbreak', other: 'k' },
    })
    expect(s.engine).toBe('local')
    expect(s.apiProvider).toBe('openai')
    expect(s.apiModels).toEqual({ groq: 'whisper-large-v3' })
    expect(s.customBaseUrl).toBe('')
    expect(s.apiKeys).toEqual({ groq: 'gsk_1' })
  })

  it('writes the file owner-only and reads it back', () => {
    const dir = mkdtempSync(join(tmpdir(), 'voice-settings-'))
    dirs.push(dir)
    const path = join(dir, 'voice-settings.json')
    const settings = {
      ...defaultVoiceSettings(),
      engine: 'api' as const,
      apiKeys: { groq: 'gsk_1' },
    }
    writeVoiceSettings(path, settings)
    expect(readVoiceSettings(path)).toEqual(settings)
    if (process.platform !== 'win32') expect(statSync(path).mode & 0o777).toBe(0o600)
  })

  it('reuses the OpenAI key from the AI settings unless it points at another server', () => {
    expect(aiSettingsOpenAiKey({ providers: { openai: { apiKey: 'sk-chat' } } })).toBe('sk-chat')
    expect(
      aiSettingsOpenAiKey({
        providers: { openai: { apiKey: 'sk-chat', baseUrl: 'https://api.openai.com/v1' } },
      }),
    ).toBe('sk-chat')
    expect(
      aiSettingsOpenAiKey({
        providers: { openai: { apiKey: 'sk-mirror', baseUrl: 'https://mirror.example.com/v1' } },
        media: { providers: { openai: { apiKey: 'sk-media' } } },
      }),
    ).toBe('sk-media')
    expect(aiSettingsOpenAiKey(null)).toBe('')
  })

  it('prefers a key saved for voice, then the AI settings key, and never reuses for others', () => {
    const ai = () => ({ providers: { openai: { apiKey: 'sk-chat' } } })
    const settings = defaultVoiceSettings()
    expect(resolveApiKey(settings, 'openai', ai)).toEqual({ key: 'sk-chat', source: 'ai-settings' })
    expect(resolveApiKey({ ...settings, apiKeys: { openai: 'sk-voice' } }, 'openai', ai)).toEqual({
      key: 'sk-voice',
      source: 'voice',
    })
    expect(resolveApiKey(settings, 'groq', ai)).toEqual({ key: '', source: null })
    const broken = () => {
      throw new Error('no file')
    }
    expect(resolveApiKey(settings, 'openai', broken)).toEqual({ key: '', source: null })
  })
})

describe('dictation shortcut setting', () => {
  it('stores a usable combo normalized and the default as empty', () => {
    expect(sanitizeShortcut('shift+alt+cmdorctrl+k', 'darwin')).toBe('CmdOrCtrl+Alt+Shift+K')
    expect(sanitizeShortcut('Ctrl+Alt+K', 'win32')).toBe('CmdOrCtrl+Alt+K')
    expect(sanitizeShortcut('CmdOrCtrl+Shift+J', 'darwin')).toBe('')
    expect(sanitizeShortcut('Shift+J', 'darwin')).toBe('')
    expect(sanitizeShortcut(7, 'linux')).toBe('')
  })

  it('defaults to empty and drops a broken value from the file', () => {
    expect(defaultVoiceSettings().shortcut).toBe('')
    expect(parseVoiceSettings({ shortcut: 'J' }).shortcut).toBe('')
    expect(parseVoiceSettings({ shortcut: 'CmdOrCtrl+Alt+K' }).shortcut).toBe('CmdOrCtrl+Alt+K')
  })
})

describe('transcription requests on the wire', () => {
  let server: Server | null = null
  afterEach(() => {
    server?.close()
    server = null
  })

  interface Seen {
    url: string
    headers: IncomingMessage['headers']
    body: Buffer
  }

  /** a loopback server on a free port that records one request and answers it */
  async function listen(status: number, answer: string, headers: Record<string, string> = {}) {
    const seen: Seen[] = []
    server = createServer((req, res) => {
      const chunks: Buffer[] = []
      req.on('data', (c: Buffer) => chunks.push(c))
      req.on('end', () => {
        seen.push({ url: req.url ?? '', headers: req.headers, body: Buffer.concat(chunks) })
        res.writeHead(status, { 'content-type': 'application/json', ...headers })
        res.end(answer)
      })
    })
    await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve))
    const { port } = server.address() as AddressInfo
    return { base: `http://127.0.0.1:${port}/v1`, seen }
  }

  const nodeFetch: CloudFetch = (url, init) => fetch(url, init as RequestInit)

  it('sends a multipart form with the literal languages[] field and the WAV', async () => {
    const { base, seen } = await listen(200, '{"text":"hi"}')
    const result = await transcribeWithApi(
      {
        // the OpenAI table entry pointed at the loopback server
        provider: { ...openai, baseUrl: base },
        model: '',
        apiKey: 'sk-test',
        wav,
        language: 'ko',
      },
      nodeFetch,
    )
    expect(result).toEqual({ ok: true, text: 'hi' })
    const req = seen[0]!
    expect(req.url).toBe('/v1/audio/transcriptions')
    expect(req.headers.authorization).toBe('Bearer sk-test')
    expect(req.headers['content-type']).toMatch(/^multipart\/form-data; boundary=/)
    const text = req.body.toString('latin1')
    expect(text).toContain('name="model"\r\n\r\ngpt-transcribe')
    expect(text).toContain('name="languages[]"\r\n\r\nko')
    expect(text).toContain('filename="audio.wav"')
    expect(text).toContain('Content-Type: audio/wav')
    expect(text).toContain(Buffer.from(wav).toString('latin1'))
  })

  it('sends Deepgram the raw WAV body', async () => {
    const { base, seen } = await listen(
      200,
      '{"results":{"channels":[{"alternatives":[{"transcript":"hello"}]}]}}',
    )
    const result = await transcribeWithApi(
      {
        provider: { ...getVoiceApiProvider('deepgram'), baseUrl: base },
        model: '',
        apiKey: 'dg',
        wav,
        language: null,
      },
      nodeFetch,
    )
    expect(result).toEqual({ ok: true, text: 'hello' })
    expect(seen[0]!.url).toBe('/v1/listen?model=nova-3&smart_format=true&detect_language=true')
    expect(seen[0]!.headers['content-type']).toBe('audio/wav')
    expect(seen[0]!.headers.authorization).toBe('Token dg')
    expect(new Uint8Array(seen[0]!.body)).toEqual(wav)
  })

  it('does not follow a redirect with the key and audio', async () => {
    const { base, seen } = await listen(307, '', { location: 'http://127.0.0.1:1/elsewhere' })
    const custom307 = await transcribeWithApi(
      { provider: custom, model: '', baseUrl: base, apiKey: 'k', wav, language: null },
      nodeFetch,
    )
    expect(custom307).toEqual({ ok: false, code: 'endpoint' })
    const fixed307 = await transcribeWithApi(
      { provider: { ...openai, baseUrl: base }, model: '', apiKey: 'k', wav, language: null },
      nodeFetch,
    )
    expect(fixed307).toEqual({ ok: false, code: 'network' })
    expect(seen).toHaveLength(2)
  })
})
