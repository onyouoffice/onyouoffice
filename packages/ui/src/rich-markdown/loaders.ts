/**
 * Lazy KaTeX and Mermaid for chat answers: neither is loaded until an answer
 * actually contains math or a diagram, so Home's first paint never pays for
 * them.
 *
 * Adapted from DeepSeek chat-demo (MIT, https://github.com/deepseek-ai/chat-demo,
 * src/services/markdown/katex.ts and mermaid.ts at commit cdf9617): the
 * load-once promise, the serialized Mermaid render queue, the failed-load
 * retry and the image-tag escape. See tools/notices/deepseek-chat-demo.txt.
 */

export type Katex = typeof import('katex').default
type Mermaid = typeof import('mermaid').default

let katex: Katex | null = null
let katexPromise: Promise<Katex> | null = null

/** KaTeX and its stylesheet; synchronous once loaded */
export function ensureKatex(): Katex | Promise<Katex> {
  if (katex) return katex
  katexPromise ??= Promise.all([import('katex'), import('katex/dist/katex.min.css')])
    .then(([module]) => (katex = module.default))
    .catch((error: unknown) => {
      // a failed chunk load may succeed next time; do not cache the failure
      katexPromise = null
      throw error
    })
  return katexPromise
}

let mermaidPromise: Promise<Mermaid> | null = null
let renderQueue: Promise<unknown> = Promise.resolve()
let renderSeq = 0

function loadMermaid(): Promise<Mermaid> {
  mermaidPromise ??= import('mermaid')
    .then((module) => module.default)
    .catch((error: unknown) => {
      mermaidPromise = null
      throw error
    })
  return mermaidPromise
}

/**
 * Image tags in a diagram's labels are escaped: a chat answer is untrusted
 * text, and strict mode's sanitizer still lets an <img> fetch.
 */
export function sanitizeMermaid(code: string): string {
  // `\b`, not `\s+`: `<img/src=…>` is an image tag too
  return code.replace(/<((?:img|image)\b)/gi, '&lt;$1')
}

/**
 * Keys an answer's `%%{init}%%` directive or front matter cannot change: Mermaid's own
 * defaults, plus the styling ones, so model text cannot restyle the diagram with its
 * own CSS (it stays scoped to the diagram, but a chat answer has no use for it).
 */
export const MERMAID_SECURE_KEYS = [
  'secure',
  'securityLevel',
  'startOnLoad',
  'maxTextSize',
  'suppressErrorRendering',
  'maxEdges',
  'theme',
  'themeCSS',
  'themeVariables',
  'fontFamily',
  'altFontFamily',
] as const

/**
 * Draw one diagram to SVG. Renders run one at a time because Mermaid's
 * configuration is global: two diagrams drawn at once in different themes
 * would overwrite each other's settings. Resolves null when cancelled.
 */
export function renderMermaid(
  code: string,
  dark: boolean,
  isCancelled: () => boolean,
): Promise<string | null> {
  const result = renderQueue.then(async () => {
    if (isCancelled() || !code.trim()) return null
    const mermaid = await loadMermaid()
    if (isCancelled()) return null
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: dark ? 'dark' : 'default',
      suppressErrorRendering: true,
      secure: [...MERMAID_SECURE_KEYS],
    })
    const { svg } = await mermaid.render(`ai-md-mermaid-${++renderSeq}`, sanitizeMermaid(code))
    return isCancelled() ? null : svg
  })
  // one failed diagram must not stall the ones after it; the caller still sees its error
  renderQueue = result.catch(() => undefined)
  return result
}
