// Ollama and LM Studio as ready-made `custom` endpoints. Both servers speak the
// OpenAI chat-completions protocol on `<origin>/v1`, so a detected local model
// becomes an ordinary custom endpoint entry and everything downstream (model
// picker, profiles, request path) is the existing custom-endpoint machinery.
// Browser-safe: no Node imports; the loopback probe lives in ./local-models.
import { newCustomEndpointId, upsertCustomEndpoint } from './custom-endpoints'
import type { AiCustomEndpoint, AiCustomModelProfile, AiSettings } from './types'

export type LocalAiKind = 'ollama' | 'lmstudio'

export interface LocalAiServerInfo {
  name: string
  /** the fixed loopback origin probed for auto-detect */
  origin: string
  /**
   * Both servers ignore the key, but the request path requires one for a custom
   * endpoint; these are the placeholders each vendor's own docs use.
   */
  apiKey: string
  /** official download page */
  downloadUrl: string
}

export const LOCAL_AI_SERVERS: Record<LocalAiKind, LocalAiServerInfo> = {
  ollama: {
    name: 'Ollama',
    origin: 'http://127.0.0.1:11434',
    apiKey: 'ollama',
    downloadUrl: 'https://ollama.com/download',
  },
  lmstudio: {
    name: 'LM Studio',
    origin: 'http://127.0.0.1:1234',
    apiKey: 'lm-studio',
    downloadUrl: 'https://lmstudio.ai',
  },
}

export const LOCAL_AI_KINDS = Object.keys(LOCAL_AI_SERVERS) as LocalAiKind[]

/** a local model can take minutes to load and answer its first token */
const LOCAL_IDLE_TIMEOUT_MS = 300_000

/** One detected local server: its chat models and what the server says about them. */
export interface LocalAiServer {
  kind: LocalAiKind
  /** the server answered its listing route */
  running: boolean
  /** the OpenAI-compatible base the chat request uses */
  baseUrl: string
  models: string[]
  profiles?: AiCustomModelProfile[] | undefined
}

export interface LocalAiDetection {
  servers: LocalAiServer[]
}

export function localBaseUrl(kind: LocalAiKind): string {
  return `${LOCAL_AI_SERVERS[kind].origin}/v1`
}

/** Which local server a custom endpoint points at, if it is one of the two presets. */
export function localEndpointKind(baseUrl: string | undefined): LocalAiKind | undefined {
  const value = (baseUrl ?? '').trim().replace(/\/+$/, '')
  return LOCAL_AI_KINDS.find((kind) => value === localBaseUrl(kind))
}

/**
 * Settings with the local server saved as a custom endpoint and selected as the
 * active provider. An existing endpoint at the same address is updated rather
 * than duplicated, so a second click only changes the model.
 */
export function withLocalAiEndpoint(
  settings: AiSettings,
  server: Pick<LocalAiServer, 'kind' | 'models' | 'profiles'>,
  model: string,
): AiSettings {
  const info = LOCAL_AI_SERVERS[server.kind]
  const baseUrl = localBaseUrl(server.kind)
  const existing = settings.customEndpoints?.find((e) => e.baseUrl.replace(/\/+$/, '') === baseUrl)
  const endpoint: AiCustomEndpoint = {
    ...(existing ?? {
      id: newCustomEndpointId(),
      name: info.name,
      idleTimeoutMs: LOCAL_IDLE_TIMEOUT_MS,
    }),
    baseUrl,
    apiKey: existing?.apiKey || info.apiKey,
    model,
    ...(server.models.length > 0 ? { models: server.models } : {}),
    ...(server.profiles && server.profiles.length > 0 ? { probedProfiles: server.profiles } : {}),
  }
  // choosing the local server is the user's own pick: a pending provider choice is resolved
  const { retiredProvider: _retired, ...picked } = upsertCustomEndpoint(settings, endpoint, true)
  return { ...picked, provider: 'custom' }
}
