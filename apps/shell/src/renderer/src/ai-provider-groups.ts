// Settings › AI Model › Provider list, grouped as the owner reads it:
// plans first, then the free routes, then every provider that takes an API key.

/** Pseudo provider value for Ollama / LM Studio; saved as a `custom` endpoint. */
export const LOCAL_PROVIDER_OPTION = '__local'

/**
 * Sign-in providers that need no key, in list order: the ChatGPT plan, the
 * Google AI plan, then Onyou AI credits and Genspark (each listed only when
 * its build flag is on).
 */
const PLAN_IDS = ['codex', 'antigravity', 'onyou', 'genspark']

export interface ProviderGroups<T extends { id: string }> {
  plan: T[]
  /** `local` is true when the custom provider exists to carry a local endpoint */
  free: { local: boolean; openrouter?: T | undefined }
  /** every other provider in catalog order, custom included */
  key: T[]
}

export function groupProviders<T extends { id: string }>(catalog: readonly T[]): ProviderGroups<T> {
  return {
    plan: catalog
      .filter((c) => PLAN_IDS.includes(c.id))
      .sort((a, b) => PLAN_IDS.indexOf(a.id) - PLAN_IDS.indexOf(b.id)),
    free: {
      local: catalog.some((c) => c.id === 'custom'),
      openrouter: catalog.find((c) => c.id === 'openrouter'),
    },
    key: catalog.filter((c) => !PLAN_IDS.includes(c.id) && c.id !== 'openrouter'),
  }
}
