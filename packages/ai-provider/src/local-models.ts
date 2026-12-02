// Auto-detect of Ollama and LM Studio on this computer (main process only).
//
// Only the two fixed loopback origins in LOCAL_AI_SERVERS are contacted: no
// address comes from the renderer, redirects are refused, each request has a
// short timeout and a body cap, and a server that is not running simply reports
// `running: false`. Response shapes are the servers' documented listing routes;
// the selection rules (Ollama: chat-capable models via /api/show, LM Studio: llm
// entries of /api/v1/models) follow the approach of OpenCode's local provider
// plugins (https://github.com/sst/opencode, MIT), re-implemented here with
// plain fetch.
import { readCappedResponseText } from './protocols/shared'
import {
  LOCAL_AI_SERVERS,
  localBaseUrl,
  type LocalAiDetection,
  type LocalAiKind,
  type LocalAiServer,
} from './local-presets'
import type { AiCustomModelProfile } from './types'

/** a loopback server answers in milliseconds; anything slower is not usable right now */
const PROBE_TIMEOUT_MS = 1500
const MAX_BODY_BYTES = 1024 * 1024
/** /api/show is one request per model; a huge library is capped rather than fanned out */
const MAX_SHOW_REQUESTS = 24
const SHOW_CONCURRENCY = 4
const MAX_MODELS = 200

export interface LocalModelEntry {
  id: string
  name?: string | undefined
  /** the server reports tool calling; undefined = unknown */
  tools?: boolean | undefined
  vision?: boolean | undefined
  contextWindow?: number | undefined
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const posInt = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : undefined

/** Ollama `GET /api/tags` → installed model ids (`model`, else `name`), sorted. */
export function parseOllamaTags(body: unknown): string[] {
  if (!isRecord(body) || !Array.isArray(body.models)) return []
  const ids = new Set<string>()
  for (const entry of body.models) {
    if (!isRecord(entry)) continue
    const id = typeof entry.model === 'string' && entry.model ? entry.model : entry.name
    if (typeof id === 'string' && id.trim()) ids.add(id.trim())
    if (ids.size >= MAX_MODELS) break
  }
  return [...ids].sort((a, b) => a.localeCompare(b))
}

/**
 * Ollama `POST /api/show` → what the model can do. `capabilities` lists
 * "completion", "tools", "vision", "thinking", "embedding"…; the context length
 * sits in `model_info` under `<architecture>.context_length`. Older servers
 * omit `capabilities`, which leaves every flag unknown.
 */
export function parseOllamaShow(
  id: string,
  body: unknown,
): LocalModelEntry & { chat?: boolean | undefined } {
  if (!isRecord(body)) return { id }
  const caps = Array.isArray(body.capabilities)
    ? body.capabilities.filter((c): c is string => typeof c === 'string')
    : undefined
  let contextWindow: number | undefined
  if (isRecord(body.model_info)) {
    for (const [key, value] of Object.entries(body.model_info)) {
      if (key.endsWith('.context_length') && posInt(value)) {
        contextWindow = posInt(value)
        break
      }
    }
  }
  return {
    id,
    ...(caps
      ? {
          chat: caps.includes('completion'),
          tools: caps.includes('tools'),
          vision: caps.includes('vision'),
        }
      : {}),
    ...(contextWindow ? { contextWindow } : {}),
  }
}

/**
 * LM Studio model listing → chat models. Accepts the REST v1 shape
 * (`/api/v1/models`: `{ models: [{ type, key, display_name, max_context_length,
 * loaded_instances, capabilities: { vision, trained_for_tool_use } }] }`) and
 * the older v0 shape (`/api/v0/models`: `{ data: [{ id, type, max_context_length }] }`).
 * Embedding models are dropped. A loaded instance's own context length wins over
 * the model's maximum, since that is what a request actually gets.
 */
export function parseLmStudioModels(body: unknown): LocalModelEntry[] {
  if (!isRecord(body)) return []
  const list = Array.isArray(body.models) ? body.models : Array.isArray(body.data) ? body.data : []
  const out: LocalModelEntry[] = []
  const seen = new Set<string>()
  for (const entry of list) {
    if (!isRecord(entry)) continue
    const type = entry.type
    if (type !== 'llm' && type !== 'vlm') continue
    const raw = typeof entry.key === 'string' ? entry.key : entry.id
    const id = typeof raw === 'string' ? raw.trim() : ''
    if (!id || seen.has(id)) continue
    seen.add(id)
    const caps = isRecord(entry.capabilities) ? entry.capabilities : undefined
    const loaded = Array.isArray(entry.loaded_instances)
      ? entry.loaded_instances
          .map((i) =>
            isRecord(i) && isRecord(i.config) ? posInt(i.config.context_length) : undefined,
          )
          .filter((n): n is number => n !== undefined)
      : []
    const contextWindow = loaded.length > 0 ? Math.min(...loaded) : posInt(entry.max_context_length)
    const vision =
      typeof caps?.vision === 'boolean'
        ? caps.vision
        : typeof entry.has_vision_adapter === 'boolean'
          ? entry.has_vision_adapter
          : type === 'vlm'
            ? true
            : undefined
    out.push({
      id,
      ...(typeof entry.display_name === 'string' && entry.display_name
        ? { name: entry.display_name.slice(0, 128) }
        : {}),
      ...(typeof caps?.trained_for_tool_use === 'boolean'
        ? { tools: caps.trained_for_tool_use }
        : {}),
      ...(vision !== undefined ? { vision } : {}),
      ...(contextWindow ? { contextWindow } : {}),
    })
    if (out.length >= MAX_MODELS) break
  }
  // tool-trained models first: the assistant drives documents through tool calls
  return out.sort((a, b) => Number(b.tools === true) - Number(a.tools === true))
}

/** the picker's model list plus the capability facts worth caching on the endpoint */
export function toServer(
  kind: LocalAiKind,
  running: boolean,
  entries: LocalModelEntry[],
): LocalAiServer {
  const profiles: AiCustomModelProfile[] = []
  for (const e of entries) {
    const p: AiCustomModelProfile = {
      id: e.id,
      ...(e.name && e.name !== e.id ? { name: e.name } : {}),
      ...(e.vision !== undefined ? { vision: e.vision } : {}),
      ...(e.contextWindow ? { contextWindow: e.contextWindow } : {}),
    }
    if (Object.keys(p).length > 1) profiles.push(p)
  }
  return {
    kind,
    running,
    baseUrl: localBaseUrl(kind),
    models: entries.map((e) => e.id),
    ...(profiles.length > 0 ? { profiles } : {}),
  }
}

type Fetch = typeof fetch

async function getJson(
  fetchImpl: Fetch,
  url: string,
  init: RequestInit = {},
): Promise<{ ok: boolean; body?: unknown }> {
  const response = await fetchImpl(url, {
    ...init,
    redirect: 'error',
    signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    headers: { Accept: 'application/json', ...(init.headers ?? {}) },
  })
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined)
    return { ok: false }
  }
  const text = await readCappedResponseText(response, { maxBytes: MAX_BODY_BYTES })
  return { ok: true, body: JSON.parse(text) as unknown }
}

