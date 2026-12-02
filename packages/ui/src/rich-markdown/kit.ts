import type { Lang } from '@genoffice/i18n'
import type { ComponentType } from 'react'
import type { RichMarkdownStrings } from './strings'

/**
 * The blocks Markdown's rich mode draws with. A host passes them in (see
 * `@genoffice/ui/rich-markdown`) rather than Markdown importing them, so the
 * editors' renderers, which never use rich mode, do not bundle KaTeX and
 * Mermaid at all.
 */
export interface RichMarkdownKit {
  MathTex: ComponentType<{ tex: string; display: boolean }>
  CodeBlock: ComponentType<{ code: string; lang?: string | undefined; labels: RichMarkdownStrings }>
  MermaidDiagram: ComponentType<{ code: string; streaming: boolean; labels: RichMarkdownStrings }>
  strings: (lang: Lang) => RichMarkdownStrings
}
