import { randomUUID } from 'node:crypto'
import type { VoiceApiFailure } from '@genoffice/ui/voice-bridge'

/**
 * Dictation through the Onyou AI relay (`onyou` voice engine): one 16 kHz
 * mono PCM16 WAV per request to POST /v1/audio/transcriptions, paid from the
 * same credit wallet as chat. Electron-free (the fetch is injected).
 *
 * Each recording gets one UUID Idempotency-Key. An answer that is lost on the
 * way back (network error, timeout, an ambiguous 5xx) is never uploaded again
 * under a new key, which would charge twice: the same key is looked up with an
 * empty POST instead, and the user decides whether to record again.
 */

export const ONYOU_TRANSCRIBE_MODEL = 'onyou-transcribe-1'
/** relay limits: 120 s of audio, 4 MiB per file */
export const ONYOU_VOICE_MAX_SECONDS = 120
export const ONYOU_VOICE_MAX_BYTES = 4 * 1024 * 1024
const WAV_HEADER_BYTES = 44
const PCM_BYTES_PER_SECOND = 16_000 * 2
/** the relay takes these hints; anything else is sent without one (automatic detection) */
const LANGUAGE_HINTS = new Set(['ko', 'en'])
const UPLOAD_TIMEOUT_MS = 75_000
const RECEIPT_TIMEOUT_MS = 12_000
const RECEIPT_WAIT_MAX_MS = 5_000

export type OnyouTranscribeResult =
  | { ok: true; text: string; chargedUnits?: number }
  | { ok: false; code: VoiceApiFailure | 'no-speech'; status?: number; chargedUnits?: number }

export type OnyouVoiceFetch = (url: string, init: RequestInit) => Promise<Response>

export interface OnyouTranscribeInput {
  base: string
  accessToken: string
  /** X-Onyou-Client and X-Onyou-Install */
  headers: Record<string, string>
  wav: Uint8Array
  language: string | null
  fetch: OnyouVoiceFetch
  recordingId?: string
  sleep?: (ms: number) => Promise<void>
}

function units(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : undefined
}

function failureFor(status: number, code: unknown): VoiceApiFailure {
  if (status === 401 || code === 'tenant_mismatch' || code === 'unsupported_client') return 'auth'
  if (status === 402) return 'quota'
  if (status === 403) return 'denied'
  if (status === 404) return 'model'
  if (status === 413) return 'too-large'
  if (status === 429) return 'rate-limit'
  if (status === 400 || status === 415) return 'bad-request'
  return 'unavailable'
}

function retryAfterMs(response: Response): number {
  const header = response.headers.get('Retry-After')?.trim()
  const seconds = header && /^\d+$/.test(header) ? Number(header) : 1
  return Math.min(RECEIPT_WAIT_MAX_MS, seconds * 1000)
}

export async function transcribeWithOnyou(
  input: OnyouTranscribeInput,
): Promise<OnyouTranscribeResult> {
  const { wav } = input
  const seconds = (wav.byteLength - WAV_HEADER_BYTES) / PCM_BYTES_PER_SECOND
  if (wav.byteLength > ONYOU_VOICE_MAX_BYTES || seconds > ONYOU_VOICE_MAX_SECONDS) {
    return { ok: false, code: 'too-large' }
  }
  const recordingId = input.recordingId ?? randomUUID()
  const url = input.base + '/v1/audio/transcriptions'
  const headers = {
    ...input.headers,
    authorization: 'Bearer ' + input.accessToken,
    'Idempotency-Key': recordingId,
  }
  const form = new FormData()
  form.append('file', new Blob([wav as BlobPart], { type: 'audio/wav' }), 'dictation.wav')
  form.append('model', ONYOU_TRANSCRIBE_MODEL)
  if (input.language && LANGUAGE_HINTS.has(input.language)) form.append('language', input.language)
  form.append('response_format', 'json')

  let response: Response
  try {
    response = await input.fetch(url, {
      method: 'POST',
      headers,
      body: form,
      redirect: 'error',
      signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
    })
  } catch {
    return checkReceipt(input, url, headers)
  }
  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null
  if (response.ok) {
    const usage = (body?.usage ?? null) as Record<string, unknown> | null
    if (body?.model !== ONYOU_TRANSCRIBE_MODEL || typeof body.text !== 'string') {
      return { ok: false, code: 'unavailable', status: response.status }
    }
    const chargedUnits = units(usage?.charged_units)
    const text = body.text.trim()
    if (!text)
      return { ok: false, code: 'no-speech', ...(chargedUnits !== undefined && { chargedUnits }) }
    return { ok: true, text, ...(chargedUnits !== undefined && { chargedUnits }) }
  }
  const error = (body?.error ?? null) as Record<string, unknown> | null
  // a 5xx without the relay's envelope may have run anyway: read this key's receipt
  if (response.status >= 500 && !error) return checkReceipt(input, url, headers)
  const receipt = (error?.receipt ?? body?.receipt ?? null) as Record<string, unknown> | null
  const chargedUnits = units(receipt?.charged_units)
  return {
    ok: false,
    code: failureFor(response.status, error?.code),
    status: response.status,
    ...(chargedUnits !== undefined && { chargedUnits }),
  }
}

/**
 * The answer was lost: an empty POST under the same key reads the receipt.
 * Whatever it says, the text is gone; report the charge it confirms.
 */
async function checkReceipt(
  input: OnyouTranscribeInput,
  url: string,
  headers: Record<string, string>,
): Promise<OnyouTranscribeResult> {
  const sleep = input.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  for (let attempt = 0; attempt < 2; attempt++) {
    let response: Response
    try {
      response = await input.fetch(url, {
        method: 'POST',
        headers,
        redirect: 'error',
        signal: AbortSignal.timeout(RECEIPT_TIMEOUT_MS),
      })
    } catch {
      return { ok: false, code: 'network' }
    }
    const body = (await response.json().catch(() => null)) as Record<string, unknown> | null
    const error = (body?.error ?? null) as Record<string, unknown> | null
    const receipt = (error?.receipt ?? body?.receipt ?? null) as Record<string, unknown> | null
    if (response.status === 404) return { ok: false, code: 'network', status: 404 }
    if (receipt?.status === 'processing' && attempt === 0) {
      await sleep(retryAfterMs(response))
      continue
    }
    const chargedUnits = units(receipt?.charged_units)
    return {
      ok: false,
      code: 'unavailable',
      status: response.status,
      ...(chargedUnits !== undefined && { chargedUnits }),
    }
  }
  return { ok: false, code: 'timeout' }
}
