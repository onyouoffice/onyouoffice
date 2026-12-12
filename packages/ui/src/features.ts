/**
 * Renderer feature switches.
 *
 * ONYOU_AI_ENABLED gates the Onyou AI screens (model picker sections, sign-in,
 * receipts, plans, the Settings section). Off: the app renders exactly as
 * without them. It is the client plumbing's switch in `@genoffice/i18n`, so
 * one constant drives the screens, the bridge, the provider and the voice
 * engine.
 */
export { ONYOU_AI_ENABLED } from '@genoffice/i18n/onyou-ai'

/**
 * TEMPLATES_ENABLED gates the template gallery: the sidebar entry, Home's
 * "Start with a template" section and the quick-start link. Off for the first
 * release (owner decision 2026-11-29); the code and templates stay.
 */
export const TEMPLATES_ENABLED = false

/**
 * EDITOR_AI_ENTRIES_ENABLED gates each editor's own AI entry points: the AI
 * ribbon groups, selection Ask-AI chips, the AI rail and the View > AI item.
 * Off: the shell's chat column is the one place to ask (owner decision
 * 2026-11-29). The editors' AI panels stay mounted, hidden, because they run
 * the chat column's hosted requests; the command ids stay registered.
 */
export const EDITOR_AI_ENTRIES_ENABLED = false

/**
 * CHAT_DIRECT_ROUTE_ENABLED lets the chat column hand a typed message straight
 * to the one document in front, whose own AI runs it as if it had been typed
 * into that editor, with no chat model turn before or after. Off: every
 * message goes through the chat's own model, which instructs the editor AI.
 * Sheets only so far; a request the sheet's AI cannot finish alone is handed
 * back to the chat's model (agent-core's hand-back skill).
 */
export const CHAT_DIRECT_ROUTE_ENABLED = true

/**
 * TAB_DRAG_SPLIT_ENABLED gates docking a torn-off tab as a split half: a tab
 * dragged out of the strip and released over the main window's document area
 * shows beside the document there, and while it hovers the right half that
 * half opens empty as the drop target. Off: a torn-off tab stays its own
 * window wherever it is released. A switch so it can go for a release if the
 * torn-window path misbehaves on a platform.
 */
export const TAB_DRAG_SPLIT_ENABLED = true

/**
 * AGENT_PANEL_ENABLED gates the shell's right-side agent panel (a coding agent
 * working in a folder): its tab-bar toggle, the panel itself and every path
 * that opens it. Hidden for 1.0 (owner decision 2026-11-29); it may merge into
 * the chat column later. The code stays.
 */
export const AGENT_PANEL_ENABLED = false

/**
 * COMPANION_ENABLED gates the companion characters: the onboarding picker
 * step, the Settings group and the character art and greetings, which fall
 * back to the plain mark. Out for 1.0 pending a rethink (owner decision
 * 2026-11-29); the code and art stay.
 */
export const COMPANION_ENABLED = false
