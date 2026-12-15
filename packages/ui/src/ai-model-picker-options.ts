import {
  AI_PROVIDERS,
  activeProvider,
  providerThinkingLevels,
  chatProviderConfigured,
  customEndpointLabel,
  resolveCustomEndpoints,
  upsertCustomEndpoint,
  withProviderPicked,
  type AiProviderId,
  type AiSettings,
} from '@genoffice/ai-provider/browser'

export interface AiModelPickerGroup {
  readonly id: AiProviderId
  /** set on custom groups: one group per saved endpoint */
  readonly endpoint?: string | undefined
  readonly label: string
  readonly models: readonly string[]
}

/** the two plan providers that run the user's own signed-in CLI */
export type AiModelPickerSubscriptionId = 'codex' | 'antigravity'

/** live state of a plan provider's CLI on this machine: signed in with a plan, and the models it offers */
export interface AiModelPickerSubscription {
  readonly ready: boolean
  readonly models?: readonly string[] | undefined
}

export type AiModelPickerSubscriptions = Partial<
  Record<AiModelPickerSubscriptionId, AiModelPickerSubscription>
>

export interface AiModelPickerSelection {
  readonly provider: AiProviderId
  readonly endpoint?: string | undefined
  readonly model: string
}

/**
 * Providers the composer chip may switch to: Genspark while signed in, every
 * other vendor once it has a usable configuration, so picking a row never lands on a 401. A model
 * typed into the settings page that is not in the catalog is listed first.
 */
export function aiModelPickerGroups(
  input: AiSettings,
  gskLoggedIn: boolean,
  /** Onyou AI signed in (window.onyouAi state); the provider is listed only then */
  onyouSignedIn = false,
  /** plan CLIs probed live on this machine (shell only); a signed-in one is listed with its models */
  liveSubscriptions?: AiModelPickerSubscriptions,
): AiModelPickerGroup[] {
  const settings = resolveCustomEndpoints(input)
  const current = activeProvider(settings)
  const groups: AiModelPickerGroup[] = []
  for (const meta of AI_PROVIDERS) {
    if (meta.id === 'custom') {
      for (const ep of settings.customEndpoints ?? []) {
        if (!ep.baseUrl || !ep.model) continue
        // Declared models come before a server probe's answer: a profile entry
        // is the user's own list, which outranks what the server advertised
        // (a server that no longer serves an id the user pinned keeps it
        // selectable). The configured model is pinned to the top, as before.
        const ids = [ep.model, ...(ep.modelProfiles ?? []).map((m) => m.id), ...(ep.models ?? [])]
        const seen = new Set<string>()
        const models = ids.filter((m) => {
          if (!m || seen.has(m)) return false
          seen.add(m)
          return true
        })
        groups.push({
          id: meta.id,
          endpoint: ep.id,
          label: customEndpointLabel(ep, meta.label),
          models,
        })
      }
      continue
    }
    const config = settings.providers?.[meta.id]
    const stored = config?.model?.trim() ?? ''
    if (meta.needsCliPath) {
      // A live status takes precedence over a saved selection. Without a
      // probe, keep the active plan even when Auto and discovery store nothing.
      const live = liveSubscriptions?.[meta.id as AiModelPickerSubscriptionId]
      const configured =
        current === meta.id ||
        input.provider === meta.id ||
        Boolean(stored || config?.cliPath?.trim())
      if (!(live?.ready ?? configured)) continue
      // Auto ('') first, so the CLI's own default stays one click away
      const seen = new Set<string>([''])
      const models = ['']
      for (const m of [stored, ...meta.models, ...(live?.models ?? [])]) {
        const id = m.trim()
        if (!id || seen.has(id)) continue
        seen.add(id)
        models.push(id)
      }
      groups.push({ id: meta.id, label: meta.label, models })
      continue
    }
    const usable =
      meta.id === 'genspark'
        ? gskLoggedIn
        : meta.id === 'onyou'
          ? onyouSignedIn
          : chatProviderConfigured(meta, config)
    if (!usable) continue
    const models = stored && !meta.models.includes(stored) ? [stored, ...meta.models] : meta.models
    if (models.length === 0) continue
    groups.push({ id: meta.id, label: meta.label, models })
  }
  return groups
}

export function aiModelPickerSelection(input: AiSettings): AiModelPickerSelection {
  const settings = resolveCustomEndpoints(input)
  const provider = activeProvider(settings)
  const meta = AI_PROVIDERS.find((m) => m.id === provider)
  const model = settings.providers?.[provider]?.model?.trim() || meta?.defaultModel || ''
  if (provider === 'custom' && settings.customEndpoint) {
    return { provider, endpoint: settings.customEndpoint, model }
  }
  return { provider, model }
}

export function withAiModelSelection(input: AiSettings, pick: AiModelPickerSelection): AiSettings {
  // a model picked here is the user's own choice of provider
  const settings = withProviderPicked(resolveCustomEndpoints(input))
  if (pick.provider === 'custom' && pick.endpoint) {
    const ep = settings.customEndpoints?.find((e) => e.id === pick.endpoint)
    if (ep) {
      return {
        ...upsertCustomEndpoint(settings, { ...ep, model: pick.model }, true),
        provider: 'custom',
      }
    }
  }
  const config = settings.providers[pick.provider] ?? { apiKey: '', model: '' }
  return {
    ...settings,
    provider: pick.provider,
    providers: { ...settings.providers, [pick.provider]: { ...config, model: pick.model } },
  }
}

/** Keep other models' choices and the active custom endpoint's mirror intact. */
export function withModelEffort(input: AiSettings, value: string): AiSettings {
  const settings = resolveCustomEndpoints(input)
  const { provider, model, endpoint } = aiModelPickerSelection(settings)
  const config = settings.providers[provider]
  if (!config || !model || config.model !== model) return input
  const levels = providerThinkingLevels(provider, config)
  if (!levels.length || (value && !levels.some((level) => level === value))) return input
  const picks = { ...config.thinking }
  if (value) picks[model] = value
  else delete picks[model]
  const thinking = Object.keys(picks).length ? picks : undefined
  if (provider === 'custom') {
    const ep = settings.customEndpoints?.find((item) => item.id === endpoint)
    return ep ? upsertCustomEndpoint(settings, { ...ep, thinking }) : input
  }
  return {
    ...settings,
    providers: { ...settings.providers, [provider]: { ...config, thinking } },
  }
}

export function effortLabel(level: string): string {
  return level === 'xhigh' ? 'Extra High' : level.charAt(0).toUpperCase() + level.slice(1)
}
