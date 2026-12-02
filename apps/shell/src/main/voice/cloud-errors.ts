/**
 * Turns a failed online transcription request into one of the voice failure codes.
 *
 * Adapted from OpenWhispr (https://github.com/OpenWhispr/openwhispr),
 * src/helpers/providerHttpErrors.js at commit 6d4a7d3.
 * Copyright (c) 2024 OpenWhispr Team. MIT License, full text in tools/notices/openwhispr.txt.
 *
 * Changes: ported to TypeScript and cut down to the transcription surface. The classifier
 * returns a VoiceApiFailure code instead of an Error with i18n keys and English twins; the
 * renderer words it from VOICE_STRINGS. A self-hosted 404 that names no model becomes
 * `endpoint` (wrong address), and a refused redirect becomes `endpoint` for the custom
 * server and `network` for the fixed services. Dropped the request-id and technical-detail
 * plumbing, the settings deep links and the AI SDK retry unwrapping. redactProviderBody is
 * kept for any caller that has to show or log a body; the voice IPC logs only the status.
 */
import type { VoiceApiFailure } from '@genoffice/ui/voice-bridge'

const INVALID_KEY_SIGNAL =
  /invalid[ _-]?(x-)?api[ _-]?key|incorrect api key|api_key_invalid|authentication_error|unauthorized/i
// Only signals that mean the account is out of credit. Rate-limit 429s use broader words.
const QUOTA_SIGNAL =
  /insufficient_quota|credit balance|insufficient (credits|balance|funds)|out of credits|payment required/i
// ElevenLabs answers an exhausted quota, and a key without the permission, with a 401.
const ELEVENLABS_QUOTA_SIGNAL = /"status"\s*:\s*"quota_exceeded"/
const ELEVENLABS_PERMISSION_SIGNAL = /"status"\s*:\s*"missing_permissions"/
const MODEL_SIGNAL =
  /model_not_found|model[^.\n]{0,80}(not found|does not exist|not available|is not supported)|(unknown|invalid|unsupported) model/i

const NETWORK_CODES = new Set([
  'ENOTFOUND',
  'EAI_AGAIN',
  'ECONNREFUSED',
  'ECONNRESET',
  'EPIPE',
  'ETIMEDOUT',
  'UND_ERR_SOCKET',
  'UND_ERR_CONNECT_TIMEOUT',
  'CERT_HAS_EXPIRED',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
])

// Electron's net.fetch rejects with a plain Error whose message is the Chromium net error.
const ELECTRON_NET_ERROR = /net::ERR_[A-Z_]+/
const ELECTRON_NET_TIMEOUTS = new Set(['net::ERR_TIMED_OUT', 'net::ERR_CONNECTION_TIMED_OUT'])
// A redirect refused under redirect: "error", as Electron's net.fetch and Node's fetch word it.
const REFUSED_REDIRECT =
  /redirect policy was 'error'|unexpected redirect|redirect mode is set to error/i

export function failureForStatus(
  status: number,
  body: string,
  selfHosted: boolean,
): VoiceApiFailure {
  if ((status === 400 || status === 401) && ELEVENLABS_QUOTA_SIGNAL.test(body)) return 'quota'
  if (status === 401 && ELEVENLABS_PERMISSION_SIGNAL.test(body)) return 'denied'
  if (status === 401) return 'auth'
  if ((status === 400 || status === 403) && INVALID_KEY_SIGNAL.test(body)) return 'auth'
  if (status === 402) return 'quota'
  if ([400, 403, 429].includes(status) && QUOTA_SIGNAL.test(body)) return 'quota'
  if (status === 403) return 'denied'
  if (status === 429) return 'rate-limit'
  if (status === 404) {
    // a self-hosted 404 is far more often a wrong address than a wrong model
    return selfHosted && !MODEL_SIGNAL.test(body) ? 'endpoint' : 'model'
  }
  if (status === 400 && MODEL_SIGNAL.test(body)) return 'model'
  if (status === 413) return 'too-large'
  if ([400, 415, 422].includes(status)) return 'bad-request'
  if (status === 408 || status === 504) return 'timeout'
  if (status >= 500 && status < 600) return 'unavailable'
  if (status >= 300 && status < 400) return selfHosted ? 'endpoint' : 'network'
  return 'bad-request'
}

interface ErrorLike {
  readonly name?: unknown
  readonly message?: unknown
  readonly code?: unknown
  readonly cause?: { readonly code?: unknown; readonly message?: unknown } | undefined
}

/** A fetch that threw (no HTTP status): timeout, refused redirect or no connection. */
export function failureForThrown(error: unknown, selfHosted: boolean): VoiceApiFailure {
  const err = (error ?? {}) as ErrorLike
  const message = typeof err.message === 'string' ? err.message : ''
  const causeMessage = typeof err.cause?.message === 'string' ? err.cause.message : ''
  if (err.name === 'TimeoutError' || err.name === 'AbortError') return 'timeout'
  if (REFUSED_REDIRECT.test(message) || REFUSED_REDIRECT.test(causeMessage)) {
    // only the custom server's address is the user's to correct
    return selfHosted ? 'endpoint' : 'network'
  }
  const net = message.match(ELECTRON_NET_ERROR)?.[0]
  if (net) return ELECTRON_NET_TIMEOUTS.has(net) ? 'timeout' : 'network'
  if ([err.code, err.cause?.code].some((c) => typeof c === 'string' && NETWORK_CODES.has(c))) {
    return 'network'
  }
  return 'network'
}

const MAX_DETAIL_CHARS = 500

const SECRET_PATTERNS: readonly [RegExp, string][] = [
  [/\bBearer\s+[A-Za-z0-9._~+/=-]{4,}/gi, 'Bearer [redacted]'],
  [/\bToken\s+[A-Za-z0-9._~+/=-]{8,}/g, 'Token [redacted]'],
  [/\bsk-(?:ant-|proj-)?[A-Za-z0-9_*.-]{4,}/g, '[redacted]'],
  [/\bgsk_[A-Za-z0-9*]{4,}/g, '[redacted]'],
  [/\bsk_[A-Za-z0-9*]{4,}/g, '[redacted]'],
]

/** A provider body made safe to show: keys masked, HTML dropped, whitespace folded, capped. */
export function redactProviderBody(body: string): string {
  if (/<\s*(!doctype|html|body|head)\b/i.test(body)) return '<HTML response>'
  let text = body
  for (const [pattern, replacement] of SECRET_PATTERNS) text = text.replace(pattern, replacement)
  text = text.replace(/\s+/g, ' ').trim()
  return text.length > MAX_DETAIL_CHARS ? `${text.slice(0, MAX_DETAIL_CHARS)}…` : text
}
