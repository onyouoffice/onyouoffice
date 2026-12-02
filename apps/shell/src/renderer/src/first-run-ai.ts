// What a new user can chat with right away: a running Ollama / LM Studio with a
// model (asked of the loopback ports without asking the user), and, only when
// the user presses the button to look for them, a signed-in ChatGPT plan (codex
// CLI) or Claude plan (claude CLI). Running those programs is the user's call,
// never automatic. Shared by the onboarding's last step and the Home setup
// banner, so both offer the same choices.
import {
  withLocalAiEndpoint,
  type AiSettings,
  type CodexModelCatalog,
  type LocalAiDetection,
  type LocalAiServer,
} from '@genoffice/ai-provider/browser'
import { aiModelPickerGroups, aiModelPickerSelection, withAiModelSelection } from '@genoffice/ui'

export type PlanProvider = 'codex' | 'claude-plan'

export interface Plan {
  provider: PlanProvider
  model: string
}

export type FirstRunChoice = { kind: 'plan'; plan: Plan } | { kind: 'local'; server: LocalAiServer }

export interface FirstRunDetection {
  settings: AiSettings
  /** the active provider already works: nothing to offer */
  usable: boolean
  plans: Plan[]
  /** running local servers that have at least one model */
  local: LocalAiServer[]
}

/** the active provider has a usable configuration (same rule as the composer's model chip) */
/** `onyouSignedIn`: Onyou AI counts as usable while its account is signed in */
export function aiSettingsUsable(settings: AiSettings, onyouSignedIn = false): boolean {
  const current = aiModelPickerSelection(settings)
  return aiModelPickerGroups(settings, false, onyouSignedIn).some(
    (g) => g.id === current.provider && (g.id !== 'custom' || g.endpoint === current.endpoint),
  )
}

/** a model listing succeeds only when the CLI is installed and signed in */
export function planFromCatalog(
  provider: PlanProvider,
  catalog: CodexModelCatalog | null | undefined,
): Plan | null {
  if (!catalog) return null
  return { provider, model: catalog.defaultModel || catalog.models?.[0] || '' }
}

export function usableLocalServers(
  detection: LocalAiDetection | null | undefined,
): LocalAiServer[] {
  return (detection?.servers ?? []).filter((s) => s.running && s.models.length > 0)
}

/** The one-click choices, plans first. Empty when the settings already work. */
export function firstRunChoices(
  detection: Pick<FirstRunDetection, 'usable' | 'plans' | 'local'> | null,
): FirstRunChoice[] {
  if (!detection || detection.usable) return []
  return [
    ...detection.plans.map((plan): FirstRunChoice => ({ kind: 'plan', plan })),
    ...detection.local.map((server): FirstRunChoice => ({ kind: 'local', server })),
  ]
}

/** Settings with the choice selected as the active provider. */
export function applyFirstRunChoice(settings: AiSettings, choice: FirstRunChoice): AiSettings {
  if (choice.kind === 'plan') {
    return withAiModelSelection(settings, {
      provider: choice.plan.provider,
      model: choice.plan.model,
    })
  }
  return withLocalAiEndpoint(settings, choice.server, choice.server.models[0] ?? '')
}

export interface FirstRunApi {
  getAiSettings?: () => Promise<AiSettings>
  getCodexModels?: (cliPath?: string) => Promise<CodexModelCatalog>
  getClaudePlanModels?: (cliPath?: string) => Promise<CodexModelCatalog>
  getLocalModels?: () => Promise<LocalAiDetection>
}

/**
 * Onboarding and the Home banner mount together on first launch; one probe of
 * each CLI and of the loopback ports serves both while it is in flight.
 */
const inFlight = new Map<string, Promise<unknown>>()
function shared<T>(key: string, run: () => Promise<T>): Promise<T> {
  const pending = inFlight.get(key) as Promise<T> | undefined
  if (pending) return pending
  const next = run().finally(() => inFlight.delete(key))
  inFlight.set(key, next)
  return next
}

/**
 * Look for what can answer chats. The codex and claude CLIs run only with
 * `cli: true`, which a button the user pressed passes; by default plans stay
 * empty. `localWhen: 'no-plan'` (the banner) skips the loopback probe when a
 * plan was found; onboarding probes in parallel so the last step is ready by
 * the time the user reaches it.
 */
export async function detectFirstRun(
  api: FirstRunApi | undefined,
  localWhen: 'always' | 'no-plan' = 'always',
  { cli = false }: { readonly cli?: boolean } = {},
): Promise<FirstRunDetection | null> {
  if (!api?.getAiSettings) return null
  const settings = await api.getAiSettings().catch(() => null)
  if (!settings) return null
  if (aiSettingsUsable(settings)) return { settings, usable: true, plans: [], local: [] }
  const { getLocalModels, getCodexModels, getClaudePlanModels } = api
  const probeLocal = () =>
    getLocalModels
      ? shared('local', () => getLocalModels()).catch(() => null)
      : Promise.resolve(null)
  const [chatgpt, claude, earlyLocal] = await Promise.all([
    cli && getCodexModels
      ? shared('codex', () => getCodexModels(undefined)).catch(() => null)
      : null,
    cli && getClaudePlanModels
      ? shared('claude', () => getClaudePlanModels(undefined)).catch(() => null)
      : null,
    localWhen === 'always' ? probeLocal() : Promise.resolve(null),
  ])
  const plans = [planFromCatalog('codex', chatgpt), planFromCatalog('claude-plan', claude)].filter(
    (p): p is Plan => p !== null,
  )
  const localDetection =
    localWhen === 'always' ? earlyLocal : plans.length === 0 ? await probeLocal() : null
  return { settings, usable: false, plans, local: usableLocalServers(localDetection) }
}
