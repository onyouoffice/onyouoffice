// Subscription state from each tool's own status command. Nothing here reads
// a credential file, the keychain or a token: Claude Code answers
// `claude auth status --json` and Codex answers `codex login status` (plus the
// app-server's `account/read` for the plan and email shown on the card).
// Ported from the earlier agent panel work and rewired to the current
// providers' sign-in rules.
import { parseClaudeAuthStatus, readClaudeAccount } from '@genoffice/ai-provider/claude-plan'
import type { SubscriptionProvider, SubscriptionStatus } from '../../shared/ai-subscription-api'
import type { ProcessResult } from './subscription-process'

export type RunStatus = (executable: string, args: string[]) => Promise<ProcessResult>

/** the exact status commands; the card never runs anything else to read state */
export const STATUS_ARGS: Record<SubscriptionProvider, string[]> = {
  'claude-plan': ['auth', 'status', '--json'],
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

export async function readSubscriptionStatus(
  provider: SubscriptionProvider,
  executable: string,
  run: RunStatus,
): Promise<SubscriptionStatus> {
  try {
    const { code, output } = await run(executable, STATUS_ARGS[provider])
    if (provider === 'codex') {
      if (/\bnot logged in\b/i.test(output)) return { state: 'signed-out' }
      if (code !== 0) return { state: 'error' }
      return /\blogged in using chatgpt\b/i.test(output)
        ? { state: 'connected' }
        : { state: 'metered' }
    }
    // the same gate the Claude plan provider applies before every turn
    const auth = parseClaudeAuthStatus(output)
    if (!auth.ok) {
      if (auth.reason === 'signed-out') return { state: 'signed-out' }
      if (auth.reason === 'not-subscription') return { state: 'metered' }
      return { state: 'error' }
    }
    return { state: 'connected', ...readClaudeAccount(output) }
  } catch {
    return { state: 'error' }
  }
}
