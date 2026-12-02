/**
 * Subscription connection card: connect a ChatGPT plan (through the Codex
 * command line tool) or a Claude plan (through Claude Code) without a
 * terminal. The main process owns every step (install, browser sign-in, sign
 * out, status, test); the renderer names a provider and an action, never a
 * path, URL or command.
 */

/** the AI settings provider ids these subscriptions drive */
export type SubscriptionProvider = 'claude-plan' | 'codex'

export const SUBSCRIPTION_PROVIDERS: readonly SubscriptionProvider[] = ['claude-plan', 'codex']

export function isSubscriptionProvider(value: unknown): value is SubscriptionProvider {
  return value === 'claude-plan' || value === 'codex'
}

/**
 * - `missing`: the tool is not installed (or not where the app looks)
 * - `signed-out`: installed, not signed in
 * - `metered`: signed in with an API key or another provider, not a plan
 * - `connected`: signed in with a plan; `plan` and `email` when the tool reports them
 * - `unverified`: the app installed it, but the installed binary failed the
 *   publisher check, so nothing runs it
 * - `error`: the status command could not be read
 */
export type SubscriptionStatus =
  | { state: 'missing' | 'signed-out' | 'metered' | 'unverified' | 'error' }
  | { state: 'connected'; plan?: string; email?: string }

/** Why a connect / sign-out / test did not succeed. Raw tool output never reaches the renderer. */
export type SubscriptionFailure =
  'cancelled' | 'busy' | 'install-failed' | 'unverified' | 'missing' | 'sign-in-failed' | 'failed'

export type SubscriptionResult = { ok: true } | { ok: false; code: SubscriptionFailure }

/** progress of a connect job, pushed to the window that started it; `done` when it ends */
export interface SubscriptionEvent {
  provider: SubscriptionProvider
  stage: 'installing' | 'browser' | 'done'
}

export type SubscriptionAction = 'cancel' | 'browser' | 'logout'

export interface SubscriptionApi {
  /** read the state through the tool's own status command */
  subscriptionStatus(provider: SubscriptionProvider): Promise<SubscriptionStatus>
  /**
   * Install if missing (Claude Code, after a native confirmation; ChatGPT opens
   * the official download page instead), then start the tool's browser sign-in.
   * Settles when sign-in finishes, fails or is cancelled.
   */
  connectSubscription(provider: SubscriptionProvider): Promise<SubscriptionResult>
  /** cancel or re-open the browser for the running sign-in, or sign out */
  subscriptionAction(
    provider: SubscriptionProvider,
    action: SubscriptionAction,
  ): Promise<SubscriptionResult>
  /** one short request through the signed-in plan */
  testSubscription(provider: SubscriptionProvider): Promise<SubscriptionResult>
  /** open Settings › AI Model with this provider's card (first-run entry point) */
  openSubscriptionConnect(provider: SubscriptionProvider): Promise<void>
  onSubscriptionEvent(handler: (event: SubscriptionEvent) => void): () => void
}

export const SUBSCRIPTION_CHANNELS = {
  status: 'ai-subscription:status',
  connect: 'ai-subscription:connect',
  action: 'ai-subscription:action',
  test: 'ai-subscription:test',
  open: 'ai-subscription:open',
  event: 'ai-subscription:event',
} as const
