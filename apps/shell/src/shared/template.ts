/**
 * A document template the app ships, as Home's Templates gallery lists it.
 *
 * Shared by the main process that reads `skills/templates/<id>/` and the
 * renderer that shows the gallery; the renderer only ever sends the `id` back.
 */

/** the file kinds a template can start; each one opens in its own editor */
export type TemplateKind = 'docx' | 'xlsx' | 'pptx'

export interface TemplateEntry {
  /** the folder name under skills/templates, which is also the skill name the AI panel attaches */
  id: string
  /** what the gallery card says, localized when locales/<lang>.json has it */
  title: string
  description: string
  kind: TemplateKind
  /** the language the template's own content is written in (en, ko, ...) */
  lang: string
  /** the frontmatter's `category` (career, business, finance, ...) */
  category: string
  /** the first page as a PNG data URL; absent when the template ships no thumbnail */
  thumbnail?: string
}

/** how a template is opened from the gallery */
export interface NewFromTemplateOpts {
  /** open the AI panel with the template's guidance attached to the composer */
  withAi?: boolean
  /** Home's selected folder, the same as New document's */
  dir?: string
}

/**
 * What an editor takes once after it opens from "Use with AI": open the AI
 * panel, attach `skill` and put `prompt` in the composer (not sent).
 */
export interface TemplateAiRequest {
  skill: string
  prompt: string
}

/**
 * The editors' side of "Use with AI". The literals are repeated in the docs,
 * sheets and slides preloads, which do not import shell code.
 */
export const TEMPLATE_AI_TAKE_CHANNEL = 'templates:take-ai-request'
/** pushed to an editor when a request is queued for it, so an already-mounted view asks again */
export const TEMPLATE_AI_READY_CHANNEL = 'templates:ai-request-ready'
