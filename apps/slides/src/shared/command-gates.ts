import { EDITOR_AI_ENTRIES_ENABLED, TEMPLATES_ENABLED } from '@genoffice/ui/features'
import type { CommandId } from './commands'

/** commands that ask the editor's own AI: off without EDITOR_AI_ENTRIES_ENABLED */
export const EDITOR_AI_COMMANDS: ReadonlySet<CommandId> = new Set<CommandId>([
  'name-with-ai',
  'spelling',
  'translate',
])

/** File menu template entries: off without TEMPLATES_ENABLED, like Home's template gallery */
export const TEMPLATE_COMMANDS: ReadonlySet<CommandId> = new Set<CommandId>([
  'new-from-template',
  'save-as-template',
])

export interface CommandGateFlags {
  editorAi: boolean
  templates: boolean
}

const SHIPPED_FLAGS: CommandGateFlags = {
  editorAi: EDITOR_AI_ENTRIES_ENABLED,
  templates: TEMPLATES_ENABLED,
}

/**
 * False for a command whose feature switch is off. The menu bar leaves such a
 * command out, and dispatch refuses it, so a key chord, a stale menu or a
 * renderer call cannot start it either.
 */
export function commandEnabled(id: CommandId, flags: CommandGateFlags = SHIPPED_FLAGS): boolean {
  if (!flags.editorAi && EDITOR_AI_COMMANDS.has(id)) return false
  if (!flags.templates && TEMPLATE_COMMANDS.has(id)) return false
  return true
}
