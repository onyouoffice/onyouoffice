/**
 * The AI companion the user picked: which character stands in the AI panels,
 * what it is called, and how much it moves. Persisted by the shell with the AI
 * panel preferences (app-settings.json), so every editor reads the same value.
 *
 * Pure data only: the shell main process and preloads import this module.
 */

export const COMPANION_IDS = ['paige', 'blink', 'plume'] as const
export type CompanionId = (typeof COMPANION_IDS)[number]

/** animated: poses move; still: poses change without motion; hidden: no character at all */
export const COMPANION_MOTIONS = ['animated', 'still', 'hidden'] as const
export type CompanionMotion = (typeof COMPANION_MOTIONS)[number]

/** Longest custom name kept; longer input is cut, and the panel title ellipsizes */
export const COMPANION_NAME_MAX = 24

export interface CompanionPrefs {
  readonly id: CompanionId
  /** Custom name; empty means the character's own name */
  readonly name: string
  readonly motion: CompanionMotion
}

export const DEFAULT_COMPANION_PREFS: CompanionPrefs = {
  id: 'paige',
  name: '',
  motion: 'animated',
}

/** Character names are proper nouns and stay the same in every language */
export const COMPANION_NAMES: Record<CompanionId, string> = {
  paige: 'Paige',
  blink: 'Blink',
  plume: 'Plume',
}

export function isCompanionId(value: unknown): value is CompanionId {
  return typeof value === 'string' && (COMPANION_IDS as readonly string[]).includes(value)
}

export function isCompanionMotion(value: unknown): value is CompanionMotion {
  return typeof value === 'string' && (COMPANION_MOTIONS as readonly string[]).includes(value)
}

/** Trims, collapses whitespace and caps a custom name; anything else becomes '' */
export function cleanCompanionName(value: unknown): string {
  if (typeof value !== 'string') return ''
  // control characters never belong in a title line
  const flat = value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return Array.from(flat).slice(0, COMPANION_NAME_MAX).join('').trim()
}

/** Fills in defaults for missing or malformed fields (settings file, IPC payloads) */
export function normalizeCompanionPrefs(raw: unknown): CompanionPrefs {
  const obj = raw !== null && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  return {
    id: isCompanionId(obj.id) ? obj.id : DEFAULT_COMPANION_PREFS.id,
    name: cleanCompanionName(obj.name),
    motion: isCompanionMotion(obj.motion) ? obj.motion : DEFAULT_COMPANION_PREFS.motion,
  }
}

export function sameCompanionPrefs(a: CompanionPrefs, b: CompanionPrefs): boolean {
  return a.id === b.id && a.name === b.name && a.motion === b.motion
}

/** The name shown in the panel title and greeting */
export function companionDisplayName(prefs: CompanionPrefs): string {
  return prefs.name || COMPANION_NAMES[prefs.id]
}
