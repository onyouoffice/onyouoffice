/**
 * Onyou AI: the app's own credit-based AI service, reached through a relay.
 *
 * With the switch off the provider is not
 * listed, no `window.onyouAi` bridge is exposed and the voice engine stays
 * hidden, so the app behaves exactly as without it. It also needs
 * a relay address (ONYOU_AI_RELAY_URL below, or the ONYOU_AI_RELAY_URL
 * environment variable in unpackaged builds); without one the feature reports
 * itself unavailable.
 */

/** The release switch. Purchases have their own: the relay reports whether billing is open. */
const ONYOU_AI_LAUNCHED = true

/**
 * Set by the shell main process, and only by it, for an unpackaged run with
 * ONYOU_AI_DEV=1 and a loopback relay (apps/shell/src/main/onyou-ai-dev.ts);
 * it removes the variable in every other case, before any renderer starts.
 */
export const ONYOU_AI_DEV_ACTIVE_ENV = 'ONYOU_AI_DEV_ACTIVE'

/**
 * The development demo (tools/onyou-ai-fake-relay). The main process and the
 * preloads read the variable main left in the environment; renderer pages,
 * which have no `process`, follow the bridge their preload exposed under the
 * same check. A packaged build never has the variable.
 */
function onyouAiDev(): boolean {
  if ((globalThis as { onyouAi?: unknown }).onyouAi) return true
  // a sandboxed preload's `process` is in scope but is not a property of globalThis
  const env = typeof process === 'undefined' ? undefined : process?.env
  return env?.[ONYOU_AI_DEV_ACTIVE_ENV] === '1'
}

/** Node's, a preload's, or none (renderer pages); this package carries no Node types */
declare const process: { env?: Record<string, string | undefined> } | undefined

/** On for a launch build, or for the unpackaged development demo. */
export const ONYOU_AI_ENABLED: boolean = ONYOU_AI_LAUNCHED || onyouAiDev()

/** The relay's base URL for packaged builds. Empty: no relay, feature unavailable. */
export const ONYOU_AI_RELAY_URL = 'https://relay.onyouoffice.com'
