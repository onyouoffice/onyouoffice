/**
 * Voice dictation settings in <userData>/voice-settings.json: the on-device model, the
 * engine (on this device or an online service), the online service choice, the keys
 * saved for those services and the dictation shortcut.
 *
 * Keys are stored the way the AI settings store theirs (ai-settings.json): a JSON file in
 * userData written atomically with owner-only permissions (0600), healed to 0600 on read.
 * They never leave the main process; the renderer only learns whether a key is set and its
 * last four characters (apiKeyHint), so the user can tell which key is saved.
 *
 * An OpenAI key already saved in the AI settings is reused rather than asked for twice,
 * unless that key points at another server (a custom base URL on the OpenAI provider).
 * ai-settings.json is only read here, never written.
 */
import { ONYOU_AI_ENABLED } from '@genoffice/i18n'
import { readFileSync } from 'node:fs'
import { restrictFileToOwner, writeJsonAtomic } from '@genoffice/electron-utils/atomic-write'
import type { VoiceEngineId } from '@genoffice/ui/voice-bridge'
import { availableVoiceEngines } from '@genoffice/ui/voice-bridge'
import {
  DEFAULT_DICTATION_SHORTCUT,
  parseDictationShortcut,
  serializeDictationShortcut,
} from '@genoffice/ui/dictation-shortcut'
import {
  DEFAULT_VOICE_API_PROVIDER,
  VOICE_API_PROVIDERS,
  getVoiceApiProvider,
  isVoiceApiProviderId,
  sanitizeApiKey,
  sanitizeBaseUrl,
  sanitizeModelId,
  type VoiceApiProviderId,
} from './cloud-transcription'
import { DEFAULT_WHISPER_MODEL, isWhisperModelId, type WhisperModelId } from './whisper-models'

export interface VoiceSettings {
  model: WhisperModelId
  engine: VoiceEngineId
  apiProvider: VoiceApiProviderId
  /** typed model per service; absent or empty = the service default */
  apiModels: Partial<Record<VoiceApiProviderId, string>>
  customBaseUrl: string
  apiKeys: Partial<Record<VoiceApiProviderId, string>>
  /** the dictation shortcut (`CmdOrCtrl+Shift+J`); '' = the default */
  shortcut: string
}

export function defaultVoiceSettings(): VoiceSettings {
  return {
    model: DEFAULT_WHISPER_MODEL,
    engine: 'local',
    apiProvider: DEFAULT_VOICE_API_PROVIDER,
    apiModels: {},
    customBaseUrl: '',
    apiKeys: {},
    shortcut: '',
  }
}

/** a shortcut as it is stored: normalized, or '' for the default and anything unusable */
export function sanitizeShortcut(value: unknown, platform: string = process.platform): string {
  const combo = parseDictationShortcut(value, platform === 'darwin')
  const text = combo ? serializeDictationShortcut(combo) : ''
  return text === DEFAULT_DICTATION_SHORTCUT ? '' : text
}

function isAvailableEngine(value: unknown): value is VoiceEngineId {
  // Onyou AI may be picked only with the switch on; whether the user is signed
  // in is checked per dictation, so a sign-out does not reset the choice
  return (
    (availableVoiceEngines() as unknown[]).includes(value) ||
    (ONYOU_AI_ENABLED && value === 'onyou')
  )
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

/** a parsed settings file, every field checked; unknown or broken values take the default */
export function parseVoiceSettings(raw: unknown): VoiceSettings {
  const src = record(raw)
  const out = defaultVoiceSettings()
  if (isWhisperModelId(src.model)) out.model = src.model
  if (isAvailableEngine(src.engine)) out.engine = src.engine
  if (isVoiceApiProviderId(src.apiProvider)) out.apiProvider = src.apiProvider
  for (const [id, value] of Object.entries(record(src.apiModels))) {
    const model = sanitizeModelId(value)
    if (isVoiceApiProviderId(id) && model) out.apiModels[id] = model
  }
  const base = sanitizeBaseUrl(src.customBaseUrl)
  if (base) out.customBaseUrl = base
  for (const [id, value] of Object.entries(record(src.apiKeys))) {
    const key = sanitizeApiKey(value)
    if (isVoiceApiProviderId(id) && key) out.apiKeys[id] = key
  }
  out.shortcut = sanitizeShortcut(src.shortcut)
  return out
}

export function readVoiceSettings(path: string): VoiceSettings {
  restrictFileToOwner(path)
  try {
    return parseVoiceSettings(JSON.parse(readFileSync(path, 'utf8')))
  } catch {
    // first run or unreadable: the defaults
    return defaultVoiceSettings()
  }
}

export function writeVoiceSettings(path: string, settings: VoiceSettings): void {
  try {
    writeJsonAtomic(path, settings, 0o600)
  } catch {
    // the choice simply does not persist
  }
}

const OPENAI_OFFICIAL_BASE = /^https:\/\/api\.openai\.com\/v1\/?$/

/**
 * The OpenAI key the AI settings already hold (chat provider first, then the image and
 * media provider), or '' when there is none or it belongs to another server.
 */
export function aiSettingsOpenAiKey(aiSettings: unknown): string {
  const candidates = [
    record(record(record(aiSettings).providers).openai),
    record(record(record(record(aiSettings).media).providers).openai),
  ]
  for (const config of candidates) {
    const key = sanitizeApiKey(config.apiKey)
    if (!key) continue
    const base = typeof config.baseUrl === 'string' ? config.baseUrl.trim() : ''
    if (base && !OPENAI_OFFICIAL_BASE.test(base)) continue
    return key
  }
  return ''
}

export interface ResolvedKey {
  readonly key: string
  readonly source: 'voice' | 'ai-settings' | null
}

/** the key a service is called with: one saved for voice wins, then a reusable AI key */
export function resolveApiKey(
  settings: VoiceSettings,
  provider: VoiceApiProviderId,
  readAiSettings: () => unknown,
): ResolvedKey {
  const own = settings.apiKeys[provider]
  if (own) return { key: own, source: 'voice' }
  if (getVoiceApiProvider(provider).reusesAiKey === 'openai') {
    let ai: unknown
    try {
      ai = readAiSettings()
    } catch {
      ai = null
    }
    const key = aiSettingsOpenAiKey(ai)
    if (key) return { key, source: 'ai-settings' }
  }
  return { key: '', source: null }
}

/** every service id, for iterating views in table order */
export const VOICE_API_PROVIDER_IDS: readonly VoiceApiProviderId[] = VOICE_API_PROVIDERS.map(
  (p) => p.id,
)

/** the last four characters of a key, or '' when the key is too short to show any safely */
export function apiKeyHint(key: string): string {
  return key.length >= 12 ? key.slice(-4) : ''
}
