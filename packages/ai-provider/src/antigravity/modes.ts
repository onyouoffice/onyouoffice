/**
 * Execution-mode lock. The isolated settings already pin
 * `toolPermission: 'request-review'`; this is the runtime half: if `agy`
 * reports ACP session modes, the session must be in a review-required mode
 * before any prompt, so an auto-approving mode can never skip
 * `session/request_permission` or the workspace-only file access rule.
 */

/** Mode ids or names that approve tools without asking. */
const AUTO_APPROVE_MODE =
  /auto|yolo|turbo|bypass|always|skip|danger|accept[-_ ]?all|full[-_ ]?access|unrestricted/i

export function isAutoApproveMode(value: string | undefined): boolean {
  return !!value && AUTO_APPROVE_MODE.test(value)
}

interface ModeEntry {
  id: string
  name: string
}

export type ModeLockPlan =
  /** No modes reported, or the current mode already asks for review. */
  | { action: 'keep' }
  /** Switch before prompting. */
  | { action: 'switch'; via: 'set_mode' | 'config'; modeId: string; configId?: string }
  /** Only auto-approving modes exist: the turn must not run. */
  | { action: 'refuse'; current: string }

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}

function str(value: unknown): string | undefined {
  return typeof value === 'string' && value ? value : undefined
}

function isAuto(entry: ModeEntry | undefined, fallbackId: string): boolean {
  return (
    isAutoApproveMode(fallbackId) || isAutoApproveMode(entry?.id) || isAutoApproveMode(entry?.name)
  )
}

function plan(
  current: string | undefined,
  entries: ModeEntry[],
  via: 'set_mode' | 'config',
  configId?: string,
): ModeLockPlan | undefined {
  if (!current) return undefined
  if (
    !isAuto(
      entries.find((e) => e.id === current),
      current,
    )
  )
    return undefined
  const safe = entries.find((e) => !isAuto(e, e.id))
  if (!safe) return { action: 'refuse', current }
  return { action: 'switch', via, modeId: safe.id, ...(configId ? { configId } : {}) }
}

/** Decide how to keep a `session/new` result in a review-required mode. */
export function planModeLock(sessionResult: unknown): ModeLockPlan {
  const session = record(sessionResult)
  const modes = record(session?.modes)
  if (modes) {
    const entries: ModeEntry[] = []
    for (const raw of Array.isArray(modes.availableModes) ? modes.availableModes : []) {
      const mode = record(raw)
      const id = str(mode?.id) ?? str(mode?.modeId)
      if (id) entries.push({ id, name: str(mode?.name) ?? id })
    }
    const result = plan(str(modes.currentModeId), entries, 'set_mode')
    if (result) return result
  }
  const options = Array.isArray(session?.configOptions) ? session.configOptions : []
  for (const raw of options) {
    const option = record(raw)
    const id = str(option?.id)
    if (!id || (id !== 'mode' && option?.category !== 'mode')) continue
    const entries: ModeEntry[] = []
    for (const item of Array.isArray(option?.options) ? option.options : []) {
      const value = str(record(item)?.value)
      if (value) entries.push({ id: value, name: str(record(item)?.name) ?? value })
    }
    const result = plan(str(option?.currentValue), entries, 'config', id)
    if (result) return result
  }
  return { action: 'keep' }
}
