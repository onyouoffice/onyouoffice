// Free-model helpers shared by the settings picker (browser) and the
// OpenRouter sign-in (main process). Pure: no I/O.
import type { AiCustomModelProfile, CodexModelCatalog } from './types'

/**
 * A model that costs nothing per token: OpenRouter's `:free` variants, or any
 * entry whose published `pricing` (USD per token, as decimal strings) is zero
 * for both prompt and completion. The suffix alone is enough, so the shipped
 * offline list filters the same way the live catalog does.
 */
export function isFreeModel(id: string, pricing?: unknown): boolean {
  if (/:free$/i.test(id)) return true
  if (typeof pricing !== 'object' || pricing === null) return false
  const p = pricing as Record<string, unknown>
  const zero = (v: unknown) =>
    (typeof v === 'string' || typeof v === 'number') && v !== '' && Number(v) === 0
  return zero(p.prompt) && zero(p.completion)
}

/** The ids of a catalog that cost nothing, in server order. */
export function freeModelIds(catalog: Pick<CodexModelCatalog, 'models' | 'profiles'>): string[] {
  const free = new Set((catalog.profiles ?? []).filter((p) => p.free).map((p) => p.id))
  return catalog.models.filter((id) => free.has(id) || isFreeModel(id))
}

/**
 * The free model a one-click "use free models" setup selects: a zero-priced
 * model that takes tool definitions (the assistant edits documents through
 * tools), preferring the largest context window; else any free model.
 */
export function pickFreeModel(catalog: CodexModelCatalog): string | undefined {
  const profiles = new Map<string, AiCustomModelProfile>(
    (catalog.profiles ?? []).map((p) => [p.id, p]),
  )
  const free = freeModelIds(catalog)
  const withTools = free.filter((id) => profiles.get(id)?.tools === true)
  const pool = withTools.length > 0 ? withTools : free
  let best: string | undefined
  let bestContext = -1
  for (const id of pool) {
    const context = profiles.get(id)?.contextWindow ?? 0
    if (context > bestContext) {
      best = id
      bestContext = context
    }
  }
  return best
}
