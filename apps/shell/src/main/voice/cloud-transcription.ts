/**
 * Online transcription with the user's own API key: the service table, the request each
 * service expects, and one request run with a timeout. Runs in the shell main process only,
 * so keys never reach a renderer.
 *
 * The service list, default models and the ElevenLabs Scribe request follow OpenWhispr
 * (https://github.com/OpenWhispr/openwhispr) at commit 6d4a7d3:
 * src/models/modelRegistryData.json (`transcriptionProviders`),
 * src/models/appTranscriptionProviders.js, the OpenAI-compatible form in
 * src/helpers/audioManager.js and src/helpers/elevenLabsTranscription.js.
 * Copyright (c) 2024 OpenWhispr Team. MIT License, full text in tools/notices/openwhispr.txt.
 *
 * Changes: one table with a wire `protocol` per service instead of the registry catalog
 * and route resolver. The OpenAI-compatible request moved from the renderer to main and
 * keeps only file, model and the language hint (no dictionary prompt, keywords, streaming or
 * segments). `gpt-transcribe` takes `languages[]` instead of `language`, per OpenAI's speech
 * to text guide. Deepgram's prerecorded /v1/listen (raw WAV body) is new; upstream only
 * streams to Deepgram. Every request refuses redirects so the key and audio never follow
 * one to another host.
 *
 * Model ids are defaults, not rules: the user can type any id, and a saved choice of "the
 * default" is stored empty, so a retired default is replaced by changing this table only.
 */
import type { VoiceApiFailure } from '@genoffice/ui/voice-bridge'
import { failureForStatus, failureForThrown } from './cloud-errors'

export type TranscriptionProtocol = 'openai-audio' | 'deepgram' | 'elevenlabs'

export type VoiceApiProviderId = 'openai' | 'groq' | 'deepgram' | 'elevenlabs' | 'custom'

export interface VoiceApiProvider {
  readonly id: VoiceApiProviderId
  readonly label: string
  readonly protocol: TranscriptionProtocol
  /** fixed endpoint base; empty for the custom server, whose address the user types */
  readonly baseUrl: string
  readonly defaultModel: string
  readonly suggestedModels: readonly string[]
  readonly keyPlaceholder: string
  /** a self-hosted server may need no key */
  readonly keyOptional?: boolean
  /** the AI settings provider whose saved key this service can reuse */
  readonly reusesAiKey?: 'openai'
}

/**
 * The services, in the order the settings list them. Defaults checked 2026-11-28:
 * OpenAI recommends gpt-transcribe and shuts the whisper-1 / gpt-4o-*-transcribe models
 * down on 2027-02-26; Groq, Deepgram and ElevenLabs as OpenWhispr lists them.
 */
export const VOICE_API_PROVIDERS: readonly VoiceApiProvider[] = [
  {
    id: 'openai',
    label: 'OpenAI',
    protocol: 'openai-audio',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-transcribe',
    suggestedModels: ['gpt-transcribe', 'gpt-4o-mini-transcribe', 'gpt-4o-transcribe', 'whisper-1'],
    keyPlaceholder: 'sk-...',
    reusesAiKey: 'openai',
  },
  {
    id: 'groq',
    label: 'Groq',
    protocol: 'openai-audio',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'whisper-large-v3-turbo',
    suggestedModels: ['whisper-large-v3-turbo', 'whisper-large-v3'],
    keyPlaceholder: 'gsk_...',
  },
  {
    id: 'deepgram',
    label: 'Deepgram',
    protocol: 'deepgram',
    baseUrl: 'https://api.deepgram.com/v1',
    defaultModel: 'nova-3',
    suggestedModels: ['nova-3'],
    keyPlaceholder: '',
  },
  {
    id: 'elevenlabs',
    label: 'ElevenLabs',
    protocol: 'elevenlabs',
    baseUrl: 'https://api.elevenlabs.io/v1',
    defaultModel: 'scribe_v3',
    suggestedModels: ['scribe_v3', 'scribe_v2', 'scribe_v1'],
    keyPlaceholder: 'sk_...',
  },
  {
    id: 'custom',
    label: '',
    protocol: 'openai-audio',
    baseUrl: '',
    defaultModel: 'whisper-1',
    suggestedModels: [],
    keyPlaceholder: '',
    keyOptional: true,
  },
]

export const DEFAULT_VOICE_API_PROVIDER: VoiceApiProviderId = 'openai'

export function isVoiceApiProviderId(value: unknown): value is VoiceApiProviderId {
  return typeof value === 'string' && VOICE_API_PROVIDERS.some((p) => p.id === value)
}

