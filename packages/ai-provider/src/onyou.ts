import type { AgentMessage, AgentToolDef } from '@genoffice/agent-core'
import { ONYOU_AI_ENABLED } from '../../i18n/src/onyou-ai'
import type { StreamCallbacks } from './protocols/shared'
import type { AiChatResponse, AiProviderConfig } from './types'

/**
 * Onyou AI as a chat provider. The relay session lives in the desktop main
 * process (apps/shell onyou-ai-*.ts), so this package only routes: the shell
 * installs the streamer with setOnyouRelayStream, and streamForProvider /
 * chatForProvider hand every 'onyou' request to it. Without the switch, or
 * before the shell installed it (editor-only builds, tests), the provider
 * reports itself unavailable instead of reaching any network.
 */

export { ONYOU_AI_ENABLED } from '../../i18n/src/onyou-ai'

/**
 * The relay's tiers. `auto` (the relay picks per request) stays a valid saved
 * value so older settings load, but it is no longer offered and runs as Fast.
 */
export const ONYOU_MODELS = ['auto', 'fast', 'balanced', 'best'] as const
export type OnyouModel = (typeof ONYOU_MODELS)[number]
/** The tiers the app offers; Fast is the default. */
export const ONYOU_LISTED_MODELS = ['fast', 'balanced', 'best'] as const
export type OnyouListedModel = (typeof ONYOU_LISTED_MODELS)[number]
export const ONYOU_DEFAULT_MODEL: OnyouListedModel = 'fast'

/** The tier a request runs on: the saved one, or Fast when none (or `auto`) is saved. */
export function onyouTierFor(model: string | undefined | null): OnyouListedModel {
  return (ONYOU_LISTED_MODELS as readonly string[]).includes(model ?? '')
    ? (model as OnyouListedModel)
    : ONYOU_DEFAULT_MODEL
}

export function isOnyouModel(value: unknown): value is OnyouModel {
  return typeof value === 'string' && (ONYOU_MODELS as readonly string[]).includes(value)
}

/**
 * The relay refused a request before running it: `credits` (402, the wallet
 * cannot hold the request's cap) or `busy` (429, too many requests in flight
 * for the account). Nothing was charged. The shell retries once, then
 * reports the refusal as an OnyouNoticeError.
 */
export class OnyouRelayRejectedError extends Error {
  constructor(
    readonly reason: 'credits' | 'busy',
    readonly retryAfterMs?: number,
  ) {
    super(
      reason === 'credits'
        ? 'Not enough Onyou Office credits for this request.'
        : 'Onyou is busy with your other requests. Try again in a moment.',
    )
    this.name = 'OnyouRelayRejectedError'
  }
}

/**
 * A failed Onyou request in words for the user: the message is already in the
 * UI language and names Onyou, so the apps show it as it is instead of their
 * own text for the code (which names other services).
 */
export class OnyouNoticeError extends Error {
  constructor(
    message: string,
    readonly code?: 'credits' | 'network' | 'overloaded',
    options?: ErrorOptions,
  ) {
    super(message, options)
    this.name = 'OnyouNoticeError'
  }
}

/** One streamed relay turn; same arguments as streamForProvider after routing. */
export type OnyouRelayStream = (
  config: AiProviderConfig,
  system: string,
  messages: AgentMessage[],
  tools: AgentToolDef[],
  maxTokens: number,
  cb: StreamCallbacks,
) => Promise<void>

let relayStream: OnyouRelayStream | null = null

/** The shell main process installs the relay streamer once at startup (null removes it). */
export function setOnyouRelayStream(stream: OnyouRelayStream | null): void {
  relayStream = stream
}

export function streamOnyouRelay(
  config: AiProviderConfig,
  system: string,
  messages: AgentMessage[],
  tools: AgentToolDef[],
  maxTokens: number,
  cb: StreamCallbacks,
): Promise<void> {
  if (!ONYOU_AI_ENABLED || !relayStream) {
    return Promise.reject(new Error('Onyou is not available in this app.'))
  }
  return relayStream(config, system, messages, tools, maxTokens, cb)
}

/** One-shot chat over the same streamer (naming, summaries): the deltas, joined. */
export async function chatOnyouRelay(
  config: AiProviderConfig,
  system: string,
  user: string,
  signal: AbortSignal,
): Promise<AiChatResponse> {
  let content = ''
  try {
    await streamOnyouRelay(config, system, [{ role: 'user', text: user }], [], 4096, {
      signal,
      onDelta: (text) => {
        content += text
      },
      onToolCall: () => {},
    })
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
  return { ok: true, content }
}
