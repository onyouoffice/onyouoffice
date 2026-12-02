import type { RichMarkdownKit } from './kit'
import { CodeBlock, MathTex, MermaidDiagram } from './RichBlocks'
import { richMarkdownStrings } from './strings'

export type { RichMarkdownKit } from './kit'
export { isDarkTheme } from './RichBlocks'

/** Markdown's rich mode (math, diagrams, code copy): pass as `<Markdown rich={RICH_MARKDOWN}>` */
export const RICH_MARKDOWN: RichMarkdownKit = {
  MathTex,
  CodeBlock,
  MermaidDiagram,
  strings: richMarkdownStrings,
}