export function getVoiceApiProvider(id: VoiceApiProviderId): VoiceApiProvider {
  return VOICE_API_PROVIDERS.find((p) => p.id === id) ?? VOICE_API_PROVIDERS[0]!
}

/** OpenAI's models that take one `language`; anything newer takes `languages[]` */
const OPENAI_SINGLE_LANGUAGE_MODELS = new Set([
  'whisper-1',
  'gpt-4o-transcribe',
  'gpt-4o-mini-transcribe',
  'gpt-4o-transcribe-diarize',
])

/** the form field a language hint goes in, for an OpenAI-compatible request */
export function languageField(provider: VoiceApiProviderId, model: string): string {
  if (provider !== 'openai') return 'language'
  return OPENAI_SINGLE_LANGUAGE_MODELS.has(model) ? 'language' : 'languages[]'
}

/** ElevenLabs lists Filipino rather than Tagalog */
const ELEVENLABS_LANGUAGE_CODES: Record<string, string> = { tl: 'fil' }

/** online services take up to 25 MB; dictation WAVs stay well under it */
export const CLOUD_MAX_UPLOAD_BYTES = 25 * 1024 * 1024

const MAX_MODEL_CHARS = 128
const MAX_KEY_CHARS = 1024

/** a model id the user typed: trimmed, bounded, no whitespace or control characters */
export function sanitizeModelId(value: unknown): string {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  if (trimmed.length > MAX_MODEL_CHARS || !/^[\w.:/@+-]*$/.test(trimmed)) return ''
  return trimmed
}

/** an API key the user typed: trimmed, bounded, printable ASCII only (it goes in a header) */
export function sanitizeApiKey(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (trimmed.length > MAX_KEY_CHARS || !/^[\x21-\x7e]*$/.test(trimmed)) return null
  return trimmed
}

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

/**
 * The custom server's base URL, or null when it is not usable: https, or plain http only to
 * this computer (a local whisper server), no embedded credentials, under 2048 characters.
 */
export function sanitizeBaseUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (trimmed === '') return ''
  if (trimmed.length > 2048) return null
  let url: URL
  try {
    url = new URL(trimmed)
  } catch {
    return null
  }
  if (url.username || url.password) return null
  const local = LOOPBACK_HOSTS.has(url.hostname) || url.hostname.endsWith('.localhost')
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) return null
  url.hash = ''
  return url.toString()
}

/** {base}/audio/transcriptions, keeping a query string last; a full route is kept as typed */
export function transcriptionsUrl(base: string): string {
  const q = base.indexOf('?')
  const path = (q === -1 ? base : base.slice(0, q)).replace(/\/+$/, '')
  const query = q === -1 ? '' : base.slice(q)
  const full = /\/audio\/transcriptions$/.test(path) ? path : `${path}/audio/transcriptions`
  return `${full}${query}`
}

export interface TranscriptionRequestInput {
  readonly provider: VoiceApiProvider
  /** the model to use; empty means the provider default */
  readonly model: string
  /** the custom server's base URL (ignored for fixed services) */
  readonly baseUrl?: string
  readonly apiKey: string
  /** 16 kHz mono PCM16 WAV */
  readonly wav: Uint8Array
  /** whisper language code, or null to let the service detect it */
  readonly language: string | null
}

export interface BuiltRequest {
  readonly url: string
  readonly headers: Record<string, string>
  readonly body: FormData | Uint8Array
  readonly model: string
}

function wavBlob(wav: Uint8Array): Blob {
  // copy into a plain ArrayBuffer: Blob refuses a SharedArrayBuffer-backed view
  const copy = new Uint8Array(wav.byteLength)
  copy.set(wav)
  return new Blob([copy.buffer], { type: 'audio/wav' })
}

/** The request one service expects. Throws `no-url` when the custom server has no address. */
export function buildTranscriptionRequest(input: TranscriptionRequestInput): BuiltRequest {
  const { provider, apiKey, wav, language } = input
  const model = input.model.trim() || provider.defaultModel
  const key = apiKey.trim()
  if (provider.protocol === 'deepgram') {
    const params = new URLSearchParams({ model, smart_format: 'true' })
    if (language) params.set('language', language)
    else params.set('detect_language', 'true')
    return {
      url: `${provider.baseUrl}/listen?${params.toString()}`,
      headers: { Authorization: `Token ${key}`, 'Content-Type': 'audio/wav' },
      body: wav,
      model,
    }
  }
  const form = new FormData()
  form.append('file', wavBlob(wav), 'audio.wav')
  if (provider.protocol === 'elevenlabs') {
    form.append('model_id', model)
    // Scribe tags non-speech sounds ("(laughter)") unless told not to; those would be inserted
    form.append('tag_audio_events', 'false')
    form.append('timestamps_granularity', 'none')
    if (language) form.append('language_code', ELEVENLABS_LANGUAGE_CODES[language] ?? language)
    return {
      url: `${provider.baseUrl}/speech-to-text`,
      headers: { 'xi-api-key': key },
      body: form,
      model,
    }
  }
  // openai-audio: OpenAI, Groq and any OpenAI-compatible server
  form.append('model', model)
  if (language) form.append(languageField(provider.id, model), language)
  let base = provider.baseUrl
  if (provider.id === 'custom') {
    const custom = sanitizeBaseUrl(input.baseUrl ?? '')
    if (!custom) throw Object.assign(new Error('no server address'), { failure: 'no-url' })
    base = custom
  }
  return {
    url: transcriptionsUrl(base),
    // FormData sets its own multipart Content-Type with the boundary
    headers: key ? { Authorization: `Bearer ${key}` } : {},
    body: form,
    model,
  }
}

