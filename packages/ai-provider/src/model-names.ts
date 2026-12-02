// Display names for model ids. The id stays the stored value and what is sent
// to the vendor; only the text a person reads changes. Browser-safe.
//
// Only families with a known naming scheme are formatted (Claude, GPT); any
// other id is shown exactly as the vendor spells it rather than guessed at.

/** OpenRouter's router id; it picks a model per request. */
export const OPENROUTER_AUTO_MODEL = 'openrouter/auto'

const CLAUDE_ID = /^claude-(opus|sonnet|haiku|fable)-(\d{1,2})(?:[-.](\d{1,2}))?$/
const GPT_ID = /^gpt-(\d{1,2}(?:\.\d{1,2})?)((?:-[a-z0-9]+)*)$/

/** suffix words OpenAI uses in the ids listed here; any other suffix keeps the raw id */
const GPT_WORDS = new Set(['astra', 'sol', 'terra', 'luna', 'mini', 'nano', 'pro', 'codex', 'max'])

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)

/** `claude-sonnet-5-5` / `claude-opus-5.5` → "Claude Sonnet 5.5"; dated or unknown ids → undefined. */
function claudeName(id: string): string | undefined {
  const m = CLAUDE_ID.exec(id)
  if (!m) return undefined
  return `Claude ${capital(m[1]!)} ${m[2]}${m[3] ? `.${m[3]}` : ''}`
}

/**
 * `gpt-6.1-terra` → "GPT-6.1 Terra", `gpt-5.4-mini` → "GPT-5.4 mini",
 * `gpt-5.1-codex-max` → "GPT-5.1-Codex-Max" (OpenAI's own spellings).
 */
function gptName(id: string): string | undefined {
  const m = GPT_ID.exec(id)
  if (!m) return undefined
  let name = `GPT-${m[1]}`
  let codex = false
  const words = (m[2] ?? '').split('-').filter(Boolean)
  // a dated snapshot or an unfamiliar variant (tts, audio …) is not guessed at
  if (!words.every((word) => GPT_WORDS.has(word))) return undefined
  for (const word of words) {
    if (word === 'codex') codex = true
    if (codex) name += `-${capital(word)}`
    else if (word === 'mini' || word === 'nano') name += ` ${word}`
    else name += ` ${capital(word)}`
  }
  return name
}

/**
 * The name to show for a model id. `autoLabel` names OpenRouter's router
 * (localized by the caller). A vendor-prefixed slug (`anthropic/claude-…`)
 * is named after its model when that model has a known scheme.
 */
export function modelDisplayName(id: string, autoLabel = 'Auto (best available)'): string {
  const value = id.trim()
  if (value === OPENROUTER_AUTO_MODEL) return autoLabel
  const slash = value.lastIndexOf('/')
  const bare = slash >= 0 ? value.slice(slash + 1) : value
  // a `:free` / `:thinking` variant suffix stays visible after the name
  const colon = bare.indexOf(':')
  const model = colon >= 0 ? bare.slice(0, colon) : bare
  const name = claudeName(model) ?? gptName(model)
  if (!name) return value
  return colon >= 0 ? `${name} (${bare.slice(colon + 1)})` : name
}

/**
 * Names for one list of ids. Two ids that would read the same (the same model
 * behind two vendor prefixes) both keep their raw id, so every row stays
 * distinguishable.
 */
export function modelDisplayNames(ids: readonly string[], autoLabel?: string): string[] {
  const names = ids.map((id) => modelDisplayName(id, autoLabel))
  const counts = new Map<string, number>()
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1)
  return names.map((name, i) => ((counts.get(name) ?? 0) > 1 ? ids[i]! : name))
}

/**
 * Models offered through the user's own `claude` CLI, as the exact ids passed
 * to `--model` (the CLI takes any full model name), newest first by family.
 */
export const CLAUDE_PLAN_MODELS = [
  'claude-sonnet-5-5',
  'claude-opus-5-5',
  'claude-fable-5-2',
  'claude-haiku-5-5',
] as const
export const CLAUDE_PLAN_DEFAULT_MODEL = 'claude-sonnet-5-5'

/** The CLI's family aliases, saved by earlier versions, and the exact id each now means. */
export const CLAUDE_PLAN_ALIASES: Readonly<Record<string, string>> = {
  sonnet: 'claude-sonnet-5-5',
  opus: 'claude-opus-5-5',
  haiku: 'claude-haiku-5-5',
  fable: 'claude-fable-5-2',
}