async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let next = 0
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++
      out[i] = await fn(items[i] as T, i)
    }
  })
  await Promise.all(workers)
  return out
}

/**
 * Ollama: installed models, keeping the ones that can chat and call tools.
 * A model whose capabilities are unknown (older server, /api/show failed or
 * past the request cap) is kept; one the server says cannot call tools is
 * dropped, because Ollama rejects tool requests to it.
 */
export async function probeOllama(fetchImpl: Fetch = fetch): Promise<LocalAiServer> {
  const origin = LOCAL_AI_SERVERS.ollama.origin
  try {
    const tags = await getJson(fetchImpl, `${origin}/api/tags`)
    if (!tags.ok) return toServer('ollama', false, [])
    const ids = parseOllamaTags(tags.body)
    const entries = await mapLimit(ids, SHOW_CONCURRENCY, async (id, index) => {
      if (index >= MAX_SHOW_REQUESTS) return { id } as ReturnType<typeof parseOllamaShow>
      try {
        const show = await getJson(fetchImpl, `${origin}/api/show`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: id }),
        })
        return show.ok ? parseOllamaShow(id, show.body) : { id }
      } catch {
        return { id }
      }
    })
    const usable = entries
      .filter((e) => e.chat !== false && e.tools !== false)
      .map(({ chat: _chat, ...e }) => e)
    return toServer('ollama', true, usable)
  } catch {
    return toServer('ollama', false, [])
  }
}

/** LM Studio: the REST v1 listing, falling back to v0 on servers that predate it. */
export async function probeLmStudio(fetchImpl: Fetch = fetch): Promise<LocalAiServer> {
  const origin = LOCAL_AI_SERVERS.lmstudio.origin
  try {
    let listing = await getJson(fetchImpl, `${origin}/api/v1/models`)
    if (!listing.ok) listing = await getJson(fetchImpl, `${origin}/api/v0/models`)
    if (!listing.ok) return toServer('lmstudio', false, [])
    return toServer('lmstudio', true, parseLmStudioModels(listing.body))
  } catch {
    return toServer('lmstudio', false, [])
  }
}

/** Both servers, probed in parallel. Never rejects. */
export async function detectLocalModels(fetchImpl: Fetch = fetch): Promise<LocalAiDetection> {
  const servers = await Promise.all([probeOllama(fetchImpl), probeLmStudio(fetchImpl)])
  return { servers }
}