/** ElevenLabs Scribe can answer silence with this text instead of an empty string */
const SCRIBE_SILENCE_MARKER = '[pause]'

/** The transcript in a service's JSON answer, or null when the answer has none. */
export function parseTranscript(protocol: TranscriptionProtocol, data: unknown): string | null {
  if (protocol === 'deepgram') {
    const transcript = (
      data as {
        results?: { channels?: { alternatives?: { transcript?: unknown }[] }[] }
      } | null
    )?.results?.channels?.[0]?.alternatives?.[0]?.transcript
    return typeof transcript === 'string' ? transcript : null
  }
  const text = (data as { text?: unknown } | null)?.text
  if (typeof text !== 'string') return null
  if (protocol === 'elevenlabs' && text.trim() === SCRIBE_SILENCE_MARKER) return ''
  return text
}

/** generous for a slow upload, bounded so a stuck request ends: 30 s plus half the audio length */
export function cloudTimeoutMs(wavBytes: number): number {
  const audioSeconds = Math.max(0, wavBytes - 44) / (16000 * 2)
  return Math.min(5 * 60_000, 30_000 + Math.ceil(audioSeconds * 500))
}

export type CloudFetch = (
  url: string,
  init: {
    method: 'POST'
    headers: Record<string, string>
    body: FormData | Uint8Array
    redirect: 'error'
    signal: AbortSignal
  },
) => Promise<{
  readonly ok: boolean
  readonly status: number
  text(): Promise<string>
}>

export type CloudTranscribeResult =
  | { readonly ok: true; readonly text: string }
  | {
      readonly ok: false
      readonly code: VoiceApiFailure | 'no-speech' | 'bad-audio'
      /** HTTP status when the service answered; for a log line, never the body */
      readonly status?: number
    }

/** One transcription request. Never throws; the key and audio are never logged. */
export async function transcribeWithApi(
  input: TranscriptionRequestInput,
  fetchImpl: CloudFetch,
  options: { timeoutMs?: number } = {},
): Promise<CloudTranscribeResult> {
  const { provider } = input
  const selfHosted = provider.id === 'custom'
  if (input.wav.byteLength === 0) return { ok: false, code: 'bad-audio' }
  if (input.wav.byteLength > CLOUD_MAX_UPLOAD_BYTES) return { ok: false, code: 'too-large' }
  if (!input.apiKey.trim() && !provider.keyOptional) return { ok: false, code: 'no-key' }
  let request: BuiltRequest
  try {
    request = buildTranscriptionRequest(input)
  } catch {
    return { ok: false, code: 'no-url' }
  }
  const controller = new AbortController()
  const timer = setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? cloudTimeoutMs(input.wav.byteLength),
  )
  try {
    const response = await fetchImpl(request.url, {
      method: 'POST',
      headers: request.headers,
      body: request.body,
      // a fixed endpoint never redirects; following one would carry the key and the audio
      redirect: 'error',
      signal: controller.signal,
    })
    const body = await response.text()
    if (!response.ok) {
      return {
        ok: false,
        code: failureForStatus(response.status, body, selfHosted),
        status: response.status,
      }
    }
    let data: unknown = null
    try {
      data = JSON.parse(body)
    } catch {
      // a plain-text answer (a server that ignored response_format) is the transcript itself
      data = selfHosted ? { text: body } : null
    }
    const text = parseTranscript(provider.protocol, data)
    if (text === null) return { ok: false, code: 'bad-request', status: response.status }
    const trimmed = text.trim()
    return trimmed ? { ok: true, text: trimmed } : { ok: false, code: 'no-speech' }
  } catch (error) {
    if (controller.signal.aborted) return { ok: false, code: 'timeout' }
    return { ok: false, code: failureForThrown(error, selfHosted) }
  } finally {
    clearTimeout(timer)
  }
}
