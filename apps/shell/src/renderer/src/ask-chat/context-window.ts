import type { AiSettings } from '@genoffice/ai-provider'
import { activeProvider, declaredModelProfile } from '@genoffice/ai-provider/browser'

/**
 * The selected model's context window in tokens, when its endpoint declares
 * one (a custom or local endpoint's model declaration or `/models` probe).
 * Built-in providers publish none, so the chat keeps the default compaction
 * budget for them.
 */
export function selectedContextWindow(settings: AiSettings | null): number | undefined {
  if (!settings) return undefined
  const config = settings.providers?.[activeProvider(settings)]
  if (!config?.model) return undefined
  return declaredModelProfile(config.profile, config.model)?.contextWindow
}
