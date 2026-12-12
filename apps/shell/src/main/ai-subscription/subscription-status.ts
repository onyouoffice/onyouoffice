// Subscription state from the tool's own status command. Nothing here reads
// a credential file, the keychain or a token: Codex answers
// `codex login status` (plus the app-server's `account/read` for the plan and
// email shown on the card), and Google Antigravity answers its zero-model-call
// ACP status probe.
import type { AntigravityStatus } from '@genoffice/ai-provider/antigravity'
import type { SubscriptionStatus } from '../../shared/ai-subscription-api'
import type { ProcessResult } from './subscription-process'

export type RunStatus = (executable: string, args: string[]) => Promise<ProcessResult>

/** the exact status commands; the card never runs anything else to read state */
export const STATUS_ARGS: Record<'codex', string[]> = {
  codex: ['login', 'status'],
}

function accountEmail(value: unknown): string | undefined {
  return typeof value === 'string' && /^[^\s@]{1,100}@[^\s@]{1,150}$/.test(value)
    ? value
    : undefined
}

/** `account/read` of a signed-in Codex install, reduced to what the card shows. */
export function chatGptStatus(account: {
  type?: unknown
  email?: unknown
  planType?: unknown
}): SubscriptionStatus {
  if (account.type !== 'chatgpt') return { state: 'metered' }
  const tier = typeof account.planType === 'string' ? account.planType.toLowerCase() : ''
  const plans: Record<string, string> = {
    plus: 'Plus',
    pro: 'Pro',
    go: 'Go',
    free: 'Free',
    team: 'Team',
    business: 'Business',
    enterprise: 'Enterprise',
    edu: 'Edu',
  }
  const plan = Object.hasOwn(plans, tier) ? `ChatGPT ${plans[tier]}` : undefined
  const email = accountEmail(account.email)
  return { state: 'connected', ...(plan ? { plan } : {}), ...(email ? { email } : {}) }
}

/** The agy status probe, reduced to what the card shows (plan tier and live model list). */
export function antigravitySubscriptionStatus(status: AntigravityStatus): SubscriptionStatus {
  switch (status.state) {
    case 'ready':
      return {
        state: 'connected',
        ...(status.tier ? { plan: status.tier } : {}),
        models: status.models.map((model) => model.id),
        ...(status.currentModelId ? { defaultModel: status.currentModelId } : {}),
      }
    case 'cli-missing':
    case 'cli-outdated':
      return { state: 'missing' }
    case 'metered':
      return { state: 'metered' }
    case 'signed-out':
      return { state: 'signed-out' }
    case 'error':
      return { state: 'error' }
  }
}

export async function readSubscriptionStatus(
  provider: 'codex',
  executable: string,
  run: RunStatus,
): Promise<SubscriptionStatus> {
  try {
    const { code, output } = await run(executable, STATUS_ARGS[provider])
    if (/\bnot logged in\b/i.test(output)) return { state: 'signed-out' }
    if (code !== 0) return { state: 'error' }
    return /\blogged in using chatgpt\b/i.test(output)
      ? { state: 'connected' }
      : { state: 'metered' }
  } catch {
    return { state: 'error' }
  }
}
